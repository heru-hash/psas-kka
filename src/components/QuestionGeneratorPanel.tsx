import React, { useState } from "react";
import { CheckCircle2, Cpu, FileUp, Sparkles, Upload } from "lucide-react";
import { generateLocalAphpiQuestion } from "../data/defaultData";
import { getServerAuthHeaders } from "../services/firebaseService";
import { ExamQuestion } from "../types";

interface QuestionGeneratorPanelProps {
  authorName: string;
  onSaveQuestion: (q: ExamQuestion) => Promise<void>;
}

const SAMPLE_TOPICS = [
  {
    label: "Ikan Bandeng Segar (Dasar)",
    category: "Rantai Dingin & Mutu Bahan Baku",
    text: "Pemeriksaan Ikan Bandeng Segar Kelas X: Suhu ikan segar maksimal 4°C dengan ciri mata jernih, insang merah segar, dan daging kenyal (skor minimal 7). Jika suhu di atas 4°C tapi masih segar, segera tambah es batu. Jika bau busuk atau daging lembek, ikan ditolak. Catat hasil pemeriksaan dengan jujur berdasarkan SNI 2729:2021.",
  },
  {
    label: "Kebersihan & Bakso Ikan",
    category: "Sanitasi & Pengemasan",
    text: "Praktik Pembuatan Bakso Ikan Bersih: Meja dan pisau dicuci dengan air bersih dan sabun sebelum bekerja. Bakso direbus pada suhu minimal 80°C selama 10 menit lalu didinginkan sebelum dikemas plastik bersih. Kemasan wajib ditempeli tanggal produksi dan kedaluwarsa sesuai aturan BPOM/SNI.",
  },
  {
    label: "Penyimpanan Ikan di Freezer",
    category: "Pengemasan & Traceability FEFO",
    text: "Penyimpanan Ikan Beku di Freezer: Ikan yang sudah dikemas rapi dimasukkan ke freezer suhu -18°C. Kemasan yang tanggal kedaluwarsanya lebih dekat ditaruh di bagian depan agar dipakai lebih dulu (FEFO). Catat tanggal masuk dan jumlah kemasan pada buku stok.",
  },
];

export const QuestionGeneratorPanel: React.FC<QuestionGeneratorPanelProps> = ({
  authorName,
  onSaveQuestion,
}) => {
  const [topicText, setTopicText] = useState(SAMPLE_TOPICS[0].text);
  const [focusCategory, setFocusCategory] = useState(SAMPLE_TOPICS[0].category);
  const [difficulty, setDifficulty] = useState("Dasar");
  const [fileName, setFileName] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExamQuestion | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (content.trim()) {
        setTopicText(content.trim());
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateGemini = async () => {
    setErrorMsg(null);
    setSaveSuccess(null);
    if (topicText.trim().length < 15) {
      setErrorMsg("Masukkan teks tema/SOP minimal 15 karakter terlebih dahulu.");
      return;
    }

    setLoadingAi(true);
    try {
      const res = await fetch("/api/generate-question", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getServerAuthHeaders(),
        },
        body: JSON.stringify({ topicText, focusCategory, difficulty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Gagal menghasilkan soal melalui Gemini AI.");
      }

      const q = data.question;
      const constructed: ExamQuestion = {
        id: `soal-ai-${Date.now()}`,
        judulKasus: q.judulKasus || `Kasus KKA APHPI: ${focusCategory}`,
        kategori: q.kategori || focusCategory,
        deskripsiMasalah: q.deskripsiMasalah || "",
        kondisiAwal: Array.isArray(q.kondisiAwal) ? q.kondisiAwal : [],
        targetFlowchart: {
          langkahUtama: q.targetFlowchart?.langkahUtama || [],
          titikKeputusan: q.targetFlowchart?.titikKeputusan || [],
          jalurPenyimpangan: q.targetFlowchart?.jalurPenyimpangan || [],
        },
        fokusLiterasiDigital: {
          standarRujukan: q.fokusLiterasiDigital?.standarRujukan || [],
          verifikasiKredibilitas: q.fokusLiterasiDigital?.verifikasiKredibilitas || "",
          keamananIntegritasData: q.fokusLiterasiDigital?.keamananIntegritasData || "",
        },
        kataKunciPenilaian: {
          aphpi: q.kataKunciPenilaian?.aphpi || ["suhu", "mutu", "haccp"],
          bkLogika: q.kataKunciPenilaian?.bkLogika || ["dekomposisi", "ya", "tidak", "korektif"],
          literasiDigital: q.kataKunciPenilaian?.literasiDigital || ["sni", "verifikasi", "sitasi"],
        },
        sumberMateri: topicText.slice(0, 500),
        dibuatOleh: authorName,
        dibuatPada: new Date().toISOString(),
        aktif: false,
        generatorMode: "gemini",
      };
      setDraft(constructed);
    } catch (err) {
      setErrorMsg(
        (err instanceof Error ? err.message : "Gagal menghubungi AI.") +
          " Anda tetap dapat klik 'Generator Cerdas Bawaan' di sebelahnya."
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handleGenerateLocal = () => {
    setErrorMsg(null);
    setSaveSuccess(null);
    if (topicText.trim().length < 15) {
      setErrorMsg("Masukkan teks tema/SOP minimal 15 karakter terlebih dahulu.");
      return;
    }
    const generated = generateLocalAphpiQuestion(topicText, focusCategory, authorName);
    setDraft(generated);
  };

  const handleSave = async (activateNow: boolean) => {
    if (!draft) return;
    setSaving(true);
    setErrorMsg(null);
    setSaveSuccess(null);
    try {
      await onSaveQuestion({ ...draft, aktif: activateNow });
      setSaveSuccess(
        activateNow
          ? `Soal "${draft.judulKasus}" disimpan ke Bank Soal dan langsung diaktifkan untuk ujian siswa.`
          : `Soal "${draft.judulKasus}" berhasil disimpan ke Bank Soal.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan soal ke server. Silakan coba lagi."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Step 1: Upload / Input Topic */}
      <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-[#0F2337]">
              Unggah Tema Masalah APHPI & Generate Soal Otomatis
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Unggah file materi (.txt, .md, .csv) atau tempel teks SOP pengolahan perikanan di bawah.
            </p>
          </div>
          <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F4F8FB] hover:bg-sky-50 text-[#0369A1] border border-[#DCE7F0] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{fileName ? `File: ${fileName}` : "Unggah File (.txt/.md/.csv)"}</span>
            <input
              type="file"
              accept=".txt,.md,.csv,text/plain,text/csv,text/markdown"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Preset Quick Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Contoh Tema Cepat:</span>
          {SAMPLE_TOPICS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setTopicText(item.text);
                setFocusCategory(item.category);
                setFileName(null);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F8FBFD] hover:bg-sky-50 border border-[#DCE7F0] text-xs font-medium text-[#0F2337]"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kategori Fokus APHPI
            </label>
            <select
              value={focusCategory}
              onChange={(e) => setFocusCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337]"
            >
              <option value="Rantai Dingin & Mutu Bahan Baku">Rantai Dingin & Mutu Bahan Baku</option>
              <option value="CCP Pengolahan & Suhu Kritis">CCP Pengolahan & Suhu Kritis</option>
              <option value="Sanitasi & Pengolahan Limbah">Sanitasi (SSOP) & Pengolahan Limbah</option>
              <option value="Pengemasan & Traceability FEFO">Pengemasan & Traceability FEFO</option>
              <option value="Umum APHPI">Umum APHPI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tingkat Kesulitan Kasus
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337]"
            >
              <option value="Dasar">Dasar (Kelas X)</option>
              <option value="Menengah">Menengah (Kelas XI)</option>
              <option value="Mahir / UKK">Mahir / UKK (Kelas XII)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Teks Tema Masalah / Materi SOP Perikanan
          </label>
          <textarea
            rows={5}
            value={topicText}
            onChange={(e) => setTopicText(e.target.value)}
            placeholder="Tempel ringkasan SOP, standar SNI, atau studi kasus masalah produksi perikanan..."
            className="w-full p-3.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loadingAi}
            onClick={handleGenerateGemini}
            className="min-h-[46px] px-5 py-2.5 bg-[#0369A1] hover:bg-[#075985] disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {loadingAi ? "Menghasilkan Soal via Gemini AI..." : "Generate Soal Ujian dengan AI"}
          </button>

          <button
            type="button"
            onClick={handleGenerateLocal}
            className="min-h-[46px] px-4 py-2.5 bg-[#F4F8FB] hover:bg-sky-50 text-[#0F2337] border border-[#DCE7F0] text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors"
          >
            <Cpu className="w-4 h-4 text-[#0369A1]" />
            Generator Cerdas Bawaan
          </button>
        </div>
      </div>

      {/* Step 2: Structured Output Preview & Save */}
      {draft && (
        <div className="bg-white border border-[#0284C7]/40 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold text-[#0369A1]">
                Pratinjau Soal Terstruktur · Mode{" "}
                {draft.generatorMode === "gemini" ? "Gemini AI" : "Generator Bawaan"}
              </p>
              <h3 className="text-lg font-bold text-[#0F2337]">
                Tinjau & Sesuaikan Sebelum Disimpan
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="min-h-[42px] px-4 py-2 bg-[#F4F8FB] hover:bg-sky-50 disabled:opacity-60 text-[#0F2337] border border-[#DCE7F0] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
              >
                <FileUp className="w-4 h-4" />
                {saving ? "Menyimpan..." : "Simpan ke Bank Soal"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="min-h-[42px] px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving ? "Mengaktifkan..." : "Aktifkan sebagai Soal Ujian Siswa"}
              </button>
            </div>
          </div>

          {saveSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
              {saveSuccess}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Kasus</label>
              <input
                type="text"
                value={draft.judulKasus}
                onChange={(e) => setDraft({ ...draft, judulKasus: e.target.value })}
                className="w-full min-h-[42px] px-3 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm font-semibold text-[#0F2337]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi Masalah APHPI
              </label>
              <textarea
                rows={3}
                value={draft.deskripsiMasalah}
                onChange={(e) => setDraft({ ...draft, deskripsiMasalah: e.target.value })}
                className="w-full p-3 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2">
                <h4 className="text-xs font-bold text-[#0F2337]">Data / Kondisi Awal</h4>
                <ul className="space-y-1 text-xs text-slate-700">
                  {draft.kondisiAwal.map((k, i) => (
                    <li key={i}>• {k}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2">
                <h4 className="text-xs font-bold text-[#0F2337]">
                  Target Flowchart yang Diharapkan
                </h4>
                <p className="text-xs font-semibold text-slate-600">Langkah Utama:</p>
                <ol className="list-decimal list-inside space-y-0.5 text-xs text-slate-700">
                  {draft.targetFlowchart.langkahUtama.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ol>
                <p className="text-xs font-semibold text-amber-800 pt-1">Titik Keputusan:</p>
                <ul className="space-y-0.5 text-xs text-slate-700">
                  {draft.targetFlowchart.titikKeputusan.map((t, i) => (
                    <li key={i}>◆ {t}</li>
                  ))}
                </ul>
                <p className="text-xs font-semibold text-rose-800 pt-1">Jalur Penyimpangan:</p>
                <ul className="space-y-0.5 text-xs text-slate-700">
                  {draft.targetFlowchart.jalurPenyimpangan.map((p, i) => (
                    <li key={i}>↳ {p}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2">
              <h4 className="text-xs font-bold text-[#0F2337]">Fokus Literasi Digital</h4>
              <p className="text-xs text-slate-700">
                <strong>Standar Rujukan:</strong>{" "}
                {draft.fokusLiterasiDigital.standarRujukan.join(" · ")}
              </p>
              <p className="text-xs text-slate-700">
                <strong>Verifikasi Kredibilitas:</strong>{" "}
                {draft.fokusLiterasiDigital.verifikasiKredibilitas}
              </p>
              <p className="text-xs text-slate-700">
                <strong>Keamanan & Integritas Data:</strong>{" "}
                {draft.fokusLiterasiDigital.keamananIntegritasData}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
