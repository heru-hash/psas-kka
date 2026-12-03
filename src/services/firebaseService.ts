import { initializeApp, getApps, deleteApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  Auth,
  User as FirebaseAuthUser,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  getDocFromServer,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  Firestore,
} from "firebase/firestore";
import defaultAppletConfig from "../../firebase-applet-config.json";
import { DEFAULT_QUESTIONS, DEFAULT_USERS } from "../data/defaultData";
import { ExamQuestion, FirebaseConfig, StudentSubmission, UserAccount, UserRole } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const STORAGE_KEYS = {
  FIREBASE_CFG: "kka_aphpi_firebase_config_v2",
  USERS: "kka_aphpi_users_v2",
  QUESTIONS: "kka_aphpi_questions_v3",
  SUBMISSIONS: "kka_aphpi_submissions_v2",
  SESSION: "kka_aphpi_session_v2",
};

const ADMIN_EMAIL = "heru@smanike-gresik.sch.id";

let firebaseAppInstance: FirebaseApp | null = null;
let firebaseAuthInstance: Auth | null = null;
let firebaseDbInstance: Firestore | null = null;
let lastConnectionError: string | null = null;
let firestoreReachable = false;

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = firebaseAuthInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStoredFirebaseConfig(): FirebaseConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FIREBASE_CFG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.apiKey && parsed.projectId && parsed.appId) {
        return {
          apiKey: parsed.apiKey,
          authDomain: parsed.authDomain || "",
          projectId: parsed.projectId,
          storageBucket: parsed.storageBucket || "",
          messagingSenderId: parsed.messagingSenderId || "",
          appId: parsed.appId,
          firestoreDatabaseId: parsed.firestoreDatabaseId || undefined,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    apiKey: defaultAppletConfig.apiKey || "",
    authDomain: defaultAppletConfig.authDomain || "",
    projectId: defaultAppletConfig.projectId || "",
    storageBucket: defaultAppletConfig.storageBucket || "",
    messagingSenderId: defaultAppletConfig.messagingSenderId || "",
    appId: defaultAppletConfig.appId || "",
    firestoreDatabaseId: defaultAppletConfig.firestoreDatabaseId || undefined,
  };
}

export function isFirebaseConfigured(cfg?: FirebaseConfig): boolean {
  const c = cfg || getStoredFirebaseConfig();
  return Boolean(c.apiKey.trim() && c.projectId.trim() && c.appId.trim());
}

async function testConnection(db: Firestore): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
      return false;
    }
    // Any server response (even permission-denied on test/connection) means server is reachable
    return true;
  }
}

export async function initFirebaseFromConfig(cfg?: FirebaseConfig): Promise<{
  connected: boolean;
  mode: "firebase" | "local";
  error?: string;
}> {
  const c = cfg || getStoredFirebaseConfig();
  if (!isFirebaseConfigured(c)) {
    firebaseAppInstance = null;
    firebaseAuthInstance = null;
    firebaseDbInstance = null;
    firestoreReachable = false;
    lastConnectionError = null;
    return { connected: false, mode: "local" };
  }

  try {
    if (getApps().length > 0) {
      for (const existing of getApps()) {
        await deleteApp(existing);
      }
    }
    firebaseAppInstance = initializeApp(c);
    firebaseAuthInstance = getAuth(firebaseAppInstance);
    firebaseDbInstance = c.firestoreDatabaseId
      ? getFirestore(firebaseAppInstance, c.firestoreDatabaseId)
      : getFirestore(firebaseAppInstance);

    firestoreReachable = await testConnection(firebaseDbInstance);
    lastConnectionError = firestoreReachable
      ? null
      : "Koneksi Firestore tidak terjangkau (offline).";

    return { connected: firestoreReachable, mode: "firebase" };
  } catch (err) {
    lastConnectionError =
      err instanceof Error ? err.message : "Gagal menginisialisasi Firebase SDK.";
    firebaseAppInstance = null;
    firebaseAuthInstance = null;
    firebaseDbInstance = null;
    firestoreReachable = false;
    return { connected: false, mode: "local", error: lastConnectionError };
  }
}

export async function saveFirebaseConfig(cfg: FirebaseConfig): Promise<{
  connected: boolean;
  mode: "firebase" | "local";
  error?: string;
}> {
  localStorage.setItem(STORAGE_KEYS.FIREBASE_CFG, JSON.stringify(cfg));
  return initFirebaseFromConfig(cfg);
}

export async function clearFirebaseConfig(): Promise<void> {
  localStorage.removeItem(STORAGE_KEYS.FIREBASE_CFG);
  await initFirebaseFromConfig();
}

export function getFirebaseRuntimeStatus(): {
  mode: "firebase" | "local";
  projectId: string;
  googleSignedIn: boolean;
  googleEmail: string | null;
  error: string | null;
} {
  const cfg = getStoredFirebaseConfig();
  const authUser = firebaseAuthInstance?.currentUser || null;
  if (firebaseDbInstance && isFirebaseConfigured(cfg)) {
    return {
      mode: "firebase",
      projectId: cfg.projectId,
      googleSignedIn: Boolean(authUser),
      googleEmail: authUser?.email || null,
      error: lastConnectionError,
    };
  }
  return {
    mode: "local",
    projectId: cfg.projectId || "",
    googleSignedIn: false,
    googleEmail: null,
    error: lastConnectionError,
  };
}

export function subscribeAuthReady(cb: (user: FirebaseAuthUser | null) => void): () => void {
  if (!firebaseAuthInstance) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuthInstance, cb);
}

// Local Storage Seed Helpers
function readLocalList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}

export function getSavedSessionUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

export function saveSessionUser(user: UserAccount | null): void {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  } else {
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
  }
}

function canUseCloudFirestore(): boolean {
  return Boolean(firebaseDbInstance && firebaseAuthInstance?.currentUser?.emailVerified);
}

// Google Sign-In (Firebase Auth)
export async function loginWithGoogle(options?: {
  roleHint?: UserRole;
  rosterStudent?: UserAccount | null;
}): Promise<{ user: UserAccount; notice?: string }> {
  if (!firebaseAuthInstance || !firebaseDbInstance) {
    throw new Error("Firebase Auth belum siap. Pastikan konfigurasi Firebase tersedia.");
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(firebaseAuthInstance, provider);
  const fbUser = cred.user;
  const email = (fbUser.email || "").toLowerCase();
  const uid = fbUser.uid;

  let resolvedRole: UserRole = options?.roleHint || "siswa";
  let resolvedName = fbUser.displayName || email.split("@")[0] || "Pengguna";
  let resolvedKelas = options?.rosterStudent?.kelas;
  let resolvedNis = options?.rosterStudent?.nisNip || "-";

  if (email === ADMIN_EMAIL) {
    resolvedRole = "admin";
    resolvedName = fbUser.displayName || "Heru (Admin SMKN 1 Sidayu)";
  } else {
    // Check admins / teachers / users collections
    try {
      const adminSnap = await getDoc(doc(firebaseDbInstance, "admins", uid));
      if (adminSnap.exists()) {
        resolvedRole = "admin";
      } else {
        const teacherSnap = await getDoc(doc(firebaseDbInstance, "teachers", uid));
        if (teacherSnap.exists()) {
          resolvedRole = "guru";
        }
      }
      const userSnap = await getDoc(doc(firebaseDbInstance, "users", uid));
      if (userSnap.exists()) {
        const existingData = userSnap.data() as UserAccount;
        resolvedRole = existingData.role;
        resolvedName = existingData.nama || resolvedName;
        resolvedKelas = existingData.kelas || resolvedKelas;
        resolvedNis = existingData.nisNip || resolvedNis;
      }
    } catch {
      // Fallback to local roster match
    }
  }

  if (options?.rosterStudent && resolvedRole === "siswa") {
    resolvedName = options.rosterStudent.nama;
    resolvedKelas = options.rosterStudent.kelas;
    resolvedNis = options.rosterStudent.nisNip || "-";
  }

  const account: UserAccount = {
    id: uid,
    uid,
    nama: resolvedName,
    email,
    password: "",
    role: resolvedRole,
    kelas: resolvedRole === "siswa" ? resolvedKelas || "X APHPi 1" : undefined,
    nisNip: resolvedNis,
    aktif: true,
    dibuatPada: new Date().toISOString(),
  };

  // Persist profile in Firestore users/{uid} cleanly (note: no password field stored in Firestore)
  const firestorePayload: Record<string, unknown> = {
    id: account.id,
    uid: account.uid,
    nama: account.nama,
    email: account.email,
    role: account.role,
    aktif: account.aktif,
    dibuatPada: account.dibuatPada,
  };
  if (account.kelas) firestorePayload.kelas = account.kelas;
  if (account.nisNip) firestorePayload.nisNip = account.nisNip;

  try {
    await setDoc(doc(firebaseDbInstance, "users", uid), firestorePayload, { merge: true });
    if (resolvedRole === "admin" && email === ADMIN_EMAIL) {
      await setDoc(doc(firebaseDbInstance, "admins", uid), {
        uid,
        email,
        nama: account.nama,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  // Merge into local list
  const localUsers = readLocalList<UserAccount>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  const nextUsers = localUsers.some((u) => u.id === account.id)
    ? localUsers.map((u) => (u.id === account.id ? account : u))
    : [account, ...localUsers];
  writeLocalList(STORAGE_KEYS.USERS, nextUsers);

  saveSessionUser(account);
  return {
    user: account,
    notice: `Masuk dengan Google (${email}) — Sinkronisasi Cloud Firestore aktif.`,
  };
}

// School User (Username / NIS / Email / Nama) & Password Login
export async function loginWithCredentials(
  identifier: string,
  password: string
): Promise<{ user: UserAccount; notice?: string }> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) {
    throw new Error("Masukkan User (Username, NIS, atau Email) terlebih dahulu.");
  }
  if (!password) {
    throw new Error("Masukkan kata sandi terlebih dahulu.");
  }

  const users = readLocalList<UserAccount>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  const matched = users.find((u) => {
    const emailLower = u.email.toLowerCase();
    const usernamePart = emailLower.split("@")[0] || "";
    const nisLower = (u.nisNip || "").trim().toLowerCase();
    const namaLower = u.nama.trim().toLowerCase();
    return (
      emailLower === clean ||
      usernamePart === clean ||
      (nisLower && nisLower !== "-" && nisLower === clean) ||
      namaLower === clean
    );
  });

  if (!matched) {
    throw new Error("User / NIS / Email tidak ditemukan di daftar akun sekolah.");
  }
  if (!matched.aktif) {
    throw new Error("Akun ini sedang dinonaktifkan oleh Admin.");
  }
  const expectedPassword = matched.password || "123";
  if (expectedPassword !== password) {
    throw new Error("Kata sandi salah. Periksa kembali kata sandi Anda.");
  }

  saveSessionUser(matched);
  return { user: matched };
}

export async function loginAsRosterStudent(student: UserAccount): Promise<UserAccount> {
  if (!student.aktif) {
    throw new Error("Akun siswa sedang dinonaktifkan oleh Admin.");
  }
  saveSessionUser(student);
  return student;
}

export async function logoutAccount(): Promise<void> {
  if (firebaseAuthInstance?.currentUser) {
    try {
      await signOut(firebaseAuthInstance);
    } catch {
      // ignore
    }
  }
  saveSessionUser(null);
}

// Users CRUD (collection: users)
export async function fetchUsers(): Promise<UserAccount[]> {
  const local = readLocalList<UserAccount>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  if (!canUseCloudFirestore() || !firebaseDbInstance) return local;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL) {
      const snap = await getDocs(collection(firebaseDbInstance, "users"));
      if (snap.empty) {
        // Seed initial school roster to Firestore for admin
        for (const u of local.slice(0, 10)) {
          const { password: _pw, ...safeUser } = u;
          await setDoc(doc(firebaseDbInstance, "users", u.id), safeUser);
        }
        return local;
      }
      const cloudList = snap.docs.map((d) => ({
        ...(d.data() as Omit<UserAccount, "password">),
        password: "123",
      }));
      const mergedMap = new Map<string, UserAccount>();
      local.forEach((u) => mergedMap.set(u.id, u));
      cloudList.forEach((u) => mergedMap.set(u.id, u));
      const merged = Array.from(mergedMap.values());
      writeLocalList(STORAGE_KEYS.USERS, merged);
      return merged;
    } else {
      const q = query(
        collection(firebaseDbInstance, "users"),
        where("uid", "==", authUser.uid)
      );
      const snap = await getDocs(q);
      const ownDocs = snap.docs.map((d) => ({
        ...(d.data() as Omit<UserAccount, "password">),
        password: "",
      }));
      const mergedMap = new Map<string, UserAccount>();
      local.forEach((u) => mergedMap.set(u.id, u));
      ownDocs.forEach((u) => mergedMap.set(u.id, u));
      return Array.from(mergedMap.values());
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "users");
  }
}

export async function upsertUser(user: UserAccount): Promise<UserAccount[]> {
  const local = readLocalList<UserAccount>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  const idx = local.findIndex((u) => u.id === user.id);
  const updated = idx >= 0 ? local.map((u) => (u.id === user.id ? user : u)) : [user, ...local];
  writeLocalList(STORAGE_KEYS.USERS, updated);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    const safePayload: Record<string, unknown> = {
      id: user.id,
      nama: user.nama,
      email: user.email,
      role: user.role,
      aktif: user.aktif,
      dibuatPada: user.dibuatPada,
    };
    if (user.uid) safePayload.uid = user.uid;
    if (user.kelas) safePayload.kelas = user.kelas;
    if (user.nisNip) safePayload.nisNip = user.nisNip;

    try {
      await setDoc(doc(firebaseDbInstance, "users", user.id), safePayload);
      if (user.role === "guru" && user.uid) {
        await setDoc(doc(firebaseDbInstance, "teachers", user.uid), {
          uid: user.uid,
          email: user.email,
          nama: user.nama,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.id}`);
    }
  }
  return updated;
}

export async function removeUser(userId: string): Promise<UserAccount[]> {
  const local = readLocalList<UserAccount>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  const updated = local.filter((u) => u.id !== userId);
  writeLocalList(STORAGE_KEYS.USERS, updated);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    try {
      await deleteDoc(doc(firebaseDbInstance, "users", userId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
    }
  }
  return updated;
}

// Exam Questions CRUD (collection: soal_ujian)
export async function fetchQuestions(): Promise<ExamQuestion[]> {
  const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
  if (!canUseCloudFirestore() || !firebaseDbInstance) return local;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL) {
      const snap = await getDocs(collection(firebaseDbInstance, "soal_ujian"));
      if (snap.empty) {
        for (const q of local) {
          await setDoc(doc(firebaseDbInstance, "soal_ujian", q.id), {
            ...q,
            guruUid: authUser.uid,
            guruEmail: authUser.email || ADMIN_EMAIL,
          });
        }
        return local;
      }
      const list = snap.docs.map((d) => d.data() as ExamQuestion);
      list.sort((a, b) => (b.dibuatPada || "").localeCompare(a.dibuatPada || ""));
      writeLocalList(STORAGE_KEYS.QUESTIONS, list);
      return list;
    } else {
      const qActive = query(
        collection(firebaseDbInstance, "soal_ujian"),
        where("aktif", "==", true)
      );
      const snap = await getDocs(qActive);
      if (snap.empty) return local;
      const list = snap.docs.map((d) => d.data() as ExamQuestion);
      const mergedMap = new Map<string, ExamQuestion>();
      local.forEach((item) => mergedMap.set(item.id, { ...item, aktif: false }));
      list.forEach((item) => mergedMap.set(item.id, item));
      const merged = Array.from(mergedMap.values());
      writeLocalList(STORAGE_KEYS.QUESTIONS, merged);
      return merged;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "soal_ujian");
  }
}

export async function saveQuestion(question: ExamQuestion): Promise<ExamQuestion[]> {
  const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
  let next = local;
  if (question.aktif) {
    next = next.map((q) => ({ ...q, aktif: false }));
  }
  const authUser = firebaseAuthInstance?.currentUser;
  const enriched: ExamQuestion = {
    ...question,
    guruUid: question.guruUid || authUser?.uid,
    guruEmail: question.guruEmail || authUser?.email || ADMIN_EMAIL,
  };
  const exists = next.some((q) => q.id === enriched.id);
  next = exists ? next.map((q) => (q.id === enriched.id ? enriched : q)) : [enriched, ...next];
  writeLocalList(STORAGE_KEYS.QUESTIONS, next);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    try {
      for (const q of next) {
        await setDoc(doc(firebaseDbInstance, "soal_ujian", q.id), {
          ...q,
          guruUid: q.guruUid || authUser?.uid || "",
          guruEmail: q.guruEmail || authUser?.email || ADMIN_EMAIL,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `soal_ujian/${enriched.id}`);
    }
  }
  return next;
}

export async function activateQuestion(questionId: string): Promise<ExamQuestion[]> {
  const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
  const next = local.map((q) => ({ ...q, aktif: q.id === questionId }));
  writeLocalList(STORAGE_KEYS.QUESTIONS, next);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    const authUser = firebaseAuthInstance?.currentUser;
    try {
      for (const q of next) {
        await setDoc(doc(firebaseDbInstance, "soal_ujian", q.id), {
          ...q,
          guruUid: q.guruUid || authUser?.uid || "",
          guruEmail: q.guruEmail || authUser?.email || ADMIN_EMAIL,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `soal_ujian/${questionId}`);
    }
  }
  return next;
}

export async function removeQuestion(questionId: string): Promise<ExamQuestion[]> {
  const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
  const next = local.filter((q) => q.id !== questionId);
  if (next.length > 0 && !next.some((q) => q.aktif)) {
    next[0] = { ...next[0], aktif: true };
  }
  writeLocalList(STORAGE_KEYS.QUESTIONS, next);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    try {
      await deleteDoc(doc(firebaseDbInstance, "soal_ujian", questionId));
      if (next.length > 0) {
        await setDoc(doc(firebaseDbInstance, "soal_ujian", next[0].id), next[0]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `soal_ujian/${questionId}`);
    }
  }
  return next;
}

// Submissions CRUD (collection: hasil_ujian)
export async function fetchSubmissions(sessionUser?: UserAccount | null): Promise<StudentSubmission[]> {
  const local = readLocalList<StudentSubmission>(STORAGE_KEYS.SUBMISSIONS, []);
  if (!canUseCloudFirestore() || !firebaseDbInstance) return local;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    let snap;
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL) {
      snap = await getDocs(collection(firebaseDbInstance, "hasil_ujian"));
    } else if (sessionUser?.role === "guru") {
      const qGuru = query(
        collection(firebaseDbInstance, "hasil_ujian"),
        where("guruEmail", "==", authUser.email || "")
      );
      snap = await getDocs(qGuru);
    } else {
      const qSiswa = query(
        collection(firebaseDbInstance, "hasil_ujian"),
        where("siswaUid", "==", authUser.uid)
      );
      snap = await getDocs(qSiswa);
    }

    const cloudList = snap.docs.map((d) => d.data() as StudentSubmission);
    const mergedMap = new Map<string, StudentSubmission>();
    local.forEach((s) => mergedMap.set(s.id, s));
    cloudList.forEach((s) => mergedMap.set(s.id, s));
    const merged = Array.from(mergedMap.values()).sort((a, b) =>
      (b.waktuKirim || "").localeCompare(a.waktuKirim || "")
    );
    writeLocalList(STORAGE_KEYS.SUBMISSIONS, merged);
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "hasil_ujian");
  }
}

export async function saveSubmission(submission: StudentSubmission): Promise<StudentSubmission[]> {
  const authUser = firebaseAuthInstance?.currentUser;
  const enriched: StudentSubmission = {
    ...submission,
    siswaUid: submission.siswaUid || authUser?.uid || submission.siswaId,
    guruEmail: submission.guruEmail || ADMIN_EMAIL,
  };

  const local = readLocalList<StudentSubmission>(STORAGE_KEYS.SUBMISSIONS, []);
  const exists = local.some((s) => s.id === enriched.id);
  const next = exists
    ? local.map((s) => (s.id === enriched.id ? enriched : s))
    : [enriched, ...local];
  writeLocalList(STORAGE_KEYS.SUBMISSIONS, next);

  if (canUseCloudFirestore() && firebaseDbInstance) {
    try {
      const docRef = doc(firebaseDbInstance, "hasil_ujian", enriched.id);
      if (enriched.ditinjauOleh) {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await updateDoc(docRef, {
            nilaiAkhir: enriched.nilaiAkhir,
            catatanGuru: enriched.catatanGuru || "",
            ditinjauOleh: enriched.ditinjauOleh,
            waktuTinjau: enriched.waktuTinjau || new Date().toISOString(),
          });
          return next;
        }
      }

      const payload: Record<string, unknown> = {
        id: enriched.id,
        questionId: enriched.questionId,
        judulKasus: enriched.judulKasus,
        siswaId: enriched.siswaId,
        siswaUid: enriched.siswaUid,
        siswaNama: enriched.siswaNama,
        siswaKelas: enriched.siswaKelas,
        siswaNis: enriched.siswaNis,
        guruEmail: enriched.guruEmail,
        jawaban: enriched.jawaban,
        flowchart: enriched.flowchart,
        nilaiOtomatis: enriched.nilaiOtomatis,
        nilaiAkhir: enriched.nilaiAkhir,
        komponenNilai: enriched.komponenNilai,
        interpretasi: enriched.interpretasi,
        waktuKirim: enriched.waktuKirim,
      };
      if (enriched.siswaEmail) payload.siswaEmail = enriched.siswaEmail;
      if (enriched.catatanGuru) payload.catatanGuru = enriched.catatanGuru;
      if (enriched.ditinjauOleh) payload.ditinjauOleh = enriched.ditinjauOleh;
      if (enriched.waktuTinjau) payload.waktuTinjau = enriched.waktuTinjau;

      await setDoc(docRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `hasil_ujian/${enriched.id}`);
    }
  }
  return next;
}
