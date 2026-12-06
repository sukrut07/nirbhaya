# NIRBHAYA — Incident Response & Safety Escalation Plan

**Document Ref**: NIRBHAYA-SEC-INCIDENT-RESPONSE-v2.0 (Phase 13 Productisation)  
**Authority**: Safety Ethics Committee & Principal Reliability Engineer  
**Scope**: Controlled Volunteer Pilot (Pune) & Future Production Deployments  
**Review Frequency**: Bi-Weekly during Pilot Operations  
**Classification**: RESTRICTED / SAFETY & SECURITY TEAMS ONLY  

---

## 1. Incident Severity Classification Matrix (P1–P4)

NIRBHAYA operates on a life-safety critical SLA. All incidents are categorized according to user physical risk, data confidentiality, and service availability:

| Severity | Definition & Scope | Target Response SLA | Target Resolution SLA | Primary Incident Commander | Immediate Remediation Action |
|---|---|---|---|---|---|
| **P1 — Critical Safety / SOS Degradation** | Complete failure of Emergency SOS dispatch (`/api/v1/sos`); SMS carrier outage; Firebase Auth outage preventing emergency login. | **Immediate ($\le 5$ mins)** | **$\le 30$ mins** | On-Call Reliability Engineer & Safety Director | Declare P1 War Room; trigger PWA offline fallback banner; instruct client apps to force-display native 112/181 dialers. |
| **P2 — Privacy & Data Exposure Breach** | Security rule misconfiguration; unauthorized read of private location telemetry; non-compliance with 48-hr deletion SLA. | **$\le 15$ mins** | **$\le 2$ hours** | Principal Security Architect & DPO | Revoke affected user tokens; deploy emergency Firestore security rules; isolate compromised records; log breach report under DPDP Act. |
| **P3 — Service Degradation / External API** | OpenStreetMap Overpass outage; Open-Meteo weather API failure; delay in civic infrastructure report ingestion. | **$\le 1$ hour** | **$\le 8$ hours** | Data Platform Engineer | Trip circuit breakers; switch to astronomical ephemeris fallback; display `UNKNOWN` safety score on affected corridors. |
| **P4 — Low Priority / Telemetry Drift** | Cosmetic web UI glitches; localized GPS jitter ($<50\text{m}$); non-critical dashboard visualization delay. | **$\le 4$ hours** | **$\le 24$ hours** | Frontend / Mobile QA Engineer | Triage issue into standard sprint backlog; patch in next scheduled release cycle. |

---

## 2. P1 Runbook: Emergency SOS Degradation

If monitoring detects elevated error rates ($> 1\%$) or latency spikes ($> 200\text{ms}$) on `POST /api/v1/sos`:

```mermaid
sequenceDiagram
    autonumber
    participant Mon as Cloud Monitoring / Healthcheck
    participant Eng as On-Call Safety Engineer
    participant PWA as Client Mobile PWA
    participant SMS as Telecom Gateway (SMS)
    participant Police as 112 / Emergency Helpline

    Mon->>Eng: Automated PagerDuty Alert (P1 SOS Degraded)
    Eng->>Eng: Declare Severity 1 Incident in War Room
    par Client Autonomous Fallback
        PWA->>PWA: Detects API Error (HTTP 5xx / Network Timeout)
        PWA->>PWA: Display Standalone Emergency Banner
        PWA->>Police: User 1-Tap Direct Native Call (tel:112)
    and Server Failover
        Eng->>SMS: Verify SMS Gateway API Status
        alt SMS Gateway Down
            Eng->>Eng: Switch to secondary carrier gateway (Gupshup / Twilio)
        else Backend Down
            Eng->>Eng: Rollback Cloud Functions revision or failover to asia-south2
        end
    end
    Eng->>Mon: Verify SOS latency < 50ms & 100% success rate
    Eng->>Eng: Stand down War Room; initiate 24-hr RCA
```

### Detailed Operator Steps:
1. **Declare Incident**: Open dedicated P1 Incident Channel (`#incident-p1-sos`).
2. **Verify Telephony Air-Gap**: Re-confirm that the backend is NOT attempting automated robocalls to 112/181 (preserving the life-critical air-gap).
3. **Inspect Gateway Latencies**:
   ```bash
   curl -f -s "https://asia-south1-nirbhaya-safety-staging.cloudfunctions.net/api/v1/health" | jq .
   ```
4. **Trigger Standalone Emergency Banner**:
   If Cloud Functions are unresponsive, activate the emergency CDN maintenance edge rule. This forces the PWA to present the high-contrast offline emergency interface with direct-dial links to **112 (Police)** and **181 (Women Helpline)**.
5. **Carrier Failover**:
   If SMS dispatch is failing due to carrier throttling, update Secret Manager secret `NIRBHAYA_SMS_API_KEY` to switch traffic to the secondary carrier gateway.

---

## 3. P2 Runbook: Privacy Breach & Unauthorized Data Access

If a vulnerability or misconfiguration exposes user GPS breadcrumbs, safety sessions, or private evidence:

1. **Immediate Lockdown**:
   Deploy the lockdown security rules to cut off public reads:
   ```bash
   firebase deploy --only firestore:rules --project nirbhaya-safety-prod
   ```
2. **Session & Token Invalidation**:
   Execute mass token revocation for potentially compromised user sessions via Firebase Admin SDK:
   ```bash
   npx ts-node -e "
   const admin = require('firebase-admin');
   admin.initializeApp();
   async function revoke(uid) {
     await admin.auth().revokeRefreshTokens(uid);
     console.log('Revoked tokens for user:', uid);
   }
   "
   ```
3. **Forensic Audit**:
   Inspect Cloud Audit Logs to determine the exact IP addresses, caller UIDs, and timestamps of all unauthorized document read requests.
4. **Regulatory & User Disclosure**:
   In accordance with the India DPDP Act 2023, Section 8(6), prepare a formal Data Breach Notification to the Data Protection Board of India (DPBI) and notify affected data principals within 72 hours.

---

## 4. Triage Escalation Matrix & Contact Directory

| Role | Responsibility | Contact Method | Escalation SLA |
|---|---|---|---|
| **Incident Commander** | Overall triage leadership, war room management, executive updates | PagerDuty / Emergency Phone | Immediate (0–5 mins) |
| **Backend Reliability Lead** | Cloud Functions, Firestore rules, database scaling, API gateway | PagerDuty / Slack `@backend-oncall` | $\le 10$ mins |
| **Safety Lead & Police Liaison** | Coordination with Pune Police 112 command center, volunteer check-in | Direct Emergency Mobile | $\le 10$ mins |
| **Data Protection Officer (DPO)** | Legal evaluation, DPDP breach reporting, regulatory compliance | Email `dpo@nirbhaya.internal` & Phone | $\le 30$ mins |
| **Pilot Director** | Participant communications, safety drill postponement, volunteer welfare | Direct Emergency Mobile | $\le 15$ mins |

---

## 5. False Alarm & Panic Prevention Protocol

To prevent public alarm, distress, or unnecessary load on municipal emergency services:
1. **15-Minute Debounce Protection**: Non-emergency contextual alerts enforce a 15-minute cooldown per geographic grid cell.
2. **Cancellation Broadcast ("All Clear")**:
   When an active SOS is cancelled by the user (`POST /api/v1/sos/:id/cancel`):
   - The backend immediately pushes an **"All Clear — User Safe"** notification to all recipients in the trusted circle.
   - PWA resets to the normal monitoring state without residual alert indicators.
3. **Post-Incident Blameless Post-Mortem**:
   Within 24 hours of any P1 or P2 resolution, the incident commander must publish an RCA covering:
   - Root cause and contributing factors.
   - Detection time vs resolution time.
   - Concrete preventative code and infrastructure remediations.
