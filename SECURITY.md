# Security and privacy

The public prototype is an isolated synthetic environment. Its HttpOnly, SameSite sandbox cookie selects one workspace, with Secure enabled for HTTPS production. Synthetic actors can be switched within that workspace to demonstrate policy. Actor separation is reproducible in tests and does not represent production identity assurance.

- Firebase client access to prototype documents is denied. The server uses a dedicated project, workspace-scoped state and transactions when Firestore is configured.
- Officers see a scoped view. Separate actors review and verify closure. Only the current synthetic commuter sees the private note. A reset removes current synthetic state.
- The Cloud Run entry point exposes no real dispatch transports, Firebase sign-in bridge, administrative routes or production records. All notifications are in-workspace simulated events.
- Gemini receives only civic draft inputs. Photos are decoded and re-encoded with metadata removed. Use fictional text and permission-cleared media. Private journey data and notes are not sent to Gemini.
- Wards, precise current location, contact details and account records are omitted from public evidence and crawler indexes. Explicit no-store headers protect sandbox API responses.
- Direct Firebase policy changes are tested with synthetic identities. Production IAM, regional data handling, traffic abuse and public provider quotas require deployment-specific review.

For a vulnerability report, contact the repository maintainers privately through an approved maintainer channel. Include the affected version, impact and minimal supporting evidence without personal data. Security advisories are not enabled on a verified public repository.
