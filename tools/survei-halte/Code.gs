/**
 * Survei Informasi Halte - Google Apps Script backend
 * Deploy: Deploy > New deployment > Web app
 *   Execute as: Me · Who has access: Anyone
 * Project settings: Time zone = Asia/Jakarta
 *
 * The page POSTs JSON as text/plain (avoids CORS preflight):
 *   { id: "<uuid from the browser>", section: 1, answers: { q1_frekuensi: "harian", ... }, hp: "" }
 * Each section upserts the same row, keyed by id.
 */

const SHEET_NAME = 'responses';
const DEFAULT_HALTE = 'The 101 Hotel Dago';
const COOLDOWN_SECONDS = 3;

// Allowed codes per field. null = free text. Arrays = multi-select.
const FIELDS = {
  q1_frekuensi:        ['harian', 'mingguan', 'jarang', 'pertama'],
  q2_menunggu:         ['mjt', 'angkot', 'jemputan', 'berteduh', 'lainnya'],
  q3_lokasi_isi:       ['di_halte', 'di_kendaraan', 'sudah_tiba'],
  q4_pemahaman:        ['cepat', 'perlu_waktu', 'sulit'],
  q5_perhatian:        { multi: ['papan_arah', 'peta_jaringan', 'peta_rute', 'peta_sekitar', 'layar_tiang', 'tidak_ada'], exclusive: 'tidak_ada' },
  q6_papan_arah:       ['1', '2', '3', '4', '5', 'x'],
  q6_peta_jaringan:    ['1', '2', '3', '4', '5', 'x'],
  q6_peta_rute:        ['1', '2', '3', '4', '5', 'x'],
  q6_peta_sekitar:     ['1', '2', '3', '4', '5', 'x'],
  q7_membingungkan:    null,
  q8_kebutuhan:        { multi: ['eta', 'jadwal', 'tarif', 'halte_dilewati', 'gangguan', 'sambungan', 'sekitar'], max: 3 },
  q9_layar_realtime:   ['sangat', 'cukup', 'kurang', 'tidak'],
  q10_posisi_papan:    ['nyaman', 'terlalu_tinggi', 'terlalu_rendah', 'terhalang', 'silau', 'tidak_ingat'],
  q11_kebutuhan_khusus:{ multi: ['penglihatan', 'mobilitas', 'anak_barang', 'tidak_ada'], exclusive: 'tidak_ada' },
  q12_usia:            ['u18', '18_24', '25_39', '40_59', '60plus'],
  q13_saran:           null,
};
const REQUIRED = ['q1_frekuensi', 'q2_menunggu', 'q3_lokasi_isi', 'q4_pemahaman'];
const HEADERS = ['id', 'halte', 'waktu_mulai', 'waktu_update', 'section_terakhir', 'status']
  .concat(Object.keys(FIELDS));

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse(e.postData.contents || '{}');

    // Honeypot: real users never fill this hidden field
    if (body.hp) return json({ ok: true });

    const id = String(body.id || '');
    if (!/^[0-9a-f-]{16,40}$/i.test(id)) return json({ ok: false, error: 'bad_id' });

    // Short cooldown per response id
    const cache = CacheService.getScriptCache();
    if (cache.get('cd_' + id)) return json({ ok: false, error: 'too_fast' });
    cache.put('cd_' + id, '1', COOLDOWN_SECONDS);

    const answers = clean(body.answers || {});
    const halte = sanitizeText(body.halte, 80) || DEFAULT_HALTE;
    const section = parseInt(body.section, 10) || 0;
    const now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    const sheet = getSheet();
    const rowIndex = findRow(sheet, id);
    let row;
    if (rowIndex) {
      row = sheet.getRange(rowIndex, 1, 1, HEADERS.length).getValues()[0];
      // getValues() drops the protective apostrophe, so add it again before writing back
      ['halte', 'q7_membingungkan', 'q13_saran'].forEach(k => {
        const i = HEADERS.indexOf(k);
        row[i] = sanitizeText(row[i], 1000);
      });
    } else {
      row = HEADERS.map(() => '');
      row[0] = id;
      row[1] = halte;
      row[2] = now;
    }
    row[3] = now;
    row[4] = Math.max(Number(row[4]) || 0, section);

    Object.keys(answers).forEach(k => { row[HEADERS.indexOf(k)] = answers[k]; });

    const complete = REQUIRED.every(k => row[HEADERS.indexOf(k)] !== '');
    row[5] = body.final ? 'selesai' : (complete ? 'wajib_lengkap' : 'sebagian');

    if (rowIndex) sheet.getRange(rowIndex, 1, 1, HEADERS.length).setValues([row]);
    else sheet.appendRow(row);

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

// Validate every field against the allowed codes; drop anything unknown
function clean(answers) {
  const out = {};
  Object.keys(FIELDS).forEach(k => {
    if (!(k in answers)) return;
    const rule = FIELDS[k], v = answers[k];
    if (rule === null) {
      out[k] = sanitizeText(v, 1000);
    } else if (Array.isArray(rule)) {
      if (rule.indexOf(String(v)) !== -1) out[k] = String(v);
    } else {
      let list = (Array.isArray(v) ? v : []).map(String).filter(x => rule.multi.indexOf(x) !== -1);
      list = list.filter((x, i) => list.indexOf(x) === i);
      if (rule.exclusive && list.indexOf(rule.exclusive) !== -1) list = [rule.exclusive];
      if (rule.max) list = list.slice(0, rule.max);
      out[k] = list.join(';');
    }
  });
  return out;
}

// Strip leading characters Sheets would treat as a formula
function sanitizeText(v, maxLen) {
  if (v === undefined || v === null) return '';
  let s = String(v).trim().slice(0, maxLen);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function findRow(sheet, id) {
  const found = sheet.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
