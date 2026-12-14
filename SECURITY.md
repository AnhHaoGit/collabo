# Security

How Collabo covers the OWASP Top 10 (2025) and the main chapters of OWASP ASVS 5.0.0.
This is a self-check by the team. It is not a certificate or an outside test.

## OWASP Top 10:2025

| Risk | What Collabo does | Where |
|---|---|---|
| A01 Broken Access Control | Every private API checks the session, then the role in the campaign, company or chat. Uploads need a sign-in. The server only fetches known addresses. | `lib/session.ts`, `lib/campaign-api.ts`, `lib/workspace-api.ts` |
| A02 Security Misconfiguration | Content Security Policy, HSTS, no framing, no type guessing. Secrets stay in `.env.local`, outside git. | `next.config.ts` |
| A03 Software Supply Chain Failures | Versions are locked. `npm audit` shows no known problem (14 December 2026). | `package-lock.json` |
| A04 Cryptographic Failures | Passwords use bcrypt, cost 12. Shop keys use AES-256-GCM. Website keys are stored only as a hash. | `app/api/auth/register/route.ts`, `lib/secret-box.ts` |
| A05 Injection | No query is built from text. Document HTML passes an allowlist before it is shown. React escapes the rest. | `components/files/shared.tsx` |
| A06 Insecure Design | Limits per plan, unpaid-fee limit, a person confirms what AI reads from order and cost files. | `lib/plans.ts`, `lib/db/creator-fees.ts` |
| A07 Authentication Failures | A code confirms the email before an account exists. 10 tries in 15 minutes, common passwords refused, the same answer for a wrong email and a wrong password. | `lib/auth.ts`, `lib/security.ts`, `lib/validation.ts` |
| A08 Software or Data Integrity Failures | Contract signatures carry a hash of the text. File content is checked against its type. Paid bills cannot be paid twice. | `lib/db/documents.ts`, `lib/file-check.ts` |
| A09 Security Logging and Alerting Failures | Sign-ins, failures and blocks are logged for 90 days with scrambled names. Campaigns keep an activity log. | `lib/security.ts` |
| A10 Mishandling of Exceptional Conditions | Time limits on outside calls, short error messages, a fallback when AI or a shop fails. | `lib/ai-search.ts`, `lib/shop-api.ts` |

## OWASP ASVS 5.0.0, level 1 as the goal

| Chapter | Done | Still open |
|---|---|---|
| V1 Encoding and Sanitization | HTML allowlist, safe links | |
| V2 Validation and Business Logic | Server-side checks, rate limits on sign-in, sign-up and upload | Rate limits on every API |
| V3 Web Frontend Security | CSP, HSTS, SameSite cookies | CSP without `unsafe-inline` |
| V5 File Handling | Type, size and content checks, random names | Virus scan |
| V6 Authentication | Email confirmation, bcrypt, try limit, common-password list | Password reset, two-step sign-in |
| V7 Session Management | Signed and encrypted HttpOnly cookie, 30 days | List of devices, sign out everywhere |
| V8 Authorization | Checked on the server for each request | |
| V11 Cryptography | AES-256-GCM, HMAC-SHA-256 | Key rotation |
| V14 Data Protection | Privacy policy, saved consent, data hidden from AI | Self-service export and delete |
| V16 Security Logging and Error Handling | Security log, 90 days | Alerts |
