import React from "react";
import {
  Award,
  BookOpen,
  ClipboardList,
  Database,
  GitBranch,
  LayoutDashboard,
  Sparkles,
  User as UserIcon,
  Users,
} from "lucide-react";
import { UserRole } from "../types";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  siswa: [
    { id: "soal", label: "Soal & BK/LD", icon: BookOpen },
    { id: "flowchart", label: "Flowchart", icon: GitBranch },
    { id: "nilai", label: "Nilai & Hasil", icon: Award },
    { id: "profil", label: "Profil", icon: UserIcon },
  ],
  guru: [
    { id: "ai_soal", label: "Upload & AI", icon: Sparkles },
    { id: "bank_soal", label: "Bank Soal", icon: ClipboardList },
    { id: "rekap", label: "Rekap Nilai", icon: Award },
    { id: "profil", label: "Profil", icon: UserIcon },
  ],
  admin: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "pengguna", label: "Pengguna", icon: Users },
    { id: "firebase_soal", label: "Firebase & Soal", icon: Database },
    { id: "rekap", label: "Rekap", icon: Award },
  ],
};

interface BottomNavProps {
  role: UserRole;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ role, activeTab, onSelectTab }) => {
  const items = ROLE_NAV_ITEMS[role];

  return (
    <nav
      aria-label="Navigasi Utama"
      className="no-print fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCE7F0] pb-safe"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-4 h-14">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative min-h-[44px] flex flex-col items-center justify-center px-1 transition-colors ${
                isActive ? "text-[#0369A1]" : "text-slate-500 hover:text-[#0F2337]"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-10 h-0.5 rounded-full bg-[#0369A1]"
                />
              )}
              <Icon className="w-5 h-5" />
              <span
                className={`text-[10px] sm:text-[11px] mt-0.5 leading-none truncate max-w-full ${
                  isActive ? "font-bold" : "font-medium"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
