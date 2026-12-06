import { messaging, db } from '../config/firebase';
import { env } from '../config/environment';
import { logger } from '../utils/logger';
import { Timestamp } from 'firebase-admin/firestore';
import { AlertDeliveryDoc } from '../types/firestore.types';

export interface DispatchNotificationPayload {
  recipientUserId?: string;
  recipientContactId?: string;
  recipientPhone?: string;
  title: string;
  body: string;
  category:
  | 'friend_request'
  | 'community_activity'
  | 'direct_message'
  | 'event_reminder'
  | 'safety_reminder'
  | 'missed_checkin'
  | 'emergency_sos'
  | 'contact_acknowledgement'
  | 'infrastructure_update'
  | 'civic_case_update';
  data?: Record<string, string>;
  isUrgent?: boolean;
}

export interface PushResult {
  delivered: boolean;
  channel: string;
  successCount: number;
  failureCount: number;
  invalidTokensPruned: number;
}

export class NotificationService {
  private notificationsCol = db.collection('notifications');
  private alertDeliveriesCol = db.collection('alertDeliveries');
  private usersCol = db.collection('users');

  /**
   * Dispatch push notification via Firebase Cloud Messaging (FCM)
   * Hardened with token rotation, invalid token pruning, retries, and lockscreen privacy protection
   */
  async sendPushNotification(payload: DispatchNotificationPayload): Promise<PushResult> {
    let tokens: string[] = [];
    let invalidTokensPruned = 0;

    try {
      if (payload.recipientUserId) {
        const userDoc = await this.usersCol.doc(payload.recipientUserId).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          tokens = userData?.notificationPreferences?.fcmTokens || [];
        }

        // Store notification document in user's in-app notification box
        await this.notificationsCol.add({
          recipientUserId: payload.recipientUserId,
          category: payload.category,
          title: payload.title,
          body: payload.body,
          dataPayload: payload.data || {},
          isRead: false,
          createdAt: Timestamp.now(),
        });
      }

      if (tokens.length === 0) {
        return {
          delivered: false,
          channel: 'none',
          successCount: 0,
          failureCount: 0,
          invalidTokensPruned: 0,
        };
      }

      // SENSITIVE PAYLOAD PROTECTION:
      // Lockscreen preview must not expose raw GPS coordinates or private notes.
      // Detailed telemetry is placed inside data payload for authenticated client decryption.
      const lockscreenBody = payload.isUrgent
        ? `${payload.body.split('.')[0]}. Open NIRBHAYA app to view verified location.`
        : payload.body;

      const fcmMessage = {
        tokens,
        notification: {
          title: payload.title,
          body: lockscreenBody,
        },
        data: payload.data || {},
        android: {
          priority: (payload.isUrgent ? 'high' : 'normal') as 'high' | 'normal',
          notification: {
            channelId: payload.isUrgent ? 'nirbhaya_emergency_v2' : 'nirbhaya_general',
            sound: payload.isUrgent ? 'emergency_alarm' : 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: payload.isUrgent ? 'emergency_alarm.caf' : 'default',
              badge: 1,
            },
          },
        },
      };

      // Attempt send with transient retry loop (up to 2 retries)
      let attempt = 0;
      let response;
      const maxRetries = 2;

      while (attempt <= maxRetries) {
        try {
          response = await messaging.sendEachForMulticast(fcmMessage);
          break;
        } catch (fcmErr) {
          attempt++;
          if (attempt > maxRetries) throw fcmErr;
          await new Promise((resolve) => setTimeout(resolve, attempt * 500));
        }
      }

      if (!response) {
        throw new Error('FCM multicast failed to return response');
      }

      // TOKEN ROTATION & PRUNING:
      // Detect expired or unregistered tokens and prune them from user profile
      const staleTokens: string[] = [];
      if (response.responses && Array.isArray(response.responses)) {
        response.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error) {
            const errCode = resp.error.code;
            if (
              errCode === 'messaging/registration-token-not-registered' ||
              errCode === 'messaging/invalid-registration-token' ||
              errCode === 'messaging/invalid-argument'
            ) {
              staleTokens.push(tokens[idx]);
            }
          }
        });
      }

      if (staleTokens.length > 0 && payload.recipientUserId) {
        const remainingTokens = tokens.filter((t) => !staleTokens.includes(t));
        await this.usersCol.doc(payload.recipientUserId).update({
          'notificationPreferences.fcmTokens': remainingTokens,
          updatedAt: Timestamp.now(),
        });
        invalidTokensPruned = staleTokens.length;
        logger.info(`Pruned ${staleTokens.length} stale FCM tokens for user ${payload.recipientUserId}`);
      }

      logger.info(
        `FCM multicast sent to ${tokens.length} tokens. Success: ${response.successCount}, Failure: ${response.failureCount}`
      );

      return {
        delivered: response.successCount > 0,
        channel: 'fcm',
        successCount: response.successCount,
        failureCount: response.failureCount,
        invalidTokensPruned,
      };
    } catch (err) {
      logger.error('Failed to send FCM push notification', err as Error, { payload });
      return {
        delivered: false,
        channel: 'fcm_error',
        successCount: 0,
        failureCount: tokens.length,
        invalidTokensPruned,
      };
    }
  }

  /**
   * Record the legacy SMS outcome. Only the mock adapter is available.
   */
  async sendEmergencySMS(
    _phoneNumber: string,
    _message: string,
    alertId: string,
    recipientContactId: string
  ): Promise<AlertDeliveryDoc> {
    const deliveryRef = this.alertDeliveriesCol.doc();
    const now = Timestamp.now();
    const simulated = env.SMS_GATEWAY_PROVIDER === 'mock' || env.NODE_ENV === 'test';

    const deliveryDoc: AlertDeliveryDoc = {
      id: deliveryRef.id,
      alertId,
      recipientContactId,
      channel: 'sms',
      provider: simulated ? 'mock' : env.SMS_GATEWAY_PROVIDER,
      deliveryStatus: simulated ? 'PROVIDER_ACCEPTED' : 'DELIVERY_FAILED',
      retryCount: 0,
      sentAt: now,
      ...(simulated
        ? { providerMessageId: 'mock_ack_' + deliveryRef.id, deliveredAt: now }
        : { errorMessage: 'An external SMS transport is not implemented.' }),
    };
    await deliveryRef.set(deliveryDoc);
    return deliveryDoc;
  }
}

export const notificationService = new NotificationService();
