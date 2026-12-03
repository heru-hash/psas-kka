# Security Specification (Phase 0 TDD) — Ujian Praktik KKA APHPI

## Data Invariants
1. **Default-Deny Baseline**: Any unauthenticated or unknown path is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Verified Identity & Anti-Spoofing**: All standard operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **RBAC Isolation**: Users cannot self-assign `admin` or `guru` roles in `users`, `admins`, or `teachers`. Only the bootstrapped admin (`heru@smanike-gresik.sch.id`) or existing admins can grant roles.
4. **Student Submission Integrity**: On creation or student resubmission, `siswaUid` must equal `request.auth.uid` and `nilaiAkhir` must equal `nilaiOtomatis` (0..100). Only verified teachers or admins can override `nilaiAkhir` or set `catatanGuru`/`ditinjauOleh`.
5. **PII Protection**: `users` and `hasil_ujian` are never readable via blanket `isSignedIn()` queries. Students can only list/read their own documents.
6. **Path & Size Hardening**: Every ID matches `^[a-zA-Z0-9_\-]+$` (max 128 chars) and every string/array has explicit `.size()` bounds.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/{id}`.
2. Unauthenticated write on `/soal_ujian/{id}`.
3. Unverified email (`email_verified: false`) attempting admin read/write even with admin email.
4. Student creating `/users/{uid}` with `role: "admin"`.
5. Student updating their own `/users/{uid}` `role` field to `"guru"`.
6. Student reading another student's `/hasil_ujian/{subId}`.
7. Student creating `/hasil_ujian/{subId}` with `siswaUid` set to another user's UID.
8. Student creating `/hasil_ujian/{subId}` with `nilaiAkhir: 100` when `nilaiOtomatis: 45`.
9. Student updating `catatanGuru` or `nilaiAkhir` after teacher review (`ditinjauOleh != null`).
10. Client injecting a shadow/ghost field (`isVerified: true`) in `/soal_ujian/{id}` or `/hasil_ujian/{id}`.
11. Oversized string (> 4000 chars) in `deskripsiMasalah` or invalid document ID (`../../etc`).
12. Student listing all `/users` or all `/hasil_ujian` without owner filter.
