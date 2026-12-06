# NIRBHAYA — Account Deletion & Right-to-be-Forgotten Runbook

**Document Ref**: NIRBHAYA-OPS-DEL-2026-v1.0  
**Compliance Standard**: India Digital Personal Data Protection (DPDP) Act 2023, Section 12 (Right to Correction and Erasure)  
**Target Completion SLA**: $\le 48$ Hours (Automated Physical Erasure $\le 60$ Seconds)  
**Security Classification**: RESTRICTED / OPERATIONS & COMPLIANCE ONLY  

---

## 1. Executive Summary & Regulatory Obligation

Under the Digital Personal Data Protection (DPDP) Act 2023, data principals have the unconditional right to withdraw consent and mandate complete erasure of their personal data. Given the extreme sensitivity of safety tracking, high-precision GPS coordinates, emergency contact lists, and recorded audio/image evidence, NIRBHAYA implements a **durable, deterministic, non-reversible physical data erasure pipeline**.

Soft-deletion (e.g., merely toggling `isDeleted: true`) is **insufficient** for compliance and represents an unacceptable privacy hazard. NIRBHAYA mandates complete cascading physical deletion across all 11 primary Firestore collections, Firebase Storage buckets, and Firebase Authentication identity stores.

---

## 2. Technical Architecture: `DataErasureService`

The erasure pipeline is coordinated by `src/services/dataErasure.service.ts` and exposed to mobile clients via authenticated REST API:
- `DELETE /api/v1/users/me` — Initiates an asynchronous deletion job.
- `GET /api/v1/users/me/deletion-status` — Queries job execution state and audit trail.

```mermaid
sequenceDiagram
    autonumber
    participant User as Data Principal (Client)
    participant Auth as Auth Controller
    participant Erasure as DataErasureService
    participant Store as Firestore Collections (11)
    participant Storage as Cloud Storage (Evidence)
    participant FirebaseAuth as Firebase Auth Identity
    participant Audit as Deletion Jobs Store

    User->>Auth: DELETE /api/v1/users/me (Bearer Token)
    Auth->>Erasure: requestAccountDeletion(userId, reason)
    Erasure->>Store: Check active SOS alerts
    alt Active SOS in progress
        Erasure-->>Auth: Throw 409 Conflict (Resolve Active SOS First)
    else No active SOS
        Erasure->>Audit: Create deletionJobs/{jobId} (status: PENDING)
        Erasure->>Store: Mark user status 'DELETION_PENDING'
        Erasure->>FirebaseAuth: Revoke refresh tokens (revokeRefreshTokens)
        Erasure->>Erasure: executeErasureJob(jobId) (Immediate attempt)
        
        par Firestore Physical Purge
            Erasure->>Store: Batch delete across 11 collections
        and Storage Object Purge
            Erasure->>Storage: bucket.deleteFiles({ prefix: 'evidence/{userId}/' })
        and Firebase Auth Removal
            Erasure->>FirebaseAuth: deleteUser(userId)
        end
        
        Erasure->>Audit: Update deletionJobs/{jobId} (status: COMPLETED)
        Erasure-->>Auth: Return DeletionStatusResponse (COMPLETED)
        Auth-->>User: 200 OK (Account permanently purged)
    end
```

---

## 3. Scope of Physical Data Erasure

The cascading erasure operation systematically scrubs data across every storage tier:

| # | Storage Target / Collection | Scope & Method | Handling of Secondary Pointers |
|---|---|---|---|
| 1 | `users/{userId}` | Direct document physical delete (`batch.delete`) | Auth profile, phone number, display name eliminated |
| 2 | `userSettings/{userId}` | Direct document physical delete | UI preferences, notification channels eliminated |
| 3 | `trustedContacts` | Query `where('userId', '==', userId)` | All guardian records, phone numbers, relation tags purged |
| 4 | `trustedCircles` | Query `where('userId', '==', userId)` | Circle definitions and recipient arrays deleted |
| 5 | `safetySessions` | Query `where('userId', '==', userId)` | All live/historic session metadata and route polylines purged |
| 6 | `locationUpdates` | Query `where('userId', '==', userId)` | All historical GPS breadcrumbs and raw lat/lng points destroyed |
| 7 | `safetyHeartbeats` | Query `where('userId', '==', userId)` | All periodic device telemetry, battery, and speed records purged |
| 8 | `emergencyAlerts` | Query `where('userId', '==', userId)` | All historic SOS records and coordinate payloads purged |
| 9 | `alertDeliveries` | Query `where('userId', '==', userId)` | External SMS delivery IDs and notification carrier timestamps purged |
| 10 | `privateEvidence` | Query `where('userId', '==', userId)` | Metadata for audio/photo uploads purged from database |
| 11 | `consentRecords` | Query `where('userId', '==', userId)` | Historic consent tracking records purged |
| 12 | **Firebase Storage** | `bucket.deleteFiles({ prefix: 'evidence/{userId}/' })` | Binary audio `.aac` and photo `.jpg` evidence blobs destroyed |
| 13 | **Firebase Auth** | `admin.auth().deleteUser(userId)` | Authentication credentials, UID mapping, phone hash deleted |
| 14 | `deletionJobs/{jobId}` | Retained for **48 hours** as cryptographically isolated audit receipt | Contains job status, timestamp, record count, NO raw PII |

---

## 4. Safety Hold Policy: Active SOS Exemption

To prevent malicious bad actors from executing account deletion to suppress emergency dispatch or evade active incident investigation:
1. **Safety Check**: When `requestAccountDeletion` is invoked, `DataErasureService` executes a targeted query on `emergencyAlerts` where `userId == targetUserId` and `status == 'active'`.
2. **Rejection Rule**: If an active emergency alert exists:
   - Request is immediately rejected with HTTP `409 Conflict`.
   - Error code: `ACTIVE_EMERGENCY_DELETION_BLOCKED`.
   - Message: *"Account cannot be deleted while an emergency SOS is actively broadcasting. Please resolve or cancel the emergency alert first."*
3. **Escalation Protocol**: If an account deletion is requested via support portal during an active SOS, operations personnel must contact the municipal safety liaison before manual intervention.

---

## 5. Automated Retry Engine & 48-Hour SLA

If a transient network partition or Google Cloud API rate limit interrupts the cascading deletion:
1. **Job Status**: The job transitions to `FAILED` or remains `IN_PROGRESS` with an incremented `retryCount` and logged `lastError`.
2. **Background Cron**: Cloud Scheduler executes `processPendingDeletionJobs` every 60 minutes.
3. **Retry Parameters**:
   - Maximum automated retries: 5 attempts over 24 hours.
   - Exponential backoff: $2^{\text{attempt}} \times 5$ minutes.
4. **Hard SLA Breach**: If a job remains uncompleted after 36 hours, Cloud Monitoring triggers a **P2 Alert** to the DevOps on-call engineer, guaranteeing manual resolution prior to the 48-hour DPDP deadline.

---

## 6. Manual Operator Runbook (Troubleshooting)

### 6.1 Inspecting Pending / Failed Deletion Jobs
To review stuck deletion jobs using the administrative CLI:
```bash
# Query Firestore via Node.js admin runner
npx ts-node -e "
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
async function run() {
  const snapshot = await db.collection('deletionJobs')
    .where('status', 'in', ['PENDING', 'IN_PROGRESS', 'FAILED'])
    .get();
  snapshot.forEach(doc => console.log(doc.id, doc.data()));
}
run();
"
```

### 6.2 Manual Deletion Execution
If a job is stuck due to a corrupt document reference, execute the manual purge script:
```bash
npx ts-node -e "
const { dataErasureService } = require('./src/services/dataErasure.service');
async function forcePurge(jobId) {
  console.log('Force executing deletion job:', jobId);
  await dataErasureService.executeErasureJob(jobId);
  console.log('Purge completed.');
}
forcePurge('JOB_UUID_HERE');
"
```

### 6.3 Backup & Snapshot Retention Caveat
- Firestore Point-in-Time Recovery (PITR) maintains a continuous 7-day revision history.
- Nightly Cold Storage exports maintain a 30-day lifecycle retention policy.
- **Compliance Certification**: Backups are physically overwritten as the retention window slides. In accordance with DPDP Act Section 12 guidelines and ISO/IEC 27701, restoration procedures explicitly exclude or re-purge records for any `userId` present in completed `deletionJobs` audit logs.
