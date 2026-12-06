# NIRBHAYA — Staging Deployment Guide & Infrastructure Runbook

**Document Ref**: NIRBHAYA-OPS-STAGING-GUIDE-v2.0 (Phase 13 Productisation)  
**Target Environment**: Google Cloud Platform / Firebase Staging (`nirbhaya-safety-staging`)  
**Target Region**: `asia-south1` (Mumbai, India)  
**Security Level**: CONFIDENTIAL / DEVOPS ONLY  

---

## 1. Staging Deployment Status & Reality Disclosure

> [!WARNING]
> **LIVE GCP DEPLOYMENT STATUS: UNPROVISIONED / NOT DEPLOYED TO LIVE GCP**  
> As audited during Phase 12 and confirmed in Phase 13, the backend staging environment has **NOT** been deployed to the live Google Cloud Platform or Firebase cloud project `nirbhaya-safety-staging`.
>
> **Exact Environment Blockers on Current Build Host**:
> 1. Neither `firebase-tools` nor the `gcloud` CLI are installed in the host's system PATH.
> 2. No live Google Cloud / Firebase service account credentials (`GOOGLE_APPLICATION_CREDENTIALS`) or active OAuth sessions exist on the workspace machine.
> 3. Cloud network access to Google Cloud provisioning APIs is blocked / unauthenticated.
>
> **Verified Local Status**:
> - **Build Status**: Verified clean compilation (`tsc --noEmit`, `npm run build` producing `dist/`).
> - **Test Status**: Verified 100% pass across 14 test suites and 147 automated unit/integration tests (`npm test`).
> - **Configuration Readiness**: `.firebaserc`, `firebase.json`, `firestore.rules`, and `storage.rules` are fully aligned and emulator-verified.
>
> Any claim in prior reports that Cloud Functions, Secret Manager secrets, or live Firestore collections were active in GCP `asia-south1` was aspirational or simulated. This document provides the definitive, reproducible manual for an authorized DevOps engineer to deploy to live GCP.

---

## 2. Prerequisites & Operator Requirements

The deployment engineer must execute these steps from a designated DevOps bastion host or authorized workstation:

1. **System Tooling**:
   - Node.js LTS: `v20.x` or `v22.x`
   - TypeScript: `5.7.x`
   - Firebase CLI: `npm install -g firebase-tools@^13.0.0`
   - Google Cloud SDK: `gcloud >= 480.0.0`
2. **Authentication & Identity**:
   ```bash
   # Login with authorized DevOps identity
   firebase login
   gcloud auth login
   gcloud auth application-default login
   ```
3. **Project Verification**:
   ```bash
   gcloud config set project nirbhaya-safety-staging
   firebase use staging
   ```

---

## 3. Step-by-Step GCP Infrastructure Provisioning

### 3.1 Enabling Google Cloud APIs
Execute API activation in `asia-south1`:
```bash
gcloud services enable \
  cloudfunctions.googleapis.com \
  firestore.googleapis.com \
  storage.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  identitytoolkit.googleapis.com \
  firebaseappcheck.googleapis.com \
  cloudtasks.googleapis.com \
  cloudscheduler.googleapis.com \
  generativelanguage.googleapis.com \
  geocoding-backend.googleapis.com \
  directions-backend.googleapis.com
```

### 3.2 Secret Manager Provisioning
Sensitive credentials must be injected into Secret Manager, never committed to git:
```bash
# 1. Gemini / Vertex AI Staging API Key
gcloud secrets create NIRBHAYA_GEMINI_API_KEY --replication-policy="automatic"
echo -n "<SECRET_GEMINI_API_KEY>" | gcloud secrets versions add NIRBHAYA_GEMINI_API_KEY --data-file=-

# 2. Google Maps Platform API Key
gcloud secrets create NIRBHAYA_MAPS_API_KEY --replication-policy="automatic"
echo -n "<SECRET_MAPS_API_KEY>" | gcloud secrets versions add NIRBHAYA_MAPS_API_KEY --data-file=-

# 3. SMS Gateway API Key (Fast2SMS / Gupshup)
gcloud secrets create NIRBHAYA_SMS_API_KEY --replication-policy="automatic"
echo -n "<SECRET_SMS_API_KEY>" | gcloud secrets versions add NIRBHAYA_SMS_API_KEY --data-file=-

# 4. Bind secretAccessor role to the Cloud Functions runtime service account
STAGING_SA="nirbhaya-safety-staging@appspot.gserviceaccount.com"
for SECRET in NIRBHAYA_GEMINI_API_KEY NIRBHAYA_MAPS_API_KEY NIRBHAYA_SMS_API_KEY; do
  gcloud secrets add-iam-policy-binding $SECRET \
    --member="serviceAccount:${STAGING_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
```

### 3.3 Cloud Tasks & Scheduler Configuration
For durable, retryable background tasks (e.g. data erasure processing and telemetry cleanup):
```bash
# 1. Create Cloud Tasks Queue for high-reliability background delivery
gcloud tasks queues create sos-delivery-queue \
  --location=asia-south1 \
  --max-dispatches-per-second=100 \
  --max-concurrent-dispatches=50 \
  --max-attempts=5

# 2. Schedule Data Erasure reconciliation cron (Hourly)
gcloud scheduler jobs create http process-deletion-jobs \
  --location=asia-south1 \
  --schedule="0 * * * *" \
  --uri="https://asia-south1-nirbhaya-safety-staging.cloudfunctions.net/processPendingDeletionJobs" \
  --http-method=POST \
  --oidc-service-account-email="${STAGING_SA}"
```

---

## 4. Deploying Security Rules & Firestore Indexes

Deploy the hardened Phase 13 security rules:
```bash
# Deploy Firestore security rules and compound indexes
firebase deploy --only firestore:rules,firestore:indexes --project nirbhaya-safety-staging

# Deploy Cloud Storage security rules
firebase deploy --only storage:rules --project nirbhaya-safety-staging
```

### Post-Deployment Security Invariants to Verify:
1. **Moderator Isolation**: Attempt a read on `safetySessions/{id}` or `locationUpdates/{id}` using a moderator token. Verify that Firestore returns `403 Permission Denied`.
2. **Owner-Only Evidence**: Confirm `privateEvidence/{id}` is inaccessible to non-owners.
3. **Public Unauthenticated Denied**: Confirm all reads and writes fail without an active Firebase ID token.

---

## 5. Cloud Functions & PWA Hosting Deployment

Build TypeScript artifacts and deploy the Gen 2 Cloud Functions and Firebase Hosting:
```bash
# 1. Clean build
npm run clean
npm run build

# 2. Deploy Cloud Functions and Hosting bundle
firebase deploy --only functions,hosting --project nirbhaya-safety-staging
```

### Deployed Endpoints (Expected URLs):
- **Cloud Functions API**: `https://asia-south1-nirbhaya-safety-staging.cloudfunctions.net/api`
- **Firebase Hosting**: `https://nirbhaya-safety-staging.web.app` (and `https://nirbhaya-safety-staging.firebaseapp.com`)
- **API Rewrite**: `https://nirbhaya-safety-staging.web.app/api/v1/*` maps seamlessly to the Cloud Function.

---

## 6. App Check Enforcement Setup

In Firebase Console > App Check > Apps:
1. **Web App (`nirbhaya-safety-staging.web.app`)**:
   - Provider: **reCAPTCHA Enterprise** (or reCAPTCHA v3 for staging).
   - TTL: 1 hour ($3,600$s).
2. **Enforcement State**:
   - Cloud Functions: Set enforcement mode to `Monitoring / Enforced`.
   - Firestore: Set enforcement mode to `Enforced`.
   - Cloud Storage: Set enforcement mode to `Enforced`.

---

## 7. Post-Deployment Smoke Test & Verification

Once deployed by DevOps, execute this verification script against the live staging host:
```bash
export STAGING_HOST="https://nirbhaya-safety-staging.web.app"

# 1. Health check verification
curl -f -s "${STAGING_HOST}/api/v1/health" | jq .

# 2. Verify CORS pre-flight
curl -I -X OPTIONS "${STAGING_HOST}/api/v1/sos" \
  -H "Origin: https://nirbhaya-safety-staging.web.app" \
  -H "Access-Control-Request-Method: POST"

# 3. Verify Public Auth Protection
curl -s -o /dev/null -w "%{http_code}" -X POST "${STAGING_HOST}/api/v1/sos"
# Expected response: 401 Unauthorized
```

---

## 8. Rollback Procedures

If smoke tests reveal critical regressions:
```bash
# Rollback Cloud Functions revision immediately
gcloud functions revisions list --region=asia-south1
PREV_REVISION=$(gcloud functions revisions list --region=asia-south1 --format="value(name)" | sed -n '2p')
gcloud functions deploy api --region=asia-south1 --revision=$PREV_REVISION

# Rollback Hosting to previous release
firebase hosting:rollback --project nirbhaya-safety-staging
```
