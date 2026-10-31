import React from 'react';
import { LuX, LuInfo, LuCircleCheck, LuCircleAlert } from 'react-icons/lu';

export const ESTADO_LABEL = {
  CONFIRMADO: 'Confirmado',
  COMPLETADO: 'Completado',
  AUSENTE: 'Ausente',
  CANCELADO_CLIENTE: 'Cancelado por el cliente',
  CANCELADO_PROFESIONAL: 'Cancelado por el profesional',
};
const ESTADO_CLS = {
  CONFIRMADO: 'bg-info-soft text-info',
  COMPLETADO: 'bg-ok-soft text-ok',
  AUSENTE: 'bg-warn-soft text-warn',
  CANCELADO_CLIENTE: 'bg-bad-soft text-bad',
  CANCELADO_PROFESIONAL: 'bg-bad-soft text-bad',
};

export function EstadoBadge({ estado }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${ESTADO_CLS[estado]}`}>
      {ESTADO_LABEL[estado]}
    </span>
  );
}

const TONOS = {
  neutral: 'bg-surface-2 text-muted',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-info-soft text-info',
  accent: 'bg-accent-soft text-accent',
};
export function Pill({ tono = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${TONOS[tono]} ${className}`}>
      {children}
    </span>
  );
}

// Etiqueta con el ID de la regla de spec.md (trazabilidad inmediata)
export function RuleTag({ id }) {
  if (!id || id === '—') return null;
  return (
    <span className="rounded border border-line bg-surface-2 px-1.5 py-px font-mono text-[11px] font-medium text-muted" title="Regla de spec.md">
      {id}
    </span>
  );
}

const BTN = {
  primary: 'bg-accent text-accent-fg hover:brightness-110',
  secondary: 'border border-line bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-fg hover:bg-surface-2',
  danger: 'border border-line bg-bad-soft text-bad hover:brightness-95',
  ok: 'border border-line bg-ok-soft text-ok hover:brightness-95',
  warn: 'border border-line bg-warn-soft text-warn hover:brightness-95',
};
const BTN_SIZE = { sm: 'px-2.5 py-1 text-xs gap-1', md: 'px-3.5 py-2 text-sm gap-1.5' };
export function Btn({ variant = 'secondary', size = 'md', icon: Icon, children, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition ${BTN[variant]} ${BTN_SIZE[size]} ${className}`}
      {...rest}
    >
      {Icon ? <Icon aria-hidden="true" className={size === 'sm' ? 'size-3.5 shrink-0' : 'size-4 shrink-0'} /> : null}
      {children}
    </button>
  );
}

export function Card({ children, className = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`min-w-0 rounded-xl border border-line bg-surface p-4 shadow-card ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function Titulo({ icon: Icon, children, aside, nivel = 2 }) {
  const H = nivel === 2 ? 'h2' : 'h3';
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <H className="flex items-center gap-2 font-display text-base font-bold tracking-tight">
        {Icon ? <Icon aria-hidden="true" className="size-4 text-accent" /> : null}
        {children}
      </H>
      {aside}
    </div>
  );
}

export function Vacio({ icon: Icon, titulo, children }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-line px-4 py-8 text-center">
      {Icon ? <Icon aria-hidden="true" className="size-6 text-muted" /> : null}
      <p className="font-semibold">{titulo}</p>
      {children ? <p className="max-w-sm text-muted">{children}</p> : null}
    </div>
  );
}

export function Campo({ id, label, error, children, hint }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-bad">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Segmentado({ opciones, valor, onChange, etiqueta, className = '' }) {
  return (
    <div role="tablist" aria-label={etiqueta} className={`inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-line bg-surface-2 p-0.5 ${className}`}>
      {opciones.map((o) => {
        const sel = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="tab"
            aria-selected={sel}
            onClick={() => onChange(o.valor)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              sel ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg'
            }`}
          >
            {o.icon ? <o.icon aria-hidden="true" className="size-4" /> : null}
            {o.label}
            {o.badge != null ? (
              <span className={`rounded-full px-1.5 text-[11px] ${sel ? 'bg-accent-soft text-accent' : 'bg-line text-muted'}`}>{o.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

const TOAST_CLS = {
  ok: 'border-ok text-fg',
  error: 'border-bad text-fg',
  info: 'border-info text-fg',
};
export function Toasts({ toasts, onDismiss }) {
  return (
    <div
      className="pointer-events-none fixed z-50 flex w-[min(420px,calc(100vw-32px))] flex-col gap-2"
      style={{
        right: 'max(16px, env(safe-area-inset-right, 0px))',
        bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
      }}
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = t.tipo === 'ok' ? LuCircleCheck : t.tipo === 'error' ? LuCircleAlert : LuInfo;
        const color = t.tipo === 'ok' ? 'text-ok' : t.tipo === 'error' ? 'text-bad' : 'text-info';
        return (
          <div
            key={t.id}
            role={t.tipo === 'error' ? 'alert' : 'status'}
            className={`toast-in pointer-events-auto flex gap-2.5 rounded-xl border-l-4 border-y border-r border-y-line border-r-line bg-surface p-3 shadow-card ${TOAST_CLS[t.tipo]}`}
          >
            <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${color}`} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="font-semibold">{t.titulo}</p>
                {t.codigo ? <span className="font-mono text-[11px] font-medium text-muted">{t.http ? `${t.http} ` : ''}{t.codigo}</span> : null}
                <RuleTag id={t.regla} />
              </div>
              {t.mensaje ? <p className="mt-0.5 text-muted">{t.mensaje}</p> : null}
            </div>
            <button type="button" aria-label="Cerrar aviso" onClick={() => onDismiss(t.id)} className="h-fit rounded p-1 text-muted hover:bg-surface-2">
              <LuX aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
