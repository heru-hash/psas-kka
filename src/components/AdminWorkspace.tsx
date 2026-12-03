import React, { useMemo, useState } from "react";
import { CheckCircle2, Download, KeyRound, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { ExamQuestion, StudentSubmission, UserAccount, UserRole } from "../types";
import { FirebaseConfigPanel } from "./FirebaseConfigPanel";
import { QuestionGeneratorPanel } from "./QuestionGeneratorPanel";
import { SubmissionsReviewPanel } from "./SubmissionsReviewPanel";

export type AdminTab = "dashboard" | "pengguna" | "firebase_soal" | "rekap";

interface AdminWorkspaceProps {
  user: UserAccount;
  activeTab: AdminTab;
  users: UserAccount[];
  questions: ExamQuestion[];
  submissions: StudentSubmission[];
  storageMode: "firebase" | "local";
  projectId?: string;
  googleSignedIn?: boolean;
  googleEmail?: string | null;
  onUpsertUser: (u: UserAccount) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onSaveQuestion: (q: ExamQuestion) => Promise<void>;
  onActivateQuestion: (id: string) => Promise<void>;
  onDeleteQuestion: (id: string) => Promise<void>;
  onUpdateSubmission: (s: StudentSubmission) => Promise<void>;
  onRefreshSubmissions?: () => Promise<void>;
  lastSyncTime?: string | null;
  onFirebaseChanged: () => Promise<void>;
  onDownloadSingleFile: () => void;
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  user,
  activeTab,
  users,
  questions,
  submissions,
  storageMode,
  projectId,
  googleSignedIn,
  googleEmail,
  onUpsertUser,
  onDeleteUser,
  onSaveQuestion,
  onActivateQuestion,
  onDeleteQuestion,
  onUpdateSubmission,
  onRefreshSubmissions,
  lastSyncTime,
  onFirebaseChanged,
  onDownloadSingleFile,
}) => {
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("123");
  const [newRole, setNewRole] = useState<UserRole>("siswa");
  const [newKelas, setNewKelas] = useState("X APHPi 1");
  const [newNis, setNewNis] = useState("");
  const [userMsg, setUserMsg] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState<"ALL" | "X APHPi 1" | "X APHPi 2" | "STAFF">("ALL");
  const [userSearch, setUserSearch] = useState("");
  const [editingPwId, setEditingPwId] = useState<string | null>(null);
  const [pwDraft, setPwDraft] = useState("");

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === "STAFF" && u.role === "siswa") return false;
      if ((userFilter === "X APHPi 1" || userFilter === "X APHPi 2") && u.kelas !== userFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.nisNip || "").toLowerCase().includes(q)
      );
    });
  }, [users, userFilter, userSearch]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserMsg(null);
    setUserError(null);
    if (!newName.trim() || !newEmail.trim()) {
      setUserError("Nama lengkap dan email wajib diisi.");
      return;
    }
    try {
      const created: UserAccount = {
        id: `usr-${Date.now()}`,
        nama: newName.trim(),
        email: newEmail.trim().toLowerCase(),
        password: newPassword || "123",
        role: newRole,
        kelas: newRole === "siswa" ? newKelas : undefined,
        nisNip: newNis.trim() || "-",
        aktif: true,
        dibuatPada: new Date().toISOString(),
      };
      await onUpsertUser(created);
      setNewName("");
      setNewEmail("");
      setNewNis("");
      setUserMsg(`Akun "${created.nama}" (${created.role}) berhasil ditambahkan.`);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : "Gagal menambahkan pengguna baru.");
    }
  };

  const activeQuestion = questions.find((q) => q.aktif) || questions[0];

  return (
    <div className="space-y-6">
      {/* TAB 1: DASHBOARD */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4">
              <p className="text-xs text-slate-500">Total Akun Terdaftar</p>
              <p className="text-2xl font-bold font-mono-num text-[#0F2337] mt-1">
                {users.length}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4">
              <p className="text-xs text-slate-500">Bank Soal APHPI</p>
              <p className="text-2xl font-bold font-mono-num text-[#0369A1] mt-1">
                {questions.length}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4">
              <p className="text-xs text-slate-500">Ujian Terkumpul</p>
              <p className="text-2xl font-bold font-mono-num text-emerald-700 mt-1">
                {submissions.length}
              </p>
            </div>
            <div className="bg-white border border-[#DCE7F0] rounded-2xl p-4">
              <p className="text-xs text-slate-500">Mode Penyimpanan</p>
              <p className="text-sm font-bold text-[#0F2337] mt-2">
                {storageMode === "firebase" ? `Firebase (${projectId})` : "Simulasi Lokal"}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F2337]">
                  Ringkasan Sistem Ujian Praktik KKA APHPI
                </h2>
                <p className="text-xs text-slate-600">
                  Masuk sebagai Admin: {user.nama} ({user.email})
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadSingleFile}
                className="min-h-[44px] px-4 py-2 bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Unduh Aplikasi Satu File (.html)
              </button>
            </div>

            {activeQuestion && (
              <div className="p-4 rounded-xl bg-[#F8FBFD] border border-[#DCE7F0]">
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Soal Ujian Sedang Aktif untuk Siswa
                </p>
                <p className="text-sm font-bold text-[#0F2337]">{activeQuestion.judulKasus}</p>
                <p className="text-xs text-slate-600 mt-1">{activeQuestion.kategori}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PENGGUNA & ROLE */}
      {activeTab === "pengguna" && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#0369A1]" />
              <h2 className="text-lg font-bold text-[#0F2337]">Tambah Akun & Atur Peran</h2>
            </div>

            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama lengkap"
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email (misal budi@aphpi.sch.id)"
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm"
              />
              <input
                type="text"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kata sandi"
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm"
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="admin">Admin</option>
              </select>
              <input
                type="text"
                value={newKelas}
                onChange={(e) => setNewKelas(e.target.value)}
                placeholder="Kelas (khusus siswa)"
                disabled={newRole !== "siswa"}
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm disabled:opacity-50"
              />
              <input
                type="text"
                value={newNis}
                onChange={(e) => setNewNis(e.target.value)}
                placeholder="NIS / NIP"
                className="min-h-[44px] px-3.5 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm"
              />
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Simpan Pengguna Baru
                </button>
              </div>
            </form>

            {userMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
                {userMsg}
              </div>
            )}

            {userError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs"
              >
                {userError}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F2337]">
                  Daftar User, Sandi &amp; Hak Akses ({filteredUsers.length} / {users.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Siswa dapat masuk menggunakan NIS (misal X1-01), username, atau nama lengkap beserta kata sandi.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama, NIS, atau email..."
                  className="w-full min-h-[38px] pl-9 pr-3 py-1.5 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "ALL", label: "Semua Akun" },
                  { id: "X APHPi 1", label: "X APHPi 1" },
                  { id: "X APHPi 2", label: "X APHPi 2" },
                  { id: "STAFF", label: "Guru & Admin" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setUserFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    userFilter === tab.id
                      ? "bg-[#0369A1] text-white border-[#0369A1]"
                      : "bg-[#F8FBFD] text-slate-700 border-[#DCE7F0] hover:bg-sky-50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-3">Nama &amp; Kelas</th>
                    <th className="py-2.5 px-3">User Login (NIS / Username)</th>
                    <th className="py-2.5 px-3">Kata Sandi</th>
                    <th className="py-2.5 px-3">Peran</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#0F2337]">{u.nama}</p>
                        <p className="text-xs text-slate-500">
                          {u.kelas || (u.role === "guru" ? "Guru" : "Admin")}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700">
                        <p className="font-mono-num font-semibold text-[#0F2337]">
                          {u.nisNip && u.nisNip !== "-" ? u.nisNip : u.email.split("@")[0]}
                        </p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {editingPwId === u.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={pwDraft}
                              onChange={(e) => setPwDraft(e.target.value)}
                              className="w-24 min-h-[32px] px-2 py-1 bg-[#F8FBFD] border border-[#0284C7] rounded-lg text-xs font-mono-num"
                              placeholder="Sandi baru"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (!pwDraft.trim()) {
                                  setUserError("Kata sandi baru tidak boleh kosong.");
                                  return;
                                }
                                setUserError(null);
                                try {
                                  await onUpsertUser({ ...u, password: pwDraft.trim() });
                                  setEditingPwId(null);
                                  setUserMsg(`Kata sandi "${u.nama}" berhasil diperbarui.`);
                                } catch (err) {
                                  setUserError(
                                    err instanceof Error ? err.message : "Gagal memperbarui kata sandi."
                                  );
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#059669] text-white font-semibold"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPwId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600">
                              {u.hasCustomPassword ? "Kustom (Terenkripsi)" : "Bawaan (123)"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPwId(u.id);
                                setPwDraft("");
                              }}
                              className="px-2 py-1 rounded-lg bg-[#F4F8FB] hover:bg-sky-50 text-[#0369A1] border border-[#DCE7F0] inline-flex items-center gap-1"
                              title="Ubah kata sandi"
                            >
                              <KeyRound className="w-3 h-3" />
                              Ubah
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={u.role}
                          onChange={async (e) => {
                            setUserError(null);
                            try {
                              await onUpsertUser({ ...u, role: e.target.value as UserRole });
                              setUserMsg(`Peran "${u.nama}" diubah menjadi ${e.target.value}.`);
                            } catch (err) {
                              setUserError(
                                err instanceof Error ? err.message : "Gagal mengubah peran pengguna."
                              );
                            }
                          }}
                          disabled={u.id === user.id}
                          className="min-h-[36px] px-2.5 py-1 bg-[#F8FBFD] border border-[#DCE7F0] rounded-lg text-xs font-semibold"
                        >
                          <option value="siswa">Siswa</option>
                          <option value="guru">Guru</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          disabled={u.id === user.id}
                          onClick={async () => {
                            setUserError(null);
                            try {
                              await onUpsertUser({ ...u, aktif: !u.aktif });
                            } catch (err) {
                              setUserError(
                                err instanceof Error ? err.message : "Gagal mengubah status akun."
                              );
                            }
                          }}
                          className={`text-xs font-semibold ${
                            u.aktif ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {u.aktif ? "Aktif" : "Nonaktif"}
                        </button>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={async () => {
                              setUserError(null);
                              try {
                                await onDeleteUser(u.id);
                                setUserMsg(`Akun "${u.nama}" telah dihapus.`);
                              } catch (err) {
                                setUserError(
                                  err instanceof Error ? err.message : "Gagal menghapus akun."
                                );
                              }
                            }}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                            title="Hapus akun"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FIREBASE & SOAL */}
      {activeTab === "firebase_soal" && (
        <div className="space-y-6">
          <FirebaseConfigPanel
            mode={storageMode}
            googleSignedIn={googleSignedIn}
            googleEmail={googleEmail}
            onStatusChanged={onFirebaseChanged}
          />
          <QuestionGeneratorPanel authorName={user.nama} onSaveQuestion={onSaveQuestion} />

          <div className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-3">
            <h3 className="text-base font-bold text-[#0F2337]">
              Kelola Bank Soal ({questions.length})
            </h3>
            {questionError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs"
              >
                {questionError}
              </div>
            )}
            <div className="divide-y divide-slate-100">
              {questions.map((q) => (
                <div key={q.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F2337]">{q.judulKasus}</p>
                    <p className="text-xs text-slate-500">
                      {q.kategori} · {q.aktif ? "Aktif untuk Siswa" : "Arsip"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!q.aktif ? (
                      <button
                        type="button"
                        onClick={async () => {
                          setQuestionError(null);
                          try {
                            await onActivateQuestion(q.id);
                          } catch (err) {
                            setQuestionError(
                              err instanceof Error ? err.message : "Gagal mengaktifkan soal."
                            );
                          }
                        }}
                        className="min-h-[38px] px-3 py-1.5 bg-[#0369A1] text-white text-xs font-semibold rounded-xl"
                      >
                        Aktifkan
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Aktif
                      </span>
                    )}
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          setQuestionError(null);
                          try {
                            await onDeleteQuestion(q.id);
                          } catch (err) {
                            setQuestionError(
                              err instanceof Error ? err.message : "Gagal menghapus soal."
                            );
                          }
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 bg-rose-50 text-rose-700 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REKAP */}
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
    </div>
  );
};
