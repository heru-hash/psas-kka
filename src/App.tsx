import React, { useCallback, useEffect, useRef, useState } from "react";
import { Database, Download, LogOut, X } from "lucide-react";
import { AdminTab, AdminWorkspace } from "./components/AdminWorkspace";
import { BottomNav } from "./components/BottomNav";
import { FirebaseConfigPanel } from "./components/FirebaseConfigPanel";
import { LoginView } from "./components/LoginView";
import { StudentTab, StudentWorkspace } from "./components/StudentWorkspace";
import { TeacherTab, TeacherWorkspace } from "./components/TeacherWorkspace";
import { SCHOOL_INFO } from "./data/defaultData";
import {
  activateQuestion,
  clearServerSession,
  exchangeFirebaseUserForServerSession,
  fetchPublicRoster,
  fetchQuestions,
  fetchSubmissions,
  fetchUsers,
  getFirebaseRuntimeStatus,
  hasActiveServerSession,
  initFirebaseFromConfig,
  loginWithCredentials,
  loginWithGoogle,
  logoutAccount,
  removeQuestion,
  removeUser,
  saveQuestion,
  saveSubmission,
  subscribeAuthReady,
  subscribeRealtimeExamUpdates,
  upsertUser,
} from "./services/firebaseService";
import { ExamQuestion, StudentSubmission, UserAccount, UserRole } from "./types";
import { buildStandaloneSingleFileHtml } from "./utils/singleFileExporter";

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [storageStatus, setStorageStatus] = useState<{
    mode: "firebase" | "local";
    projectId: string;
    googleSignedIn: boolean;
    googleEmail: string | null;
    serverSynced: boolean;
    error: string | null;
  }>({
    mode: "local",
    projectId: "",
    googleSignedIn: false,
    googleEmail: null,
    serverSynced: false,
    error: null,
  });

  const [studentTab, setStudentTab] = useState<StudentTab>("soal");
  const [teacherTab, setTeacherTab] = useState<TeacherTab>("ai_soal");
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [showFirebaseModal, setShowFirebaseModal] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const googleLoginBusyRef = useRef(false);

  const handleSessionExpiredIfNeeded = useCallback((err: unknown) => {
    if (err instanceof Error && err.message.includes("Sesi login")) {
      clearServerSession();
      setCurrentUser(null);
      setSessionNotice(err.message);
      return true;
    }
    return false;
  }, []);

  const loadAllData = useCallback(
    async (sessionUser?: UserAccount | null) => {
      const activeUser = sessionUser === undefined ? currentUser : sessionUser;
      if (!activeUser) {
        const roster = await fetchPublicRoster();
        setUsers(roster);
        setStorageStatus(getFirebaseRuntimeStatus());
        return;
      }

      try {
        const [uList, qList, sList] = await Promise.all([
          fetchUsers(),
          fetchQuestions(),
          fetchSubmissions(activeUser),
        ]);
        setUsers(uList);
        setQuestions(qList);
        setSubmissions(sList);
        setStorageStatus(getFirebaseRuntimeStatus());
        setLastSyncTime(new Date().toLocaleTimeString("id-ID"));
      } catch (err) {
        handleSessionExpiredIfNeeded(err);
      }
    },
    [currentUser, handleSessionExpiredIfNeeded]
  );

  const refreshSubmissionsOnly = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [sList, qList] = await Promise.all([
        fetchSubmissions(currentUser),
        fetchQuestions(),
      ]);
      setSubmissions(sList);
      setQuestions(qList);
      setStorageStatus(getFirebaseRuntimeStatus());
      setLastSyncTime(new Date().toLocaleTimeString("id-ID"));
    } catch (err) {
      handleSessionExpiredIfNeeded(err);
    }
  }, [currentUser, handleSessionExpiredIfNeeded]);

  const enterWorkspaceForUser = useCallback(
    async (user: UserAccount) => {
      setCurrentUser(user);
      if (user.role === "siswa") setStudentTab("soal");
      else if (user.role === "guru") setTeacherTab("ai_soal");
      else setAdminTab("dashboard");
      await loadAllData(user);
    },
    [loadAllData]
  );

  useEffect(() => {
    let unsubscribeAuth = () => {};
    let mounted = true;

    const boot = async () => {
      await initFirebaseFromConfig();
      const roster = await fetchPublicRoster();
      if (!mounted) return;
      setUsers(roster);
      setStorageStatus(getFirebaseRuntimeStatus());

      let handledFirstAuth = false;
      unsubscribeAuth = subscribeAuthReady(async (fbUser) => {
        if (!mounted) return;
        setStorageStatus(getFirebaseRuntimeStatus());
        if (
          fbUser &&
          fbUser.emailVerified &&
          !hasActiveServerSession() &&
          !googleLoginBusyRef.current
        ) {
          const restored = await exchangeFirebaseUserForServerSession(fbUser);
          if (mounted && restored && !googleLoginBusyRef.current) {
            await enterWorkspaceForUser(restored);
          }
        }
        if (!handledFirstAuth) {
          handledFirstAuth = true;
          if (mounted) setInitializing(false);
        }
      });

      // Fallback safety in case Firebase auth listener is not active
      setTimeout(() => {
        if (mounted && !handledFirstAuth) {
          handledFirstAuth = true;
          setInitializing(false);
        }
      }, 600);
    };

    boot();
    return () => {
      mounted = false;
      unsubscribeAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time Firestore listener + periodic background sync across all devices
  useEffect(() => {
    if (!currentUser) return;
    const unsubRealtime = subscribeRealtimeExamUpdates(currentUser, () => {
      refreshSubmissionsOnly();
    });
    const intervalMs = currentUser.role === "siswa" ? 15000 : 8000;
    const timer = window.setInterval(() => {
      refreshSubmissionsOnly();
    }, intervalMs);
    return () => {
      unsubRealtime();
      window.clearInterval(timer);
    };
  }, [currentUser, refreshSubmissionsOnly]);

  const handleLoginCredentials = async (identifier: string, password: string) => {
    setSessionNotice(null);
    const { user } = await loginWithCredentials(identifier, password);
    await enterWorkspaceForUser(user);
  };

  const handleLoginGoogle = async (roleHint: UserRole, rosterStudent?: UserAccount | null) => {
    setSessionNotice(null);
    googleLoginBusyRef.current = true;
    try {
      const { user } = await loginWithGoogle({ roleHint, rosterStudent });
      await enterWorkspaceForUser(user);
    } finally {
      googleLoginBusyRef.current = false;
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    setCurrentUser(null);
    setSubmissions([]);
    setQuestions([]);
    const roster = await fetchPublicRoster();
    setUsers(roster);
    setStorageStatus(getFirebaseRuntimeStatus());
  };

  const handleDownloadSingleFile = async () => {
    let logoDataUrl: string | undefined;
    try {
      const res = await fetch(SCHOOL_INFO.logoUrl);
      if (res.ok) {
        const blob = await res.blob();
        logoDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      // fallback to relative URL
    }
    const html = buildStandaloneSingleFileHtml(users, questions, submissions, logoDataUrl);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ujian-praktik-kka-aphpi-smkn1sidayu.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src={SCHOOL_INFO.logoUrl}
            alt={`Logo ${SCHOOL_INFO.nama}`}
            className="w-16 h-16 object-contain mx-auto animate-pulse"
          />
          <p className="text-sm font-semibold text-[#0F2337]">
            Memuat Ruang Ujian KKA APHPI · {SCHOOL_INFO.nama}...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginView
          users={users}
          onLoginCredentials={handleLoginCredentials}
          onLoginGoogle={handleLoginGoogle}
          storageMode={storageStatus.mode}
          projectId={storageStatus.projectId}
          externalError={sessionNotice}
          onClearExternalError={() => setSessionNotice(null)}
          onOpenQuickFirebaseModal={() => setShowFirebaseModal(true)}
        />

        {showFirebaseModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-2xl w-full relative">
              <button
                type="button"
                onClick={() => setShowFirebaseModal(false)}
                className="absolute right-4 top-4 z-10 min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                aria-label="Tutup pengaturan Firebase"
              >
                <X className="w-4 h-4" />
              </button>
              <FirebaseConfigPanel
                mode={storageStatus.mode}
                googleSignedIn={storageStatus.googleSignedIn}
                googleEmail={storageStatus.googleEmail}
                onStatusChanged={() => loadAllData(null)}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  const activeQuestion = questions.find((q) => q.aktif) || questions[0] || null;
  const activeNavTab =
    currentUser.role === "siswa"
      ? studentTab
      : currentUser.role === "guru"
        ? teacherTab
        : adminTab;

  const handleSelectNavTab = (tabId: string) => {
    if (currentUser.role === "siswa") {
      setStudentTab(tabId as StudentTab);
      if (tabId === "soal" || tabId === "nilai") refreshSubmissionsOnly();
    } else if (currentUser.role === "guru") {
      setTeacherTab(tabId as TeacherTab);
      if (tabId === "rekap") refreshSubmissionsOnly();
    } else {
      setAdminTab(tabId as AdminTab);
      if (tabId === "rekap" || tabId === "dashboard") refreshSubmissionsOnly();
    }
  };

  const roleLabel =
    currentUser.role === "siswa"
      ? currentUser.kelas || "Siswa"
      : currentUser.role === "guru"
        ? "Guru Penguji"
        : "Admin";

  const syncLabel = storageStatus.serverSynced
    ? storageStatus.mode === "firebase" && storageStatus.googleSignedIn
      ? "Firebase + Sinkron Server"
      : "Sinkron Lintas Perangkat Aktif"
    : storageStatus.mode === "firebase"
      ? `Firebase (${storageStatus.projectId})`
      : "Simulasi Lokal";

  return (
    <div className="min-h-screen bg-[#F4F8FB] pb-20">
      {/* Compact 3-zone Sticky Top App Bar (48px) */}
      <header className="no-print sticky top-0 z-30 h-12 bg-white/95 backdrop-blur-md border-b border-[#DCE7F0]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src={SCHOOL_INFO.logoUrl}
              alt={`Logo ${SCHOOL_INFO.nama}`}
              className="w-7 h-7 object-contain"
            />
            <span className="text-sm font-bold tracking-tight text-[#0F2337] whitespace-nowrap">
              KKA · APHPI
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              {SCHOOL_INFO.nama}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 truncate">
            <span className="font-semibold text-[#0F2337]">{currentUser.nama}</span>
            <span aria-hidden="true">·</span>
            <span>{roleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Database className="w-3.5 h-3.5 text-[#0369A1]" />
              {syncLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSingleFile}
              className="hidden sm:inline-flex min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F4F8FB] hover:bg-sky-50 text-[#0F2337] border border-[#DCE7F0] text-xs font-semibold items-center gap-1.5 whitespace-nowrap"
              title="Unduh aplikasi versi satu file HTML"
            >
              <Download className="w-3.5 h-3.5 text-[#0369A1]" />
              HTML 1-File
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {currentUser.role === "siswa" && (
          <StudentWorkspace
            user={currentUser}
            activeTab={studentTab}
            onChangeTab={setStudentTab}
            activeQuestion={activeQuestion}
            mySubmissions={submissions.filter((s) => s.siswaId === currentUser.id)}
            onSubmitExam={async (sub) => {
              const next = await saveSubmission(sub);
              setSubmissions(next);
              setLastSyncTime(new Date().toLocaleTimeString("id-ID"));
            }}
            onRefreshNilai={refreshSubmissionsOnly}
            onDownloadSingleFile={handleDownloadSingleFile}
          />
        )}

        {currentUser.role === "guru" && (
          <TeacherWorkspace
            user={currentUser}
            activeTab={teacherTab}
            users={users}
            questions={questions}
            submissions={submissions}
            storageMode={storageStatus.mode}
            googleSignedIn={storageStatus.googleSignedIn}
            googleEmail={storageStatus.googleEmail}
            onSaveQuestion={async (q) => {
              const next = await saveQuestion(q);
              setQuestions(next);
            }}
            onActivateQuestion={async (id) => {
              const next = await activateQuestion(id);
              setQuestions(next);
            }}
            onDeleteQuestion={async (id) => {
              const next = await removeQuestion(id);
              setQuestions(next);
            }}
            onUpdateSubmission={async (s) => {
              const next = await saveSubmission(s);
              setSubmissions(next);
              setLastSyncTime(new Date().toLocaleTimeString("id-ID"));
            }}
            onRefreshSubmissions={refreshSubmissionsOnly}
            lastSyncTime={lastSyncTime}
            onFirebaseChanged={() => loadAllData(currentUser)}
            onDownloadSingleFile={handleDownloadSingleFile}
          />
        )}

        {currentUser.role === "admin" && (
          <AdminWorkspace
            user={currentUser}
            activeTab={adminTab}
            users={users}
            questions={questions}
            submissions={submissions}
            storageMode={storageStatus.mode}
            projectId={storageStatus.projectId}
            googleSignedIn={storageStatus.googleSignedIn}
            googleEmail={storageStatus.googleEmail}
            onUpsertUser={async (u) => {
              const next = await upsertUser(u);
              setUsers(next);
            }}
            onDeleteUser={async (id) => {
              const next = await removeUser(id);
              setUsers(next);
            }}
            onSaveQuestion={async (q) => {
              const next = await saveQuestion(q);
              setQuestions(next);
            }}
            onActivateQuestion={async (id) => {
              const next = await activateQuestion(id);
              setQuestions(next);
            }}
            onDeleteQuestion={async (id) => {
              const next = await removeQuestion(id);
              setQuestions(next);
            }}
            onUpdateSubmission={async (s) => {
              const next = await saveSubmission(s);
              setSubmissions(next);
              setLastSyncTime(new Date().toLocaleTimeString("id-ID"));
            }}
            onRefreshSubmissions={refreshSubmissionsOnly}
            lastSyncTime={lastSyncTime}
            onFirebaseChanged={() => loadAllData(currentUser)}
            onDownloadSingleFile={handleDownloadSingleFile}
          />
        )}
      </main>

      {/* Role-Adaptive Android-Style Bottom Navigation Bar */}
      <BottomNav
        role={currentUser.role}
        activeTab={activeNavTab}
        onSelectTab={handleSelectNavTab}
      />
    </div>
  );
}
