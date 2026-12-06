# Nirbhaya evaluation brief

Nirbhaya connects messy real-world commuter inputs (voice recordings, corridor photos, harassing message screenshots, multilingual text, opt-in GPS, and public weather/facility context) to deterministically verified, permission-gated actions and a closed-loop five-role accountability queue. Designed for **PromptWars x HackAegis** (`https://nirbhaya-ebon.vercel.app/`) while preserving prior-work attribution to `Sushrut-Kale/metrodemo`.

## Try Nirbhaya Sentinel end to end (`Input -> Action`)

1. Open `/` or `/demo` (`/prototype` on the standalone container). Launch a synthetic acceptance preset (**Scenarios A–D**) or provide text, recorded voice audio (`VoiceNote` up to 4 MB), and/or a photo/screenshot (`<= 2 MB`, EXIF/GPS stripped via `sharp`).
2. Submit to **Gemini Sentinel** (`POST /api/prototype/sentinel/analyze`) or run **Manual deterministic fallback** (`POST /api/prototype/sentinel/manual`) when Gemini credentials are absent.
3. Review separated *Reported claims*, *Extracted observations*, *Validated metadata*, and *Uncertain / Unverified* details — AI claims are never automatically treated as independent corroboration.
4. Execute permission-gated actions: open the `112` emergency dialer dialog, save a private workspace note, submit into the 5-role civic review queue (`reviewer -> neighbour -> officer -> independent reviewer`), or download an emergency JSON packet.

## How to verify the implementation

- [Evaluation page](/evaluation) shows the 26-capability register, recorded test provenance, and safety benchmarks.
- [Run evidence](https://github.com/sukrut07/nirbhaya/blob/main/EVALUATION.json) identifies the tested source commit, Jest, Playwright, Axe, Firebase Emulator, and Lighthouse outputs.
- [Sentinel QA report](https://github.com/sukrut07/nirbhaya/blob/main/FINAL_QA_REPORT.md) and [requirements audit](https://github.com/sukrut07/nirbhaya/blob/main/REQUIREMENTS_AUDIT.md) trace `S01–S12` Sentinel requirements and `R01–R20` platform invariants.
- [Feature register](https://github.com/sukrut07/nirbhaya/blob/main/FEATURES.json) ties every capability to source files, tests, and honest limits.
- [Judging alignment](https://github.com/sukrut07/nirbhaya/blob/main/JUDGING_ALIGNMENT.md) maps engineering evidence to PromptWars x HackAegis evaluation criteria.

## Scope & boundaries

The sandbox demonstrates an end-to-end multimodal workflow using synthetic accounts and isolated workspaces (`nirbhaya_sandbox` cookie). No real emergency calls, external SMS broadcasts, or municipal CAD tickets are sent autonomously. Route safety scores remain strictly advisory (`Unknown` on stale or low-coverage data).
