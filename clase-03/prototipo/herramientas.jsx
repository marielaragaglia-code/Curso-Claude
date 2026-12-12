import React, { useState } from 'react';
import {
  LuTimer, LuHistory, LuInbox, LuFlaskConical, LuRotateCcw, LuRewind, LuFastForward, LuPlay, LuMail, LuMailWarning, LuRefreshCw, LuShieldCheck, LuArrowRight,
} from 'react-icons/lu';
import * as D from './domain.mjs';
import { useApp } from './store.jsx';
import { Btn, Card, Segmentado, Pill, RuleTag, EstadoBadge, Vacio } from './ui.jsx';

export default function Herramientas() {
  const [tab, setTab] = useState('reloj');
  const { state } = useApp();
  const enCola = state.emails.filter((e) => e.estado === 'EN_COLA').length;
  return (
    <Card as="aside" id="herramientas" aria-label="Herramientas del prototipo" className="flex flex-col gap-3 !bg-surface-2">
      <div>
        <h2 className="font-display text-base font-bold">Herramientas de auditoría</h2>
        <p className="text-xs text-muted">Solo existen en el prototipo, no forman parte de la matriz RBAC.</p>
      </div>
      <div>
        <Segmentado
          etiqueta="Herramientas"
          valor={tab}
          onChange={setTab}
          opciones={[
            { valor: 'reloj', label: 'Reloj', icon: LuTimer },
            { valor: 'auditoria', label: 'Auditoría', icon: LuHistory },
            { valor: 'emails', label: 'Emails', icon: LuInbox, badge: enCola || null },
            { valor: 'pruebas', label: 'Pruebas', icon: LuFlaskConical },
          ]}
        />
      </div>
      {tab === 'reloj' ? <Reloj /> : null}
      {tab === 'auditoria' ? <Auditoria /> : null}
      {tab === 'emails' ? <Emails /> : null}
      {tab === 'pruebas' ? <Pruebas /> : null}
    </Card>
  );
}

// ----------------------------------------------------------------------------
function Reloj() {
  const { state, now, clock, clockApi } = useApp();
  const confirmados = state.turnos.filter((t) => t.estado === 'CONFIRMADO').sort((a, b) => a.inicio - b.inicio);
  const futuros = confirmados.filter((t) => t.fin > now);
  const lista = futuros.length ? futuros : confirmados;
  const [ref, setRef] = useState(null);
  const t = lista.find((x) => x.id === ref) || lista.find((x) => x.cliente_id === 'U-lucia') || lista[0];
  const v = D.ventanaMs(state);
  const paso = (label, delta, icon) => (
    <Btn variant="secondary" size="sm" icon={icon} onClick={() => clockApi.mover(delta)}>{label}</Btn>
  );
  const salto = (label, ms, nota) => (
    <button
      type="button"
      onClick={() => clockApi.irA(ms)}
      className="flex w-full flex-col rounded-lg border border-line bg-surface px-3 py-2 text-left transition hover:border-accent hover:bg-accent-soft"
    >
      <span className="flex items-center justify-between gap-2 font-semibold">{label} <LuArrowRight aria-hidden="true" className="size-3.5 text-muted" /></span>
      <span className="text-xs text-muted tabular">{D.fmtFechaHora(ms)} · {nota}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-2xl font-bold tabular">{D.fmtHora(now)}</p>
          <Pill tono={clock.frozen ? 'warn' : 'ok'}>{clock.frozen ? 'Reloj congelado' : 'Tiempo real'}</Pill>
        </div>
        <p className="text-muted tabular">{D.fmtFechaHoraLarga(now).split(',')[0]} · hora de Buenos Aires (UTC-3)</p>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {paso('−1 d', -D.DAY, LuRewind)}
        {paso('−1 h', -D.HOUR, LuRewind)}
        {paso('−15 min', -15 * D.MIN, LuRewind)}
        {paso('+15 min', 15 * D.MIN, LuFastForward)}
        {paso('+1 h', D.HOUR, LuFastForward)}
        {paso('+1 d', D.DAY, LuFastForward)}
      </div>
      <Btn variant="ghost" size="sm" icon={LuPlay} onClick={clockApi.tiempoReal} disabled={!clock.frozen}>Volver al tiempo real</Btn>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Saltar respecto de un turno <RuleTag id="INV-01" /></p>
        {t ? (
          <>
            <label htmlFor="ref-turno" className="sr-only">Turno de referencia</label>
            <select id="ref-turno" className="field" value={t.id} onChange={(e) => setRef(e.target.value)}>
              {lista.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.id} · {D.nombreDe(D.getUser(state, x.cliente_id))} · {D.fmtFecha(x.inicio)} {D.fmtHora(x.inicio)}
                </option>
              ))}
            </select>
            {salto(`Límite exacto (−${state.params.min_cancelacion_horas} h)`, t.inicio - v, 'el cliente todavía puede cancelar')}
            {salto('1 minuto después del límite', t.inicio - v + D.MIN, 'el cliente ya no puede cancelar')}
            {salto('Inicio del turno', t.inicio, 'ya se puede marcar Completado o Ausente')}
            {salto('10 min después del fin', t.fin + 10 * D.MIN, 'el turno queda "pendiente de resultado"')}
          </>
        ) : (
          <p className="text-muted">No hay turnos confirmados.</p>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
function Auditoria() {
  const { state } = useApp();
  const lista = state.auditoria.slice().sort((a, b) => b.ocurrido_en - a.ocurrido_en).slice(0, 80);
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <LuShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Cada cambio de estado queda registrado, sin borrados. En el sistema real solo lo ve un ADMIN. <RuleTag id="INV-09" />
      </p>
      {lista.length === 0 ? (
        <Vacio titulo="Sin eventos">Reservá o cancelá un turno para ver el registro.</Vacio>
      ) : (
        <ol className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto pr-1">
          {lista.map((a) => (
            <li key={a.id} className="rounded-lg border border-line bg-surface p-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {a.estado_anterior ? <EstadoBadge estado={a.estado_anterior} /> : <Pill>nuevo</Pill>}
                <LuArrowRight aria-hidden="true" className="size-3 text-muted" />
                <EstadoBadge estado={a.estado_nuevo} />
                <span className="font-mono text-muted">{a.turno_id}</span>
              </div>
              <p className="mt-1 tabular"><strong>{a.actor_nombre}</strong> <span className="text-muted">({a.actor_rol.toLowerCase()})</span> · {D.fmtFechaHora(a.ocurrido_en)}</p>
              {a.motivo ? <p className="text-muted">Motivo: {a.motivo}</p> : null}
              {a.contacto ? <p className="text-muted">Instantánea de contacto: {a.contacto.email} · {a.contacto.telefono}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
function Emails() {
  const { state, run, emailDown } = useApp();
  const lista = state.emails.slice().sort((a, b) => b.creado_en - a.creado_en || (a.id < b.id ? 1 : -1)).slice(0, 80);
  const enCola = state.emails.filter((e) => e.estado === 'EN_COLA').length;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <LuMail aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Bandeja simulada. Los emails salen después de aplicar el cambio y un fallo nunca lo revierte. <RuleTag id="INV-10" />
      </p>
      {enCola ? (
        <Btn variant="secondary" size="sm" icon={LuRefreshCw} disabled={emailDown} onClick={() => run('reintentarEmails', {}, { ok: (r) => `${r.enviados} email(s) reenviados desde la cola.` })}>
          Reintentar cola ({enCola}){emailDown ? ' · servicio caído' : ''}
        </Btn>
      ) : null}
      {lista.length === 0 ? (
        <Vacio icon={LuInbox} titulo="Bandeja vacía">Los emails de confirmación y cancelación aparecen acá.</Vacio>
      ) : (
        <ul className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto pr-1">
          {lista.map((e) => (
            <li key={e.id} className="rounded-lg border border-line bg-surface p-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <Pill tono={e.estado === 'ENVIADO' ? 'ok' : 'warn'}>
                  {e.estado === 'ENVIADO' ? <LuMail aria-hidden="true" className="size-3" /> : <LuMailWarning aria-hidden="true" className="size-3" />}
                  {e.estado === 'ENVIADO' ? 'Enviado' : `En cola · intento ${e.intentos}`}
                </Pill>
                <span className="font-mono text-muted">{e.turno_id}</span>
              </div>
              <p className="mt-1 truncate text-muted">Para: {e.para}</p>
              <p className="font-semibold">{e.asunto}</p>
              <p className="mt-0.5 text-muted">{e.cuerpo}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
function Pruebas() {
  const { state, actor, now, run, toast, emailDown, setEmailDown, reiniciar } = useApp();
  const rol = actor.rol;

  // recursos ajenos para ejercitar AUT-02 / AUT-03
  const futuros = state.turnos.filter((t) => t.estado === 'CONFIRMADO' && t.inicio > now);
  const ajeno = futuros.find((t) => (rol === 'CLIENTE' ? t.cliente_id !== actor.id : t.profesional_id !== (D.profDeUsuario(state, actor.id) || {}).id));
  const propioProf = D.profDeUsuario(state, actor.id);
  const otroProf = state.profesionales.find((p) => p.activo && (!propioProf || p.id !== propioProf.id));
  const primerFuturo = futuros[0];
  const manana = D.localToUtc(D.addDays(D.ymd(now), 3), '10:00');

  const prueba = (titulo, esperado, fn) => ({ titulo, esperado, fn });
  const pruebasCliente = [
    prueba('Cancelar el turno de otro cliente', '404 · AUT-03', () => ajeno && run('cancelar', { turno_id: ajeno.id }, { silent: false })),
    prueba('Crear un bloqueo de agenda', '403 · AUT-01', () => otroProf && run('crearBloqueo', { profesional_id: otroProf.id, inicio: manana, fin: manana + D.HOUR, motivo: 'Prueba' })),
    prueba('Marcar un turno como completado', '403 · AUT-01', () => primerFuturo && run('marcarResultado', { turno_id: primerFuturo.id, resultado: 'COMPLETADO' })),
    prueba('Cambiar la ventana de cancelación', '403 · AUT-01', () => run('cambiarParametro', { clave: 'min_cancelacion_horas', valor: 0 })),
  ];
  const pruebasProf = [
    prueba('Cancelar el turno de otro profesional', '404 · AUT-03', () => ajeno && run('cancelar', { turno_id: ajeno.id, motivo: 'Prueba' })),
    prueba('Bloquear la agenda de otro profesional', '403 · AUT-02', () => otroProf && run('crearBloqueo', { profesional_id: otroProf.id, inicio: manana, fin: manana + D.HOUR, motivo: 'Prueba' })),
    prueba('Desactivar a un profesional', '403 · AUT-01', () => otroProf && run('desactivarProfesional', { profesional_id: otroProf.id })),
    prueba('Reservar un turno', '403 · AUT-01', () => run('reservar', { profesional_id: 'P-paula', servicio_id: 'S-general', inicio: manana })),
    prueba('Cambiar la ventana de cancelación', '403 · AUT-01', () => run('cambiarParametro', { clave: 'min_cancelacion_horas', valor: 0 })),
  ];
  const pruebasAdmin = [
    prueba('Reservar un turno como administrador', '403 · AUT-01', () => run('reservar', { profesional_id: 'P-paula', servicio_id: 'S-general', inicio: manana })),
    prueba('Cancelar un turno sin indicar motivo', '422 · INV-01', () => primerFuturo && run('cancelar', { turno_id: primerFuturo.id, motivo: '' })),
    prueba('Marcar completado un turno que no empezó', '409 · INV-07', () => primerFuturo && run('marcarResultado', { turno_id: primerFuturo.id, resultado: 'COMPLETADO' })),
  ];
  const lista = rol === 'CLIENTE' ? pruebasCliente : rol === 'PROFESIONAL' ? pruebasProf : pruebasAdmin;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-line bg-surface p-3">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={emailDown} onChange={(e) => setEmailDown(e.target.checked)} />
          <span>
            <span className="block font-semibold">Servicio de email caído</span>
            <span className="block text-xs text-muted">Reservá o cancelá con esto activado: el cambio se aplica igual y los emails quedan en cola. <RuleTag id="INV-10" /></span>
          </span>
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Intentos no permitidos como {rol === 'CLIENTE' ? 'cliente' : rol === 'PROFESIONAL' ? 'profesional' : 'administrador'}
        </p>
        <p className="text-xs text-muted">El control de acceso se aplica en el dominio, no solo en la interfaz. Cada botón dispara una acción que debe ser rechazada.</p>
        {lista.map((p) => (
          <button
            key={p.titulo}
            type="button"
            onClick={() => {
              const r = p.fn();
              if (!r) toast({ tipo: 'info', titulo: 'No hay un recurso adecuado para esta prueba', mensaje: 'Probá con otros datos o reiniciá el ejemplo.' });
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left transition hover:border-accent hover:bg-accent-soft"
          >
            <span className="font-semibold">{p.titulo}</span>
            <span className="shrink-0 font-mono text-[11px] text-muted">{p.esperado}</span>
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-line bg-surface p-3 text-xs text-muted">
        <p className="mb-1 font-semibold text-fg">Concurrencia (EB-02.1)</p>
        Como cliente, elegí un horario y usá “Simular que otro cliente reserva este horario ahora”; después confirmá. Debe responder 409 y sugerir horarios cercanos.
      </div>

      <Btn variant="secondary" size="sm" icon={LuRotateCcw} onClick={reiniciar}>Reiniciar datos de ejemplo</Btn>
    </div>
  );
}
