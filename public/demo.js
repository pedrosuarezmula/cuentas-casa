// Modo demo: la misma interfaz que firebase.js, pero guardando todo en el navegador (localStorage).
// Se usa cuando no hay configuración de Firebase (por ejemplo, en GitHub Pages) o con ?demo en la dirección.
// La primera vez carga los datos ficticios de ejemplo/cuentas-ejemplo.xlsx.
const KEY = 'cuentas-casa-demo-v1';
const clone = o => JSON.parse(JSON.stringify(o));
let S = { meses: {}, apuntes: {}, extra: null, hojas: [], config: null };
let memOnly = false;
function load() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && x.meses) S = x; } catch (e) { memOnly = true; } }
function save() { if (memOnly) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { memOnly = true; } }

let listeners = [];
function emit() {
  for (const h of listeners) {
    h.months(clone(S.meses), false);
    h.apuntes(Object.entries(S.apuntes).map(([id, d]) => ({ ...clone(d), id })), false);
    h.extra(S.extra ? clone(S.extra) : null, false);
    if (h.config) h.config(S.config ? clone(S.config) : null);
  }
}
const commit = () => { save(); setTimeout(emit, 0); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function seed() {
  const r = await fetch('ejemplo/cuentas-ejemplo.xlsx');
  if (!r.ok) throw new Error('No se encontró el Excel de ejemplo');
  const wb = XLSX.read(new Uint8Array(await r.arrayBuffer()), { type: 'array', cellFormula: true, cellDates: true });
  const P = CCParse.parseWorkbook(XLSX, wb), now = Date.now();
  S = { meses: {}, apuntes: {}, extra: { cuentas_totales: P.cuentas_totales, luz: P.luz, importado: now }, hojas: [], config: null };
  for (const m of P.months) S.meses[m.year + '-' + String(m.month).padStart(2, '0')] = { year: m.year, month: m.month, sheet: m.sheet, base: m, data: null, importado: now };
  S.hojas = P.sheet_order.map((name, i) => ({ name, orden: i, cells: P.raw[name].cells }));
  save();
}

const B = {
  demo: true,
  onAuth(cb) { setTimeout(() => cb({ email: 'demo@ejemplo.com' }), 0); return () => {}; },
  signIn() { return Promise.resolve(); },
  resetPassword() { return Promise.resolve(); },
  signOut() { return B.reset(); },
  listen(h) { listeners.push(h); setTimeout(emit, 0); return () => { listeners = listeners.filter(x => x !== h); }; },
  async setMonth(id, d) { S.meses[id] = clone(d); commit(); },
  async setMonthData(id, data) { if (!S.meses[id]) throw { code: 'not-found' }; S.meses[id].data = data == null ? null : clone(data); S.meses[id].editado = Date.now(); commit(); },
  async deleteMonth(id) { delete S.meses[id]; commit(); },
  async addApunte(d) { S.apuntes[newId()] = clone(d); commit(); },
  async setApunte(id, d) { S.apuntes[id] = clone(d); commit(); },
  async deleteApunte(id) { delete S.apuntes[id]; commit(); },
  async saveTelegram(c) { S.config = clone(c); commit(); },
  async applyImport({ months, extra, hojas, deleteApuntes }) {
    for (const [id, d] of months) S.meses[id] = clone(d);
    if (extra) S.extra = clone(extra);
    if (hojas) S.hojas = hojas.order.map((name, i) => ({ name, orden: i, cells: hojas.raw[name].cells }));
    (deleteApuntes || []).forEach(id => delete S.apuntes[id]);
    commit();
  },
  async loadHojas() { return { order: S.hojas.map(x => x.name), raw: Object.fromEntries(S.hojas.map(x => [x.name, { cells: x.cells }])) }; },
  async reset() { try { localStorage.removeItem(KEY); } catch (e) {} await seed(); location.reload(); },
};

load();
try { if (!Object.keys(S.meses).length) await seed(); }
catch (e) { console.error(e); }
window.CCB = B;
dispatchEvent(new Event('cc-backend'));
