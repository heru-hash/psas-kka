import React, { useState } from "react";
import { CheckCircle2, Database, RefreshCw, RotateCcw } from "lucide-react";
import {
  clearFirebaseConfig,
  getStoredFirebaseConfig,
  saveFirebaseConfig,
} from "../services/firebaseService";
import { FirebaseConfig } from "../types";

interface FirebaseConfigPanelProps {
  mode: "firebase" | "local";
  googleSignedIn?: boolean;
  googleEmail?: string | null;
  onStatusChanged: () => Promise<void>;
}

export const FirebaseConfigPanel: React.FC<FirebaseConfigPanelProps> = ({
  mode,
  googleSignedIn,
  googleEmail,
  onStatusChanged,
}) => {
  const [cfg, setCfg] = useState<FirebaseConfig>(() => getStoredFirebaseConfig());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveFirebaseConfig(cfg);
      await onStatusChanged();
      if (result.connected) {
        setMessage({
          type: "ok",
          text: `Berhasil terhubung ke proyek Firebase "${cfg.projectId}". Koleksi Firestore: users, soal_ujian, hasil_ujian.`,
        });
      } else {
        setMessage({
          type: "err",
          text: result.error || "Konfigurasi belum lengkap atau tidak terjangkau.",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    try {
      await clearFirebaseConfig();
      const restored = getStoredFirebaseConfig();
      setCfg(restored);
      await onStatusChanged();
      setMessage({
        type: "ok",
        text: `Konfigurasi dikembalikan ke proyek Firebase bawaan (${restored.projectId}).`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0369A1] flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0F2337]">
              Pengaturan Firebase Auth & Cloud Firestore
            </h3>
            <p className="text-xs text-slate-600">
              Proyek Firebase bawaan telah aktif otomatis. Anda juga dapat menyesuaikan konfigurasi bila diperlukan.
            </p>
          </div>
        </div>
        <div className="text-right text-xs">
          <p className="font-semibold text-[#0F2337]">
            {mode === "firebase" ? "Firebase Aktif" : "Mode Lokal"}
          </p>
          <p className="text-slate-500">
            {googleSignedIn ? `Google Auth: ${googleEmail}` : "Masuk Google untuk sinkron cloud"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { key: "apiKey", label: "apiKey", placeholder: "AIzaSy..." },
          { key: "authDomain", label: "authDomain", placeholder: "proyek-anda.firebaseapp.com" },
          { key: "projectId", label: "projectId", placeholder: "proyek-anda" },
          { key: "storageBucket", label: "storageBucket", placeholder: "proyek-anda.firebasestorage.app" },
          { key: "messagingSenderId", label: "messagingSenderId", placeholder: "1234567890" },
          { key: "appId", label: "appId", placeholder: "1:123456:web:abcdef" },
        ].map((field) => (
          <div key={field.key}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {field.label}
            </label>
            <input
              type="text"
              value={cfg[field.key as keyof FirebaseConfig] || ""}
              onChange={(e) => setCfg({ ...cfg, [field.key]: e.target.value })}
              placeholder={field.placeholder}
              className="w-full min-h-[42px] px-3 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-xs font-mono-num text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />
          </div>
        ))}

        <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 bg-[#0369A1] hover:bg-[#075985] disabled:opacity-60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            Simpan & Hubungkan Firebase
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefault}
            className="min-h-[44px] px-4 py-2 bg-[#F4F8FB] hover:bg-slate-100 text-slate-700 border border-[#DCE7F0] text-xs font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Gunakan Firebase Bawaan Proyek
          </button>
        </div>
      </form>

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs border flex items-start gap-2 ${
            message.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{message.text}</span>
        </div>
      )}

      <div className="text-xs text-slate-500 border-t border-slate-100 pt-3">
        Database ID:{" "}
        <span className="font-mono-num text-slate-700">{cfg.firestoreDatabaseId || "(default)"}</span>{" "}
        · Koleksi:{" "}
        <span className="font-mono-num text-slate-700">users</span>,{" "}
        <span className="font-mono-num text-slate-700">soal_ujian</span>,{" "}
        <span className="font-mono-num text-slate-700">hasil_ujian</span>.
      </div>
    </div>
  );
};
