# Security Specification & Red Team Verification Plan

## 1. Data Invariants
1. Public visitors have read-only access to published institutional records (`collegeInfo`, `faculty`, `academicResults`, `events`, `eventCategories`, `sports`, `timeline`, `meta`) and ONLY consented student profiles (`students` where `consentConfirmed == true`).
2. Public visitors and unverified users can NEVER create, update, or delete any document in any collection.
3. Admin access requires Firebase Authentication with `request.auth.token.email_verified == true` AND either the bootstrapped admin email (`hellovibecoding@gmail.com`) or an active record in `/admins/{request.auth.uid}`.
4. Only the bootstrapped super admin can create, update, or delete `/admins/{uid}` role records; a signed-in user may read only their own `/admins/{request.auth.uid}` document to verify role membership.
5. Every write validates exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict type checks, string `.size()` bounds, array `.size()` limits, valid document ID regex (`^[a-zA-Z0-9_\-]+$`), immutable `createdAt`, and server-enforced `request.time` timestamps.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Faculty Write**: `{ fullName: "Spoof", ... }` sent with `auth = null` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Create**: Valid `faculty` payload + extra `{ isVerifiedAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects).
3. **Unverified Email Admin Spoof**: `auth = { token: { email: "hellovibecoding@gmail.com", email_verified: false } }` writing to `/faculty/f1` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin Escalation**: Regular signed-in user writing `/admins/{ownUid}` with `{ role: "super_admin" }` -> `PERMISSION_DENIED`.
5. **PII Scraping on `/admins`**: Signed-in non-admin calling `list` or `get` on `/admins/otherUid` -> `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: Admin creating `/faculty/a..1500chars..` -> `PERMISSION_DENIED` (`isValidId` fails).
7. **Unconsented Student Public Read**: Public user reading `/students/s1` where `consentConfirmed == false` -> `PERMISSION_DENIED`.
8. **Timestamp Forgery on Create**: Admin writing `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`incoming().createdAt == request.time`).
9. **Immutable `createdAt` Tampering on Update**: Admin updating `faculty` while modifying `createdAt` -> `PERMISSION_DENIED`.
10. **Array Overflow / Denial of Wallet**: Admin writing `galleryImages` with 25 URLs (limit 20) -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Admin updating `overallPassPercentage` to `150` (> 100) or `"100%"` -> `PERMISSION_DENIED`.
12. **Unbounded String Payload**: Admin writing `shortIntro` with 10,000 characters -> `PERMISSION_DENIED`.
