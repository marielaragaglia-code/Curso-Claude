// =============================================================================
// DOMINIO — reglas de spec.md como funciones puras (sin UI, sin efectos).
// Cada mutación recibe (state, ctx, input) y devuelve:
//   { ok: true,  state: <nuevo estado>, ... }
//   { ok: false, error: CODIGO, regla, http, message, ... }   (estado intacto)
// ctx = { now: epoch ms (UTC), actor: { id, rol }, emailDown?: boolean }
// =============================================================================

export const MIN = 60000;
export const HOUR = 3600000;
export const DAY = 86400000;

// SUP-02: se guarda en UTC y se presenta en America/Argentina/Buenos_Aires.
// Argentina no usa horario de verano; el prototipo usa offset fijo UTC-3.
export const TZ_OFFSET_MIN = -180;

export const PARAMS_DEFECTO = {
  min_cancelacion_horas: 2, // INV-01
  anticipacion_minima_min: 60, // INV-04
  horizonte_reserva_dias: 60, // §4.4
};

export const ESTADOS = [
  'CONFIRMADO',
  'COMPLETADO',
  'AUSENTE',
  'CANCELADO_CLIENTE',
  'CANCELADO_PROFESIONAL',
];

// INV-07: únicas transiciones válidas
export const TRANSICIONES = {
  CONFIRMADO: ['CANCELADO_CLIENTE', 'CANCELADO_PROFESIONAL', 'COMPLETADO', 'AUSENTE'],
  CANCELADO_CLIENTE: [],
  CANCELADO_PROFESIONAL: [],
  COMPLETADO: [],
  AUSENTE: [],
};

// §3.1 + extensiones del prototipo (marcadas con ext: true, no están en la spec)
export const ERRORES = {
  CANCELACION_FUERA_DE_VENTANA: { http: 422, regla: 'INV-01' },
  HORARIO_NO_DISPONIBLE: { http: 409, regla: 'INV-02' },
  CLIENTE_CON_TURNO_SOLAPADO: { http: 409, regla: 'INV-02b' },
  CONTACTO_INVALIDO: { http: 422, regla: 'INV-03' },
  EMAIL_NO_VERIFICADO: { http: 403, regla: 'INV-03' },
  TRANSICION_DE_ESTADO_INVALIDA: { http: 409, regla: 'INV-07' },
  RECURSO_CON_TURNOS_FUTUROS: { http: 409, regla: 'INV-08' },
  SERVICIO_NO_HABILITADO_PARA_PROFESIONAL: { http: 422, regla: 'INV-06' },
  NO_AUTORIZADO: { http: 403, regla: 'AUT-01', ext: true },
  RECURSO_NO_ENCONTRADO: { http: 404, regla: 'AUT-03', ext: true },
  MOTIVO_OBLIGATORIO: { http: 422, regla: 'INV-01', ext: true },
  VALIDACION: { http: 422, regla: 'INV-03', ext: true },
  ULTIMO_ADMIN: { http: 409, regla: 'EB-10.2', ext: true },
};

export const ok = (extra = {}) => ({ ok: true, ...extra });
export function fail(code, message, extra = {}) {
  const meta = ERRORES[code] || { http: 400, regla: '—' };
  return { ok: false, error: code, http: meta.http, regla: meta.regla, message, ...extra };
}

// -----------------------------------------------------------------------------
// Tiempo (instantes = epoch ms UTC; fechas locales = 'YYYY-MM-DD')
// -----------------------------------------------------------------------------
export function localParts(ms) {
  const d = new Date(ms + TZ_OFFSET_MIN * MIN);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    hh: d.getUTCHours(),
    mm: d.getUTCMinutes(),
    dow: d.getUTCDay(),
  };
}
const p2 = (n) => String(n).padStart(2, '0');
export const ymd = (ms) => {
  const p = localParts(ms);
  return `${p.y}-${p2(p.m)}-${p2(p.d)}`;
};
export const hhmm = (ms) => {
  const p = localParts(ms);
  return `${p2(p.hh)}:${p2(p.mm)}`;
};
export function localToUtc(ymdStr, hhmmStr) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  const [hh, mm] = hhmmStr.split(':').map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - TZ_OFFSET_MIN * MIN;
}
export function dowISO(ymdStr) {
  const dow = new Date(ymdStr + 'T00:00:00Z').getUTCDay();
  return dow === 0 ? 7 : dow; // 1=lun ... 7=dom
}
export function addDays(ymdStr, n) {
  return new Date(Date.parse(ymdStr + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
}
// Intervalos semiabiertos [inicio, fin): INV-02
export const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fmtHora = (ms) => hhmm(ms);
export const fmtFecha = (ms) => {
  const p = localParts(ms);
  return `${DIAS[p.dow]} ${p.d} ${MESES[p.m - 1]}`;
};
export const fmtFechaYMD = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DIAS[dow]} ${d} ${MESES[m - 1]}`;
};
export const fmtFechaHora = (ms) => `${fmtFecha(ms)} ${fmtHora(ms)}`;
export const fmtFechaHoraLarga = (ms) => {
  const p = localParts(ms);
  return `${DIAS[p.dow]} ${p.d} ${MESES[p.m - 1]} ${p.y}, ${p2(p.hh)}:${p2(p.mm)}`;
};
export const fmtPrecio = (n) => '$' + Math.round(n).toLocaleString('es-AR');
export const nombreDe = (u) => (u ? `${u.nombre} ${u.apellido}` : '—');

// -----------------------------------------------------------------------------
// Consultas de estado
// -----------------------------------------------------------------------------
export const getUser = (s, id) => s.users.find((u) => u.id === id);
export const getProf = (s, id) => s.profesionales.find((p) => p.id === id);
export const getServ = (s, id) => s.servicios.find((x) => x.id === id);
export const profDeUsuario = (s, userId) => s.profesionales.find((p) => p.usuario_id === userId);
export const nombreProf = (s, profId) => {
  const p = getProf(s, profId);
  return p ? nombreDe(getUser(s, p.usuario_id)) : '—';
};
export const getTurno = (s, id) => s.turnos.find((t) => t.id === id);
export const ventanaMs = (s) => s.params.min_cancelacion_horas * HOUR;

const activos = (s, profId) => s.turnos.filter((t) => t.profesional_id === profId && t.estado === 'CONFIRMADO');

export function bloqueosQueSolapan(s, profId, ini, fin) {
  return s.bloqueos.filter((b) => b.profesional_id === profId && overlaps(ini, fin, b.inicio, b.fin));
}
export function turnosQueSolapan(s, profId, ini, fin, excluirId) {
  return activos(s, profId).filter((t) => t.id !== excluirId && overlaps(ini, fin, t.inicio, t.fin));
}
export function turnosDelClienteQueSolapan(s, clienteId, ini, fin) {
  return s.turnos.filter(
    (t) => t.cliente_id === clienteId && t.estado === 'CONFIRMADO' && overlaps(ini, fin, t.inicio, t.fin),
  );
}

// EB-06.4 (propuesta INV-12): la duración del servicio debe ser múltiplo de la grilla del profesional.
export function duracionCompatible(prof, serv) {
  return serv.duracion_min % prof.slot_min === 0;
}

// INV-06
export function verificarHabilitacion(s, profId, servId) {
  const prof = getProf(s, profId);
  const serv = getServ(s, servId);
  if (!prof || !serv) return fail('RECURSO_NO_ENCONTRADO', 'El profesional o el servicio no existe.');
  if (!prof.activo || !serv.activo || !prof.servicios.includes(servId) || !duracionCompatible(prof, serv)) {
    return fail(
      'SERVICIO_NO_HABILITADO_PARA_PROFESIONAL',
      'Ese profesional no ofrece este servicio, o alguno de los dos está inactivo.',
    );
  }
  return ok({ prof, serv });
}

// -----------------------------------------------------------------------------
// §4.3 Disponibilidad calculada
// -----------------------------------------------------------------------------
export function franjasDelDia(prof, ymdStr) {
  const dia = dowISO(ymdStr);
  return prof.disponibilidad
    .filter((f) => f.dia === dia)
    .map((f) => ({ ini: localToUtc(ymdStr, f.inicio), fin: localToUtc(ymdStr, f.fin) }));
}

// Slots de la grilla del profesional donde el servicio entra completo en la franja.
export function slotsCandidatos(prof, serv, ymdStr) {
  const out = [];
  const dur = serv.duracion_min * MIN;
  for (const f of franjasDelDia(prof, ymdStr)) {
    for (let t = f.ini; t + dur <= f.fin; t += prof.slot_min * MIN) out.push({ inicio: t, fin: t + dur });
  }
  return out;
}

export function esSlotDeGrilla(prof, serv, inicio) {
  return slotsCandidatos(prof, serv, ymd(inicio)).some((c) => c.inicio === inicio);
}

// slots_libres(profesional, servicio, fecha)
export function slotsLibres(s, now, profId, servId, ymdStr) {
  const hab = verificarHabilitacion(s, profId, servId);
  if (!hab.ok) return hab;
  if (ymdStr < ymd(now)) {
    return fail('VALIDACION', 'No se pueden consultar fechas pasadas.');
  }
  const minInicio = now + s.params.anticipacion_minima_min * MIN;
  const maxInicio = now + s.params.horizonte_reserva_dias * DAY;
  const slots = slotsCandidatos(hab.prof, hab.serv, ymdStr).filter(
    (c) =>
      c.inicio > minInicio &&
      c.inicio <= maxInicio &&
      bloqueosQueSolapan(s, profId, c.inicio, c.fin).length === 0 &&
      turnosQueSolapan(s, profId, c.inicio, c.fin).length === 0,
  );
  const fueraDeHorizonte = localToUtc(ymdStr, '00:00') > maxInicio;
  return ok({ slots, fueraDeHorizonte });
}

// Sugerencias: slots libres más cercanos al horario pedido (HU-02)
export function sugerirSlots(s, now, profId, servId, inicio, cuantos = 3) {
  const all = [];
  const base = ymd(inicio);
  for (let i = -1; i <= 6; i++) {
    const dia = addDays(base, i);
    if (dia < ymd(now)) continue;
    const r = slotsLibres(s, now, profId, servId, dia);
    if (r.ok) all.push(...r.slots);
  }
  return all.sort((a, b) => Math.abs(a.inicio - inicio) - Math.abs(b.inicio - inicio)).slice(0, cuantos);
}

// -----------------------------------------------------------------------------
// INV-03 Contacto
// -----------------------------------------------------------------------------
export function normalizarTelefonoAR(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || /[^\d+\s().-]/.test(s)) return null;
  let d = s.replace(/\D/g, '');
  if (s.startsWith('+')) {
    if (!d.startsWith('54')) return null;
    d = d.slice(2);
  } else if (d.startsWith('54') && d.length >= 12) {
    d = d.slice(2);
  }
  d = d.replace(/^0+/, '');
  if (d.startsWith('9') && d.length === 11) d = d.slice(1);
  else if (d.length === 12) {
    for (const a of [2, 3, 4]) {
      if (d.slice(a, a + 2) === '15') {
        d = d.slice(0, a) + d.slice(a + 2);
        break;
      }
    }
  }
  // Códigos de área argentinos: 11 (AMBA) o 2xx / 3xx (interior)
  if (!/^(11\d{8}|[23]\d{9})$/.test(d)) return null;
  return '+549' + d; // E.164 (el prototipo asume móvil)
}

export function validarContacto(input) {
  const campos = {};
  const nombre = (input.nombre ?? '').trim();
  const apellido = (input.apellido ?? '').trim();
  const email = (input.email ?? '').trim().toLowerCase();
  if (nombre.length < 1 || nombre.length > 80) campos.nombre = 'Obligatorio, hasta 80 caracteres.';
  if (apellido.length < 1 || apellido.length > 80) campos.apellido = 'Obligatorio, hasta 80 caracteres.';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    campos.email = 'Ingresá un email válido (ej. nombre@dominio.com).';
  }
  const telefono = normalizarTelefonoAR(input.telefono ?? '');
  if (!telefono) campos.telefono = 'Ingresá un celular argentino (ej. 11 2345-6789 o +54 9 11 2345 6789).';
  if (Object.keys(campos).length) {
    return fail('CONTACTO_INVALIDO', 'Los datos de contacto no son válidos.', { campos });
  }
  return ok({ contacto: { nombre, apellido, email, telefono } });
}

// -----------------------------------------------------------------------------
// Autorización (AUT-01..04). El actor SIEMPRE viene de la sesión, nunca del payload.
// -----------------------------------------------------------------------------
export function turnoVisible(s, actor, t) {
  if (!actor || !t) return false;
  if (actor.rol === 'ADMIN') return true;
  if (actor.rol === 'CLIENTE') return t.cliente_id === actor.id;
  if (actor.rol === 'PROFESIONAL') {
    const p = profDeUsuario(s, actor.id);
    return !!p && p.activo && t.profesional_id === p.id;
  }
  return false;
}
export function turnoParaActor(s, actor, id) {
  const t = getTurno(s, id);
  // AUT-03: recurso ajeno => 404 (no revela existencia)
  if (!t || !turnoVisible(s, actor, t)) return fail('RECURSO_NO_ENCONTRADO', 'El turno no existe.');
  return ok({ turno: t });
}
export const turnosPara = (s, actor) =>
  s.turnos.filter((t) => turnoVisible(s, actor, t)).sort((a, b) => a.inicio - b.inicio);
export function bloqueosPara(s, actor) {
  if (!actor) return [];
  if (actor.rol === 'ADMIN') return s.bloqueos;
  if (actor.rol === 'PROFESIONAL') {
    const p = profDeUsuario(s, actor.id);
    return p ? s.bloqueos.filter((b) => b.profesional_id === p.id) : [];
  }
  return [];
}
// AUT-04
export function puedeVerContacto(s, actor, clienteId) {
  if (!actor) return false;
  if (actor.rol === 'ADMIN') return true;
  if (actor.rol === 'CLIENTE') return actor.id === clienteId;
  if (actor.rol === 'PROFESIONAL') {
    const p = profDeUsuario(s, actor.id);
    return !!p && s.turnos.some((t) => t.profesional_id === p.id && t.cliente_id === clienteId);
  }
  return false;
}
const esStaff = (a) => a && (a.rol === 'ADMIN' || a.rol === 'PROFESIONAL');

// -----------------------------------------------------------------------------
// Helpers de escritura inmutable
// -----------------------------------------------------------------------------
function nid(s, k, prefix) {
  const n = (s.seq[k] || 0) + 1;
  return [`${prefix}-${n}`, { ...s.seq, [k]: n }];
}
function auditar(s, { turno, actor, de, a, motivo, now, contacto }) {
  const [id, seq] = nid(s, 'aud', 'A');
  const u = getUser(s, actor.id);
  const entry = {
    id,
    turno_id: turno.id,
    actor_id: actor.id,
    actor_nombre: nombreDe(u),
    actor_rol: actor.rol,
    estado_anterior: de,
    estado_nuevo: a,
    motivo: motivo || null,
    ocurrido_en: now,
    contacto: contacto || null,
  };
  return { ...s, seq, auditoria: [...s.auditoria, entry] };
}
// INV-10: los emails se generan DESPUÉS de aplicar el cambio; un fallo no lo revierte.
function enviarEmails(s, ctx, lista) {
  let st = s;
  for (const e of lista) {
    const [id, seq] = nid(st, 'email', 'E');
    st = {
      ...st,
      seq,
      emails: [
        ...st.emails,
        {
          id,
          ...e,
          estado: ctx.emailDown ? 'EN_COLA' : 'ENVIADO',
          intentos: 1,
          creado_en: ctx.now,
          enviado_en: ctx.emailDown ? null : ctx.now,
        },
      ],
    };
  }
  return st;
}
export function reintentarEmails(s, ctx) {
  if (ctx.emailDown) return ok({ state: s, enviados: 0 });
  let n = 0;
  const emails = s.emails.map((e) => {
    if (e.estado !== 'EN_COLA') return e;
    n++;
    return { ...e, estado: 'ENVIADO', intentos: e.intentos + 1, enviado_en: ctx.now };
  });
  return ok({ state: { ...s, emails }, enviados: n });
}
function reemplazarTurno(s, turno) {
  return { ...s, turnos: s.turnos.map((t) => (t.id === turno.id ? turno : t)) };
}
function describirTurno(s, t) {
  const serv = getServ(s, t.servicio_id);
  return `${serv?.nombre ?? 'Turno'} con ${nombreProf(s, t.profesional_id)} el ${fmtFechaHoraLarga(t.inicio)}`;
}

// -----------------------------------------------------------------------------
// RESERVAR (HU-02) — INV-02, 02b, 02c, 03, 04, 05, 06, 10, 11, AUT-02
// -----------------------------------------------------------------------------
export function reservar(s, ctx, input) {
  const { now, actor } = ctx;
  if (!actor || actor.rol !== 'CLIENTE') {
    return fail('NO_AUTORIZADO', 'Solo un CLIENTE puede reservar turnos (matriz RBAC §2.2).');
  }
  // AUT-02: el cliente sale de la sesión; input.cliente_id se IGNORA.
  const cliente = getUser(s, actor.id);
  if (!cliente || !cliente.activo || cliente.rol !== 'CLIENTE') {
    return fail('NO_AUTORIZADO', 'La sesión no es válida.');
  }

  // INV-11 idempotencia
  if (input.idempotency_key) {
    const previo = s.turnos.find((t) => t.idempotency_key === input.idempotency_key && t.cliente_id === cliente.id);
    if (previo) return ok({ state: s, turno: previo, idempotente: true });
  }

  // INV-03
  const c = validarContacto(cliente);
  if (!c.ok) return c;
  if (!cliente.email_verificado) {
    return fail('EMAIL_NO_VERIFICADO', 'Verificá tu email antes de reservar un turno.');
  }

  // INV-06
  const hab = verificarHabilitacion(s, input.profesional_id, input.servicio_id);
  if (!hab.ok) return hab;
  const { prof, serv } = hab;

  const inicio = Number(input.inicio);
  if (!Number.isFinite(inicio)) return fail('VALIDACION', 'Horario inválido.');

  // INV-04
  if (!esSlotDeGrilla(prof, serv, inicio)) {
    return fail('HORARIO_NO_DISPONIBLE', 'Ese horario está fuera de la disponibilidad semanal del profesional.', {
      sugerencias: sugerirSlots(s, now, prof.id, serv.id, inicio),
    });
  }
  if (inicio <= now + s.params.anticipacion_minima_min * MIN) {
    return fail(
      'HORARIO_NO_DISPONIBLE',
      `Hay que reservar con al menos ${s.params.anticipacion_minima_min} minutos de anticipación.`,
      { sugerencias: sugerirSlots(s, now, prof.id, serv.id, inicio) },
    );
  }
  if (inicio > now + s.params.horizonte_reserva_dias * DAY) {
    return fail('HORARIO_NO_DISPONIBLE', `Solo se puede reservar hasta ${s.params.horizonte_reserva_dias} días adelante.`);
  }

  // INV-05: la duración la fija el servicio; input.duracion se IGNORA.
  const fin = inicio + serv.duracion_min * MIN;

  // INV-02c
  if (bloqueosQueSolapan(s, prof.id, inicio, fin).length) {
    return fail('HORARIO_NO_DISPONIBLE', 'El profesional no atiende en ese horario (bloqueo de agenda).', {
      sugerencias: sugerirSlots(s, now, prof.id, serv.id, inicio),
    });
  }
  // INV-02
  if (turnosQueSolapan(s, prof.id, inicio, fin).length) {
    return fail('HORARIO_NO_DISPONIBLE', 'Ese horario ya fue reservado por otra persona.', {
      sugerencias: sugerirSlots(s, now, prof.id, serv.id, inicio),
    });
  }
  // INV-02b
  if (turnosDelClienteQueSolapan(s, cliente.id, inicio, fin).length) {
    return fail('CLIENTE_CON_TURNO_SOLAPADO', 'Ya tenés un turno confirmado que se superpone con ese horario.');
  }

  // INV-10: validar + insertar + auditar en una única operación; emails después.
  const [id, seq] = nid(s, 'turno', 'T');
  const turno = {
    id,
    cliente_id: cliente.id,
    profesional_id: prof.id,
    servicio_id: serv.id,
    inicio,
    fin,
    duracion_min_snapshot: serv.duracion_min, // INV-05
    precio_snapshot: serv.precio, // INV-05
    estado: 'CONFIRMADO',
    motivo_cancelacion: null,
    cancelado_por: null,
    cancelado_en: null,
    creado_en: now,
    idempotency_key: input.idempotency_key || null,
    origen: input.origen || null,
  };
  let st = { ...s, seq, turnos: [...s.turnos, turno] };
  st = auditar(st, { turno, actor, de: null, a: 'CONFIRMADO', motivo: null, now, contacto: c.contacto });

  const limite = inicio - ventanaMs(st);
  const profUser = getUser(st, prof.usuario_id);
  st = enviarEmails(st, ctx, [
    {
      turno_id: id,
      tipo: 'CONFIRMACION',
      para_id: cliente.id,
      para: cliente.email,
      asunto: `Turno confirmado: ${serv.nombre} el ${fmtFecha(inicio)} ${fmtHora(inicio)}`,
      cuerpo: `Hola ${cliente.nombre}, tu turno de ${describirTurno(st, turno)} quedó confirmado (${serv.duracion_min} min, ${fmtPrecio(
        serv.precio,
      )} informativo). Podés cancelarlo sin penalidad hasta el ${fmtFechaHoraLarga(limite)}.`,
    },
    {
      turno_id: id,
      tipo: 'CONFIRMACION',
      para_id: profUser?.id,
      para: profUser?.email,
      asunto: `Nuevo turno: ${nombreDe(cliente)} el ${fmtFecha(inicio)} ${fmtHora(inicio)}`,
      cuerpo: `${nombreDe(cliente)} reservó ${serv.nombre} para el ${fmtFechaHoraLarga(inicio)}.`,
    },
  ]);
  return ok({ state: st, turno });
}

// -----------------------------------------------------------------------------
// CANCELAR (HU-05, HU-08) — INV-01, INV-07, INV-09, AUT-02/03
// -----------------------------------------------------------------------------
export function cancelar(s, ctx, { turno_id, motivo }) {
  const { now, actor } = ctx;
  if (!actor) return fail('NO_AUTORIZADO', 'Iniciá sesión para continuar.');
  const r = turnoParaActor(s, actor, turno_id);
  if (!r.ok) return r;
  const t = r.turno;

  if (!TRANSICIONES[t.estado].length) {
    return fail('TRANSICION_DE_ESTADO_INVALIDA', `El turno ya está ${t.estado} y no admite cambios.`);
  }

  const esCliente = actor.rol === 'CLIENTE';
  const motivoLimpio = (motivo ?? '').trim();

  if (!esCliente) {
    // INV-01: staff exento de ventana, pero el motivo es obligatorio
    if (!motivoLimpio) return fail('MOTIVO_OBLIGATORIO', 'Indicá el motivo de la cancelación.');
    if (motivoLimpio.length > 280) return fail('VALIDACION', 'El motivo admite hasta 280 caracteres.');
  }

  // INV-01: un turno que ya comenzó o pasó no se cancela, cualquiera sea el rol
  if (now >= t.inicio) {
    return fail(
      'CANCELACION_FUERA_DE_VENTANA',
      esCliente
        ? 'El turno ya comenzó o pasó: no se puede cancelar.'
        : 'El turno ya comenzó o pasó: registrá el resultado (Completado/Ausente) en lugar de cancelarlo.',
      { limite: t.inicio - ventanaMs(s) },
    );
  }
  // INV-01: inicio − ahora ≥ ventana (límite inclusivo), con el reloj del servidor
  const limite = t.inicio - ventanaMs(s);
  if (esCliente && now > limite) {
    return fail(
      'CANCELACION_FUERA_DE_VENTANA',
      `Solo se puede cancelar hasta ${s.params.min_cancelacion_horas} h antes. El límite era ${fmtFechaHoraLarga(limite)}.`,
      { limite },
    );
  }

  const nuevo = esCliente ? 'CANCELADO_CLIENTE' : 'CANCELADO_PROFESIONAL';
  const turno = { ...t, estado: nuevo, motivo_cancelacion: motivoLimpio || null, cancelado_por: actor.id, cancelado_en: now };
  let st = reemplazarTurno(s, turno);
  st = auditar(st, { turno, actor, de: t.estado, a: nuevo, motivo: motivoLimpio, now });

  const cliente = getUser(st, t.cliente_id);
  const prof = getProf(st, t.profesional_id);
  const profUser = getUser(st, prof.usuario_id);
  const desc = describirTurno(st, t);
  st = enviarEmails(st, ctx, [
    {
      turno_id: t.id,
      tipo: 'CANCELACION',
      para_id: cliente.id,
      para: cliente.email,
      asunto: `Turno cancelado: ${fmtFecha(t.inicio)} ${fmtHora(t.inicio)}`,
      cuerpo: esCliente
        ? `Cancelaste tu turno de ${desc}.`
        : `Lamentamos avisarte que se canceló tu turno de ${desc}. Motivo: ${motivoLimpio}.`,
    },
    {
      turno_id: t.id,
      tipo: 'CANCELACION',
      para_id: profUser?.id,
      para: profUser?.email,
      asunto: `Turno cancelado: ${nombreDe(cliente)} ${fmtFecha(t.inicio)} ${fmtHora(t.inicio)}`,
      cuerpo: esCliente
        ? `${nombreDe(cliente)} canceló su turno de ${desc}.`
        : `Se canceló el turno de ${nombreDe(cliente)} (${desc}). Motivo: ${motivoLimpio}.`,
    },
  ]);
  return ok({ state: st, turno });
}

// Cancelación masiva (HU-08): cada turno es independiente; un fallo no revierte los demás.
export function cancelarVarios(s, ctx, { turno_ids, motivo }) {
  let st = s;
  const resultados = [];
  for (const id of turno_ids) {
    const r = cancelar(st, ctx, { turno_id: id, motivo });
    if (r.ok) {
      st = r.state;
      resultados.push({ id, ok: true });
    } else {
      resultados.push({ id, ok: false, error: r.error, message: r.message });
    }
  }
  const okN = resultados.filter((x) => x.ok).length;
  if (okN === 0 && resultados.length) {
    return { ...fail(resultados[0].error, resultados[0].message), resultados };
  }
  return ok({ state: st, resultados, cancelados: okN });
}

// -----------------------------------------------------------------------------
// RESULTADO (HU-09) — INV-07
// -----------------------------------------------------------------------------
export function marcarResultado(s, ctx, { turno_id, resultado }) {
  const { now, actor } = ctx;
  if (!esStaff(actor)) return fail('NO_AUTORIZADO', 'Solo el profesional o el administrador registran el resultado.');
  const r = turnoParaActor(s, actor, turno_id);
  if (!r.ok) return r;
  const t = r.turno;
  if (!['COMPLETADO', 'AUSENTE'].includes(resultado)) return fail('VALIDACION', 'Resultado inválido.');
  if (!TRANSICIONES[t.estado].includes(resultado)) {
    return fail('TRANSICION_DE_ESTADO_INVALIDA', `Un turno ${t.estado} no puede pasar a ${resultado}.`);
  }
  if (now < t.inicio) {
    return fail(
      'TRANSICION_DE_ESTADO_INVALIDA',
      'El turno todavía no comenzó: el resultado solo se registra una vez iniciado.',
    );
  }
  const turno = { ...t, estado: resultado };
  let st = reemplazarTurno(s, turno);
  st = auditar(st, { turno, actor, de: t.estado, a: resultado, now });
  return ok({ state: st, turno });
}

// INV-09: corrección administrativa de estados terminales (ADMIN, con motivo)
export function corregirEstado(s, ctx, { turno_id, nuevo_estado, motivo }) {
  const { now, actor } = ctx;
  if (!actor || actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN puede corregir estados finales.');
  const r = turnoParaActor(s, actor, turno_id);
  if (!r.ok) return r;
  const t = r.turno;
  if (!['COMPLETADO', 'AUSENTE'].includes(t.estado) || !['COMPLETADO', 'AUSENTE'].includes(nuevo_estado) || t.estado === nuevo_estado) {
    return fail('TRANSICION_DE_ESTADO_INVALIDA', 'Solo se puede corregir entre Completado y Ausente.');
  }
  const m = (motivo ?? '').trim();
  if (!m) return fail('MOTIVO_OBLIGATORIO', 'La corrección requiere un motivo.');
  const turno = { ...t, estado: nuevo_estado };
  let st = reemplazarTurno(s, turno);
  st = auditar(st, { turno, actor, de: t.estado, a: nuevo_estado, motivo: `Corrección administrativa: ${m}`, now });
  return ok({ state: st, turno });
}

// -----------------------------------------------------------------------------
// BLOQUEOS (HU-07) — INV-02c
// -----------------------------------------------------------------------------
export function crearBloqueo(s, ctx, { profesional_id, inicio, fin, motivo }) {
  const { now, actor } = ctx;
  if (!esStaff(actor)) return fail('NO_AUTORIZADO', 'Los clientes no gestionan bloqueos de agenda.');
  const prof = getProf(s, profesional_id);
  if (!prof) return fail('RECURSO_NO_ENCONTRADO', 'El profesional no existe.');
  if (actor.rol === 'PROFESIONAL') {
    const propio = profDeUsuario(s, actor.id);
    if (!propio || propio.id !== prof.id) {
      return fail('NO_AUTORIZADO', 'Un profesional solo gestiona su propia agenda.');
    }
  }
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin <= inicio) {
    return fail('VALIDACION', 'El fin del bloqueo debe ser posterior al inicio.');
  }
  if (fin <= now) return fail('VALIDACION', 'No se puede bloquear un rango que ya pasó.');
  const m = (motivo ?? '').trim();
  if (!m) return fail('VALIDACION', 'Indicá el motivo del bloqueo.');

  const conflictos = turnosQueSolapan(s, prof.id, inicio, fin);
  if (conflictos.length) {
    return fail(
      'HORARIO_NO_DISPONIBLE',
      `El bloqueo se superpone con ${conflictos.length} turno(s) confirmado(s). Resolvelos antes de bloquear.`,
      { conflictos },
    );
  }
  const [id, seq] = nid(s, 'bloq', 'B');
  const bloqueo = { id, profesional_id: prof.id, inicio, fin, motivo: m, creado_por: actor.id };
  return ok({ state: { ...s, seq, bloqueos: [...s.bloqueos, bloqueo] }, bloqueo });
}

export function eliminarBloqueo(s, ctx, { bloqueo_id }) {
  const { actor } = ctx;
  if (!esStaff(actor)) return fail('NO_AUTORIZADO', 'Los clientes no gestionan bloqueos de agenda.');
  const b = s.bloqueos.find((x) => x.id === bloqueo_id);
  if (!b) return fail('RECURSO_NO_ENCONTRADO', 'El bloqueo no existe.');
  if (actor.rol === 'PROFESIONAL') {
    const propio = profDeUsuario(s, actor.id);
    if (!propio || propio.id !== b.profesional_id) return fail('NO_AUTORIZADO', 'Un profesional solo gestiona su propia agenda.');
  }
  return ok({ state: { ...s, bloqueos: s.bloqueos.filter((x) => x.id !== bloqueo_id) } });
}

// -----------------------------------------------------------------------------
// BAJAS (HU-10) — INV-08, AUT-06
// -----------------------------------------------------------------------------
const futurosConfirmados = (s, now, filtro) => s.turnos.filter((t) => t.estado === 'CONFIRMADO' && t.inicio > now && filtro(t));

export function desactivarProfesional(s, ctx, { profesional_id }) {
  const { now, actor } = ctx;
  if (!actor || actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN puede desactivar usuarios.');
  const prof = getProf(s, profesional_id);
  if (!prof) return fail('RECURSO_NO_ENCONTRADO', 'El profesional no existe.');
  const futuros = futurosConfirmados(s, now, (t) => t.profesional_id === prof.id);
  if (futuros.length) {
    return fail(
      'RECURSO_CON_TURNOS_FUTUROS',
      `${nombreProf(s, prof.id)} tiene ${futuros.length} turno(s) confirmado(s) a futuro. Cancelalos con motivo antes de desactivarlo.`,
      { turnos: futuros },
    );
  }
  const user = getUser(s, prof.usuario_id);
  if (user.rol === 'ADMIN' && s.users.filter((u) => u.rol === 'ADMIN' && u.activo).length <= 1) {
    return fail('ULTIMO_ADMIN', 'Debe quedar al menos un administrador activo.');
  }
  return ok({
    state: {
      ...s,
      profesionales: s.profesionales.map((p) => (p.id === prof.id ? { ...p, activo: false } : p)),
      users: s.users.map((u) => (u.id === user.id ? { ...u, activo: false } : u)), // AUT-06
    },
  });
}
export function reactivarProfesional(s, ctx, { profesional_id }) {
  if (!ctx.actor || ctx.actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN puede reactivar usuarios.');
  const prof = getProf(s, profesional_id);
  if (!prof) return fail('RECURSO_NO_ENCONTRADO', 'El profesional no existe.');
  return ok({
    state: {
      ...s,
      profesionales: s.profesionales.map((p) => (p.id === prof.id ? { ...p, activo: true } : p)),
      users: s.users.map((u) => (u.id === prof.usuario_id ? { ...u, activo: true } : u)),
    },
  });
}
export function desactivarServicio(s, ctx, { servicio_id }) {
  const { now, actor } = ctx;
  if (!actor || actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN gestiona el catálogo de servicios.');
  const serv = getServ(s, servicio_id);
  if (!serv) return fail('RECURSO_NO_ENCONTRADO', 'El servicio no existe.');
  const futuros = futurosConfirmados(s, now, (t) => t.servicio_id === serv.id);
  if (futuros.length) {
    return fail(
      'RECURSO_CON_TURNOS_FUTUROS',
      `"${serv.nombre}" tiene ${futuros.length} turno(s) confirmado(s) a futuro. Resolvelos antes de desactivarlo.`,
      { turnos: futuros },
    );
  }
  return ok({ state: { ...s, servicios: s.servicios.map((x) => (x.id === serv.id ? { ...x, activo: false } : x)) } });
}
export function reactivarServicio(s, ctx, { servicio_id }) {
  if (!ctx.actor || ctx.actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN gestiona el catálogo de servicios.');
  if (!getServ(s, servicio_id)) return fail('RECURSO_NO_ENCONTRADO', 'El servicio no existe.');
  return ok({ state: { ...s, servicios: s.servicios.map((x) => (x.id === servicio_id ? { ...x, activo: true } : x)) } });
}

// -----------------------------------------------------------------------------
// PARÁMETROS (§2.2 Configuración) — INV-01 no es retroactivo: se lee al momento
// -----------------------------------------------------------------------------
const LIMITES = { min_cancelacion_horas: [0, 168], anticipacion_minima_min: [0, 1440], horizonte_reserva_dias: [1, 365] };
export function cambiarParametro(s, ctx, { clave, valor }) {
  if (!ctx.actor || ctx.actor.rol !== 'ADMIN') return fail('NO_AUTORIZADO', 'Solo un ADMIN modifica parámetros globales.');
  const lim = LIMITES[clave];
  const v = Number(valor);
  if (!lim || !Number.isInteger(v) || v < lim[0] || v > lim[1]) {
    return fail('VALIDACION', `Valor inválido: debe ser un entero entre ${lim ? lim[0] : '?'} y ${lim ? lim[1] : '?'}.`);
  }
  return ok({ state: { ...s, params: { ...s.params, [clave]: v } } });
}

// -----------------------------------------------------------------------------
// CONTACTO DEL CLIENTE (INV-03)
// -----------------------------------------------------------------------------
export function actualizarContacto(s, ctx, input) {
  const { actor } = ctx;
  if (!actor || actor.rol !== 'CLIENTE') return fail('NO_AUTORIZADO', 'Solo el cliente edita su perfil.');
  const actual = getUser(s, actor.id);
  const c = validarContacto(input);
  if (!c.ok) return c;
  if (s.users.some((u) => u.id !== actual.id && u.email === c.contacto.email)) {
    return fail('CONTACTO_INVALIDO', 'Ese email ya está en uso.', { campos: { email: 'Ese email ya está en uso.' } });
  }
  const cambioEmail = c.contacto.email !== actual.email;
  const nuevo = { ...actual, ...c.contacto, email_verificado: cambioEmail ? false : actual.email_verificado };
  return ok({ state: { ...s, users: s.users.map((u) => (u.id === actual.id ? nuevo : u)) }, cambioEmail });
}
// Simulado: reemplaza el enlace con token de un solo uso (HU-00 no está especificada).
export function verificarEmail(s, ctx) {
  const { actor } = ctx;
  if (!actor || actor.rol !== 'CLIENTE') return fail('NO_AUTORIZADO', 'Solo el cliente verifica su email.');
  return ok({ state: { ...s, users: s.users.map((u) => (u.id === actor.id ? { ...u, email_verificado: true } : u)) } });
}

// -----------------------------------------------------------------------------
// MÉTRICAS (§1.3)
// -----------------------------------------------------------------------------
export const RANGOS = [
  { key: 'ult30', label: 'Últimos 30 días' },
  { key: 'prox14', label: 'Próximos 14 días' },
  { key: 'todo', label: 'Ventana completa (−30 d a +14 d)' },
];
export function rangoMetricas(key, now) {
  if (key === 'ult30') return { from: now - 30 * DAY, to: now };
  if (key === 'prox14') return { from: now, to: now + 14 * DAY };
  return { from: now - 30 * DAY, to: now + 14 * DAY };
}
export function metricas(s, actor, now, key = 'todo') {
  if (!esStaff(actor)) return fail('NO_AUTORIZADO', 'Las métricas son solo para profesionales y administradores.');
  const { from, to } = rangoMetricas(key, now);
  const propio = actor.rol === 'PROFESIONAL' ? profDeUsuario(s, actor.id) : null;
  if (actor.rol === 'PROFESIONAL' && !propio) return fail('NO_AUTORIZADO', 'Perfil profesional no encontrado.');
  const profs = propio ? [propio] : s.profesionales;
  const ids = new Set(profs.map((p) => p.id));
  const ts = s.turnos.filter((t) => ids.has(t.profesional_id) && t.inicio >= from && t.inicio < to);

  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
  ts.forEach((t) => porEstado[t.estado]++);
  const total = ts.length;
  const canceladosN = porEstado.CANCELADO_CLIENTE + porEstado.CANCELADO_PROFESIONAL;

  let disponibles = 0;
  for (let d = ymd(from); d <= ymd(to); d = addDays(d, 1)) {
    for (const p of profs) {
      for (const f of franjasDelDia(p, d)) {
        const a = Math.max(f.ini, from);
        const b = Math.min(f.fin, to);
        if (b > a) disponibles += (b - a) / MIN;
      }
    }
  }
  const reservados = ts
    .filter((t) => ['CONFIRMADO', 'COMPLETADO', 'AUSENTE'].includes(t.estado))
    .reduce((acc, t) => acc + t.duracion_min_snapshot, 0);

  const conteoServ = {};
  ts.forEach((t) => (conteoServ[t.servicio_id] = (conteoServ[t.servicio_id] || 0) + 1));
  const topServicios = Object.entries(conteoServ)
    .map(([id, n]) => ({ servicio_id: id, nombre: getServ(s, id)?.nombre ?? id, n }))
    .sort((a, b) => b.n - a.n);

  return ok({
    alcance: propio ? 'propio' : 'global',
    rango: { from, to },
    total,
    porEstado,
    tasaCancelacion: total ? canceladosN / total : 0,
    tasaAusentismo: total ? porEstado.AUSENTE / total : 0,
    ocupacion: disponibles ? reservados / disponibles : 0,
    horasReservadas: reservados / 60,
    horasDisponibles: disponibles / 60,
    ingreso: ts.filter((t) => t.estado === 'COMPLETADO').reduce((acc, t) => acc + t.precio_snapshot, 0),
    topServicios,
  });
}

// Pendientes de resultado (PEND-03: solo se resaltan)
export const pendienteDeResultado = (t, now) => t.estado === 'CONFIRMADO' && t.fin <= now;
