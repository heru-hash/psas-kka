import {
  AchievementLevel,
  ExamQuestion,
  FlowEdge,
  FlowNode,
  ScoreComponent,
  ScoreInterpretation,
  StudentAnswers,
} from "../types";

function countKeywordHits(text: string, keywords: string[]): { hits: number; matched: string[] } {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  for (const kw of keywords) {
    const clean = kw.trim().toLowerCase();
    if (clean && lower.includes(clean)) {
      matched.push(kw);
    }
  }
  return { hits: matched.length, matched };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function evaluateSubmission(
  question: ExamQuestion,
  jawaban: StudentAnswers,
  nodes: FlowNode[],
  edges: FlowEdge[]
): {
  nilaiOtomatis: number;
  komponenNilai: ScoreComponent[];
  interpretasi: ScoreInterpretation;
} {
  const fullBkText = `${jawaban.dekomposisi} ${jawaban.abstraksiParameter} ${jawaban.logikaPercabangan}`;
  const fullLdText = `${jawaban.sumberRujukan} ${jawaban.verifikasiKredibilitas} ${jawaban.keamananEtikaData}`;
  const allFlowText = nodes.map((n) => n.label).join(" ") + " " + edges.map((e) => e.label).join(" ");
  const combinedAll = `${fullBkText} ${fullLdText} ${allFlowText}`;

  // 1. Ketepatan Konsep APHPI & Parameter Mutu (30%)
  const aphpiKeywords = question.kataKunciPenilaian.aphpi || [];
  const aphpiHit = countKeywordHits(combinedAll, aphpiKeywords);
  const hasNumericUnit = /(\d+(?:[.,]\d+)?\s*(?:°c|c|ph|ppm|menit|jam|%|kg|gr|gram|skor))|([≤≥<>]\s*\d+)/i.test(
    jawaban.abstraksiParameter + " " + jawaban.logikaPercabangan
  );
  const dekompLen = jawaban.dekomposisi.trim().length;
  const abstrakLen = jawaban.abstraksiParameter.trim().length;

  let scoreAphpi = 30;
  if (aphpiKeywords.length > 0) {
    scoreAphpi += Math.min(40, Math.round((aphpiHit.hits / Math.min(aphpiKeywords.length, 5)) * 40));
  } else {
    scoreAphpi += 35;
  }
  if (hasNumericUnit) scoreAphpi += 15;
  if (dekompLen >= 25) scoreAphpi += 8;
  if (abstrakLen >= 18) scoreAphpi += 7;
  scoreAphpi = clamp(scoreAphpi, 10, 100);
  if (!jawaban.dekomposisi.trim() && !jawaban.abstraksiParameter.trim()) {
    scoreAphpi = 0;
  }

  // 2. Logika Berpikir Komputasional & Alur Flowchart (30%)
  const hasStart = nodes.some((n) => n.type === "start");
  const hasEnd = nodes.some((n) => n.type === "end");
  const processCount = nodes.filter((n) => n.type === "process").length;
  const decisionNodes = nodes.filter((n) => n.type === "decision");
  const hasIo = nodes.some((n) => n.type === "io");

  // Check if at least one decision node has >= 2 outgoing edges (Ya / Tidak)
  let decisionWithTwoBranches = false;
  let hasYaTidakLabel = false;
  for (const d of decisionNodes) {
    const outgoing = edges.filter((e) => e.from === d.id);
    if (outgoing.length >= 2) {
      decisionWithTwoBranches = true;
    }
    const labels = outgoing.map((e) => e.label.toLowerCase());
    if (labels.some((l) => l.includes("ya") || l.includes("sesuai") || l.includes("lolos") || l.includes("segar")) &&
        labels.some((l) => l.includes("tidak") || l.includes("gagal") || l.includes("tolak") || l.includes("busuk"))) {
      hasYaTidakLabel = true;
    }
  }

  // BFS reachability from start node
  let reachableCount = 0;
  const startNode = nodes.find((n) => n.type === "start");
  if (startNode) {
    const visited = new Set<string>([startNode.id]);
    const queue = [startNode.id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const e of edges) {
        if (e.from === curr && !visited.has(e.to)) {
          visited.add(e.to);
          queue.push(e.to);
        }
      }
    }
    reachableCount = visited.size;
  }

  const reachRatio = nodes.length > 0 ? reachableCount / nodes.length : 0;
  const bkTextReady = jawaban.logikaPercabangan.trim().length >= 20;
  const bkKeywordHit = countKeywordHits(fullBkText + " " + allFlowText, question.kataKunciPenilaian.bkLogika || []);

  let scoreBk = 0;
  if (nodes.length > 0) {
    if (hasStart) scoreBk += 14;
    if (hasEnd) scoreBk += 14;
    if (processCount >= 2) scoreBk += 14;
    else if (processCount === 1) scoreBk += 8;
    if (decisionNodes.length >= 1) scoreBk += 14;
    if (hasIo) scoreBk += 4;
    if (decisionWithTwoBranches) scoreBk += 14;
    if (hasYaTidakLabel) scoreBk += 8;
    scoreBk += Math.round(reachRatio * 8);
  }
  if (bkTextReady) scoreBk += 6;
  if (bkKeywordHit.hits >= 2) scoreBk += 4;
  scoreBk = clamp(scoreBk, 0, 100);

  // 3. Literasi Digital — Verifikasi Sumber, Integritas Data & Etika (25%)
  const ldKeywords = question.kataKunciPenilaian.literasiDigital || [];
  const ldHit = countKeywordHits(fullLdText, ldKeywords);
  const hasStandardPattern = /(sni|kkp|bpom|iso|haccp|codex|permen|bsn|panduan|modul)/i.test(jawaban.sumberRujukan);
  const hasCredibilityCriteria = /(resmi|go\.id|pemerintah|asli|tahun|buku|guru|sekolah|valid|situs|web|terbaru)/i.test(
    jawaban.verifikasiKredibilitas
  );
  const hasIntegrityEthics = /(jujur|fakta|benar|catat|log|tanggal|ubah|manipulasi|sumber|kutip|sitasi|aman|nama)/i.test(
    jawaban.keamananEtikaData
  );

  let scoreLd = 0;
  if (jawaban.sumberRujukan.trim().length >= 10) scoreLd += 18;
  if (hasStandardPattern) scoreLd += 18;
  if (jawaban.verifikasiKredibilitas.trim().length >= 15) scoreLd += 14;
  if (hasCredibilityCriteria) scoreLd += 16;
  if (jawaban.keamananEtikaData.trim().length >= 15) scoreLd += 14;
  if (hasIntegrityEthics) scoreLd += 12;
  if (ldHit.hits >= 1) scoreLd += 8;
  scoreLd = clamp(scoreLd, 0, 100);

  // 4. Keterapihan & Keterbacaan Flowchart (15%)
  let scoreNeat = 0;
  if (nodes.length >= 4) {
    const labeledNodes = nodes.filter((n) => n.label.trim().length >= 4).length;
    const labelRatio = labeledNodes / nodes.length;
    scoreNeat += Math.round(labelRatio * 35);

    // Connectivity: nodes appearing in at least one edge
    const connectedIds = new Set<string>();
    edges.forEach((e) => {
      connectedIds.add(e.from);
      connectedIds.add(e.to);
    });
    const connectedRatio = connectedIds.size / nodes.length;
    scoreNeat += Math.round(connectedRatio * 35);

    // Non-overlapping node check
    let overlapCount = 0;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = Math.abs(nodes[i].x - nodes[j].x);
        const dy = Math.abs(nodes[i].y - nodes[j].y);
        if (dx < 95 && dy < 45) overlapCount++;
      }
    }
    scoreNeat += overlapCount === 0 ? 20 : Math.max(5, 20 - overlapCount * 5);

    const labeledEdges = edges.filter((e) => e.label.trim().length > 0).length;
    if (labeledEdges >= 2) scoreNeat += 10;
    else if (labeledEdges === 1) scoreNeat += 5;
  } else if (nodes.length > 0) {
    scoreNeat = 25;
  }
  scoreNeat = clamp(scoreNeat, 0, 100);

  const komponenNilai: ScoreComponent[] = [
    {
      nama: "Ketepatan Konsep APHPI & Parameter Mutu",
      bobot: 30,
      skorMentah: scoreAphpi,
      skorTerbobot: Number(((scoreAphpi * 30) / 100).toFixed(1)),
      catatan:
        aphpiHit.matched.length > 0
          ? `Mencakup konsep kunci: ${aphpiHit.matched.slice(0, 5).join(", ")}${hasNumericUnit ? " beserta nilai/satuan terukur" : ""}.`
          : "Konsep teknis APHPI dan satuan parameter kritis perlu diperjelas.",
    },
    {
      nama: "Logika Berpikir Komputasional & Alur Flowchart",
      bobot: 30,
      skorMentah: scoreBk,
      skorTerbobot: Number(((scoreBk * 30) / 100).toFixed(1)),
      catatan: `Terdeteksi ${nodes.length} simbol (${decisionNodes.length} keputusan) dan ${edges.length} panah alur${decisionWithTwoBranches ? " dengan cabang Ya/Tidak aktif" : ""}.`,
    },
    {
      nama: "Literasi Digital (Verifikasi, Integritas & Etika)",
      bobot: 25,
      skorMentah: scoreLd,
      skorTerbobot: Number(((scoreLd * 25) / 100).toFixed(1)),
      catatan:
        hasStandardPattern && hasIntegrityEthics
          ? "Menyebutkan standar resmi APHPI serta prinsip integritas data dan sitasi."
          : "Perlu melengkapi nama standar resmi (SNI/KKP/BPOM) dan tata cara menjaga integritas data digital.",
    },
    {
      nama: "Keterapihan & Keterbacaan Flowchart",
      bobot: 15,
      skorMentah: scoreNeat,
      skorTerbobot: Number(((scoreNeat * 15) / 100).toFixed(1)),
      catatan:
        scoreNeat >= 80
          ? "Simbol tersusun rapi, tidak bertumpuk, dan label alur terbaca jelas."
          : "Periksa jarak antar-simbol dan pastikan semua node terhubung dengan panah berlabel jelas.",
    },
  ];

  const totalScore = Math.round(
    komponenNilai.reduce((acc, k) => acc + k.skorTerbobot, 0)
  );

  // Build rich Interpretation
  let level: AchievementLevel = "Perlu Bimbingan";
  if (totalScore >= 85) level = "Sangat Baik / Mahir";
  else if (totalScore >= 70) level = "Baik / Cakap";
  else if (totalScore >= 55) level = "Cukup / Berkembang";

  const kekuatanUtama: string[] = [];
  const areaPerbaikan: string[] = [];

  if (scoreAphpi >= 75) {
    kekuatanUtama.push(
      `Penguasaan konsep mutu APHPI sangat baik${hasNumericUnit ? " dengan pencantuman angka batas kritis dan satuan baku" : ""}.`
    );
  } else {
    areaPerbaikan.push(
      "Lengkapi parameter mutu spesifik dengan angka & satuan terukur (misalnya suhu °C, pH, ppm, waktu) pada bagian Abstraksi."
    );
  }

  if (scoreBk >= 75) {
    kekuatanUtama.push(
      "Alur logika Berpikir Komputasional tersusun runtut dari Mulai hingga Selesai disertai percabangan keputusan."
    );
  } else {
    if (!hasStart || !hasEnd) {
      areaPerbaikan.push("Pastikan diagram memiliki simbol Mulai dan Selesai yang terhubung utuh.");
    }
    if (!decisionWithTwoBranches || !hasYaTidakLabel) {
      areaPerbaikan.push(
        "Simbol Keputusan (Diamond) harus memiliki minimal 2 cabang keluar berlabel 'Ya' dan 'Tidak' beserta jalur tindakan korektif."
      );
    }
  }

  if (scoreLd >= 75) {
    kekuatanUtama.push(
      "Kesadaran Literasi Digital kuat: rujukan standar resmi jelas, kredibilitas diverifikasi, dan integritas pencatatan diperhatikan."
    );
  } else {
    if (!hasStandardPattern) {
      areaPerbaikan.push("Sebutkan nomor atau nama standar resmi industri perikanan (SNI, KKP, BPOM, atau Codex).");
    }
    if (!hasCredibilityCriteria) {
      areaPerbaikan.push(
        "Jelaskan cara memverifikasi keabsahan sumber (misalnya cek domain resmi .go.id, tahun terbit terbaru, dan lembaga penerbit)."
      );
    }
    if (!hasIntegrityEthics) {
      areaPerbaikan.push(
        "Tambahkan penjelasan keamanan/integritas data lot (timestamp, tidak mengubah log sepihak, kontrol akses) dan etika sitasi."
      );
    }
  }

  if (scoreNeat >= 80) {
    kekuatanUtama.push("Tata letak flowchart bersih, simetris, dan label simbol mudah dibaca penguji.");
  } else {
    areaPerbaikan.push("Gunakan tombol 'Rapikan Otomatis' dan pastikan tidak ada simbol yang terputus dari alur utama.");
  }

  if (kekuatanUtama.length === 0) {
    kekuatanUtama.push("Siswa telah memulai pengisian lembar kerja analisis dan menyusun elemen dasar proses.");
  }
  if (areaPerbaikan.length === 0) {
    areaPerbaikan.push("Pertahankan ketelitian teknis dan lakukan uji silang dengan skenario penyimpangan ganda.");
  }

  const ringkasanMap: Record<AchievementLevel, string> = {
    "Sangat Baik / Mahir":
      "Siswa mampu mengintegrasikan analisis Berpikir Komputasional, standar pengendalian mutu APHPI, flowchart percabangan logis, serta etika & verifikasi Literasi Digital secara komprehensif.",
    "Baik / Cakap":
      "Siswa memahami alur proses APHPI dan logika percabangan flowchart dengan baik, namun beberapa detail parameter kritis atau verifikasi literasi digital masih dapat dipertajam.",
    "Cukup / Berkembang":
      "Siswa memahami gambaran umum proses pengolahan ikan, tetapi struktur percabangan keputusan, batas kritis terukur, atau kaidah verifikasi digital masih belum lengkap.",
    "Perlu Bimbingan":
      "Siswa masih memerlukan pendampingan dalam memecah tahapan proses (dekomposisi), menyusun simbol keputusan Ya/Tidak pada flowchart, dan menuliskan rujukan standar APHPI yang sahih.",
  };

  const rekomendasiSiswa =
    totalScore >= 85
      ? "Siap melanjutkan ke studi kasus HACCP multi-CCP dan simulasi audit traceability ekspor."
      : totalScore >= 70
        ? "Periksa kembali poin perbaikan di atas, terutama konsistensi label 'Ya/Tidak' pada cabang korektif dan penulisan sumber SNI lengkap."
        : "Pelajari ulang simbol standar flowchart (Mulai, Proses, Keputusan, Input/Output) dan cocokkan setiap batas kritis dengan SOP resmi APHPI.";

  const saranPembinaanGuru =
    totalScore >= 85
      ? "Berikan tantangan lanjutan berupa skenario kegagalan ganda (misal kenaikan suhu disertai kerusakan segel kemasan)."
      : totalScore >= 70
        ? "Lakukan review singkat pada bagian integritas data digital dan ketepatan tindakan korektif bila terjadi penyimpangan."
        : "Berikan bimbingan terbimbing (scaffolding) menggunakan kerangka flowchart dasar sebelum siswa mengisi studi kasus mandiri.";

  return {
    nilaiOtomatis: totalScore,
    komponenNilai,
    interpretasi: {
      level,
      ringkasan: ringkasanMap[level],
      kekuatanUtama,
      areaPerbaikan,
      rekomendasiSiswa,
      saranPembinaanGuru,
    },
  };
}
