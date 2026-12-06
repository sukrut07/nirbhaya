# NIRBHAYA — Disaster Recovery, Backup & Restoration Runbook

**Document Ref**: NIRBHAYA-OPS-DR-2026-v1.0  
**Target Architecture**: Google Cloud Platform / Firestore Enterprise  
**Primary Region**: `asia-south1` (Mumbai) | **Secondary Region**: `asia-south2` (Delhi)  
**Security Classification**: RESTRICTED / DEVOPS & INFRASTRUCTURE RELIABILITY  

---

## 1. Objectives & Compliance Standards

To guarantee continuity for life-safety services while strictly complying with the India Digital Personal Data Protection (DPDP) Act 2023:
- **Recovery Time Objective (RTO)**:
  - Critical SOS and Auth API: $\le 15$ minutes (Automated traffic redirection).
  - Full Database Restoration: $\le 60$ minutes.
- **Recovery Point Objective (RPO)**:
  - Point-in-Time Recovery (PITR): $\le 1$ minute (Continuous transaction write-ahead logs).
  - Cold Storage Managed Snapshots: $\le 24$ hours.
- **Privacy Re-Scrubbing Obligation**:
  Any restored database snapshot must automatically re-execute data erasure against all completed `deletionJobs` to prevent resurrection of deleted users.

---

## 2. Backup Architecture & Storage Lifecycles

```mermaid
graph TD
    subgraph LiveTier["Live Operational Tier (asia-south1)"]
        FS[("Cloud Firestore<br/>(Live Database)")]
        GCS_EV[("Cloud Storage<br/>(Private Evidence)")]
    end

    subgraph ContinuousTier["Continuous Protection (7 Days)"]
        PITR["Firestore PITR<br/>(1-Minute Granularity)"]
    end

    subgraph ColdBackupTier["Cold Archival Tier (asia-south2)"]
        DAILY_EXPORT["Scheduled Export Job<br/>(Cloud Scheduler @ 02:00 IST)"]
        GCS_BACKUP[("gs://nirbhaya-backups-asia-south2<br/>(Locked Vault / 30-Day Lifecycle)")]
    end

    FS -->|Continuous Write Log| PITR
    FS -->|Nightly Export| DAILY_EXPORT --> GCS_BACKUP
    GCS_EV -->|Cross-Region Replication| GCS_BACKUP
```

### 2.1 Firestore Point-in-Time Recovery (PITR)
PITR is enabled natively on the production Firestore instance:
```bash
# Enable PITR on Firestore database
gcloud firestore databases update --project=nirbhaya-safety-prod --enable-pitr
```
- **Granularity**: Any second within the past 7 days.
- **Use Case**: Immediate reversal of catastrophic administrative errors, data corruption, or malicious table modifications.

### 2.2 Automated Daily Cold Snapshots
Configured via Cloud Scheduler and Cloud Functions to trigger Firestore Managed Export:
```bash
# Cloud Scheduler cron job (Nightly at 02:00 IST)
gcloud scheduler jobs create http firestore-nightly-backup \
  --schedule="0 2 * * *" \
  --time-zone="Asia/Kolkata" \
  --uri="https://firestore.googleapis.com/v1/projects/nirbhaya-safety-prod/databases/(default):exportDocuments" \
  --http-method=POST \
  --oauth-service-account-email="nirbhaya-backup-sa@nirbhaya-safety-prod.iam.gserviceaccount.com" \
  --message-body='{
    "outputUriPrefix": "gs://nirbhaya-backups-asia-south2/firestore-daily",
    "collectionIds": []
  }'
```

### 2.3 Storage Bucket Lifecycle Management
Backup buckets enforce an automated 30-day lifecycle rule:
```json
{
  "rule": [
    {
      "action": { "type": "Delete" },
      "condition": { "age": 30 }
    }
  ]
}
```

---

## 3. Disaster Recovery Procedures

### 3.1 Scenario A: Reverting Data Corruption via PITR
If a bug corrupts a subset of collections (e.g. `userSettings` or `trustedContacts`):
```bash
# 1. Select recovery timestamp (e.g., 20 minutes prior)
RECOVERY_TIME="2026-12-01T00:45:00Z"

# 2. Restore database to a new instance for inspection
gcloud firestore databases restore \
  --source-database=projects/nirbhaya-safety-prod/databases/(default) \
  --destination-database=restored-inspection-db \
  --recovery-time="${RECOVERY_TIME}" \
  --project=nirbhaya-safety-prod
```

### 3.2 Scenario B: Complete Regional Outage (Failover to `asia-south2`)
If Google Cloud experiences a complete regional outage in Mumbai (`asia-south1`):

1. **DNS Redirection**:
   Update Cloudflare / Google Cloud Armor routing policy to direct API gateway traffic to the secondary Cloud Run cluster in `asia-south2` (Delhi).
2. **Database Import in Secondary Region**:
   ```bash
   # Import the latest nightly backup into the secondary region database
   LATEST_BACKUP=$(gsutil ls -d gs://nirbhaya-backups-asia-south2/firestore-daily/* | tail -n 1)

   gcloud firestore import ${LATEST_BACKUP} \
     --database="projects/nirbhaya-safety-prod/databases/secondary-delhi" \
     --project=nirbhaya-safety-prod
   ```
3. **Point API Instances to Secondary Database**:
   Set environment variable `FIRESTORE_DATABASE_ID="secondary-delhi"` in Cloud Run service configuration.

---

## 4. Post-Restoration Privacy Re-Scrubbing Protocol

> [!IMPORTANT]
> **CRITICAL LEGAL SAFEGUARD (DPDP ACT 2023)**:  
> Because a restored backup snapshot captures data prior to backup time, it may restore users who legally exercised their Right to Erasure between the backup timestamp and the disaster event.
> 
> Failing to re-purge these users constitutes a serious statutory breach under Indian privacy law.

### Mandatory Post-Restoration Script
Immediately upon completing database import or PITR restoration, operators must execute `reconcileRestoredDeletions.ts`:

```typescript
// scripts/reconcileRestoredDeletions.ts
import { db } from '../src/config/firebase';
import { dataErasureService } from '../src/services/dataErasure.service';

export async function scrubRestoredDatabase(): Promise<void> {
  console.log('Initiating DPDP Post-Restoration Re-Scrubbing...');
  
  // 1. Fetch all completed deletion jobs from persistent audit store
  const completedJobsSnapshot = await db.collection('deletionJobs')
    .where('status', '==', 'COMPLETED')
    .get();

  console.log(`Found ${completedJobsSnapshot.size} historical deletion records.`);

  for (const doc of completedJobsSnapshot.docs) {
    const job = doc.data();
    console.log(`Verifying erasure for user: ${job.userId}`);
    
    // Check if user record was revived by the restoration
    const userDoc = await db.collection('users').doc(job.userId).get();
    if (userDoc.exists) {
      console.warn(`WARNING: User ${job.userId} was revived by backup. Purging immediately...`);
      await dataErasureService.executeErasureJob(doc.id);
    }
  }

  console.log('DPDP Post-Restoration Re-Scrubbing Completed Successfully.');
}
```

---

## 5. Annual Disaster Recovery Drill SOP

Operations teams must conduct a bi-annual disaster recovery drill:
1. **Trigger Drill**: Create an isolated sandbox GCP project `nirbhaya-dr-drill`.
2. **Execute Full Restore**: Pull the latest cold snapshot and restore all 11 collections and Cloud Storage evidence files.
3. **Execute Privacy Re-Scrub**: Run `scrubRestoredDatabase()` and verify 100% absence of deleted accounts.
4. **Execute SOS Stress Test**: Run `tests/phase12SosStress.test.ts` against the restored sandbox instance.
5. **Audit Sign-off**: Record RTO/RPO metrics in the compliance register and archive drill logs.
