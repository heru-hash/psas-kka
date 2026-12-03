import React, { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GitBranch,
  HelpCircle,
  Printer,
  RefreshCw,
  Send,
  ShieldAlert,
  User as UserIcon,
} from "lucide-react";
import { getStarterFlowchart } from "../data/defaultData";
import { evaluateSubmission } from "../services/scoringEngine";
import {
  ExamQuestion,
  FlowEdge,
  FlowNode,
  FlowNodeColor,
  FlowNodeType,
  StudentAnswers,
  StudentSubmission,
  UserAccount,
} from "../types";
import { FlowchartAnswerGuide } from "./FlowchartAnswerGuide";
import { FlowchartCanvas } from "./FlowchartCanvas";
import { SchoolLetterhead } from "./SchoolLetterhead";

export type StudentTab = "soal" | "flowchart" | "nilai" | "profil";

interface StudentWorkspaceProps {
  user: UserAccount;
  activeTab: StudentTab;
  onChangeTab: (tab: StudentTab) => void;
  activeQuestion: ExamQuestion | null;
  mySubmissions: StudentSubmission[];
  onSubmitExam: (submission: StudentSubmission) => Promise<void>;
  onRefreshNilai?: () => Promise<void>;
  onDownloadSingleFile: () => void;
}

const EMPTY_ANSWERS: StudentAnswers = {
  dekomposisi: "",
  abstraksiParameter: "",
  logikaPercabangan: "",
  sumberRujukan: "",
  verifikasiKredibilitas: "",
  keamananEtikaData: "",
};

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  user,
  activeTab,
  onChangeTab,
  activeQuestion,
  mySubmissions,
  onSubmitExam,
  onRefreshNilai,
  onDownloadSingleFile,
}) => {
  const draftKey = `kka_aphpi_draft_v2_${user.id}_${activeQuestion?.id || "none"}`;

  const [answers, setAnswers] = useState<StudentAnswers>(EMPTY_ANSWERS);
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<FlowEdge[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  // Load saved draft or start completely empty when question changes
  useEffect(() => {
    if (!activeQuestion) return;
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setAnswers(parsed.answers || EMPTY_ANSWERS);
        setNodes(Array.isArray(parsed.nodes) ? parsed.nodes : []);
        setEdges(Array.isArray(parsed.edges) ? parsed.edges : []);
        return;
      }
    } catch {
      // ignore
    }
    setAnswers(EMPTY_ANSWERS);
    setNodes([]);
    setEdges([]);
  }, [activeQuestion?.id, draftKey]);

  // Persist draft automatically
  useEffect(() => {
    if (!activeQuestion) return;
    localStorage.setItem(draftKey, JSON.stringify({ answers, nodes, edges }));
  }, [answers, nodes, edges, draftKey, activeQuestion]);

  const latestSubmission =
    mySubmissions.find((s) => s.questionId === activeQuestion?.id) || mySubmissions[0] || null;
  const isLockedByReview = Boolean(
    latestSubmission &&
      activeQuestion &&
      latestSubmission.questionId === activeQuestion.id &&
      latestSubmission.ditinjauOleh
  );

  const handleSubmitAll = async () => {
    if (!activeQuestion) return;
    if (isLockedByReview) {
      setSubmitError(
        `Hasil ujian ini sudah ditinjau oleh ${latestSubmission?.ditinjauOleh}. Silakan lihat detail nilai pada tab Nilai & Hasil.`
      );
      return;
    }
    const hasAttempt =
      Object.values(answers).some((v) => v.trim().length > 0) || nodes.length > 0;
    if (!hasAttempt) {
      setSubmitError(
        "Isi minimal sebagian lembar kerja atau susun simbol flowchart sebelum mengirim ujian."
      );
      return;
    }
    setSubmitting(true);
    setSubmitNotice(null);
    setSubmitError(null);
    try {
      const evaluated = evaluateSubmission(activeQuestion, answers, nodes, edges);
      const submission: StudentSubmission = {
        id: `sub-${user.id}-${activeQuestion.id}`,
        questionId: activeQuestion.id,
        judulKasus: activeQuestion.judulKasus,
        siswaId: user.id,
        siswaNama: user.nama,
        siswaEmail: user.email,
        siswaKelas: user.kelas || "X APHPi 1",
        siswaNis: user.nisNip || "-",
        jawaban: answers,
        flowchart: { nodes, edges },
        nilaiOtomatis: evaluated.nilaiOtomatis,
        nilaiAkhir: evaluated.nilaiOtomatis,
        komponenNilai: evaluated.komponenNilai,
        interpretasi: evaluated.interpretasi,
        waktuKirim: new Date().toISOString(),
      };
      await onSubmitExam(submission);
      setSubmitNotice("Jawaban dan flowchart berhasil dinilai otomatis dan disimpan.");
      onChangeTab("nilai");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim hasil ujian ke server. Periksa koneksi Anda lalu coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!activeQuestion) {
    return (
      <div className="bg-white border border-[#DCE7F0] rounded-2xl p-8 text-center">
        <BookOpen className="w-10 h-10 text-sky-600 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-[#0F2337] mb-1">Belum Ada Soal Ujian Aktif</h2>
        <p className="text-sm text-slate-600">
          Hubungi Guru Penguji untuk mengaktifkan paket soal ujian praktik KKA APHPI.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* TAB 1: SOAL & BK/LD */}
      {activeTab === "soal" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Case Study Panel */}
          <section className="lg:col-span-5 bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5">
                {activeQuestion.kategori} · Soal Ujian Aktif
              </p>
              <h2 className="text-xl font-bold text-[#0F2337] leading-snug">
                {activeQuestion.judulKasus}
              </h2>
            </div>

            <div className="text-sm text-slate-700 leading-relaxed">
              {activeQuestion.deskripsiMasalah}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-bold text-[#0F2337] mb-2">
                Data & Kondisi Awal (Parameter Kasus)
              </h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {activeQuestion.kondisiAwal.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[#0369A1] mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-bold text-[#0F2337] mb-2">
                Panduan Fokus Literasi Digital
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
                {activeQuestion.fokusLiterasiDigital.standarRujukan.map((std, i) => (
                  <li key={i}>• {std}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Guided BK & LD Input Worksheet */}
          <section className="lg:col-span-7 bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-[#0F2337]">
                  Lembar Kerja Analisis BK & Literasi Digital
                </h2>
                <p className="text-xs text-slate-500">
                  Jawaban tersimpan otomatis sebagai draf selama Anda mengerjakan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAnswers(EMPTY_ANSWERS);
                    setNodes([]);
                    setEdges([]);
                    localStorage.removeItem(draftKey);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-[#DCE7F0] text-xs font-semibold"
                >
                  Kosongkan Lembar
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide((prev) => !prev)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <HelpCircle className="w-4 h-4" />
                  {showGuide ? "Tutup Panduan Langkah" : "Panduan Langkah Pengerjaan"}
                </button>
              </div>
            </div>

            {showGuide && (
              <div className="p-4 rounded-xl bg-[#F4F8FB] border border-[#DCE7F0] space-y-3 text-xs text-slate-700 leading-relaxed">
                <p className="font-bold text-sm text-[#0F2337]">
                  Petunjuk Langkah Pengerjaan (Bacaan Saja — Tulis dengan Kalimat Sendiri):
                </p>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    <strong>Urutan Langkah (Dekomposisi):</strong> Tulis urutan kerja singkat dari awal sampai akhir (contoh: 1. Terima ikan &amp; catat tanggal, 2. Cek suhu &amp; ciri fisik, 3. Putuskan diterima atau ditambah es/ditolak, 4. Simpan).
                  </li>
                  <li>
                    <strong>Angka &amp; Ciri Penting (Abstraksi):</strong> Sebutkan angka batas atau ciri penting dari soal di sebelah kiri (misal suhu maksimal 4 °C, mata jernih, insang merah segar).
                  </li>
                  <li>
                    <strong>Aturan Ya / Tidak (Percabangan):</strong> Tulis aturan sederhana: <span className="font-semibold">JIKA sesuai syarat (Ya) maka simpan/lanjut proses. JIKA tidak sesuai (Tidak) maka tambah es atau tolak ikan busuk</span>.
                  </li>
                  <li>
                    <strong>Literasi Digital:</strong> Sebutkan sumber resmi yang ada di soal (misal SNI 2729:2021 / situs KKP / BPOM), cara mengecek keasliannya (alamat situs resmi pemerintah <span className="font-mono-num">.go.id</span> atau modul guru), serta sikap jujur mencatat data dan menuliskan sumbernya.
                  </li>
                  <li>
                    <strong>Flowchart Digital:</strong> Setelah mengisi jawaban tertulis, klik tab <span className="font-semibold">Flowchart</span> untuk menyusun simbol Mulai, Proses, Keputusan (Ya/Tidak), dan Selesai.
                  </li>
                </ol>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#0F2337] mb-1">
                  1. Urutan Langkah Kerja (Dekomposisi)
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Tuliskan urutan langkah pemeriksaan atau pengolahan dari awal sampai selesai secara singkat.
                </p>
                <textarea
                  rows={3}
                  value={answers.dekomposisi}
                  onChange={(e) => setAnswers({ ...answers, dekomposisi: e.target.value })}
                  placeholder="Contoh: 1) Terima ikan dan catat tanggal, 2) Cek suhu dan kesegaran mata/insang, 3) Tentukan diterima/tambah es/ditolak..."
                  className="w-full p-3.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#0F2337] mb-1">
                  2. Angka &amp; Ciri Penting yang Dicek (Abstraksi)
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Salin atau ringkas angka suhu/waktu dan ciri fisik yang paling penting dari data soal.
                </p>
                <textarea
                  rows={3}
                  value={answers.abstraksiParameter}
                  onChange={(e) => setAnswers({ ...answers, abstraksiParameter: e.target.value })}
                  placeholder="Contoh: Suhu maksimal 4 °C, mata jernih, insang merah segar, daging kenyal (skor minimal 7)..."
                  className="w-full p-3.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#0F2337] mb-1">
                  3. Aturan Keputusan Ya / Tidak (Percabangan)
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Tulis apa yang dilakukan JIKA memenuhi syarat (Ya) dan JIKA tidak memenuhi syarat (Tidak).
                </p>
                <textarea
                  rows={3}
                  value={answers.logikaPercabangan}
                  onChange={(e) => setAnswers({ ...answers, logikaPercabangan: e.target.value })}
                  placeholder="Contoh: JIKA suhu ≤ 4 °C dan ikan segar (Ya) maka simpan/lanjut proses. JIKA tidak (Tidak): tambah es jika masih segar, atau tolak jika bau busuk..."
                  className="w-full p-3.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-4">
                <h3 className="text-sm font-bold text-[#0F2337]">
                  4. Literasi Digital (Sumber Resmi &amp; Kejujuran Data)
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    a. Nama Standar / Sumber Resmi yang Dipakai
                  </label>
                  <input
                    type="text"
                    value={answers.sumberRujukan}
                    onChange={(e) => setAnswers({ ...answers, sumberRujukan: e.target.value })}
                    placeholder="Contoh: SNI 2729:2021 tentang Ikan Segar (bsn.go.id) atau panduan KKP/BPOM"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    b. Cara Memastikan Sumber Tersebut Asli &amp; Benar
                  </label>
                  <textarea
                    rows={2}
                    value={answers.verifikasiKredibilitas}
                    onChange={(e) =>
                      setAnswers({ ...answers, verifikasiKredibilitas: e.target.value })
                    }
                    placeholder="Contoh: Mengambil aturan dari situs resmi pemerintah (.go.id) atau buku modul praktik guru, bukan blog sembarangan..."
                    className="w-full p-3 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    c. Menjaga Kejujuran Data &amp; Menuliskan Sumber
                  </label>
                  <textarea
                    rows={2}
                    value={answers.keamananEtikaData}
                    onChange={(e) => setAnswers({ ...answers, keamananEtikaData: e.target.value })}
                    placeholder="Contoh: Mencatat suhu dan tanggal dengan jujur sesuai hasil cek, tidak mengubah angka seenaknya, dan menulis sumber SNI..."
                    className="w-full p-3 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onChangeTab("flowchart")}
                className="min-h-[46px] px-5 py-2.5 bg-[#0369A1] hover:bg-[#075985] text-white font-semibold text-sm rounded-xl inline-flex items-center gap-2 transition-colors"
              >
                <GitBranch className="w-4 h-4" />
                Lanjut Susun Flowchart Digital
              </button>
              <span className="text-xs text-slate-500">Langkah berikutnya: Kanvas Flowchart</span>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FLOWCHART */}
      {activeTab === "flowchart" && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Kanvas Flowchart Digital · {activeQuestion.kategori}</p>
              <h2 className="text-lg font-bold text-[#0F2337]">{activeQuestion.judulKasus}</h2>
            </div>
            <button
              type="button"
              disabled={submitting || isLockedByReview}
              onClick={handleSubmitAll}
              className="min-h-[46px] px-5 py-2.5 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white font-semibold text-sm rounded-xl inline-flex items-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              {isLockedByReview
                ? "Sudah Dinilai Guru"
                : submitting
                  ? "Menilai..."
                  : "Selesai & Kirim Ujian"}
            </button>
          </div>

          {isLockedByReview && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                Ujian untuk soal ini sudah ditinjau oleh{" "}
                <strong>{latestSubmission?.ditinjauOleh}</strong> (Nilai Akhir:{" "}
                <strong className="font-mono-num">{latestSubmission?.nilaiAkhir}</strong>). Pengiriman ulang dikunci.
              </span>
              <button
                type="button"
                onClick={() => onChangeTab("nilai")}
                className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white font-semibold"
              >
                Lihat Nilai &amp; PDF
              </button>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium"
            >
              {submitError}
            </div>
          )}

          <FlowchartAnswerGuide
            answers={answers}
            question={activeQuestion}
            nodes={nodes}
            edges={edges}
            onAddNodeFromGuide={(type: FlowNodeType, label: string, color: FlowNodeColor) => {
              const count = nodes.length;
              const x = Math.min(640, 120 + (count % 3) * 215);
              const y = Math.min(580, 36 + Math.floor(count / 3) * 112);
              const created: FlowNode = {
                id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                type,
                label,
                x,
                y,
                color,
              };
              setNodes((prev) => [...prev, created]);
            }}
            onApplyGeneratedFlowchart={(nextNodes, nextEdges) => {
              setNodes(nextNodes);
              setEdges(nextEdges);
            }}
            onBackToAnswers={() => onChangeTab("soal")}
          />

          <FlowchartCanvas
            nodes={nodes}
            edges={edges}
            onChange={(n, e) => {
              setNodes(n);
              setEdges(e);
            }}
            onLoadStarter={() => {
              const starter = getStarterFlowchart(activeQuestion);
              setNodes(starter.nodes);
              setEdges(starter.edges);
            }}
          />

          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Pastikan diagram memuat simbol <strong>Mulai</strong>, <strong>Proses</strong>,{" "}
              <strong>Keputusan (Diamond)</strong> dengan cabang <strong>Ya</strong> &{" "}
              <strong>Tidak</strong>, serta <strong>Selesai</strong>.
            </div>
            <button
              type="button"
              onClick={() => onChangeTab("soal")}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F4F8FB] hover:bg-sky-50 text-[#0F2337] border border-[#DCE7F0] text-xs font-semibold"
            >
              Kembali ke Isian BK/LD
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: NILAI & INTERPRETASI */}
      {activeTab === "nilai" && (
        <div className="space-y-6 print-container">
          {submitNotice && (
            <div className="no-print p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{submitNotice}</span>
            </div>
          )}

          {!latestSubmission ? (
            <div className="bg-white border border-[#DCE7F0] rounded-2xl p-8 text-center">
              <ClipboardCheck className="w-10 h-10 text-sky-600 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-[#0F2337] mb-1">
                Belum Ada Hasil Ujian Terkirim
              </h2>
              <p className="text-sm text-slate-600 mb-5">
                Selesaikan isian analisis BK & Literasi Digital serta susun Flowchart, lalu tekan tombol{" "}
                <strong>Selesai & Kirim Ujian</strong>.
              </p>
              <button
                type="button"
                onClick={() => onChangeTab("flowchart")}
                className="min-h-[44px] px-5 py-2.5 bg-[#0369A1] text-white font-semibold text-sm rounded-xl"
              >
                Buka Kanvas Flowchart
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Official Print Header (Visible on Print and Screen) */}
              <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-5 print-break-inside-avoid">
                <SchoolLetterhead
                  reportTitle="LAPORAN HASIL & LAMPIRAN UJIAN PRAKTIK KKA"
                  subtitle={`Mata Pelajaran Berpikir Komputasional & Literasi Digital · ${latestSubmission.judulKasus}`}
                />

                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="space-y-1 text-xs sm:text-sm text-slate-700">
                    <p>
                      <span className="text-slate-500">Nama Siswa:</span>{" "}
                      <strong className="text-[#0F2337]">{latestSubmission.siswaNama}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Kelas / ID:</span>{" "}
                      <strong>{latestSubmission.siswaKelas}</strong> · {latestSubmission.siswaNis}
                    </p>
                    <p>
                      <span className="text-slate-500">Waktu Kirim:</span>{" "}
                      {new Date(latestSubmission.waktuKirim).toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-slate-500">Nilai Akhir Praktik</p>
                    <p className="text-4xl font-bold font-mono-num text-[#0369A1]">
                      {latestSubmission.nilaiAkhir}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700">
                      {latestSubmission.interpretasi.level}
                    </p>
                  </div>
                </div>

                {/* Action buttons (hidden when printing) */}
                <div className="no-print flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Skor Otomatis Sistem:{" "}
                    <strong className="font-mono-num text-[#0F2337]">
                      {latestSubmission.nilaiOtomatis}/100
                    </strong>
                    {latestSubmission.ditinjauOleh &&
                      ` · Disesuaikan oleh ${latestSubmission.ditinjauOleh}`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {onRefreshNilai && (
                      <button
                        type="button"
                        onClick={onRefreshNilai}
                        className="min-h-[42px] px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Segarkan Nilai
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[42px] px-4 py-2 bg-[#0F2337] hover:bg-slate-800 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
                    >
                      <Printer className="w-4 h-4" />
                      Cetak / Simpan PDF (A4)
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 Component Score Breakdown */}
              <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 print-break-inside-avoid">
                <h3 className="text-base font-bold text-[#0F2337] mb-4">
                  Rincian Komponen Penilaian Otomatis
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {latestSubmission.komponenNilai.map((comp, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#0F2337]">{comp.nama}</p>
                        <span className="font-mono-num text-sm font-bold text-[#0369A1] whitespace-nowrap">
                          {comp.skorMentah}/100
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0284C7] rounded-full"
                          style={{ width: `${comp.skorMentah}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-600">
                        Bobot {comp.bobot}% · Kontribusi{" "}
                        <span className="font-mono-num font-semibold">{comp.skorTerbobot}</span>{" "}
                        poin — {comp.catatan}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interpretasi Hasil */}
              <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-5 print-break-inside-avoid">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-[#0369A1]" />
                  <h3 className="text-base font-bold text-[#0F2337]">
                    Interpretasi Hasil & Rekomendasi Belajar
                  </h3>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">
                  {latestSubmission.interpretasi.ringkasan}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div>
                    <h4 className="text-sm font-bold text-emerald-800 mb-2">
                      Kekuatan Utama yang Dikuasai
                    </h4>
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {latestSubmission.interpretasi.kekuatanUtama.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-amber-800 mb-2">
                      Area Perbaikan Spesifik
                    </h4>
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {latestSubmission.interpretasi.areaPerbaikan.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200">
                    <p className="text-xs font-bold text-sky-900 mb-1">Tindak Lanjut Siswa</p>
                    <p className="text-sky-900 text-xs leading-relaxed">
                      {latestSubmission.interpretasi.rekomendasiSiswa}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs font-bold text-slate-800 mb-1">
                      Catatan Pembinaan Guru
                    </p>
                    <p className="text-slate-700 text-xs leading-relaxed">
                      {latestSubmission.catatanGuru ||
                        latestSubmission.interpretasi.saranPembinaanGuru}
                    </p>
                  </div>
                </div>
              </div>

              {/* Lampiran Jawaban Analisis BK & Literasi Digital */}
              <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-4 print-break-inside-avoid">
                <h3 className="text-base font-bold text-[#0F2337]">
                  Lampiran Jawaban Analisis Berpikir Komputasional &amp; Literasi Digital
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2.5">
                    <p className="font-bold text-sm text-[#0F2337]">A. Berpikir Komputasional</p>
                    <div>
                      <p className="font-semibold text-slate-700">1. Dekomposisi Tahapan Proses:</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.dekomposisi || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">2. Abstraksi &amp; Parameter Mutu:</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.abstraksiParameter || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">3. Logika Percabangan (Ya/Tidak):</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.logikaPercabangan || "-"}
                      </p>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] space-y-2.5">
                    <p className="font-bold text-sm text-[#0F2337]">B. Literasi Digital</p>
                    <div>
                      <p className="font-semibold text-slate-700">1. Sumber Rujukan Resmi:</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.sumberRujukan || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">2. Verifikasi Kredibilitas Sumber:</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.verifikasiKredibilitas || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">3. Keamanan, Integritas Data &amp; Sitasi:</p>
                      <p className="text-slate-700 whitespace-pre-line">
                        {latestSubmission.jawaban.keamananEtikaData || "-"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Flowchart Snapshot for Print & Review */}
              <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 print-break-inside-avoid">
                <h3 className="text-base font-bold text-[#0F2337] mb-3">
                  Lampiran Diagram Flowchart Digital Siswa
                </h3>
                <FlowchartCanvas
                  nodes={latestSubmission.flowchart.nodes}
                  edges={latestSubmission.flowchart.edges}
                  readOnly
                  compactHeight
                />

                {/* Official Signature Row for Print */}
                <div className="mt-6 pt-4 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-700">
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Guru Pengampu KKA APHPI</p>
                    <div className="h-14" />
                    <p className="font-semibold underline">
                      {latestSubmission.ditinjauOleh || "............................................"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p>Gresik, {new Date(latestSubmission.waktuKirim).toLocaleDateString("id-ID")}</p>
                    <p className="font-semibold">Peserta Ujian Praktik</p>
                    <div className="h-14" />
                    <p className="font-semibold underline">{latestSubmission.siswaNama}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PROFIL */}
      {activeTab === "profil" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-[#0369A1] flex items-center justify-center">
                <UserIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F2337]">{user.nama}</h2>
                <p className="text-xs text-slate-500">
                  Siswa APHPI · {user.kelas || "X APHPi 1"} · {user.nisNip || "-"}
                </p>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2 text-sm text-slate-700">
              <p>
                <span className="text-slate-500">User Login (NIS):</span>{" "}
                <strong className="font-mono-num">{user.nisNip || "-"}</strong>
              </p>
              <p>
                <span className="text-slate-500">Username:</span>{" "}
                <span className="font-mono-num">{user.email.split("@")[0]}</span>
              </p>
              <p>
                <span className="text-slate-500">Email:</span> {user.email}
              </p>
              <p>
                <span className="text-slate-500">Total Ujian Dikirim:</span>{" "}
                <strong className="font-mono-num">{mySubmissions.length}</strong>
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onDownloadSingleFile}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#F4F8FB] hover:bg-sky-50 text-[#0F2337] border border-[#DCE7F0] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#0369A1]" />
                Unduh Aplikasi Versi Satu File (.html)
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0369A1]" />
              <h3 className="text-base font-bold text-[#0F2337]">Riwayat Hasil Ujian Saya</h3>
            </div>
            {mySubmissions.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Belum ada ujian yang dikumpulkan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {mySubmissions.map((sub) => (
                  <div key={sub.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F2337]">{sub.judulKasus}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(sub.waktuKirim).toLocaleString("id-ID")} · {sub.interpretasi.level}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono-num text-lg font-bold text-[#0369A1]">
                        {sub.nilaiAkhir}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeTab("nilai")}
                        className="block text-xs text-[#0369A1] hover:underline font-semibold"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
