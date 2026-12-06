# Nirbhaya — Sustainability & Business Model

Nirbhaya follows a **hybrid B2C-Free + B2B/B2G Institutional SaaS model**. Safety access and everyday solidarity for individual women and commuters are permanently free, financed ethically by institutional safety/infrastructure governance subscriptions—**never by selling personal data**.

---

## 1. Ethical Monetization Invariant (Zero Data Selling)

Nirbhaya explicitly commits **never to sell, license, broker, or ad-target**:
- Individual travel trajectories, live locations, check-in timestamps, or home/work coordinates.
- Aadhaar / identity documents, uploaded private vault evidence, direct messages, or personal emergency alert histories.

---

## 2. Revenue & Customer Architecture

### Consumer Tier (`B2C` — Permanently Free)
- **Target Audience:** Students, working women, solo travellers, commuters needing step-free metro access, gender-diverse riders.
- **Included Features:** Unlimited community forums, commute pods, safety walk RSVPs, trusted safety circles (`Friends First` / `Private Outing`), Yellow Ping & Red SOS coordination, bilingual civic barrier reporting, preference-aware route context, and owner-controlled evidence vault baseline.

### Institutional SaaS & Municipal Civic Tier (`B2B` / `B2G` — Hypothesized Paid Subscriptions)
*Note: All price ranges below are **initial commercial hypotheses** awaiting customer-discovery validation during pilots.*

| Segment | Customer Problem Solved | Paid Capabilities (Scoped & Privacy-Safe) | Hypothesis Pricing Model |
| --- | --- | --- | --- |
| **Colleges & Universities (`B2B`)** | Campus shuttle corridor lighting gaps, hostel commute coordination without intrusive 24/7 tracking. | Campus corridor hazard analytics, verified shuttle/gate audit dashboard, campus SSO onboarding widget, SLA repair tracking (`CIVIC-006`/`007`). | Annual campus license hypothesis (`~₹15,000–₹40,000/month` by enrolled student band). |
| **IT Parks & Employers (`B2B`)** | Night-shift commuter duty-of-care compliance, feeder-road hazard reporting for ESG/POSH audits. | Multi-site commuter corridor heatmaps (quantized ~110m aggregate cells only), anonymised shift-corridor ESG readiness exports, concierge case escalation. | Per-facility / employee-band SaaS tier hypothesis (`~₹25,000–₹80,000/month`). |
| **Transit Operators & Metro Rail (`B2G`)** | First/last-mile passenger complaints (broken lifts, dark exits, encroached footpaths) scattered without closure proof. | Station-precinct ticket triage API, independent commuter verification loop, multimodal station signage/barrier widgets (`/institution/*`). | Per-corridor / station-cluster enterprise SLA contract. |
| **Municipal Corporations / Civic Wards (`B2G`)** | High false-ticket noise and unverified contractor repair sign-offs. | Corroboration-gated repair queues, before/after verification proof archive, ward contractor SLA scorecards. | Annual civic smart-city tender / ward licensing. |

---

## 3. Cost Drivers & Unit Economics Model

| Cost Category | Engineering Driver in Current Codebase | Control & Cost Optimization Mechanism |
| --- | --- | --- |
| **AI Inference (`Gemini`)** | Bounded per-draft REST requests (`src/prototype/gemini.ts`) & moderation checks (`ai.service.ts`). | Resize images to `<=1280px` JPEG via `sharp`, prompt caps (`<=1000` chars), `10 req/min` draft rate limit, and full deterministic/manual fallback when quota is exceeded. |
| **Cloud Hosting & Storage** | Stateless Cloud Run sandbox (`512 MiB` / `1` vCPU) + Cloud Functions Gen 2 (`asia-south1`) + Firestore/Storage. | 48h `DataErasureService` cleanup, sandbox TTL `deleteAfter`, compressed WebP/font static bundles served at CDN edge (Vercel). |
| **Geospatial & Maps APIs** | Client dual-engine switcher (`OpenStreetMap/Leaflet` default free tier; optional `Google Maps JS SDK` + server Routes API). | Uses free OpenStreetMap/Overpass/Open-Meteo defaults + local caches (`DatasetIngestionService`) so commercial Maps APIs are strictly additive for SLA tiers. |
| **Transactional SMS / Voice (`P2`)** | Approved production SMS/voice gateways (e.g., Fast2SMS/Gupshup) + planned ElevenLabs audio. | Prioritize free in-app push/client URI handoffs (`Yellow Ping`), escalating paid carrier SMS strictly on consented `Red SOS`. |
| **Human Trust & Moderation** | Independent verification (`reviewer`), abuse handling (`users/report`). | Community corroboration filters spam drafts before officer queues, keeping municipal review labor low. |

---

## 4. Phased Go-to-Market & Pilot Strategy

1. **Phase 1 — Campus & Pune Metro Line Pilots:** Partner with 1–2 Pune educational institutions near Aqua/Purple/Pink Line corridors to measure verified barrier closure (`IMPACT.md`) and gather real commuter usability feedback using open-source OSM + Gemini civic drafting.
2. **Phase 2 — Enterprise IT Park Commuter Corridors:** Offer anonymized Hinjewadi/Baner last-mile hazard & lighting dashboards to corporate safety teams.
3. **Phase 3 — Civic & Transit API Partnerships:** Establish formal ticketing/ERSS governance bridges with municipal wards and transit operators.

**Key Sustainability Risks:** Long municipal procurement cycles (mitigated by prioritizing faster B2B campus/IT-park revenue while serving free B2C users), SMS/Gemini burst abuse (mitigated by strict rate limits and manual fallback), and uneven early map density (mitigated cleanly by explicit `UNKNOWN` coverage states).
