# NIRBHAYA — Data Pipeline Operations & Geospatial Threat Intelligence Runbook

**Document Ref**: NIRBHAYA-OPS-DATA-2026-v1.0  
**Target Architecture**: Node.js 20 / TypeScript / Google Cloud Platform  
**Operational Scope**: NCRB 2022 Ingestion, Open-Meteo Live Integration, OpenStreetMap Overpass Harvester  
**Security Classification**: CONFIDENTIAL / DATA ENGINEERING & AI RELIABILITY  

---

## 1. Pipeline Overview & Design Philosophy

The NIRBHAYA Data Intelligence Engine continuously ingests and synthesizes multi-modal geospatial data to compute route safety scores and trigger contextual personal alerts. 

### Core Architectural Safeguards:
1. **Zero Impact on Emergency SOS (Air-Gap)**: All data pipeline ingestion, caching, and AI inference run strictly out-of-band. Emergency SOS dispatch does NOT query the data pipeline or wait on external network calls.
2. **Honest Data Lineage**: Synthetic or static calibration baselines are strictly segregated from live operational data. Seed data is explicitly tagged `isLive: false`.
3. **Explicit Handling of Incomplete Coverage**: When geospatial features are sparse (coverage index $< 0.30$), the system outputs `UNAVAILABLE` / `UNKNOWN` rather than fabricating risk scores.
4. **Capped Static Weighting**: Historical reported crime data (NCRB) is permanently capped at a maximum fusion weight of $0.52$ to prevent systemic reporting bias from blinding dynamic safety scores.

```mermaid
flowchart TD
    subgraph ExternalSources["External Public Data Sources"]
        NCRB_SRC["NCRB Crime in India (2022)<br/>OGD License India"]
        METEO_SRC["Open-Meteo Live API<br/>Weather & Solar Ephemeris"]
        OSM_SRC["OpenStreetMap Overpass API<br/>ODbL License"]
    end

    subgraph IngestionEngines["Ingestion & Validation Pipelines"]
        NCRB_INGEST["NCRB Ingestion Pipeline<br/>Schema Validation & Normalization"]
        METEO_CLIENT["Open-Meteo REST Client<br/>TTL: 3600s + Ephemeris Fallback"]
        OSM_CLIENT["Overpass API Harvester<br/>Bounded Retries & Corridor Clamping"]
    end

    subgraph StorageTiers["Firestore Operational Stores"]
        NCRB_STORE[("ncrbCrimeStats<br/>(District Aggregations)")]
        METEO_CACHE[("weatherCache<br/>(1-Hour TTL)")]
        OSM_STORE[("infrastructureReports<br/>(POIs, Lamps, Police)")]
    end

    subgraph ThreatEngine["Threat Assessment Engine"]
        FUSION["Multi-Model Threat Fusion<br/>w_ncrb ≤ 0.52 | Bounded Confidence"]
    end

    NCRB_SRC -->|Annual Sync / CSV| NCRB_INGEST --> NCRB_STORE
    METEO_SRC -->|Live REST Query| METEO_CLIENT --> METEO_CACHE
    OSM_SRC -->|Corridor Harvester| OSM_CLIENT --> OSM_STORE

    NCRB_STORE --> FUSION
    METEO_CACHE --> FUSION
    OSM_STORE --> FUSION
    FUSION -->|"Score + Confidence (Coverage ≥ 0.30)"| API["Route & Context API"]
```

---

## 2. NCRB Crime Data Pipeline

### 2.1 Data Provenance & Licensing
- **Source**: National Crime Records Bureau (NCRB), Ministry of Home Affairs, Government of India.
- **Dataset**: *Crime in India 2022* (Table 3A.1 — Crimes against Women, District-wise).
- **License**: Open Government Data (OGD) License — India.
- **Geographic Coverage**: District level across Maharashtra (with specific focus on Pune City and Pune Rural districts).
- **Temporal Coverage**: 2022 (Latest official published district-level release).

### 2.2 Operational Limitations & Weight Capping
> [!IMPORTANT]
> **Historical Reporting Bias Notice**: NCRB statistics reflect historical *reported* incidents at district scale. They do not indicate real-time street-level danger and may be skewed by reporting propensity.
> 
> To mitigate discrimination against specific neighborhoods:
> 1. NCRB normalized district score weight is mathematically capped at $w_{\text{NCRB}} \le 0.52$.
> 2. The score is combined with live environmental factors ($w_{\text{env}} = 0.28$) and real-time infrastructure/crowd telemetry ($w_{\text{infra}} = 0.20$).

### 2.3 Ingestion Execution
The ingestion script normalizes district populations, computes rates per 100,000 population, and stores records in Firestore collection `ncrbCrimeStats`:
```bash
# Execute NCRB Ingestion Runner
npx ts-node src/scripts/ingestNcrbData.ts
```

---

## 3. Open-Meteo Weather & Environmental Pipeline

### 3.1 Service Configuration
- **Endpoint**: `https://api.open-meteo.com/v1/forecast`
- **Parameters**: `latitude`, `longitude`, `current_weather=true`, `hourly=visibility,cloudcover,precipitation`
- **License**: Creative Commons Attribution 4.0 International (CC BY 4.0).

### 3.2 Caching & Ephemeris Fallback
To avoid rate limits and guarantee low latency ($<20$ms):
1. **In-Memory / Firestore Cache**: Weather data is cached by quantized coordinate ($0.01^\circ \approx 1.1\text{km}$) with a 1-hour TTL ($3,600$ seconds).
2. **Astronomical Solar Ephemeris Fallback**:
   If the Open-Meteo API is unreachable (HTTP 5xx, timeout, or DNS failure), the pipeline automatically transitions to the internal `astronomicalCalculator.ts`. It calculates the precise solar zenith angle based on UTC timestamp and latitude/longitude to determine twilight/night condition without network dependence:
   $$\text{Solar Elevation Angle} = \arcsin(\sin \phi \sin \delta + \cos \phi \cos \delta \cos H)$$
   - Solar elevation $< -6^\circ$: Civil Twilight / Night.
   - Solar elevation $\ge 0^\circ$: Daylight.

---

## 4. OpenStreetMap (OSM) Overpass Harvester

### 4.1 Query Structure & Tag Schema
The OSM harvester pulls safety-critical infrastructure around designated pilot corridors:
```ql
[out:json][timeout:15];
(
  node["highway"="street_lamp"](18.45,73.75,18.60,73.95);
  node["amenity"="police"](18.45,73.75,18.60,73.95);
  node["amenity"="hospital"](18.45,73.75,18.60,73.95);
  node["amenity"="pharmacy"](18.45,73.75,18.60,73.95);
  node["shop"](18.45,73.75,18.60,73.95);
);
out body;
```

### 4.2 Bounded Retries & Circuit Breaker
- **Primary Endpoint**: `https://overpass-api.de/api/interpreter`
- **Fallback Mirror**: `https://overpass.kumi.systems/api/interpreter`
- **Timeout**: 10,000ms.
- **Retry Policy**: Maximum 2 retries with exponential backoff ($1.5\text{s}, 3.0\text{s}$).
- **Circuit Breaker**: After 3 consecutive timeouts, the harvester trips open for 15 minutes, serving cached infrastructure records with `dataClassification: 'STATIC_REFERENCE_DATA'`.

### 4.3 Live Query vs Seed Distinction
To ensure integrity during pilots:
- Live Overpass harvested entities are saved with `{ isLive: true, dataClassification: 'REAL_OPERATIONAL_DATA' }`.
- Cold-start offline seed records (e.g. Pune pilot baseline corpus) are saved with `{ isLive: false, dataClassification: 'STATIC_REFERENCE_DATA' }`.
- Supervisor dashboards explicitly segregate live harvested counts from offline static references.

---

## 5. Coverage Thresholds & Safe Fallbacks

When computing danger or safety indices along a user's proposed route:
1. **Geospatial Feature Density**: The pipeline assesses the presence of infrastructure nodes within a $250\text{m}$ buffer.
2. **Coverage Threshold ($0.30$)**:
   $$\text{Coverage Index} = \frac{\text{Known Correlated Segments}}{\text{Total Route Segments}}$$
3. **Behavior on Low Coverage**:
   - If $\text{Coverage Index} < 0.30$: The engine returns `status: 'UNKNOWN'`, `riskScore: null`, `reason: 'INSUFFICIENT_GEOSPATIAL_COVERAGE'`.
   - The UI displays: *"Safety score unavailable for this section due to limited map coverage. Standard emergency features (SOS, 112 direct call) remain fully operational."*

---

## 6. Daily Operations & Health Monitoring

The health of external integrations is continuously monitored via `/api/v1/health`:
```json
{
  "status": "UP",
  "components": {
    "apiProcess": { "status": "UP", "uptimeSeconds": 1420 },
    "firestore": { "status": "UP", "latencyMs": 14 },
    "externalIntegrations": {
      "openMeteo": { "status": "UP", "cachedEntries": 12 },
      "osmOverpass": { "status": "UP", "lastHarvestMinutesAgo": 45 },
      "smsGateway": { "status": "UP", "provider": "Fast2SMS" }
    }
  }
}
```
If `externalIntegrations.osmOverpass` reports `DOWN`, the system automatically maintains route guidance without risk scoring while logging a warning for pipeline operators.
