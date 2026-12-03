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
  onSnapshot,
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
  USERS: "kka_aphpi_users_v3",
  QUESTIONS: "kka_aphpi_questions_v3",
  SUBMISSIONS: "kka_aphpi_submissions_v2",
};

const ADMIN_EMAIL = "heru@smanike-gresik.sch.id";

let firebaseAppInstance: FirebaseApp | null = null;
let firebaseAuthInstance: Auth | null = null;
let firebaseDbInstance: Firestore | null = null;
let lastConnectionError: string | null = null;
let firestoreReachable = false;

// In-memory server Bearer token (never persisted to localStorage/sessionStorage)
let serverAuthToken: string | null = null;
let serverSyncAvailable = false;

export function getServerAuthHeaders(): Record<string, string> {
  if (!serverAuthToken) return {};
  return { Authorization: `Bearer ${serverAuthToken}` };
}

export function hasActiveServerSession(): boolean {
  return Boolean(serverAuthToken);
}

export function clearServerSession(): void {
  serverAuthToken = null;
}

function stripPassword(user: UserAccount): UserAccount {
  const { password: _pw, ...safe } = user;
  return safe;
}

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
    return true;
  }
}

export async function checkServerSyncHealth(): Promise<boolean> {
  try {
    const resp = await fetch("/api/health");
    if (!resp.ok) {
      serverSyncAvailable = false;
      return false;
    }
    const data = (await resp.json()) as { ok?: boolean; sharedSync?: boolean };
    serverSyncAvailable = Boolean(data.ok && data.sharedSync);
    return serverSyncAvailable;
  } catch {
    serverSyncAvailable = false;
    return false;
  }
}

export async function initFirebaseFromConfig(cfg?: FirebaseConfig): Promise<{
  connected: boolean;
  mode: "firebase" | "local";
  error?: string;
}> {
  await checkServerSyncHealth();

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
  serverSynced: boolean;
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
      serverSynced: serverSyncAvailable,
      error: lastConnectionError,
    };
  }
  return {
    mode: "local",
    projectId: cfg.projectId || "",
    googleSignedIn: false,
    googleEmail: null,
    serverSynced: serverSyncAvailable,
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

function canUseCloudFirestore(): boolean {
  return Boolean(firebaseDbInstance && firebaseAuthInstance?.currentUser?.emailVerified);
}

// Public Student Roster (pre-login dropdown, no passwords or staff info)
export async function fetchPublicRoster(): Promise<UserAccount[]> {
  try {
    const resp = await fetch("/api/public-roster");
    if (resp.ok) {
      const data = (await resp.json()) as { roster?: UserAccount[] };
      if (Array.isArray(data.roster) && data.roster.length > 0) {
        serverSyncAvailable = true;
        return data.roster;
      }
    }
  } catch {
    // fallback below
  }
  return DEFAULT_USERS.filter((u) => u.role === "siswa" && u.aktif).map(stripPassword);
}

// Exchange active Firebase Google user for server Bearer session
export async function exchangeFirebaseUserForServerSession(
  fbUser: FirebaseAuthUser,
  options?: { roleHint?: UserRole; rosterStudentId?: string }
): Promise<UserAccount | null> {
  try {
    const idToken = await fbUser.getIdToken();
    const resp = await fetch("/api/auth/google-exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idToken,
        roleHint: options?.roleHint,
        rosterStudentId: options?.rosterStudentId,
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { token?: string; user?: UserAccount };
    if (data.token && data.user) {
      serverAuthToken = data.token;
      serverSyncAvailable = true;
      return data.user;
    }
    return null;
  } catch {
    return null;
  }
}

// Google Sign-In (Firebase Auth + Server Sync)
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

  // Exchange verified Google ID token for shared cross-device server session
  const serverUser = await exchangeFirebaseUserForServerSession(fbUser, {
    roleHint: options?.roleHint,
    rosterStudentId: options?.rosterStudent?.id,
  });

  let resolvedRole: UserRole = serverUser?.role || options?.roleHint || "siswa";
  let resolvedName = serverUser?.nama || fbUser.displayName || email.split("@")[0] || "Pengguna";
  let resolvedKelas = serverUser?.kelas || options?.rosterStudent?.kelas;
  let resolvedNis = serverUser?.nisNip || options?.rosterStudent?.nisNip || "-";

  if (email === ADMIN_EMAIL) {
    resolvedRole = "admin";
    resolvedName = fbUser.displayName || "Heru (Admin SMKN 1 Sidayu)";
  } else {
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
      // ignore fallback
    }
  }

  if (options?.rosterStudent && resolvedRole === "siswa") {
    resolvedName = options.rosterStudent.nama;
    resolvedKelas = options.rosterStudent.kelas;
    resolvedNis = options.rosterStudent.nisNip || "-";
  }

  const account: UserAccount = serverUser || {
    id: uid,
    uid,
    nama: resolvedName,
    email,
    role: resolvedRole,
    kelas: resolvedRole === "siswa" ? resolvedKelas || "X APHPi 1" : undefined,
    nisNip: resolvedNis,
    aktif: true,
    dibuatPada: new Date().toISOString(),
  };

  const firestorePayload: Record<string, unknown> = {
    id: account.id,
    uid: account.uid || uid,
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

  return {
    user: account,
    notice: `Masuk dengan Google (${email}) — Sinkronisasi Cloud & Lintas Perangkat aktif.`,
  };
}

// School User (Username / NIS / Email / Nama) & Password Login -> Server Verified
export async function loginWithCredentials(
  identifier: string,
  password: string
): Promise<{ user: UserAccount; notice?: string }> {
  const clean = identifier.trim();
  if (!clean) {
    throw new Error("Masukkan User (Username, NIS, atau Email) terlebih dahulu.");
  }
  if (!password) {
    throw new Error("Masukkan kata sandi terlebih dahulu.");
  }

  const resp = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: clean, password }),
  });

  const data = (await resp.json()) as {
    token?: string;
    user?: UserAccount;
    message?: string;
  };

  if (!resp.ok || !data.token || !data.user) {
    throw new Error(data.message || "User atau kata sandi tidak sesuai.");
  }

  serverAuthToken = data.token;
  serverSyncAvailable = true;
  return { user: data.user };
}

export async function logoutAccount(): Promise<void> {
  serverAuthToken = null;
  if (firebaseAuthInstance?.currentUser) {
    try {
      await signOut(firebaseAuthInstance);
    } catch {
      // ignore
    }
  }
}

async function apiFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...getServerAuthHeaders(),
      ...(init?.headers || {}),
    },
  });
  const data = (await resp.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (resp.status === 401) {
    serverAuthToken = null;
    throw new Error(data.message || "Sesi login telah berakhir. Silakan masuk kembali.");
  }
  if (!resp.ok) {
    throw new Error(data.message || "Gagal berkomunikasi dengan server rekap.");
  }
  return data;
}

// Users CRUD (Server Primary + Firestore Mirror for Google Admin)
export async function fetchUsers(): Promise<UserAccount[]> {
  if (serverAuthToken) {
    try {
      const data = await apiFetchJson<{ users: UserAccount[] }>("/api/users");
      writeLocalList(STORAGE_KEYS.USERS, data.users.map(stripPassword));
      return data.users;
    } catch (err) {
      if (err instanceof Error && err.message.includes("Sesi login")) {
        throw err;
      }
    }
  }

  const local = readLocalList<UserAccount>(
    STORAGE_KEYS.USERS,
    DEFAULT_USERS.map(stripPassword)
  );
  if (!canUseCloudFirestore() || !firebaseDbInstance) return local;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL) {
      const snap = await getDocs(collection(firebaseDbInstance, "users"));
      if (snap.empty) {
        return local;
      }
      const cloudList = snap.docs.map((d) => stripPassword(d.data() as UserAccount));
      const mergedMap = new Map<string, UserAccount>();
      local.forEach((u) => mergedMap.set(u.id, stripPassword(u)));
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
      return snap.docs.map((d) => stripPassword(d.data() as UserAccount));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "users");
  }
}

export async function upsertUser(user: UserAccount): Promise<UserAccount[]> {
  let updated: UserAccount[] = [];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ users: UserAccount[] }>("/api/users", {
      method: "POST",
      body: JSON.stringify({ user }),
    });
    updated = data.users;
    writeLocalList(STORAGE_KEYS.USERS, updated.map(stripPassword));
  } else {
    const local = readLocalList<UserAccount>(
      STORAGE_KEYS.USERS,
      DEFAULT_USERS.map(stripPassword)
    );
    const safeUser = stripPassword(user);
    const idx = local.findIndex((u) => u.id === safeUser.id);
    updated = idx >= 0 ? local.map((u) => (u.id === safeUser.id ? safeUser : u)) : [safeUser, ...local];
    writeLocalList(STORAGE_KEYS.USERS, updated);
  }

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
  let updated: UserAccount[] = [];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ users: UserAccount[] }>(
      `/api/users/${encodeURIComponent(userId)}`,
      { method: "DELETE" }
    );
    updated = data.users;
    writeLocalList(STORAGE_KEYS.USERS, updated.map(stripPassword));
  } else {
    const local = readLocalList<UserAccount>(
      STORAGE_KEYS.USERS,
      DEFAULT_USERS.map(stripPassword)
    );
    updated = local.filter((u) => u.id !== userId);
    writeLocalList(STORAGE_KEYS.USERS, updated);
  }

  if (canUseCloudFirestore() && firebaseDbInstance) {
    try {
      await deleteDoc(doc(firebaseDbInstance, "users", userId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
    }
  }
  return updated;
}

// Exam Questions CRUD (Server Primary + Firestore Mirror)
export async function fetchQuestions(): Promise<ExamQuestion[]> {
  if (serverAuthToken) {
    try {
      const data = await apiFetchJson<{ questions: ExamQuestion[] }>("/api/questions");
      writeLocalList(STORAGE_KEYS.QUESTIONS, data.questions);
      return data.questions;
    } catch (err) {
      if (err instanceof Error && err.message.includes("Sesi login")) {
        throw err;
      }
    }
  }

  const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
  if (!canUseCloudFirestore() || !firebaseDbInstance) return local;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL) {
      const snap = await getDocs(collection(firebaseDbInstance, "soal_ujian"));
      if (snap.empty) {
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
  const authUser = firebaseAuthInstance?.currentUser;
  const enriched: ExamQuestion = {
    ...question,
    guruUid: question.guruUid || authUser?.uid,
    guruEmail: question.guruEmail || authUser?.email || ADMIN_EMAIL,
  };

  let next: ExamQuestion[];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ questions: ExamQuestion[] }>("/api/questions", {
      method: "POST",
      body: JSON.stringify({ question: enriched }),
    });
    next = data.questions;
  } else {
    const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
    next = enriched.aktif ? local.map((q) => ({ ...q, aktif: false })) : local;
    const exists = next.some((q) => q.id === enriched.id);
    next = exists ? next.map((q) => (q.id === enriched.id ? enriched : q)) : [enriched, ...next];
  }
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
  let next: ExamQuestion[];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ questions: ExamQuestion[] }>(
      `/api/questions/${encodeURIComponent(questionId)}/activate`,
      { method: "POST" }
    );
    next = data.questions;
  } else {
    const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
    next = local.map((q) => ({ ...q, aktif: q.id === questionId }));
  }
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
  let next: ExamQuestion[];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ questions: ExamQuestion[] }>(
      `/api/questions/${encodeURIComponent(questionId)}`,
      { method: "DELETE" }
    );
    next = data.questions;
  } else {
    const local = readLocalList<ExamQuestion>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS);
    next = local.filter((q) => q.id !== questionId);
    if (next.length > 0 && !next.some((q) => q.aktif)) {
      next[0] = { ...next[0], aktif: true };
    }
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

// Submissions CRUD (Shared Cross-Device Server Store + Firestore Mirror)
export async function fetchSubmissions(sessionUser?: UserAccount | null): Promise<StudentSubmission[]> {
  let serverList: StudentSubmission[] | null = null;
  if (serverAuthToken) {
    try {
      const data = await apiFetchJson<{ submissions: StudentSubmission[] }>("/api/submissions");
      serverList = data.submissions;
      writeLocalList(STORAGE_KEYS.SUBMISSIONS, serverList);
    } catch (err) {
      if (err instanceof Error && err.message.includes("Sesi login")) {
        throw err;
      }
    }
  }

  const baseList = serverList ?? readLocalList<StudentSubmission>(STORAGE_KEYS.SUBMISSIONS, []);
  if (!canUseCloudFirestore() || !firebaseDbInstance) return baseList;

  const authUser = firebaseAuthInstance!.currentUser!;
  try {
    let snap;
    if ((authUser.email || "").toLowerCase() === ADMIN_EMAIL || sessionUser?.role === "guru") {
      snap = await getDocs(collection(firebaseDbInstance, "hasil_ujian"));
    } else {
      const qSiswa = query(
        collection(firebaseDbInstance, "hasil_ujian"),
        where("siswaUid", "==", authUser.uid)
      );
      snap = await getDocs(qSiswa);
    }

    const cloudList = snap.docs.map((d) => d.data() as StudentSubmission);
    const mergedMap = new Map<string, StudentSubmission>();
    cloudList.forEach((s) => mergedMap.set(s.id, s));
    baseList.forEach((s) => mergedMap.set(s.id, s));
    const merged = Array.from(mergedMap.values()).sort((a, b) =>
      (b.waktuKirim || "").localeCompare(a.waktuKirim || "")
    );
    writeLocalList(STORAGE_KEYS.SUBMISSIONS, merged);
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "hasil_ujian");
  }
}

export function subscribeRealtimeExamUpdates(
  sessionUser: UserAccount,
  onRemoteUpdate: () => void
): () => void {
  if (!firebaseDbInstance || !isFirebaseConfigured()) {
    return () => {};
  }

  let firstQuestionSnap = true;
  let firstSubSnap = true;

  const unsubQuestions = onSnapshot(
    collection(firebaseDbInstance, "soal_ujian"),
    () => {
      if (firstQuestionSnap) {
        firstQuestionSnap = false;
        return;
      }
      onRemoteUpdate();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, "soal_ujian");
    }
  );

  const subTarget =
    sessionUser.role === "admin" || sessionUser.role === "guru"
      ? collection(firebaseDbInstance, "hasil_ujian")
      : query(
          collection(firebaseDbInstance, "hasil_ujian"),
          where("siswaId", "==", sessionUser.id)
        );

  const unsubSubmissions = onSnapshot(
    subTarget,
    () => {
      if (firstSubSnap) {
        firstSubSnap = false;
        return;
      }
      onRemoteUpdate();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, "hasil_ujian");
    }
  );

  return () => {
    unsubQuestions();
    unsubSubmissions();
  };
}

export async function saveSubmission(submission: StudentSubmission): Promise<StudentSubmission[]> {
  const authUser = firebaseAuthInstance?.currentUser;
  const enriched: StudentSubmission = {
    ...submission,
    siswaUid: submission.siswaUid || authUser?.uid || submission.siswaId,
    guruEmail: submission.guruEmail || ADMIN_EMAIL,
  };

  let next: StudentSubmission[];
  if (serverAuthToken) {
    const data = await apiFetchJson<{ submissions: StudentSubmission[] }>("/api/submissions", {
      method: "POST",
      body: JSON.stringify({ submission: enriched }),
    });
    next = data.submissions;
  } else {
    const local = readLocalList<StudentSubmission>(STORAGE_KEYS.SUBMISSIONS, []);
    const exists = local.some((s) => s.id === enriched.id);
    next = exists
      ? local.map((s) => (s.id === enriched.id ? enriched : s))
      : [enriched, ...local];
  }
  writeLocalList(STORAGE_KEYS.SUBMISSIONS, next);

  const cfg = getStoredFirebaseConfig();
  const isCustomProject = cfg.projectId && cfg.projectId !== defaultAppletConfig.projectId;
  if (canUseCloudFirestore() && firebaseDbInstance && (!serverAuthToken || isCustomProject)) {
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
