# PLAN — Prototipo Interactivo del MVP (Gestión de Turnos)

| Campo | Valor |
|---|---|
| Base normativa | `spec.md` v0.1.0 · `historias-de-usuario.md` v0.1.0 |
| Versión | 0.2.0 (actualizado a «cómo se construyó») |
| Fecha | 2026-10-30 |
| Estado | **Ejecutado.** Prototipo publicado y probado; ver §8 (registro de construcción). Las secciones 1 a 7 conservan el plan original. |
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

---

## 8. Registro de construcción (cómo se construyó realmente)

### 8.1 Resultado

- Prototipo publicado como artifact **«Turnero MVP»**: una sola página con vista Cliente y vista Administrador/Profesional, estado compartido en memoria y datos mock.
- Código fuente en `prototipo/` (dominio, store, vistas, herramientas de auditoría, build y pruebas).
- Verificación automática: **133 pruebas de dominio** (`node test-domain.mjs`) y **26 pasos de interfaz en Chromium** (`node ui-test.mjs`), todos en verde, sin errores de consola.

### 8.2 Desvíos respecto del plan original

| Plan original | Lo que se hizo | Motivo |
|---|---|---|
| React, Tailwind y Lucide «desde CDN» | React 18.3.1 desde cdnjs; **Tailwind 4 compilado e inlineado** en la página; íconos Lucide vía `react-icons/lu` incluidos en el bundle (solo los usados) | Evitar depender de un CDN de CSS y de íconos; menos puntos de falla al abrir. |
| Estado con `useReducer` | Estado en un `ref` dentro de un Provider, con una función `run(accion, payload)` que siempre pasa por el dominio | Permite ver el resultado síncrono de cada acción (necesario para mostrar el error exacto y para la concurrencia simulada). |
| Datos mock fijos | **Semillas relativas a la hora de apertura** (n-ésimo día laborable atrás/adelante de cada profesional); se descartan las que violarían una invariante | La agenda siempre tiene turnos pasados y futuros alineados con la disponibilidad real. Resultado típico: 18 turnos y 3 bloqueos de ejemplo. |
| Reloj simulado | Reloj real o congelado, con botones de salto respecto de un turno de referencia (límite exacto de 2 h, 1 minuto después, inicio, etc.) | Auditar INV-01 sin esperar. |
| Sub-selector Administrador/Profesional | **Selector de sesión simulada** con todos los usuarios (5 clientes, 3 profesionales, 1 administrador) | Permite probar AUT-02 y la matriz RBAC con identidades concretas. |
| 13 códigos de error = los de la spec | 8 de la spec + **5 extensiones** (`NO_AUTORIZADO`, `RECURSO_NO_ENCONTRADO`, `MOTIVO_OBLIGATORIO`, `VALIDACION`, `ULTIMO_ADMIN`) | La spec no cubría esos casos; se proponen para `spec.md` v0.2. |

### 8.3 Decisiones de la §6 (tomadas por defecto)

Las cinco propuestas se aplicaron tal como estaban escritas: sub-selector de roles (resuelto con el selector de sesión), reloj que arranca en tiempo real, baja de profesional con lista de turnos afectados, agenda semanal más lista por día, y todas las métricas de §1.3.

### 8.4 Qué quedó fuera del prototipo

- Alcance de la spec no ejercitado: ver `spec.md` v0.2, PEND-08 (ALC-01, ALC-02, ALC-03, ALC-11 y ALC-16, y el rol `ANONIMO`).
- HU-06 (edición de disponibilidad semanal): la disponibilidad es un dato fijo.
- Autenticación real, persistencia, envío real de emails y concurrencia real.

### 8.5 Lo que NO se pudo verificar

- **Accesibilidad (RNF-07):** no se hizo una revisión con herramientas ni con lector de pantalla. Solo se cuidaron etiquetas de formulario, roles ARIA y `aria-live` en avisos.
- **Build publicado con CDN:** React desde cdnjs y las tipografías de Google Fonts no son alcanzables desde el entorno de pruebas; las pruebas corrieron con una versión que embebe React.
- Las pruebas de interfaz corren con la fecha fija vie 2026-10-30 21:09 (Buenos Aires).
