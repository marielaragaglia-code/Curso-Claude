import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import * as D from './domain.mjs';
import { crearEstadoInicial } from './seed.mjs';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

let toastSeq = 0;

export function Provider({ children }) {
  // ---- estado de dominio (el ref se actualiza de forma síncrona: protege del doble clic)
  const [state, setStateRaw] = useState(() => crearEstadoInicial(Date.now()));
  const stateRef = useRef(state);
  const setState = (s) => {
    stateRef.current = s;
    setStateRaw(s);
  };

  // ---- reloj simulado (Fase 3): tiempo real o congelado en un instante exacto
  const [clock, setClockRaw] = useState({ frozen: false, at: Date.now() });
  const clockRef = useRef(clock);
  const setClock = (c) => {
    clockRef.current = c;
    setClockRaw(c);
  };
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);
  const nowAccion = () => (clockRef.current.frozen ? clockRef.current.at : Date.now());
  const now = clock.frozen ? clock.at : Math.floor(Date.now() / D.MIN) * D.MIN;
  const clockApi = {
    irA: (ms) => setClock({ frozen: true, at: ms }),
    mover: (delta) => setClock({ frozen: true, at: now + delta }),
    tiempoReal: () => setClock({ frozen: false, at: Date.now() }),
  };

  // ---- sesión simulada (la identidad y el rol salen de acá, nunca de un parámetro)
  const [vista, setVista] = useState('CLIENTE');
  const [clienteId, setClienteId] = useState('U-lucia');
  const [staffId, setStaffId] = useState('U-ana');
  const idSesion = vista === 'CLIENTE' ? clienteId : staffId;
  const usuarioSesion = D.getUser(state, idSesion);
  const actor = { id: idSesion, rol: usuarioSesion ? usuarioSesion.rol : 'CLIENTE' };

  // ---- avisos
  const [toasts, setToasts] = useState([]);
  const dismissToast = (id) => setToasts((ts) => ts.filter((t) => t.id !== id));
  const toast = (t) => {
    const id = ++toastSeq;
    setToasts((ts) => [...ts.slice(-3), { id, ...t }]);
    setTimeout(() => dismissToast(id), t.tipo === 'error' ? 10000 : 6000);
  };

  // ---- simulaciones
  const [emailDown, setEmailDownState] = useState(false);
  const emailDownRef = useRef(false);
  const setEmailDown = (v) => {
    emailDownRef.current = v;
    setEmailDownState(v);
  };

  // Punto único de entrada: toda acción pasa por el dominio. Si una regla la bloquea,
  // el estado no cambia (la UI nunca es la autoridad).
  const run = (nombre, payload = {}, opts = {}) => {
    const ctx = { now: nowAccion(), actor: opts.actor || actor, emailDown: emailDownRef.current };
    const antes = stateRef.current;
    const r = D[nombre](antes, ctx, payload);
    if (r.ok) {
      if (r.state && r.state !== antes) setState(r.state);
      if (!opts.silent) {
        const msg = typeof opts.ok === 'function' ? opts.ok(r) : opts.ok;
        if (msg) toast({ tipo: r.idempotente ? 'info' : 'ok', titulo: r.idempotente ? 'Reintento detectado: no se duplicó el turno' : msg, regla: r.idempotente ? 'INV-11' : opts.regla });
      }
    } else if (!opts.silent) {
      toast({ tipo: 'error', titulo: 'No se pudo completar', codigo: r.error, http: r.http, regla: r.regla, mensaje: r.message });
    }
    return r;
  };

  // Concurrencia simulada (EB-02.1): otro cliente gana el slot antes de que confirmes.
  const simularCompetidor = ({ profesional_id, servicio_id, inicio }) => {
    const s = stateRef.current;
    const candidatos = s.users.filter((u) => u.rol === 'CLIENTE' && u.id !== actor.id && u.email_verificado && u.activo);
    for (const c of candidatos) {
      const r = D.reservar(s, { now: nowAccion(), actor: { id: c.id, rol: 'CLIENTE' }, emailDown: emailDownRef.current }, { profesional_id, servicio_id, inicio, origen: 'simulado' });
      if (r.ok) {
        setState(r.state);
        toast({ tipo: 'info', titulo: `${D.nombreDe(c)} acaba de reservar ese horario (simulado)`, mensaje: 'Ahora confirmá tu reserva: el servidor debe responder 409.', regla: 'INV-02' });
        return r;
      }
    }
    toast({ tipo: 'error', titulo: 'No se pudo simular la reserva concurrente', mensaje: 'Ningún otro cliente puede tomar ese horario.' });
    return null;
  };

  const reiniciar = () => {
    setState(crearEstadoInicial(Date.now()));
    setClock({ frozen: false, at: Date.now() });
    setEmailDown(false);
    setClienteId('U-lucia');
    setStaffId('U-ana');
    toast({ tipo: 'info', titulo: 'Datos de ejemplo reiniciados' });
  };

  const value = {
    state, now, clock, clockApi, vista, setVista, clienteId, setClienteId, staffId, setStaffId,
    actor, usuarioSesion, run, toast, toasts, dismissToast, emailDown, setEmailDown, simularCompetidor, reiniciar,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
