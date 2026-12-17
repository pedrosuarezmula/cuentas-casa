const test = require('node:test');
const assert = require('node:assert');
const XLSX = require('xlsx');
const { cargarApp, soltarExcel } = require('./helpers/cargar-app');

const euros = t => Number(String(t).replace(/[^\d,-]/g, '').replace(',', '.'));
const cuenta = (app, nombre) => {
  const fila = [...app.d.querySelectorAll('#v-mes .card tr')].find(tr => tr.cells[0] && tr.cells[0].textContent.trim().startsWith(nombre));
  return euros(fila.cells[1].textContent);
};
async function irAlMes(app, nombre) {
  await app.ir('mes');
  const sel = app.$('#msel'), i = [...sel.options].findIndex(o => o.textContent === nombre);
  sel.value = String(i); sel.dispatchEvent(new app.w.Event('change')); await app.espera(30);
}

test('la demo carga los datos ficticios y pinta todas las pestañas sin errores', async () => {
  const app = await cargarApp();
  assert.match(app.$('#headline').textContent, /En 2026 lleváis/);
  assert.strictEqual(app.$('#demo').hidden, false);
  for (const v of ['resumen', 'mes', 'categorias', 'cuentas', 'luz', 'importar', 'avisos', 'hojas']) {
    await app.ir(v); await app.espera(30);
    assert.ok(app.$('#v-' + v).innerHTML.length > 200, v);
  }
  assert.deepStrictEqual(app.errores, []);
});

test('apuntar un gasto lo suma al mes y lo resta de la cuenta corriente', async () => {
  const app = await cargarApp();
  await irAlMes(app, 'Noviembre 2026');
  const antes = cuenta(app, 'Cuenta corriente');
  app.$('[data-act=apuntar]').click(); await app.espera(20);
  app.$('#ai').value = '12,50+7,50'; app.$('#an').value = 'Mercado';
  app.$('#fa').dispatchEvent(new app.w.Event('submit', { cancelable: true })); await app.espera(80);
  assert.ok(Math.abs(cuenta(app, 'Cuenta corriente') - (antes - 20)) < 0.01);
  assert.strictEqual(app.d.querySelectorAll('#v-mes .apt').length, 2);
});

test('editar un importe en la tabla recalcula el mes', async () => {
  const app = await cargarApp();
  await irAlMes(app, 'Octubre 2026');
  const antes = cuenta(app, 'Cuenta corriente');
  const celda = [...app.d.querySelectorAll('#v-mes .ev')].find(e => e.dataset.ep.endsWith('.real') && e.closest('tr').textContent.includes('Comida'));
  const anterior = euros(celda.textContent);
  celda.click(); await app.espera(10);
  const input = app.$('#v-mes input.inl'); input.value = String(anterior + 100).replace('.', ',');
  input.dispatchEvent(new app.w.KeyboardEvent('keydown', { key: 'Enter' })); await app.espera(80);
  assert.ok(Math.abs(cuenta(app, 'Cuenta corriente') - (antes - 100)) < 0.02);
});

test('al reimportar el Excel detecta meses nuevos y cambios', async () => {
  const app = await cargarApp();
  const wb = XLSX.read(app.xlsx, { type: 'buffer', cellFormula: true, cellDates: true });
  wb.Sheets['Noviembre 2026'].F11 = { t: 'n', v: 999 };                 // previsto de Comida
  XLSX.utils.book_append_sheet(wb, JSON.parse(JSON.stringify(wb.Sheets['Diciembre 2026'])), 'Enero 2027');
  await soltarExcel(app, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  const resumen = app.$('#v-importar p').textContent;
  assert.match(resumen, /1 nuevo/);
  assert.match(resumen, /1 con cambios/);
  assert.match(app.$('#v-importar').textContent, /Comida \(previsto\)/);
  app.$('[data-act=aplicar]').click(); await app.espera(200);
  await app.ir('mes');
  assert.ok([...app.d.querySelectorAll('#msel option')].some(o => o.textContent === 'Enero 2027'));
});

test('el modo oculto tapa todas las cifras y un toque destapa una', async () => {
  const app = await cargarApp();
  await irAlMes(app, 'Noviembre 2026');
  app.$('#btn-priv').click(); await app.espera(30);
  assert.ok(app.d.body.classList.contains('priv'));
  const tapadas = app.d.querySelectorAll('#v-mes .amt:not(.show)');
  assert.ok(tapadas.length > 50);
  tapadas[0].click();
  assert.ok(tapadas[0].classList.contains('show'));
});
