// Datos iniciales realistas, generados RELATIVOS a la hora de apertura para que la
// agenda siempre tenga turnos pasados y futuros alineados a la disponibilidad real.
import * as D from './domain.mjs';

const { MIN, DAY } = D;

const user = (id, nombre, apellido, rol, email, tel, extra = {}) => ({
  id, nombre, apellido, rol, email, telefono: tel, email_verificado: true, activo: true, ...extra,
});

export const USERS = [
  user('U-lucia', 'Lucía', 'Pérez', 'CLIENTE', 'lucia.perez@correo.com', '+5491145678901'),
  user('U-juan', 'Juan', 'Díaz', 'CLIENTE', 'juan.diaz@correo.com', '+5491156781234'),
  user('U-camila', 'Camila', 'Torres', 'CLIENTE', 'camila.torres@correo.com', '+5491167892345'),
  user('U-nicolas', 'Nicolás', 'Herrera', 'CLIENTE', 'nico.herrera@correo.com', '+5491178903456'),
  user('U-valentina', 'Valentina', 'Sosa', 'CLIENTE', 'vale.sosa@correo.com', '+5491189014567', { email_verificado: false }),
  user('U-paula', 'Paula', 'Gómez', 'PROFESIONAL', 'paula.gomez@consultorio.com', '+5491134567890'),
  user('U-martin', 'Martín', 'Ruiz', 'PROFESIONAL', 'martin.ruiz@consultorio.com', '+5491123456780'),
  user('U-sofia', 'Sofía', 'Benítez', 'PROFESIONAL', 'sofia.benitez@consultorio.com', '+5491112345670'),
  user('U-ana', 'Ana', 'Ledesma', 'ADMIN', 'ana.ledesma@consultorio.com', '+5491101234560'),
];

const lunAVie = [1, 2, 3, 4, 5];
const disp = (dias, inicio, fin) => dias.map((dia) => ({ dia, inicio, fin }));

export const PROFESIONALES = [
  {
    id: 'P-paula', usuario_id: 'U-paula', especialidad: 'Clínica médica', slot_min: 30, activo: true,
    servicios: ['S-general', 'S-extendida'],
    disponibilidad: [...disp(lunAVie, '09:00', '13:00'), ...disp([2, 4], '15:00', '18:00')],
  },
  {
    id: 'P-martin', usuario_id: 'U-martin', especialidad: 'Kinesiología', slot_min: 15, activo: true,
    servicios: ['S-general', 'S-rehab'],
    disponibilidad: disp([2, 3, 4, 5, 6], '10:00', '16:00'),
  },
  {
    id: 'P-sofia', usuario_id: 'U-sofia', especialidad: 'Nutrición', slot_min: 15, activo: true,
    servicios: ['S-extendida', 'S-control'],
    disponibilidad: disp([1, 3, 5], '14:00', '19:00'),
  },
];

export const SERVICIOS = [
  { id: 'S-general', nombre: 'Consulta general', descripcion: 'Evaluación y orientación inicial.', duracion_min: 30, precio: 15000, activo: true },
  { id: 'S-extendida', nombre: 'Consulta extendida', descripcion: 'Seguimiento detallado de un caso.', duracion_min: 60, precio: 26000, activo: true },
  { id: 'S-rehab', nombre: 'Sesión de rehabilitación', descripcion: 'Trabajo kinésico guiado.', duracion_min: 45, precio: 18000, activo: true },
  { id: 'S-control', nombre: 'Control de seguimiento', descripcion: 'Revisión breve de evolución.', duracion_min: 30, precio: 12000, activo: true },
];

// Cada semilla: profesional, servicio, dirección (back/fwd), n-ésimo día laboral, índice de slot,
// cliente y estado. Se descartan las que violarían una invariante (solape).
const SEMILLAS = [
  // pasado
  ['P-paula', 'S-general', 'back', 1, 1, 'U-lucia', 'CONFIRMADO'], // sin resultado → "pendiente de resultado"
  ['P-paula', 'S-general', 'back', 2, 0, 'U-juan', 'COMPLETADO'],
  ['P-paula', 'S-extendida', 'back', 3, 2, 'U-camila', 'COMPLETADO'],
  ['P-paula', 'S-general', 'back', 4, 3, 'U-nicolas', 'CANCELADO_PROFESIONAL', 'Profesional con imprevisto'],
  ['P-paula', 'S-general', 'back', 5, 2, 'U-lucia', 'CANCELADO_CLIENTE', 'No puedo asistir'],
  ['P-martin', 'S-rehab', 'back', 1, 4, 'U-nicolas', 'AUSENTE'],
  ['P-martin', 'S-general', 'back', 3, 2, 'U-lucia', 'COMPLETADO'],
  ['P-martin', 'S-general', 'back', 5, 1, 'U-juan', 'AUSENTE'],
  ['P-sofia', 'S-control', 'back', 1, 1, 'U-camila', 'COMPLETADO'],
  ['P-sofia', 'S-extendida', 'back', 2, 0, 'U-juan', 'CANCELADO_CLIENTE', 'Cambio de planes'],
  // futuro
  ['P-paula', 'S-general', 'fwd', 1, 2, 'U-lucia', 'CONFIRMADO'],
  ['P-paula', 'S-general', 'fwd', 3, 0, 'U-camila', 'CONFIRMADO'],
  ['P-paula', 'S-general', 'fwd', 3, 1, 'U-juan', 'CONFIRMADO'], // contiguo al anterior
  ['P-paula', 'S-extendida', 'fwd', 2, 1, 'U-nicolas', 'CONFIRMADO'],
  ['P-martin', 'S-rehab', 'fwd', 1, 3, 'U-juan', 'CONFIRMADO'],
  ['P-martin', 'S-general', 'fwd', 2, 6, 'U-lucia', 'CONFIRMADO'],
  ['P-sofia', 'S-control', 'fwd', 1, 2, 'U-camila', 'CONFIRMADO'],
  ['P-sofia', 'S-extendida', 'fwd', 3, 1, 'U-lucia', 'CONFIRMADO'],
];

function nDiaLaboral(prof, dir, n, hoyYmd) {
  let d = hoyYmd;
  let count = 0;
  for (let i = 0; i < 90; i++) {
    d = D.addDays(d, dir === 'fwd' ? 1 : -1);
    if (prof.disponibilidad.some((f) => f.dia === D.dowISO(d))) {
      count++;
      if (count === n) return d;
    }
  }
  return null;
}

export function crearEstadoInicial(now) {
  const hoy = D.ymd(now);
  let s = {
    params: { ...D.PARAMS_DEFECTO },
    seq: { turno: 1000, aud: 0, email: 0, bloq: 0 },
    users: USERS.map((u) => ({ ...u })),
    profesionales: PROFESIONALES.map((p) => ({ ...p })),
    servicios: SERVICIOS.map((x) => ({ ...x })),
    bloqueos: [],
    turnos: [],
    auditoria: [],
    emails: [],
  };

  for (const [profId, servId, dir, n, k, cliId, estado, motivo] of SEMILLAS) {
    const prof = D.getProf(s, profId);
    const serv = D.getServ(s, servId);
    const dia = nDiaLaboral(prof, dir, n, hoy);
    if (!dia) continue;
    const cands = D.slotsCandidatos(prof, serv, dia);
    if (!cands.length) continue;
    const c = cands[k % cands.length];
    // invariantes: sin solape de profesional ni de cliente (solo entre turnos activos)
    const activo = estado === 'CONFIRMADO';
    if (activo && (D.turnosQueSolapan(s, profId, c.inicio, c.fin).length || D.turnosDelClienteQueSolapan(s, cliId, c.inicio, c.fin).length)) continue;
    if (!activo && D.turnosQueSolapan(s, profId, c.inicio, c.fin).length && dir === 'fwd') continue;

    const [id, seq] = [`T-${s.seq.turno + 1}`, { ...s.seq, turno: s.seq.turno + 1 }];
    const cancelado = estado.startsWith('CANCELADO');
    const turno = {
      id, cliente_id: cliId, profesional_id: profId, servicio_id: servId,
      inicio: c.inicio, fin: c.fin,
      duracion_min_snapshot: serv.duracion_min, precio_snapshot: serv.precio,
      estado,
      motivo_cancelacion: cancelado ? motivo || null : null,
      cancelado_por: cancelado ? (estado === 'CANCELADO_CLIENTE' ? cliId : prof.usuario_id) : null,
      cancelado_en: cancelado ? c.inicio - 26 * 60 * MIN : null,
      creado_en: c.inicio - 6 * DAY,
      idempotency_key: null,
      origen: 'semilla',
    };
    s = { ...s, seq, turnos: [...s.turnos, turno] };
    // auditoría coherente con el estado actual
    const cliente = D.getUser(s, cliId);
    const contacto = { nombre: cliente.nombre, apellido: cliente.apellido, email: cliente.email, telefono: cliente.telefono };
    const aud = (de, a, actor, rol, motivoA, ts) => {
      const [aid, aseq] = [`A-${s.seq.aud + 1}`, { ...s.seq, aud: s.seq.aud + 1 }];
      const u = D.getUser(s, actor);
      s = {
        ...s, seq: aseq,
        auditoria: [...s.auditoria, {
          id: aid, turno_id: id, actor_id: actor, actor_nombre: D.nombreDe(u), actor_rol: rol,
          estado_anterior: de, estado_nuevo: a, motivo: motivoA || null, ocurrido_en: ts, contacto: de === null ? contacto : null,
        }],
      };
    };
    aud(null, 'CONFIRMADO', cliId, 'CLIENTE', null, turno.creado_en);
    if (estado === 'CANCELADO_CLIENTE') aud('CONFIRMADO', estado, cliId, 'CLIENTE', motivo, turno.cancelado_en);
    else if (estado === 'CANCELADO_PROFESIONAL') aud('CONFIRMADO', estado, prof.usuario_id, 'PROFESIONAL', motivo, turno.cancelado_en);
    else if (estado === 'COMPLETADO' || estado === 'AUSENTE') aud('CONFIRMADO', estado, prof.usuario_id, 'PROFESIONAL', null, c.fin + 10 * MIN);
  }

  // Bloqueos de ejemplo (descartados si pisan un turno confirmado)
  const bloqueosSemilla = [
    ['P-paula', 'fwd', 4, '11:00', '13:00', 'Congreso de medicina'],
    ['P-martin', 'fwd', 3, '14:00', '16:00', 'Capacitación'],
    ['P-sofia', 'fwd', 2, '17:00', '19:00', 'Trámite personal'],
  ];
  for (const [profId, dir, n, h0, h1, motivo] of bloqueosSemilla) {
    const prof = D.getProf(s, profId);
    const dia = nDiaLaboral(prof, dir, n, hoy);
    if (!dia) continue;
    const ini = D.localToUtc(dia, h0);
    const fin = D.localToUtc(dia, h1);
    if (D.turnosQueSolapan(s, profId, ini, fin).length) continue;
    const id = `B-${s.seq.bloq + 1}`;
    s = { ...s, seq: { ...s.seq, bloq: s.seq.bloq + 1 }, bloqueos: [...s.bloqueos, { id, profesional_id: profId, inicio: ini, fin, motivo, creado_por: 'U-ana' }] };
  }
  return s;
}
