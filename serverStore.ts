import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { getApps, initializeApp } from "firebase/app";
import type { FirebaseApp } from "firebase/app";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore/lite";
import type { Firestore } from "firebase/firestore/lite";
import { DEFAULT_QUESTIONS, DEFAULT_USERS } from "./src/data/defaultData.ts";
import type { ExamQuestion, StudentSubmission, UserAccount, UserRole } from "./src/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.resolve(os.tmpdir(), "kka-aphpi-data");
  }
  const localDir = path.resolve(__dirname, ".data");
  try {
    fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    return path.resolve(os.tmpdir(), "kka-aphpi-data");
  }
}

const DATA_DIR = resolveDataDir();
const STORE_FILE = path.resolve(DATA_DIR, "kka-store.json");
const TMP_STORE_FILE = path.resolve(DATA_DIR, "kka-store.tmp.json");
const SESSION_KEY_FILE = path.resolve(DATA_DIR, "session.key");

if (
  !STORE_FILE.startsWith(DATA_DIR + path.sep) ||
  !TMP_STORE_FILE.startsWith(DATA_DIR + path.sep) ||
  !SESSION_KEY_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error("Invalid data store path boundary");
}

function resolveSessionSecret(): string {
  const fromEnv = (process.env.SESSION_SECRET || "").trim();
  if (fromEnv) return fromEnv;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SESSION_KEY_FILE)) {
      const existing = fs.readFileSync(SESSION_KEY_FILE, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SESSION_KEY_FILE, generated, { encoding: "utf8", mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
}

const SESSION_SECRET = resolveSessionSecret();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const ADMIN_GOOGLE_EMAIL = "heru@smanike-gresik.sch.id";

interface AppletFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

function readAppletFirebaseConfig(): AppletFirebaseConfig {
  const candidates = [
    path.resolve(__dirname, "firebase-applet-config.json"),
    path.resolve(__dirname, "..", "firebase-applet-config.json"),
    path.resolve(process.cwd(), "firebase-applet-config.json"),
  ];
  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const raw = fs.readFileSync(cfgPath, "utf8");
        return JSON.parse(raw) as AppletFirebaseConfig;
      }
    } catch {
      // try next candidate
    }
  }
  return {};
}

function getFirebaseProjectId(): string {
  return readAppletFirebaseConfig().projectId || "";
}

let serverFirebaseApp: FirebaseApp | null = null;
let serverFirestore: Firestore | null = null;

function getServerFirestore(): Firestore | null {
  if (serverFirestore) return serverFirestore;
  const cfg = readAppletFirebaseConfig();
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) return null;
  try {
    const existing = getApps().find((a) => a.name === "server-sync");
    serverFirebaseApp = existing || initializeApp(cfg, "server-sync");
    serverFirestore = cfg.firestoreDatabaseId
      ? getFirestore(serverFirebaseApp, cfg.firestoreDatabaseId)
      : getFirestore(serverFirebaseApp);
    return serverFirestore;
  } catch (err) {
    console.error("Failed to initialize server Firestore lite:", err);
    return null;
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampStr(val: unknown, maxLen: number, fallback = ""): string {
  const s = typeof val === "string" ? val : fallback;
  return s.slice(0, maxLen);
}

function toFirestoreQuestionPayload(q: ExamQuestion): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clampStr(q.id, 128),
    judulKasus: clampStr(q.judulKasus, 240, "Kasus APHPI"),
    kategori: clampStr(q.kategori, 120, "Umum APHPI"),
    deskripsiMasalah: clampStr(q.deskripsiMasalah, 4000, "Analisis kasus pengolahan hasil perikanan."),
    kondisiAwal: Array.isArray(q.kondisiAwal) ? q.kondisiAwal.slice(0, 20) : [],
    targetFlowchart: stripUndefinedDeep(q.targetFlowchart || {}),
    fokusLiterasiDigital: stripUndefinedDeep(q.fokusLiterasiDigital || {}),
    kataKunciPenilaian: stripUndefinedDeep(q.kataKunciPenilaian || {}),
    dibuatPada: clampStr(q.dibuatPada, 40, new Date().toISOString()),
    aktif: Boolean(q.aktif),
    generatorMode:
      q.generatorMode === "gemini" || q.generatorMode === "bawaan" || q.generatorMode === "manual"
        ? q.generatorMode
        : "manual",
  };
  if (q.sumberMateri) payload.sumberMateri = clampStr(q.sumberMateri, 2000);
  if (q.dibuatOleh) payload.dibuatOleh = clampStr(q.dibuatOleh, 120);
  if (q.guruUid) payload.guruUid = clampStr(q.guruUid, 128);
  if (q.guruEmail) payload.guruEmail = clampStr(q.guruEmail, 160);
  return payload;
}

function toFirestoreSubmissionPayload(s: StudentSubmission): Record<string, unknown> {
  // Omit siswaEmail to keep student PII out of hasil_ujian in Cloud Firestore
  const payload: Record<string, unknown> = {
    id: clampStr(s.id, 128),
    questionId: clampStr(s.questionId, 128),
    judulKasus: clampStr(s.judulKasus, 240),
    siswaId: clampStr(s.siswaId, 128),
    siswaUid: clampStr(s.siswaUid || s.siswaId, 128),
    siswaNama: clampStr(s.siswaNama, 120, "Siswa"),
    siswaKelas: clampStr(s.siswaKelas, 40, "X APHPi 1"),
    siswaNis: clampStr(s.siswaNis, 60, "-"),
    jawaban: stripUndefinedDeep(s.jawaban || {}),
    flowchart: stripUndefinedDeep(s.flowchart || { nodes: [], edges: [] }),
    nilaiOtomatis: Math.max(0, Math.min(100, Number(s.nilaiOtomatis) || 0)),
    nilaiAkhir: Math.max(0, Math.min(100, Number(s.nilaiAkhir) || 0)),
    komponenNilai: Array.isArray(s.komponenNilai) ? stripUndefinedDeep(s.komponenNilai.slice(0, 10)) : [],
    interpretasi: stripUndefinedDeep(s.interpretasi || {}),
    waktuKirim: clampStr(s.waktuKirim, 40, new Date().toISOString()),
  };
  if (s.guruEmail) payload.guruEmail = clampStr(s.guruEmail, 160);
  if (typeof s.catatanGuru === "string") payload.catatanGuru = clampStr(s.catatanGuru, 1500);
  if (typeof s.ditinjauOleh === "string" && s.ditinjauOleh.trim()) {
    payload.ditinjauOleh = clampStr(s.ditinjauOleh, 120);
  }
  if (typeof s.waktuTinjau === "string" && s.waktuTinjau.trim()) {
    payload.waktuTinjau = clampStr(s.waktuTinjau, 40);
  }
  return payload;
}

function toFirestoreRosterPayload(u: StoredUser): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clampStr(u.id, 128),
    nama: clampStr(u.nama, 120),
    role: u.role,
    aktif: Boolean(u.aktif),
    dibuatPada: clampStr(u.dibuatPada, 40, new Date().toISOString()),
  };
  if (u.kelas) payload.kelas = clampStr(u.kelas, 40);
  if (u.nisNip) payload.nisNip = clampStr(u.nisNip, 60);
  return payload;
}

export interface StoredUser extends Omit<UserAccount, "password"> {
  passwordHash: string;
  hasCustomPassword?: boolean;
}

interface StoreData {
  users: StoredUser[];
  questions: ExamQuestion[];
  submissions: StudentSubmission[];
}

export interface SessionTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  exp: number;
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash || !storedHash.includes(":")) return false;
  const [salt, hexHash] = storedHash.split(":");
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, "hex");
    const actual = crypto.scryptSync(plain, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeUser(user: StoredUser): UserAccount {
  const { passwordHash: _ph, ...safe } = user;
  return {
    ...safe,
    hasCustomPassword: Boolean(user.hasCustomPassword),
  };
}

let cachedStore: StoreData | null = null;

function ensureStoreLoaded(): StoreData {
  if (cachedStore) return cachedStore;
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      cachedStore = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        questions: Array.isArray(parsed.questions) ? parsed.questions : [...DEFAULT_QUESTIONS],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      };
      if (cachedStore.users.length > 0) {
        return cachedStore;
      }
    } catch {
      // Re-seed if corrupted
    }
  }

  const seededUsers: StoredUser[] = DEFAULT_USERS.map((u) => {
    const { password, ...rest } = u;
    return {
      ...rest,
      passwordHash: hashPassword(password || ""),
      hasCustomPassword: false,
    };
  });

  cachedStore = {
    users: seededUsers,
    questions: [...DEFAULT_QUESTIONS],
    submissions: [],
  };
  persistStore(cachedStore);
  return cachedStore;
}

function persistStore(store: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TMP_STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(TMP_STORE_FILE, STORE_FILE);
}

async function syncRosterFromCloud(store: StoreData): Promise<void> {
  const db = getServerFirestore();
  if (!db) return;
  try {
    const snap = await getDocs(
      query(collection(db, "school_roster"), where("role", "in", ["siswa", "guru", "admin"]))
    );
    if (snap.empty) return;
    const defaultPw = DEFAULT_USERS[0]?.password || "123";
    let changed = false;
    for (const d of snap.docs) {
      const r = d.data() as Partial<StoredUser>;
      if (!r.id || !r.nama || !r.role) continue;
      const idx = store.users.findIndex((u) => u.id === r.id);
      if (idx >= 0) {
        const cur = store.users[idx];
        if (
          cur.nama !== r.nama ||
          cur.role !== r.role ||
          cur.kelas !== r.kelas ||
          cur.nisNip !== r.nisNip ||
          cur.aktif !== Boolean(r.aktif)
        ) {
          store.users[idx] = {
            ...cur,
            nama: r.nama,
            role: r.role,
            kelas: r.kelas,
            nisNip: r.nisNip,
            aktif: Boolean(r.aktif),
          };
          changed = true;
        }
      } else {
        if (!r.aktif) continue;
        const slug = r.nama.toLowerCase().replace(/[^a-z0-9]+/g, ".").slice(0, 24) || r.id;
        store.users.unshift({
          id: r.id,
          nama: r.nama,
          email: `${slug}@aphpi.sch.id`,
          role: r.role,
          kelas: r.kelas,
          nisNip: r.nisNip || "-",
          aktif: Boolean(r.aktif),
          dibuatPada: r.dibuatPada || new Date().toISOString(),
          passwordHash: hashPassword(defaultPw),
          hasCustomPassword: false,
        });
        changed = true;
      }
    }
    if (changed) persistStore(store);
  } catch (err) {
    console.error("Cloud roster sync warning:", err);
  }
}

export function signSessionToken(user: StoredUser): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    role: user.role,
    email: user.email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string): StoredUser | null {
  const decoded = decodeVerifiedSessionPayload(token);
  if (!decoded) return null;
  const store = ensureStoreLoaded();
  const user = store.users.find((u) => u.id === decoded.sub);
  if (!user || !user.aktif) return null;
  return user;
}

function decodeVerifiedSessionPayload(token: string): SessionTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");

  if (!timingSafeCompareStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionTokenPayload;
    if (!decoded.sub || typeof decoded.exp !== "number" || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function verifySessionTokenAsync(token: string): Promise<StoredUser | null> {
  const decoded = decodeVerifiedSessionPayload(token);
  if (!decoded) return null;
  const store = ensureStoreLoaded();
  let user = store.users.find((u) => u.id === decoded.sub);
  if (!user) {
    await syncRosterFromCloud(store);
    user = store.users.find((u) => u.id === decoded.sub);
  }
  if (!user) {
    if (decoded.role === "siswa" && decoded.email) {
      return {
        id: decoded.sub,
        uid: decoded.sub,
        nama: decoded.email.split("@")[0] || "Siswa",
        email: decoded.email,
        role: "siswa",
        kelas: "X APHPi 1",
        nisNip: "-",
        aktif: true,
        dibuatPada: new Date().toISOString(),
        passwordHash: "",
      };
    }
    return null;
  }
  if (!user.aktif) return null;
  return user;
}

export async function authenticateCredentials(
  identifier: string,
  password: string
): Promise<{ token: string; user: UserAccount } | { error: string; status: number }> {
  const clean = identifier.trim().toLowerCase().replace(/\s+/g, " ");
  const cleanCompact = clean.replace(/[\s-]+/g, "");
  if (!clean) {
    return { error: "Masukkan User (Username, NIS, atau Email) terlebih dahulu.", status: 400 };
  }
  if (!password) {
    return { error: "Masukkan kata sandi terlebih dahulu.", status: 400 };
  }

  const store = ensureStoreLoaded();
  await syncRosterFromCloud(store);

  const matched = store.users.find((u) => {
    const emailLower = u.email.toLowerCase();
    const usernamePart = emailLower.split("@")[0] || "";
    const nisLower = (u.nisNip || "").trim().toLowerCase();
    const nisCompact = nisLower.replace(/[\s-]+/g, "");
    const namaLower = u.nama.trim().toLowerCase().replace(/\s+/g, " ");
    return (
      emailLower === clean ||
      usernamePart === clean ||
      (nisLower && nisLower !== "-" && (nisLower === clean || nisCompact === cleanCompact)) ||
      namaLower === clean
    );
  });

  if (!matched) {
    return { error: "User / NIS / Email tidak ditemukan di daftar akun sekolah.", status: 401 };
  }
  if (!matched.aktif) {
    return { error: "Akun ini sedang dinonaktifkan oleh Admin.", status: 403 };
  }

  const envAdminPasscode = (process.env.ADMIN_PASSCODE || "").trim();
  const passwordValid =
    matched.role === "admin" && envAdminPasscode
      ? timingSafeCompareStrings(password, envAdminPasscode)
      : verifyPasswordHash(password, matched.passwordHash);

  if (!passwordValid) {
    return { error: "Kata sandi salah. Periksa kembali kata sandi Anda.", status: 401 };
  }

  return {
    token: signSessionToken(matched),
    user: sanitizeUser(matched),
  };
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleCerts(): Promise<Record<string, string>> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error("Gagal mengambil sertifikat verifikasi Google.");
  }
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string; name?: string } | null> {
  const projectId = getFirebaseProjectId();
  if (!projectId || !idToken) return null;

  const segments = idToken.split(".");
  if (segments.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = segments;

  try {
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (header.alg !== "RS256" || !header.kid) return null;
    const certs = await fetchGoogleCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigValid = verifier.verify(pem, Buffer.from(signatureB64, "base64url"));
    if (!sigValid) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== "number" ||
      payload.exp <= nowSec ||
      typeof payload.iat !== "number" ||
      payload.iat > nowSec + 300 ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name,
    };
  } catch {
    return null;
  }
}

export async function exchangeGoogleSession(params: {
  idToken: string;
  roleHint?: UserRole;
  rosterStudentId?: string;
}): Promise<{ token: string; user: UserAccount } | { error: string; status: number }> {
  const verified = await verifyFirebaseIdToken(params.idToken);
  if (!verified) {
    return { error: "Token login Google tidak valid atau kedaluwarsa.", status: 401 };
  }

  const store = ensureStoreLoaded();
  await syncRosterFromCloud(store);

  const existingIdx = store.users.findIndex(
    (u) => u.uid === verified.uid || u.email.toLowerCase() === verified.email
  );

  let resolvedUser: StoredUser;

  if (verified.email === ADMIN_GOOGLE_EMAIL) {
    if (existingIdx >= 0) {
      resolvedUser = {
        ...store.users[existingIdx],
        uid: verified.uid,
        role: "admin",
        aktif: true,
      };
      store.users[existingIdx] = resolvedUser;
    } else {
      resolvedUser = {
        id: verified.uid,
        uid: verified.uid,
        nama: verified.name || "Heru (Admin SMKN 1 Sidayu)",
        email: verified.email,
        passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
        hasCustomPassword: true,
        role: "admin",
        nisNip: "ADMIN-01",
        aktif: true,
        dibuatPada: new Date().toISOString(),
      };
      store.users.unshift(resolvedUser);
    }
  } else if (existingIdx >= 0) {
    const existing = store.users[existingIdx];
    if (!existing.aktif) {
      return { error: "Akun Anda dinonaktifkan oleh Admin.", status: 403 };
    }
    resolvedUser = {
      ...existing,
      uid: verified.uid,
    };
    store.users[existingIdx] = resolvedUser;
  } else {
    const rosterMatch = params.rosterStudentId
      ? store.users.find((u) => u.id === params.rosterStudentId && u.role === "siswa")
      : undefined;

    if (rosterMatch) {
      resolvedUser = {
        ...rosterMatch,
        uid: verified.uid,
        email: verified.email,
      };
      const idx = store.users.findIndex((u) => u.id === rosterMatch.id);
      if (idx >= 0) store.users[idx] = resolvedUser;
    } else {
      resolvedUser = {
        id: verified.uid,
        uid: verified.uid,
        nama: verified.name || verified.email.split("@")[0] || "Siswa",
        email: verified.email,
        passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
        hasCustomPassword: true,
        role: "siswa",
        kelas: "X APHPi 1",
        nisNip: "-",
        aktif: true,
        dibuatPada: new Date().toISOString(),
      };
      store.users.unshift(resolvedUser);
    }
  }

  persistStore(store);
  return {
    token: signSessionToken(resolvedUser),
    user: sanitizeUser(resolvedUser),
  };
}

export async function getPublicRoster(): Promise<
  Array<Pick<UserAccount, "id" | "nama" | "role" | "kelas" | "nisNip" | "aktif" | "dibuatPada" | "email">>
> {
  const store = ensureStoreLoaded();
  await syncRosterFromCloud(store);
  return store.users
    .filter((u) => u.role === "siswa" && u.aktif)
    .map((u) => ({
      id: u.id,
      nama: u.nama,
      email: "",
      role: "siswa",
      kelas: u.kelas,
      nisNip: u.nisNip,
      aktif: u.aktif,
      dibuatPada: u.dibuatPada,
    }));
}

export async function listUsersForCaller(caller: StoredUser): Promise<UserAccount[]> {
  const store = ensureStoreLoaded();
  await syncRosterFromCloud(store);
  if (caller.role === "admin" || caller.role === "guru") {
    return store.users.map(sanitizeUser);
  }
  return [sanitizeUser(caller)];
}

export async function upsertUserByAdmin(input: UserAccount): Promise<UserAccount[]> {
  const store = ensureStoreLoaded();
  const cleanId = String(input.id || `usr-${Date.now()}`).trim();
  const cleanEmail = String(input.email || "").trim().toLowerCase();
  const cleanName = String(input.nama || "").trim();
  const validRole: UserRole =
    input.role === "admin" || input.role === "guru" || input.role === "siswa"
      ? input.role
      : "siswa";

  const idx = store.users.findIndex((u) => u.id === cleanId);
  const existing = idx >= 0 ? store.users[idx] : null;

  const providedPassword = typeof input.password === "string" ? input.password.trim() : "";
  const passwordHash = providedPassword
    ? hashPassword(providedPassword)
    : existing?.passwordHash || hashPassword(crypto.randomBytes(16).toString("hex"));

  const updated: StoredUser = {
    id: cleanId,
    uid: input.uid || existing?.uid,
    nama: cleanName || existing?.nama || "Pengguna",
    email: cleanEmail || existing?.email || `${cleanId}@aphpi.sch.id`,
    role: validRole,
    kelas: validRole === "siswa" ? input.kelas || existing?.kelas || "X APHPi 1" : undefined,
    nisNip: input.nisNip !== undefined ? String(input.nisNip).trim() || "-" : existing?.nisNip || "-",
    aktif: typeof input.aktif === "boolean" ? input.aktif : true,
    dibuatPada: existing?.dibuatPada || input.dibuatPada || new Date().toISOString(),
    passwordHash,
    hasCustomPassword: providedPassword ? true : existing?.hasCustomPassword || false,
  };

  if (idx >= 0) {
    store.users[idx] = updated;
  } else {
    store.users.unshift(updated);
  }
  persistStore(store);

  const db = getServerFirestore();
  if (db) {
    try {
      await setDoc(doc(db, "school_roster", updated.id), toFirestoreRosterPayload(updated));
    } catch (err) {
      console.error("Failed to sync school_roster to Firestore:", err);
    }
  }

  return store.users.map(sanitizeUser);
}

export async function deleteUserByAdmin(userId: string): Promise<UserAccount[]> {
  const store = ensureStoreLoaded();
  const target = store.users.find((u) => u.id === userId);
  store.users = store.users.filter((u) => u.id !== userId);
  persistStore(store);

  if (target) {
    const db = getServerFirestore();
    if (db) {
      try {
        await setDoc(
          doc(db, "school_roster", target.id),
          toFirestoreRosterPayload({ ...target, aktif: false })
        );
      } catch (err) {
        console.error("Failed to sync deleted user status to Firestore:", err);
      }
    }
  }

  return store.users.map(sanitizeUser);
}

export async function listQuestionsForCaller(caller: StoredUser): Promise<ExamQuestion[]> {
  const store = ensureStoreLoaded();
  const db = getServerFirestore();
  if (db) {
    try {
      const snap = await getDocs(
        query(
          collection(db, "soal_ujian"),
          where("generatorMode", "in", ["gemini", "bawaan", "manual"])
        )
      );
      if (snap.empty) {
        for (const q of store.questions) {
          await setDoc(doc(db, "soal_ujian", q.id), toFirestoreQuestionPayload(q));
        }
      } else {
        const cloudQuestions = snap.docs.map((d) => d.data() as ExamQuestion);
        cloudQuestions.sort((a, b) => (b.dibuatPada || "").localeCompare(a.dibuatPada || ""));
        store.questions = cloudQuestions;
        persistStore(store);
      }
    } catch (err) {
      console.error("Cloud questions read warning:", err);
    }
  }

  if (caller.role === "admin" || caller.role === "guru") {
    return store.questions;
  }
  const active = store.questions.filter((q) => q.aktif);
  return active.length > 0 ? active : store.questions.slice(0, 1);
}

export async function saveQuestionByStaff(question: ExamQuestion): Promise<ExamQuestion[]> {
  const store = ensureStoreLoaded();
  let next = [...store.questions];
  if (question.aktif) {
    next = next.map((q) => ({ ...q, aktif: false }));
  }
  const idx = next.findIndex((q) => q.id === question.id);
  if (idx >= 0) {
    next[idx] = question;
  } else {
    next = [question, ...next];
  }
  store.questions = next;
  persistStore(store);

  const db = getServerFirestore();
  if (db) {
    try {
      for (const q of store.questions) {
        await setDoc(doc(db, "soal_ujian", q.id), toFirestoreQuestionPayload(q));
      }
    } catch (err) {
      console.error("Cloud question save error:", err);
    }
  }
  return store.questions;
}

export async function activateQuestionByStaff(questionId: string): Promise<ExamQuestion[]> {
  const store = ensureStoreLoaded();
  store.questions = store.questions.map((q) => ({ ...q, aktif: q.id === questionId }));
  persistStore(store);

  const db = getServerFirestore();
  if (db) {
    try {
      for (const q of store.questions) {
        await setDoc(doc(db, "soal_ujian", q.id), toFirestoreQuestionPayload(q));
      }
    } catch (err) {
      console.error("Cloud question activate error:", err);
    }
  }
  return store.questions;
}

export async function deleteQuestionByStaff(questionId: string): Promise<ExamQuestion[]> {
  const store = ensureStoreLoaded();
  const next = store.questions.filter((q) => q.id !== questionId);
  if (next.length > 0 && !next.some((q) => q.aktif)) {
    next[0] = { ...next[0], aktif: true };
  }
  store.questions = next;
  persistStore(store);

  const db = getServerFirestore();
  if (db) {
    try {
      await deleteDoc(doc(db, "soal_ujian", questionId));
      if (store.questions.length > 0) {
        await setDoc(
          doc(db, "soal_ujian", store.questions[0].id),
          toFirestoreQuestionPayload(store.questions[0])
        );
      }
    } catch (err) {
      console.error("Cloud question delete error:", err);
    }
  }
  return store.questions;
}

export async function listSubmissionsForCaller(caller: StoredUser): Promise<StudentSubmission[]> {
  const store = ensureStoreLoaded();
  const db = getServerFirestore();

  if (db) {
    try {
      const snap = await getDocs(
        query(collection(db, "hasil_ujian"), where("nilaiOtomatis", ">=", 0))
      );
      const cloudMap = new Map<string, StudentSubmission>();
      store.submissions.forEach((s) => cloudMap.set(s.id, s));
      snap.docs.forEach((d) => {
        const sub = d.data() as StudentSubmission;
        cloudMap.set(sub.id, sub);
      });
      store.submissions = Array.from(cloudMap.values()).sort((a, b) =>
        (b.waktuKirim || "").localeCompare(a.waktuKirim || "")
      );
      persistStore(store);
    } catch (err) {
      console.error("Cloud submissions list warning:", err);
    }
  }

  const sorted = [...store.submissions].sort((a, b) =>
    (b.waktuKirim || "").localeCompare(a.waktuKirim || "")
  );
  if (caller.role === "admin" || caller.role === "guru") {
    return sorted;
  }
  return sorted.filter(
    (s) => s.siswaId === caller.id || (caller.uid && s.siswaUid === caller.uid)
  );
}

export async function saveSubmissionForCaller(
  caller: StoredUser,
  incoming: StudentSubmission
): Promise<{ submissions: StudentSubmission[] } | { error: string; status: number }> {
  const store = ensureStoreLoaded();
  const db = getServerFirestore();

  if (caller.role === "siswa") {
    if (incoming.siswaId && incoming.siswaId !== caller.id) {
      return { error: "Anda hanya dapat mengirim hasil ujian milik Anda sendiri.", status: 403 };
    }
    const autoScore = Math.max(0, Math.min(100, Number(incoming.nilaiOtomatis) || 0));
    const subId = `sub-${caller.id}-${incoming.questionId}`;

    if (db) {
      try {
        const existingSnap = await getDoc(doc(db, "hasil_ujian", subId));
        if (existingSnap.exists() && existingSnap.data()?.ditinjauOleh) {
          return {
            error: "Hasil ujian Anda sudah ditinjau dan dinilai oleh Guru.",
            status: 409,
          };
        }
      } catch (err) {
        console.error("Cloud submission pre-check warning:", err);
      }
    }

    const sanitizedSub: StudentSubmission = {
      ...incoming,
      id: subId,
      siswaId: caller.id,
      siswaUid: caller.uid || caller.id,
      siswaNama: caller.nama,
      siswaEmail: caller.email,
      siswaKelas: caller.kelas || incoming.siswaKelas || "X APHPi 1",
      siswaNis: caller.nisNip || incoming.siswaNis || "-",
      nilaiOtomatis: autoScore,
      nilaiAkhir: autoScore,
      catatanGuru: undefined,
      ditinjauOleh: undefined,
      waktuTinjau: undefined,
      waktuKirim: incoming.waktuKirim || new Date().toISOString(),
    };

    const idx = store.submissions.findIndex((s) => s.id === sanitizedSub.id);
    if (idx >= 0) {
      store.submissions[idx] = sanitizedSub;
    } else {
      store.submissions.unshift(sanitizedSub);
    }
    persistStore(store);

    if (db) {
      try {
        await setDoc(doc(db, "hasil_ujian", sanitizedSub.id), toFirestoreSubmissionPayload(sanitizedSub));
      } catch (err) {
        console.error("Cloud submission write error:", err);
      }
    }

    return { submissions: await listSubmissionsForCaller(caller) };
  }

  // Guru / Admin review or submission update
  const idx = store.submissions.findIndex((s) => s.id === incoming.id);
  const clampedFinal = Math.max(0, Math.min(100, Number(incoming.nilaiAkhir) || 0));
  const reviewTime = new Date().toISOString();
  const reviewNote = typeof incoming.catatanGuru === "string" ? clampStr(incoming.catatanGuru, 1500) : "";

  let updatedSubmission: StudentSubmission;
  if (idx >= 0) {
    const existing = store.submissions[idx];
    updatedSubmission = {
      ...existing,
      nilaiAkhir: clampedFinal,
      catatanGuru: reviewNote,
      ditinjauOleh: caller.nama,
      waktuTinjau: reviewTime,
    };
    store.submissions[idx] = updatedSubmission;
  } else {
    updatedSubmission = {
      ...incoming,
      nilaiAkhir: clampedFinal,
      catatanGuru: reviewNote,
      ditinjauOleh: caller.nama,
      waktuTinjau: reviewTime,
    };
    store.submissions.unshift(updatedSubmission);
  }

  persistStore(store);

  if (db) {
    try {
      const ref = doc(db, "hasil_ujian", updatedSubmission.id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          nilaiAkhir: updatedSubmission.nilaiAkhir,
          catatanGuru: updatedSubmission.catatanGuru || "",
          ditinjauOleh: clampStr(updatedSubmission.ditinjauOleh, 120),
          waktuTinjau: clampStr(updatedSubmission.waktuTinjau, 40),
        });
      } else {
        await setDoc(ref, toFirestoreSubmissionPayload(updatedSubmission));
      }
    } catch (err) {
      console.error("Cloud submission review update error:", err);
    }
  }

  return { submissions: await listSubmissionsForCaller(caller) };
}
