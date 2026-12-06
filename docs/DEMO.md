# Reproducible demo

Start the standalone server following [README](../README.md) and open `/dashboard`. The sandbox uses fictional accounts. No actual notifications or municipal actions occur.

1. Select New report, choose Marathi and load the sample. When configured, select Generate draft, review the result and edit it. Use manual review if the provider is unavailable.
2. Submit as the commuter. Switch to Isha, the West ward reviewer, and approve the observation.
3. Switch to Meera and confirm it. Switch to Dev, the East ward officer, to see only the reviewed observation.
4. Switch to Kiran, assign the case and record a corrective-action note such as “Replaced and levelled the sample slab.”
5. Switch to Isha, add an independent evidence note and verify closure. Check “Independently resolved” on the station approach route card. Filter for lighting and verify unknown status.
6. Reopen the observation if needed. As commuter, simulate report expiry and confirm the route updates. Reset returns to an empty sandbox.
7. Optional privacy demo. Save a fictional note and begin a simulated journey with friend sharing and parent alerts opted out. Send Yellow Ping, switch to the friend and acknowledge. Switch to the parent or civic officer and inspect the restricted view. Revoke the friend and verify their view disappears.
8. Open `/evaluation` for the feature register, test output and API contract.

The benchmark and run documents reflect the actual execution environment. Browser captures are generated at 390 and 1280 px by the Playwright suite.
