#!/usr/bin/env node
/*
 * Genera public/ejemplo/cuentas-ejemplo.xlsx: un libro de cuentas de casa con datos 100 % ficticios
 * (personas, conceptos, empresas e importes inventados), con la misma estructura de hojas que entiende
 * el importador. Cada celda calculada lleva su fórmula y su resultado, como si se hubiera guardado en Excel.
 *
 *   npm run generar-ejemplo        (semilla fija: siempre el mismo libro)
 *   node scripts/generar-ejemplo.js --semilla 7
 */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const arg = process.argv.indexOf('--semilla');
let seed = arg > 0 ? Number(process.argv[arg + 1]) : 2025;
function rnd() { // mulberry32: aleatorio reproducible
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const r2 = v => Math.round(v * 100) / 100;
const between = (a, b) => r2(a + rnd() * (b - a));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
/** Varios tickets que suman aproximadamente «total»: devuelve [importes] */
function tickets(total, n) {
  const w = Array.from({ length: n }, () => 0.4 + rnd());
  const s = w.reduce((a, b) => a + b, 0);
  return w.map(x => r2(total * x / s));
}
const sumF = parts => parts.length > 1 ? '=' + parts.map(p => String(p)).join('+') : null;

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DESDE = { year: 2025, month: 1 }, HASTA = { year: 2026, month: 12 };
const EN_CURSO = { year: 2026, month: 12, fraccion: 0.55 }; // el último mes está a medias

/* ---------- utilidades de hoja ---------- */
function Hoja() {
  const ws = {}; let maxR = 0, maxC = 0;
  const addr = (c, r) => XLSX.utils.encode_cell({ c: c - 1, r: r - 1 });
  const col = l => XLSX.utils.decode_col(l) + 1;
  const put = (ref, cell) => { const { c, r } = XLSX.utils.decode_cell(ref); maxR = Math.max(maxR, r + 1); maxC = Math.max(maxC, c + 1); ws[ref] = cell; };
  return {
    ws, col, addr,
    s(ref, v) { if (v !== null && v !== undefined && v !== '') put(ref, { t: 's', v: String(v) }); },
    n(ref, v, f) { if (v === null || v === undefined) return; const c = { t: 'n', v: r2(v) }; if (f) c.f = f.replace(/^=/, ''); put(ref, c); },
    b(ref, v) { put(ref, { t: 'b', v: !!v }); },
    done(widths) { ws['!ref'] = XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: maxC - 1, r: maxR - 1 } }); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); return ws; }
  };
}

/* ---------- datos ficticios ---------- */
const PERSONAS = ['Lucía', 'Daniel'];
const LUZ = {}; // importe y kWh de cada mes, compartidos entre la hoja «Luz» y «Gastos de la casa»
function luzDe(y, m) {
  const k = y + '-' + m;
  if (!LUZ[k]) { const invierno = [12, 1, 2].includes(m), verano = [7, 8].includes(m);
    const kwh = Math.round((invierno ? 290 : verano ? 260 : 190) * (0.85 + rnd() * 0.3));
    LUZ[k] = { kwh, importe: r2(kwh * (0.19 + rnd() * 0.04) + 9.5) }; }
  return LUZ[k];
}
const ADELANTOS = [ // compras grandes adelantadas desde el ahorro y devueltas poco a poco
  { concepto: 'Portátil', importe: 1180, desde: [2025, 3], cuota: 100 },
  { concepto: 'Viaje Lisboa', importe: 640, desde: [2025, 9], cuota: 80 },
  { concepto: 'Sofá', importe: 899, desde: [2026, 4], cuota: 75 },
];
const ANUALES = [ // Entretenimiento: [nombre, coste anual, mes de pago o null si es mensual, nota]
  ['Vídeo bajo demanda', 107.88, null, 'Al mes (8,99)'],
  ['Música en streaming', 203.88, null, 'Al mes (16,99, plan dúo)'],
  ['Envíos rápidos', 49.9, 3, 'Marzo'],
  ['Series y deportes', 89.9, 6, 'Junio'],
  ['Nube de fotos', 29.99, 10, 'Octubre'],
];

/* ---------- una hoja de mes ---------- */
function hojaMes(y, m, prev) {
  const h = Hoja(), enCurso = y === EN_CURSO.year && m === EN_CURSO.month, fr = enCurso ? EN_CURSO.fraccion : 1;
  const real = v => r2(v * fr);
  const nombre = MESES[m - 1] + ' ' + y, prevNombre = prev ? `'${prev.nombre}'` : null;
  const invierno = [11, 12, 1, 2, 3].includes(m);

  // Cabeceras
  h.s('A1', 'Ingresos'); h.s('F1', 'Previsto'); h.s('G1', 'Real'); h.s('H1', 'Real + Gastos Extras');
  h.s('I1', 'Diferencia previsto - real+gastos extras'); h.s('K1', 'Ahorro del Mes'); h.s('M1', 'Cuentas'); h.s('Q1', 'Cantidad Bloqueada');

  // Ingresos
  const sueldo1 = r2(1640 + (m === 6 || m === 12 ? 1640 * 0.9 : 0) + between(-8, 8));
  const sueldo2 = r2(1475 + (m === 7 || m === 12 ? 1475 * 0.85 : 0) + between(-6, 6));
  const inicio = prev ? prev.total : 420;
  const extrasP = rnd() < 0.45 ? tickets(between(15, 140), 1 + Math.floor(rnd() * 3)) : [];
  const extras = r2(extrasP.reduce((a, b) => a + b, 0));
  h.s('A2', PERSONAS[0]); h.n('B2', sueldo1);
  h.s('A3', PERSONAS[1]); h.n('B3', sueldo2);
  h.s('A4', 'Inicio Mes'); h.n('B4', inicio, prev ? `=${prevNombre}!$O$4` : null);
  h.s('A5', 'Extras'); h.n('B5', extras, sumF(extrasP));
  const ingresos = r2(sueldo1 + sueldo2 + inicio + extras);
  h.s('A6', 'Total'); h.n('B6', ingresos, '=SUM(B2:B5)');

  // Bloque genérico: título, cabecera «Costo Previsto/Costo Real», conceptos y «Total»
  function bloque(cLab, rTit, titulo, filas, rTot, extraHead) {
    const L = h.addr.bind(null); const cP = cLab + 1, cR = cLab + 2;
    const A = (c, r) => XLSX.utils.encode_cell({ c: c - 1, r: r - 1 });
    h.s(A(cLab, rTit), titulo); h.s(A(cP, rTit + 1), 'Costo Previsto'); h.s(A(cR, rTit + 1), 'Costo Real');
    if (extraHead) h.s(A(cR + 1, rTit + 1), extraHead);
    let tp = 0, tr = 0; const r0 = rTit + 2;
    filas.forEach((f, i) => { const r = r0 + i; h.s(A(cLab, r), f[0]); h.n(A(cP, r), f[1]);
      const parts = Array.isArray(f[2]) ? f[2] : null, v = parts ? r2(parts.reduce((a, b) => a + b, 0)) : f[2];
      h.n(A(cR, r), v, parts ? sumF(parts) : null); if (f[3]) h.s(A(cR + 1, r), f[3]);
      tp += f[1] || 0; tr += v || 0; });
    const rl = r0 + filas.length - 1;
    h.s(A(cLab, rTot), 'Total');
    h.n(A(cP, rTot), r2(tp), `=SUM(${A(cP, r0)}:${A(cP, rl)})`); h.n(A(cR, rTot), r2(tr), `=SUM(${A(cR, r0)}:${A(cR, rl)})`);
    return { p: r2(tp), r: r2(tr), refP: A(cP, rTot), refR: A(cR, rTot) };
  }
  const luz = luzDe(y, m);
  const casa = bloque(1, 9, 'Gastos de la casa', [
    ['Alquiler', 750, real(750)],
    ['Garaje', 60, real(60)],
    ['Comunidad', 45, real(45)],
    ['Electricidad', r2(luz.importe + 5), enCurso ? null : luz.importe],
    ['Agua', 35, enCurso ? null : between(24, 41)],
    ['Gas', invierno ? 55 : 25, enCurso ? null : between(invierno ? 38 : 14, invierno ? 72 : 30)],
    ['Internet y móviles', 55, real(54.9)],
    ['Muebles y decoración', 30, rnd() < 0.3 ? tickets(between(20, 160), 2) : 0],
    ['Imprevistos (averías, arreglos)', 0, rnd() < 0.25 ? between(25, 180) : 0],
  ], 21);
  const nec = bloque(5, 9, 'Gastos Necesarios', [
    ['Comida', 400, tickets(between(340, 470) * fr, enCurso ? 4 : 7)],
    ['Higiene', 30, between(18, 42) * fr],
    ['Limpieza', 20, between(10, 30) * fr],
    ['Útiles', 15, rnd() < 0.5 ? between(4, 25) : 0],
  ], 16);
  const vari = bloque(9, 9, 'Gastos Variables', [
    ['Donaciones', 20, 20],
    ['Formación', m === 9 || m === 2 ? 180 : 30, m === 9 || m === 2 ? tickets(between(150, 220), 2) : between(0, 30)],
    ['Apps y software', 12, 11.99],
  ], 17);
  const cuid = bloque(5, 18, 'Cuidado Personal', [
    ['Farmacia', 25, between(6, 38) * fr],
    ['Peluquería y estética', 40, rnd() < 0.7 ? tickets(between(25, 70), 2) : 0],
    ['Ropa', 60, rnd() < 0.6 ? tickets(between(30, 190), 2) : 0],
  ], 24);
  const seg = bloque(9, 19, 'Seguros', [
    ['Vida', 18, 18],
    ['Hogar', 22, 22],
    ['Salud', 96, 96],
  ], 25);
  const pagoVehiculo = 215;
  const trans = bloque(1, 23, 'Transportes', [
    ['Préstamo coche', pagoVehiculo, pagoVehiculo],
    ['Seguro coche', 38, 38],
    ['Seguro moto', 14, 14],
    ['Gasolina coche', 110, tickets(between(70, 140) * fr, enCurso ? 1 : 2)],
    ['Gasolina moto', 25, between(12, 32) * fr],
    ['Mantenimiento coche', 20, rnd() < 0.15 ? between(90, 320) : 0],
    ['Mantenimiento moto', 10, rnd() < 0.1 ? between(40, 140) : 0],
    ['Aparcamientos y peajes', 15, between(0, 28) * fr],
  ], 34);
  const partidos = Math.floor(2 + rnd() * 4);
  const dep = bloque(5, 27, 'Deporte', [
    ['Gimnasio ' + PERSONAS[0], 39, 39, 'Cuota mensual'],
    ['Escalada ' + PERSONAS[1], 45, 45, 'Bono 8 sesiones'],
    ['Fútbol 7', 14, r2(partidos * 3.5 * fr), '3,5 € / partido'],
    ['Pádel', 18, r2(Math.floor(1 + rnd() * 4) * 4.5 * fr), '4,5 € / partido'],
  ], 34, 'Precio');

  // Entretenimiento: gastos anuales (previsto mensual = anual / 12; real solo el mes en que se paga)
  h.s('A38', 'Entretenimiento'); h.s('B39', 'Gasto Anual Fijo'); h.s('C39', 'Costo Previsto'); h.s('D39', 'Costo Real'); h.s('E39', 'Mes de Pago');
  let eA = 0, eP = 0, eR = 0;
  ANUALES.forEach(([n, anual, mesPago, nota], i) => { const r = 40 + i; const p = r2(anual / 12), rr = mesPago === null ? (enCurso ? 0 : p) : (mesPago === m ? anual : 0);
    h.s('A' + r, n); h.n('B' + r, anual); h.n('C' + r, p); h.n('D' + r, rr); h.s('E' + r, nota); eA += anual; eP += p; eR += rr; });
  h.s('A46', 'Total'); h.n('B46', eA, '=SUM(B40:B44)'); h.n('C46', eP, '=SUM(C40:C44)'); h.n('D46', eR, '=SUM(D40:D44)');

  // Ocio (solo real)
  h.s('G38', 'Ocio'); let oc = 0;
  [['Comida a domicilio', 0.6, 15, 70], ['Salidas', 0.95, 30, 160], ['Caprichos', 0.7, 8, 60], ['Regalos', [5, 12].includes(m) ? 1 : 0.25, 20, 140]]
    .forEach(([n, prob, a, b], i) => { const r = 39 + i; const ps = rnd() < prob ? tickets(between(a, b) * fr, 1 + Math.floor(rnd() * 4)) : [];
      const v = r2(ps.reduce((x, z) => x + z, 0)); h.s('G' + r, n); h.n('H' + r, v, sumF(ps)); oc += v; });
  oc = r2(oc); h.s('G44', 'Total'); h.n('H44', oc, '=SUM(H39:H42)');

  // Previsión de ocio
  h.s('J38', 'Previsión Gasto Ocio (variable según mes)');
  const pr = [['Entretenimiento', eP, '=C46'], ['Regalos', [5, 12].includes(m) ? 120 : 30], ['Salidas', 120]];
  pr.forEach(([n, v, f], i) => { h.s('J' + (39 + i), n); h.n('K' + (39 + i), v, f); });
  const prevOcio = r2(pr.reduce((a, b) => a + b[1], 0));
  h.s('J43', 'Total'); h.n('K43', prevOcio, '=SUM(K39:K41)');

  // Resumen de gastos
  const previsto = r2(casa.p + nec.p + trans.p + cuid.p + dep.p + vari.p + seg.p + prevOcio);
  const realT = r2(casa.r + trans.r + dep.r + cuid.r + nec.r + seg.r + vari.r);
  const gastado = r2(realT + eR + oc);
  h.s('E2', 'Total Gastos');
  h.n('F2', previsto, '=SUM(B21,F16,B34,F24,F34,J17,J25,K43)');
  h.n('G2', realT, '=SUM(C21,C34,G34,G24,G16,K25,K17)');
  h.n('H2', gastado, '=G2+D46+H44');
  h.n('I2', r2(previsto - gastado), '=F2-H2');

  // Ahorro, cuentas y cantidades bloqueadas
  const movEf = tickets(between(-60, 90), 3);
  const efectivo = r2(Math.max(40, (prev ? prev.efectivo : 150) + movEf.reduce((a, b) => a + b, 0)));
  // Lo que sobra del mes pasa a la cuenta de ahorro, dejando un pequeño colchón en la cuenta corriente
  const colchon = between(180, 420);
  const ahorro = enCurso ? 300 : Math.max(0, Math.floor((ingresos - gastado - efectivo - colchon) / 10) * 10);
  h.n('K2', ahorro);
  const corriente = r2(ingresos - (gastado + ahorro + efectivo));
  h.s('M2', 'Cuenta corriente'); h.n('N2', corriente, '=B6-(H2+K2+N3)');
  h.s('M3', 'Efectivo'); h.n('N3', efectivo, prev ? `=${prevNombre}!$N$3+${movEf.join('+').replace(/\+-/g, '-')}` : null);
  const total = r2(corriente + efectivo);
  h.s('N4', 'TOTAL'); h.n('O4', total, '=N2+N3');
  const bloq = (y === 2026 && m >= 5 && m <= 8) ? [['Reserva vacaciones', 450]] : [];
  bloq.forEach(([n, v], i) => { h.s('Q' + (2 + i), n); h.n('R' + (2 + i), v); });
  h.s('R4', 'TOTAL (a usar)'); h.n('S4', r2(total - bloq.reduce((a, b) => a + b[1], 0)), '=O4-(R2+R3)');
  const ahorroAcum = r2((prev ? prev.ahorroAcum : 6200) + ahorro);
  h.s('M6', 'Cuenta ahorro'); h.n('N6', ahorroAcum, prev ? `=${prevNombre}!$N$6+K2` : '=6200+K2');

  // Adelantos desde el ahorro
  const activos = ADELANTOS.filter(a => y > a.desde[0] || (y === a.desde[0] && m >= a.desde[1]));
  const devuelto = {}; let tA = 0, tPi = 0, tPf = 0, tD = 0, tQ = 0;
  if (activos.length) {
    h.s('N9', 'Adelanto'); h.s('O9', 'Devuelto principio mes'); h.s('P9', 'Devuelto final mes'); h.s('Q9', 'Devuelto total'); h.s('R9', 'Queda por pagar');
    activos.forEach((a, i) => { const r = 10 + i; const antes = prev && prev.devuelto[a.concepto] || 0;
      const cuota = r2(Math.min(a.cuota, a.importe - antes)); const pi = rnd() < 0.7 ? cuota : 0, pf = r2(cuota - pi), dt = r2(antes + pi + pf);
      devuelto[a.concepto] = dt; h.s('M' + r, a.concepto); h.n('N' + r, a.importe); h.n('O' + r, pi); h.n('P' + r, pf);
      h.n('Q' + r, dt, prev && prev.devuelto[a.concepto] !== undefined ? `=(O${r}+P${r})+${prevNombre}!$Q$${r}` : `=(O${r}+P${r})`);
      h.n('R' + r, r2(a.importe - dt), `=N${r}-Q${r}`);
      tA += a.importe; tPi += pi; tPf += pf; tD += dt; tQ += a.importe - dt; });
    h.s('M16', 'TOTAL');
    [['N', tA], ['O', tPi], ['P', tPf], ['Q', tD], ['R', tQ]].forEach(([c, v]) => h.n(c + '16', r2(v), `=SUM(${c}10:${c}14)`));
  }
  h.s('O6', 'Ahorro - Adelantos'); h.n('P6', r2(ahorroAcum - tA + tD), '=($N$6-$N$16)+$Q$16');

  const ws = h.done([24, 12, 12, 12, 26, 12, 12, 16, 22, 12, 12, 12, 18, 12, 12, 12, 16, 14, 12]);
  return { ws, nombre, total, efectivo, ahorroAcum, devuelto, gastado, ahorro, year: y, month: m };
}

/* ---------- libro completo ---------- */
const wb = XLSX.utils.book_new();
const meses = [];
for (let y = DESDE.year, m = DESDE.month; y < HASTA.year || (y === HASTA.year && m <= HASTA.month); m === 12 ? (y++, m = 1) : m++) {
  const r = hojaMes(y, m, meses[meses.length - 1]);
  meses.push(r);
}
// Como en un libro real, el mes más reciente va primero
for (const r of [...meses].reverse()) XLSX.utils.book_append_sheet(wb, r.ws, r.nombre);

// Cuentas Totales: gastado y ahorrado de cada mes, por año
{
  const h = Hoja(); let row = 2;
  for (const year of [2026, 2025]) {
    const ms = meses.filter(x => x.year === year);
    h.s('A' + row, 'Mes'); h.s('B' + row, 'Gastado'); h.s('C' + row, 'Ahorrado'); h.s('E' + row, 'Ahorrado Año');
    h.n('A' + (row + 1), year);
    const first = row + 2;
    h.n('E' + (row + 1), r2(ms.reduce((a, b) => a + b.ahorro, 0)), `=SUM(C${first}:C${first + 11})`);
    MESES.forEach((mn, i) => { const r = first + i, x = ms.find(z => z.month === i + 1); h.s('A' + r, mn);
      if (x) { h.n('B' + r, x.gastado, `='${x.nombre}'!H2`); h.n('C' + r, x.ahorro, `='${x.nombre}'!K2`); } });
    row += 18;
  }
  XLSX.utils.book_append_sheet(wb, h.done([12, 12, 12, 4, 14]), 'Cuentas Totales');
}
// Luz: recibo de cada mes, por año (el año en curso arriba, sin marcar)
{
  const h = Hoja(); let row = 1;
  for (const year of [2026, 2025]) {
    if (year !== 2026) { h.n('A' + row, year); row++; }
    ['Mes Pagado', 'Importe', 'Kws', 'Pagado', 'Compañía'].forEach((t, i) => h.s(String.fromCharCode(65 + i) + row, t));
    MESES.forEach((mn, i) => { const r = row + 1 + i, l = luzDe(year, i + 1), enCurso = year === EN_CURSO.year && i + 1 === EN_CURSO.month;
      h.s('A' + r, mn.toUpperCase()); if (!enCurso) { h.n('B' + r, l.importe, `=${r2(l.importe - 9.5)}+9.5`); h.n('C' + r, l.kwh); }
      h.b('D' + r, !enCurso); if (i === 0 || (year === 2026 && i === 4)) h.s('E' + r, year === 2026 && i >= 4 ? 'Eléctrica Verde' : 'Energía del Norte'); });
    row += 17;
  }
  XLSX.utils.book_append_sheet(wb, h.done([14, 10, 8, 8, 18]), 'Luz');
}

const out = path.join(__dirname, '..', 'public', 'ejemplo', 'cuentas-ejemplo.xlsx');
fs.mkdirSync(path.dirname(out), { recursive: true });
XLSX.writeFile(wb, out);
console.log(`Generado ${path.relative(process.cwd(), out)}: ${meses.length} meses ficticios + Cuentas Totales + Luz`);
