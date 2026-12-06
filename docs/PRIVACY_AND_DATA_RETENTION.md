# NIRBHAYA — PRIVACY AND DATA RETENTION SPECIFICATION

**Document Version**: 1.0.0 (Phase 13 Final Productisation)  
**Standard**: India Digital Personal Data Protection (DPDP) Act 2023 & Privacy-First Architecture  
**Status**: `IMPLEMENTED` | `EMULATOR VERIFIED`

---

## 1. SPATIAL DISCRETIZATION VS DIFFERENTIAL PRIVACY

### 1.1 Accurate Mathematical Classification
In strict adherence to independent audit directives:
- NIRBHAYA implements **Deterministic Spatial Discretization / 3-Decimal Coordinate Quantization (~110m grid)** via `quantizeCoordinates()` in [src/utils/geospatial.ts](file:///s:/metrodemo/src/utils/geospatial.ts).
- NIRBHAYA does **NOT** implement certified $(\varepsilon, \delta)$-Differential Privacy:
  - There is no runtime Laplace noise generator sampling $Y \sim \text{Laplace}\left(0, \frac{\Delta f}{\varepsilon}\right)$.
  - There is no active privacy budget composition tracking across repeated queries.
- **Accurate Label**: The platform provides **Spatial Aggregation, Coordinate Rounding, and Small-Cohort Masking**, NOT formal differential privacy.

---

## 2. EXPLICIT LOCATION TELEMETRY STATES

Location telemetry during safety sessions is explicitly classified:

```
+---------------------------------------------------------------------------------------------------------+
|                                    LOCATION TELEMETRY STATES                                            |
+--------------------------+------------------------------------------------------------------------------+
| Location State Enum      | Operational Context & Meaning                                                |
+--------------------------+------------------------------------------------------------------------------+
| CURRENT                  | Fresh GPS coordinates received within the past 60 seconds (accuracy < 30m)   |
| STALE                    | No heartbeat received for > 3 minutes, or GPS accuracy degraded (> 100m)     |
| UNAVAILABLE              | GPS lock not acquired by mobile device (e.g. underground metro transit)      |
| PERMISSION_DENIED        | User revoked location permissions in mobile browser/OS                      |
| BACKGROUND_RESTRICTED    | Mobile browser thread frozen by OS power saver / WebKit 30s background pause|
| UNKNOWN                  | Remote unmapped region or insufficient data points                           |
+--------------------------+------------------------------------------------------------------------------+
```

### 2.1 Missing Heartbeat Policy
> **SAFETY PRINCIPLE**: A missing heartbeat or `STALE` status must **NEVER be interpreted as proof of danger OR proof of safety**.  
> The API explicitly communicates to emergency contacts: *"Heartbeat unverified since [timestamp]. Handset connectivity or browser suspension may have paused tracking."*

---

## 3. PWA FOREGROUND TRACKING REALITY

- **iOS Safari / WebKit**: WebKit forcibly suspends JavaScript timers and geolocation callbacks within **30 seconds** of minimizing the browser tab or locking the device screen.
- **Android Chrome**: OS Doze mode throttles timers to once every 60 seconds and pauses background location polling unless bound to an active Android Foreground Service.
- **Platform Reality**: The Mobile Web PWA is certified strictly for **Foreground Safety Journeys**. Users must keep NIRBHAYA open on their screen during travel. Continuous 24/7 background tracking requires packaging into a native application container with persistent notification permissions.

---

## 4. DATA RETENTION & RETENTION SCHEDULE

```
+---------------------------------------------------------------------------------------------------------+
|                                      DATA RETENTION SCHEDULE                                            |
+--------------------------+-------------------+----------------------------------------------------------+
| Data Category            | Retention Period  | Erasure Workflow                                         |
+--------------------------+-------------------+----------------------------------------------------------+
| Active Safety Sessions   | Journey Duration  | Automatically archived upon completion / cancellation     |
| Safety Heartbeats        | 7 Days            | Automated Firestore TTL policy                           |
| Location Updates History | 30 Days           | Purged post-journey; scrubbed immediately upon erasure   |
| Emergency SOS Records    | 90 Days           | Coordinates & notes wiped on user erasure                |
| Private Evidence Vault   | User Configured   | Physically deleted from Storage bucket upon erasure      |
| In-App Notifications     | 30 Days           | Automatically purged after 30 days                       |
| Audit Security Logs      | 180 Days          | Lawful minimal retention exception (Zero PII)            |
| Deletion Audit Records   | 365 Days          | Compliance proof of lawful data erasure execution        |
+--------------------------+-------------------+----------------------------------------------------------+
```
