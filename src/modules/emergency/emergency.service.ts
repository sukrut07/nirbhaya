import { Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../../config/firebase';
import {
  SafetySessionDoc,
  EmergencyAlertDoc,
  LocationSnapshot,
  TrustedContactDoc,
  LocationUpdateDoc,
  SafetyHeartbeatDoc,
  AuditLogDoc,
} from '../../types/firestore.types';
import { UserProfile } from '../../types/user.types';
import { notificationService } from '../../services/notification.service';
import { bigQueryService } from '../../services/bigquery.service';
import { NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export class EmergencyService {
  private sessionsCol = db.collection('safetySessions');
  private alertsCol = db.collection('emergencyAlerts');
  private contactsCol = db.collection('trustedContacts');
  private circlesCol = db.collection('trustedCircles');
  private locationUpdatesCol = db.collection('locationUpdates');
  private heartbeatsCol = db.collection('safetyHeartbeats');
  private usersCol = db.collection('users');
  private auditLogsCol = db.collection('auditLogs');

  /**
   * Start a new safety session
   */
  async startSafetySession(
    userId: string,
    dto: {
      destinationName?: string;
      destinationLatitude?: number;
      destinationLongitude?: number;
      expectedDurationMinutes: number;
      activeCircles: string[];
      clientPlatform?: 'pwa' | 'native_android' | 'native_ios';
      initialLocation?: {
        latitude: number;
        longitude: number;
        accuracyMeters: number;
        batteryLevelPercent?: number;
        connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
        locationState?: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'PERMISSION_DENIED' | 'BACKGROUND_RESTRICTED' | 'UNKNOWN';
      };
    }
  ): Promise<SafetySessionDoc> {
    // Check if user already has an active session
    const activeQuery = await this.sessionsCol
      .where('userId', '==', userId)
      .where('status', '==', 'active')
      .limit(1)
      .get();

    if (!activeQuery.empty) {
      throw new ConflictError('A safety session is already active', 'ACTIVE_SESSION_EXISTS');
    }

    const sessionRef = this.sessionsCol.doc();
    const now = Timestamp.now();
    const deadlineMs = Date.now() + dto.expectedDurationMinutes * 60 * 1000;
    const scheduledDeadline = Timestamp.fromMillis(deadlineMs);

    // Resolve authorized contacts from active circles
    const contactsSnap = await this.contactsCol.where('userId', '==', userId).get();
    const allContacts = contactsSnap.docs.map((doc) => doc.data() as TrustedContactDoc);

    const authorizedContactIds = allContacts
      .filter((contact) => {
        if (contact.isPrimaryEmergencyContact) return true;
        if (dto.activeCircles.length === 0) return true;
        return contact.circleIds.some((cid) => dto.activeCircles.includes(cid));
      })
      .map((c) => c.id);

    const isPwa = !dto.clientPlatform || dto.clientPlatform === 'pwa';
    const trackingNotice = isPwa
      ? 'Web browser runtime freezes background location updates when minimized or screen locked. Active tracking operates in foreground only. Missing heartbeats do not prove danger or safety.'
      : 'Native background location service active.';

    let initialLocationState: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'PERMISSION_DENIED' | 'BACKGROUND_RESTRICTED' | 'UNKNOWN' = 'UNAVAILABLE';

    let lastKnownLocation: LocationSnapshot | undefined;
    if (dto.initialLocation) {
      initialLocationState = dto.initialLocation.locationState || (dto.initialLocation.connectivity === 'offline' ? 'BACKGROUND_RESTRICTED' : 'CURRENT');
      lastKnownLocation = {
        coordinates: new GeoPoint(dto.initialLocation.latitude, dto.initialLocation.longitude),
        locationState: initialLocationState,
        accuracyMeters: dto.initialLocation.accuracyMeters,
        batteryLevelPercent: dto.initialLocation.batteryLevelPercent,
        connectivity: dto.initialLocation.connectivity,
        timestamp: now,
        isPwaClient: isPwa,
        trackingLimitationNotice: trackingNotice,
      };
    }

    const session: SafetySessionDoc = {
      id: sessionRef.id,
      userId,
      status: 'active',
      destinationName: dto.destinationName,
      destinationCoordinates:
        dto.destinationLatitude && dto.destinationLongitude
          ? new GeoPoint(dto.destinationLatitude, dto.destinationLongitude)
          : undefined,
      expectedDurationMinutes: dto.expectedDurationMinutes,
      scheduledCheckinDeadline: scheduledDeadline,
      lastHeartbeatAt: now,
      lastKnownLocation,
      severityLevel: 'green',
      activeCircles: dto.activeCircles,
      authorizedContactIds,
      sharingToken: uuidv4(), // Token for live sharing view
      startedAt: now,
      clientPlatform: dto.clientPlatform || 'pwa',
      locationState: initialLocationState,
      trackingLimitationNotice: trackingNotice,
    };

    const batch = db.batch();
    batch.set(sessionRef, session);

    if (lastKnownLocation && lastKnownLocation.coordinates) {
      const updateRef = this.locationUpdatesCol.doc();
      const locUpdate: LocationUpdateDoc = {
        id: updateRef.id,
        sessionId: sessionRef.id,
        userId,
        coordinates: lastKnownLocation.coordinates,
        locationState: initialLocationState,
        accuracyMeters: lastKnownLocation.accuracyMeters || 0,
        batteryLevelPercent: lastKnownLocation.batteryLevelPercent,
        connectivity: lastKnownLocation.connectivity,
        timestamp: now,
      };
      batch.set(updateRef, locUpdate);
    }

    await batch.commit();
    logger.info(`Safety session started: ${sessionRef.id} for user ${userId} [Platform: ${session.clientPlatform}]`);
    return session;
  }

  /**
   * Receive GPS Heartbeat & Location update from mobile device
   */
  async recordHeartbeat(
    userId: string,
    sessionId: string,
    dto: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      speedKmh?: number;
      headingDegrees?: number;
      batteryLevelPercent?: number;
      isDeviceCharging?: boolean;
      connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
    }
  ): Promise<{ status: string; scheduledDeadline: Timestamp }> {
    const sessionRef = this.sessionsCol.doc(sessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      throw new NotFoundError('Safety session not found', 'SESSION_NOT_FOUND');
    }

    const sessionData = sessionSnap.data() as SafetySessionDoc;
    if (sessionData.userId !== userId) {
      throw new ForbiddenError('Not authorized for this safety session', 'SESSION_FORBIDDEN');
    }

    if (sessionData.status !== 'active') {
      throw new BadRequestError(`Cannot send heartbeat for session in status: ${sessionData.status}`, 'SESSION_NOT_ACTIVE');
    }

    const now = Timestamp.now();
    let locState: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'PERMISSION_DENIED' | 'BACKGROUND_RESTRICTED' | 'UNKNOWN' = 'CURRENT';
    if (dto.connectivity === 'offline') {
      locState = 'BACKGROUND_RESTRICTED';
    } else if (dto.accuracyMeters > 100) {
      locState = 'STALE';
    }

    const snapshot: LocationSnapshot = {
      coordinates: new GeoPoint(dto.latitude, dto.longitude),
      locationState: locState,
      accuracyMeters: dto.accuracyMeters,
      speedKmh: dto.speedKmh,
      headingDegrees: dto.headingDegrees,
      batteryLevelPercent: dto.batteryLevelPercent,
      isDeviceCharging: dto.isDeviceCharging,
      connectivity: dto.connectivity,
      timestamp: now,
      isPwaClient: sessionData.clientPlatform === 'pwa',
    };

    const batch = db.batch();

    // 1. Update session state
    batch.update(sessionRef, {
      lastHeartbeatAt: now,
      lastKnownLocation: snapshot,
      locationState: locState,
    });

    // 2. Append to location updates history
    const updateRef = this.locationUpdatesCol.doc();
    batch.set(updateRef, {
      id: updateRef.id,
      sessionId,
      userId,
      coordinates: snapshot.coordinates,
      locationState: locState,
      accuracyMeters: snapshot.accuracyMeters,
      speedKmh: snapshot.speedKmh,
      headingDegrees: snapshot.headingDegrees,
      batteryLevelPercent: snapshot.batteryLevelPercent,
      connectivity: snapshot.connectivity,
      timestamp: now,
    });

    // 3. Record heartbeat
    const hbRef = this.heartbeatsCol.doc();
    batch.set(hbRef, {
      id: hbRef.id,
      sessionId,
      userId,
      clientTimestamp: now,
      serverTimestamp: now,
      batteryLevel: dto.batteryLevelPercent,
      connectivity: dto.connectivity,
      locationState: locState,
      locationSnapshot: snapshot,
    });

    await batch.commit();
    return {
      status: 'heartbeat_received',
      scheduledDeadline: sessionData.scheduledCheckinDeadline,
    };
  }

  /**
   * User check-in (confirms safety or extends journey duration)
   */
  async checkin(
    userId: string,
    sessionId: string,
    dto: {
      status: 'ok' | 'extend_journey';
      extensionMinutes?: number;
    }
  ): Promise<SafetySessionDoc> {
    const sessionRef = this.sessionsCol.doc(sessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      throw new NotFoundError('Safety session not found', 'SESSION_NOT_FOUND');
    }

    const sessionData = sessionSnap.data() as SafetySessionDoc;
    if (sessionData.userId !== userId) {
      throw new ForbiddenError('Not authorized for this safety session', 'SESSION_FORBIDDEN');
    }

    const now = Timestamp.now();
    let updatedDeadline = sessionData.scheduledCheckinDeadline;

    if (dto.status === 'extend_journey' && dto.extensionMinutes) {
      const newDeadlineMs = Date.now() + dto.extensionMinutes * 60 * 1000;
      updatedDeadline = Timestamp.fromMillis(newDeadlineMs);
    } else {
      // Advance deadline by default expected duration window
      const newDeadlineMs = Date.now() + sessionData.expectedDurationMinutes * 60 * 1000;
      updatedDeadline = Timestamp.fromMillis(newDeadlineMs);
    }

    await sessionRef.update({
      scheduledCheckinDeadline: updatedDeadline,
      severityLevel: 'green',
      lastHeartbeatAt: now,
    });

    logger.info(`Check-in recorded for session: ${sessionId}`);
    const updatedSnap = await sessionRef.get();
    return updatedSnap.data() as SafetySessionDoc;
  }

  /**
   * End safety session & permanently revoke public location-sharing token
   */
  async endSafetySession(
    userId: string,
    sessionId: string,
    reason: 'arrived_safely' | 'user_ended' | 'escalated_to_sos' | 'timeout'
  ): Promise<void> {
    const sessionRef = this.sessionsCol.doc(sessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      throw new NotFoundError('Safety session not found', 'SESSION_NOT_FOUND');
    }

    const sessionData = sessionSnap.data() as SafetySessionDoc;
    if (sessionData.userId !== userId) {
      throw new ForbiddenError('Not authorized for this safety session', 'SESSION_FORBIDDEN');
    }

    const now = Timestamp.now();

    await sessionRef.update({
      status: 'completed',
      endedAt: now,
      endedReason: reason,
      sharingToken: 'REVOKED', // Immediate revocation prevents any lingering location tracking
    });

    logger.info(`Safety session ${sessionId} ended with reason: ${reason}`);
  }

  /**
   * Deterministic Emergency SOS Dispatch Engine
   * Uses idempotency key to prevent accidental duplicate dispatches
   */
  async triggerSOS(
    userId: string,
    dto: {
      severity: 'amber' | 'red';
      triggerSource: 'manual_button' | 'volume_key' | 'missed_checkin_timeout' | 'fall_detected';
      idempotencyKey: string;
      sessionId?: string;
      location?: {
        latitude: number;
        longitude: number;
        accuracyMeters: number;
        batteryLevelPercent?: number;
        connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
      };
      notes?: string;
    }
  ): Promise<EmergencyAlertDoc> {
    // 1. Check idempotency key within existing alerts
    const existingAlertQuery = await this.alertsCol
      .where('userId', '==', userId)
      .where('idempotencyKey', '==', dto.idempotencyKey)
      .limit(1)
      .get();

    if (!existingAlertQuery.empty) {
      logger.warn(`Idempotent SOS duplicate suppressed for key: ${dto.idempotencyKey}`);
      return existingAlertQuery.docs[0].data() as EmergencyAlertDoc;
    }

    const now = Timestamp.now();
    const alertRef = this.alertsCol.doc();

    // 2. Fetch User Profile to get name and privacy settings
    const userSnap = await this.usersCol.doc(userId).get();
    const userData = userSnap.data() as UserProfile;
    const userName = userData?.fullName || 'NIRBHAYA User';

    // 3. Resolve last-known location only within a session owned by the caller.
    let sessionLocation: LocationSnapshot | undefined;
    if (dto.sessionId) {
      const sessionDoc = await this.sessionsCol.doc(dto.sessionId).get();
      const session = sessionDoc.data() as SafetySessionDoc | undefined;
      if (!sessionDoc.exists || !session || session.userId !== userId) {
        throw new NotFoundError('Safety session not found', 'SESSION_NOT_FOUND');
      }
      sessionLocation = session.lastKnownLocation;
    }
    let locationSnapshot: LocationSnapshot | undefined;
    if (dto.location) {
      locationSnapshot = {
        coordinates: new GeoPoint(dto.location.latitude, dto.location.longitude),
        accuracyMeters: dto.location.accuracyMeters,
        batteryLevelPercent: dto.location.batteryLevelPercent,
        connectivity: dto.location.connectivity,
        timestamp: now,
      };
    } else {
      locationSnapshot = sessionLocation;
    }

    // 4. Resolve Authorised Contacts for this Emergency Severity
    const contactsSnap = await this.contactsCol.where('userId', '==', userId).get();
    const contacts = contactsSnap.docs.map((d) => d.data() as TrustedContactDoc);

    const targetContacts = contacts.filter((c) => {
      if (dto.severity === 'red') {
        return c.canReceiveSOS && c.canViewLocationOnRed;
      } else {
        // Amber severity
        return c.isPrimaryEmergencyContact || c.canViewLocationOnAmber;
      }
    });

    const notifiedContactsList: EmergencyAlertDoc['notifiedContacts'] = [];

    // 5. Build emergency message with location accuracy & fallback
    const locAccuracyText = locationSnapshot
      ? `Accuracy: ±${locationSnapshot.accuracyMeters}m at ${new Date().toLocaleTimeString()}`
      : 'Last known GPS unavailable';

    const emergencyText =
      dto.severity === 'red'
        ? `[EMERGENCY SOS] ${userName} has activated an urgent safety SOS alert. ${locAccuracyText}. Please check immediately!`
        : `[NIRBHAYA ALERT] ${userName} missed a safety check-in. ${locAccuracyText}.`;

    // 6. Dispatch notifications to all eligible contacts
    for (const contact of targetContacts) {
      // Send push notification if contact has registered NIRBHAYA account
      if (contact.contactUserId) {
        await notificationService.sendPushNotification({
          recipientUserId: contact.contactUserId,
          title: dto.severity === 'red' ? 'EMERGENCY SOS ALERT' : 'SAFETY CHECK-IN ALERT',
          body: emergencyText,
          category: 'emergency_sos',
          isUrgent: true,
          data: {
            alertId: alertRef.id,
            severity: dto.severity,
            senderUserId: userId,
          },
        });
      }

      // Dispatch emergency SMS as fallback/direct channel
      const smsDelivery = await notificationService.sendEmergencySMS(
        contact.phoneNumber,
        emergencyText,
        alertRef.id,
        contact.id
      );

      notifiedContactsList.push({
        contactId: contact.id,
        name: contact.name,
        phoneNumber: contact.phoneNumber,
        channel: 'sms',
        deliveryStatus: smsDelivery.deliveryStatus,
        providerMessageId: smsDelivery.providerMessageId,
        lastAttemptAt: now,
      });
    }

    const alertDoc: EmergencyAlertDoc = {
      id: alertRef.id,
      userId,
      sessionId: dto.sessionId,
      severity: dto.severity,
      triggerSource: dto.triggerSource,
      status: 'active',
      idempotencyKey: dto.idempotencyKey,
      lastKnownLocation: locationSnapshot,
      notifiedContacts: notifiedContactsList,
      officialEmergencyServicesPresented: true, // Emergency numbers 112 / 181 presented in app
      policeStationDispatched: false, // Strict requirement: NEVER claim police dispatched without verified live bridge
      notes: dto.notes,
      createdAt: now,
    };

    const batch = db.batch();
    batch.set(alertRef, alertDoc);

    // If an active session exists, escalate its severity
    if (dto.sessionId) {
      batch.update(this.sessionsCol.doc(dto.sessionId), {
        severityLevel: dto.severity,
      });
    }

    // Record audit log
    const auditRef = this.auditLogsCol.doc();
    const auditLog: AuditLogDoc = {
      id: auditRef.id,
      actorId: userId,
      action: `EMERGENCY_SOS_${dto.severity.toUpperCase()}`,
      resourceType: 'emergencyAlerts',
      resourceId: alertRef.id,
      details: {
        triggerSource: dto.triggerSource,
        contactsNotifiedCount: notifiedContactsList.length,
      },
      timestamp: now,
    };
    batch.set(auditRef, auditLog);

    await batch.commit();
    logger.warn(`EMERGENCY SOS DISPATCHED: ${alertRef.id} for user ${userId} (${dto.severity})`);

    // Stream anonymized emergency metric to BigQuery (Zero PII)
    await bigQueryService.streamEmergencyMetric({
      alertId: alertRef.id,
      severity: dto.severity,
      triggerSource: dto.triggerSource,
      timestamp: now.toDate().toISOString(),
      contactCount: notifiedContactsList.length,
    });

    return alertDoc;
  }

  /**
   * Contact acknowledges receiving the alert
   */
  async acknowledgeAlert(alertId: string, contactId: string, requestingUserId: string): Promise<EmergencyAlertDoc> {
    const alertRef = this.alertsCol.doc(alertId);
    const alertSnap = await alertRef.get();

    if (!alertSnap.exists) {
      throw new NotFoundError('Emergency alert not found', 'ALERT_NOT_FOUND');
    }

    const alertData = alertSnap.data() as EmergencyAlertDoc;
    const now = Timestamp.now();

    const eligible = alertData.notifiedContacts.some(delivery => delivery.contactId === contactId);
    const contact = (await this.contactsCol.doc(contactId).get()).data() as TrustedContactDoc | undefined;
    if (!eligible || !contact || contact.userId !== alertData.userId || contact.contactUserId !== requestingUserId) {
      throw new ForbiddenError('Only the authorized recipient can acknowledge this alert', 'ACCESS_DENIED');
    }

    const updatedContacts = alertData.notifiedContacts.map((c) => {
      if (c.contactId === contactId) {
        return {
          ...c,
          deliveryStatus: 'DEVICE_ACKNOWLEDGED' as const,
          acknowledgedAt: now,
        };
      }
      return c;
    });

    await alertRef.update({
      notifiedContacts: updatedContacts,
      status: 'acknowledged',
    });

    // Notify user who triggered the alert that their contact acknowledged
    await notificationService.sendPushNotification({
      recipientUserId: alertData.userId,
      title: 'Alert Acknowledged',
      body: 'One of your emergency contacts has acknowledged your alert.',
      category: 'contact_acknowledgement',
      isUrgent: true,
      data: { alertId, contactId },
    });

    logger.info(`Alert ${alertId} acknowledged by contact ${contactId}`);
    const updated = await alertRef.get();
    return updated.data() as EmergencyAlertDoc;
  }

  /**
   * Retrieve SOS details by ID
   */
  async getAlertById(alertId: string, requestingUserId: string): Promise<EmergencyAlertDoc> {
    const alertRef = this.alertsCol.doc(alertId);
    const alertSnap = await alertRef.get();

    if (!alertSnap.exists) {
      throw new NotFoundError('Emergency alert not found', 'ALERT_NOT_FOUND');
    }

    const alertData = alertSnap.data() as EmergencyAlertDoc;

    // Check authorization: Owner or notified contact
    if (alertData.userId !== requestingUserId) {
      const isNotified = alertData.notifiedContacts.some((c) => c.contactId === requestingUserId);
      if (!isNotified) {
        throw new ForbiddenError('Not authorized to view this emergency alert', 'ALERT_FORBIDDEN');
      }
    }

    return alertData;
  }

  /**
   * Cancel an active emergency alert
   * Dispatches 'All Clear' notification to all notified contacts
   */
  async cancelAlert(
    userId: string,
    alertId: string,
    cancellationReason: string
  ): Promise<EmergencyAlertDoc> {
    const alertRef = this.alertsCol.doc(alertId);
    const alertSnap = await alertRef.get();

    if (!alertSnap.exists) {
      throw new NotFoundError('Emergency alert not found', 'ALERT_NOT_FOUND');
    }

    const alertData = alertSnap.data() as EmergencyAlertDoc;
    if (alertData.userId !== userId) {
      throw new ForbiddenError('Not authorized to cancel this alert', 'ALERT_FORBIDDEN');
    }

    if (alertData.status === 'cancelled') {
      return alertData;
    }

    const now = Timestamp.now();
    const batch = db.batch();

    batch.update(alertRef, {
      status: 'cancelled',
      resolvedAt: now,
      notes: `${alertData.notes || ''} [Cancelled: ${cancellationReason}]`.trim(),
    });

    // If an associated safety session exists, reset severity to green
    if (alertData.sessionId) {
      batch.update(this.sessionsCol.doc(alertData.sessionId), {
        severityLevel: 'green',
      });
    }

    // Audit log
    const auditRef = this.auditLogsCol.doc();
    batch.set(auditRef, {
      id: auditRef.id,
      actorId: userId,
      action: 'EMERGENCY_ALERT_CANCELLED',
      resourceType: 'emergencyAlerts',
      resourceId: alertId,
      details: { cancellationReason },
      timestamp: now,
    });

    await batch.commit();

    // Notify all contacted members that the alert is cancelled (All Clear)
    const userDoc = await this.usersCol.doc(userId).get();
    const userName = userDoc.data()?.fullName || 'NIRBHAYA User';
    const allClearText = `[ALL CLEAR] ${userName} has marked their emergency alert as resolved: "${cancellationReason}".`;

    for (const contact of alertData.notifiedContacts) {
      // Send push if registered
      await notificationService.sendPushNotification({
        title: 'Safety Alert Resolved (All Clear)',
        body: allClearText,
        category: 'emergency_sos',
        isUrgent: false,
        data: { alertId, status: 'cancelled' },
      });

      // Send SMS update
      await notificationService.sendEmergencySMS(
        contact.phoneNumber,
        allClearText,
        alertId,
        contact.contactId
      );
    }

    logger.info(`Alert ${alertId} cancelled by user ${userId}`);
    const updated = await alertRef.get();
    return updated.data() as EmergencyAlertDoc;
  }

  /**
   * Record Expected Device Shutdown (e.g. low battery intentional power off or flight mode)
   * Prevents false panic escalation and sends expected shutdown advisory to primary contacts
   */
  async recordExpectedShutdown(
    userId: string,
    sessionId: string,
    dto: {
      reason: 'low_battery' | 'user_powered_off' | 'flight_mode';
      latitude?: number;
      longitude?: number;
      accuracyMeters?: number;
      batteryLevelPercent?: number;
    }
  ): Promise<{ status: string; expectedShutdown: boolean }> {
    const sessionRef = this.sessionsCol.doc(sessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      throw new NotFoundError('Safety session not found', 'SESSION_NOT_FOUND');
    }

    const sessionData = sessionSnap.data() as SafetySessionDoc;
    if (sessionData.userId !== userId) {
      throw new ForbiddenError('Not authorized for this safety session', 'SESSION_FORBIDDEN');
    }

    const now = Timestamp.now();
    let locationSnapshot = sessionData.lastKnownLocation;

    if (dto.latitude && dto.longitude) {
      locationSnapshot = {
        coordinates: new GeoPoint(dto.latitude, dto.longitude),
        accuracyMeters: dto.accuracyMeters || 10,
        batteryLevelPercent: dto.batteryLevelPercent,
        connectivity: 'offline',
        timestamp: now,
      };
    }

    await sessionRef.update({
      lastHeartbeatAt: now,
      lastKnownLocation: locationSnapshot,
      expectedShutdown: true,
      shutdownReason: dto.reason,
    });

    // Notify primary emergency contacts of expected device shutdown
    const contactsSnap = await this.contactsCol
      .where('userId', '==', userId)
      .where('isPrimaryEmergencyContact', '==', true)
      .get();

    const userDoc = await this.usersCol.doc(userId).get();
    const userName = userDoc.data()?.fullName || 'NIRBHAYA User';

    const shutdownMsg = `[NIRBHAYA ADVISORY] ${userName}'s phone reported expected shutdown (${dto.reason.replace(
      '_',
      ' '
    )}). Battery: ${dto.batteryLevelPercent || 0}%. Last known location saved at ${new Date().toLocaleTimeString()}.`;

    for (const cDoc of contactsSnap.docs) {
      const contact = cDoc.data() as TrustedContactDoc;
      await notificationService.sendEmergencySMS(
        contact.phoneNumber,
        shutdownMsg,
        sessionId,
        contact.id
      );
    }

    logger.info(`Expected shutdown recorded for session ${sessionId} (${dto.reason})`);
    return { status: 'expected_shutdown_acknowledged', expectedShutdown: true };
  }

  /**
   * Durable Scheduled Escalation Engine (Cloud Tasks / Cloud Scheduler trigger)
   * Evaluates active sessions for missed checkin deadlines or missed heartbeats (unexpected disconnection)
   */
  async escalateOverdueSafetySessions(): Promise<{
    evaluatedCount: number;
    escalatedCount: number;
    escalatedSessionIds: string[];
  }> {
    const now = Timestamp.now();
    const nowMillis = now.toMillis();
    const fiveMinutesAgo = Timestamp.fromMillis(nowMillis - 5 * 60 * 1000);

    const activeSessionsSnap = await this.sessionsCol.where('status', '==', 'active').get();
    const activeSessions = activeSessionsSnap.docs.map((d) => d.data() as SafetySessionDoc & { expectedShutdown?: boolean });

    const escalatedSessionIds: string[] = [];

    for (const session of activeSessions) {
      const deadlineMillis = session.scheduledCheckinDeadline.toMillis();
      const lastHeartbeatMillis = session.lastHeartbeatAt.toMillis();

      const isDeadlineOverdue = nowMillis > deadlineMillis;
      const isHeartbeatLost = !session.expectedShutdown && lastHeartbeatMillis < fiveMinutesAgo.toMillis();

      if (isDeadlineOverdue || isHeartbeatLost) {
        logger.warn(
          `Durable Escalation triggered for session ${session.id}: deadlineOverdue=${isDeadlineOverdue}, heartbeatLost=${isHeartbeatLost}`
        );

        // Auto-escalate to Amber alert
        await this.triggerSOS(session.userId, {
          severity: 'amber',
          triggerSource: 'missed_checkin_timeout',
          idempotencyKey: `auto_escalate_${session.id}_${Math.floor(nowMillis / 300000)}`,
          sessionId: session.id,
          notes: isDeadlineOverdue
            ? 'Automatic Amber Escalation: Scheduled safety check-in deadline missed.'
            : 'Automatic Amber Escalation: Unexpected device disconnection (no heartbeat for > 5 mins).',
        });

        await this.sessionsCol.doc(session.id).update({
          severityLevel: 'amber',
          status: 'escalated',
          endedReason: 'timeout',
          updatedAt: now,
        });

        escalatedSessionIds.push(session.id);
      }
    }

    return {
      evaluatedCount: activeSessions.length,
      escalatedCount: escalatedSessionIds.length,
      escalatedSessionIds,
    };
  }

  /**
   * Retrieve the user's currently active safety session, if any
   */
  async getActiveSafetySession(userId: string): Promise<SafetySessionDoc | null> {
    const snap = await this.sessionsCol
      .where('userId', '==', userId)
      .where('status', '==', 'active')
      .limit(1)
      .get();

    if (snap.empty) return null;
    return snap.docs[0].data() as SafetySessionDoc;
  }

  /**
   * List recent SOS alerts created by the user
   */
  async listUserAlerts(userId: string, limit = 20): Promise<EmergencyAlertDoc[]> {
    const snap = await this.alertsCol
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    return snap.docs.map((doc) => doc.data() as EmergencyAlertDoc);
  }
}

export const emergencyService = new EmergencyService();

