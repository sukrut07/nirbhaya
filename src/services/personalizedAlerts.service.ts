import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import { ProactiveSafetyAlert } from '../types/threat.types';
import { logger } from '../utils/logger';

export type AlertType =
  | 'hazard_proximity'
  | 'dark_stretch'
  | 'low_assistance'
  | 'stale_data_warning'
  | 'checkin_reminder'
  | 'weather_impact'
  | 'route_disruption';

export type AlertSeverity = 'low' | 'medium' | 'high' | 'urgent';

export interface UserAlertPreferences {
  userId: string;
  enabledAlertTypes: AlertType[];
  minimumSeverity: AlertSeverity;
  quietHours: {
    enabled: boolean;
    startHour: number; // e.g. 23 (11 PM)
    endHour: number; // e.g. 6 (6 AM)
  };
  vibrationEnabled: boolean;
  pushEnabled: boolean;
  debounceCooldownMinutes: number; // Cooldown to avoid duplicate alert fatigue
  updatedAt: string;
}

export interface UserAlertEvent {
  id: string;
  userId: string;
  alertId: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  suggestedAction: string;
  timestamp: string;
  isDismissed: boolean;
  userFeedback?: 'helpful' | 'unnecessary' | 'false_alarm';
}

export class PersonalizedAlertsService {
  private prefsCol = db.collection('userAlertPreferences');
  private eventsCol = db.collection('userAlertEvents');

  // In-memory caches for fast evaluation & testing
  private prefsCache: Map<string, UserAlertPreferences> = new Map();
  private eventsCache: Map<string, UserAlertEvent[]> = new Map();
  private lastAlertTimestamps: Map<string, number> = new Map(); // key: `${userId}_${type}`

  private readonly severityRank: Record<AlertSeverity, number> = {
    low: 1,
    medium: 2,
    high: 3,
    urgent: 4,
  };

  /**
   * Retrieves or creates default alert preferences for a user
   */
  async getUserPreferences(userId: string): Promise<UserAlertPreferences> {
    if (this.prefsCache.has(userId)) {
      return this.prefsCache.get(userId)!;
    }

    try {
      const snap = await this.prefsCol.doc(userId).get();
      if (snap.exists) {
        const data = snap.data() as UserAlertPreferences;
        this.prefsCache.set(userId, data);
        return data;
      }
    } catch (err) {
      logger.warn('Failed to load alert preferences from Firestore; using defaults', { err });
    }

    const defaultPrefs: UserAlertPreferences = {
      userId,
      enabledAlertTypes: [
        'hazard_proximity',
        'dark_stretch',
        'low_assistance',
        'stale_data_warning',
        'checkin_reminder',
        'weather_impact',
        'route_disruption',
      ],
      minimumSeverity: 'low',
      quietHours: {
        enabled: false,
        startHour: 23,
        endHour: 6,
      },
      vibrationEnabled: true,
      pushEnabled: true,
      debounceCooldownMinutes: 15,
      updatedAt: new Date().toISOString(),
    };

    this.prefsCache.set(userId, defaultPrefs);
    return defaultPrefs;
  }

  /**
   * Updates user alert preferences
   */
  async updateUserPreferences(
    userId: string,
    updates: Partial<UserAlertPreferences>
  ): Promise<UserAlertPreferences> {
    const current = await this.getUserPreferences(userId);
    const updated: UserAlertPreferences = {
      ...current,
      ...updates,
      userId,
      updatedAt: new Date().toISOString(),
    };

    this.prefsCache.set(userId, updated);

    try {
      await this.prefsCol.doc(userId).set(updated);
    } catch (err) {
      logger.warn('Failed to persist alert preferences to Firestore; kept in memory', { err });
    }

    return updated;
  }

  /**
   * Evaluates and dispatches a personalized alert considering user preferences, quiet hours, and debouncing
   */
  async dispatchPersonalizedAlert(
    userId: string,
    alert: ProactiveSafetyAlert
  ): Promise<UserAlertEvent | null> {
    const prefs = await this.getUserPreferences(userId);

    // 1. Check if alert type is enabled
    if (!prefs.enabledAlertTypes.includes(alert.type as AlertType)) {
      logger.info(`Alert ${alert.type} suppressed: disabled by user ${userId}`);
      return null;
    }

    // 2. Check minimum severity threshold
    const alertRank = this.severityRank[alert.priority] || 1;
    const minRank = this.severityRank[prefs.minimumSeverity] || 1;
    if (alertRank < minRank) {
      logger.info(`Alert ${alert.title} suppressed: below severity threshold (${alert.priority} < ${prefs.minimumSeverity})`);
      return null;
    }

    // 3. Check quiet hours (unless priority is urgent)
    if (prefs.quietHours.enabled && alert.priority !== 'urgent') {
      const currentHour = new Date().getHours();
      const inQuietHours =
        prefs.quietHours.startHour > prefs.quietHours.endHour
          ? currentHour >= prefs.quietHours.startHour || currentHour < prefs.quietHours.endHour
          : currentHour >= prefs.quietHours.startHour && currentHour < prefs.quietHours.endHour;

      if (inQuietHours) {
        logger.info(`Alert ${alert.title} suppressed: active quiet hours (${prefs.quietHours.startHour}:00 - ${prefs.quietHours.endHour}:00)`);
        return null;
      }
    }

    // 4. Debounce check: prevent repeated alerts of the same type within cooldown window
    const debounceKey = `${userId}_${alert.type}`;
    const lastSent = this.lastAlertTimestamps.get(debounceKey) || 0;
    const cooldownMs = prefs.debounceCooldownMinutes * 60 * 1000;
    if (Date.now() - lastSent < cooldownMs && alert.priority !== 'urgent') {
      logger.info(`Alert ${alert.type} debounced: cooldown active for user ${userId}`);
      return null;
    }

    // Record alert event
    this.lastAlertTimestamps.set(debounceKey, Date.now());

    const event: UserAlertEvent = {
      id: uuidv4(),
      userId,
      alertId: alert.alertId,
      type: alert.type as AlertType,
      severity: alert.priority,
      title: alert.title,
      message: alert.message,
      suggestedAction: alert.suggestedAction,
      timestamp: new Date().toISOString(),
      isDismissed: false,
    };

    const userHistory = this.eventsCache.get(userId) || [];
    userHistory.unshift(event);
    if (userHistory.length > 100) userHistory.pop();
    this.eventsCache.set(userId, userHistory);

    try {
      await this.eventsCol.doc(event.id).set(event);
    } catch (err) {
      logger.warn('Failed to persist user alert event to Firestore; kept in memory', { err });
    }

    return event;
  }

  /**
   * Dismisses an active alert
   */
  async dismissAlert(userId: string, eventId: string): Promise<boolean> {
    const userHistory = this.eventsCache.get(userId) || [];
    const event = userHistory.find((e) => e.id === eventId);
    if (event) {
      event.isDismissed = true;
    }

    try {
      await this.eventsCol.doc(eventId).update({ isDismissed: true });
      return true;
    } catch (err) {
      logger.warn('Failed to update dismissed status in Firestore; updated in memory', { err });
      return !!event;
    }
  }

  /**
   * Records user feedback on alert usefulness
   */
  async recordAlertFeedback(
    userId: string,
    eventId: string,
    feedback: 'helpful' | 'unnecessary' | 'false_alarm'
  ): Promise<boolean> {
    const userHistory = this.eventsCache.get(userId) || [];
    const event = userHistory.find((e) => e.id === eventId);
    if (event) {
      event.userFeedback = feedback;
    }

    try {
      await this.eventsCol.doc(eventId).update({ userFeedback: feedback });
      // Persist to dedicated alertFeedback collection for operational dashboard reconciliation
      await db.collection('alertFeedback').doc(eventId).set({
        id: eventId,
        alertId: eventId,
        userId,
        feedbackType: feedback,
        createdAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      logger.warn('Failed to update alert feedback in Firestore; updated in memory', { err });
      return !!event;
    }
  }

  /**
   * Retrieves notification and alert history for a user
   */
  async getAlertHistory(userId: string, limit: number = 30): Promise<UserAlertEvent[]> {
    const userHistory = this.eventsCache.get(userId) || [];
    return userHistory.slice(0, limit);
  }
}

export const personalizedAlertsService = new PersonalizedAlertsService();
