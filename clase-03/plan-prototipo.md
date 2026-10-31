# PLAN — Prototipo Interactivo del MVP (Gestión de Turnos)

| Campo | Valor |
|---|---|
| Base normativa | `spec.md` v0.1.0 · `historias-de-usuario.md` v0.1.0 |
| Versión | 0.1.0 (borrador para revisión) |
| Fecha | 2026-10-30 |
| Estado | **Pendiente de aprobación. No se escribió código todavía.** |
| Zona horaria | `America/Argentina/Buenos_Aires` (UTC-03:00) |

---

## 1. Objetivo

"Compilar" la especificación en un prototipo interactivo funcional para **auditar en vivo** las reglas invariantes, los roles y los criterios de aceptación definidos en la spec, antes de escribir el sistema real.

El prototipo es una herramienta de validación de la spec, no una base de código de producción.

## 2. Formato de entrega

- Una **única página autocontenida** publicada como artifact, con React, Tailwind CSS y Lucide Icons cargados desde CDN.
- Internamente **modular**: dominio, store, componentes compartidos, vista Cliente y vista Administrador, separados dentro del mismo archivo.
- Todo el estado vive **en memoria**. Sin persistencia ni backend.

## 3. Pasos de implementación

### Paso 1 — Capa de dominio (reglas de la spec como funciones puras)

| Función | Regla de la spec |
|---|---|
| Parámetros: `min_cancelacion_horas = 2`, `anticipacion_minima_min = 60`, `horizonte_reserva_dias = 60` | §4.4 |
| Cálculo de slots libres: disponibilidad semanal − bloqueos − turnos `CONFIRMADO` − anticipación mínima, filtrando los slots donde no entra la duración del servicio | §4.3, INV-04 |
| Solapamiento con intervalos semiabiertos `[inicio, fin)` para profesional, cliente y bloqueos | INV-02, INV-02b, INV-02c |
| Ventana de cancelación inclusiva, evaluada con el reloj del sistema y no con el del dispositivo | INV-01 |
| Máquina de estados con las únicas transiciones válidas | INV-07 |
| Validación de contacto: email, teléfono normalizado a E.164, email verificado | INV-03 |
| Snapshot de duración y precio al reservar; el cliente no elige la duración | INV-05 |
| Habilitación servicio–profesional, con ambos activos | INV-06 |
| Bloqueo de bajas con turnos futuros `CONFIRMADO` | INV-08 |
| Auditoría de toda transición de estado | INV-09 |

Todas devuelven `{ ok: true, ... }` o `{ ok: false, error: CODIGO }`, usando los códigos de la spec (§3.1): `HORARIO_NO_DISPONIBLE`, `CANCELACION_FUERA_DE_VENTANA`, `CLIENTE_CON_TURNO_SOLAPADO`, `EMAIL_NO_VERIFICADO`, `CONTACTO_INVALIDO`, `TRANSICION_DE_ESTADO_INVALIDA`, `RECURSO_CON_TURNOS_FUTUROS`, `SERVICIO_NO_HABILITADO_PARA_PROFESIONAL`.

### Paso 2 — Store y datos mock

- Estado central con `useReducer` y contexto, **compartido por ambas vistas**, de modo que cada acción impacte de inmediato en la otra.
- Datos iniciales realistas:
  - 3 profesionales con disponibilidad semanal distinta.
  - 4 servicios con duraciones y precios diferentes.
  - 5 clientes, uno de ellos con email sin verificar.
  - Unos 12 turnos en distintos estados.
  - Bloqueos horarios existentes.
- Algunos turnos sembrados **cerca del límite de la ventana de 2 horas**, para probar los casos borde sin esperar.
- Cada acción pasa por el dominio: si una regla la bloquea, el estado no cambia.

### Paso 3 — Estructura general y control de acceso

- Barra superior con selector **Vista Cliente / Vista Administrador**.
- Las acciones no permitidas para el rol activo se **rechazan con error de autorización**, no solo se ocultan (AUT-01).
- Avisos (toasts) con el código de error de la spec y el ID de la regla (por ejemplo, `INV-01`) junto a cada rechazo.
- Cliente fijo en la vista Cliente ("Lucía Pérez"); el ID del cliente se deriva de la sesión simulada, nunca de un parámetro (AUT-02).

### Paso 4 — Vista Cliente

- Selector de servicio y profesional.
- Grilla de horarios por día con los slots libres.
- Formulario de confirmación con validación de contacto y resumen con duración y precio informativo.
- "Mis turnos" con **Próximos** e **Historial**.
- Botón **Cancelar** que muestra el límite horario. El servidor simulado **re-evalúa la regla al hacer clic**, porque la UI nunca es la autoridad (EB-04.3).

### Paso 5 — Vista Administrador

- Agenda en lista y en vista semanal, con filtro por profesional.
- Acciones sobre turnos:
  - Cancelar con **motivo obligatorio**, sin ventana (HU-08).
  - Marcar `COMPLETADO` o `AUSENTE` solo si el turno ya comenzó (HU-09).
  - Resaltar los turnos pasados sin resultado como "pendientes de resultado" (PEND-03).
- **Bloqueo de rangos horarios** con detección de conflictos: si solapa turnos `CONFIRMADO`, se rechaza y se listan los afectados (HU-07, INV-02c).
- Métricas básicas: turnos por estado, tasa de cancelación y de ausentismo, servicios más reservados y ocupación (§1.3).

### Paso 6 — Herramientas de auditoría del prototipo

| Herramienta | Qué permite verificar |
|---|---|
| **Reloj simulado** (adelantar o retroceder el tiempo) | Ventana de 2 horas, incluido el límite exacto, y anticipación mínima, sin esperar. |
| **Panel de auditoría** | Transiciones de estado con actor, motivo y hora (INV-09). |
| **Bandeja de emails simulados** | Confirmaciones y cancelaciones, y que se disparan después del commit (INV-10). |
| **Botón "Simular otro cliente reservando este slot"** | El caso de concurrencia `409 HORARIO_NO_DISPONIBLE` (EB-02.1). |
| **Etiquetas de regla** junto a cada error | Trazabilidad inmediata a la spec. |

### Paso 7 — Verificación antes de publicar

- Ejecutar la capa de dominio en Node contra los escenarios Gherkin críticos:
  - Cancelación en el límite exacto de las 2 horas (aceptada) y a 1 minuto del límite (rechazada).
  - Turnos contiguos que no se consideran solapados.
  - Solapamiento de cliente con profesionales distintos.
  - Bloqueo con conflicto y bloqueo contiguo.
  - Transiciones de estado inválidas.
- Revisar que ambas vistas comparten estado, que el layout funciona en móvil y que no hay errores de consola.

### Paso 8 — Entrega

- Publicar el artifact y dejar un resumen corto con las simplificaciones asumidas.

## 4. Trazabilidad: qué se ejercita en el prototipo

| Regla / historia | Dónde se puede auditar |
|---|---|
| INV-01 Ventana de cancelación | Vista Cliente (cancelar) + reloj simulado |
| INV-02 No solapamiento | Reserva + botón de concurrencia simulada |
| INV-02b Solapamiento del cliente | Reservar con otro profesional en el mismo horario |
| INV-02c Bloqueos vs. turnos | Vista Administrador (bloquear rangos) |
| INV-03 Contacto validado | Formulario de reserva + cliente con email sin verificar |
| INV-04 Anticipación y disponibilidad | Grilla de horarios + reloj simulado |
| INV-05 Snapshot de duración y precio | Resumen del turno y detalle en la agenda |
| INV-06 Servicio–profesional | Selector de servicio y profesional |
| INV-07 Máquina de estados | Acciones cancelar / completar / ausente del administrador |
| INV-08 Desactivación con turnos futuros | Acción de baja de profesional (si se incluye, ver decisión 3) |
| INV-09 Auditoría | Panel de auditoría |
| INV-10 Email posterior al commit | Bandeja de emails simulados |
| AUT-01 / AUT-02 Control de acceso | Selector de rol y sub-selector Administrador/Profesional |
| HU-01 a HU-05 (Flujo 1) | Vista Cliente |
| HU-07 a HU-09 (Flujo 2) | Vista Administrador |

## 5. Simplificaciones asumidas

| Simplificación | Motivo |
|---|---|
| Sin autenticación real: el selector de rol hace de sesión | El prototipo audita permisos, no login. |
| Verificación de email simulada con un botón | La historia de registro (HU-00) no está especificada. |
| Emails simulados en una bandeja en pantalla | No hay backend ni proveedor de email (PEND-07). |
| Concurrencia simulada con un botón | Un único hilo de JavaScript no reproduce carreras reales; la garantía real va en la base de datos (INV-02). |
| Turnos pasados sin marcar solo se resaltan | PEND-03 sigue abierto. |
| Sin persistencia: recargar la página reinicia los datos | Es un prototipo en memoria. |

## 6. Decisiones a confirmar antes de empezar

| # | Pregunta | Propuesta |
|---|---|---|
| 1 | ¿Agrego un sub-selector **Administrador / Profesional** dentro de la vista de administración para auditar la matriz RBAC (el profesional solo accede a su propia agenda)? | Sí. |
| 2 | ¿El reloj simulado arranca en la hora real actual (vie 2026-10-30, 21:03)? | Sí. |
| 3 | ¿Incluyo la baja de un profesional con turnos futuros (INV-08, HU-10)? | Sí, como acción simple con la lista de turnos afectados. |
| 4 | ¿Calendario semanal o mensual en la agenda del administrador? | Semanal, más una lista por día. |
| 5 | ¿Dejo afuera alguna métrica (por ejemplo, ocupación)? | Incluir todas las de §1.3. |

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| El componente crece demasiado en un solo archivo | Separar por módulos y mantener el dominio libre de UI. |
| El prototipo "se ve bien" pero oculta una regla mal implementada | Probar el dominio en Node con los escenarios Gherkin (Paso 7). |
| Confundir el prototipo con el sistema real | Marcar visiblemente "Prototipo: datos en memoria" y explicitar las simplificaciones. |
