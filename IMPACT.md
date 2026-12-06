# Nirbhaya — Social Impact Methodology & Measurement Framework

**Transparency Rule:** Nirbhaya **has not conducted a live municipal or campus field deployment yet**. This document separates **(1) target beneficiary cohorts**, **(2) strictly defined mathematical indicators for pilot measurement**, and **(3) current local verification evidence**. Nirbhaya makes **no unverified claims of crime reduction or prevented incidents**.

---

## 1. Intended Beneficiary Groups

| Group | Core Pain Point Addressed | Relevant Nirbhaya Capability |
| --- | --- | --- |
| **College Students** | Late-evening metro last-mile commutes, hostel curfew/family check-in tension, unverified peer companions. | `Friends First` circles, hostel/campus commute pods, opt-in parent escalation on `Red SOS` only. |
| **Working Women & Shift Commuters** | Variable late-hour travel along poorly lit industrial/IT feeder corridors (e.g., Hinjewadi, Baner, Shivajinagar). | Preference-aware route filtering (`lighting`), expected offline windows, quick infrastructure outage reports. |
| **Solo Travellers & Newcomers** | Unfamiliarity with neighborhoods, language barriers in regional civic channels. | EN/MR/HI observation intake, vetted Pune assistance hubs (`181`, `112`, police/hospital overlay). |
| **Women & Commuters with Disabilities** | Broken ramps, out-of-service metro station lifts, uneven pavement slabs unmapped on navigation apps. | Step-free `access` filter, barrier category tagging (`access_barrier`, `broken_footpath`, `transit`). |
| **Gender-Diverse Individuals** | Marginalized transit riders needing harassment-free community peer verification without exposed profiles. | Anonymous forum toggles, moderator-isolated privacy rules, zero facial gender inference policy. |
| **Campuses & Employers** | Lack of privacy-preserving shuttle/feeder audits without employee location surveillance. | Tenant-scoped institutional case queue & aggregate turnaround metrics (`/institution/*`). |
| **Transport Operators (e.g., Metro Feeders)** | Delayed visibility into station approach hazards (dark gates, broken tactile paving). | Structured hazard reports & independent repair closure verification. |
| **Municipal Ward Authorities** | Duplicate unverified tickets and missing post-repair citizen sign-off. | Corroboration threshold (`neighbour`) + independent closure proof (`reviewer`). |

---

## 2. Measurable Pilot Impact Indicators (Formulas & Governance)

Once an authorized ward/campus pilot collects consent-backed operational data (`consentRecords`), impact is measured exclusively through these auditable formulas:

### Civic Accountability Metrics
1. **Verified Infrastructure Resolution Rate ($R_{\text{res}}$):**
   $$R_{\text{res}} = \frac{\text{Count}(\text{reports with } \texttt{status = 'resolved'} \text{ verified by independent } \texttt{reviewer})}{\text{Count}(\text{confirmed non-duplicate civic reports submitted in window})}$$
   - *Source:* `civicCases` / `infrastructureReports`. *Window:* 30 / 90 days. *Limitation:* Excludes rejected/spam drafts; sensitive to reviewer participation rates.

2. **Median Time to Institutional Action ($T_{\text{assign}}$) & Verified Closure ($T_{\text{close}}$):**
   - $T_{\text{assign}} = \text{median}(t_{\text{assigned}} - t_{\text{confirmed}})$; $T_{\text{close}} = \text{median}(t_{\text{resolved}} - t_{\text{confirmed}})$.
   - *Source:* Case timeline timestamps (`workspace.ts` already computes `meanTimeToAssignmentMs` for sandbox demo timings). *Limitation:* Sandbox timings reflect click speed in demos, not municipal repair speed.

3. **Recurring Hazard Locations Addressed ($N_{\text{recur}}$):**
   - Count of distinct ~110m quantized grid cells (`quantizeCoordinates`) having $\ge 2$ confirmed hazards within 90 days that achieve verified closure and zero reopen events within the subsequent 30 days.

### Route Intelligence & Coverage Metrics
4. **Route Observation Coverage ($C_{\text{seg}}$):**
   $$C_{\text{seg}} = \frac{\text{Corridor segments with active non-expired verified observations}}{\text{Total monitored pilot corridor segments}}$$
   - Already demonstrated interactively via `route-coverage` in [frontend/dashboard/routes.mjs](frontend/dashboard/routes.mjs).

5. **Observation Freshness Rate ($F_{\text{fresh}}$):**
   - Percentage of displayed route conditions updated or re-corroborated within the active `retentionHours` SLA without falling back to `expired` / `UNKNOWN`.

6. **Accessibility Barrier Closure Share ($A_{\text{fix}}$):**
   - Proportion of step-free/`access_barrier`/`broken_footpath`/`transit` cases resolved versus total accessibility submissions, verifying disabled riders are served equitably alongside lighting fixes.

### Personal Continuity, Emergency & Community Health Metrics
7. **Alert Delivery Acceptance Rate ($D_{\text{ok}}$) & Contact Acknowledgement Rate ($K_{\text{ack}}$):**
   - $D_{\text{ok}}$: Share of `emergencyAlerts` reaching `PROVIDER_ACCEPTED` (requires configured SMS/FCM provider); $K_{\text{ack}}$: Share reaching `DEVICE_ACKNOWLEDGED` within target SLA.
   - *Limitation:* Current unconfigured state measures **only** in-workspace state persistence latency, not cellular SMS carrier completion.

8. **Active Safety Check-In Precision (`feedbackType`):**
   - Ratio of `'helpful'` vs `'unnecessary'` / `'false_alarm'` ratings recorded on `POST /api/v1/threat/alerts/:id/feedback`.

9. **User-Reported Commute Confidence ($\Delta C_{\text{survey}}$):**
   - Optional pre/post anonymous Likert confidence scores gated strictly behind explicit `consentRecords` (`pilot/participants/register`). *Cannot be inferred passively.*

10. **Active Community Participation & 30-Day Retention:**
    - Non-spam community threads, verified neighbour corroborations per active week, and opt-in participant retention across pilot cohorts.

---

## 3. Intended Impact vs Measured Local Reality Today

- **Verified Locally Today:** Deterministic calculation of sandbox closure state, `meanTimeToAssignmentMs`, route coverage ratio (`route-coverage`), `UNKNOWN` gating behavior, and alert consent isolation across mocked/emulated runs ([EVALUATION.json](EVALUATION.json)).
- **Not Yet Measured (Requires Field Pilot):** Actual municipal repair speedups, real SMS carrier delivery SLA, bilingual community growth rates, and longitudinal commuter confidence surveys.
