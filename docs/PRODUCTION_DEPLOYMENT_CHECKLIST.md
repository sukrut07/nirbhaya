# NIRBHAYA — Production Deployment Checklist & Release Gate Criteria

**Document Ref**: NIRBHAYA-REL-PROD-CHECKLIST-2026-v1.0  
**Target Environment**: Google Cloud Platform / Firebase Production (`nirbhaya-safety-prod`)  
**Production Gate Status**: **BLOCKED / NOT APPROVED FOR PUBLIC PRODUCTION**  
**Review Board**: Independent Safety Committee, Legal Counsel, Chief Technology Officer  

---

## 1. Executive Gate Decision: Production Readiness

> [!CAUTION]
> **GATE DECISION: PUBLIC PRODUCTION LAUNCH IS STRICTLY BLOCKED**  
> While the backend productisation and security hardening in Phase 13 successfully resolve all technical defects and prepare the software for controlled volunteer testing, **NIRBHAYA is NOT authorized for general public release**.
>
> Public release of a life-safety application before establishing institutional law-enforcement integration and native OS background services creates severe real-world hazards for vulnerable users.

---

## 2. Mandatory Production Gate Criteria (8 Pillars)

All eight pillars must be completed, audited, and signed off before any production release ticket can be approved:

```mermaid
graph TD
    P1["1. 90-Day Controlled Pilot Completion<br/>(Stages A, B, C | 0 P0 Failures)"] --> GATE{Production Release Gate}
    P2["2. Police & Emergency MOUs<br/>(112 / 181 SOPs & Beat Integration)"] --> GATE
    P3["3. Native Mobile Architecture<br/>(Android Foreground Service & iOS)"] --> GATE
    P4["4. DPDP Act 2023 Statutory Sign-off<br/>(External Privacy & DPO Audit)"] --> GATE
    P5["5. Multi-Region High Availability<br/>(asia-south1 + asia-south2 Failover)"] --> GATE
    P6["6. Telecom Gateway SLA & Shortcode<br/>(Direct Carrier SMPP Bypassing DND)"] --> GATE
    P7["7. Independent Penetration Testing<br/>(CREST / CERT-In Accredited Firm)"] --> GATE
    P8["8. 24/7 Human Safety Operations (SOC)<br/>(Trained Safety Response Specialists)"] --> GATE
    
    GATE -->|All 8 Signed Off| PROD["Public Production Deployment Approved"]
    GATE -->|Any Pillar Incomplete| BLOCKED["DEPLOYMENT BLOCKED"]
```

---

## 3. Detailed Pillar Verification Matrix

| # | Pillar | Requirement & Target Milestone | Current Status | Required Sign-Off |
|---|---|---|---|---|
| **1** | **Controlled Pilot** | Complete 90-day pilot across 5 Pune corridors (Stage A: 10 internal, Stage B: 30 volunteers, Stage C: 100 participants) with zero unresolved safety failures. | **PENDING PILOT** | Pilot Director & Principal QA Lead |
| **2** | **Institutional MOUs** | Formal operating protocol and mutual dispatch integration with Pune Police 112 Command & Control and 181 Women Helpline. | **NOT COMMENCED** | Municipal Police Liaison & Legal Counsel |
| **3** | **Native Mobile App** | Native Android application with continuous Foreground Service notification and iOS background location entitlements. PWA web app cannot be sole emergency client. | **BLOCKED ON NATIVE APP** | Mobile Engineering Lead |
| **4** | **DPDP 2023 Compliance** | Formal statutory Data Protection Impact Assessment (DPIA), DPO appointment, and verified physical erasure audit under DPDP Act 2023. | **AUDIT READY** | Chief Privacy Officer & Legal Counsel |
| **5** | **Multi-Region HA** | Active-passive multi-region failover between GCP `asia-south1` (Mumbai) and `asia-south2` (Delhi) with automated DNS failover $\le 60\text{s}$. | **SINGLE REGION CONFIGURED** | Principal Cloud Architect |
| **6** | **Telecom Carrier SLA** | Direct SMPP carrier connection with government-registered emergency header (e.g., `VM-NIRBHY`), DND-override exemption, and guaranteed $\le 3\text{s}$ SMS delivery SLA. | **FAST2SMS REST API ONLY** | Telecom Integration Lead |
| **7** | **External Pentest** | Gray-box penetration test and threat modeling by a CERT-In accredited security firm with zero High or Critical vulnerabilities. | **LOCAL TESTED ONLY** | Principal Security Auditor |
| **8** | **Human Safety Ops** | Dedicated 24/7 Safety Operations Center (SOC) staffed by trained trauma-informed responders to handle unacknowledged alerts. | **NOT ESTABLISHED** | Operations Director |

---

## 4. Pre-Production Technical Checklist (Engineering Lead)

When all 8 pillars are satisfied, engineering must verify every technical item prior to production deployment:

### 4.1 Infrastructure & Security
- [ ] Production GCP project `nirbhaya-safety-prod` provisioned in region `asia-south1`.
- [ ] Multi-region Cloud SQL / Firestore replication verified.
- [ ] Google Cloud Armor configured with rate limiting, geo-fencing (India IP prioritization), and OWASP Top 10 rule sets.
- [ ] App Check enforced with hardware-backed Play Integrity (Android) and DeviceCheck/App Attest (iOS).
- [ ] All secrets in Secret Manager with automated rotation schedules (90 days).
- [ ] Zero hardcoded secrets, test API keys, or emulator endpoints in production bundles.

### 4.2 Data & Privacy
- [ ] `firestore.rules` deployed with strict owner-isolation and zero moderator access to private safety telemetry.
- [ ] `storage.rules` deployed with 10MB file size ceiling and private evidence isolation.
- [ ] `DataErasureService` automated cron scheduled and verified via dry-run drill.
- [ ] Coordinate quantization (~110m grid) validated on all public or community endpoints.
- [ ] Small-cohort privacy shield ($k \ge 5$) validated on all supervisory dashboard queries.

### 4.3 Reliability & Performance
- [ ] Emergency SOS endpoint p99 latency verified $< 50\text{ms}$ under $1,000\text{ req/sec}$ synthetic load.
- [ ] Health check endpoint `/api/v1/health` integrated with Cloud Monitoring uptime checks (1-minute intervals).
- [ ] PagerDuty / Opsgenie alert policies configured for P0/P1 incidents with automated telephone escalation.
- [ ] Telephony air-gap verified: zero automated robocalling to 112/181 from backend servers.

---

## 5. Rollback & Kill Switch Strategy

1. **Instant Cloud Armor Block**: Cloud Armor policy to shed non-emergency traffic during a denial-of-service attack.
2. **Emergency Maintenance Mode**: Config flag `EMERGENCY_STANDALONE_MODE=true` pushes clients to local offline fallback (native 112 dialer only).
3. **Traffic Divert**: DNS-level instant switch to cold standby Cloud Run cluster in `asia-south2`.
