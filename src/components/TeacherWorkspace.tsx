import React, { useState } from "react";
import { CheckCircle2, Download, Trash2, User as UserIcon } from "lucide-react";
import { ExamQuestion, StudentSubmission, UserAccount } from "../types";
import { FirebaseConfigPanel } from "./FirebaseConfigPanel";
import { QuestionGeneratorPanel } from "./QuestionGeneratorPanel";
import { SubmissionsReviewPanel } from "./SubmissionsReviewPanel";

export type TeacherTab = "ai_soal" | "bank_soal" | "rekap" | "profil";

interface TeacherWorkspaceProps {
  user: UserAccount;
  activeTab: TeacherTab;
  users: UserAccount[];
  questions: ExamQuestion[];
  submissions: StudentSubmission[];
  storageMode: "firebase" | "local";
  googleSignedIn?: boolean;
  googleEmail?: string | null;
  onSaveQuestion: (q: ExamQuestion) => Promise<void>;
  onActivateQuestion: (id: string) => Promise<void>;
  onDeleteQuestion: (id: string) => Promise<void>;
  onUpdateSubmission: (s: StudentSubmission) => Promise<void>;
  onRefreshSubmissions?: () => Promise<void>;
  lastSyncTime?: string | null;
  onFirebaseChanged: () => Promise<void>;
  onDownloadSingleFile: () => void;
}

export const TeacherWorkspace: React.FC<TeacherWorkspaceProps> = ({
  user,
  activeTab,
  users,
  questions,
  submissions,
  storageMode,
  googleSignedIn,
  googleEmail,
  onSaveQuestion,
  onActivateQuestion,
  onDeleteQuestion,
  onUpdateSubmission,
  onRefreshSubmissions,
  lastSyncTime,
  onFirebaseChanged,
  onDownloadSingleFile,
}) => {
  const [bankError, setBankError] = useState<string | null>(null);
  const [bankNotice, setBankNotice] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {activeTab === "ai_soal" && (
        <QuestionGeneratorPanel authorName={user.nama} onSaveQuestion={onSaveQuestion} />
      )}

      {activeTab === "bank_soal" && (
        <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-[#0F2337]">Bank Soal Ujian Praktik APHPI</h2>
              <p className="text-xs text-slate-600">
                Pilih satu soal untuk diaktifkan agar langsung tampil pada ruang ujian siswa.
              </p>
            </div>
            <span className="text-xs font-mono-num text-slate-600">
              Total {questions.length} paket soal
            </span>
          </div>

          {bankNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
              {bankNotice}
            </div>
          )}

          {bankError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium"
            >
              {bankError}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {questions.map((q) => (
              <div key={q.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{q.kategori}</span>
                    <span aria-hidden="true">·</span>
                    <span>Mode: {q.generatorMode === "gemini" ? "Gemini AI" : q.generatorMode === "bawaan" ? "Generator Bawaan" : "Standar"}</span>
                    <span aria-hidden="true">·</span>
                    <span className={q.aktif ? "font-bold text-emerald-700" : "text-slate-500"}>
                      {q.aktif ? "Aktif untuk Siswa" : "Arsip Bank Soal"}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0F2337]">{q.judulKasus}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{q.deskripsiMasalah}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!q.aktif ? (
                    <button
                      type="button"
                      onClick={async () => {
                        setBankError(null);
                        setBankNotice(null);
                        try {
                          await onActivateQuestion(q.id);
                          setBankNotice(`Soal "${q.judulKasus}" kini aktif untuk ujian siswa.`);
                        } catch (err) {
                          setBankError(
                            err instanceof Error ? err.message : "Gagal mengaktifkan soal."
                          );
                        }
                      }}
                      className="min-h-[40px] px-3.5 py-2 bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-semibold rounded-xl whitespace-nowrap"
                    >
                      Aktifkan Soal
                    </button>
                  ) : (
                    <span className="min-h-[40px] px-3.5 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap">
                      <CheckCircle2 className="w-4 h-4" />
                      Sedang Aktif
                    </span>
                  )}
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        setBankError(null);
                        setBankNotice(null);
                        try {
                          await onDeleteQuestion(q.id);
                          setBankNotice(`Soal "${q.judulKasus}" dihapus dari Bank Soal.`);
                        } catch (err) {
                          setBankError(
                            err instanceof Error ? err.message : "Gagal menghapus soal."
                          );
                        }
                      }}
                      className="min-h-[40px] px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl"
                      title="Hapus soal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "rekap" && (
        <SubmissionsReviewPanel
          reviewer={user}
          users={users}
          submissions={submissions}
          onUpdateSubmission={onUpdateSubmission}
          onRefreshSubmissions={onRefreshSubmissions}
          lastSyncTime={lastSyncTime}
        />
      )}

      {activeTab === "profil" && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-[#0369A1] flex items-center justify-center">
                <UserIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F2337]">{user.nama}</h2>
                <p className="text-xs text-slate-500">
                  Guru Penguji KKA APHPI · {user.email} · {user.nisNip || "-"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDownloadSingleFile}
              className="min-h-[44px] px-4 py-2 bg-[#F4F8FB] hover:bg-sky-50 text-[#0F2337] border border-[#DCE7F0] rounded-xl text-xs font-semibold inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-[#0369A1]" />
              Unduh Aplikasi Versi Satu File (.html)
            </button>
          </div>

          <FirebaseConfigPanel
            mode={storageMode}
            googleSignedIn={googleSignedIn}
            googleEmail={googleEmail}
            onStatusChanged={onFirebaseChanged}
          />
        </div>
      )}
    </div>
  );
};
