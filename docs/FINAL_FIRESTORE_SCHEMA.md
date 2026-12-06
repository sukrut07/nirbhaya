# NIRBHAYA — FINAL CLOUD FIRESTORE SCHEMA SPECIFICATION

**Document Version**: 1.0.0 (Phase 13 Final Productisation)  
**Region**: `asia-south1` (Mumbai)  
**Database**: Cloud Firestore in Datastore / Native Mode  
**Status**: `IMPLEMENTED` | `EMULATOR VERIFIED`

---

## 1. CANONICAL COLLECTION INVENTORY

The NIRBHAYA database standardizes on 25 canonical collections:

```
+-------------------------------------------------------------------------------------------------------------------+
|                                      CANONICAL FIRESTORE COLLECTIONS                                              |
+-----+---------------------------+-----------------------------------------------+---------------------------------+
| #   | Collection Name           | Primary Responsibility                        | Retention / Erasure Policy      |
+-----+---------------------------+-----------------------------------------------+---------------------------------+
| 1   | users                     | Core user account profiles & privacy presets  | Purged on account erasure       |
| 2   | userSettings              | Configured user preferences & night-mode flags| Purged on account erasure       |
| 3   | trustedContacts           | Emergency guardians & notification permissions| Purged on account erasure       |
| 4   | trustedCircles            | Contact grouping circles (e.g. Family, Campus)| Purged on account erasure       |
| 5   | communities               | Moderated women-centric support communities   | Retained (Civic lifecycle)      |
| 6   | communityMembers          | Community membership and moderation roles     | Purged on account erasure       |
| 7   | posts                     | Public/Anonymous community forum posts        | Anonymized on erasure           |
| 8   | comments                  | Forum thread replies and discussions          | Anonymized on erasure           |
| 9   | votes                     | Upvotes/Downvotes on posts & comments         | Purged on account erasure       |
| 10  | conversations             | Direct 1-on-1 private messaging channels      | Retained per participant active |
| 11  | messages                  | Encrypted direct messages between users       | Purged when both leave          |
| 12  | events                    | Local safety meetups & self-defense workshops | Retained past event date        |
| 13  | eventParticipants         | User RSVPs and workshop attendance            | Purged on account erasure       |
| 14  | safetySessions            | Active & historical safety journeys           | Purged on account erasure       |
| 15  | locationUpdates           | Time-series GPS updates during active sessions| Purged on account erasure       |
| 16  | safetyHeartbeats          | Periodic connectivity and battery pings       | Purged (7-day TTL / erasure)    |
| 17  | emergencyAlerts           | Red & Amber SOS alert records                 | Coordinates wiped on erasure    |
| 18  | alertDeliveries           | Audit trail of push & SMS gateway attempts    | Retained 90 days                |
| 19  | assistancePoints          | Verified police stations, hospitals, helplines| Retained indefinitely           |
| 20  | infrastructureReports     | Crowdsourced dark stretches, broken lights    | Retained (Civic resolution)     |
| 21  | reportVerifications       | Community corroboration upvotes on hazards    | Retained (Civic resolution)     |
| 22  | privateEvidence           | Encrypted vault metadata (audio clips, photos)| Purged along with Storage files |
| 23  | notifications             | In-app notification inbox                     | Purged on account erasure       |
| 24  | auditLogs                 | Tamper-evident operational security audit log | Retained 180 days (Lawful min)  |
| 25  | consentRecords            | Immutable informed research consent records   | Retained (Ethical compliance)   |
| 26  | deletionJobs              | 48-hour physical data erasure tracking jobs   | Retained for compliance proof   |
| 27  | alertFeedback             | Genuine user feedback on alert usefulness     | Retained (De-identified)        |
+-----+---------------------------+-----------------------------------------------+---------------------------------+
```

---

## 2. DETAILED SCHEMA DEFINITIONS & ACCESS POLICIES

### 2.1 Collection: `users`
- **Document ID**: Firebase Auth `uid`
- **Fields**:
  - `uid`: string (required)
  - `fullName`: string (required)
  - `phoneNumber`: string (masked in public responses)
  - `email`: string (optional)
  - `roles`: array of `['user' | 'moderator' | 'civic_agent' | 'admin']` (server-controlled)
  - `accountStatus`: `'active' | 'suspended' | 'deletion_pending' | 'deleted'`
  - `karmaPoints`: number (default 10)
  - `privacySettings`: object (presets: `friends_first`, `private_outing`, `high_alert`)
  - `notificationPreferences`: object (`fcmTokens: string[]`, `pushEnabled: boolean`)
  - `createdAt`, `updatedAt`: Timestamp

### 2.2 Collection: `safetySessions`
- **Document ID**: Auto-generated UUID
- **Fields**:
  - `userId`: string (owner)
  - `status`: `'active' | 'completed' | 'cancelled' | 'escalated'`
  - `destinationName`: string (optional)
  - `destinationCoordinates`: GeoPoint (optional)
  - `expectedDurationMinutes`: number
  - `scheduledCheckinDeadline`: Timestamp
  - `lastHeartbeatAt`: Timestamp
  - `locationState`: `'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'PERMISSION_DENIED' | 'BACKGROUND_RESTRICTED' | 'UNKNOWN'`
  - `lastKnownLocation`: object (GeoPoint, accuracyMeters, connectivity, isPwaClient, trackingLimitationNotice)
  - `severityLevel`: `'green' | 'amber' | 'red'`
  - `authorizedContactIds`: array of string (trusted contact IDs permitted to view)
  - `sharingToken`: string (ephemeral web viewing token)
  - `clientPlatform`: `'pwa' | 'native_android' | 'native_ios'`
  - `trackingLimitationNotice`: string (explains browser background freezing)
  - `startedAt`, `endedAt`: Timestamp
- **Access Rule**: Read allowed ONLY to owner and contacts in `authorizedContactIds`. Moderator access FORBIDDEN.

### 2.3 Collection: `emergencyAlerts`
- **Document ID**: Auto-generated UUID
- **Fields**:
  - `userId`: string (owner; scrubbed to `'anonymized_erased_user'` upon erasure)
  - `sessionId`: string (optional)
  - `severity`: `'amber' | 'red'`
  - `triggerSource`: `'manual_button' | 'volume_key' | 'missed_checkin_timeout' | 'fall_detected'`
  - `status`: `'active' | 'acknowledged' | 'cancelled' | 'resolved'`
  - `idempotencyKey`: string (unique per request, deduplicated over 60s)
  - `lastKnownLocation`: object (GeoPoint, accuracy, timestamp; wiped upon erasure)
  - `notifiedContacts`: array of objects:
    - `contactId`: string
    - `name`: string
    - `phoneNumber`: string
    - `channel`: `'push' | 'sms' | 'voice'`
    - `deliveryStatus`: `'REQUEST_ACCEPTED' | 'ALERT_PERSISTED' | 'NOTIFICATION_QUEUED' | 'PROVIDER_ACCEPTED' | 'DEVICE_ACKNOWLEDGED' | 'DELIVERY_FAILED'`
    - `providerMessageId`: string (optional gateway transaction ID)
    - `acknowledgedAt`: Timestamp (optional handset pingback)
  - `officialEmergencyServicesPresented`: boolean (true)
  - `policeStationDispatched`: boolean (strictly false unless verified direct API bridge)
  - `notes`: string
  - `createdAt`, `resolvedAt`: Timestamp

### 2.4 Collection: `deletionJobs`
- **Document ID**: `del_${uuid}`
- **Fields**:
  - `id`: string
  - `userId`: string
  - `status`: `'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'`
  - `requestedAt`: Timestamp
  - `scheduledFor`: Timestamp (48-hour completion SLA)
  - `completedAt`: Timestamp (optional)
  - `retryCount`: number (0 to 3)
  - `maxRetries`: number (3)
  - `purgedCollections`: array of string
  - `purgedStorageFilesCount`: number
  - `errorMessage`: string (optional)
  - `retainedAuditLogsOnly`: boolean (true)

### 2.5 Collection: `alertFeedback`
- **Document ID**: Auto-generated or eventId
- **Fields**:
  - `id`: string
  - `alertId`: string
  - `userId`: string
  - `feedbackType`: `'helpful' | 'unnecessary' | 'false_alarm' | 'missed_obstacle'`
  - `comments`: string (optional)
  - `pilotAreaKey`: string (optional corridor identifier)
  - `createdAt`: Timestamp
