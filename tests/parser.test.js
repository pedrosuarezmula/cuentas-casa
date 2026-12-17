const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { parseWorkbook } = require('../public/parser.js');

const libro = () => XLSX.read(fs.readFileSync(path.join(__dirname, '..', 'public', 'ejemplo', 'cuentas-ejemplo.xlsx')), { type: 'buffer', cellFormula: true, cellDates: true });

test('lee los 24 meses del Excel de ejemplo, en orden', () => {
  const d = parseWorkbook(XLSX, libro());
  assert.strictEqual(d.months.length, 24);
  assert.deepStrictEqual([d.months[0].year, d.months[0].month], [2025, 1]);
  assert.deepStrictEqual([d.months[23].year, d.months[23].month], [2026, 12]);
});

test('los totales de cada mes cuadran con la suma de sus bloques', () => {
  for (const m of parseWorkbook(XLSX, libro()).months) {
    const bloques = m.bloques.reduce((a, b) => a + (b.total.real || 0), 0);
    assert.ok(Math.abs(bloques - m.resumen['Real + Gastos Extras']) < 0.05, m.sheet);
    for (const b of m.bloques) {
      const items = b.items.reduce((a, i) => a + (i.real || 0), 0);
      assert.ok(Math.abs(items - (b.total.real || 0)) < 0.05, `${m.sheet} · ${b.titulo}`);
    }
    const ingresos = m.ingresos.reduce((a, i) => a + i.importe, 0);
    assert.ok(Math.abs(ingresos - m.resumen.ingresos_total) < 0.02, m.sheet);
  }
});

test('desglosa las sumas escritas a mano (=12,5+30,2) en tickets', () => {
  const m = parseWorkbook(XLSX, libro()).months.find(x => x.sheet === 'Noviembre 2026');
  const comida = m.bloques.flatMap(b => b.items).find(i => i.concepto === 'Comida');
  assert.ok(Array.isArray(comida.desglose) && comida.desglose.length > 1);
  assert.ok(Math.abs(comida.desglose.reduce((a, b) => a + b, 0) - comida.real) < 0.05);
});

test('lee cuentas, adelantos y las hojas de resumen', () => {
  const d = parseWorkbook(XLSX, libro());
  const m = d.months.find(x => x.sheet === 'Noviembre 2026');
  for (const c of ['Cuenta corriente', 'Efectivo', 'TOTAL', 'Cuenta ahorro']) assert.ok(m.cuentas.some(x => x.cuenta === c), c);
  assert.strictEqual(m.adelantos.length, 3);
  assert.deepStrictEqual(d.cuentas_totales.map(c => c.year), [2026, 2025]);
  assert.deepStrictEqual(d.luz.map(l => l.year), [2026, 2025]);
});

test('no genera nombres de campo vacíos (Firestore los rechaza)', () => {
  const vacios = [];
  (function recorre(o, ruta) { if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (!k.trim()) vacios.push(ruta); recorre(o[k], ruta + '.' + k); } })(parseWorkbook(XLSX, libro()), '');
  assert.deepStrictEqual(vacios, []);
});
