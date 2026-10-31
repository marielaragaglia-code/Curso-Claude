// Pruebas del dominio contra los escenarios Gherkin críticos de historias-de-usuario.md
// Ejecutar: node test-domain.mjs
import assert from 'node:assert/strict';
import * as D from './domain.mjs';

const { MIN, HOUR, localToUtc } = D;
const fails = [];
let n = 0;
function t(nombre, fn) {
  n++;
  try {
    fn();
    console.log('  ✓', nombre);
  } catch (e) {
    fails.push(nombre);
    console.log('  ✗', nombre, '\n    ', e.message.split('\n')[0]);
  }
}
const at = (ymd, hm) => localToUtc(ymd, hm);

// Datos base del spec: Paula Gómez, martes 09-13, grilla 30, "Consulta general" 30 min $15000
function base() {
  const user = (id, nombre, apellido, rol, extra = {}) => ({
    id, nombre, apellido, rol, email: `${nombre.toLowerCase()}@mail.com`, telefono: '+5491123456789',
    email_verificado: true, activo: true, ...extra,
  });
  return {
    params: { ...D.PARAMS_DEFECTO },
    seq: { turno: 100, aud: 0, email: 0, bloq: 0 },
    users: [
      user('U-lucia', 'Lucía', 'Pérez', 'CLIENTE'),
      user('U-juan', 'Juan', 'Díaz', 'CLIENTE'),
      user('U-vale', 'Valentina', 'Sosa', 'CLIENTE', { email_verificado: false }),
      user('U-paula', 'Paula', 'Gómez', 'PROFESIONAL'),
      user('U-martin', 'Martín', 'Ruiz', 'PROFESIONAL'),
      user('U-admin', 'Ana', 'Ledesma', 'ADMIN'),
    ],
    profesionales: [
      { id: 'P-paula', usuario_id: 'U-paula', slot_min: 30, activo: true, servicios: ['S-cg', 'S-60'], disponibilidad: [{ dia: 2, inicio: '09:00', fin: '13:00' }] },
      { id: 'P-martin', usuario_id: 'U-martin', slot_min: 30, activo: true, servicios: ['S-cg'], disponibilidad: [{ dia: 2, inicio: '09:00', fin: '13:00' }] },
    ],
    servicios: [
      { id: 'S-cg', nombre: 'Consulta general', duracion_min: 30, precio: 15000, activo: true },
      { id: 'S-60', nombre: 'Consulta extendida', duracion_min: 60, precio: 26000, activo: true },
      { id: 'S-x', nombre: 'Control anual', duracion_min: 30, precio: 9000, activo: true },
    ],
    bloqueos: [],
    turnos: [],
    auditoria: [],
    emails: [],
  };
}
const FRI = at('2026-10-30', '20:00'); // viernes 20:00
const lucia = { id: 'U-lucia', rol: 'CLIENTE' };
const juan = { id: 'U-juan', rol: 'CLIENTE' };
const admin = { id: 'U-admin', rol: 'ADMIN' };
const paulaA = { id: 'U-paula', rol: 'PROFESIONAL' };
const martinA = { id: 'U-martin', rol: 'PROFESIONAL' };
const ctx = (actor, now = FRI, extra = {}) => ({ now, actor, ...extra });
const reservaIn = (ymd, hm, extra = {}) => ({ profesional_id: 'P-paula', servicio_id: 'S-cg', inicio: at(ymd, hm), ...extra });
function conTurno(s, c, ymd, hm, prof = 'P-paula', serv = 'S-cg') {
  const r = D.reservar(s, ctx(c), { profesional_id: prof, servicio_id: serv, inicio: at(ymd, hm) });
  assert.ok(r.ok, 'precondición de reserva falló: ' + r.message);
  return r;
}

console.log('\nHU-01 · Disponibilidad');
t('lista solo slots libres (turno 10:00 + bloqueo 12:00-13:00)', () => {
  let s = base();
  s = conTurno(s, juan, '2026-11-03', '10:00').state;
  s = D.crearBloqueo(s, ctx(admin), { profesional_id: 'P-paula', inicio: at('2026-11-03', '12:00'), fin: at('2026-11-03', '13:00'), motivo: 'Congreso' }).state;
  const r = D.slotsLibres(s, FRI, 'P-paula', 'S-cg', '2026-11-03');
  assert.deepEqual(r.slots.map((x) => D.hhmm(x.inicio)), ['09:00', '09:30', '10:30', '11:00', '11:30']);
});
t('no ofrece slots dentro de la anticipación mínima (09:20 → primer slot 10:30)', () => {
  const r = D.slotsLibres(base(), at('2026-11-03', '09:20'), 'P-paula', 'S-cg', '2026-11-03');
  assert.equal(D.hhmm(r.slots[0].inicio), '10:30');
  assert.ok(!r.slots.some((x) => ['09:00', '09:30', '10:00'].includes(D.hhmm(x.inicio))));
});
t('servicio de 60 min no entra pasando por un bloqueo 12:30-13:00 (slot 12:00 no se ofrece)', () => {
  let s = base();
  s = D.crearBloqueo(s, ctx(admin), { profesional_id: 'P-paula', inicio: at('2026-11-03', '12:30'), fin: at('2026-11-03', '13:00'), motivo: 'x' }).state;
  const r = D.slotsLibres(s, FRI, 'P-paula', 'S-60', '2026-11-03');
  assert.ok(!r.slots.some((x) => D.hhmm(x.inicio) === '12:00'));
});
t('profesional sin el servicio → SERVICIO_NO_HABILITADO_PARA_PROFESIONAL', () => {
  const r = D.slotsLibres(base(), FRI, 'P-paula', 'S-x', '2026-11-03');
  assert.equal(r.error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
});
t('fecha pasada → VALIDACION; fuera de horizonte → lista vacía', () => {
  assert.equal(D.slotsLibres(base(), FRI, 'P-paula', 'S-cg', '2026-10-27').error, 'VALIDACION');
  const r = D.slotsLibres(base(), FRI, 'P-paula', 'S-cg', '2027-02-02');
  assert.equal(r.slots.length, 0);
  assert.ok(r.fueraDeHorizonte);
});

console.log('\nHU-02 · Reserva');
t('reserva exitosa: CONFIRMADO, intervalo [10:00,10:30), snapshot, auditoría y emails', () => {
  const r = D.reservar(base(), ctx(lucia), reservaIn('2026-11-03', '10:00'));
  assert.ok(r.ok);
  assert.equal(r.turno.estado, 'CONFIRMADO');
  assert.equal(r.turno.fin - r.turno.inicio, 30 * MIN);
  assert.equal(r.turno.duracion_min_snapshot, 30);
  assert.equal(r.turno.precio_snapshot, 15000);
  assert.equal(r.state.auditoria.length, 1);
  assert.equal(r.state.auditoria[0].estado_anterior, null);
  assert.equal(r.state.auditoria[0].estado_nuevo, 'CONFIRMADO');
  assert.equal(r.state.emails.length, 2);
});
t('INV-05: la duración enviada por el cliente se ignora', () => {
  const r = D.reservar(base(), ctx(lucia), reservaIn('2026-11-03', '10:00', { duracion: 120, duracion_min: 120 }));
  assert.equal(r.turno.fin - r.turno.inicio, 30 * MIN);
});
t('INV-03: email no verificado → EMAIL_NO_VERIFICADO, sin turno', () => {
  const r = D.reservar(base(), ctx({ id: 'U-vale', rol: 'CLIENTE' }), reservaIn('2026-11-03', '10:00'));
  assert.equal(r.error, 'EMAIL_NO_VERIFICADO');
});
t('INV-03: teléfono inválido → CONTACTO_INVALIDO', () => {
  const s = base();
  s.users[0].telefono = '1234';
  assert.equal(D.reservar(s, ctx(lucia), reservaIn('2026-11-03', '10:00')).error, 'CONTACTO_INVALIDO');
});
t('INV-02: horario ocupado → HORARIO_NO_DISPONIBLE con sugerencias', () => {
  const s = conTurno(base(), juan, '2026-11-03', '10:00').state;
  const r = D.reservar(s, ctx(lucia), reservaIn('2026-11-03', '10:00'));
  assert.equal(r.error, 'HORARIO_NO_DISPONIBLE');
  assert.ok(r.sugerencias.length > 0);
});
t('turnos contiguos [10:00,10:30) y [10:30,11:00) NO se solapan', () => {
  const s = conTurno(base(), juan, '2026-11-03', '10:00').state;
  assert.ok(D.reservar(s, ctx(lucia), reservaIn('2026-11-03', '10:30')).ok);
});
t('INV-02c: reservar dentro de un bloqueo → HORARIO_NO_DISPONIBLE', () => {
  let s = base();
  s = D.crearBloqueo(s, ctx(admin), { profesional_id: 'P-paula', inicio: at('2026-11-03', '12:00'), fin: at('2026-11-03', '13:00'), motivo: 'x' }).state;
  assert.equal(D.reservar(s, ctx(lucia), reservaIn('2026-11-03', '12:00')).error, 'HORARIO_NO_DISPONIBLE');
});
t('INV-02b: mismo cliente con otro profesional al mismo horario → CLIENTE_CON_TURNO_SOLAPADO', () => {
  const s = conTurno(base(), lucia, '2026-11-03', '10:00', 'P-martin').state;
  assert.equal(D.reservar(s, ctx(lucia), reservaIn('2026-11-03', '10:00')).error, 'CLIENTE_CON_TURNO_SOLAPADO');
});
const casosTiempo = [
  ['09:30 del mismo día (<60 min)', at('2026-11-03', '09:30'), '2026-11-03', '10:00'],
  ['turno ya pasó', at('2026-11-03', '11:00'), '2026-11-03', '10:00'],
  ['fuera del horizonte de 60 días', FRI, '2027-02-02', '10:00'],
  ['miércoles (fuera de disponibilidad)', FRI, '2026-11-04', '10:00'],
  ['fuera de grilla (10:15)', FRI, '2026-11-03', '10:15'],
];
for (const [nombre, now, ymd, hm] of casosTiempo) {
  t(`rechaza: ${nombre}`, () => {
    assert.equal(D.reservar(base(), ctx(lucia, now), reservaIn(ymd, hm)).error, 'HORARIO_NO_DISPONIBLE');
  });
}
t('INV-06: servicio no asignado al profesional → SERVICIO_NO_HABILITADO_PARA_PROFESIONAL', () => {
  const r = D.reservar(base(), ctx(lucia), { profesional_id: 'P-paula', servicio_id: 'S-x', inicio: at('2026-11-03', '10:00') });
  assert.equal(r.error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
});
t('AUT-01: PROFESIONAL / ADMIN no pueden reservar', () => {
  assert.equal(D.reservar(base(), ctx(paulaA), reservaIn('2026-11-03', '10:00')).error, 'NO_AUTORIZADO');
  assert.equal(D.reservar(base(), ctx(admin), reservaIn('2026-11-03', '10:00')).error, 'NO_AUTORIZADO');
});
t('AUT-02: cliente_id del payload se ignora (siempre el de la sesión)', () => {
  const r = D.reservar(base(), ctx(lucia), reservaIn('2026-11-03', '10:00', { cliente_id: 'U-juan' }));
  assert.equal(r.turno.cliente_id, 'U-lucia');
});
t('INV-11: misma Idempotency-Key no crea un segundo turno', () => {
  const a = D.reservar(base(), ctx(lucia), reservaIn('2026-11-03', '10:00', { idempotency_key: 'k1' }));
  const b = D.reservar(a.state, ctx(lucia), reservaIn('2026-11-03', '10:00', { idempotency_key: 'k1' }));
  assert.ok(b.ok && b.idempotente);
  assert.equal(b.state.turnos.length, 1);
});
t('INV-02 (secuencial): dos reservas del mismo slot → exactamente una gana, la otra 409', () => {
  const a = D.reservar(base(), ctx(lucia), reservaIn('2026-11-03', '10:00'));
  const b = D.reservar(a.state, ctx(juan), reservaIn('2026-11-03', '10:00'));
  assert.ok(a.ok);
  assert.equal(b.error, 'HORARIO_NO_DISPONIBLE');
  assert.equal(b.http, 409);
});
t('INV-10: con el email caído la reserva se mantiene y los emails quedan EN_COLA', () => {
  const r = D.reservar(base(), ctx(lucia, FRI, { emailDown: true }), reservaIn('2026-11-03', '10:00'));
  assert.ok(r.ok);
  assert.ok(r.state.emails.every((e) => e.estado === 'EN_COLA'));
  const rr = D.reintentarEmails(r.state, ctx(lucia));
  assert.ok(rr.state.emails.every((e) => e.estado === 'ENVIADO'));
});

console.log('\nHU-05 · Cancelación por el cliente (INV-01)');
function conTurnoLucia() {
  return conTurno(base(), lucia, '2026-11-03', '10:00');
}
t('dentro de ventana (07:00) → CANCELADO_CLIENTE, libera slot, audita, notifica', () => {
  const { state, turno } = conTurnoLucia();
  const r = D.cancelar(state, ctx(lucia, at('2026-11-03', '07:00')), { turno_id: turno.id });
  assert.ok(r.ok);
  assert.equal(r.turno.estado, 'CANCELADO_CLIENTE');
  assert.ok(D.slotsLibres(r.state, at('2026-11-03', '07:00'), 'P-paula', 'S-cg', '2026-11-03').slots.some((x) => D.hhmm(x.inicio) === '10:00'));
  assert.equal(r.state.auditoria.at(-1).estado_nuevo, 'CANCELADO_CLIENTE');
  assert.equal(r.state.emails.filter((e) => e.tipo === 'CANCELACION').length, 2);
});
t('límite exacto (08:00, faltan 2 h 00 min) → aceptada', () => {
  const { state, turno } = conTurnoLucia();
  assert.ok(D.cancelar(state, ctx(lucia, at('2026-11-03', '08:00')), { turno_id: turno.id }).ok);
});
t('a 1 min del límite (08:01) → CANCELACION_FUERA_DE_VENTANA con límite 08:00', () => {
  const { state, turno } = conTurnoLucia();
  const r = D.cancelar(state, ctx(lucia, at('2026-11-03', '08:01')), { turno_id: turno.id });
  assert.equal(r.error, 'CANCELACION_FUERA_DE_VENTANA');
  assert.equal(r.limite, at('2026-11-03', '08:00'));
  assert.equal(D.getTurno(state, turno.id).estado, 'CONFIRMADO');
});
t('1 h 59 min antes → rechazada', () => {
  const { state, turno } = conTurnoLucia();
  const r = D.cancelar(state, ctx(lucia, at('2026-11-03', '10:00') - (2 * HOUR - MIN)), { turno_id: turno.id });
  assert.equal(r.error, 'CANCELACION_FUERA_DE_VENTANA');
});
t('turno ya comenzado (10:15) → CANCELACION_FUERA_DE_VENTANA', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.cancelar(state, ctx(lucia, at('2026-11-03', '10:15')), { turno_id: turno.id }).error, 'CANCELACION_FUERA_DE_VENTANA');
});
t('turno ya cancelado → TRANSICION_DE_ESTADO_INVALIDA', () => {
  const { state, turno } = conTurnoLucia();
  const a = D.cancelar(state, ctx(lucia, at('2026-11-03', '07:00')), { turno_id: turno.id });
  assert.equal(D.cancelar(a.state, ctx(lucia, at('2026-11-03', '07:00')), { turno_id: turno.id }).error, 'TRANSICION_DE_ESTADO_INVALIDA');
});
t('cliente ajeno → 404 RECURSO_NO_ENCONTRADO y sin cambios', () => {
  const { state, turno } = conTurnoLucia();
  const r = D.cancelar(state, ctx(juan, at('2026-11-03', '07:00')), { turno_id: turno.id });
  assert.equal(r.error, 'RECURSO_NO_ENCONTRADO');
  assert.equal(r.http, 404);
});
t('cambiar el parámetro a 24 h no es retroactivo: se aplica el vigente al intentar', () => {
  const { state, turno } = conTurnoLucia();
  const c = D.cambiarParametro(state, ctx(admin, at('2026-11-03', '07:00')), { clave: 'min_cancelacion_horas', valor: 24 });
  assert.equal(D.cancelar(c.state, ctx(lucia, at('2026-11-03', '07:30')), { turno_id: turno.id }).error, 'CANCELACION_FUERA_DE_VENTANA');
});
t('ventana 0 h: se puede cancelar hasta el instante de inicio (inclusivo)', () => {
  const { state, turno } = conTurnoLucia();
  const c = D.cambiarParametro(state, ctx(admin), { clave: 'min_cancelacion_horas', valor: 0 }).state;
  assert.ok(D.cancelar(c, ctx(lucia, at('2026-11-03', '10:00') - 1), { turno_id: turno.id }).ok);
});

console.log('\nHU-08 · Cancelación por staff (exento de ventana)');
t('admin cancela a las 09:30 con motivo → CANCELADO_PROFESIONAL, email con motivo', () => {
  const { state, turno } = conTurnoLucia();
  const r = D.cancelar(state, ctx(admin, at('2026-11-03', '09:30')), { turno_id: turno.id, motivo: 'Profesional con imprevisto' });
  assert.ok(r.ok);
  assert.equal(r.turno.estado, 'CANCELADO_PROFESIONAL');
  assert.ok(r.state.emails.find((e) => e.para_id === 'U-lucia' && e.tipo === 'CANCELACION').cuerpo.includes('Profesional con imprevisto'));
});
t('motivo obligatorio (vacío o solo espacios)', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.cancelar(state, ctx(admin, at('2026-11-03', '09:30')), { turno_id: turno.id, motivo: '   ' }).error, 'MOTIVO_OBLIGATORIO');
});
t('profesional cancela turno propio; el de otro profesional → 404', () => {
  const propio = conTurnoLucia();
  assert.ok(D.cancelar(propio.state, ctx(paulaA, at('2026-11-03', '09:30')), { turno_id: propio.turno.id, motivo: 'x' }).ok);
  assert.equal(D.cancelar(propio.state, ctx(martinA, at('2026-11-03', '09:30')), { turno_id: propio.turno.id, motivo: 'x' }).error, 'RECURSO_NO_ENCONTRADO');
});
t('estado terminal no se cancela (COMPLETADO)', () => {
  const { state, turno } = conTurnoLucia();
  const m = D.marcarResultado(state, ctx(admin, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'COMPLETADO' });
  assert.equal(D.cancelar(m.state, ctx(admin, at('2026-11-03', '10:50')), { turno_id: turno.id, motivo: 'x' }).error, 'TRANSICION_DE_ESTADO_INVALIDA');
});
t('cancelación de un turno que ya empezó/pasó sin marcar → rechazada (EB-08.2)', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.cancelar(state, ctx(admin, at('2026-11-03', '10:45')), { turno_id: turno.id, motivo: 'x' }).error, 'CANCELACION_FUERA_DE_VENTANA');
});
t('cancelación masiva: cada turno con su auditoría; un fallo no revierte a los demás', () => {
  let s = base();
  s = conTurno(s, lucia, '2026-11-10', '09:00').state;
  s = conTurno(s, juan, '2026-11-10', '09:30').state;
  const ids = s.turnos.map((x) => x.id).concat('T-inexistente');
  const r = D.cancelarVarios(s, ctx(admin), { turno_ids: ids, motivo: 'Ausencia del profesional' });
  assert.ok(r.ok);
  assert.equal(r.cancelados, 2);
  assert.equal(r.resultados.filter((x) => !x.ok).length, 1);
  assert.equal(r.state.auditoria.filter((a) => a.estado_nuevo === 'CANCELADO_PROFESIONAL').length, 2);
});

console.log('\nHU-09 · Resultado y agenda');
t('COMPLETADO / AUSENTE una vez iniciado', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.marcarResultado(state, ctx(paulaA, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'COMPLETADO' }).turno.estado, 'COMPLETADO');
  assert.equal(D.marcarResultado(state, ctx(paulaA, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'AUSENTE' }).turno.estado, 'AUSENTE');
});
t('antes de que comience (09:00) → TRANSICION_DE_ESTADO_INVALIDA', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.marcarResultado(state, ctx(paulaA, at('2026-11-03', '09:00')), { turno_id: turno.id, resultado: 'COMPLETADO' }).error, 'TRANSICION_DE_ESTADO_INVALIDA');
});
t('turno cancelado no puede marcarse COMPLETADO', () => {
  const { state, turno } = conTurnoLucia();
  const c = D.cancelar(state, ctx(lucia, at('2026-11-03', '07:00')), { turno_id: turno.id });
  assert.equal(D.marcarResultado(c.state, ctx(paulaA, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'COMPLETADO' }).error, 'TRANSICION_DE_ESTADO_INVALIDA');
});
t('un cliente no registra resultados (AUT-01)', () => {
  const { state, turno } = conTurnoLucia();
  assert.equal(D.marcarResultado(state, ctx(lucia, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'COMPLETADO' }).error, 'NO_AUTORIZADO');
});
t('INV-09: solo ADMIN corrige un estado final, con motivo', () => {
  const { state, turno } = conTurnoLucia();
  const m = D.marcarResultado(state, ctx(paulaA, at('2026-11-03', '10:45')), { turno_id: turno.id, resultado: 'AUSENTE' }).state;
  assert.equal(D.corregirEstado(m, ctx(paulaA, at('2026-11-03', '11:00')), { turno_id: turno.id, nuevo_estado: 'COMPLETADO', motivo: 'x' }).error, 'NO_AUTORIZADO');
  assert.equal(D.corregirEstado(m, ctx(admin, at('2026-11-03', '11:00')), { turno_id: turno.id, nuevo_estado: 'COMPLETADO', motivo: '' }).error, 'MOTIVO_OBLIGATORIO');
  assert.equal(D.corregirEstado(m, ctx(admin, at('2026-11-03', '11:00')), { turno_id: turno.id, nuevo_estado: 'COMPLETADO', motivo: 'Asistió' }).turno.estado, 'COMPLETADO');
});
t('AUT-04: el profesional solo ve contacto de clientes con turnos con él', () => {
  const { state } = conTurnoLucia();
  assert.ok(D.puedeVerContacto(state, paulaA, 'U-lucia'));
  assert.ok(!D.puedeVerContacto(state, martinA, 'U-lucia'));
  assert.ok(D.puedeVerContacto(state, admin, 'U-lucia'));
});
t('métricas: tasas sobre el total del período (6 completados, 2 cancelados, 2 ausentes)', () => {
  const s = base();
  s.turnos = [];
  const mk = (i, estado) => ({ id: `T${i}`, cliente_id: 'U-lucia', profesional_id: 'P-paula', servicio_id: 'S-cg', inicio: FRI + (i + 1) * HOUR, fin: FRI + (i + 1) * HOUR + 30 * MIN, duracion_min_snapshot: 30, precio_snapshot: 15000, estado });
  ['COMPLETADO', 'COMPLETADO', 'COMPLETADO', 'COMPLETADO', 'COMPLETADO', 'COMPLETADO', 'CANCELADO_CLIENTE', 'CANCELADO_CLIENTE', 'AUSENTE', 'AUSENTE'].forEach((e, i) => s.turnos.push(mk(i, e)));
  const m = D.metricas(s, admin, FRI, 'prox14');
  assert.equal(m.total, 10);
  assert.equal(m.tasaCancelacion, 0.2);
  assert.equal(m.tasaAusentismo, 0.2);
  assert.equal(m.ingreso, 6 * 15000);
});
t('métricas: el profesional ve solo las propias; el cliente → NO_AUTORIZADO', () => {
  const { state } = conTurnoLucia();
  assert.equal(D.metricas(state, martinA, FRI, 'todo').total, 0);
  assert.equal(D.metricas(state, paulaA, FRI, 'todo').total, 1);
  assert.equal(D.metricas(state, lucia, FRI, 'todo').error, 'NO_AUTORIZADO');
});

console.log('\nHU-07 · Bloqueos (INV-02c)');
const blq = (ini, fin, extra = {}) => ({ profesional_id: 'P-paula', inicio: at('2026-11-10', ini), fin: at('2026-11-10', fin), motivo: 'Congreso', ...extra });
t('bloqueo sin turnos → guardado', () => {
  assert.ok(D.crearBloqueo(base(), ctx(admin), blq('09:00', '13:00')).ok);
});
t('bloqueo que solapa un turno confirmado → HORARIO_NO_DISPONIBLE con conflictos, sin crear', () => {
  const s = conTurno(base(), juan, '2026-11-10', '10:00').state;
  const r = D.crearBloqueo(s, ctx(admin), blq('09:00', '13:00'));
  assert.equal(r.error, 'HORARIO_NO_DISPONIBLE');
  assert.equal(r.conflictos.length, 1);
  assert.equal(s.bloqueos.length, 0);
});
t('tras cancelar el turno en conflicto, el bloqueo se guarda', () => {
  let s = conTurno(base(), juan, '2026-11-10', '10:00');
  const c = D.cancelar(s.state, ctx(admin), { turno_id: s.turno.id, motivo: 'Profesional no disponible' });
  assert.ok(D.crearBloqueo(c.state, ctx(admin), blq('09:00', '13:00')).ok);
});
t('bloqueo contiguo a un turno (10:30-12:00) → sin conflicto', () => {
  const s = conTurno(base(), juan, '2026-11-10', '10:00').state;
  assert.ok(D.crearBloqueo(s, ctx(admin), blq('10:30', '12:00')).ok);
});
t('rango inválido y rango pasado → VALIDACION', () => {
  assert.equal(D.crearBloqueo(base(), ctx(admin), blq('13:00', '09:00')).error, 'VALIDACION');
  assert.equal(D.crearBloqueo(base(), ctx(admin, at('2026-11-11', '09:00')), blq('09:00', '13:00')).error, 'VALIDACION');
});
t('profesional sobre agenda ajena y cliente → NO_AUTORIZADO', () => {
  assert.equal(D.crearBloqueo(base(), ctx(martinA), blq('09:00', '13:00')).error, 'NO_AUTORIZADO');
  assert.equal(D.crearBloqueo(base(), ctx(lucia), blq('09:00', '13:00')).error, 'NO_AUTORIZADO');
});
t('eliminar bloqueo libera los slots', () => {
  const r = D.crearBloqueo(base(), ctx(admin), blq('09:00', '13:00'));
  const e = D.eliminarBloqueo(r.state, ctx(admin), { bloqueo_id: r.bloqueo.id });
  assert.equal(D.slotsLibres(e.state, FRI, 'P-paula', 'S-cg', '2026-11-10').slots.length, 8);
});

console.log('\nHU-10 · Bajas (INV-08)');
t('profesional con turnos futuros → RECURSO_CON_TURNOS_FUTUROS con lista; sigue activo', () => {
  let s = base();
  s = conTurno(s, lucia, '2026-11-10', '09:00').state;
  const r = D.desactivarProfesional(s, ctx(admin), { profesional_id: 'P-paula' });
  assert.equal(r.error, 'RECURSO_CON_TURNOS_FUTUROS');
  assert.equal(r.turnos.length, 1);
  assert.ok(D.getProf(s, 'P-paula').activo);
});
t('tras cancelar los turnos futuros se desactiva; deja de aparecer y no puede reservarse', () => {
  let s = conTurno(base(), lucia, '2026-11-10', '09:00');
  const c = D.cancelar(s.state, ctx(admin), { turno_id: s.turno.id, motivo: 'Baja' });
  const d = D.desactivarProfesional(c.state, ctx(admin), { profesional_id: 'P-paula' });
  assert.ok(d.ok);
  assert.ok(!D.getUser(d.state, 'U-paula').activo); // AUT-06
  assert.equal(D.slotsLibres(d.state, FRI, 'P-paula', 'S-cg', '2026-11-10').error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
});
t('sin turnos futuros (solo pasados/cancelados) → inmediata', () => {
  assert.ok(D.desactivarProfesional(base(), ctx(admin), { profesional_id: 'P-martin' }).ok);
});
t('un profesional no desactiva a nadie (ni a sí mismo)', () => {
  assert.equal(D.desactivarProfesional(base(), ctx(paulaA), { profesional_id: 'P-paula' }).error, 'NO_AUTORIZADO');
});
t('servicio con turnos futuros → mismo error (EB-10.4)', () => {
  const s = conTurno(base(), lucia, '2026-11-10', '09:00').state;
  assert.equal(D.desactivarServicio(s, ctx(admin), { servicio_id: 'S-cg' }).error, 'RECURSO_CON_TURNOS_FUTUROS');
});
t('parámetros: solo ADMIN, entero en rango', () => {
  assert.equal(D.cambiarParametro(base(), ctx(paulaA), { clave: 'min_cancelacion_horas', valor: 5 }).error, 'NO_AUTORIZADO');
  assert.equal(D.cambiarParametro(base(), ctx(admin), { clave: 'min_cancelacion_horas', valor: -1 }).error, 'VALIDACION');
  assert.equal(D.cambiarParametro(base(), ctx(admin), { clave: 'min_cancelacion_horas', valor: 1.5 }).error, 'VALIDACION');
});

console.log('\nINV-03 · Contacto');
t('normalización de teléfonos argentinos a E.164', () => {
  const casos = {
    '11 2345-6789': '+5491123456789',
    '011 15 2345-6789': '+5491123456789',
    '+54 9 11 2345 6789': '+5491123456789',
    '+5491123456789': '+5491123456789',
    '1123456789': '+5491123456789',
  };
  for (const [raw, esp] of Object.entries(casos)) assert.equal(D.normalizarTelefonoAR(raw), esp, raw);
  for (const mala of ['', 'abc', '1234', '15 2345 6789', '+1 415 555 2671']) assert.equal(D.normalizarTelefonoAR(mala), null, mala);
});
t('email: normaliza a minúsculas; rechaza formato inválido; nombre vacío', () => {
  assert.equal(D.validarContacto({ nombre: 'A', apellido: 'B', email: ' A@B.COM ', telefono: '11 2345 6789' }).contacto.email, 'a@b.com');
  assert.equal(D.validarContacto({ nombre: 'A', apellido: 'B', email: 'a@b', telefono: '11 2345 6789' }).campos.email !== undefined, true);
  assert.equal(D.validarContacto({ nombre: '  ', apellido: 'B', email: 'a@b.com', telefono: '11 2345 6789' }).campos.nombre !== undefined, true);
});
t('cambiar el email obliga a verificarlo de nuevo y bloquea reservas hasta entonces', () => {
  const s = base();
  const u = s.users[0];
  const a = D.actualizarContacto(s, ctx(lucia), { nombre: u.nombre, apellido: u.apellido, email: 'nuevo@mail.com', telefono: u.telefono });
  assert.ok(a.ok && a.cambioEmail);
  assert.equal(D.reservar(a.state, ctx(lucia), reservaIn('2026-11-03', '10:00')).error, 'EMAIL_NO_VERIFICADO');
  const v = D.verificarEmail(a.state, ctx(lucia));
  assert.ok(D.reservar(v.state, ctx(lucia), reservaIn('2026-11-03', '10:00')).ok);
});

console.log('\nINV-07 · Máquina de estados');
t('los estados terminales no admiten ninguna transición', () => {
  for (const e of ['CANCELADO_CLIENTE', 'CANCELADO_PROFESIONAL', 'COMPLETADO', 'AUSENTE']) assert.deepEqual(D.TRANSICIONES[e], []);
  assert.equal(D.TRANSICIONES.CONFIRMADO.length, 4);
});
t('INV-02 (propiedad): ninguna secuencia aleatoria de reservas deja turnos solapados', () => {
  let s = base();
  s.profesionales[0].disponibilidad = [1, 2, 3, 4, 5].map((d) => ({ dia: d, inicio: '09:00', fin: '13:00' }));
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const clientes = [lucia, juan];
  for (let i = 0; i < 400; i++) {
    const dia = ['2026-11-02', '2026-11-03', '2026-11-04'][Math.floor(rnd() * 3)];
    const hm = ['09:00', '09:30', '10:00', '10:30', '11:00'][Math.floor(rnd() * 5)];
    const serv = rnd() < 0.5 ? 'S-cg' : 'S-60';
    const r = D.reservar(s, ctx(clientes[i % 2]), { profesional_id: 'P-paula', servicio_id: serv, inicio: at(dia, hm) });
    if (r.ok) s = r.state;
  }
  const act = s.turnos.filter((x) => x.estado === 'CONFIRMADO');
  assert.ok(act.length > 3);
  for (let i = 0; i < act.length; i++)
    for (let j = i + 1; j < act.length; j++) {
      if (act[i].profesional_id === act[j].profesional_id) assert.ok(!D.overlaps(act[i].inicio, act[i].fin, act[j].inicio, act[j].fin));
      if (act[i].cliente_id === act[j].cliente_id) assert.ok(!D.overlaps(act[i].inicio, act[i].fin, act[j].inicio, act[j].fin));
    }
});

console.log('\nEB-06.4 · duración compatible con la grilla (propuesta INV-12)');
t('servicio de 20 min con grilla de 30 → no habilitado (no se ofrecen ni se aceptan reservas)', () => {
  const s = base();
  s.servicios.push({ id: 'S-20', nombre: 'Control rápido', duracion_min: 20, precio: 8000, activo: true });
  s.profesionales[0].servicios.push('S-20');
  assert.equal(D.duracionCompatible(s.profesionales[0], s.servicios[3]), false);
  assert.equal(D.verificarHabilitacion(s, 'P-paula', 'S-20').error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
  assert.equal(D.slotsLibres(s, FRI, 'P-paula', 'S-20', '2026-11-03').error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
  const r = D.reservar(s, ctx(lucia), { profesional_id: 'P-paula', servicio_id: 'S-20', inicio: at('2026-11-03', '10:00') });
  assert.equal(r.error, 'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL');
});
t('duraciones múltiplos de la grilla (30 y 60 con grilla 30) siguen siendo válidas', () => {
  const s = base();
  assert.ok(D.duracionCompatible(s.profesionales[0], s.servicios[0]));
  assert.ok(D.duracionCompatible(s.profesionales[0], s.servicios[1]));
});

console.log('\nAUT · matriz RBAC completa (rol × acción)');
{
  // Estado: turno de Juan con Paula el mar 3-nov 10:00; bloqueo de Paula; turno completado para corregirEstado.
  const ANON = null;
  const roles = { ANONIMO: ANON, 'CLIENTE (otro)': lucia, 'CLIENTE (dueño)': juan, 'PROFESIONAL (propio)': paulaA, 'PROFESIONAL (ajeno)': martinA, ADMIN: admin };
  const T0 = at('2026-11-03', '10:00');
  const DESPUES = at('2026-11-03', '11:00');
  const armar = () => {
    let s = base();
    s = conTurno(s, juan, '2026-11-03', '10:00').state;
    s = D.crearBloqueo(s, ctx(admin), { profesional_id: 'P-paula', inicio: at('2026-11-04', '10:00'), fin: at('2026-11-04', '11:00'), motivo: 'x' }).state;
    return s;
  };
  const turnoId = armar().turnos[0].id;
  const bloqueoId = armar().bloqueos[0].id;
  const OK = true;
  const NA = 'NO_AUTORIZADO';
  const NF = 'RECURSO_NO_ENCONTRADO';
  // acción → { run(s, actor), esperado por rol }
  const acciones = {
    reservar: {
      run: (s, a) => D.reservar(s, ctx(a), { profesional_id: 'P-paula', servicio_id: 'S-cg', inicio: at('2026-11-03', '11:00') }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': OK, 'CLIENTE (dueño)': OK, 'PROFESIONAL (propio)': NA, 'PROFESIONAL (ajeno)': NA, ADMIN: NA },
    },
    'cancelar turno': {
      run: (s, a) => D.cancelar(s, ctx(a), { turno_id: turnoId, motivo: 'motivo de prueba' }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NF, 'CLIENTE (dueño)': OK, 'PROFESIONAL (propio)': OK, 'PROFESIONAL (ajeno)': NF, ADMIN: OK },
    },
    'marcar resultado': {
      run: (s, a) => D.marcarResultado(s, ctx(a, DESPUES), { turno_id: turnoId, resultado: 'COMPLETADO' }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': OK, 'PROFESIONAL (ajeno)': NF, ADMIN: OK },
    },
    'corregir estado final': {
      run: (s0, a) => {
        const s = D.marcarResultado(s0, ctx(admin, DESPUES), { turno_id: turnoId, resultado: 'COMPLETADO' }).state;
        return D.corregirEstado(s, ctx(a, DESPUES), { turno_id: turnoId, nuevo_estado: 'AUSENTE', motivo: 'error de carga' });
      },
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': NA, 'PROFESIONAL (ajeno)': NA, ADMIN: OK },
    },
    'crear bloqueo (Paula)': {
      run: (s, a) => D.crearBloqueo(s, ctx(a), { profesional_id: 'P-paula', inicio: at('2026-11-05', '15:00'), fin: at('2026-11-05', '16:00'), motivo: 'x' }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': OK, 'PROFESIONAL (ajeno)': NA, ADMIN: OK },
    },
    'eliminar bloqueo (Paula)': {
      run: (s, a) => D.eliminarBloqueo(s, ctx(a), { bloqueo_id: bloqueoId }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': OK, 'PROFESIONAL (ajeno)': NA, ADMIN: OK },
    },
    'desactivar profesional': {
      run: (s, a) => D.desactivarProfesional(s, ctx(a), { profesional_id: 'P-martin' }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': NA, 'PROFESIONAL (ajeno)': NA, ADMIN: OK },
    },
    'cambiar parámetro': {
      run: (s, a) => D.cambiarParametro(s, ctx(a), { clave: 'min_cancelacion_horas', valor: 3 }),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': NA, 'PROFESIONAL (ajeno)': NA, ADMIN: OK },
    },
    'ver métricas': {
      run: (s, a) => D.metricas(s, a, FRI),
      esp: { ANONIMO: NA, 'CLIENTE (otro)': NA, 'CLIENTE (dueño)': NA, 'PROFESIONAL (propio)': OK, 'PROFESIONAL (ajeno)': OK, ADMIN: OK },
    },
  };
  for (const [accion, def] of Object.entries(acciones)) {
    for (const [rol, actor] of Object.entries(roles)) {
      t(`${accion} · ${rol} → ${def.esp[rol] === OK ? 'permitido' : def.esp[rol]}`, () => {
        const r = def.run(armar(), actor);
        if (def.esp[rol] === OK) assert.ok(r.ok, `esperaba éxito, obtuve ${r.error}: ${r.message}`);
        else {
          assert.equal(r.ok, false, 'esperaba rechazo');
          assert.equal(r.error, def.esp[rol]);
        }
      });
    }
  }
  // AUT-04: visibilidad del contacto del cliente (Juan) y de la lista de turnos
  const vc = { ANONIMO: false, 'CLIENTE (otro)': false, 'CLIENTE (dueño)': true, 'PROFESIONAL (propio)': true, 'PROFESIONAL (ajeno)': false, ADMIN: true };
  for (const [rol, actor] of Object.entries(roles)) {
    t(`ver contacto de Juan · ${rol} → ${vc[rol]}`, () => assert.equal(D.puedeVerContacto(armar(), actor, 'U-juan'), vc[rol]));
    t(`listar turnos · ${rol} → ${vc[rol] ? 've el turno de Juan' : 'no lo ve'}`, () => {
      const ve = D.turnosPara(armar(), actor).some((x) => x.id === turnoId);
      assert.equal(ve, vc[rol]);
    });
  }
  void T0;
}

console.log(`\n${n - fails.length}/${n} pruebas OK`);
if (fails.length) {
  console.log('FALLARON:\n - ' + fails.join('\n - '));
  process.exit(1);
}
