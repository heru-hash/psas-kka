import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Generate structured KKA APHPI exam question using Gemini API
  app.post("/api/generate-question", async (req, res) => {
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
