# Cuentas Casa

Aplicación web para llevar las cuentas de una casa **a partir del Excel que ya usas**. Importa el libro,
entiende su estructura (ingresos, bloques de gasto, cuentas, adelantos, recibos de la luz…) y lo convierte
en una app para consultar, editar y apuntar gastos desde el móvil, sincronizada entre varias personas.

**[▶ Probar la demo](https://pedrosuarezmula.github.io/cuentas-casa/)** · funciona sin registrarse, con datos ficticios

> Todos los datos del repositorio y de la demo son **ficticios**. Los genera un script
> ([`scripts/generar-ejemplo.js`](scripts/generar-ejemplo.js)) con personas, conceptos, empresas e importes inventados.

## Qué hace

- **Importa el Excel y detecta los cambios.** Cada vez que vuelves a importarlo, compara el archivo con lo guardado
  y te enseña mes a mes qué es nuevo y qué ha cambiado (por ejemplo «Comida (real): 380,20 → 412,00»). Solo aplica lo que confirmes.
- **Lee el libro tal cual.** Encuentra cada tabla por sus cabeceras («Costo Previsto», «Total», «Cuentas»…), no por
  posiciones fijas. Las sumas escritas a mano en una celda (`=12,40+31,15+…`) se convierten en tickets individuales.
- **Edición directa.** Al tocar cualquier importe o concepto se edita en la propia tabla. Admite sumas como `12,50+3,20`
  y se pueden añadir notas a cada concepto y a cada mes.
- **Recalcula como el Excel.** Totales, cuenta corriente, ahorro acumulado y lo que queda por devolver de cada adelanto
  se recalculan con las mismas fórmulas, y un cambio en un mes se arrastra a los siguientes.
- **Apuntes rápidos.** Se puede apuntar un gasto suelto en cualquier concepto, con nota y fecha.
- **Meses nuevos.** Se crea el mes siguiente a partir del último, con saldos y adelantos arrastrados.
- **Avisos por Telegram.** Cada vez que se añade un gasto, si el mes supera lo previsto, se acerca a los ingresos
  (con un margen configurable) o los supera, llega un mensaje con el gasto añadido y cómo queda el mes.
- **Importes ocultos.** En modo privado todas las cifras salen tapadas hasta que las tocas, como en las apps de los bancos.
- **Visualización.** Resumen anual, gasto por bloque y mes (mapa de calor), evolución de cada concepto, ahorro,
  recibos de la luz y las hojas originales del Excel celda a celda, con sus fórmulas.
- **Varios usuarios y tiempo real.** Con Firebase, los cambios de una persona aparecen al momento en el móvil de la otra.

## Tecnología

| | |
|---|---|
| Interfaz | HTML, CSS y JavaScript sin frameworks, gráficos SVG propios, tema claro y oscuro automático |
| Lectura del Excel | [SheetJS](https://sheetjs.com) en el navegador y un intérprete propio de la estructura del libro ([`parser.js`](public/parser.js)) |
| Datos y usuarios | Firebase Firestore (tiempo real y caché sin conexión) y Firebase Authentication (correo y contraseña) |
| Alojamiento | Firebase Hosting o GitHub Pages (demo) |
| Avisos | API de bots de Telegram, llamada desde el navegador |
| Tests | `node:test` y jsdom: el lector del Excel y la app completa en un navegador simulado |
| CI/CD | GitHub Actions: tests y publicación de la demo en cada push |

## Cómo está hecha

```
Excel (.xlsx) ──► parser.js ──► meses en JSON ──► Firestore / navegador (demo)
                                    │
                    app.js: base del Excel + ediciones + apuntes ──► vista y cálculos
```

- **La base del Excel y los cambios hechos en la app se guardan por separado.** Cada mes guarda `base` (el mes tal como
  vino del Excel) y `data` (las ediciones hechas en la app, si las hay). Los apuntes sueltos van aparte.
- **Los totales mostrados son los del Excel más la diferencia de lo cambiado.** La app calcula cada mes con sus propias
  fórmulas dos veces: con los datos originales y con los editados. Después suma esa diferencia a los totales que guardó Excel.
  Así, si no tocas nada, ves exactamente las cifras del Excel, incluso cuando una fórmula del libro tiene alguna peculiaridad.
  Lo que cambias se propaga a los meses siguientes (ahorro acumulado, adelantos).
- **Un único punto de acceso a los datos.** [`firebase.js`](public/firebase.js) y [`demo.js`](public/demo.js) ofrecen la misma interfaz
  (`listen`, `setMonth`, `addApunte`, `applyImport`…), de modo que la app funciona igual con Firebase o solo en el navegador.

## Estructura

```
public/
  index.html            página y estilos
  app.js                vistas, cálculos, edición, importación, avisos y modo privado
  parser.js             lector del libro de cuentas (navegador y Node)
  firebase.js           conexión con Firebase; si no está configurado, carga la demo
  demo.js               mismo almacenamiento, pero en el navegador (localStorage)
  firebase-config.js    configuración de tu proyecto de Firebase
  ejemplo/cuentas-ejemplo.xlsx   libro ficticio de 24 meses
scripts/generar-ejemplo.js       genera ese libro ficticio
tests/                           tests del lector y de la app
firestore.rules                  quién puede leer y escribir
```

## Probarla en local

```bash
npm install
npm run demo        # http://localhost:8080, modo demo con datos ficticios
npm test            # tests
npm run generar-ejemplo   # vuelve a generar el Excel ficticio
```

## Usarla con tus datos (Firebase)

1. Crea un proyecto en la [consola de Firebase](https://console.firebase.google.com).
2. Ve a *Authentication → Método de acceso* y activa **Correo electrónico/contraseña**. En *Configuración → Acciones del usuario*,
   desmarca «Habilitar la creación (registro)». Después, en *Usuarios → Agregar usuario*, crea los usuarios.
3. Ve a *Firestore Database → Crear base de datos* y elige el **modo de producción**.
4. Ve a *Configuración del proyecto → Tus apps → Web*. Copia la configuración en `public/firebase-config.js`.
5. En `firestore.rules`, pon los correos de los usuarios. Copia `.firebaserc.example` como `.firebaserc` y pon el ID de tu proyecto.
6. Despliega:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy
   ```

7. Abre la dirección que te da Firebase, entra con tu usuario e importa tu Excel.

Tu Excel y tus datos solo viven en tu proyecto de Firebase: `.gitignore` impide subir archivos `.xlsx` al repositorio,
salvo el de ejemplo. Con `?demo` al final de la dirección se puede abrir la demo aunque Firebase esté configurado.

### Formato del Excel

Una hoja por mes llamada «Mes Año» (por ejemplo «Enero 2027») con la estructura del libro de ejemplo: ingresos en la columna A,
bloques de gasto con las cabeceras «Costo Previsto» y «Costo Real» y su fila «Total», una zona «Cuentas», «Cantidad Bloqueada»,
adelantos, «Entretenimiento» (gastos anuales), «Ocio» y la previsión de ocio. Opcionalmente, las hojas «Cuentas Totales» y «Luz».
La app lee los valores ya calculados de las fórmulas, así que el archivo debe guardarse desde Excel, Numbers, LibreOffice o Google Sheets.

## Avisos por Telegram

1. En Telegram, habla con **@BotFather**, escribe `/newbot` y copia el token que te da.
2. En la pestaña **Avisos**, pega el token y guarda. Luego abre tu bot en Telegram y pulsa **Iniciar**.
3. Pulsa **Buscar chats**, activa los avisos, guarda y envía una prueba.

El token se guarda en Firestore, protegido por las reglas de seguridad. No está en el código.

---

### English summary

**Cuentas Casa** turns a household budget spreadsheet into a web app. It parses the workbook in the browser
(SheetJS plus a custom structure parser), detects what changed on every re-import and lets you apply it month by month.
You can edit any value inline, add quick expenses and notes, and roll the month forward, with all totals recomputed
the same way the spreadsheet does. It also sends Telegram alerts when spending exceeds the plan or nears income,
and has a privacy mode that hides every amount until tapped. It syncs in real time through Firebase (Firestore + Auth)
or runs fully in the browser in demo mode. Vanilla JS, no framework, tested with `node:test` and jsdom, deployed with GitHub Actions.
All data in this repository is fictional.

## Licencia

[MIT](LICENSE)
