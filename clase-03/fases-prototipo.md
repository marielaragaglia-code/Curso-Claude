# FASES — Prototipo Interactivo del MVP (Gestión de Turnos)

| Campo | Valor |
|---|---|
| Base normativa | `spec.md` v0.1.0 · `historias-de-usuario.md` v0.1.0 · `plan-prototipo.md` v0.1.0 |
| Versión | 0.2.0 (actualizado a «cómo se construyó») |
| Fecha | 2026-10-30 |
| Estado | **Ejecutado.** Ver «Resultado real de las puertas de salida» al final del documento. |

> **Cómo leer este documento:** cada fase tiene un objetivo, tareas, las reglas de la spec que cubre y una **puerta de salida** (gate). No se pasa a la fase siguiente hasta cumplir la puerta. Tamaño relativo: **S** (chico), **M** (mediano), **L** (grande).

---

## Resumen y dependencias

| Fase | Nombre | Tamaño | Depende de |
|:-:|---|:-:|---|
| 0 | Aprobación y decisiones abiertas | S | — |
| 1 | Capa de dominio y pruebas en Node | L | 0 |
| 2 | Store y datos mock | M | 1 |
| 3 | Estructura general, roles y reloj simulado | M | 2 |
| 4 | Vista Cliente (Flujo 1) | L | 3 |
| 5 | Vista Administrador (Flujo 2) | L | 3 |
| 6 | Herramientas de auditoría | M | 4 y 5 |
| 7 | Verificación e integración | M | 6 |
| 8 | Publicación y entrega | S | 7 |

```mermaid
flowchart LR
    F0[Fase 0<br/>Decisiones] --> F1[Fase 1<br/>Dominio + tests]
    F1 --> F2[Fase 2<br/>Store + mock]
    F2 --> F3[Fase 3<br/>Shell, roles, reloj]
    F3 --> F4[Fase 4<br/>Vista Cliente]
    F3 --> F5[Fase 5<br/>Vista Admin]
    F4 --> F6[Fase 6<br/>Auditoría]
    F5 --> F6
    F6 --> F7[Fase 7<br/>Verificación]
    F7 --> F8[Fase 8<br/>Publicación]
```

> Las fases 4 y 5 son independientes entre sí: comparten solo el store de la Fase 2. Se pueden construir en cualquier orden.

---

## Fase 0 — Aprobación y decisiones abiertas

**Objetivo:** fijar el alcance del prototipo antes de escribir código.

**Tareas**
- 0.1 Confirmar las 5 decisiones de la sección 6 de `plan-prototipo.md`:
  1. Sub-selector Administrador / Profesional dentro de la vista de administración.
  2. Reloj simulado que arranca en la hora real actual.
  3. Incluir la baja de profesional con turnos futuros (INV-08).
  4. Agenda semanal más lista por día (no calendario mensual).
  5. Incluir todas las métricas de §1.3.
- 0.2 Aceptar las simplificaciones de la sección 5 del plan (sin login real, verificación de email simulada, emails en bandeja, concurrencia simulada, sin persistencia).

**Puerta de salida:** decisiones 1 a 5 confirmadas o aceptadas por defecto.

---

## Fase 1 — Capa de dominio y pruebas en Node

**Objetivo:** que las reglas de la spec existan como funciones puras, sin interfaz, y estén probadas antes de construir pantallas.

**Tareas**
- 1.1 Constantes y parámetros globales: `min_cancelacion_horas = 2`, `anticipacion_minima_min = 60`, `horizonte_reserva_dias = 60`, zona horaria.
- 1.2 Utilidades de tiempo: intervalos semiabiertos `[inicio, fin)`, conversión UTC ↔ Buenos Aires, función de solapamiento.
- 1.3 Cálculo de slots libres (§4.3): disponibilidad semanal − bloqueos − turnos `CONFIRMADO` − anticipación mínima, filtrando los slots donde no entra la duración del servicio.
- 1.4 Validación de reserva: INV-02, INV-02b, INV-02c, INV-03, INV-04, INV-05, INV-06.
- 1.5 Cancelación: ventana inclusiva para el cliente (INV-01), sin ventana para profesional y administrador con motivo obligatorio.
- 1.6 Máquina de estados con las únicas transiciones válidas (INV-07), incluida la regla de `COMPLETADO`/`AUSENTE` solo tras el inicio.
- 1.7 Bloqueos horarios con detección de conflictos y lista de turnos afectados (INV-02c).
- 1.8 Baja de profesional o servicio con turnos futuros (INV-08).
- 1.9 Registro de auditoría de cada transición (INV-09).
- 1.10 Catálogo de errores con los códigos de §3.1 y la regla asociada a cada uno.
- 1.11 Pruebas en Node de los escenarios Gherkin críticos (ver lista en la puerta de salida).

**Cubre:** INV-01 a INV-09, AUT-02 (filtrado por sesión).

**Puerta de salida:** pasan las pruebas de estos casos como mínimo:
- Cancelación a 2 h 00 min exactos: aceptada. A 1 h 59 min: rechazada.
- Turnos contiguos (10:00–10:30 y 10:30–11:00): no se solapan.
- Mismo cliente con turnos solapados con profesionales distintos: rechazado.
- Reserva dentro de un bloqueo: rechazada. Bloqueo sobre un turno `CONFIRMADO`: rechazado con lista de conflictos.
- Reserva con menos de 60 min de anticipación o fuera del horizonte: rechazada.
- Transiciones inválidas (cancelar un turno ya cancelado, completar antes del inicio): rechazadas.
- La duración enviada por el cliente se ignora (INV-05).

---

## Fase 2 — Store y datos mock

**Objetivo:** un estado central compartido, de modo que una acción en una vista impacte de inmediato en la otra.

**Tareas**
- 2.1 Estado con `useReducer` y contexto, con acciones que pasan siempre por el dominio y devuelven `{ ok }` o `{ error }`.
- 2.2 Datos iniciales:
  - 3 profesionales con disponibilidad semanal distinta.
  - 4 servicios con duraciones y precios diferentes.
  - 5 clientes, uno de ellos con email sin verificar.
  - Unos 12 turnos en distintos estados.
  - Bloqueos existentes.
- 2.3 Turnos sembrados cerca del límite de la ventana de 2 horas, para probar casos borde sin esperar.
- 2.4 Asignación servicio–profesional (INV-06).

**Puerta de salida:** despachar una acción inválida no modifica el estado; una válida lo modifica y agrega un registro de auditoría.

---

## Fase 3 — Estructura general, roles y reloj simulado

**Objetivo:** el esqueleto de la aplicación con control de acceso y herramientas de tiempo.

**Tareas**
- 3.1 Barra superior con selector **Vista Cliente / Vista Administrador**.
- 3.2 Sub-selector **Administrador / Profesional** en la vista de administración (decisión 1).
- 3.3 Control de acceso en cada acción: lo no permitido para el rol activo se **rechaza con error de autorización**, no solo se oculta (AUT-01).
- 3.4 El ID del cliente se deriva de la sesión simulada ("Lucía Pérez"), nunca de un parámetro (AUT-02).
- 3.5 Reloj simulado: arranca en la hora real, permite adelantar y retroceder, con atajos útiles (por ejemplo, "+1 h", "ir a 2 h antes del turno").
- 3.6 Avisos (toasts) con código de error y el ID de la regla (`INV-01`, etc.).
- 3.7 Layout responsive (mobile-first) y marca visible "Prototipo: datos en memoria".

**Cubre:** AUT-01, AUT-02, matriz RBAC §2.2.

**Puerta de salida:** al cambiar de rol cambian las acciones disponibles; un intento no permitido muestra el error y no altera el estado.

---

## Fase 4 — Vista Cliente (Flujo 1)

**Objetivo:** el recorrido completo del cliente, de la búsqueda a la cancelación.

**Tareas**
- 4.1 **HU-01** Selector de servicio y profesional, y grilla de horarios por día con los slots libres.
- 4.2 **HU-02** Formulario de confirmación con validación de contacto, resumen con duración y precio informativo, y manejo de todos los errores de reserva.
- 4.3 Verificación de email simulada con un botón, y bloqueo de reserva mientras no esté verificado (INV-03).
- 4.4 **HU-03** Pantalla de confirmación con servicio, profesional, fecha, hora y límite de cancelación.
- 4.5 **HU-04** "Mis turnos" con Próximos e Historial, filtrados por el cliente de la sesión.
- 4.6 **HU-05** Cancelar con el límite horario visible; el dominio **re-evalúa la regla al hacer clic** (EB-04.3).

**Cubre:** HU-01 a HU-05, INV-01, INV-02, INV-02b, INV-03, INV-04, INV-05, INV-06.

**Puerta de salida:** se completan de punta a punta los escenarios de reserva exitosa, horario ocupado, email no verificado, solapamiento propio, cancelación en el límite exacto y cancelación fuera de ventana.

---

## Fase 5 — Vista Administrador (Flujo 2)

**Objetivo:** gestión de agenda, turnos y bloqueos, con permisos distintos según Administrador o Profesional.

**Tareas**
- 5.1 **HU-09** Agenda en lista y vista semanal, con filtro por profesional y datos de contacto del cliente solo donde corresponde (AUT-04).
- 5.2 **HU-08** Cancelar turno con motivo obligatorio, sin ventana, y notificación al cliente.
- 5.3 **HU-09** Marcar `COMPLETADO` o `AUSENTE` solo si el turno ya comenzó; resaltar turnos pasados sin resultado (PEND-03).
- 5.4 **HU-07** Bloqueo de rangos horarios con detección de conflictos y lista de turnos afectados.
- 5.5 **HU-10** Baja de profesional con turnos futuros: bloqueada hasta resolverlos, y no se puede desactivar al último `ADMIN`.
- 5.6 **HU-06** Disponibilidad semanal: *se mantiene como dato fijo en el prototipo* (la edición completa queda fuera para acotar el alcance; ver observaciones).
- 5.7 Métricas (§1.3): turnos por estado, tasa de cancelación y de ausentismo, servicios más reservados y ocupación.
- 5.8 Restricciones del rol Profesional: solo su agenda, sus bloqueos y sus métricas (404 sobre lo ajeno).

**Cubre:** HU-07 a HU-10, INV-01 (exención), INV-02c, INV-07, INV-08, AUT-04, ALC-17.

**Puerta de salida:** se completan los escenarios de cancelación con motivo, bloqueo con conflicto, bloqueo contiguo sin conflicto, completar antes del inicio (rechazado) y baja con turnos futuros (rechazada).

---

## Fase 6 — Herramientas de auditoría

**Objetivo:** que cualquier persona pueda comprobar las reglas sin leer código.

**Tareas**
- 6.1 **Panel de auditoría:** transiciones con actor, motivo, estado anterior y nuevo, y hora (INV-09).
- 6.2 **Bandeja de emails simulados:** confirmaciones y cancelaciones, generadas después de confirmar el cambio (INV-10).
- 6.3 **Botón "Simular otro cliente reservando este slot"** para forzar el `409 HORARIO_NO_DISPONIBLE` (EB-02.1).
- 6.4 Etiquetas con el ID de regla junto a cada error.
- 6.5 Botón "Reiniciar datos de ejemplo".

**Puerta de salida:** una cancelación y una reserva generan, cada una, su entrada de auditoría y su email simulado; el botón de concurrencia produce el error esperado.

---

## Fase 7 — Verificación e integración

**Objetivo:** confirmar que el prototipo respeta la spec y funciona sin errores.

**Tareas**
- 7.1 Repetir las pruebas de dominio de la Fase 1 sobre el código final.
- 7.2 Recorrer a mano los Flujos 1 y 2 completos con ambas vistas, verificando que cada acción impacta en la otra.
- 7.3 Recorrer la matriz RBAC §2.2: permitido y denegado por cada rol.
- 7.4 Revisar el layout en ancho de móvil y de escritorio.
- 7.5 Revisar la consola: sin errores ni advertencias.
- 7.6 Revisar accesibilidad básica: foco, contraste, etiquetas de formulario (RNF-07).

**Puerta de salida:** todas las verificaciones pasan; los hallazgos quedan corregidos o documentados como simplificaciones.

---

## Fase 8 — Publicación y entrega

**Objetivo:** dejar el prototipo listo para usar.

**Tareas**
- 8.1 Publicar la página autocontenida.
- 8.2 Resumen corto de lo que se construyó, las simplificaciones y cómo probar los casos borde con el reloj simulado.
- 8.3 Lista de discrepancias detectadas entre el prototipo y la spec, si las hubo (insumo para `spec.md` v0.2).

**Puerta de salida:** el prototipo abre sin errores y las simplificaciones están documentadas.

---

## Matriz de cobertura por fase

| Regla / historia | F1 | F3 | F4 | F5 | F6 |
|---|:-:|:-:|:-:|:-:|:-:|
| INV-01 Ventana de cancelación | ● | | ● | ● | |
| INV-02 / 02b No solapamiento | ● | | ● | | ● |
| INV-02c Bloqueos vs. turnos | ● | | | ● | |
| INV-03 Contacto validado | ● | | ● | | |
| INV-04 Anticipación y horizonte | ● | | ● | | |
| INV-05 Snapshot duración/precio | ● | | ● | | |
| INV-06 Servicio–profesional | ● | | ● | | |
| INV-07 Máquina de estados | ● | | ● | ● | |
| INV-08 Baja con turnos futuros | ● | | | ● | |
| INV-09 Auditoría | ● | | | | ● |
| INV-10 Email posterior al commit | | | | | ● |
| AUT-01 / AUT-02 / AUT-04 Acceso | | ● | ● | ● | |
| HU-01 a HU-05 | | | ● | | |
| HU-07 a HU-10 | | | | ● | |

## Observaciones

1. **HU-06 (edición de disponibilidad semanal) queda fuera del prototipo.** El pedido original pide en la vista Administrador calendario, métricas, cancelar/completar y bloqueo de horarios. La edición de disponibilidad no figura ahí, así que la disponibilidad es un dato fijo. Si la querés incluida, se agrega como tarea 5.6 y suma tamaño a la Fase 5.
2. **Fases 4 y 5 en paralelo:** si se construye en etapas, conviene entregar primero la Fase 4 para validar el Flujo 1 y luego la Fase 5.
3. **PEND-03 sigue abierto:** el prototipo solo resalta los turnos pasados sin marcar.
4. **Concurrencia real:** el prototipo la simula con un botón; la garantía de verdad (restricción de exclusión en la base de datos) se valida recién en la implementación real.

---

## Resultado real de las puertas de salida

| Fase | Puerta | Resultado | Evidencia / observación |
|---|---|:-:|---|
| 0 | Decisiones 1 a 5 confirmadas o aceptadas | ✅ | Aceptadas por defecto (ver `plan-prototipo.md` §8.3). |
| 1 | Pruebas de dominio con los casos críticos | ✅ | 133 pruebas OK, incluidas una propiedad aleatoria de no solapamiento (400 intentos) y la matriz RBAC rol × acción. |
| 2 | Acción inválida no modifica el estado; válida sí y audita | ✅ | Cubierto por las pruebas de dominio (estado inmutable) y por la UI. |
| 3 | Al cambiar de rol cambian las acciones; intento no permitido muestra error sin alterar el estado | ✅ | Pasos de UI «RBAC · profesional y pruebas de permisos». |
| 4 | Escenarios del Flujo 1 de punta a punta | ✅ | Reserva, horario ocupado, email no verificado, solapamiento propio (INV-02b), cancelación en el límite exacto y fuera de ventana. |
| 5 | Escenarios del Flujo 2 de punta a punta | ✅ | Cancelación con motivo, bloqueo con conflicto, completar antes del inicio (rechazado), baja con turnos futuros (rechazada). El «bloqueo contiguo sin conflicto» se cubre solo en el dominio. |
| 6 | Cancelación y reserva generan auditoría y email; concurrencia produce el error esperado | ✅ | Pestañas Auditoría, Emails y Pruebas. |
| 7 | Todas las verificaciones pasan | ⚠️ Parcial | 7.1, 7.2, 7.3 (matriz completa en dominio), 7.4 (escritorio claro y móvil oscuro, sin scroll horizontal) y 7.5 pasan. **7.6 (accesibilidad) no se verificó con herramientas.** |
| 8 | Abre sin errores y simplificaciones documentadas | ⚠️ Parcial | Publicado y documentado. El build con React desde cdnjs y Google Fonts no se pudo probar desde el entorno de pruebas. |

### Hallazgos corregidos durante la construcción

- Teléfono `15 2345 6789` se aceptaba: se agregó validación de código de área argentino.
- Desborde horizontal en móvil por la tira de pestañas: el selector segmentado ahora parte en líneas.
- Dos pasos de UI no comprobaban nada (INV-02b y «Mis turnos solo propios»): ahora comprueban el 409 real y el conteo exacto de turnos propios.
- Faltaba validar que la duración del servicio sea múltiplo de la grilla del profesional (EB-06.4): se agregó (`duracionCompatible`) y se propone como INV-12 en `spec.md` v0.2.
- `puedeVerContacto` y `bloqueosPara` fallaban ante un actor nulo (rol `ANONIMO`): ahora devuelven falso / lista vacía.

### Discrepancias entre prototipo y spec (insumo de `spec.md` v0.2)

Ver el registro de cambios de `spec.md` v0.2: códigos de error extra, regla del turno ya iniciado para staff, INV-12, definiciones de métricas, alcance del prototipo (PEND-08) y período de métricas (PEND-09).
