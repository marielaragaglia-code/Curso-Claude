import React, { useState, useMemo } from 'react';
import {
  LuCalendarPlus, LuCalendarCheck, LuCalendarDays, LuChevronLeft, LuChevronRight, LuClock, LuMail, LuBadgeCheck,
  LuTriangleAlert, LuZap, LuCheck, LuX, LuBan, LuUserCheck, LuStethoscope, LuRotateCcw,
} from 'react-icons/lu';
import * as D from './domain.mjs';
import { useApp } from './store.jsx';
import { Btn, Card, Titulo, Vacio, Campo, Segmentado, EstadoBadge, Pill, RuleTag } from './ui.jsx';

export function fmtRestante(ms) {
  const m = Math.max(0, Math.round(ms / D.MIN));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${mm} min`;
  return `${mm} min`;
}

export default function VistaCliente() {
  const { state, actor, now } = useApp();
  const [tab, setTab] = useState('reservar');
  const mios = D.turnosPara(state, actor);
  const proximos = mios.filter((t) => t.estado === 'CONFIRMADO' && t.fin > now).length;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmentado
          etiqueta="Secciones del cliente"
          valor={tab}
          onChange={setTab}
          opciones={[
            { valor: 'reservar', label: 'Reservar', icon: LuCalendarPlus },
            { valor: 'mis', label: 'Mis turnos', icon: LuCalendarCheck, badge: proximos },
          ]}
        />
      </div>
      <BannerEmail />
      {tab === 'reservar' ? <Reservar irAMisTurnos={() => setTab('mis')} /> : <MisTurnos />}
    </div>
  );
}

function BannerEmail() {
  const { usuarioSesion, run } = useApp();
  if (!usuarioSesion || usuarioSesion.email_verificado) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-warn-soft p-3 text-warn" role="status">
      <LuTriangleAlert aria-hidden="true" className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 font-medium">
        Tu email no está verificado: todavía no podés reservar turnos. <RuleTag id="INV-03" />
      </p>
      <Btn variant="secondary" size="sm" icon={LuBadgeCheck} onClick={() => run('verificarEmail', {}, { ok: 'Email verificado (simulado).' })}>
        Verificar email (simulado)
      </Btn>
    </div>
  );
}

// =============================================================================
// RESERVAR (HU-01, HU-02, HU-03)
// =============================================================================
function Reservar({ irAMisTurnos }) {
  const { state, now, run, simularCompetidor } = useApp();
  const hoy = D.ymd(now);

  const habilita = (p, s) => p.activo && p.servicios.includes(s.id) && D.duracionCompatible(p, s);
  const servicios = state.servicios.filter((s) => s.activo && state.profesionales.some((p) => habilita(p, s)));
  const [servId, setServId] = useState(servicios[0] ? servicios[0].id : null);
  const servSel = servicios.find((s) => s.id === servId) || servicios[0] || null;
  const profs = servSel ? state.profesionales.filter((p) => habilita(p, servSel)) : [];
  const [profId, setProfId] = useState(null);
  const profSel = profs.find((p) => p.id === profId) || profs[0] || null;

  const [pagina, setPagina] = useState(0);
  const [fecha, setFecha] = useState(null);
  const [slot, setSlot] = useState(null);
  const [idem, setIdem] = useState(null);
  const [error, setError] = useState(null);
  const [confirmado, setConfirmado] = useState(null);

  const libresDe = (ymdStr) => (profSel && servSel ? D.slotsLibres(state, now, profSel.id, servSel.id, ymdStr) : null);

  const primeraFecha = useMemo(() => {
    if (!profSel || !servSel) return hoy;
    for (let i = 0; i < 30; i++) {
      const d = D.addDays(hoy, i);
      const r = D.slotsLibres(state, now, profSel.id, servSel.id, d);
      if (r.ok && r.slots.length) return d;
    }
    return hoy;
    // eslint-disable-next-line
  }, [profSel && profSel.id, servSel && servSel.id, hoy]);
  const fechaSel = fecha || primeraFecha;

  const dias = Array.from({ length: 7 }, (_, i) => D.addDays(hoy, pagina * 7 + i));
  const rSlots = libresDe(fechaSel);
  const horizonteDias = state.params.horizonte_reserva_dias;

  const limpiarSeleccion = () => {
    setSlot(null);
    setError(null);
    setConfirmado(null);
  };
  const elegirServicio = (id) => {
    setServId(id);
    setProfId(null);
    setFecha(null);
    setPagina(0);
    limpiarSeleccion();
  };
  const elegirProf = (id) => {
    setProfId(id);
    setFecha(null);
    limpiarSeleccion();
  };
  const elegirSlot = (ms) => {
    setSlot(ms);
    setIdem(`req-${ms}-${Math.random().toString(36).slice(2, 8)}`); // Idempotency-Key (INV-11)
    setError(null);
    setConfirmado(null);
  };
  const confirmar = () => {
    if (!profSel || !servSel || slot == null) return;
    const r = run(
      'reservar',
      { profesional_id: profSel.id, servicio_id: servSel.id, inicio: slot, idempotency_key: idem },
      { ok: 'Turno confirmado. Te enviamos la confirmación por email.' },
    );
    if (r.ok) {
      setError(null);
      setConfirmado(r.turno);
    } else setError(r);
  };

  if (!servSel) return <Vacio icon={LuStethoscope} titulo="No hay servicios disponibles">El administrador todavía no habilitó servicios.</Vacio>;

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* 1. servicio */}
        <Card>
          <Titulo icon={LuStethoscope} aside={<RuleTag id="INV-06" />}>1 · Elegí el servicio</Titulo>
          <div className="grid gap-2 sm:grid-cols-2">
            {servicios.map((s) => {
              const sel = s.id === servSel.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => elegirServicio(s.id)}
                  className={`min-w-0 rounded-lg border p-3 text-left transition ${sel ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-surface-2'}`}
                >
                  <span className="block font-semibold">{s.nombre}</span>
                  <span className="mt-0.5 block text-muted">{s.descripcion}</span>
                  <span className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-muted tabular">
                    <LuClock aria-hidden="true" className="size-3.5" /> {s.duracion_min} min · {D.fmtPrecio(s.precio)}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* 2. profesional, fecha y horario */}
        <Card>
          <Titulo icon={LuCalendarDays} aside={<RuleTag id="INV-04" />}>2 · Profesional, día y horario</Titulo>
          <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Profesional">
            {profs.map((p) => {
              const sel = profSel && p.id === profSel.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => elegirProf(p.id)}
                  className={`rounded-lg border px-3 py-1.5 text-left transition ${sel ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2'}`}
                >
                  <span className="block font-semibold">{D.nombreProf(state, p.id)}</span>
                  <span className="block text-xs text-muted">{p.especialidad}</span>
                </button>
              );
            })}
          </div>

          <div className="mb-3 flex items-center gap-1.5">
            <Btn variant="ghost" size="sm" aria-label="Días anteriores" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)} icon={LuChevronLeft} />
            <div className="grid min-w-0 flex-1 grid-cols-7 gap-1">
              {dias.map((d) => {
                const r = libresDe(d);
                const n = r && r.ok ? r.slots.length : 0;
                const sel = d === fechaSel;
                const p = d.split('-');
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={sel}
                    aria-label={`${D.fmtFechaYMD(d)}, ${n} horarios libres`}
                    onClick={() => {
                      setFecha(d);
                      limpiarSeleccion();
                    }}
                    className={`min-w-0 rounded-lg border px-1 py-1.5 text-center transition ${
                      sel ? 'border-accent bg-accent text-accent-fg' : n ? 'border-line bg-surface hover:bg-surface-2' : 'border-line bg-surface-2 text-muted'
                    }`}
                  >
                    <span className="block text-[11px] font-medium uppercase">{D.fmtFechaYMD(d).split(' ')[0]}</span>
                    <span className="block font-display text-base font-bold leading-tight tabular">{Number(p[2])}</span>
                    <span className={`block text-[11px] tabular ${sel ? '' : 'text-muted'}`}>{n ? `${n} libres` : 'sin turnos'}</span>
                  </button>
                );
              })}
            </div>
            <Btn variant="ghost" size="sm" aria-label="Días siguientes" disabled={pagina >= 9} onClick={() => setPagina(pagina + 1)} icon={LuChevronRight} />
          </div>

          <p className="mb-2 font-semibold">
            Horarios del {D.fmtFechaYMD(fechaSel)} <span className="font-normal text-muted">· hora de Buenos Aires</span>
          </p>
          {rSlots && !rSlots.ok ? (
            <p className="rounded-lg bg-bad-soft p-3 text-bad">{rSlots.message}</p>
          ) : rSlots && rSlots.slots.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
              {rSlots.slots.map((s) => {
                const sel = slot === s.inicio;
                return (
                  <button
                    key={s.inicio}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => elegirSlot(s.inicio)}
                    className={`rounded-lg border px-2 py-2 text-center font-semibold tabular transition ${
                      sel ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface hover:border-accent hover:bg-accent-soft'
                    }`}
                  >
                    {D.fmtHora(s.inicio)}
                  </button>
                );
              })}
            </div>
          ) : (
            <Vacio icon={LuCalendarDays} titulo="Sin horarios libres ese día">
              {rSlots && rSlots.fueraDeHorizonte
                ? `Solo se puede reservar hasta ${horizonteDias} días adelante.`
                : 'El profesional no atiende ese día o ya no quedan horarios. Probá con otro día.'}
            </Vacio>
          )}
          <p className="mt-2 text-xs text-muted">
            La disponibilidad es informativa: la validación definitiva ocurre al confirmar <RuleTag id="INV-02" />
          </p>
        </Card>
      </div>

      {/* 3. confirmación */}
      <div className="min-w-0">
        <Card className="xl:sticky xl:top-[5.5rem]">
          {confirmado ? (
            <Confirmado turno={confirmado} irAMisTurnos={irAMisTurnos} reintentar={confirmar} otro={limpiarSeleccion} />
          ) : (
            <>
              <Titulo icon={LuCheck} aside={<RuleTag id="INV-03" />}>3 · Confirmá tu turno</Titulo>
              {slot == null ? (
                <p className="rounded-lg border border-dashed border-line p-4 text-center text-muted">Elegí un horario para ver el resumen.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  <Resumen servicio={servSel} prof={profSel} inicio={slot} />
                  <Contacto />
                  {error ? <ErrorReserva error={error} elegirSlot={(ms) => { setFecha(D.ymd(ms)); elegirSlot(ms); }} /> : null}
                  <Btn variant="primary" icon={LuCheck} onClick={confirmar} className="w-full">
                    Confirmar turno
                  </Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    icon={LuZap}
                    onClick={() => simularCompetidor({ profesional_id: profSel.id, servicio_id: servSel.id, inicio: slot })}
                    title="Otro cliente toma este horario justo antes de que confirmes (EB-02.1)"
                  >
                    Simular que otro cliente reserva este horario ahora
                  </Btn>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

function Resumen({ servicio, prof, inicio }) {
  const { state } = useApp();
  const fin = inicio + servicio.duracion_min * D.MIN;
  const limite = inicio - D.ventanaMs(state);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-lg bg-surface-2 p-3">
      <dt className="text-muted">Servicio</dt>
      <dd className="font-semibold">{servicio.nombre}</dd>
      <dt className="text-muted">Con</dt>
      <dd className="font-semibold">{D.nombreProf(state, prof.id)}</dd>
      <dt className="text-muted">Día</dt>
      <dd className="font-semibold tabular">{D.fmtFechaHoraLarga(inicio).split(',')[0]}</dd>
      <dt className="text-muted">Hora</dt>
      <dd className="font-semibold tabular">
        {D.fmtHora(inicio)} a {D.fmtHora(fin)} <span className="font-normal text-muted">({servicio.duracion_min} min)</span>
      </dd>
      <dt className="text-muted">Precio</dt>
      <dd className="font-semibold tabular">{D.fmtPrecio(servicio.precio)} <span className="font-normal text-muted">informativo</span></dd>
      <dt className="text-muted">Cancelación</dt>
      <dd className="tabular">hasta {D.fmtFechaHoraLarga(limite)}</dd>
    </dl>
  );
}

function ErrorReserva({ error, elegirSlot }) {
  return (
    <div className="rounded-lg border border-line bg-bad-soft p-3 text-bad" role="alert">
      <p className="flex flex-wrap items-center gap-1.5 font-semibold">
        <LuBan aria-hidden="true" className="size-4" /> No se pudo reservar
        <span className="font-mono text-[11px] font-medium">{error.http} {error.error}</span>
        <RuleTag id={error.regla} />
      </p>
      <p className="mt-1">{error.message}</p>
      {error.sugerencias && error.sugerencias.length ? (
        <div className="mt-2">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide">Horarios libres más cercanos</p>
          <div className="flex flex-wrap gap-1.5">
            {error.sugerencias.map((s) => (
              <button key={s.inicio} type="button" onClick={() => elegirSlot(s.inicio)} className="rounded-md border border-line bg-surface px-2 py-1 text-xs font-semibold text-fg tabular hover:bg-accent-soft">
                {D.fmtFecha(s.inicio)} {D.fmtHora(s.inicio)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Contacto() {
  const { usuarioSesion: u, run } = useApp();
  const [f, setF] = useState({ nombre: u.nombre, apellido: u.apellido, email: u.email, telefono: u.telefono });
  const [campos, setCampos] = useState({});
  const sucio = f.nombre !== u.nombre || f.apellido !== u.apellido || f.email !== u.email || f.telefono !== u.telefono;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const guardar = () => {
    const r = run('actualizarContacto', f, { ok: (res) => (res.cambioEmail ? 'Datos guardados. Verificá el nuevo email para poder reservar.' : 'Datos de contacto guardados.') });
    if (r.ok) {
      const nu = D.getUser(r.state, u.id);
      setF({ nombre: nu.nombre, apellido: nu.apellido, email: nu.email, telefono: nu.telefono });
      setCampos({});
    } else setCampos(r.campos || {});
  };
  return (
    <details className="rounded-lg border border-line" open={!u.email_verificado || undefined}>
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3 font-semibold">
        <span>Tus datos de contacto</span>
        {u.email_verificado ? <Pill tono="ok"><LuBadgeCheck aria-hidden="true" className="size-3.5" />Email verificado</Pill> : <Pill tono="warn">Email sin verificar</Pill>}
      </summary>
      <div className="grid gap-2.5 border-t border-line p-3 sm:grid-cols-2 xl:grid-cols-1">
        <Campo id="c-nombre" label="Nombre" error={campos.nombre}>
          <input id="c-nombre" className="field" aria-invalid={!!campos.nombre} value={f.nombre} onChange={set('nombre')} autoComplete="given-name" />
        </Campo>
        <Campo id="c-apellido" label="Apellido" error={campos.apellido}>
          <input id="c-apellido" className="field" aria-invalid={!!campos.apellido} value={f.apellido} onChange={set('apellido')} autoComplete="family-name" />
        </Campo>
        <Campo id="c-email" label="Email" error={campos.email}>
          <input id="c-email" type="email" className="field" aria-invalid={!!campos.email} value={f.email} onChange={set('email')} autoComplete="email" />
        </Campo>
        <Campo id="c-tel" label="Celular" error={campos.telefono} hint="Se guarda en formato E.164, ej. +5491123456789">
          <input id="c-tel" inputMode="tel" className="field" aria-invalid={!!campos.telefono} value={f.telefono} onChange={set('telefono')} autoComplete="tel" />
        </Campo>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1">
          <Btn variant="secondary" size="sm" onClick={guardar} disabled={!sucio}>Guardar datos</Btn>
          {!u.email_verificado ? (
            <Btn variant="secondary" size="sm" icon={LuBadgeCheck} onClick={() => run('verificarEmail', {}, { ok: 'Email verificado (simulado).' })}>
              Verificar email (simulado)
            </Btn>
          ) : null}
          {sucio ? <span className="text-xs text-warn">Cambios sin guardar</span> : null}
        </div>
      </div>
    </details>
  );
}

function Confirmado({ turno, irAMisTurnos, reintentar, otro }) {
  const { state } = useApp();
  const serv = D.getServ(state, turno.servicio_id);
  const limite = turno.inicio - D.ventanaMs(state);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"><LuCheck aria-hidden="true" className="size-5" /></span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold leading-tight">¡Turno confirmado!</h2>
          <p className="text-muted">Turno {turno.id}. Te enviamos la confirmación por email.</p>
        </div>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-lg bg-surface-2 p-3">
        <dt className="text-muted">Servicio</dt><dd className="font-semibold">{serv.nombre}</dd>
        <dt className="text-muted">Con</dt><dd className="font-semibold">{D.nombreProf(state, turno.profesional_id)}</dd>
        <dt className="text-muted">Cuándo</dt><dd className="font-semibold tabular">{D.fmtFechaHoraLarga(turno.inicio)} a {D.fmtHora(turno.fin)}</dd>
        <dt className="text-muted">Duración</dt><dd className="tabular">{turno.duracion_min_snapshot} min</dd>
        <dt className="text-muted">Precio</dt><dd className="tabular">{D.fmtPrecio(turno.precio_snapshot)} informativo</dd>
      </dl>
      <p className="flex items-start gap-2 rounded-lg bg-info-soft p-3 text-info">
        <LuClock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>Podés cancelarlo sin penalidad hasta el <strong className="tabular">{D.fmtFechaHoraLarga(limite)}</strong>. <RuleTag id="INV-01" /></span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Btn variant="primary" icon={LuCalendarCheck} onClick={irAMisTurnos}>Ver mis turnos</Btn>
        <Btn variant="secondary" onClick={otro}>Reservar otro</Btn>
      </div>
      <Btn variant="ghost" size="sm" icon={LuRotateCcw} onClick={reintentar} title="Reenvía la misma solicitud con la misma Idempotency-Key: no debe crear otro turno">
        Reenviar la solicitud (prueba de idempotencia)
      </Btn>
    </div>
  );
}

// =============================================================================
// MIS TURNOS (HU-04, HU-05)
// =============================================================================
function MisTurnos() {
  const { state, actor, now } = useApp();
  const [sub, setSub] = useState('prox');
  const mios = D.turnosPara(state, actor);
  const prox = mios.filter((t) => t.estado === 'CONFIRMADO' && t.fin > now);
  const hist = mios.filter((t) => !(t.estado === 'CONFIRMADO' && t.fin > now)).sort((a, b) => b.inicio - a.inicio);
  const lista = sub === 'prox' ? prox : hist;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Segmentado
        etiqueta="Próximos o historial"
        valor={sub}
        onChange={setSub}
        opciones={[
          { valor: 'prox', label: 'Próximos', badge: prox.length },
          { valor: 'hist', label: 'Historial', badge: hist.length },
        ]}
      />
      {lista.length === 0 ? (
        <Vacio icon={LuCalendarDays} titulo={sub === 'prox' ? 'No tenés turnos próximos' : 'Todavía no hay historial'}>
          {sub === 'prox' ? 'Reservá un horario desde la pestaña Reservar.' : 'Acá vas a ver tus turnos pasados y cancelados.'}
        </Vacio>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {lista.map((t) => <TarjetaTurno key={t.id} turno={t} proximo={sub === 'prox'} />)}
        </div>
      )}
    </div>
  );
}

function TarjetaTurno({ turno: t, proximo }) {
  const { state, now, run } = useApp();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const serv = D.getServ(state, t.servicio_id);
  const limite = t.inicio - D.ventanaMs(state);
  const dentro = now <= limite && now < t.inicio;

  const cancelar = () => {
    const r = run('cancelar', { turno_id: t.id, motivo }, { ok: 'Turno cancelado. Avisamos por email al profesional.' });
    if (r.ok) setAbierto(false);
  };
  return (
    <Card as="article" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold leading-tight">{serv.nombre}</h3>
          <p className="text-muted">con {D.nombreProf(state, t.profesional_id)}</p>
        </div>
        <EstadoBadge estado={t.estado} />
      </div>
      <p className="flex items-center gap-1.5 font-semibold tabular">
        <LuCalendarDays aria-hidden="true" className="size-4 text-accent" />
        {D.fmtFechaHoraLarga(t.inicio)} a {D.fmtHora(t.fin)}
      </p>
      <p className="text-xs text-muted tabular">{t.duracion_min_snapshot} min · {D.fmtPrecio(t.precio_snapshot)} informativo · {t.id}</p>
      {t.motivo_cancelacion ? <p className="rounded-lg bg-surface-2 p-2 text-muted">Motivo: {t.motivo_cancelacion}</p> : null}

      {proximo ? (
        <>
          <p className={`flex items-start gap-1.5 rounded-lg p-2 text-xs ${dentro ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}>
            <LuClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {dentro ? (
              <span className="tabular">Cancelación sin penalidad hasta {D.fmtFechaHoraLarga(limite)} (faltan {fmtRestante(limite - now)}).</span>
            ) : (
              <span className="tabular">La ventana de cancelación venció el {D.fmtFechaHoraLarga(limite)}. El servidor rechazará la cancelación.</span>
            )}
          </p>
          {abierto ? (
            <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
              <Campo id={`m-${t.id}`} label="Motivo (opcional)">
                <input id={`m-${t.id}`} className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. No puedo asistir" />
              </Campo>
              <div className="flex flex-wrap gap-2">
                <Btn variant="danger" size="sm" icon={LuBan} onClick={cancelar}>Sí, cancelar turno</Btn>
                <Btn variant="ghost" size="sm" icon={LuX} onClick={() => setAbierto(false)}>Volver</Btn>
              </div>
              <p className="text-xs text-muted">El servidor vuelve a evaluar la regla al confirmar. <RuleTag id="INV-01" /></p>
            </div>
          ) : (
            <Btn variant={dentro ? 'danger' : 'secondary'} size="sm" icon={LuBan} onClick={() => setAbierto(true)} className="self-start">
              Cancelar turno
            </Btn>
          )}
        </>
      ) : null}
    </Card>
  );
}
