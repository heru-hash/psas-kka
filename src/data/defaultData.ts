import type { ExamQuestion, FlowEdge, FlowNode, UserAccount } from "../types.ts";

export const SCHOOL_INFO = {
  nama: "SMKN 1 SIDAYU GRESIK",
  program: "Konsentrasi Keahlian Agribisnis Pengolahan Hasil Perikanan (APHPI)",
  mapel: "KKA — Berpikir Komputasional & Literasi Digital",
  alamat: "Jl. Raya Wadeng, Kec. Sidayu, Kabupaten Gresik, Jawa Timur",
  logoUrl: "/assets/aistudio/logo_d004d6e9.png",
};

export const KELAS_APHPI_1 = [
  "ADAM ALAMSYAH KUSUMA",
  "AHMAD JAMALUDIN AL ROMY",
  "AHMAD SYIHABUDDIN FAHMI",
  "AINUR ROHMAH",
  "CHIKA SALSABILLAH",
  "DAFFA RADHIKA PRADANA",
  "DIMAS ARDIANSYAH FARDANI",
  "DWIE ASHIH AISYAH",
  "ECHA AULIYAH RAHMAH",
  "EGA ANISA PUTRI",
  "ERLANGGA ANUGRAH GUMILANG",
  "GIOVANNI KURNIAWAN",
  "GITA TANAYA YEKTI RAHMADHANI",
  "HAFIDZAH FITRIYYANAH",
  "IRFAN AL HAQIQI ADIT TIA",
  "JAZILATUL ABIDAH",
  "MOH NUR MAULANA AL MARUF",
  "MUHAMMAD AFLUL RIZQHI",
  "MUHAMMAD JABBAR PRASETYO",
  "MUHAMMAD MUAMAR KHADAFI",
  "MUHAMMAD MUHIBUL BIRRI AL FARIZI",
  "MUHAMMAD ZIDAN ARAFI",
  "NABIBI TSABITUL AZMI",
  "NABILLA SHOFIA ANGGRAINI",
  "NAMIRA ZIYAN AL KHUZAIMA",
  "NAUFAL MAL AKBAR",
  "NIMATUL AIZZAH RAJABIYAH",
  "NUR ANGGRAINI RAHMAWATI",
  "PUTRI ALBANIA",
  "ROUDLOTUL NIKMAH",
  "SAFIRA DIANAH ASSILLAH",
  "SHOVI ILLIYYIN HAMDANIYAH",
  "SILVIA DEWI ANGGRAINI",
  "TUMAMAH NUR AINIYAH",
  "ZIFA SAHAR MAHADAYA",
  "ZULFA RAYHANAH ZAHIRA",
];

export const KELAS_APHPI_2 = [
  "ABIDAH ARDELIA LUTFI",
  "AMIRAH JANEETA",
  "ANANDA PUSPA AGUSTINA",
  "BILQIES",
  "CECILIA ZAHRA ARIESTA PUTRI",
  "DILA RIZKY AMALIA RAMADHANI",
  "DWI BUNGA LESTARI",
  "FAIZUL RIO BAIHAQI",
  "FIRLIAN AZWARA FIRDAUSI",
  "HAJAR ALIFAH HAMDUNA",
  "ITSNAINI RAHMAH CAHYANI",
  "JESSIKA DWI NINGTIA",
  "KAYLA WIZIATUL NAISYAH",
  "MOHAMMAD JIBRIL RINALDY",
  "MOHAMMAD REZA FIRDIANSYAH",
  "MOHAMMAD ZANUAR WAFI ALFIANTO",
  "MOHAMMAD ZIO ARJUNA PUTRA",
  "MUHAMMAD NURUL HUDA",
  "MUHAMMAD YUSUF RIDLWAN",
  "NAURA AUNI NAZURAH",
  "NICOLAS ROMANSYAH",
  "NIEKEN YULIA REGINA",
  "NOVIDAH SASAHBILLA",
  "NUR ALYA PUTRI",
  "NUR ANGGRAINI SAPUTRI",
  "NUR IZZATI",
  "PRAWIRA WADUD DANADYAKSA",
  "QONITATUSY SYARIFAH MAULIDA",
  "RAHMAT NUR HIDAYAT",
  "RAISA RAHMA RAMADHANI",
  "RUCHI AZZUHRO SHOLLU",
  "TSANIA ZAHROTUL AINI",
  "VILDA AYU FITRIA ARUM",
  "ZAUHAROTUS TSANIYAH ROMADLONI",
];

function makeSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 28);
}

const ROSTER_STUDENTS: UserAccount[] = [
  ...KELAS_APHPI_1.map((nama, i) => {
    const num = String(i + 1).padStart(2, "0");
    return {
      id: `usr-x1-${num}`,
      nama,
      email: `${makeSlug(nama)}@xaphpi1.smkn1sidayu.sch.id`,
      password: "123",
      role: "siswa" as const,
      kelas: "X APHPi 1",
      nisNip: `X1-${num}`,
      aktif: true,
      dibuatPada: "2026-07-15T07:00:00.000Z",
    };
  }),
  ...KELAS_APHPI_2.map((nama, i) => {
    const num = String(i + 1).padStart(2, "0");
    return {
      id: `usr-x2-${num}`,
      nama,
      email: `${makeSlug(nama)}@xaphpi2.smkn1sidayu.sch.id`,
      password: "123",
      role: "siswa" as const,
      kelas: "X APHPi 2",
      nisNip: `X2-${num}`,
      aktif: true,
      dibuatPada: "2026-07-15T07:00:00.000Z",
    };
  }),
];

export const DEFAULT_USERS: UserAccount[] = [
  {
    id: "usr-admin-heru",
    nama: "Heru (Admin Utama SMKN 1 Sidayu)",
    email: "heru@smanike-gresik.sch.id",
    password: "123",
    role: "admin",
    nisNip: "ADMIN-01",
    aktif: true,
    dibuatPada: "2026-07-10T08:00:00.000Z",
  },
  {
    id: "usr-admin-1",
    nama: "Admin Lab APHPI",
    email: "admin@aphpi.sch.id",
    password: "123",
    role: "admin",
    nisNip: "ADMIN-02",
    aktif: true,
    dibuatPada: "2026-07-10T08:00:00.000Z",
  },
  {
    id: "usr-guru-1",
    nama: "Guru Pengampu KKA APHPI",
    email: "guru@aphpi.sch.id",
    password: "123",
    role: "guru",
    nisNip: "GURU-APHPI-01",
    aktif: true,
    dibuatPada: "2026-07-10T08:00:00.000Z",
  },
  ...ROSTER_STUDENTS,
];

export const DEFAULT_QUESTIONS: ExamQuestion[] = [
  {
    id: "soal-aphpi-x1",
    judulKasus: "Pemeriksaan Kesegaran & Pendinginan Ikan Bandeng Segar",
    kategori: "Rantai Dingin & Mutu Bahan Baku (Kelas X)",
    deskripsiMasalah:
      "Saat praktik di ruang pengolahan APHPI, kalian menerima 50 kg ikan bandeng segar. Setelah kotak dibuka, sebagian es batu terlihat sudah mencair sehingga suhu ikan berisiko naik. Tugas kalian: urutkan langkah pemeriksaan ikan dari awal sampai akhir, catat batas suhu dan ciri kesegaran yang penting, buat aturan keputusan Ya/Tidak (terima, tambah es, atau tolak), susun diagram alir (Flowchart), dan tuliskan sumber aturan resmi yang dapat dipercaya.",
    kondisiAwal: [
      "Suhu ikan segar yang aman: maksimal 4 °C (ideal 0–4 °C dengan es curah)",
      "Ciri ikan segar (SNI 2729:2021): mata jernih, insang merah segar, daging kenyal (skor minimal 7)",
      "Jika suhu di atas 4 °C tetapi ikan masih segar: segera tambah es (re-icing) sampai dingin",
      "Jika ikan bau busuk, mata keruh, atau daging lembek: pisahkan dan tolak ikan",
      "Catat tanggal, suhu ikan, dan nama pemeriksa pada buku/log catatan digital",
    ],
    targetFlowchart: {
      langkahUtama: [
        "Mulai",
        "Terima Ikan & Catat Tanggal Pemeriksaan",
        "Cek Suhu Ikan & Kondisi Segar (Mata, Insang, Bau)",
        "Keputusan: Apakah Suhu ≤ 4 °C dan Ikan Segar?",
        "Jika Ya: Simpan di Ruang Dingin / Lanjut Pengolahan",
        "Jika Tidak: Tambah Es (jika masih segar) atau Tolak (jika busuk)",
        "Selesai",
      ],
      titikKeputusan: [
        "Apakah suhu ikan ≤ 4 °C dan kondisinya masih segar?",
      ],
      jalurPenyimpangan: [
        "Jika suhu > 4 °C tapi ikan masih segar: tambah es batu (re-icing) hingga suhu ≤ 4 °C.",
        "Jika ikan sudah berbau busuk / daging lembek: pisahkan dan tolak bahan baku.",
      ],
    },
    fokusLiterasiDigital: {
      standarRujukan: [
        "SNI 2729:2021 tentang Ikan Segar (situs resmi BSN: bsn.go.id)",
        "Panduan Mutu Hasil Perikanan Kementerian Kelautan & Perikanan (kkp.go.id)",
      ],
      verifikasiKredibilitas:
        "Memastikan aturan berasal dari situs resmi pemerintah (.go.id) atau buku panduan sekolah, bukan dari blog pribadi atau media sosial tanpa sumber.",
      keamananIntegritasData:
        "Mencatat suhu dan tanggal pemeriksaan dengan jujur sesuai kenyataan, tidak mengubah data sembarangan, serta menuliskan nama sumber SNI yang dikutip.",
    },
    kataKunciPenilaian: {
      aphpi: [
        "suhu",
        "4",
        "es",
        "segar",
        "bandeng",
        "mata",
        "insang",
        "bau",
        "busuk",
        "tolak",
        "dingin",
        "catat",
      ],
      bkLogika: [
        "mulai",
        "selesai",
        "cek",
        "jika",
        "ya",
        "tidak",
        "es",
        "pisah",
        "tolak",
        "simpan",
      ],
      literasiDigital: [
        "sni",
        "kkp",
        "bsn",
        "bpom",
        "go.id",
        "resmi",
        "jujur",
        "asli",
        "sumber",
        "catat",
      ],
    },
    sumberMateri: "Materi Dasar Kelas X APHPI: Penerimaan Bahan Baku Ikan Segar & Rantai Dingin",
    dibuatOleh: "Guru Pengampu KKA APHPI",
    guruEmail: "heru@smanike-gresik.sch.id",
    dibuatPada: "2026-07-15T07:30:00.000Z",
    aktif: true,
    generatorMode: "manual",
  },
  {
    id: "soal-aphpi-x2",
    judulKasus: "Pencucian Alat & Pengemasan Bakso Ikan yang Bersih",
    kategori: "Sanitasi & Pengemasan (Kelas X)",
    deskripsiMasalah:
      "Siswa kelas X APHPi sedang praktik membuat dan mengemas bakso ikan. Sebelum dikemas dalam plastik bersih, bakso ikan harus direbus sampai matang dan didinginkan terlebih dahulu. Tugas kalian: urutkan langkah kerja dari persiapan meja yang bersih sampai pengemasan, tuliskan suhu dan kebersihan yang wajib dicek, buat aturan Ya/Tidak saat pengecekan produk, susun Flowchart, dan tulis sumber aturan keamanan pangan resmi.",
    kondisiAwal: [
      "Meja dan alat dicuci bersih dengan air mengalir dan sabun food-grade sebelum dipakai",
      "Suhu perebusan bakso ikan minimal 80 °C selama 10 menit sampai mengapung dan matang",
      "Bakso didinginkan hingga suhu ruang/dingin sebelum masuk plastik agar tidak berembun",
      "Kemasan diberi label nama produk, tanggal produksi, dan tanggal kedaluwarsa",
    ],
    targetFlowchart: {
      langkahUtama: [
        "Mulai",
        "Cuci Bersih Meja & Peralatan Kerja",
        "Rebus Bakso (≥ 80 °C, 10 Menit) & Dinginkan",
        "Keputusan: Apakah Bakso Matang, Kenyal & Dingin?",
        "Jika Ya: Kemas Rapat & Tempel Label Tanggal",
        "Jika Tidak: Rebus Ulang / Pisahkan Produk Rusak",
        "Selesai",
      ],
      titikKeputusan: [
        "Apakah bakso sudah matang merata dan cukup dingin untuk dikemas?",
      ],
      jalurPenyimpangan: [
        "Jika bakso belum matang: lanjutkan perebusan hingga suhu ≥ 80 °C.",
        "Jika kemasan bocor atau label rusak: ganti plastik kemasan baru.",
      ],
    },
    fokusLiterasiDigital: {
      standarRujukan: [
        "SNI 7266:2017 tentang Bakso Ikan (bsn.go.id)",
        "Panduan Keamanan Pangan & Label Kemasan BPOM (bpom.go.id)",
      ],
      verifikasiKredibilitas:
        "Mengecek aturan standar makanan dari situs resmi .go.id (BPOM atau BSN) dan mencocokkan dengan modul praktik guru.",
      keamananIntegritasData:
        "Menulis tanggal produksi dan kedaluwarsa dengan jujur pada label serta mencatat hasil praktik dengan sumber rujukan yang jelas.",
    },
    kataKunciPenilaian: {
      aphpi: ["cuci", "bersih", "80", "10 menit", "bakso", "dingin", "kemas", "label", "tanggal"],
      bkLogika: ["mulai", "selesai", "jika", "ya", "tidak", "rebus", "kemas", "ganti"],
      literasiDigital: ["sni", "bpom", "bsn", "go.id", "resmi", "jujur", "label", "sumber"],
    },
    sumberMateri: "Materi Dasar Kelas X APHPI: Sanitasi Ruang Kerja & Pengemasan Bakso Ikan",
    dibuatOleh: "Guru Pengampu KKA APHPI",
    guruEmail: "heru@smanike-gresik.sch.id",
    dibuatPada: "2026-07-16T09:00:00.000Z",
    aktif: false,
    generatorMode: "manual",
  },
];

export function getStarterFlowchart(question: ExamQuestion): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const shortTitle =
    question.judulKasus.length > 32 ? question.judulKasus.slice(0, 30) + "..." : question.judulKasus;
  const decisionHint = question.targetFlowchart.titikKeputusan[0] || "Apakah sesuai standar?";
  const shortDecision = decisionHint.length > 34 ? decisionHint.slice(0, 32) + "?" : decisionHint;

  const nodes: FlowNode[] = [
    { id: "n1", type: "start", label: "Mulai", x: 270, y: 36, color: "emerald" },
    { id: "n2", type: "io", label: `Input: ${shortTitle}`, x: 240, y: 128, color: "sky" },
    { id: "n3", type: "process", label: "Cek Suhu & Kondisi Ikan", x: 240, y: 222, color: "sky" },
    { id: "n4", type: "decision", label: shortDecision, x: 240, y: 320, color: "amber" },
    { id: "n5", type: "process", label: "Lanjut Proses / Simpan", x: 64, y: 444, color: "emerald" },
    { id: "n6", type: "process", label: "Perbaiki / Tambah Es / Tolak", x: 420, y: 444, color: "rose" },
    { id: "n7", type: "end", label: "Selesai", x: 270, y: 556, color: "slate" },
  ];

  const edges: FlowEdge[] = [
    { id: "e1", from: "n1", to: "n2", label: "" },
    { id: "e2", from: "n2", to: "n3", label: "" },
    { id: "e3", from: "n3", to: "n4", label: "" },
    { id: "e4", from: "n4", to: "n5", label: "Ya" },
    { id: "e5", from: "n4", to: "n6", label: "Tidak" },
    { id: "e6", from: "n5", to: "n7", label: "" },
    { id: "e7", from: "n6", to: "n7", label: "" },
  ];

  return { nodes, edges };
}

export function generateLocalAphpiQuestion(
  rawText: string,
  focusCategory: string,
  createdBy: string
): ExamQuestion {
  const clean = rawText.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();

  const tempMatch = clean.match(/(-?\d+(?:[.,]\d+)?\s*°?\s*C)/i);
  const phMatch = clean.match(/(pH\s*\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)/i);
  const ppmMatch = clean.match(/(\d+(?:[.,]\d+)?\s*ppm)/i);

  const detectedTopic = lower.includes("udang")
    ? "Udang Segar/Beku"
    : lower.includes("bandeng")
      ? "Ikan Bandeng"
      : lower.includes("tuna")
        ? "Ikan Tuna"
        : lower.includes("lele") || lower.includes("nila")
          ? "Ikan Nila/Lele"
          : lower.includes("bakso") || lower.includes("nugget") || lower.includes("surimi")
            ? "Bakso / Olahan Ikan"
            : lower.includes("sanitasi") || lower.includes("bersih") || lower.includes("cuci")
              ? "Kebersihan Ruang & Alat Kerja"
              : "Pengolahan Hasil Perikanan";

  const paramTemp = tempMatch ? tempMatch[1] : "maksimal 4 °C (dingin) atau ≥ 80 °C (masak)";
  const paramPh = phMatch ? phMatch[1] : "kondisi fisik bersih dan tidak berbau busuk";
  const paramPpm = ppmMatch ? ppmMatch[1] : "aman sesuai aturan kebersihan";

  const snippet = clean.length > 220 ? clean.slice(0, 215) + "..." : clean;

  return {
    id: `soal-gen-${Date.now()}`,
    judulKasus: `Praktik Dasar ${detectedTopic} (${focusCategory})`,
    kategori: focusCategory || "Praktik Dasar APHPI",
    deskripsiMasalah: `Berdasarkan materi praktik guru ("${snippet}"), siswa diminta mengurutkan langkah kerja ${detectedTopic} dengan bahasa sederhana, menuliskan angka/ciri penting yang dicek, membuat aturan keputusan Ya/Tidak, menyusun Flowchart, dan menulis sumber aturan resmi yang benar.`,
    kondisiAwal: [
      `Batas suhu yang harus diperhatikan: ${paramTemp}`,
      `Ciri mutu yang dicek: ${paramPh}`,
      `Batas kebersihan/keamanan: ${paramPpm}`,
      `Catat tanggal praktik dan hasil pengecekan dengan jujur`,
    ],
    targetFlowchart: {
      langkahUtama: [
        "Mulai",
        `Siapkan Bahan & Catat Data ${detectedTopic}`,
        "Periksa Suhu dan Kondisi Mutu",
        "Keputusan: Apakah Sudah Sesuai Aturan?",
        "Jika Ya: Lanjutkan Proses / Simpan",
        "Jika Tidak: Lakukan Perbaikan (Tambah Es / Ulangi / Pisahkan)",
        "Selesai",
      ],
      titikKeputusan: [
        `Apakah suhu (${paramTemp}) dan kondisi ${detectedTopic} sudah sesuai standar?`,
      ],
      jalurPenyimpangan: [
        "Jika belum sesuai: perbaiki proses (tambah es, ulangi pemanasan, atau bersihkan ulang).",
        "Jika bahan sudah rusak/busuk: pisahkan agar tidak tercampur dengan yang baik.",
      ],
    },
    fokusLiterasiDigital: {
      standarRujukan: [
        "Standar Nasional Indonesia (SNI) Perikanan dari situs resmi bsn.go.id",
        "Panduan Mutu KKP (kkp.go.id) atau BPOM (bpom.go.id)",
      ],
      verifikasiKredibilitas:
        "Pastikan informasi berasal dari situs resmi pemerintah (.go.id) atau buku modul guru di sekolah.",
      keamananIntegritasData:
        "Catat data hasil pemeriksaan secara jujur sesuai fakta, tidak mengubah data sembarangan, dan cantumkan sumber rujukan.",
    },
    kataKunciPenilaian: {
      aphpi: [
        "suhu",
        "mutu",
        "segar",
        "bersih",
        "sni",
        "es",
        "catat",
        "pisah",
        detectedTopic.toLowerCase().split(" ")[0],
      ],
      bkLogika: ["mulai", "selesai", "cek", "jika", "ya", "tidak", "perbaiki", "simpan"],
      literasiDigital: ["sni", "kkp", "bpom", "bsn", "go.id", "resmi", "jujur", "sumber"],
    },
    sumberMateri: clean.slice(0, 500),
    dibuatOleh: createdBy,
    guruEmail: "heru@smanike-gresik.sch.id",
    dibuatPada: new Date().toISOString(),
    aktif: false,
    generatorMode: "bawaan",
  };
}
