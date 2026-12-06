# NIRBHAYA — FINAL SECURITY AND RBAC SPECIFICATION

**Document Version**: 1.0.0 (Phase 13 Final Productisation)  
**Security Standard**: Least Privilege Access Control & Zero-Trust Authentication  
**Status**: `IMPLEMENTED` | `EMULATOR VERIFIED`

---

## 1. CENTRALIZED ROLE-BASED ACCESS CONTROL (RBAC) POLICY

NIRBHAYA defines four strictly separated system roles:

```
+---------------------------------------------------------------------------------------------------------+
|                                    RBAC ROLE PERMISSION MATRIX                                          |
+---------------------+-------------+------------------+-------------------+------------------------------+
| Resource / Action   | user        | moderator        | civic_agent       | admin                        |
+---------------------+-------------+------------------+-------------------+------------------------------+
| Create own profile  | PERMITTED   | PERMITTED        | PERMITTED         | PERMITTED                    |
| Self-assign roles   | FORBIDDEN   | FORBIDDEN        | FORBIDDEN         | FORBIDDEN (Admin SDK only)   |
| View own journeys   | PERMITTED   | PERMITTED        | PERMITTED         | PERMITTED                    |
| View OTHER journeys | FORBIDDEN   | STRICTLY BLOCKED | STRICTLY BLOCKED  | STRICTLY BLOCKED             |
| View OTHER contacts | FORBIDDEN   | STRICTLY BLOCKED | STRICTLY BLOCKED  | STRICTLY BLOCKED             |
| View private vault  | OWNER ONLY  | STRICTLY BLOCKED | STRICTLY BLOCKED  | STRICTLY BLOCKED             |
| Moderate forum posts| FORBIDDEN   | PERMITTED        | FORBIDDEN         | PERMITTED                    |
| Manage civic cases  | FORBIDDEN   | FORBIDDEN        | PERMITTED         | PERMITTED                    |
| Pilot admin metrics | FORBIDDEN   | FORBIDDEN        | PERMITTED (Corridor) PERMITTED                   |
| Trigger deletion job| OWNER ONLY  | FORBIDDEN        | FORBIDDEN         | OWNER or ADMIN               |
+---------------------+-------------+------------------+-------------------+------------------------------+
```

---

## 2. THE MODERATOR BOUNDARY REMEDIATION (PHASE 12 FIX)

- **Prior Vulnerability**: In earlier phases, `isModerator()` was granted read access to `safetySessions`, `locationUpdates`, `emergencyAlerts`, and `trustedContacts` in `firestore.rules`.
- **Privacy Hazard**: Community forum moderators (e.g. volunteer discussion leaders) could technically query raw GPS coordinates, travel histories, and emergency contact details of arbitrary users.
- **Remediation Implemented & Verified**:
  - `firestore.rules` lines 61, 66, 128–155 completely excised `isModerator()` from all safety, contact, and location collections.
  - Access to `safetySessions` and `locationUpdates` is restricted exclusively to `request.auth.uid == resource.data.userId` or `request.auth.uid in resource.data.authorizedContactIds`.
  - Regression verified in [tests/securityRules.test.ts](file:///s:/metrodemo/tests/securityRules.test.ts) (`should reject moderator from reading other user raw safetySessions`).

---

## 3. AUTHENTICATION & CREDENTIAL VERIFICATION GUARDS

1. **Firebase ID Token Verification**: [src/middleware/auth.middleware.ts](file:///s:/metrodemo/src/middleware/auth.middleware.ts) validates cryptographically signed JWT tokens issued by Firebase Auth.
2. **Account Status Verification**: Accounts with `accountStatus === 'suspended'` or `'deletion_pending'` are immediately blocked from executing new operations.
3. **Revoked Token Checks**: Account deletion immediately invokes `auth.revokeRefreshTokens(userId)` and disables the user in Firebase Auth.
4. **App Check Verification**: [src/middleware/appCheck.middleware.ts](file:///s:/metrodemo/src/middleware/appCheck.middleware.ts) validates Firebase App Check attestation tokens (DeviceCheck on iOS, Play Integrity on Android, reCAPTCHA v3 on Web).

---

## 4. NEVER TRUST CLIENT-SUPPLIED ATTRIBUTES

The backend enforces zero-trust on all incoming client payloads:
- Client cannot submit `userId` in routes like `/users/profile` or `/sos`; identity is derived strictly from `req.user.uid`.
- Client cannot elevate `roles` to `admin` or `moderator` during profile creation.
- Client cannot manipulate `karmaPoints` or `verificationStatus`.
- Emergency SOS ownership is immutably set to `req.user.uid`.
