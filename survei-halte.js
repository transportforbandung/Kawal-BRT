/* =====================================================================
   KawalBRT — survei-halte.js
   Form for survei-informasi-halte.html. Answers go to the Apps Script in
   tools/survei-halte/Code.gs; field names and codes must match that file.
   ===================================================================== */
(() => {
  // Web app URL from the Apps Script deployment (ends in /exec).
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzZs_4OZonf0WDKzo8_9EfODpjN1nVpdOt7hJ1eL3pi_nJXsZF6FO7dC2dpCiv5XUYU/exec';

  const DEFAULT_STOP = 'The 101 Hotel Dago';
  const COOLDOWN_MS = 5 * 60 * 1000;
  // The server refuses saves from one respondent less than 3 seconds apart.
  const SAVE_GAP_MS = 3300;
  const DRAFT_KEY = 'survei-halte-draft';
  const DONE_KEY = 'survei-halte-selesai';

  const SCALE_ITEMS = [
    ['q6_papan_arah', 'Nama Halte dan Arah Layanan Bus'],
    ['q6_peta_jaringan', 'Peta Transportasi Massal Cekungan Bandung'],
    ['q6_peta_rute', 'Peta rute'],
    ['q6_peta_sekitar', 'Peta lokalitas'],
  ];

  // Each inner array is one screen; the first holds the required questions.
  const SECTIONS = [
    [
      { type: 'select', name: 'q1_frekuensi', label: 'Seberapa sering Anda naik kendaraan umum dari halte ini?', options: [
        ['harian', 'Hampir setiap hari'], ['mingguan', '1–3 kali seminggu'], ['jarang', '<1 kali seminggu'], ['pertama', 'Baru pertama kali']] },
      { type: 'select', name: 'q2_menunggu', label: 'Apa yang Anda tunggu di halte ini?', options: [
        ['mjt', 'Bus Metro Jabar Trans'], ['angkot', 'Angkot'], ['jemputan', 'Jemputan/ojek online'], ['berteduh', 'Saya hanya berteduh'], ['lainnya', 'Lainnya']] },
      { type: 'radio', name: 'q3_lokasi_isi', label: 'Di mana Anda mengisi survei ini?', options: [
        ['di_halte', 'Masih di halte'], ['di_kendaraan', 'Di dalam kendaraan'], ['sudah_tiba', 'Sudah sampai tujuan']] },
      { type: 'radio', name: 'q4_pemahaman', label: 'Dari papan di halte, apakah Anda bisa tahu ke mana arah bus dari sini?', options: [
        ['cepat', 'Ya, memahami dengan cepat'], ['perlu_waktu', 'Ya, tetapi perlu waktu untuk memahami'], ['sulit', 'Tidak, informasi rute sulit dipahami']] },
    ],
    [
      { type: 'checkbox', name: 'q5_perhatian', label: 'Informasi apa yang menarik perhatian Anda?', options: [
        ['papan_arah', 'Nama Halte dan Arah Layanan Bus'], ['peta_jaringan', 'Peta Transportasi Massal Cekungan Bandung'], ['peta_rute', 'Peta rute'], ['peta_sekitar', 'Peta lokalitas'], ['tidak_ada', 'Tidak ada']] },
      { type: 'scale', label: 'Seberapa mudah dipahami?', hint: '1 = Sangat sulit, 5 = Sangat mudah' },
      { type: 'text', name: 'q7_membingungkan', label: 'Adakah informasi yang membingungkan atau salah?' },
    ],
    [
      { type: 'checkbox', name: 'q8_kebutuhan', max: 3, label: 'Informasi apa yang paling Anda butuhkan saat menunggu?', hint: 'Pilih maksimal 3', options: [
        ['eta', 'Perkiraan kedatangan bus'], ['jadwal', 'Jadwal/frekuensi'], ['tarif', 'Tarif dan cara bayar'], ['halte_dilewati', 'Halte yang dilewati'], ['gangguan', 'Info gangguan/pengalihan'], ['sambungan', 'Sambungan ke angkot/kereta'], ['sekitar', 'Tempat di sekitar halte']] },
      { type: 'radio', name: 'q9_layar_realtime', label: 'Jika ada layar yang menunjukkan waktu kedatangan bus di halte ini yang diperbarui secara realtime, apakah membantu?', options: [
        ['sangat', 'Sangat membantu'], ['cukup', 'Cukup membantu'], ['kurang', 'Kurang membantu'], ['tidak', 'Tidak membantu']] },
      { type: 'radio', name: 'q10_posisi_papan', label: 'Apakah posisi informasi di papan nyaman dibaca?', options: [
        ['nyaman', 'Ya, nyaman'], ['terlalu_tinggi', 'Terlalu tinggi'], ['terlalu_rendah', 'Terlalu rendah'], ['terhalang', 'Terhalang orang duduk'], ['silau', 'Silau/memantul'], ['tidak_ingat', 'Tidak ingat']] },
    ],
    [
      { type: 'checkbox', name: 'q11_kebutuhan_khusus', label: 'Apakah Anda punya kebutuhan khusus saat membaca info?', options: [
        ['penglihatan', 'Penglihatan'], ['mobilitas', 'Kursi roda/alat bantu jalan'], ['anak_barang', 'Membawa anak/barang'], ['tidak_ada', 'Tidak ada']] },
      { type: 'select', name: 'q12_usia', label: 'Kelompok usia', options: [
        ['u18', '< 18'], ['18_24', '18–24'], ['25_39', '25–39'], ['40_59', '40–59'], ['60plus', '60+']] },
      { type: 'text', name: 'q13_saran', label: 'Saran lain untuk informasi di halte ini?' },
    ],
  ];

  const REQUIRED = SECTIONS[0].map(q => q.name);
  const MULTI = SECTIONS.flat().filter(q => q.type === 'checkbox').map(q => q.name);
  const FIELDS = SECTIONS.flat().flatMap(q => q.type === 'scale' ? SCALE_ITEMS.map(i => i[0]) : q.name);

  const $ = id => document.getElementById(id);
  const form = $('survey-form');
  const intro = $('survey-intro');
  const errorBox = $('survey-error');
  const nextBtn = $('survey-next');
  const backBtn = $('survey-back');
  const finishBtn = $('survey-finish');
  const progress = $('survey-progress');

  /* Storage can be blocked in private browsing; the survey still works without it. */
  const store = {
    get(area, key) { try { return JSON.parse(window[area].getItem(key)); } catch { return null; } },
    set(area, key, value) { try { window[area].setItem(key, JSON.stringify(value)); } catch { /* ignore */ } },
    del(area, key) { try { window[area].removeItem(key); } catch { /* ignore */ } },
  };

  /* ── Rendering ── */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const choice = (type, name, code, text) =>
    `<label class="survey-choice"><input type="${type}" name="${name}" value="${code}"><span>${esc(text)}</span></label>`;

  function renderQuestion(q, number) {
    const title = `${number}. ${esc(q.label)}`;
    const hint = q.hint ? `<p class="survey-hint">${esc(q.hint)}</p>` : '';

    if (q.type === 'select') {
      return `<div class="survey-q"><label class="survey-label" for="${q.name}">${title}</label>
        <select id="${q.name}" name="${q.name}"><option value="">Pilih jawaban</option>${
          q.options.map(([code, text]) => `<option value="${code}">${esc(text)}</option>`).join('')}</select></div>`;
    }
    if (q.type === 'text') {
      return `<div class="survey-q"><label class="survey-label" for="${q.name}">${title}</label>
        <textarea id="${q.name}" name="${q.name}" rows="3" maxlength="1000"></textarea></div>`;
    }
    if (q.type === 'scale') {
      return `<div class="survey-q"><p class="survey-label">${title}</p>${hint}${
        SCALE_ITEMS.map(([name, text]) => `<fieldset class="survey-scale"><legend>${esc(text)}</legend><div class="survey-scale-row">${
          ['1', '2', '3', '4', '5'].map(n => choice('radio', name, n, n)).join('')
        }${choice('radio', name, 'x', 'Tidak melihat')}</div></fieldset>`).join('')}</div>`;
    }
    return `<fieldset class="survey-q"><legend class="survey-label">${title}</legend>${hint}${
      q.options.map(([code, text]) => choice(q.type, q.name, code, text)).join('')}</fieldset>`;
  }

  let number = 0;
  $('survey-sections').innerHTML = SECTIONS.map(section =>
    `<div class="survey-section" hidden>${section.map(q => renderQuestion(q, ++number)).join('')}</div>`).join('');
  const sectionEls = [...document.querySelectorAll('.survey-section')];

  /* ── State ── */
  const draft = store.get('sessionStorage', DRAFT_KEY) || { id: crypto.randomUUID(), step: -1, answers: {} };
  const halte = (new URLSearchParams(location.search).get('halte') || '').trim().slice(0, 80) || DEFAULT_STOP;
  let savedAnswers = null;   // last answers the server confirmed
  let finished = false;

  function collect() {
    const data = new FormData(form);
    return Object.fromEntries(FIELDS.map(name => [name, data.getAll(name).join(';').trim()]));
  }

  function persistDraft() {
    draft.answers = collect();
    store.set('sessionStorage', DRAFT_KEY, draft);
  }

  function restoreAnswers() {
    for (const [name, value] of Object.entries(draft.answers)) {
      const codes = value.split(';');
      form.querySelectorAll(`[name="${name}"]`).forEach(el => {
        if (el.type === 'radio' || el.type === 'checkbox') el.checked = codes.includes(el.value);
        else el.value = value;
      });
    }
  }

  const boxes = name => [...form.querySelectorAll(`[name="${name}"]`)];

  function applyLimits() {
    SECTIONS.flat().filter(q => q.max).forEach(q => {
      const all = boxes(q.name);
      const full = all.filter(b => b.checked).length >= q.max;
      all.forEach(b => { b.disabled = full && !b.checked; });
    });
  }

  /* ── Saving ──
     Every save sends all answers so far under the same id, and the server
     updates that row. Saves run one at a time with a gap between them, so they
     arrive in order and stay clear of the server's cooldown. */
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let queue = Promise.resolve();
  let lastSaveAt = 0;
  let finishing = false;

  async function post(answers, { final = false, keepalive = false } = {}) {
    const payload = { ...answers };
    MULTI.forEach(name => { payload[name] = answers[name] ? answers[name].split(';') : []; });
    try {
      // A plain string body is sent as text/plain, which avoids a CORS preflight
      // that Apps Script cannot answer.
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        keepalive,
        body: JSON.stringify({
          id: draft.id, halte, section: draft.step + 1, final,
          hp: form.elements.situs_web.value, answers: payload,
        }),
        signal: keepalive ? undefined : AbortSignal.timeout(45000),
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.error);
      savedAnswers = JSON.stringify(answers);
    } finally {
      lastSaveAt = Date.now();
    }
  }

  const needsSaving = answers =>
    REQUIRED.every(name => answers[name]) && JSON.stringify(answers) !== savedAnswers;

  async function saveNow(final) {
    for (let attempt = 1; ; attempt++) {
      if (!final && (finishing || !needsSaving(collect()))) return;
      await wait(Math.max(0, lastSaveAt + SAVE_GAP_MS - Date.now()));
      // finish() may have started during the wait; its save covers this one.
      if (!final && finishing) return;
      try {
        return await post(collect(), { final });
      } catch (err) {
        if (err.message !== 'too_fast' || attempt === 3) throw err;
      }
    }
  }

  function save(final = false) {
    const run = queue.then(() => saveNow(final));
    queue = run.catch(() => {});
    return run;
  }

  const saveInBackground = () => save().catch(err => console.warn('Survei belum tersimpan:', err));

  /* ── Screens ── */
  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = !message;
  }

  function showStep(step, moveFocus = true) {
    // Step -1 is the introduction; the questions start at 0.
    draft.step = step;
    intro.hidden = step >= 0;
    form.hidden = step < 0;
    sectionEls.forEach((el, i) => { el.hidden = i !== step; });
    const last = step === SECTIONS.length - 1;
    progress.textContent = `Bagian ${step + 1} dari ${SECTIONS.length} · ${step === 0 ? 'Wajib diisi' : 'Opsional'}`;
    nextBtn.textContent = last ? 'Selesai' : 'Lanjut';
    finishBtn.hidden = step <= 0 || last;
    showError('');
    persistDraft();
    if (moveFocus) {
      window.scrollTo(0, 0);
      (step < 0 ? intro : progress).focus({ preventScroll: true });
    }
  }

  function showThanks() {
    finished = true;
    intro.hidden = true;
    form.hidden = true;
    $('survey-thanks').hidden = false;
    window.scrollTo(0, 0);
    $('survey-thanks').focus({ preventScroll: true });
  }

  function requiredMissing() {
    const answers = collect();
    const missing = REQUIRED.filter(name => !answers[name]);
    REQUIRED.forEach(name => form.querySelector(`[name="${name}"]`).closest('.survey-q')
      .classList.toggle('is-missing', missing.includes(name)));
    if (!missing.length) return false;
    showError('Mohon jawab keempat pertanyaan di bagian ini.');
    form.querySelector(`[name="${missing[0]}"]`).focus();
    return true;
  }

  async function finish() {
    const buttons = [nextBtn, backBtn, finishBtn];
    const label = nextBtn.textContent;
    buttons.forEach(b => { b.disabled = true; });
    finishing = true;
    nextBtn.textContent = 'Mengirim…';
    showError('');
    try {
      await save(true);
      store.set('localStorage', DONE_KEY, Date.now());
      store.del('sessionStorage', DRAFT_KEY);
      showThanks();
    } catch (err) {
      console.warn(err);
      showError('Jawaban belum terkirim. Periksa koneksi internet Anda, lalu coba lagi.');
    } finally {
      finishing = false;
      nextBtn.textContent = label;
      buttons.forEach(b => { b.disabled = false; });
    }
  }

  /* ── Events ── */
  form.addEventListener('change', event => {
    const el = event.target;
    if (el.type === 'checkbox' && el.checked) {
      // "Tidak ada" cannot be combined with other answers.
      boxes(el.name).forEach(b => {
        if (b !== el && (el.value === 'tidak_ada' || b.value === 'tidak_ada')) b.checked = false;
      });
    }
    applyLimits();
    el.closest('.is-missing')?.classList.remove('is-missing');
    persistDraft();
  });

  // Text fields only fire "change" on blur, so keep the draft current while typing.
  form.addEventListener('input', persistDraft);

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (draft.step === 0 && requiredMissing()) return;
    if (draft.step === SECTIONS.length - 1) { finish(); return; }
    saveInBackground();
    showStep(draft.step + 1);
  });
  $('survey-start').addEventListener('click', () => showStep(0));
  backBtn.addEventListener('click', () => showStep(draft.step - 1));
  finishBtn.addEventListener('click', finish);

  // Reloading starts a blank form with a new id, so the next answers get their own row.
  $('survey-again').addEventListener('click', () => {
    store.del('localStorage', DONE_KEY);
    store.del('sessionStorage', DRAFT_KEY);
    location.reload();
  });

  // The bus arrived: send whatever is filled in when the page is hidden or closed.
  // This cannot wait for the queue. If the server refuses it and the page is
  // still alive in the background, the normal save tries again.
  let leaveAnswers = null;
  const saveOnLeave = () => {
    const answers = collect();
    const key = JSON.stringify(answers);
    if (finished || finishing || !needsSaving(answers) || key === leaveAnswers) return;
    leaveAnswers = key;
    post(answers, { keepalive: true }).catch(() => { leaveAnswers = null; saveInBackground(); });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveOnLeave();
  });
  window.addEventListener('pagehide', saveOnLeave);

  /* ── Start ── */
  const doneAt = store.get('localStorage', DONE_KEY);
  if (doneAt && Date.now() - doneAt < COOLDOWN_MS) {
    showThanks();
  } else {
    restoreAnswers();
    applyLimits();
    showStep(draft.step, false);
  }
})();
