// Carga la app en un navegador simulado (jsdom) con el backend de demo y el Excel de ejemplo.
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const PUB = path.join(__dirname, '..', '..', 'public');
const leer = f => fs.readFileSync(f, 'utf8');
const script = code => '<script>' + code.split('</script').join('<\\/script') + '</script>';
const cambia = (html, a, b) => html.split(a).join(b);

async function cargarApp({ hash = '' } = {}) {
  const errores = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errores.push(e.message));
  let html = leer(path.join(PUB, 'index.html'));
  html = cambia(html, '<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>', script(leer(require.resolve('xlsx/dist/xlsx.full.min.js'))));
  html = cambia(html, '<script src="parser.js"></script>', script(leer(path.join(PUB, 'parser.js'))));
  html = cambia(html, '<script src="app.js"></script>', script(leer(path.join(PUB, 'app.js'))));
  html = cambia(html, '<script src="firebase-config.js" onerror="window.FIREBASE_CONFIG=null"></script>', '');
  // demo.js es un módulo con await de primer nivel: aquí se envuelve en una función async
  const demo = leer(path.join(PUB, 'demo.js'));
  html = cambia(html, '<script type="module" src="firebase.js"></script>', script('(async()=>{' + demo + '})()'));
  const xlsx = fs.readFileSync(path.join(PUB, 'ejemplo', 'cuentas-ejemplo.xlsx'));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', virtualConsole: vc, url: 'https://demo.test/' + hash,
    beforeParse(w) {
      w.ResizeObserver = class { observe() {} };
      w.fetch = async url => ({ ok: true, arrayBuffer: async () => xlsx.buffer.slice(xlsx.byteOffset, xlsx.byteOffset + xlsx.byteLength) });
      Object.defineProperty(w.SVGElement.prototype, 'clientWidth', { get: () => 800 });
      Object.defineProperty(w.SVGElement.prototype, 'clientHeight', { get: () => 300 });
    },
  });
  const w = dom.window, d = w.document;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => d.querySelector(s);
  const ir = async h => { w.location.hash = h; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await espera(40); };
  // espera a que la demo cargue los datos ficticios
  for (let i = 0; i < 100 && !/lleváis|gastasteis/.test($('#headline').textContent); i++) await espera(50);
  return { w, d, $, ir, espera, errores, xlsx };
}

/** Simula soltar un archivo Excel sobre la página */
async function soltarExcel(app, buf, nombre = 'cuentas.xlsx') {
  const { w, espera } = app;
  const ev = new w.Event('drop', { cancelable: true });
  Object.defineProperty(ev, 'dataTransfer', { value: { files: [{ name: nombre, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }] } });
  w.dispatchEvent(ev);
  for (let i = 0; i < 100 && !app.$('[data-act=aplicar]'); i++) await espera(50);
}

module.exports = { cargarApp, soltarExcel };
