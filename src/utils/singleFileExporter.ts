import { SCHOOL_INFO } from "../data/defaultData";
import { ExamQuestion, StudentSubmission, UserAccount } from "../types";

export function buildStandaloneSingleFileHtml(
  initialUsers: UserAccount[],
  initialQuestions: ExamQuestion[],
  initialSubmissions: StudentSubmission[],
  logoDataUrl?: string
): string {
  const safeData = JSON.stringify({
    users: initialUsers,
    questions: initialQuestions,
    submissions: initialSubmissions,
    school: {
      nama: SCHOOL_INFO.nama,
      program: SCHOOL_INFO.program,
      alamat: SCHOOL_INFO.alamat,
      tahunAjaran: "2025/2026",
      logoUrl: logoDataUrl || SCHOOL_INFO.logoUrl,
    },
  }).replace(/<\/script>/gi, "<\\/script>");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Ujian Praktik KKA APHPI — ${SCHOOL_INFO.nama} (Versi Satu File)</title>
<style>
  :root {
    --bg: #F4F8FB; --card: #FFFFFF; --border: #DCE7F0; --text: #0F2337;
    --muted: #64748B; --primary: #0369A1; --primary-hover: #075985;
    --success: #059669; --warn: #D97706; --danger: #E11D48;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); padding-bottom: 76px; }
  header { position: sticky; top: 0; z-index: 30; height: 52px; background: rgba(255,255,255,0.95); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
  .brand { font-weight: 700; font-size: 14px; color: var(--text); white-space: nowrap; display: inline-flex; align-items: center; gap: 8px; }
  .brand img { width: 28px; height: 28px; object-fit: contain; }
  .container { max-width: 1120px; margin: 0 auto; padding: 20px 16px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 18px; margin-bottom: 16px; }
  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
  h1, h2, h3 { margin-top: 0; color: var(--text); }
  label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; color: #334155; }
  input, textarea, select { width: 100%; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; font-size: 13px; background: #F8FBFD; color: var(--text); font-family: inherit; }
  .btn { min-height: 40px; padding: 8px 14px; border-radius: 10px; border: 1px solid var(--border); background: #F4F8FB; color: var(--text); font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
  .btn-primary { background: var(--primary); color: #fff; border-color: var(--primary); }
  .btn-success { background: var(--success); color: #fff; border-color: var(--success); }
  .btn-danger { background: #FFF1F2; color: #9F1239; border-color: #FECDD3; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .between { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
  .muted { color: var(--muted); font-size: 12px; }
  .bottom-nav { position: fixed; bottom: 0; left: 0; right: 0; height: 58px; background: rgba(255,255,255,0.96); border-top: 1px solid var(--border); display: grid; grid-template-columns: repeat(4, 1fr); z-index: 40; }
  .nav-btn { border: none; background: transparent; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 11px; color: var(--muted); font-weight: 500; position: relative; }
  .nav-btn.active { color: var(--primary); font-weight: 700; }
  .nav-btn.active::before { content: ''; position: absolute; top: 0; width: 38px; height: 2px; background: var(--primary); border-radius: 2px; }
  .canvas-wrap { border: 1px solid var(--border); border-radius: 14px; overflow-x: auto; background-color: #FAFDFE; background-image: linear-gradient(to right, rgba(14,116,144,.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,116,144,.08) 1px, transparent 1px); background-size: 24px 24px; }
  svg { width: 100%; min-width: 680px; height: 500px; display: block; user-select: none; touch-action: none; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #E2E8F0; text-align: left; }
  .letterhead { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0F2337; padding-bottom: 12px; margin-bottom: 14px; gap: 12px; }
  .letterhead img { width: 56px; height: 56px; object-fit: contain; }
  @media print {
    .no-print, .bottom-nav, header { display: none !important; }
    body { background: #fff; padding: 0; }
    .card { border: 1px solid #CBD5E1; break-inside: avoid; }
  }
</style>
</head>
<body>
<header id="app-header" style="display:none">
  <span class="brand">
    <img src="${logoDataUrl || SCHOOL_INFO.logoUrl}" alt="Logo" onerror="this.style.display='none'" />
    <span>KKA · APHPI · ${SCHOOL_INFO.nama}</span>
  </span>
  <div class="row">
    <span id="header-user" class="muted"></span>
    <button class="btn" onclick="logout()">Keluar</button>
  </div>
</header>

<main id="app" class="container"></main>
<nav id="bottom-nav" class="bottom-nav" style="display:none"></nav>

<script>
(function() {
  const SEED = ${safeData};
  const K_USERS = 'kka_sf_users_v2';
  const K_QS = 'kka_sf_questions_v2';
  const K_SUBS = 'kka_sf_submissions_v2';

  function load(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  if (!localStorage.getItem(K_USERS)) save(K_USERS, SEED.users);
  if (!localStorage.getItem(K_QS)) save(K_QS, SEED.questions);
  if (!localStorage.getItem(K_SUBS)) save(K_SUBS, SEED.submissions);

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let state = {
    user: null,
    loginRole: 'siswa',
    loginClass: 'X APHPi 1',
    loginSearch: '',
    loginErr: '',
    notice: '',
    tab: 'soal',
    selectedNodeId: null,
    connectMode: false,
    connectFrom: null,
    nodes: [],
    edges: [],
    answers: { dekomposisi: '', abstraksiParameter: '', logikaPercabangan: '', sumberRujukan: '', verifikasiKredibilitas: '', keamananEtikaData: '' },
    showGuide: false
  };

  function getActiveQuestion() {
    const qs = load(K_QS, []);
    return qs.find(q => q.aktif) || qs[0];
  }

  function loadStarterFlow() {
    const q = getActiveQuestion();
    const title = q ? q.judulKasus.slice(0, 28) : 'Proses APHPI';
    state.nodes = [
      { id: 'n1', type: 'start', label: 'Mulai', x: 270, y: 30, color: 'emerald' },
      { id: 'n2', type: 'io', label: 'Input: ' + title, x: 240, y: 120, color: 'sky' },
      { id: 'n3', type: 'process', label: 'Cek Suhu & Kondisi Ikan', x: 240, y: 210, color: 'sky' },
      { id: 'n4', type: 'decision', label: 'Suhu <= 4 C & Segar?', x: 240, y: 305, color: 'amber' },
      { id: 'n5', type: 'process', label: 'Lanjut Proses / Simpan', x: 70, y: 410, color: 'emerald' },
      { id: 'n6', type: 'process', label: 'Tambah Es / Tolak', x: 420, y: 410, color: 'rose' },
      { id: 'n7', type: 'end', label: 'Selesai', x: 270, y: 500, color: 'slate' }
    ];
    state.edges = [
      { id: 'e1', from: 'n1', to: 'n2', label: '' },
      { id: 'e2', from: 'n2', to: 'n3', label: '' },
      { id: 'e3', from: 'n3', to: 'n4', label: '' },
      { id: 'e4', from: 'n4', to: 'n5', label: 'Ya' },
      { id: 'e5', from: 'n4', to: 'n6', label: 'Tidak' },
      { id: 'e6', from: 'n5', to: 'n7', label: '' },
      { id: 'e7', from: 'n6', to: 'n7', label: '' }
    ];
  }

  function evaluateCurrent() {
    const a = state.answers;
    const hasNum = /\\d+\\s*(°c|c|ph|ppm|menit|%|skor)/i.test(a.abstraksiParameter + ' ' + a.logikaPercabangan);
    const hasStart = state.nodes.some(n => n.type === 'start');
    const hasEnd = state.nodes.some(n => n.type === 'end');
    const hasDec = state.nodes.some(n => n.type === 'decision');
    const sAphpi = Math.min(100, (a.dekomposisi.length >= 15 ? 40 : 15) + (a.abstraksiParameter.length >= 12 ? 35 : 15) + (hasNum ? 25 : 10));
    const sBk = Math.min(100, (hasStart ? 20 : 0) + (hasEnd ? 20 : 0) + (hasDec ? 25 : 0) + (state.edges.length >= 4 ? 20 : 5) + (a.logikaPercabangan.length >= 15 ? 15 : 0));
    const sLd = Math.min(100, (/(sni|kkp|bpom|bsn|panduan)/i.test(a.sumberRujukan) ? 40 : 15) + (a.verifikasiKredibilitas.length >= 12 ? 30 : 10) + (a.keamananEtikaData.length >= 12 ? 30 : 10));
    const sNeat = state.nodes.length >= 4 && state.edges.length >= 3 ? 88 : 45;
    const total = Math.round(sAphpi * 0.3 + sBk * 0.3 + sLd * 0.25 + sNeat * 0.15);
    const level = total >= 85 ? 'Sangat Baik / Mahir' : total >= 70 ? 'Baik / Cakap' : total >= 55 ? 'Cukup / Berkembang' : 'Perlu Bimbingan';
    return {
      total,
      level,
      komponenNilai: [
        { nama: 'Ketepatan Konsep APHPI & Parameter Mutu', bobot: 30, skorMentah: sAphpi, skorTerbobot: +(sAphpi*0.3).toFixed(1), catatan: 'Evaluasi langkah kerja & angka batas suhu/mutu.' },
        { nama: 'Logika Berpikir Komputasional & Flowchart', bobot: 30, skorMentah: sBk, skorTerbobot: +(sBk*0.3).toFixed(1), catatan: 'Evaluasi struktur simbol & cabang Ya/Tidak.' },
        { nama: 'Literasi Digital (Verifikasi & Kejujuran Data)', bobot: 25, skorMentah: sLd, skorTerbobot: +(sLd*0.25).toFixed(1), catatan: 'Evaluasi rujukan SNI/KKP/BPOM & kejujuran data.' },
        { nama: 'Keterapihan & Keterbacaan Flowchart', bobot: 15, skorMentah: sNeat, skorTerbobot: +(sNeat*0.15).toFixed(1), catatan: 'Evaluasi label simbol dan keterhubungan alur.' }
      ],
      interpretasi: {
        level,
        ringkasan: total >= 70 ? 'Kompetensi Berpikir Komputasional, Flowchart APHPI, dan Literasi Digital sudah baik.' : 'Perlu melengkapi angka suhu/mutu, cabang Ya/Tidak, atau sumber resmi.',
        kekuatanUtama: ['Mengikuti struktur lembar kerja KKA APHPI Kelas X.'],
        areaPerbaikan: total >= 85 ? ['Pertahankan ketelitian saat praktik di ruang pengolahan.'] : ['Pastikan batas suhu (°C) dan cabang Ya/Tidak terhubung lengkap.'],
        rekomendasiSiswa: 'Tinjau kembali kesesuaian standar SNI pada jawaban Anda.',
        saranPembinaanGuru: 'Berikan umpan balik sederhana pada titik keputusan Ya/Tidak.'
      }
    };
  }

  window.setLoginRole = function(r) { state.loginRole = r; state.loginErr = ''; render(); };
  window.setLoginClass = function(c) { state.loginClass = c; state.loginSearch = ''; state.loginErr = ''; render(); };
  window.setLoginSearch = function(v) { state.loginSearch = v; render(); };
  window.pickStudentUser = function(id) {
    const users = load(K_USERS, []);
    const u = users.find(x => x.id === id);
    if (u && document.getElementById('sf-user')) {
      document.getElementById('sf-user').value = (u.nisNip && u.nisNip !== '-') ? u.nisNip : u.email;
    }
  };

  window.doLogin = function(ev) {
    ev.preventDefault();
    const idn = document.getElementById('sf-user').value.trim().toLowerCase();
    const pass = document.getElementById('sf-pass').value;
    if (!idn || !pass) {
      state.loginErr = 'Masukkan User dan Kata Sandi terlebih dahulu.';
      render();
      return;
    }
    const users = load(K_USERS, []);
    const u = users.find(x => {
      const em = x.email.toLowerCase();
      const un = em.split('@')[0] || '';
      const nis = (x.nisNip || '').trim().toLowerCase();
      const nm = x.nama.trim().toLowerCase();
      return x.aktif && (em === idn || un === idn || (nis && nis !== '-' && nis === idn) || nm === idn);
    });
    if (!u || (u.password || '123') !== pass) {
      state.loginErr = 'User atau kata sandi tidak sesuai.';
      render();
      return;
    }
    state.loginErr = '';
    state.notice = '';
    state.user = u;
    state.tab = u.role === 'siswa' ? 'soal' : u.role === 'guru' ? 'ai_soal' : 'dashboard';
    render();
  };

  window.logout = function() { state.user = null; state.loginErr = ''; state.notice = ''; render(); };
  window.setTab = function(t) { state.tab = t; state.notice = ''; render(); };
  window.toggleGuide = function() { state.showGuide = !state.showGuide; render(); };

  window.addFlowNode = function(type) {
    const lbls = { start: 'Mulai', process: 'Proses Baru', decision: 'Kondisi Ya/Tidak?', io: 'Input/Output Data', end: 'Selesai' };
    const cols = { start: 'emerald', process: 'sky', decision: 'amber', io: 'sky', end: 'slate' };
    state.nodes.push({ id: 'n' + Date.now(), type, label: lbls[type], x: 120 + (state.nodes.length % 3) * 190, y: 40 + Math.floor(state.nodes.length / 3) * 100, color: cols[type] });
    render();
  };

  window.toggleConnect = function() { state.connectMode = !state.connectMode; state.connectFrom = null; render(); };
  window.resetStarter = function() { loadStarterFlow(); render(); };
  window.buildFromAnswers = function() {
    const a = state.answers;
    const rawSteps = (a.dekomposisi || '').replace(/(\\d+\\s*[.)])/g, '\\n$1').split(/[\\n;]+/).map(s => s.replace(/^\\s*(?:[-•*]|\\d+\\s*[.)\\]])\\s*/, '').trim()).filter(s => s.length >= 4);
    const p1 = (rawSteps[0] || 'Cek Suhu & Kesegaran').slice(0, 36);
    const inp = a.abstraksiParameter ? ('Cek: ' + a.abstraksiParameter.trim().slice(0, 32)) : 'Input Data Soal';
    const condMatch = (a.logikaPercabangan || '').match(/(?:jika|apabila|kalau)\\s+(.+?)(?:\\s*(?:maka|\\(ya\\)|:|,))/i);
    const dec = condMatch ? (condMatch[1].trim().slice(0, 28) + '?') : 'Sesuai Standar?';
    state.nodes = [
      { id: 'n1', type: 'start', label: 'Mulai', x: 270, y: 24, color: 'emerald' },
      { id: 'n2', type: 'io', label: inp, x: 240, y: 108, color: 'sky' },
      { id: 'n3', type: 'process', label: p1, x: 240, y: 194, color: 'sky' },
      { id: 'n4', type: 'decision', label: dec, x: 240, y: 286, color: 'amber' },
      { id: 'n5', type: 'process', label: 'Ya: Lanjut Proses', x: 70, y: 392, color: 'emerald' },
      { id: 'n6', type: 'process', label: 'Tidak: Perbaiki/Tolak', x: 420, y: 392, color: 'rose' },
      { id: 'n7', type: 'end', label: 'Selesai', x: 270, y: 492, color: 'slate' }
    ];
    state.edges = [
      { id: 'e1', from: 'n1', to: 'n2', label: '' },
      { id: 'e2', from: 'n2', to: 'n3', label: '' },
      { id: 'e3', from: 'n3', to: 'n4', label: '' },
      { id: 'e4', from: 'n4', to: 'n5', label: 'Ya' },
      { id: 'e5', from: 'n4', to: 'n6', label: 'Tidak' },
      { id: 'e6', from: 'n5', to: 'n7', label: '' },
      { id: 'e7', from: 'n6', to: 'n7', label: '' }
    ];
    render();
  };
  window.submitExam = function() {
    const q = getActiveQuestion();
    const res = evaluateCurrent();
    const subs = load(K_SUBS, []);
    const sub = {
      id: 'sub-' + state.user.id + '-' + q.id,
      questionId: q.id,
      judulKasus: q.judulKasus,
      siswaId: state.user.id,
      siswaUid: state.user.uid || state.user.id,
      siswaNama: state.user.nama,
      siswaEmail: state.user.email,
      siswaKelas: state.user.kelas || 'X APHPi 1',
      siswaNis: state.user.nisNip || '-',
      jawaban: Object.assign({}, state.answers),
      flowchart: { nodes: state.nodes, edges: state.edges },
      nilaiOtomatis: res.total,
      nilaiAkhir: res.total,
      komponenNilai: res.komponenNilai,
      interpretasi: res.interpretasi,
      waktuKirim: new Date().toISOString()
    };
    const idx = subs.findIndex(s => s.id === sub.id);
    if (idx >= 0) subs[idx] = sub; else subs.unshift(sub);
    save(K_SUBS, subs);
    state.tab = 'nilai';
    render();
  };

  window.generateOfflineQ = function() {
    const txt = document.getElementById('sf-topic').value.trim();
    if (txt.length < 10) {
      state.notice = 'Masukkan teks tema/SOP minimal 10 karakter terlebih dahulu.';
      render();
      return;
    }
    const qs = load(K_QS, []);
    qs.forEach(q => q.aktif = false);
    qs.unshift({
      id: 'soal-' + Date.now(),
      judulKasus: 'Kasus APHPI: ' + txt.slice(0, 48),
      kategori: 'Kasus Guru (Single-File)',
      deskripsiMasalah: txt,
      kondisiAwal: ['Suhu pusat sesuai standar SNI', 'Data batch tercatat pada log digital'],
      targetFlowchart: { langkahUtama: ['Mulai', 'Periksa Parameter', 'Keputusan Ya/Tidak', 'Selesai'], titikKeputusan: ['Apakah memenuhi standar?'], jalurPenyimpangan: ['Karantina / tindakan korektif'] },
      fokusLiterasiDigital: { standarRujukan: ['SNI Perikanan / KKP / BPOM'], verifikasiKredibilitas: 'Cek domain resmi .go.id', keamananIntegritasData: 'Log digital dengan timestamp & sitasi resmi' },
      kataKunciPenilaian: { aphpi: ['suhu', 'mutu'], bkLogika: ['ya', 'tidak'], literasiDigital: ['sni'] },
      dibuatOleh: state.user.nama,
      dibuatPada: new Date().toISOString(),
      aktif: true,
      generatorMode: 'bawaan'
    });
    save(K_QS, qs);
    state.notice = 'Soal baru berhasil dibuat dan diaktifkan untuk siswa!';
    render();
  };

  function letterheadHtml(subTitle) {
    return '<div class="letterhead"><div class="row"><img src="' + esc(SEED.school.logoUrl) + '" alt="Logo" onerror="this.style.display=\\'none\\'" /><div><div style="font-size:11px;font-weight:700;color:var(--primary)">PEMERINTAH PROVINSI JAWA TIMUR · DINAS PENDIDIKAN</div><div style="font-size:17px;font-weight:800">' + esc(SEED.school.nama) + '</div><div style="font-size:11px;color:var(--muted)">' + esc(SEED.school.program) + ' · ' + esc(SEED.school.alamat) + '</div></div></div><div style="text-align:right"><div style="font-size:12px;font-weight:700">' + esc(subTitle) + '</div><div style="font-size:11px;color:var(--muted)">TA ' + esc(SEED.school.tahunAjaran) + '</div></div></div>';
  }

  function renderNav() {
    const nav = document.getElementById('bottom-nav');
    if (!state.user) { nav.style.display = 'none'; return; }
    nav.style.display = 'grid';
    const items = {
      siswa: [['soal','Soal & BK/LD'],['flowchart','Flowchart'],['nilai','Nilai & Hasil'],['profil','Profil']],
      guru: [['ai_soal','Upload & Soal'],['bank_soal','Bank Soal'],['rekap','Rekap Nilai'],['profil','Profil']],
      admin: [['dashboard','Dashboard'],['pengguna','Pengguna'],['firebase_soal','Firebase & Soal'],['rekap','Rekap']]
    }[state.user.role];
    nav.innerHTML = items.map(([id, lbl]) => '<button class="nav-btn ' + (state.tab===id?'active':'') + '" onclick="setTab(\\''+id+'\\')"><span>'+lbl+'</span></button>').join('');
  }

  function render() {
    const app = document.getElementById('app');
    const hdr = document.getElementById('app-header');
    renderNav();
    if (!state.user) {
      hdr.style.display = 'none';
      const users = load(K_USERS, []);
      const filteredStudents = users.filter(u => u.role === 'siswa' && u.kelas === state.loginClass && (!state.loginSearch || u.nama.toLowerCase().includes(state.loginSearch.toLowerCase())));
      const roleBtns = ['siswa','guru','admin'].map(r => '<button type="button" class="btn '+(state.loginRole===r?'btn-primary':'')+'" style="flex:1;justify-content:center" onclick="setLoginRole(\\''+r+'\\')">'+r.toUpperCase()+'</button>').join('');
      let finderHtml = '';
      if (state.loginRole === 'siswa') {
        const clsBtns = ['X APHPi 1','X APHPi 2'].map(c => '<button type="button" class="btn '+(state.loginClass===c?'btn-primary':'')+'" style="flex:1;justify-content:center" onclick="setLoginClass(\\''+c+'\\')">'+c+'</button>').join('');
        const opts = '<option value="">-- Pilih nama untuk isi kolom User --</option>' + filteredStudents.map(s => '<option value="'+esc(s.id)+'">'+esc(s.nisNip)+' — '+esc(s.nama)+'</option>').join('');
        finderHtml = '<div style="background:#F8FBFD;border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:12px"><div class="row" style="margin-bottom:8px">'+clsBtns+'</div><select onchange="pickStudentUser(this.value)">'+opts+'</select></div>';
      }
      const defPlaceholder = state.loginRole === 'siswa' ? 'Contoh: X1-01 atau nama lengkap' : state.loginRole === 'guru' ? 'guru atau guru@aphpi.sch.id' : 'admin atau admin@aphpi.sch.id';
      const errBanner = state.loginErr ? '<div style="background:#FFF1F2;border:1px solid #FECDD3;color:#9F1239;border-radius:10px;padding:10px 12px;font-size:12px;margin-bottom:12px">'+esc(state.loginErr)+'</div>' : '';
      const formHtml = finderHtml + '<form onsubmit="doLogin(event)" novalidate><label>User (NIS / Username / Nama / Email)</label><input id="sf-user" type="text" placeholder="'+defPlaceholder+'" required style="margin-bottom:10px" /><label>Kata Sandi (default: 123)</label><input id="sf-pass" type="password" placeholder="Masukkan kata sandi" required style="margin-bottom:14px" />'+errBanner+'<button class="btn btn-primary" style="width:100%;justify-content:center">Masuk Ruang Ujian</button></form>';
      app.innerHTML = '<div class="card" style="max-width:480px;margin:32px auto"><div class="row" style="margin-bottom:14px"><img src="'+esc(SEED.school.logoUrl)+'" alt="Logo" style="width:52px;height:52px;object-fit:contain" onerror="this.style.display=\\'none\\'" /><div><div class="muted" style="font-weight:700">'+esc(SEED.school.nama)+'</div><h2 style="margin:0">Ujian Praktik KKA APHPI</h2></div></div><div class="row" style="margin-bottom:14px">'+roleBtns+'</div>'+formHtml+'</div>';
      return;
    }
    hdr.style.display = 'flex';
    document.getElementById('header-user').textContent = state.user.nama + ' (' + (state.user.kelas || state.user.role.toUpperCase()) + ')';
    const q = getActiveQuestion();
    const subs = load(K_SUBS, []);

    if (state.user.role === 'siswa') {
      if (state.tab === 'soal') {
        const guideHtml = state.showGuide ? '<div style="background:#F4F8FB;border:1px solid var(--border);border-radius:12px;padding:12px;margin:10px 0;font-size:12px;line-height:1.6"><strong>Petunjuk Langkah Pengerjaan (Bacaan Saja — Tulis Mandiri):</strong><ol style="margin:6px 0 0;padding-left:18px"><li><b>Urutan Langkah:</b> Tulis langkah kerja singkat dari awal sampai selesai.</li><li><b>Angka & Ciri Penting:</b> Sebutkan suhu (°C), waktu, atau ciri kesegaran dari soal.</li><li><b>Aturan Ya / Tidak:</b> Tulis tindakan JIKA memenuhi (Ya) dan JIKA tidak (Tidak).</li><li><b>Literasi Digital:</b> Sebutkan standar resmi (SNI/KKP/BPOM), cara cek situs resmi .go.id, serta kejujuran mencatat data dan menulis sumber.</li></ol></div>' : '';
        app.innerHTML = '<div class="grid-2"><div class="card"><p class="muted">'+esc(q.kategori)+'</p><h2>'+esc(q.judulKasus)+'</h2><p style="font-size:13px;line-height:1.6">'+esc(q.deskripsiMasalah)+'</p><h4>Data & Kondisi Awal:</h4><ul style="font-size:13px">' + q.kondisiAwal.map(k=>'<li>'+esc(k)+'</li>').join('') + '</ul></div><div class="card"><div class="between"><h3 style="margin:0">Lembar Kerja BK & Literasi Digital</h3><button class="btn" onclick="toggleGuide()">'+(state.showGuide?'Tutup Panduan':'Panduan Langkah')+'</button></div>'+guideHtml+'<label style="margin-top:10px">1. Urutan Langkah Kerja (Dekomposisi)</label><textarea rows="3" oninput="window._ans(\\'dekomposisi\\', this.value)">'+esc(state.answers.dekomposisi)+'</textarea><label style="margin-top:8px">2. Angka & Ciri Penting yang Dicek (Abstraksi)</label><textarea rows="2" oninput="window._ans(\\'abstraksiParameter\\', this.value)">'+esc(state.answers.abstraksiParameter)+'</textarea><label style="margin-top:8px">3. Aturan Keputusan Ya / Tidak (Percabangan)</label><textarea rows="2" oninput="window._ans(\\'logikaPercabangan\\', this.value)">'+esc(state.answers.logikaPercabangan)+'</textarea><label style="margin-top:8px">4. Nama Standar / Sumber Resmi (SNI/KKP/BPOM)</label><input oninput="window._ans(\\'sumberRujukan\\', this.value)" value="'+esc(state.answers.sumberRujukan)+'" /><label style="margin-top:8px">5. Cara Memastikan Sumber Asli & Benar</label><textarea rows="2" oninput="window._ans(\\'verifikasiKredibilitas\\', this.value)">'+esc(state.answers.verifikasiKredibilitas)+'</textarea><label style="margin-top:8px">6. Menjaga Kejujuran Data & Menulis Sumber</label><textarea rows="2" oninput="window._ans(\\'keamananEtikaData\\', this.value)">'+esc(state.answers.keamananEtikaData)+'</textarea><div style="margin-top:12px"><button class="btn btn-primary" onclick="setTab(\\'flowchart\\')">Lanjut ke Flowchart</button></div></div></div>';
      } else if (state.tab === 'flowchart') {
        const colMap = { sky: ['#E0F2FE','#0284C7'], emerald: ['#D1FAE5','#059669'], amber: ['#FEF3C7','#D97706'], rose: ['#FFE4E6','#E11D48'], slate: ['#F1F5F9','#475569'] };
        const edgesSvg = state.edges.map(e => {
          const a = state.nodes.find(n=>n.id===e.from), b = state.nodes.find(n=>n.id===e.to);
          if(!a||!b) return '';
          const dx = (b.x+90) - (a.x+90), dy = (b.y+29) - (a.y+29);
          let sx = a.x+90, sy = a.y+29, ex = b.x+90, ey = b.y+29;
          if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
            if (dy >= 0) { sy = a.y+58; ey = b.y-3; } else { sy = a.y; ey = b.y+61; }
          } else {
            if (dx >= 0) { sx = a.x+180; ex = b.x-3; } else { sx = a.x; ex = b.x+183; }
          }
          return '<line x1="'+sx+'" y1="'+sy+'" x2="'+ex+'" y2="'+ey+'" stroke="#1E293B" stroke-width="2.2" marker-end="url(#arr)" />' + (e.label ? '<text x="'+((sx+ex)/2)+'" y="'+((sy+ey)/2-4)+'" text-anchor="middle" font-size="11" font-weight="bold" fill="#0F2337">'+esc(e.label)+'</text>' : '');
        }).join('');
        const nodesSvg = state.nodes.map(n => {
          const [fill, stroke] = colMap[n.color] || colMap.sky;
          return '<g transform="translate('+n.x+','+n.y+')" onclick="window._clickNode(\\''+esc(n.id)+'\\')" style="cursor:pointer"><rect width="180" height="58" rx="'+(n.type==='start'||n.type==='end'?29:8)+'" fill="'+fill+'" stroke="'+(state.selectedNodeId===n.id?'#0F2337':stroke)+'" stroke-width="2" /><text x="90" y="33" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F2337">'+esc(n.label.slice(0,26))+'</text></g>';
        }).join('');
        const ansGuide = '<div class="card" style="background:#F4F8FB"><div class="between"><div><h4 style="margin:0 0 4px">Pemandu Flowchart dari Jawaban Anda</h4><p class="muted" style="margin:0">Langkah Anda: <b>' + esc(state.answers.dekomposisi ? state.answers.dekomposisi.slice(0,90) : 'Belum diisi di Tab 1') + '</b> · Aturan: <b>' + esc(state.answers.logikaPercabangan ? state.answers.logikaPercabangan.slice(0,70) : 'Belum diisi') + '</b></p></div><button class="btn btn-primary" onclick="buildFromAnswers()">Susun Flowchart dari Jawaban Saya</button></div></div>';
        app.innerHTML = ansGuide + '<div class="card"><div class="between"><h3>Kanvas Flowchart Digital</h3><button class="btn btn-success" onclick="submitExam()">Selesai & Hitung Nilai</button></div><div class="row" style="margin:10px 0"><button class="btn" onclick="addFlowNode(\\'start\\')">+ Mulai</button><button class="btn" onclick="addFlowNode(\\'process\\')">+ Proses</button><button class="btn" onclick="addFlowNode(\\'decision\\')">+ Keputusan</button><button class="btn" onclick="addFlowNode(\\'io\\')">+ Input/Output</button><button class="btn" onclick="addFlowNode(\\'end\\')">+ Selesai</button><button class="btn '+(state.connectMode?'btn-primary':'')+'" onclick="toggleConnect()">'+(state.connectMode?'Klik Asal -> Tujuan':'+ Tambah Panah')+'</button><button class="btn" onclick="resetStarter()">Kerangka Awal</button></div><div class="canvas-wrap"><svg viewBox="0 0 800 580"><defs><marker id="arr" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="12" refX="11" refY="6" orient="auto"><polygon points="0 1,13 6,0 11" fill="#0F2337"/></marker></defs>'+edgesSvg+nodesSvg+'</svg></div></div>';
      } else if (state.tab === 'nilai') {
        const mine = subs.find(s => s.siswaId === state.user.id);
        if (!mine) {
          app.innerHTML = '<div class="card"><h3>Belum Ada Nilai</h3><p class="muted">Kirim ujian dari tab Flowchart terlebih dahulu.</p></div>';
        } else {
          app.innerHTML = '<div class="card">' + letterheadHtml('LAPORAN HASIL UJIAN PRAKTIK') + '<div class="between"><div><h2 style="margin-bottom:4px">'+esc(mine.judulKasus)+'</h2><p class="muted">'+esc(mine.siswaNama)+' · '+esc(mine.siswaKelas)+' · NIS: '+esc(mine.siswaNis)+'</p></div><div style="text-align:right"><div style="font-size:34px;font-weight:700;color:var(--primary)">'+esc(mine.nilaiAkhir)+'</div><div style="font-size:12px;font-weight:600;color:var(--success)">'+esc(mine.interpretasi.level)+'</div></div></div><div class="no-print" style="margin-top:10px"><button class="btn btn-primary" onclick="window.print()">Cetak / PDF A4 Lengkap</button></div></div><div class="card"><h3>Rincian Komponen & Interpretasi</h3>'+mine.komponenNilai.map(c=>'<p style="font-size:13px"><strong>'+esc(c.nama)+' ('+c.bobot+'%):</strong> '+c.skorMentah+'/100 — '+esc(c.catatan)+'</p>').join('')+'<p style="font-size:13px;margin-top:10px"><strong>Interpretasi:</strong> '+esc(mine.interpretasi.ringkasan)+'</p><p style="font-size:12px"><strong>Rekomendasi:</strong> '+esc(mine.interpretasi.rekomendasiSiswa)+'</p></div><div class="card"><h3>Lampiran Jawaban Tertulis</h3><p style="font-size:12px"><b>Dekomposisi:</b> '+esc(mine.jawaban.dekomposisi||'-')+'</p><p style="font-size:12px"><b>Abstraksi & Parameter:</b> '+esc(mine.jawaban.abstraksiParameter||'-')+'</p><p style="font-size:12px"><b>Percabangan:</b> '+esc(mine.jawaban.logikaPercabangan||'-')+'</p><p style="font-size:12px"><b>Rujukan & Verifikasi:</b> '+esc(mine.jawaban.sumberRujukan||'-')+' | '+esc(mine.jawaban.verifikasiKredibilitas||'-')+'</p><p style="font-size:12px"><b>Etika & Keamanan Data:</b> '+esc(mine.jawaban.keamananEtikaData||'-')+'</p></div>';
        }
      } else {
        app.innerHTML = '<div class="card"><h3>Profil Siswa</h3><p>'+esc(state.user.nama)+' · '+esc(state.user.kelas||'-')+' · NIS: '+esc(state.user.nisNip||'-')+'</p></div>';
      }
    } else {
      const noticeBanner = state.notice ? '<div style="background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;border-radius:10px;padding:10px 12px;font-size:12px;margin-bottom:12px">'+esc(state.notice)+'</div>' : '';
      if (state.tab === 'ai_soal' || state.tab === 'firebase_soal') {
        app.innerHTML = '<div class="card"><h3>Buat & Aktifkan Soal APHPI</h3>'+noticeBanner+'<label>Tempel Tema / SOP Perikanan</label><textarea id="sf-topic" rows="4" placeholder="Masukkan studi kasus atau SOP APHPI..."></textarea><div style="margin-top:10px"><button class="btn btn-primary" onclick="generateOfflineQ()">Generate & Aktifkan Soal</button></div></div>';
      } else if (state.tab === 'rekap') {
        app.innerHTML = '<div class="card">' + letterheadHtml('REKAP HASIL UJIAN PRAKTIK') + '<div class="between"><h3>Rekap Nilai Siswa ('+subs.length+')</h3><button class="btn btn-primary no-print" onclick="window.print()">Cetak Rekap PDF (A4)</button></div><table><thead><tr><th>Siswa</th><th>Kelas</th><th>Kasus</th><th>Nilai</th><th>Level</th></tr></thead><tbody>'+subs.map(s=>'<tr><td>'+esc(s.siswaNama)+'</td><td>'+esc(s.siswaKelas)+'</td><td>'+esc(s.judulKasus)+'</td><td><strong>'+esc(s.nilaiAkhir)+'</strong></td><td>'+esc(s.interpretasi.level)+'</td></tr>').join('')+'</tbody></table></div>';
      } else {
        const users = load(K_USERS, []);
        app.innerHTML = '<div class="card"><h3>Panel ' + esc(state.user.role.toUpperCase()) + ' · ' + esc(SEED.school.nama) + '</h3><p class="muted">Total Akun: '+users.length+' · Total Soal: '+load(K_QS,[]).length+' · Total Hasil: '+subs.length+'</p><p class="muted">Mode: Simulasi Lokal (Offline Ready)</p></div>';
      }
    }
  }

  window._ans = function(k, v) { state.answers[k] = v; };
  window._clickNode = function(id) {
    if (state.connectMode) {
      if (!state.connectFrom) { state.connectFrom = id; }
      else if (state.connectFrom !== id) {
        const lbl = prompt('Label panah (kosongkan atau tulis Ya / Tidak):', '') || '';
        state.edges.push({ id: 'e'+Date.now(), from: state.connectFrom, to: id, label: lbl });
        state.connectMode = false; state.connectFrom = null;
      }
      render();
      return;
    }
    const n = state.nodes.find(x => x.id === id);
    if (n) {
      const next = prompt('Edit teks simbol:', n.label);
      if (next !== null && next.trim()) n.label = next.trim();
    }
    state.selectedNodeId = id;
    render();
  };

  render();
})();
</script>
</body>
</html>`;
}
