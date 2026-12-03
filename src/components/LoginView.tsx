import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  EyeOff,
  Lock,
  Search,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  Users,
} from "lucide-react";
import { SCHOOL_INFO } from "../data/defaultData";
import { UserAccount, UserRole } from "../types";

interface LoginViewProps {
  users: UserAccount[];
  onLoginCredentials: (identifier: string, password: string) => Promise<void>;
  onLoginGoogle: (roleHint: UserRole, rosterStudent?: UserAccount | null) => Promise<void>;
  storageMode: "firebase" | "local";
  projectId?: string;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onOpenQuickFirebaseModal: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  onLoginCredentials,
  onLoginGoogle,
  storageMode,
  projectId,
  externalError,
  onClearExternalError,
  onOpenQuickFirebaseModal,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>("siswa");
  const [selectedClass, setSelectedClass] = useState<"X APHPi 1" | "X APHPi 2">("X APHPi 1");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [showStudentFinder, setShowStudentFinder] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const classStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return users
      .filter((u) => u.role === "siswa" && u.kelas === selectedClass && u.aktif)
      .filter(
        (u) =>
          !q ||
          u.nama.toLowerCase().includes(q) ||
          (u.nisNip || "").toLowerCase().includes(q)
      );
  }, [users, selectedClass, studentSearch]);

  const selectedStudent = useMemo(
    () => classStudents.find((s) => s.id === selectedStudentId) || null,
    [classStudents, selectedStudentId]
  );

  const clearErrors = () => {
    setError(null);
    onClearExternalError?.();
  };

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    clearErrors();
    if (role !== "siswa") {
      setShowStudentFinder(false);
    }
  };

  const handlePickStudent = (student: UserAccount) => {
    setSelectedStudentId(student.id);
    setIdentifier(student.nisNip && student.nisNip !== "-" ? student.nisNip : student.email);
    clearErrors();
  };

  const handleQuickFillDemo = () => {
    clearErrors();
    if (selectedRole === "siswa") {
      const sample = users.find((u) => u.role === "siswa" && u.aktif);
      setIdentifier(sample?.nisNip || "X1-01");
      setPassword(sample?.password || "123");
    } else if (selectedRole === "guru") {
      setIdentifier("guru@aphpi.sch.id");
      setPassword("123");
    } else {
      setIdentifier("admin@aphpi.sch.id");
      setPassword("123");
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();
    if (!identifier.trim()) {
      setError("Masukkan User (NIS, Username, Nama, atau Email) terlebih dahulu.");
      return;
    }
    if (!password) {
      setError("Masukkan kata sandi terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      await onLoginCredentials(identifier, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke sistem.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    clearErrors();
    setLoading(true);
    try {
      await onLoginGoogle(selectedRole, selectedRole === "siswa" ? selectedStudent : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login Google dibatalkan atau gagal.");
    } finally {
      setLoading(false);
    }
  };

  const activeError = error || externalError;

  return (
    <div className="min-h-screen bg-[#F4F8FB] flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* Left School Identity Column */}
        <div className="lg:col-span-6 bg-[#0B2942] text-white rounded-3xl p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-4 mb-7">
              <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={`Logo ${SCHOOL_INFO.nama}`}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide text-sky-200">
                  {SCHOOL_INFO.nama}
                </p>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Ujian Praktik KKA APHPI
                </h1>
                <p className="text-xs text-sky-200/80 mt-0.5">{SCHOOL_INFO.program}</p>
              </div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold leading-snug text-white mb-3">
              Berpikir Komputasional, Flowchart Mutu &amp; Literasi Digital
            </h2>
            <p className="text-sky-100/90 text-sm leading-relaxed mb-7">
              Platform ujian praktik resmi bagi siswa kelas <strong>X APHPi 1</strong> dan{" "}
              <strong>X APHPi 2</strong> untuk melatih analisis pengendalian mutu perikanan, perancangan diagram alir digital, dan verifikasi sumber standar industri.
            </p>

            <div className="space-y-3.5 border-t border-white/15 pt-5 text-sm text-sky-100">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Siswa (X APHPi 1 &amp; X APHPi 2)</p>
                  <p className="text-xs text-sky-200/80">
                    Masuk dengan User (NIS / Nama / Username) dan Kata Sandi, kerjakan analisis &amp; flowchart, lalu unduh laporan PDF.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Guru Pengampu</p>
                  <p className="text-xs text-sky-200/80">
                    Unggah materi/SOP APHPI, buat soal berbasis AI, periksa flowchart, dan cetak rekap nilai PDF.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Admin Sekolah</p>
                  <p className="text-xs text-sky-200/80">
                    Kelola Firebase Cloud Firestore, daftar user &amp; kata sandi, bank soal, dan seluruh rekap ujian.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-200">
            <span>
              Firebase:{" "}
              <strong className="text-white">
                {storageMode === "firebase" ? `Aktif (${projectId})` : "Mode Lokal"}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenQuickFirebaseModal}
              className="inline-flex items-center gap-1.5 text-sky-200 hover:text-white underline underline-offset-4 min-h-[38px]"
            >
              <Database className="w-3.5 h-3.5" />
              Pengaturan Firebase
            </button>
          </div>
        </div>

        {/* Right Login Form Column */}
        <div className="lg:col-span-6 bg-white border border-[#DCE7F0] rounded-3xl p-7 sm:p-9 flex flex-col justify-center">
          <div className="mb-5">
            <h2 className="text-2xl font-bold text-[#0F2337] mb-1">Masuk Ruang Ujian</h2>
            <p className="text-sm text-slate-600">
              Masukkan <strong>User</strong> dan <strong>Kata Sandi</strong> akun sekolah Anda.
            </p>
          </div>

          {/* Role Helper Tabs */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {(["siswa", "guru", "admin"] as UserRole[]).map((role) => {
              const active = selectedRole === role;
              const labelMap: Record<UserRole, string> = {
                siswa: "Siswa",
                guru: "Guru",
                admin: "Admin",
              };
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSwitch(role)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#0369A1] text-white border-[#0369A1]"
                      : "bg-[#F4F8FB] text-[#0F2337] border-[#DCE7F0] hover:bg-sky-50"
                  }`}
                >
                  {labelMap[role]}
                </button>
              );
            })}
          </div>

          {/* Optional Student Name Lookup Helper (fills User field cleanly, still requires password) */}
          {selectedRole === "siswa" && (
            <div className="mb-4 rounded-2xl border border-[#DCE7F0] bg-[#F8FBFD] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowStudentFinder((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#0369A1] hover:bg-sky-50 transition-colors"
              >
                <span>Cari User / NIS dari Daftar Kelas (X APHPi 1 &amp; 2)</span>
                {showStudentFinder ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showStudentFinder && (
                <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-[#DCE7F0]">
                  <div className="grid grid-cols-2 gap-2">
                    {(["X APHPi 1", "X APHPi 2"] as const).map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => {
                          setSelectedClass(cls);
                          setSelectedStudentId("");
                        }}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          selectedClass === cls
                            ? "bg-sky-50 text-[#0369A1] border-[#0369A1]"
                            : "bg-white text-slate-700 border-[#DCE7F0]"
                        }`}
                      >
                        {cls} ({users.filter((u) => u.kelas === cls).length})
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder={`Ketik nama atau NIS ${selectedClass}...`}
                      className="w-full min-h-[38px] pl-8 pr-3 py-1.5 bg-white border border-[#DCE7F0] rounded-lg text-xs text-[#0F2337]"
                    />
                  </div>

                  <select
                    value={selectedStudentId}
                    onChange={(e) => {
                      const picked = classStudents.find((s) => s.id === e.target.value);
                      if (picked) handlePickStudent(picked);
                      else setSelectedStudentId("");
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-[#DCE7F0] rounded-lg text-xs font-medium text-[#0F2337]"
                  >
                    <option value="">-- Pilih nama untuk isi kolom User --</option>
                    {classStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nisNip} — {s.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmitForm} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-user"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                User (NIS / Username / Nama / Email)
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-user"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    selectedRole === "siswa"
                      ? "Contoh: X1-01 atau nama lengkap"
                      : selectedRole === "guru"
                        ? "Contoh: guru atau guru@aphpi.sch.id"
                        : "Contoh: admin atau admin@aphpi.sch.id"
                  }
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-pass"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-pass"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2 bg-[#F8FBFD] border border-[#DCE7F0] rounded-xl text-sm text-[#0F2337] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                  aria-label={showPassword ? "Sembunyikan sandi" : "Lihat sandi"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Sandi bawaan sekolah: <span className="font-mono-num font-semibold">123</span>
                </span>
                <button
                  type="button"
                  onClick={handleQuickFillDemo}
                  className="text-[#0369A1] hover:underline font-medium"
                >
                  Isi Uji Coba ({selectedRole === "siswa" ? "Siswa" : selectedRole === "guru" ? "Guru" : "Admin"})
                </button>
              </div>
            </div>

            {activeError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs"
              >
                {activeError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] px-5 py-2.5 bg-[#0369A1] hover:bg-[#075985] disabled:opacity-60 text-white font-semibold text-sm rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>{loading ? "Memproses..." : "Masuk Ruang Ujian"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {storageMode === "firebase" && (
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleClick}
                className="w-full min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 text-[#0F2337] border border-[#DCE7F0] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.4 7.3 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.2C.4 8.2 0 10.1 0 12s.4 3.8 1.2 5.4l4-3.1z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.2 2.6 1.2 6.6l4 3.1c1-2.9 3.7-4.9 6.8-4.9z"
                  />
                </svg>
                Masuk dengan Google (Sinkronisasi Firebase Cloud)
              </button>
              <p className="text-[11px] text-center text-slate-500">
                Akun Google Admin: <span className="font-mono-num">heru@smanike-gresik.sch.id</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
