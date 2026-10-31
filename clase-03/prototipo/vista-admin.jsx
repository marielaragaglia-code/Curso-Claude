import React, { useState } from 'react';
import {
  LuCalendarDays, LuLayoutList, LuLayoutGrid, LuBan, LuChevronLeft, LuChevronRight, LuCheck, LuUserX, LuPhone, LuMail,
  LuChartColumn, LuSettings, LuUsers, LuTrash2, LuPlus, LuTriangleAlert, LuLock, LuPencil, LuHourglass, LuUserCheck, LuSlidersHorizontal,
} from 'react-icons/lu';
import * as D from './domain.mjs';
import { useApp } from './store.jsx';
import { Btn, Card, Titulo, Vacio, Campo, Segmentado, EstadoBadge, Pill, RuleTag } from './ui.jsx';

const dowCorto = ['', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

export default function VistaAdmin() {
  const { actor, state } = useApp();
  const [tab, setTab] = useState('agenda');
  const esAdmin = actor.rol === 'ADMIN';
  const opciones = [
    { valor: 'agenda', label: 'Agenda', icon: LuCalendarDays },
    { valor: 'bloqueos', label: 'Bloqueos', icon: LuBan },
    { valor: 'metricas', label: 'Métricas', icon: LuChartColumn },
    ...(esAdmin ? [{ valor: 'equipo', label: 'Equipo y ajustes', icon: LuSettings }] : []),
  ];
  const tabEfectiva = opciones.some((o) => o.valor === tab) ? tab : 'agenda';
  const prof = actor.rol === 'PROFESIONAL' ? D.profDeUsuario(state, actor.id) : null;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmentado etiqueta="Secciones de gestión" valor={tabEfectiva} onChange={setTab} opciones={opciones} />
        <Pill tono={esAdmin ? 'accent' : 'info'}>
          {esAdmin ? 'Alcance: toda la organización' : `Alcance: solo la agenda de ${prof ? D.nombreProf(state, prof.id) : '—'}`}
        </Pill>
      </div>
      {tabEfectiva === 'agenda' ? <Agenda /> : null}
      {tabEfectiva === 'bloqueos' ? <Bloqueos /> : null}
      {tabEfectiva === 'metricas' ? <Metricas /> : null}
      {tabEfectiva === 'equipo' ? <Equipo /> : null}
    </div>
  );
}

// =============================================================================
// AGENDA (HU-09, HU-08)
// =============================================================================
function lunesDe(ymdStr, offsetSemanas) {
  return D.addDays(ymdStr, -(D.dowISO(ymdStr) - 1) + offsetSemanas * 7);
}

function Agenda() {
  const { state, actor, now } = useApp();
  const [modo, setModo] = useState('lista');
  const [sem, setSem] = useState(0);
  const [filtro, setFiltro] = useState('todos');
  const esAdmin = actor.rol === 'ADMIN';
  const hoy = D.ymd(now);
  const lunes = lunesDe(hoy, sem);
  const dias = Array.from({ length: 7 }, (_, i) => D.addDays(lunes, i));

  const turnos = D.turnosPara(state, actor).filter((t) => filtro === 'todos' || t.profesional_id === filtro);
  const bloqueos = D.bloqueosPara(state, actor).filter((b) => filtro === 'todos' || b.profesional_id === filtro);

  const itemsDe = (d) => {
    const d0 = D.localToUtc(d, '00:00');
    const d1 = d0 + D.DAY;
    const ts = turnos.filter((t) => t.inicio >= d0 && t.inicio < d1).map((t) => ({ tipo: 'turno', ini: t.inicio, t }));
    const bs = bloqueos.filter((b) => D.overlaps(b.inicio, b.fin, d0, d1)).map((b) => ({ tipo: 'bloqueo', ini: Math.max(b.inicio, d0), b, d0, d1 }));
    return [...ts, ...bs].sort((a, b) => a.ini - b.ini);
  };
  const pendientes = turnos.filter((t) => D.pendienteDeResultado(t, now)).length;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Btn variant="secondary" size="sm" icon={LuChevronLeft} aria-label="Semana anterior" onClick={() => setSem(sem - 1)} />
          <Btn variant="secondary" size="sm" onClick={() => setSem(0)} disabled={sem === 0}>Hoy</Btn>
          <Btn variant="secondary" size="sm" icon={LuChevronRight} aria-label="Semana siguiente" onClick={() => setSem(sem + 1)} />
        </div>
        <p className="font-display font-bold tabular">
          {D.fmtFechaYMD(dias[0])} – {D.fmtFechaYMD(dias[6])}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {esAdmin ? (
            <>
              <label htmlFor="f-prof" className="sr-only">Filtrar por profesional</label>
              <select id="f-prof" className="field !w-auto" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                <option value="todos">Todos los profesionales</option>
                {state.profesionales.map((p) => (
                  <option key={p.id} value={p.id}>{D.nombreProf(state, p.id)}</option>
                ))}
              </select>
            </>
          ) : null}
          <Segmentado
            etiqueta="Vista de agenda"
            valor={modo}
            onChange={setModo}
            opciones={[
              { valor: 'lista', label: 'Lista', icon: LuLayoutList },
              { valor: 'semana', label: 'Semana', icon: LuLayoutGrid },
            ]}
          />
        </div>
      </Card>

      {pendientes ? (
        <p className="flex items-center gap-2 rounded-xl border border-line bg-warn-soft p-3 text-warn" role="status">
          <LuHourglass aria-hidden="true" className="size-4 shrink-0" />
          <span>
            {pendientes} turno(s) ya terminaron y siguen sin resultado. Marcalos como Completado o Ausente. <RuleTag id="PEND-03" />
          </span>
        </p>
      ) : null}

      {modo === 'lista' ? (
        <div className="flex flex-col gap-3">
          {dias.map((d) => {
            const items = itemsDe(d);
            return (
              <section key={d} aria-label={D.fmtFechaYMD(d)} className="min-w-0">
                <h3 className="mb-1.5 flex items-center gap-2 font-display text-sm font-bold">
                  {D.fmtFechaYMD(d)}
                  {d === hoy ? <Pill tono="accent">hoy</Pill> : null}
                  <span className="font-sans text-xs font-normal text-muted">{items.filter((i) => i.tipo === 'turno').length} turno(s)</span>
                </h3>
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3 py-2 text-muted">Sin turnos ni bloqueos.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {items.map((i) => (i.tipo === 'turno' ? <FilaTurno key={i.t.id} t={i.t} /> : <FilaBloqueo key={`${i.b.id}-${d}`} b={i.b} d0={i.d0} d1={i.d1} />))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <div className="grid min-w-[56rem] grid-cols-7 divide-x divide-line">
            {dias.map((d) => {
              const items = itemsDe(d);
              return (
                <div key={d} className={`min-w-0 p-2 ${d === hoy ? 'bg-accent-soft' : ''}`}>
                  <p className="mb-2 text-center font-display text-sm font-bold">{D.fmtFechaYMD(d)}</p>
                  <div className="flex flex-col gap-1.5">
                    {items.length === 0 ? <p className="py-3 text-center text-xs text-muted">—</p> : null}
                    {items.map((i) =>
                      i.tipo === 'turno' ? (
                        <ChipTurno key={i.t.id} t={i.t} />
                      ) : (
                        <p key={`${i.b.id}-${d}`} className="rounded-md border border-dashed border-line bg-surface-2 p-1.5 text-xs text-muted">
                          <span className="font-semibold tabular">{D.fmtHora(Math.max(i.b.inicio, i.d0))}–{i.b.fin >= i.d1 ? '24:00' : D.fmtHora(i.b.fin)}</span> Bloqueo · {i.b.motivo}
                        </p>
                      ),
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ChipTurno({ t }) {
  const { state, now } = useApp();
  const cli = D.getUser(state, t.cliente_id);
  const serv = D.getServ(state, t.servicio_id);
  const cls = {
    CONFIRMADO: 'border-info bg-info-soft',
    COMPLETADO: 'border-ok bg-ok-soft',
    AUSENTE: 'border-warn bg-warn-soft',
    CANCELADO_CLIENTE: 'border-bad bg-bad-soft opacity-80',
    CANCELADO_PROFESIONAL: 'border-bad bg-bad-soft opacity-80',
  }[t.estado];
  return (
    <div className={`min-w-0 rounded-md border-l-4 p-1.5 text-xs ${cls}`}>
      <p className="font-semibold tabular">{D.fmtHora(t.inicio)}–{D.fmtHora(t.fin)}</p>
      <p className="truncate">{cli ? `${cli.nombre} ${cli.apellido}` : '—'}</p>
      <p className="truncate text-muted">{serv.nombre}</p>
      <p className="mt-0.5 font-medium">{D.pendienteDeResultado(t, now) ? 'Sin resultado' : t.estado === 'CONFIRMADO' ? 'Confirmado' : t.estado.startsWith('CANCELADO') ? 'Cancelado' : t.estado === 'COMPLETADO' ? 'Completado' : 'Ausente'}</p>
    </div>
  );
}

function FilaBloqueo({ b, d0, d1 }) {
  const { state } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-line bg-surface-2 px-3 py-2">
      <LuBan aria-hidden="true" className="size-4 text-muted" />
      <span className="font-semibold tabular">{D.fmtHora(Math.max(b.inicio, d0))}–{b.fin >= d1 ? '24:00' : D.fmtHora(b.fin)}</span>
      <span>Bloqueo de agenda · {b.motivo}</span>
      <span className="text-muted">({D.nombreProf(state, b.profesional_id)})</span>
    </div>
  );
}

function FilaTurno({ t }) {
  const { state, actor, now, run } = useApp();
  const [panel, setPanel] = useState(null); // 'cancelar' | 'corregir'
  const [motivo, setMotivo] = useState('');
  const cli = D.getUser(state, t.cliente_id);
  const serv = D.getServ(state, t.servicio_id);
  const verContacto = D.puedeVerContacto(state, actor, t.cliente_id);
  const pendiente = D.pendienteDeResultado(t, now);
  const empezo = now >= t.inicio;
  const esAdmin = actor.rol === 'ADMIN';
  const otroEstado = t.estado === 'COMPLETADO' ? 'AUSENTE' : 'COMPLETADO';

  const cerrar = () => {
    setPanel(null);
    setMotivo('');
  };
  const cancelar = () => {
    const r = run('cancelar', { turno_id: t.id, motivo }, { ok: 'Turno cancelado. El cliente fue notificado por email con el motivo.' });
    if (r.ok) cerrar();
  };
  const marcar = (resultado) => run('marcarResultado', { turno_id: t.id, resultado }, { ok: `Turno marcado como ${resultado === 'COMPLETADO' ? 'completado' : 'ausente'}.` });
  const corregir = () => {
    const r = run('corregirEstado', { turno_id: t.id, nuevo_estado: otroEstado, motivo }, { ok: 'Estado corregido y registrado en auditoría.' });
    if (r.ok) cerrar();
  };

  return (
    <Card as="article" className={`flex flex-col gap-2 !p-3 ${pendiente ? '!border-warn' : ''}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
        <p className="w-28 shrink-0 font-display text-base font-bold tabular">
          {D.fmtHora(t.inicio)}–{D.fmtHora(t.fin)}
        </p>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {cli ? `${cli.nombre} ${cli.apellido}` : '—'} <span className="font-normal text-muted">· {serv.nombre}</span>
          </p>
          {verContacto && cli ? (
            <p className="flex flex-wrap gap-x-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1"><LuMail aria-hidden="true" className="size-3" />{cli.email}</span>
              <span className="inline-flex items-center gap-1 tabular"><LuPhone aria-hidden="true" className="size-3" />{cli.telefono}</span>
            </p>
          ) : (
            <p className="flex items-center gap-1 text-xs text-muted"><LuLock aria-hidden="true" className="size-3" />Contacto oculto <RuleTag id="AUT-04" /></p>
          )}
          <p className="text-xs text-muted tabular">
            {esAdmin ? `${D.nombreProf(state, t.profesional_id)} · ` : ''}
            {t.duracion_min_snapshot} min · {D.fmtPrecio(t.precio_snapshot)} · {t.id}
          </p>
          {t.motivo_cancelacion ? <p className="text-xs text-muted">Motivo: {t.motivo_cancelacion}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {pendiente ? <Pill tono="warn">Pendiente de resultado</Pill> : null}
          <EstadoBadge estado={t.estado} />
        </div>
      </div>

      {t.estado === 'CONFIRMADO' ? (
        <div className="flex flex-wrap gap-1.5">
          {!empezo ? <Btn variant="danger" size="sm" icon={LuBan} onClick={() => setPanel(panel === 'cancelar' ? null : 'cancelar')}>Cancelar</Btn> : null}
          <Btn variant={empezo ? 'ok' : 'secondary'} size="sm" icon={LuCheck} onClick={() => marcar('COMPLETADO')} title={empezo ? 'Registrar que se realizó' : 'Todavía no comenzó: el servidor lo va a rechazar'}>
            Completado
          </Btn>
          <Btn variant={empezo ? 'warn' : 'secondary'} size="sm" icon={LuUserX} onClick={() => marcar('AUSENTE')} title={empezo ? 'Registrar que no asistió' : 'Todavía no comenzó: el servidor lo va a rechazar'}>
            Ausente
          </Btn>
        </div>
      ) : null}
      {esAdmin && (t.estado === 'COMPLETADO' || t.estado === 'AUSENTE') ? (
        <div>
          <Btn variant="ghost" size="sm" icon={LuPencil} onClick={() => setPanel(panel === 'corregir' ? null : 'corregir')}>
            Corregir a {otroEstado === 'AUSENTE' ? 'Ausente' : 'Completado'}
          </Btn>
        </div>
      ) : null}

      {panel ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3">
          <Campo
            id={`mo-${t.id}`}
            label={panel === 'cancelar' ? 'Motivo de la cancelación (obligatorio)' : 'Motivo de la corrección (obligatorio)'}
            hint={panel === 'cancelar' ? 'Se envía al cliente por email. Sin ventana de cancelación para el equipo. INV-01' : 'Queda registrado en auditoría. INV-09'}
          >
            <input id={`mo-${t.id}`} className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={panel === 'cancelar' ? 'Ej. Profesional con imprevisto' : 'Ej. El cliente sí asistió'} />
          </Campo>
          <div className="flex flex-wrap gap-2">
            <Btn variant={panel === 'cancelar' ? 'danger' : 'primary'} size="sm" onClick={panel === 'cancelar' ? cancelar : corregir}>
              {panel === 'cancelar' ? 'Confirmar cancelación' : 'Confirmar corrección'}
            </Btn>
            <Btn variant="ghost" size="sm" onClick={cerrar}>Volver</Btn>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

// =============================================================================
// BLOQUEOS (HU-07)
// =============================================================================
function TurnoMini({ t }) {
  const { state } = useApp();
  const cli = D.getUser(state, t.cliente_id);
  return (
    <li className="flex flex-wrap gap-x-2 tabular">
      <span className="font-semibold">{D.fmtFecha(t.inicio)} {D.fmtHora(t.inicio)}–{D.fmtHora(t.fin)}</span>
      <span>{D.nombreDe(cli)}</span>
      <span className="text-muted">{D.getServ(state, t.servicio_id).nombre}</span>
    </li>
  );
}

function Bloqueos() {
  const { state, actor, now, run } = useApp();
  const propio = actor.rol === 'PROFESIONAL' ? D.profDeUsuario(state, actor.id) : null;
  const profsActivos = state.profesionales.filter((p) => p.activo);
  const [profId, setProfId] = useState(null);
  const profSel = propio || profsActivos.find((p) => p.id === profId) || profsActivos[0];
  const [fecha, setFecha] = useState(D.addDays(D.ymd(now), 1));
  const [desde, setDesde] = useState('14:00');
  const [hasta, setHasta] = useState('16:00');
  const [motivo, setMotivo] = useState('Reunión');
  const [conflicto, setConflicto] = useState(null);
  const [motivoCancel, setMotivoCancel] = useState('Ausencia del profesional');

  const payload = () => ({ profesional_id: profSel.id, inicio: D.localToUtc(fecha, desde), fin: D.localToUtc(fecha, hasta), motivo });
  const crear = () => {
    const r = run('crearBloqueo', payload(), { ok: 'Bloqueo creado. Esos horarios ya no se pueden reservar.' });
    setConflicto(r.ok ? null : r.conflictos ? r : null);
  };
  const resolver = () => {
    const ids = conflicto.conflictos.map((t) => t.id);
    const r1 = run('cancelarVarios', { turno_ids: ids, motivo: motivoCancel }, { ok: (r) => `${r.cancelados} turno(s) cancelados, cada uno con su email y su auditoría.` });
    if (!r1.ok) return;
    const r2 = run('crearBloqueo', payload(), { ok: 'Bloqueo creado. Esos horarios ya no se pueden reservar.' });
    setConflicto(r2.ok ? null : r2.conflictos ? r2 : null);
  };
  const lista = D.bloqueosPara(state, actor).slice().sort((a, b) => a.inicio - b.inicio);

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <Card>
        <Titulo icon={LuPlus} aside={<RuleTag id="INV-02c" />}>Nuevo bloqueo</Titulo>
        <div className="flex flex-col gap-3">
          <Campo id="b-prof" label="Profesional" hint={propio ? 'Solo podés bloquear tu propia agenda.' : undefined}>
            {propio ? (
              <p className="field !bg-surface-2">{D.nombreProf(state, propio.id)}</p>
            ) : (
              <select id="b-prof" className="field" value={profSel ? profSel.id : ''} onChange={(e) => setProfId(e.target.value)}>
                {profsActivos.map((p) => <option key={p.id} value={p.id}>{D.nombreProf(state, p.id)}</option>)}
              </select>
            )}
          </Campo>
          <Campo id="b-fecha" label="Día"><input id="b-fecha" type="date" className="field" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo id="b-desde" label="Desde"><input id="b-desde" type="time" step="900" className="field" value={desde} onChange={(e) => setDesde(e.target.value)} /></Campo>
            <Campo id="b-hasta" label="Hasta"><input id="b-hasta" type="time" step="900" className="field" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Campo>
          </div>
          <Campo id="b-motivo" label="Motivo"><input id="b-motivo" className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
          <Btn variant="primary" icon={LuBan} onClick={crear} disabled={!profSel}>Crear bloqueo</Btn>
        </div>

        {conflicto ? (
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-line bg-bad-soft p-3 text-bad" role="alert">
            <p className="flex items-center gap-1.5 font-semibold"><LuTriangleAlert aria-hidden="true" className="size-4" />El bloqueo pisa {conflicto.conflictos.length} turno(s) confirmado(s)</p>
            <ul className="flex flex-col gap-1 text-fg">{conflicto.conflictos.map((t) => <TurnoMini key={t.id} t={t} />)}</ul>
            <Campo id="b-mc" label="Motivo de cancelación para los clientes"><input id="b-mc" className="field" value={motivoCancel} onChange={(e) => setMotivoCancel(e.target.value)} /></Campo>
            <div className="flex flex-wrap gap-2">
              <Btn variant="danger" size="sm" icon={LuBan} onClick={resolver}>Cancelar esos turnos y crear el bloqueo</Btn>
              <Btn variant="ghost" size="sm" onClick={() => setConflicto(null)}>Dejar como está</Btn>
            </div>
          </div>
        ) : null}
      </Card>

      <Card>
        <Titulo icon={LuBan}>Bloqueos vigentes</Titulo>
        {lista.length === 0 ? (
          <Vacio icon={LuBan} titulo="No hay bloqueos">Los rangos bloqueados aparecen acá y en la agenda.</Vacio>
        ) : (
          <ul className="flex flex-col gap-2">
            {lista.map((b) => {
              const pasado = b.fin <= now;
              return (
                <li key={b.id} className={`flex flex-wrap items-center gap-2 rounded-lg border border-line p-2.5 ${pasado ? 'opacity-60' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold tabular">{D.fmtFecha(b.inicio)} · {D.fmtHora(b.inicio)}–{D.fmtHora(b.fin)}</p>
                    <p className="text-muted">{D.nombreProf(state, b.profesional_id)} · {b.motivo}</p>
                  </div>
                  {pasado ? <Pill>Pasado</Pill> : null}
                  <Btn variant="ghost" size="sm" icon={LuTrash2} onClick={() => run('eliminarBloqueo', { bloqueo_id: b.id }, { ok: 'Bloqueo eliminado. Los horarios vuelven a estar disponibles.' })}>Eliminar</Btn>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

// =============================================================================
// MÉTRICAS (§1.3)
// =============================================================================
const pct = (x) => `${(x * 100).toFixed(x && x < 0.1 ? 1 : 0)}%`;
const BARRA = {
  CONFIRMADO: 'bg-info',
  COMPLETADO: 'bg-ok',
  AUSENTE: 'bg-warn',
  CANCELADO_CLIENTE: 'bg-bad',
  CANCELADO_PROFESIONAL: 'bg-bad',
};
function Kpi({ label, valor, sub }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular">{valor}</p>
      {sub ? <p className="text-xs text-muted tabular">{sub}</p> : null}
    </div>
  );
}
function Metricas() {
  const { state, actor, now } = useApp();
  const [rango, setRango] = useState('todo');
  const m = D.metricas(state, actor, now, rango);
  if (!m.ok) return <Vacio icon={LuLock} titulo="Sin acceso">{m.message}</Vacio>;
  const maxEstado = Math.max(1, ...Object.values(m.porEstado));
  const maxServ = Math.max(1, ...m.topServicios.map((s) => s.n));
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="m-rango" className="font-semibold">Período</label>
        <select id="m-rango" className="field !w-auto" value={rango} onChange={(e) => setRango(e.target.value)}>
          {D.RANGOS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <Pill tono={m.alcance === 'global' ? 'accent' : 'info'}>{m.alcance === 'global' ? 'Datos globales' : 'Tus datos'}</Pill>
        <span className="text-xs text-muted tabular">{D.fmtFecha(m.rango.from)} – {D.fmtFecha(m.rango.to)}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Turnos" valor={m.total} sub="en el período" />
        <Kpi label="Cancelación" valor={pct(m.tasaCancelacion)} sub={`${m.porEstado.CANCELADO_CLIENTE + m.porEstado.CANCELADO_PROFESIONAL} de ${m.total}`} />
        <Kpi label="Ausentismo" valor={pct(m.tasaAusentismo)} sub={`${m.porEstado.AUSENTE} de ${m.total}`} />
        <Kpi label="Ocupación" valor={pct(m.ocupacion)} sub={`${m.horasReservadas.toFixed(1)} h de ${m.horasDisponibles.toFixed(0)} h`} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <Titulo icon={LuChartColumn} nivel={3}>Turnos por estado</Titulo>
          <ul className="flex flex-col gap-2">
            {D.ESTADOS.map((e) => (
              <li key={e} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2rem] items-center gap-2">
                <span className="truncate"><EstadoBadge estado={e} /></span>
                <span className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                  <span className={`block h-full rounded-full ${BARRA[e]}`} style={{ width: `${(m.porEstado[e] / maxEstado) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular">{m.porEstado[e]}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <Titulo icon={LuChartColumn} nivel={3}>Servicios más reservados</Titulo>
          {m.topServicios.length === 0 ? (
            <p className="text-muted">Sin reservas en el período.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {m.topServicios.map((s) => (
                <li key={s.servicio_id} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2rem] items-center gap-2">
                  <span className="truncate font-medium">{s.nombre}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${(s.n / maxServ) * 100}%` }} />
                  </span>
                  <span className="text-right font-semibold tabular">{s.n}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 border-t border-line pt-3 tabular">
            <span className="text-muted">Ingreso estimado (turnos completados): </span>
            <strong>{D.fmtPrecio(m.ingreso)}</strong>
          </p>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// EQUIPO Y AJUSTES (HU-10, parámetros globales)
// =============================================================================
function diasTexto(dias) {
  const s = [...dias].sort((a, b) => a - b);
  const segs = [];
  for (const d of s) {
    const last = segs[segs.length - 1];
    if (last && last[1] === d - 1) last[1] = d;
    else segs.push([d, d]);
  }
  return segs.map(([a, b]) => (a === b ? dowCorto[a] : b - a === 1 ? `${dowCorto[a]}, ${dowCorto[b]}` : `${dowCorto[a]} a ${dowCorto[b]}`)).join(', ');
}
function dispTexto(p) {
  const por = {};
  p.disponibilidad.forEach((f) => {
    const k = `${f.inicio}–${f.fin}`;
    (por[k] = por[k] || []).push(f.dia);
  });
  return Object.entries(por).map(([k, dias]) => `${diasTexto(dias)} ${k}`).join(' · ');
}

function Equipo() {
  const { state, actor, run, now } = useApp();
  const [baja, setBaja] = useState(null); // {tipo, id, turnos}
  const [motivo, setMotivo] = useState('Baja programada');
  if (actor.rol !== 'ADMIN') return <Vacio icon={LuLock} titulo="Solo para administradores">La gestión del equipo y los parámetros globales es exclusiva del rol ADMIN. <RuleTag id="AUT-05" /></Vacio>;

  const desactivar = (tipo, id) => {
    const r = run(tipo === 'prof' ? 'desactivarProfesional' : 'desactivarServicio', tipo === 'prof' ? { profesional_id: id } : { servicio_id: id }, { ok: 'Desactivado. Ya no aparece en el catálogo ni en la disponibilidad.' });
    setBaja(!r.ok && r.turnos ? { tipo, id, turnos: r.turnos } : null);
  };
  const resolverYDesactivar = () => {
    const r1 = run('cancelarVarios', { turno_ids: baja.turnos.map((t) => t.id), motivo }, { ok: (r) => `${r.cancelados} turno(s) cancelados y notificados.` });
    if (r1.ok) desactivar(baja.tipo, baja.id);
  };

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <Card className="xl:col-span-2">
        <Titulo icon={LuUsers} aside={<RuleTag id="INV-08" />}>Profesionales</Titulo>
        <ul className="flex flex-col gap-2">
          {state.profesionales.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{D.nombreProf(state, p.id)} <span className="font-normal text-muted">· {p.especialidad} · grilla de {p.slot_min} min</span></p>
                <p className="text-xs text-muted">{p.servicios.map((id) => D.getServ(state, id).nombre).join(', ')}</p>
                <p className="text-xs text-muted tabular">Disponibilidad semanal (fija en el prototipo): {dispTexto(p)}</p>
              </div>
              <Pill tono={p.activo ? 'ok' : 'neutral'}>{p.activo ? 'Activo' : 'Inactivo'}</Pill>
              {p.activo ? (
                <Btn variant="danger" size="sm" icon={LuUserX} onClick={() => desactivar('prof', p.id)}>Desactivar</Btn>
              ) : (
                <Btn variant="secondary" size="sm" icon={LuUserCheck} onClick={() => run('reactivarProfesional', { profesional_id: p.id }, { ok: 'Profesional reactivado.' })}>Reactivar</Btn>
              )}
            </li>
          ))}
        </ul>
        {baja ? (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-line bg-bad-soft p-3 text-bad" role="alert">
            <p className="flex items-center gap-1.5 font-semibold"><LuTriangleAlert aria-hidden="true" className="size-4" />No se puede desactivar: hay {baja.turnos.length} turno(s) confirmado(s) a futuro</p>
            <ul className="flex flex-col gap-1 text-fg">{baja.turnos.map((t) => <TurnoMini key={t.id} t={t} />)}</ul>
            <Campo id="baja-motivo" label="Motivo de cancelación para los clientes"><input id="baja-motivo" className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
            <div className="flex flex-wrap gap-2">
              <Btn variant="danger" size="sm" icon={LuBan} onClick={resolverYDesactivar}>Cancelar esos turnos y desactivar</Btn>
              <Btn variant="ghost" size="sm" onClick={() => setBaja(null)}>Dejar como está</Btn>
            </div>
          </div>
        ) : null}
      </Card>

      <Card>
        <Titulo icon={LuSlidersHorizontal} aside={<RuleTag id="ALC-16" />}>Servicios</Titulo>
        <ul className="flex flex-col gap-2">
          {state.servicios.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.nombre}</p>
                <p className="text-xs text-muted tabular">{s.duracion_min} min · {D.fmtPrecio(s.precio)}</p>
              </div>
              <Pill tono={s.activo ? 'ok' : 'neutral'}>{s.activo ? 'Activo' : 'Inactivo'}</Pill>
              {s.activo ? (
                <Btn variant="danger" size="sm" onClick={() => desactivar('serv', s.id)}>Desactivar</Btn>
              ) : (
                <Btn variant="secondary" size="sm" onClick={() => run('reactivarServicio', { servicio_id: s.id }, { ok: 'Servicio reactivado.' })}>Reactivar</Btn>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <Titulo icon={LuSettings} aside={<RuleTag id="INV-01" />}>Parámetros globales</Titulo>
        <div className="flex flex-col gap-3">
          <Parametro clave="min_cancelacion_horas" label="Ventana mínima de cancelación (horas)" hint="Aplica al cliente. No es retroactiva: se usa el valor vigente al intentar cancelar." />
          <Parametro clave="anticipacion_minima_min" label="Anticipación mínima para reservar (minutos)" />
          <Parametro clave="horizonte_reserva_dias" label="Horizonte de reserva (días)" />
        </div>
      </Card>
    </div>
  );
}

function Parametro({ clave, label, hint }) {
  const { state, run } = useApp();
  const [v, setV] = useState(String(state.params[clave]));
  const sucio = Number(v) !== state.params[clave] || v.trim() === '';
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-[10rem] flex-1">
        <Campo id={`p-${clave}`} label={label} hint={hint}>
          <input id={`p-${clave}`} type="number" inputMode="numeric" className="field tabular" value={v} onChange={(e) => setV(e.target.value)} />
        </Campo>
      </div>
      <Btn variant="secondary" size="sm" disabled={!sucio} onClick={() => run('cambiarParametro', { clave, valor: v }, { ok: 'Parámetro actualizado.' })}>Guardar</Btn>
    </div>
  );
}
