import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import {
  activateQuestionByStaff,
  authenticateCredentials,
  deleteQuestionByStaff,
  deleteUserByAdmin,
  exchangeGoogleSession,
  getPublicRoster,
  listQuestionsForCaller,
  listSubmissionsForCaller,
  listUsersForCaller,
  saveQuestionByStaff,
  saveSubmissionForCaller,
  upsertUserByAdmin,
  verifySessionToken,
} from "./serverStore.ts";
import type { StoredUser } from "./serverStore.ts";
import type { ExamQuestion, StudentSubmission, UserAccount, UserRole } from "./src/types.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return "";
  return header.slice("Bearer ".length).trim();
}

function requireAuth(req: Request, res: Response): StoredUser | null {
  const token = extractBearerToken(req);
  const caller = verifySessionToken(token);
  if (!caller) {
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Sesi login berakhir atau tidak valid. Silakan masuk kembali.",
    });
    return null;
  }
  return caller;
}

function requireRoles(req: Request, res: Response, roles: UserRole[]): StoredUser | null {
  const caller = requireAuth(req, res);
  if (!caller) return null;
  if (!roles.includes(caller.role)) {
    res.status(403).json({
      error: "FORBIDDEN",
      message: "Anda tidak memiliki hak akses untuk tindakan ini.",
    });
    return null;
  }
  return caller;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      sharedSync: true,
    });
  });

  // Public student roster names/NIS only (no emails, no passwords, no staff accounts) for login dropdown
  app.get("/api/public-roster", async (_req, res) => {
    const roster = await getPublicRoster();
    res.json({ roster });
  });

  // Auth: User & Password login
  app.post("/api/auth/login", async (req, res) => {
    const identifier = typeof req.body?.identifier === "string" ? req.body.identifier : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const result = await authenticateCredentials(identifier, password);
    if ("error" in result) {
      return res.status(result.status).json({ error: "AUTH_FAILED", message: result.error });
    }
    return res.json(result);
  });

  // Auth: Exchange verified Firebase Google ID token for server session Bearer token
  app.post("/api/auth/google-exchange", async (req, res) => {
    const idToken = typeof req.body?.idToken === "string" ? req.body.idToken : "";
    const roleHint = req.body?.roleHint as UserRole | undefined;
    const rosterStudentId =
      typeof req.body?.rosterStudentId === "string" ? req.body.rosterStudentId : undefined;
    const result = await exchangeGoogleSession({ idToken, roleHint, rosterStudentId });
    if ("error" in result) {
      return res.status(result.status).json({ error: "GOOGLE_AUTH_FAILED", message: result.error });
    }
    return res.json(result);
  });

  // Users CRUD (protected)
  app.get("/api/users", async (req, res) => {
    const caller = requireAuth(req, res);
    if (!caller) return;
    const users = await listUsersForCaller(caller);
    res.json({ users });
  });

  app.post("/api/users", async (req, res) => {
    const caller = requireRoles(req, res, ["admin"]);
    if (!caller) return;
    const body = req.body?.user as UserAccount | undefined;
    if (!body || typeof body.nama !== "string" || typeof body.email !== "string") {
      return res.status(400).json({ error: "INVALID_USER", message: "Data akun tidak lengkap." });
    }
    if (body.id === caller.id && (body.role !== "admin" || body.aktif === false)) {
      return res.status(400).json({
        error: "SELF_LOCKOUT",
        message: "Admin tidak dapat menonaktifkan atau menurunkan peran akunnya sendiri.",
      });
    }
    const users = await upsertUserByAdmin(body);
    return res.json({ users });
  });

  app.delete("/api/users/:id", (req, res) => {
    const caller = requireRoles(req, res, ["admin"]);
    if (!caller) return;
    const targetId = String(req.params.id || "").trim();
    if (!targetId || targetId === caller.id) {
      return res.status(400).json({ error: "INVALID_DELETE", message: "Tidak dapat menghapus akun ini." });
    }
    const users = deleteUserByAdmin(targetId);
    return res.json({ users });
  });

  // Questions CRUD (protected)
  app.get("/api/questions", async (req, res) => {
    const caller = requireAuth(req, res);
    if (!caller) return;
    const questions = await listQuestionsForCaller(caller);
    res.json({ questions });
  });

  app.post("/api/questions", async (req, res) => {
    const caller = requireRoles(req, res, ["guru", "admin"]);
    if (!caller) return;
    const question = req.body?.question as ExamQuestion | undefined;
    if (!question || typeof question.id !== "string" || typeof question.judulKasus !== "string") {
      return res.status(400).json({ error: "INVALID_QUESTION", message: "Format soal tidak valid." });
    }
    const questions = await saveQuestionByStaff({
      ...question,
      dibuatOleh: question.dibuatOleh || caller.nama,
      guruEmail: question.guruEmail || caller.email,
    });
    return res.json({ questions });
  });

  app.post("/api/questions/:id/activate", async (req, res) => {
    const caller = requireRoles(req, res, ["guru", "admin"]);
    if (!caller) return;
    const questionId = String(req.params.id || "").trim();
    const questions = await activateQuestionByStaff(questionId);
    return res.json({ questions });
  });

  app.delete("/api/questions/:id", async (req, res) => {
    const caller = requireRoles(req, res, ["guru", "admin"]);
    if (!caller) return;
    const questionId = String(req.params.id || "").trim();
    const questions = await deleteQuestionByStaff(questionId);
    return res.json({ questions });
  });

  // Submissions CRUD (cross-device shared recap!)
  app.get("/api/submissions", async (req, res) => {
    const caller = requireAuth(req, res);
    if (!caller) return;
    const submissions = await listSubmissionsForCaller(caller);
    res.json({ submissions });
  });

  app.post("/api/submissions", async (req, res) => {
    const caller = requireAuth(req, res);
    if (!caller) return;
    const submission = req.body?.submission as StudentSubmission | undefined;
    if (!submission || typeof submission.questionId !== "string") {
      return res.status(400).json({ error: "INVALID_SUBMISSION", message: "Data hasil ujian tidak valid." });
    }
    const result = await saveSubmissionForCaller(caller, submission);
    if ("error" in result) {
      return res.status(result.status).json({ error: "SUBMISSION_DENIED", message: result.error });
    }
    return res.json({ submissions: result.submissions });
  });

  // Generate structured KKA APHPI exam question using Gemini API (staff only)
  app.post("/api/generate-question", async (req, res) => {
    const caller = requireRoles(req, res, ["guru", "admin"]);
    if (!caller) return;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "GEMINI_API_KEY_NOT_CONFIGURED",
        message:
          "Kunci API Gemini belum tersedia di environment server. Silakan gunakan mode Generator Cerdas Bawaan atau konfigurasi GEMINI_API_KEY di panel Secrets.",
      });
    }

    const topicText = typeof req.body?.topicText === "string" ? req.body.topicText.trim() : "";
    const focusCategory = typeof req.body?.focusCategory === "string" ? req.body.focusCategory.trim() : "Umum APHPI";
    const difficulty = typeof req.body?.difficulty === "string" ? req.body.difficulty.trim() : "Dasar";

    if (!topicText || topicText.length < 15) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: "Teks tema atau masalah APHPI minimal 15 karakter.",
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const prompt = `Anda adalah Guru Pengampu SMK jurusan Agribisnis Pengolahan Hasil Perikanan (APHPI) untuk siswa Kelas X.

Buatlah 1 soal ujian praktik KKA (Berpikir Komputasional & Literasi Digital) yang MUDAH DIPAHAMI oleh siswa Kelas X SMK, menggunakan bahasa Indonesia sehari-hari yang jelas, singkat, dan langsung ke inti praktik (hindari istilah akademik atau audit yang terlalu rumit bila tingkat kesulitan adalah "Dasar").

Kategori Fokus: ${focusCategory}
Tingkat Kesulitan: ${difficulty}
Materi/Tema Masalah Sumber dari Guru:
"""
${topicText.slice(0, 6000)}
"""

Pastikan output JSON berisi struktur soal praktik yang sederhana namun jelas:
1. Judul Kasus yang singkat dan akrab dengan praktik siswa Kelas X APHPI.
2. Deskripsi Masalah APHPI yang jelas (3-4 kalimat saja, langsung menyebutkan kondisi dan tugas siswa).
3. Data / Kondisi Awal (3-5 poin singkat angka/ciri yang jelas, misal suhu °C, ciri ikan segar, waktu).
4. Target Flowchart yang Diharapkan (5-7 langkah sederhana dari Mulai hingga Selesai, 1 titik keputusan Ya/Tidak yang jelas, dan 2 jalur tindakan perbaikan sederhana).
5. Fokus Literasi Digital (1-2 rujukan resmi seperti SNI/KKP/BPOM, cara cek situs resmi .go.id, dan prinsip mencatat data dengan jujur serta mencantumkan sumber).
6. Kata kunci sederhana (keywords) yang wajar dipakai siswa Kelas X untuk auto-penilaian.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "Selalu kembalikan JSON murni berbahasa Indonesia yang sederhana, lugas, dan mudah dipahami siswa SMK Kelas X sesuai schema.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              judulKasus: { type: Type.STRING, description: "Judul kasus ujian praktik APHPI" },
              kategori: { type: Type.STRING, description: "Kategori proses APHPI seperti Rantai Dingin, CCP, Sanitasi, Pengemasan, FEFO, atau Limbah" },
              deskripsiMasalah: { type: Type.STRING, description: "Narasi kasus masalah operasional di unit pengolahan ikan" },
              kondisiAwal: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Daftar 4-6 data atau kondisi awal terukur (suhu, pH, skor organoleptik, waktu, batch)",
              },
              targetFlowchart: {
                type: Type.OBJECT,
                properties: {
                  langkahUtama: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "4-7 langkah proses utama berurutan",
                  },
                  titikKeputusan: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "2-4 kondisi percabangan Ya/Tidak beserta batas kritis",
                  },
                  jalurPenyimpangan: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "2-4 tindakan korektif bila batas kritis tidak terpenuhi",
                  },
                },
              },
              fokusLiterasiDigital: {
                type: Type.OBJECT,
                properties: {
                  standarRujukan: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Standar resmi (SNI, Peraturan KKP, BPOM, CAC/RCP) yang wajib diverifikasi",
                  },
                  verifikasiKredibilitas: { type: Type.STRING, description: "Panduan cara memverifikasi keabsahan dokumen/sumber digital" },
                  keamananIntegritasData: { type: Type.STRING, description: "Aspek pencatatan log digital, integritas data lot/batch, dan etika sitasi" },
                },
              },
              kataKunciPenilaian: {
                type: Type.OBJECT,
                properties: {
                  aphpi: { type: Type.ARRAY, items: { type: Type.STRING } },
                  bkLogika: { type: Type.ARRAY, items: { type: Type.STRING } },
                  literasiDigital: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? "").trim();
      const parsed = JSON.parse(rawText);
      return res.json({ question: parsed, source: "gemini" });
    } catch (err) {
      console.error("Gemini API error:", err);
      const message = err instanceof Error ? err.message : "Gagal memanggil layanan Gemini AI.";
      return res.status(502).json({
        error: "GEMINI_API_FAILED",
        message,
      });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
