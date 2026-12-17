// Conexión con Firebase: inicio de sesión con correo y contraseña, y base de datos Firestore.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot,
  setDoc, updateDoc, deleteDoc, addDoc, writeBatch, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const cfg = window.FIREBASE_CONFIG;
const sinConfig = !cfg || !cfg.apiKey || String(cfg.apiKey).includes('PEGA_AQUI');
if (sinConfig || new URLSearchParams(location.search).has('demo')) {
  // Sin Firebase configurado: demo con datos ficticios guardados solo en este navegador.
  await import('./demo.js');
} else {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  auth.languageCode = 'es';
  let fs;
  try {
    fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    fs = initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  // Firestore no admite nombres de campo vacíos ni reservados: se quitan antes de guardar.
  const clean = o => Array.isArray(o) ? o.map(clean) : (o && typeof o === 'object')
    ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k.trim() !== '' && !/^__.*__$/.test(k) && v !== undefined).map(([k, v]) => [k, clean(v)])) : o;
  const B = {
    onAuth(cb) { return onAuthStateChanged(auth, u => cb(u ? { email: u.email, name: u.displayName } : null)); },
    signIn(email, password) { return signInWithEmailAndPassword(auth, email, password); },
    resetPassword(email) { return sendPasswordResetEmail(auth, email); },
    signOut() { return signOut(auth); },
    listen(h) {
      const meta = { includeMetadataChanges: true };
      const u1 = onSnapshot(collection(fs, 'meses'), meta,
        s => h.months(Object.fromEntries(s.docs.map(d => [d.id, d.data()])), s.metadata.fromCache), h.error);
      const u2 = onSnapshot(collection(fs, 'apuntes'), meta,
        s => h.apuntes(s.docs.map(d => ({ ...d.data(), id: d.id })), s.metadata.fromCache), h.error);
      const u3 = onSnapshot(doc(fs, 'extra', 'general'), meta,
        s => h.extra(s.exists() ? s.data() : null, s.metadata.fromCache), h.error);
      const u4 = onSnapshot(doc(fs, 'config', 'telegram'), s => h.config(s.exists() ? s.data() : null), h.error);
      return () => { u1(); u2(); u3(); u4(); };
    },
    setMonth(id, d) { return setDoc(doc(fs, 'meses', id), clean(d)); },
    setMonthData(id, data) { return updateDoc(doc(fs, 'meses', id), { data: clean(data), editado: Date.now() }); },
    deleteMonth(id) { return deleteDoc(doc(fs, 'meses', id)); },
    addApunte(d) { return addDoc(collection(fs, 'apuntes'), clean(d)); },
    setApunte(id, d) { return setDoc(doc(fs, 'apuntes', id), clean(d)); },
    deleteApunte(id) { return deleteDoc(doc(fs, 'apuntes', id)); },
    async applyImport({ months, extra, hojas, deleteApuntes }) {
      const ops = [];
      for (const [id, d] of months) ops.push(b => b.set(doc(fs, 'meses', id), clean(d)));
      if (extra) ops.push(b => b.set(doc(fs, 'extra', 'general'), clean(extra)));
      if (hojas) {
        const prev = await getDocs(collection(fs, 'hojas'));
        const keep = new Set(hojas.order.map((n, i) => 'h' + String(i).padStart(3, '0')));
        prev.forEach(d => { if (!keep.has(d.id)) ops.push(b => b.delete(d.ref)); });
        hojas.order.forEach((name, i) => ops.push(b => b.set(doc(fs, 'hojas', 'h' + String(i).padStart(3, '0')), clean({ name, orden: i, cells: hojas.raw[name].cells }))));
      }
      for (const id of deleteApuntes || []) ops.push(b => b.delete(doc(fs, 'apuntes', id)));
      for (let i = 0; i < ops.length; i += 100) {
        const b = writeBatch(fs);
        ops.slice(i, i + 100).forEach(f => f(b));
        await b.commit();
      }
    },
    saveTelegram(cfg) { return setDoc(doc(fs, 'config', 'telegram'), clean(cfg)); },
    async loadHojas() {
      const s = await getDocs(collection(fs, 'hojas'));
      const arr = s.docs.map(d => d.data()).sort((a, b) => a.orden - b.orden);
      return { order: arr.map(x => x.name), raw: Object.fromEntries(arr.map(x => [x.name, { cells: x.cells || {} }])) };
    }
  };
  window.CCB = B;
  dispatchEvent(new Event('cc-backend'));
}
