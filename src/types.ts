export type UserRole = "admin" | "guru" | "siswa";

export interface UserAccount {
  id: string;
  uid?: string;
  nama: string;
  email: string;
  password?: string;
  hasCustomPassword?: boolean;
  role: UserRole;
  kelas?: string;
  nisNip?: string;
  aktif: boolean;
  dibuatPada: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface ExamQuestion {
  id: string;
  judulKasus: string;
  kategori: string;
  deskripsiMasalah: string;
  kondisiAwal: string[];
  targetFlowchart: {
    langkahUtama: string[];
    titikKeputusan: string[];
    jalurPenyimpangan: string[];
  };
  fokusLiterasiDigital: {
    standarRujukan: string[];
    verifikasiKredibilitas: string;
    keamananIntegritasData: string;
  };
  kataKunciPenilaian: {
    aphpi: string[];
    bkLogika: string[];
    literasiDigital: string[];
  };
  sumberMateri?: string;
  dibuatOleh: string;
  guruUid?: string;
  guruEmail?: string;
  dibuatPada: string;
  aktif: boolean;
  generatorMode: "gemini" | "bawaan" | "manual";
}

export type FlowNodeType = "start" | "process" | "decision" | "io" | "end";

export type FlowNodeColor = "sky" | "emerald" | "amber" | "rose" | "slate";

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  label: string;
  x: number;
  y: number;
  color: FlowNodeColor;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface StudentAnswers {
  dekomposisi: string;
  abstraksiParameter: string;
  logikaPercabangan: string;
  sumberRujukan: string;
  verifikasiKredibilitas: string;
  keamananEtikaData: string;
}

export interface ScoreComponent {
  nama: string;
  bobot: number;
  skorMentah: number;
  skorTerbobot: number;
  catatan: string;
}

export type AchievementLevel =
  | "Sangat Baik / Mahir"
  | "Baik / Cakap"
  | "Cukup / Berkembang"
  | "Perlu Bimbingan";

export interface ScoreInterpretation {
  level: AchievementLevel;
  ringkasan: string;
  kekuatanUtama: string[];
  areaPerbaikan: string[];
  rekomendasiSiswa: string;
  saranPembinaanGuru: string;
}

export interface StudentSubmission {
  id: string;
  questionId: string;
  judulKasus: string;
  siswaId: string;
  siswaUid?: string;
  siswaNama: string;
  siswaEmail?: string;
  siswaKelas: string;
  siswaNis: string;
  guruEmail?: string;
  jawaban: StudentAnswers;
  flowchart: {
    nodes: FlowNode[];
    edges: FlowEdge[];
  };
  nilaiOtomatis: number;
  nilaiAkhir: number;
  komponenNilai: ScoreComponent[];
  interpretasi: ScoreInterpretation;
  catatanGuru?: string;
  ditinjauOleh?: string;
  waktuKirim: string;
  waktuTinjau?: string;
}
