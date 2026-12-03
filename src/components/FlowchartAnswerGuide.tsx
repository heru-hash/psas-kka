import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  ExamQuestion,
  FlowEdge,
  FlowNode,
  FlowNodeColor,
  FlowNodeType,
  StudentAnswers,
} from "../types";
import {
  buildFlowchartFromAnswers,
  parseAnswersForFlowchart,
} from "../utils/flowchartGuideParser";

interface FlowchartAnswerGuideProps {
  answers: StudentAnswers;
  question: ExamQuestion;
  nodes: FlowNode[];
  edges: FlowEdge[];
  onAddNodeFromGuide: (type: FlowNodeType, label: string, color: FlowNodeColor) => void;
  onApplyGeneratedFlowchart: (nodes: FlowNode[], edges: FlowEdge[]) => void;
  onBackToAnswers: () => void;
}

export const FlowchartAnswerGuide: React.FC<FlowchartAnswerGuideProps> = ({
  answers,
  question,
  nodes,
  edges,
  onAddNodeFromGuide,
  onApplyGeneratedFlowchart,
  onBackToAnswers,
}) => {
  const [expanded, setExpanded] = useState(true);

  const parsed = useMemo(
    () => parseAnswersForFlowchart(answers, question),
    [answers, question]
  );

  const hasStart = nodes.some((n) => n.type === "start");
  const hasEnd = nodes.some((n) => n.type === "end");
  const hasProcess = nodes.some((n) => n.type === "process");
  const decisionNodes = nodes.filter((n) => n.type === "decision");
  const hasDecision = decisionNodes.length > 0;
  const hasYaTidak = decisionNodes.some((d) => {
    const out = edges.filter((e) => e.from === d.id);
    const labels = out.map((e) => e.label.toLowerCase());
    return (
      out.length >= 2 &&
      labels.some((l) => l.includes("ya") || l.includes("sesuai") || l.includes("segar")) &&
      labels.some((l) => l.includes("tidak") || l.includes("tolak") || l.includes("busuk"))
    );
  });

  const handleBuildFromAnswers = () => {
    const generated = buildFlowchartFromAnswers(answers, question);
    onApplyGeneratedFlowchart(generated.nodes, generated.edges);
  };

  return (
    <div className="bg-white border border-[#DCE7F0] rounded-2xl overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-3.5 sm:px-5 bg-[#F4F8FB] border-b border-[#DCE7F0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-[#0369A1] flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F2337]">
              Pemandu Flowchart dari Jawaban Anda
            </h3>
            <p className="text-xs text-slate-600">
              {parsed.hasAnyAnswer
                ? "Langkah & aturan dari Tab 1 otomatis diterjemahkan menjadi panduan simbol di bawah."
                : "Isi Tab 1 terlebih dahulu agar langkah Anda muncul di pemandu ini."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBuildFromAnswers}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            title="Buat susunan awal flowchart langsung dari teks jawaban Anda di Tab 1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Susun Flowchart dari Jawaban Saya
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-[#0F2337] border border-[#DCE7F0] text-xs font-semibold inline-flex items-center gap-1"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-4 h-4" />
                Tutup Pemandu
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                Buka Pemandu
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {!parsed.hasAnyAnswer && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                Anda belum mengisi jawaban di Tab 1 (Urutan Langkah, Angka Penting, &amp; Aturan Ya/Tidak). Isi Tab 1 dulu agar pemandu membaca langkah Anda secara otomatis.
              </span>
              <button
                type="button"
                onClick={onBackToAnswers}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 shrink-0"
              >
                Isi Jawaban di Tab 1
              </button>
            </div>
          )}

          {/* Live Checklist */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            {[
              { label: "Simbol Mulai", ok: hasStart },
              { label: "Simbol Proses", ok: hasProcess },
              { label: "Simbol Keputusan", ok: hasDecision },
              { label: "Panah Ya & Tidak", ok: hasYaTidak },
              { label: "Simbol Selesai", ok: hasEnd },
            ].map((item) => (
              <div
                key={item.label}
                className={`px-3 py-2 rounded-xl border flex items-center gap-2 ${
                  item.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold"
                    : "bg-[#F8FBFD] border-[#DCE7F0] text-slate-600"
                }`}
              >
                {item.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </div>
            ))}
          </div>

          {/* Step-by-step Mapping from Student Answers */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {/* Step 1: Mulai & Input */}
            <div className="p-3.5 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <p className="font-bold text-[#0F2337]">1. Awal &amp; Input Data</p>
                <p className="text-slate-600">
                  Mulai diagram dengan kapsul <strong>Mulai</strong>, lalu simbol <strong>Input</strong> dari poin Angka/Ciri Penting Anda:
                </p>
                <p className="p-2 rounded-lg bg-white border border-slate-200 text-[#0F2337] font-medium">
                  “{parsed.inputLabel}”
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddNodeFromGuide("start", "Mulai", "emerald")}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Mulai
                </button>
                <button
                  type="button"
                  onClick={() => onAddNodeFromGuide("io", parsed.inputLabel, "sky")}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Input Jawaban
                </button>
              </div>
            </div>

            {/* Step 2: Langkah Proses dari Dekomposisi */}
            <div className="p-3.5 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <p className="font-bold text-[#0F2337]">
                  2. Kotak Proses (dari Urutan Langkah Anda)
                </p>
                <p className="text-slate-600">
                  Klik tombol di bawah untuk memindahkan langkah Anda ke kanvas sebagai simbol <strong>Proses</strong>:
                </p>
                <div className="space-y-1.5">
                  {parsed.processSteps.map((step, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200"
                    >
                      <span className="text-[#0F2337] font-medium truncate">
                        {i + 1}. {step}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddNodeFromGuide("process", step, "sky")}
                        className="shrink-0 px-2 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        Tambah
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 3: Keputusan Ya/Tidak & Selesai */}
            <div className="p-3.5 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0] flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <p className="font-bold text-[#0F2337]">
                  3. Keputusan Ya/Tidak &amp; Selesai
                </p>
                <div className="space-y-1 text-slate-700">
                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
                    <strong>Keputusan:</strong> “{parsed.decisionQuestion}”
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <strong>Ya:</strong> {parsed.yesAction}
                    </div>
                    <div className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900">
                      <strong>Tidak:</strong> {parsed.noAction}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddNodeFromGuide("decision", parsed.decisionQuestion, "amber")
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Keputusan
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAddNodeFromGuide("process", parsed.yesAction, "emerald")
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Aksi Ya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAddNodeFromGuide("process", parsed.noAction, "rose")
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Aksi Tidak
                </button>
                <button
                  type="button"
                  onClick={() => onAddNodeFromGuide("end", "Selesai", "slate")}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Selesai
                </button>
              </div>
            </div>
          </div>

          {/* Arrow Connection Tip */}
          <div className="px-3.5 py-2.5 rounded-xl bg-sky-50/70 border border-sky-200/80 text-xs text-[#0F2337] flex flex-wrap items-center gap-2">
            <ArrowRight className="w-4 h-4 text-[#0369A1] shrink-0" />
            <span>
              <strong>Cara menghubungkan panah:</strong> Klik tombol <strong>+ Tambah Panah</strong> di toolbar kanvas → pilih label <strong>Ya</strong> atau <strong>Tidak</strong> (bila keluar dari simbol Keputusan) → klik simbol asal lalu klik simbol tujuan. Atau klik <strong>Susun Flowchart dari Jawaban Saya</strong> di kanan atas untuk membuat susunan awal otomatis.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
