import React from 'react';
import { createRoot } from 'react-dom/client';
import { LuCalendarCheck, LuUser, LuShieldCheck, LuClock, LuFlaskConical } from 'react-icons/lu';
import * as D from './domain.mjs';
import { Provider, useApp } from './store.jsx';
import { Segmentado, Toasts, Pill } from './ui.jsx';
import VistaCliente from './vista-cliente.jsx';
import VistaAdmin from './vista-admin.jsx';
import Herramientas from './herramientas.jsx';

function Cabecera() {
  const { vista, setVista, now, clock } = useApp();
  return (
    <header
      className="sticky z-50 border-b border-line bg-surface"
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="gutter mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-fg">
            <LuCalendarCheck aria-hidden="true" className="size-4.5" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="font-display text-base font-bold tracking-tight">Turnero</p>
            <p className="truncate text-[11px] text-muted">Prototipo · datos en memoria</p>
          </div>
        </div>
        <Segmentado
          className="mx-auto"
          etiqueta="Rol activo"
          valor={vista}
          onChange={setVista}
          opciones={[
            { valor: 'CLIENTE', label: 'Vista Cliente', icon: LuUser },
            { valor: 'ADMIN', label: 'Vista Administrador', icon: LuShieldCheck },
          ]}
        />
        <a
          href="#herramientas"
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold tabular hover:bg-surface-2"
          title="Reloj simulado: abrir herramientas"
        >
          <LuClock aria-hidden="true" className="size-3.5 text-accent" />
          {D.fmtFecha(now)} {D.fmtHora(now)}
          {clock.frozen ? <Pill tono="warn">congelado</Pill> : null}
        </a>
      </div>
    </header>
  );
}

function Sesion() {
  const { state, vista, clienteId, setClienteId, staffId, setStaffId, actor } = useApp();
  const clientes = state.users.filter((u) => u.rol === 'CLIENTE' && u.activo);
  const staff = state.users.filter((u) => (u.rol === 'ADMIN' || u.rol === 'PROFESIONAL') && u.activo);
  const rolTxt = { CLIENTE: 'Cliente', PROFESIONAL: 'Profesional', ADMIN: 'Administrador' }[actor.rol];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2.5">
      <label htmlFor="sesion" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        <LuFlaskConical aria-hidden="true" className="size-3.5" /> Sesión simulada
      </label>
      {vista === 'CLIENTE' ? (
        <select id="sesion" className="field !w-auto" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
          {clientes.map((u) => (
            <option key={u.id} value={u.id}>{D.nombreDe(u)}{u.email_verificado ? '' : ' (email sin verificar)'}</option>
          ))}
        </select>
      ) : (
        <select id="sesion" className="field !w-auto" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
          {staff.map((u) => (
            <option key={u.id} value={u.id}>{u.rol === 'ADMIN' ? 'Administrador' : 'Profesional'} · {D.nombreDe(u)}</option>
          ))}
        </select>
      )}
      <Pill tono={actor.rol === 'ADMIN' ? 'accent' : actor.rol === 'PROFESIONAL' ? 'info' : 'neutral'}>{rolTxt}</Pill>
      <p className="min-w-0 flex-1 text-xs text-muted">
        La identidad sale de la sesión, nunca de un parámetro del pedido (AUT-02). El rol decide qué acciones acepta el dominio.
      </p>
    </div>
  );
}

function Pantalla() {
  const { vista, toasts, dismissToast } = useApp();
  return (
    <>
      <Cabecera />
      <main className="gutter mx-auto w-full max-w-[84rem] py-4">
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="flex min-w-0 flex-col gap-4">
            <Sesion />
            {vista === 'CLIENTE' ? <VistaCliente /> : <VistaAdmin />}
          </div>
          <div className="min-w-0 lg:sticky lg:top-[5rem]">
            <Herramientas />
          </div>
        </div>
      </main>
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <Provider>
    <Pantalla />
  </Provider>,
);
