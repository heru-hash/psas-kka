import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DEFAULT_QUESTIONS, DEFAULT_USERS } from "./src/data/defaultData";
import { ExamQuestion, StudentSubmission, UserAccount, UserRole } from "./src/types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, ".data");
const STORE_FILE = path.resolve(DATA_DIR, "kka-store.json");
const TMP_STORE_FILE = path.resolve(DATA_DIR, "kka-store.tmp.json");

if (
  !STORE_FILE.startsWith(DATA_DIR + path.sep) ||
  !TMP_STORE_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error("Invalid data store path boundary");
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const ADMIN_GOOGLE_EMAIL = "heru@smanike-gresik.sch.id";

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
    const raw = fs.readFileSync(cfgPath, "utf8");
    const parsed = JSON.parse(raw);
    return typeof parsed.projectId === "string" ? parsed.projectId : "";
  } catch {
    return "";
  }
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
    const store = ensureStoreLoaded();
    const user = store.users.find((u) => u.id === decoded.sub);
    if (!user || !user.aktif) return null;
    return user;
  } catch {
    return null;
  }
}

export function authenticateCredentials(
  identifier: string,
  password: string
): { token: string; user: UserAccount } | { error: string; status: number } {
  const clean = identifier.trim().toLowerCase();
  if (!clean) {
    return { error: "Masukkan User (Username, NIS, atau Email) terlebih dahulu.", status: 400 };
  }
  if (!password) {
    return { error: "Masukkan kata sandi terlebih dahulu.", status: 400 };
  }

  const store = ensureStoreLoaded();
  const matched = store.users.find((u) => {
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

export function getPublicRoster(): Array<
  Pick<UserAccount, "id" | "nama" | "role" | "kelas" | "nisNip" | "aktif" | "dibuatPada" | "email">
> {
  const store = ensureStoreLoaded();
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

export function listUsersForCaller(caller: StoredUser): UserAccount[] {
  const store = ensureStoreLoaded();
  if (caller.role === "admin" || caller.role === "guru") {
    return store.users.map(sanitizeUser);
  }
  return [sanitizeUser(caller)];
}

export function upsertUserByAdmin(input: UserAccount): UserAccount[] {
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
  return store.users.map(sanitizeUser);
}

export function deleteUserByAdmin(userId: string): UserAccount[] {
  const store = ensureStoreLoaded();
  store.users = store.users.filter((u) => u.id !== userId);
  persistStore(store);
  return store.users.map(sanitizeUser);
}

export function listQuestionsForCaller(caller: StoredUser): ExamQuestion[] {
  const store = ensureStoreLoaded();
  if (caller.role === "admin" || caller.role === "guru") {
    return store.questions;
  }
  const active = store.questions.filter((q) => q.aktif);
  return active.length > 0 ? active : store.questions.slice(0, 1);
}

export function saveQuestionByStaff(question: ExamQuestion): ExamQuestion[] {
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
  return store.questions;
}

export function activateQuestionByStaff(questionId: string): ExamQuestion[] {
  const store = ensureStoreLoaded();
  store.questions = store.questions.map((q) => ({ ...q, aktif: q.id === questionId }));
  persistStore(store);
  return store.questions;
}

export function deleteQuestionByStaff(questionId: string): ExamQuestion[] {
  const store = ensureStoreLoaded();
  const next = store.questions.filter((q) => q.id !== questionId);
  if (next.length > 0 && !next.some((q) => q.aktif)) {
    next[0] = { ...next[0], aktif: true };
  }
  store.questions = next;
  persistStore(store);
  return store.questions;
}

export function listSubmissionsForCaller(caller: StoredUser): StudentSubmission[] {
  const store = ensureStoreLoaded();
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

export function saveSubmissionForCaller(
  caller: StoredUser,
  incoming: StudentSubmission
): { submissions: StudentSubmission[] } | { error: string; status: number } {
  const store = ensureStoreLoaded();

  if (caller.role === "siswa") {
    if (incoming.siswaId && incoming.siswaId !== caller.id) {
      return { error: "Anda hanya dapat mengirim hasil ujian milik Anda sendiri.", status: 403 };
    }
    const autoScore = Math.max(0, Math.min(100, Number(incoming.nilaiOtomatis) || 0));
    const sanitizedSub: StudentSubmission = {
      ...incoming,
      id: `sub-${caller.id}-${incoming.questionId}`,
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
    return { submissions: listSubmissionsForCaller(caller) };
  }

  // Guru / Admin review or submission update
  const idx = store.submissions.findIndex((s) => s.id === incoming.id);
  const clampedFinal = Math.max(0, Math.min(100, Number(incoming.nilaiAkhir) || 0));
  if (idx >= 0) {
    const existing = store.submissions[idx];
    store.submissions[idx] = {
      ...existing,
      nilaiAkhir: clampedFinal,
      catatanGuru: typeof incoming.catatanGuru === "string" ? incoming.catatanGuru : existing.catatanGuru,
      ditinjauOleh: caller.nama,
      waktuTinjau: new Date().toISOString(),
    };
  } else {
    store.submissions.unshift({
      ...incoming,
      nilaiAkhir: clampedFinal,
      ditinjauOleh: caller.nama,
      waktuTinjau: new Date().toISOString(),
    });
  }

  persistStore(store);
  return { submissions: listSubmissionsForCaller(caller) };
}
