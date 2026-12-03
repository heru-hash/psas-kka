/**
 * Firestore Security Rules Verification Spec (Dirty Dozen Coverage)
 * Verifies identity integrity, role escalation prevention, PII isolation,
 * schema bounds, and state locking on admins, teachers, users, soal_ujian, and hasil_ujian.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, target: "/users/u1", op: "get", actor: "unauthenticated", expected: "PERMISSION_DENIED" },
  { id: 2, target: "/soal_ujian/q1", op: "create", actor: "unauthenticated", expected: "PERMISSION_DENIED" },
  { id: 3, target: "/users/u1", op: "list", actor: "spoofed_unverified_admin_email", expected: "PERMISSION_DENIED" },
  { id: 4, target: "/users/student1", op: "create", actor: "student", payload: { role: "admin" }, expected: "PERMISSION_DENIED" },
  { id: 5, target: "/users/student1", op: "update", actor: "student", payload: { role: "guru" }, expected: "PERMISSION_DENIED" },
  { id: 6, target: "/hasil_ujian/sub-other", op: "get", actor: "student", expected: "PERMISSION_DENIED" },
  { id: 7, target: "/hasil_ujian/sub-fake", op: "create", actor: "student", payload: { siswaUid: "other-uid" }, expected: "PERMISSION_DENIED" },
  { id: 8, target: "/hasil_ujian/sub-cheat", op: "create", actor: "student", payload: { nilaiOtomatis: 45, nilaiAkhir: 100 }, expected: "PERMISSION_DENIED" },
  { id: 9, target: "/hasil_ujian/sub-reviewed", op: "update", actor: "student", payload: { nilaiAkhir: 99 }, expected: "PERMISSION_DENIED" },
  { id: 10, target: "/soal_ujian/q-ghost", op: "create", actor: "teacher", payload: { isVerified: true }, expected: "PERMISSION_DENIED" },
  { id: 11, target: "/soal_ujian/invalid$id", op: "create", actor: "teacher", expected: "PERMISSION_DENIED" },
  { id: 12, target: "/users", op: "list", actor: "student", expected: "PERMISSION_DENIED" },
];
