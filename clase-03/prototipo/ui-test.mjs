// Prueba de la UI en Chromium (hora fija: vie 2026-10-30 21:09 Buenos Aires).
// Ejecutar: node ui-test.mjs  (requiere haber corrido node build.mjs)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright');

const URL = 'file:///home/claude/prototipo-turnos/dist/test.html';
const FIXED = Date.parse('2026-10-31T00:09:00Z');
const shots = '/home/claude/prototipo-turnos/dist/shots';
import { mkdirSync } from 'node:fs';
mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();
const errores = [];
const resultados = [];
async function paso(nombre, fn) {
  try {
    await fn();
    resultados.push(['✓', nombre]);
    console.log('  ✓', nombre);
  } catch (e) {
    resultados.push(['✗', nombre]);
    console.log('  ✗', nombre, '\n     ', String(e.message).split('\n').slice(0, 3).join(' | '));
  }
}

async function nuevaPagina(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'light', ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errores.push('console: ' + m.text()));
  await page.addInitScript((t) => {
    Date.now = () => t;
  }, FIXED);
  await page.goto(URL);
  await page.waitForSelector('text=Turnero');
  return page;
}
const toastTexto = (page) => page.locator('[aria-live="polite"]').innerText();

const page = await nuevaPagina();

console.log('\nFlujo 1 · Cliente');
await paso('carga inicial: Vista Cliente, sesión Lucía Pérez, hora simulada', async () => {
  assert.ok(await page.getByRole('tab', { name: /Vista Cliente/ }).getAttribute('aria-selected') === 'true');
  assert.match(await page.locator('#sesion').inputValue(), /U-lucia/);
  assert.match(await page.locator('header').innerText(), /vie 30 oct 21:09/);
});
let proximosAntes;
await paso('Mis turnos muestra exactamente los 3 próximos de Lucía y ninguno ajeno (AUT-03)', async () => {
  await page.getByRole('tab', { name: /Mis turnos/ }).click();
  proximosAntes = await page.locator('article').count();
  assert.equal(proximosAntes, 3, 'Lucía tiene 3 próximos en la semilla, hay ' + proximosAntes);
  const txt = (await page.locator('article').allInnerTexts()).join('\n');
  for (const propio of ['T-1011', 'T-1016', 'T-1018']) assert.ok(txt.includes(propio), 'falta el turno propio ' + propio);
  for (const ajeno of ['T-1012', 'T-1013', 'T-1014', 'T-1015', 'T-1017']) assert.ok(!txt.includes(ajeno), 'aparece el turno ajeno ' + ajeno);
  await page.getByRole('tab', { name: /Reservar/ }).click();
});
let slotTxt;
await paso('HU-01/02: elegir horario y confirmar → turno confirmado', async () => {
  const slot = page.getByRole('button', { name: /^\d\d:\d\d$/ }).first();
  slotTxt = (await slot.innerText()).trim();
  await slot.click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  await page.waitForSelector('text=¡Turno confirmado!');
  assert.match(await toastTexto(page), /Turno confirmado/);
});
await paso('HU-03: aparece el límite de cancelación y el email en la bandeja', async () => {
  assert.match(await page.locator('main').innerText(), /sin penalidad hasta/);
  await page.getByRole('tab', { name: /Emails/ }).click();
  assert.match(await page.locator('#herramientas').innerText(), /Turno confirmado: Consulta general/);
});
await paso('INV-11: reenviar la misma solicitud no duplica el turno', async () => {
  await page.getByRole('button', { name: /Reenviar la solicitud/ }).click();
  assert.match(await toastTexto(page), /Reintento detectado/);
  await page.getByRole('tab', { name: /Mis turnos/ }).click();
  assert.equal(await page.locator('article').count(), proximosAntes + 1);
  await page.getByRole('tab', { name: /Reservar/ }).click();
});
await paso('EB-02.1: otro cliente gana el slot → 409 HORARIO_NO_DISPONIBLE con sugerencias', async () => {
  const slots = page.getByRole('button', { name: /^\d\d:\d\d$/ });
  await slots.nth(2).click();
  await page.getByRole('button', { name: /Simular que otro cliente reserva/ }).click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  const t = await page.locator('main').innerText();
  assert.match(t, /409/);
  assert.match(t, /HORARIO_NO_DISPONIBLE/);
  assert.match(t, /horarios libres más cercanos/i);
});
await paso('INV-02b: mismo cliente, otro profesional, horario superpuesto → 409 CLIENTE_CON_TURNO_SOLAPADO', async () => {
  // Lucía ya tiene Consulta extendida con Sofía el vie 6 nov 14:15–15:15; Martín ofrece Consulta general a las 14:15.
  await page.getByRole('button', { name: /Consulta general/ }).first().click();
  await page.getByRole('button', { name: /Martín Ruiz/ }).click();
  await page.getByRole('button', { name: 'Días siguientes' }).click();
  await page.locator('button[aria-label^="vie 6 nov"]').click();
  await page.getByRole('button', { name: '14:15', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  const t = await page.locator('main').innerText();
  assert.match(t, /409/);
  assert.match(t, /CLIENTE_CON_TURNO_SOLAPADO/);
  // y el turno no se creó
  await page.getByRole('tab', { name: /Mis turnos/ }).click();
  assert.equal(await page.locator('article').count(), proximosAntes + 1);
  await page.getByRole('tab', { name: /Reservar/ }).click();
});
await paso('INV-03: cliente con email sin verificar → banner y EMAIL_NO_VERIFICADO', async () => {
  await page.locator('#sesion').selectOption('U-valentina');
  assert.match(await page.locator('main').innerText(), /Tu email no está verificado/);
  await page.getByRole('button', { name: /^\d\d:\d\d$/ }).first().click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  const t = await page.locator('main').innerText();
  assert.match(t, /EMAIL_NO_VERIFICADO/);
  await page.getByRole('button', { name: /Verificar email \(simulado\)/ }).first().click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  await page.waitForSelector('text=¡Turno confirmado!');
  await page.locator('#sesion').selectOption('U-lucia');
});
await paso('INV-03: teléfono inválido → mensajes por campo', async () => {
  await page.getByRole('button', { name: /^\d\d:\d\d$/ }).first().click().catch(() => {});
  const det = page.locator('details').first();
  await det.locator('summary').click();
  await page.locator('#c-tel').fill('1234');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  assert.match(await page.locator('main').innerText(), /Ingresá un celular argentino/);
  await page.locator('#c-tel').fill('011 15 4567-8901');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  assert.equal(await page.locator('#c-tel').inputValue(), '+5491145678901');
});

console.log('\nINV-01 · ventana de cancelación con reloj simulado');
await paso('límite exacto (−2 h) → se puede cancelar', async () => {
  await page.getByRole('tab', { name: /Mis turnos/ }).click();
  await page.getByRole('tab', { name: /Reloj/ }).click();
  await page.getByRole('button', { name: /Límite exacto/ }).click();
  assert.match(await page.locator('#herramientas').innerText(), /Reloj congelado/);
  await page.locator('article').first().getByRole('button', { name: 'Cancelar turno' }).click();
  await page.getByRole('button', { name: 'Sí, cancelar turno' }).click();
  assert.match(await toastTexto(page), /Turno cancelado/);
});
await paso('1 minuto después del límite → CANCELACION_FUERA_DE_VENTANA y el turno sigue confirmado', async () => {
  const antes = await page.locator('article').count();
  await page.getByRole('button', { name: /1 minuto después del límite/ }).click();
  await page.locator('article').first().getByRole('button', { name: 'Cancelar turno' }).click();
  await page.getByRole('button', { name: 'Sí, cancelar turno' }).click();
  const t = await toastTexto(page);
  assert.match(t, /CANCELACION_FUERA_DE_VENTANA/);
  assert.match(t, /INV-01/);
  assert.equal(await page.locator('article').count(), antes);
});
await paso('turno ya iniciado: no se puede cancelar', async () => {
  await page.getByRole('button', { name: /Inicio del turno/ }).click();
  // al iniciar deja de ser "próximo" solo cuando termina; la tarjeta sigue y el dominio rechaza
  const card = page.locator('article').first();
  if (await card.getByRole('button', { name: 'Cancelar turno' }).count()) {
    await card.getByRole('button', { name: 'Cancelar turno' }).click();
    await page.getByRole('button', { name: 'Sí, cancelar turno' }).click();
    assert.match(await toastTexto(page), /CANCELACION_FUERA_DE_VENTANA/);
  }
});
await page.screenshot({ path: `${shots}/cliente-mis-turnos.png`, fullPage: true });

console.log('\nFlujo 2 · Administrador');
await page.getByRole('button', { name: /Volver al tiempo real/ }).click();
await page.getByRole('tab', { name: /Vista Administrador/ }).click();
await paso('agenda del administrador con turnos y contacto visible', async () => {
  const t = await page.locator('main').innerText();
  assert.match(t, /Alcance: toda la organización/);
  assert.ok((await page.locator('article').count()) >= 3);
  assert.match(t, /@correo\.com/);
});
await paso('HU-08: cancelar sin motivo → MOTIVO_OBLIGATORIO; con motivo → CANCELADO_PROFESIONAL + email con motivo', async () => {
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).first().click();
  await page.getByRole('button', { name: 'Confirmar cancelación' }).click();
  assert.match(await toastTexto(page), /MOTIVO_OBLIGATORIO/);
  await page.locator('input[id^="mo-"]').first().fill('Profesional con imprevisto');
  await page.getByRole('button', { name: 'Confirmar cancelación' }).click();
  assert.match(await toastTexto(page), /Turno cancelado/);
  await page.getByRole('tab', { name: /Emails/ }).click();
  assert.match(await page.locator('#herramientas').innerText(), /Motivo: Profesional con imprevisto/);
});
await paso('INV-07/HU-09: marcar Completado un turno que no comenzó → TRANSICION_DE_ESTADO_INVALIDA', async () => {
  await page.getByRole('button', { name: 'Completado', exact: true }).first().click();
  assert.match(await toastTexto(page), /TRANSICION_DE_ESTADO_INVALIDA/);
});
await paso('HU-09: tras avanzar el reloj, Completado/Ausente funcionan y se audita', async () => {
  await page.getByRole('tab', { name: /Reloj/ }).click();
  await page.locator('#ref-turno').selectOption({ index: 0 });
  const refId = await page.locator('#ref-turno').inputValue();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  const art = page.locator('article', { hasText: refId });
  await art.getByRole('button', { name: 'Completado', exact: true }).click();
  assert.match(await toastTexto(page), /TRANSICION_DE_ESTADO_INVALIDA/); // todavía no comenzó
  await page.getByRole('button', { name: /Inicio del turno/ }).click();
  await art.getByRole('button', { name: 'Completado', exact: true }).click();
  assert.match(await toastTexto(page), /marcado como completado/);
  await page.getByRole('tab', { name: /Auditoría/ }).click();
  assert.match(await page.locator('#herramientas').innerText(), /Completado/);
  await page.getByRole('tab', { name: /Reloj/ }).click();
  await page.getByRole('button', { name: /Volver al tiempo real/ }).click();
});
await paso('HU-07: bloqueo que pisa un turno → panel de conflicto y resolución', async () => {
  await page.getByRole('tab', { name: /Bloqueos/ }).click();
  // elegir el día del primer turno confirmado futuro del profesional seleccionado
  const dia = await page.evaluate(() => null);
  void dia;
  // Paula tiene turno lun 2 nov 10:00 (semilla)
  await page.locator('#b-fecha').fill('2026-11-02');
  await page.locator('#b-desde').fill('09:00');
  await page.locator('#b-hasta').fill('13:00');
  await page.getByRole('button', { name: 'Crear bloqueo' }).click();
  assert.match(await page.locator('main').innerText(), /El bloqueo pisa \d+ turno/);
  assert.match(await toastTexto(page), /HORARIO_NO_DISPONIBLE/);
  await page.getByRole('button', { name: /Cancelar esos turnos y crear el bloqueo/ }).click();
  assert.match(await toastTexto(page), /Bloqueo creado/);
});
await paso('HU-10: desactivar profesional con turnos futuros → RECURSO_CON_TURNOS_FUTUROS', async () => {
  await page.getByRole('tab', { name: /Equipo y ajustes/ }).click();
  await page.getByRole('button', { name: 'Desactivar' }).nth(1).click(); // Martín Ruiz
  const t = await page.locator('main').innerText();
  assert.match(t, /No se puede desactivar/);
  assert.match(await toastTexto(page), /RECURSO_CON_TURNOS_FUTUROS/);
  await page.getByRole('button', { name: /Cancelar esos turnos y desactivar/ }).click();
  assert.match(await page.locator('main').innerText(), /Inactivo/);
});
await paso('parámetros globales: cambiar la ventana a 24 h', async () => {
  await page.locator('#p-min_cancelacion_horas').fill('24');
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  assert.match(await toastTexto(page), /Parámetro actualizado/);
});
await paso('métricas: tasas, ocupación y ranking de servicios', async () => {
  await page.getByRole('tab', { name: /Métricas/ }).click();
  const t = await page.locator('main').innerText();
  assert.match(t, /cancelación/i);
  assert.match(t, /ocupación/i);
  assert.match(t, /Servicios más reservados/);
  assert.match(t, /Ingreso estimado/);
});
await page.screenshot({ path: `${shots}/admin-metricas.png`, fullPage: true });

console.log('\nRBAC · profesional y pruebas de permisos');
await paso('profesional: alcance propio y sin pestaña "Equipo y ajustes"', async () => {
  await page.locator('#sesion').selectOption('U-sofia');
  const t = await page.locator('main').innerText();
  assert.match(t, /Alcance: solo la agenda de Sofía Benítez/);
  assert.equal(await page.getByRole('tab', { name: /Equipo y ajustes/ }).count(), 0);
  await page.getByRole('tab', { name: /Agenda/ }).click();
  assert.ok(!/Paula Gómez ·|Martín Ruiz ·/.test(await page.locator('article').allInnerTexts().then((a) => a.join('\n'))));
});
await paso('profesional intenta cancelar turno ajeno → 404 AUT-03', async () => {
  await page.getByRole('tab', { name: /Pruebas/ }).click();
  await page.getByRole('button', { name: /Cancelar el turno de otro profesional/ }).click();
  const t = await toastTexto(page);
  assert.match(t, /RECURSO_NO_ENCONTRADO/);
  assert.match(t, /404/);
});
await paso('profesional intenta bloquear agenda ajena y desactivar → NO_AUTORIZADO', async () => {
  await page.getByRole('button', { name: /Bloquear la agenda de otro profesional/ }).click();
  assert.match(await toastTexto(page), /NO_AUTORIZADO/);
  await page.getByRole('button', { name: /Desactivar a un profesional/ }).click();
  assert.match(await toastTexto(page), /NO_AUTORIZADO/);
});
await paso('cliente intenta cancelar turno ajeno / crear bloqueo → 404 / 403', async () => {
  await page.getByRole('tab', { name: /Vista Cliente/ }).click();
  await page.getByRole('tab', { name: /Pruebas/ }).click();
  await page.getByRole('button', { name: /Cancelar el turno de otro cliente/ }).click();
  assert.match(await toastTexto(page), /404/);
  await page.getByRole('button', { name: /Crear un bloqueo de agenda/ }).click();
  assert.match(await toastTexto(page), /NO_AUTORIZADO/);
});
await paso('INV-10: con el email caído la reserva se mantiene y los emails quedan en cola', async () => {
  await page.getByRole('checkbox', { name: /Servicio de email caído/ }).check();
  await page.getByRole('tab', { name: /Reservar/ }).click();
  await page.getByRole('button', { name: /^\d\d:\d\d$/ }).first().click();
  await page.getByRole('button', { name: 'Confirmar turno' }).click();
  await page.waitForSelector('text=¡Turno confirmado!');
  await page.getByRole('tab', { name: /Emails/ }).click();
  assert.match(await page.locator('#herramientas').innerText(), /En cola/);
  await page.getByRole('tab', { name: /Pruebas/ }).click();
  await page.getByRole('checkbox', { name: /Servicio de email caído/ }).uncheck();
  await page.getByRole('tab', { name: /Emails/ }).click();
  await page.getByRole('button', { name: /Reintentar cola/ }).click();
  assert.match(await toastTexto(page), /reenviados desde la cola/);
});

console.log('\nLayout y temas');
await paso('sin scroll horizontal en escritorio (claro) ni en móvil (oscuro)', async () => {
  const ancho = async (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  let a = await ancho(page);
  assert.ok(a.sw <= a.iw + 1, `escritorio: ${a.sw} > ${a.iw}`);
  const m = await nuevaPagina({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2 });
  a = await ancho(m);
  assert.ok(a.sw <= a.iw + 1, `móvil cliente: ${a.sw} > ${a.iw}`);
  await m.getByRole('button', { name: /^\d\d:\d\d$/ }).first().click();
  await m.screenshot({ path: `${shots}/movil-cliente-oscuro.png`, fullPage: true });
  await m.getByRole('tab', { name: /Vista Administrador/ }).click();
  a = await ancho(m);
  assert.ok(a.sw <= a.iw + 1, `móvil admin lista: ${a.sw} > ${a.iw}`);
  await m.getByRole('tab', { name: /Semana/ }).click();
  a = await ancho(m);
  assert.ok(a.sw <= a.iw + 1, `móvil admin semana: ${a.sw} > ${a.iw}`);
  await m.screenshot({ path: `${shots}/movil-admin-oscuro.png`, fullPage: true });
});
const d = await nuevaPagina();
await d.getByRole('button', { name: /^\d\d:\d\d$/ }).first().click();
await d.screenshot({ path: `${shots}/escritorio-cliente-claro.png`, fullPage: true });
await d.getByRole('tab', { name: /Vista Administrador/ }).click();
await d.screenshot({ path: `${shots}/escritorio-admin-claro.png`, fullPage: true });

await browser.close();
const mal = resultados.filter((r) => r[0] === '✗');
console.log(`\n${resultados.length - mal.length}/${resultados.length} pasos OK`);
const unicos = [...new Set(errores)];
console.log(unicos.length ? 'Errores de consola:\n - ' + unicos.join('\n - ') : 'Sin errores de consola ni excepciones');
process.exit(mal.length || unicos.length ? 1 : 0);
