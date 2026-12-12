// Build sin red: esbuild y Tailwind 4 locales, React/íconos desde los módulos globales.
//   node build.mjs          → dist/prototipo-turnos.html (React desde cdnjs, para publicar)
//                              dist/test.html (React embebido, para probar en local)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const TOOLS = '/opt/npm-tools/node_modules';
const GLOBAL = '/home/claude/.npm-global/lib/node_modules';
const esbuild = require(`${TOOLS}/esbuild`);
const { compile } = await import(`${TOOLS}/tailwindcss/dist/lib.mjs`);

const root = dirname(new URL(import.meta.url).pathname);
mkdirSync(`${root}/dist`, { recursive: true });

// ---------- CSS (Tailwind 4) ----------
const sources = readdirSync(root).filter((f) => /\.(jsx|mjs)$/.test(f) && f !== 'build.mjs' && !f.startsWith('test-'));
const candidates = new Set();
for (const f of sources) {
  for (const tok of readFileSync(`${root}/${f}`, 'utf8').matchAll(/[^\s"'`{}<>]+/g)) {
    if (tok[0].length < 120) candidates.add(tok[0]);
  }
}
const compiler = await compile(readFileSync(`${root}/styles.css`, 'utf8'), {
  base: root,
  onDependency() {},
  loadStylesheet: async (id, base) => {
    let path;
    if (id === 'tailwindcss') path = `${TOOLS}/tailwindcss/index.css`;
    else if (id.startsWith('tailwindcss/')) path = `${TOOLS}/tailwindcss/${id.slice(12)}${id.endsWith('.css') ? '' : '.css'}`;
    else path = resolve(base, id);
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') };
  },
});
const css = compiler.build([...candidates]);

// ---------- JS ----------
const shimDir = `${root}/dist/.shims`;
mkdirSync(shimDir, { recursive: true });
const hooks = ['Fragment', 'createElement', 'createContext', 'useState', 'useEffect', 'useLayoutEffect', 'useMemo', 'useCallback', 'useRef', 'useReducer', 'useContext', 'useId', 'cloneElement', 'isValidElement', 'Children', 'forwardRef', 'memo'];
writeFileSync(`${shimDir}/react.js`, `const R = window.React;\nexport default R;\nexport const { ${hooks.join(', ')} } = R;\n`);
writeFileSync(`${shimDir}/react-dom-client.js`, `export const createRoot = (...a) => window.ReactDOM.createRoot(...a);\n`);

async function bundle(prod) {
  const r = await esbuild.build({
    entryPoints: [`${root}/app.jsx`],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2019',
    minify: true,
    legalComments: 'none',
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    loader: { '.jsx': 'jsx' },
    nodePaths: [GLOBAL],
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: prod ? { react: `${shimDir}/react.js`, 'react-dom/client': `${shimDir}/react-dom-client.js` } : {},
    logLevel: 'warning',
  });
  return r.outputFiles[0].text;
}

const prodJs = await bundle(true);
const testJs = await bundle(false);

const TITLE = 'Turnero MVP';
const fontsLink = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Instrument+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">';
const head = (extra) => `<title>${TITLE}</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n${extra}\n<style>\n${css}\n</style>\n<div id="root"></div>\n`;

const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const prod =
  head(fontsLink) +
  `<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>\n` +
  `<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>\n` +
  `<script>\n${safe(prodJs)}\n</script>\n`;
writeFileSync(`${root}/dist/prototipo-turnos.html`, prod);

const test = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n${head('')}<script>\n${safe(testJs)}\n</script></head></html>`;
// el contenedor debe existir antes del script: lo reubicamos dentro de <body>
writeFileSync(
  `${root}/dist/test.html`,
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${TITLE}</title><style>\n${css}\n</style></head><body><div id="root"></div><script>\n${safe(testJs)}\n</script></body></html>`,
);

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
console.log(`css ${kb(css)} · js(prod) ${kb(prodJs)} · js(test, con React) ${kb(testJs)} · prototipo-turnos.html ${kb(prod)}`);
