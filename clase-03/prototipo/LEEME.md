# Turnero MVP — fuentes del prototipo

- `domain.mjs`  Reglas de spec.md como funciones puras (INV-01..INV-11, AUT-01..06).
- `test-domain.mjs`  65 pruebas del dominio (`node test-domain.mjs`).
- `seed.mjs`  Datos de ejemplo relativos a la hora de apertura.
- `store.jsx`, `ui.jsx`, `vista-cliente.jsx`, `vista-admin.jsx`, `herramientas.jsx`, `app.jsx`  Interfaz React.
- `styles.css`  Tokens de color (claro/oscuro) y Tailwind 4.
- `build.mjs`  Genera `dist/prototipo-turnos.html` (React 18.3.1 desde cdnjs) y `dist/test.html`.
- `ui-test.mjs`  26 pasos de prueba en Chromium con Playwright.

Nota: `build.mjs` usa rutas fijas de este entorno (`/opt/npm-tools` y los módulos globales de npm).
En tu máquina, instalá `esbuild`, `tailwindcss@4`, `react`, `react-dom` y `react-icons`, y ajustá las
constantes TOOLS y GLOBAL al inicio del archivo.
