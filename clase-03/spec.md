# SPEC — Plataforma de Gestión de Turnos y Reservas de Servicios Profesionales

| Campo | Valor |
|---|---|
| Versión | 0.2.0 (borrador; cambios marcados como **propuesta, pendiente de confirmación**) |
| Estado | Draft |
| Metodología | Spec-Driven Development (SDD) |
| Fecha | 2026-10-30 |
| Zona horaria de referencia | `America/Argentina/Buenos_Aires` (UTC-03:00) |

> **Convención de lenguaje normativo:** DEBE / NO DEBE = requisito obligatorio (RFC 2119). DEBERÍA = recomendado. PUEDE = opcional.
> Este documento es el contrato del sistema: ninguna funcionalidad se implementa si no está trazada a un ítem de esta spec, y ningún cambio de comportamiento se hace sin actualizar primero la spec.

---

## Registro de cambios

### v0.2.0 (2026-10-30) — derivado de la auditoría del prototipo

> Todos los cambios de esta versión son **propuestas pendientes de confirmación**: salen de lo que el prototipo tuvo que decidir porque la v0.1.0 no lo definía.

| Cambio | Dónde | Motivo |
|---|---|---|
| 5 códigos de error nuevos (`NO_AUTORIZADO`, `RECURSO_NO_ENCONTRADO`, `MOTIVO_OBLIGATORIO`, `VALIDACION`, `ULTIMO_ADMIN`) | §3.1 | El prototipo los necesitó; no estaban en la tabla. |
| Aclaración: un turno ya iniciado no se cancela, tampoco por staff | INV-01 | La v0.1.0 decía «cualquiera sea el rol» pero también «staff exento de ventana»; se resuelve que la exención no alcanza a turnos ya iniciados (para esos se registra el resultado, INV-07/INV-09). |
| Nueva INV-12: duración múltiplo de la grilla | §3 | EB-06.4 pedía el caso pero no había regla. |
| Definiciones de períodos y ocupación en las métricas | §1.3 | Los números dependían de interpretaciones. |
| Nuevas decisiones pendientes PEND-08 y PEND-09 | §6 | Alcance del prototipo y período de métricas. |

---

## 0. Supuestos de partida

Estos supuestos condicionan el resto del documento. Si alguno es incorrecto, hay que corregirlo **antes** de implementar.

| ID | Supuesto |
|---|---|
| SUP-01 | El MVP opera en **modo single-tenant lógico**: una sola organización con uno o varios profesionales. No hay multi-empresa (ver exclusiones). |
| SUP-02 | Todo instante se almacena en **UTC** y se presenta en `America/Argentina/Buenos_Aires`. Argentina no usa horario de verano hoy, pero el sistema NO DEBE depender de ello. |
| SUP-03 | Un turno involucra exactamente **1 cliente, 1 profesional y 1 servicio**. |
| SUP-04 | Un profesional atiende **un turno a la vez** (capacidad = 1). |
| SUP-05 | Los servicios se **prestan de forma presencial o remota sin lógica específica**: el MVP no integra videollamadas. |
| SUP-06 | Los clientes se registran con cuenta propia (no hay reserva anónima/guest). |

---

## 1. Alcance del MVP

### 1.1 Incluido (In Scope)

**Gestión de identidad**
- **ALC-01** Registro de clientes con email y teléfono, verificación del email.
- **ALC-02** Inicio y cierre de sesión; recuperación de contraseña.
- **ALC-03** Alta de profesionales/administradores (realizada por un administrador; no hay auto-registro de este rol).

**Catálogo**
- **ALC-04** Listado y detalle de servicios (nombre, descripción, duración, precio informativo).
- **ALC-05** Listado de profesionales que ofrecen cada servicio.

**Reservas (flujo del cliente)**
- **ALC-06** Consulta de disponibilidad por profesional + servicio + rango de fechas.
- **ALC-07** Reserva de un turno en un slot disponible.
- **ALC-08** Consulta de "Mis turnos" (próximos e historial).
- **ALC-09** Cancelación de turno propio dentro de la ventana permitida (ver INV-01).
- **ALC-10** Notificación por email al confirmar y al cancelar un turno (cliente y profesional).

**Agenda (flujo del profesional/admin)**
- **ALC-11** Definición de disponibilidad semanal recurrente (días y franjas de trabajo).
- **ALC-12** Bloqueo de rangos horarios puntuales (vacaciones, trámites, descansos).
- **ALC-13** Visualización de la agenda (vista día/semana) con detalle del cliente por turno.
- **ALC-14** Cancelación de turnos por parte del profesional (sin restricción de ventana, con motivo).
- **ALC-15** Marcado de resultado del turno: `COMPLETADO` o `AUSENTE` (no-show).
- **ALC-16** CRUD de servicios (solo administrador).
- **ALC-17** Métricas básicas (ver 1.3).

**Transversales**
- **ALC-18** Auditoría de eventos críticos de turnos (creación, cancelación, cambios de estado).
- **ALC-19** Interfaz web responsive (mobile-first).

### 1.2 Excluido (Out of Scope — no se construye en el MVP)

| ID | Exclusión | Comentario |
|---|---|---|
| EXC-01 | Pasarela de pagos, señas o cobros online | El precio es solo informativo. |
| EXC-02 | Reprogramación como operación atómica | En el MVP se reprograma cancelando y reservando de nuevo. |
| EXC-03 | Multi-tenant / marketplace de múltiples negocios | Ver SUP-01. |
| EXC-04 | Reserva como invitado sin cuenta | Ver SUP-06. |
| EXC-05 | Turnos recurrentes o paquetes de sesiones | |
| EXC-06 | Turnos grupales / capacidad > 1 | Ver SUP-04. |
| EXC-07 | Sincronización con Google Calendar / Outlook | Posible post-MVP vía export `.ics`. |
| EXC-08 | Notificaciones por SMS / WhatsApp / push | Solo email en el MVP. |
| EXC-09 | Lista de espera | |
| EXC-10 | Videollamada integrada | Ver SUP-05. |
| EXC-11 | Historia clínica / fichas de cliente / archivos adjuntos | |
| EXC-12 | Facturación electrónica | |
| EXC-13 | Reseñas y calificaciones | |
| EXC-14 | App móvil nativa | Solo web responsive. |
| EXC-15 | Internacionalización (i18n) | MVP solo en español (es-AR). |
| EXC-16 | Login social (Google, etc.) | Solo email + contraseña. |

### 1.3 Métricas del MVP (ALC-17)

Visibles solo para el profesional (sus propios datos) y el administrador (globales), filtrables por rango de fechas:

- Total de turnos por estado (`CONFIRMADO`, `COMPLETADO`, `CANCELADO_CLIENTE`, `CANCELADO_PROFESIONAL`, `AUSENTE`).
- Tasa de cancelación y tasa de ausentismo.
- Servicios más reservados.
- Ocupación: horas reservadas / horas disponibles. *(v0.2, propuesta: «reservadas» = turnos `CONFIRMADO`, `COMPLETADO` y `AUSENTE` dentro del rango; «disponibles» = suma de las franjas de disponibilidad semanal del rango, sin descontar bloqueos. Los períodos son semiabiertos `[desde, hasta)`; ver PEND-09.)*
- Ingreso estimado (suma de precios informativos de turnos `COMPLETADO`).

### 1.4 Criterios de aceptación del MVP (Definition of Done a nivel producto)

1. Un cliente nuevo puede registrarse, reservar y cancelar un turno de punta a punta sin asistencia.
2. Es **imposible** (verificado por test de concurrencia) generar dos turnos activos solapados para un mismo profesional.
3. Todas las reglas de la sección 3 tienen al menos un test automatizado que las ejercita, incluyendo caminos de rechazo.
4. Todas las filas de la matriz RBAC (sección 2) están cubiertas por tests de autorización (permitido y denegado).

---

## 2. Matriz de Roles y Permisos (RBAC)

### 2.1 Roles

| Rol | Descripción |
|---|---|
| `ANONIMO` | Visitante sin sesión. |
| `CLIENTE` | Usuario registrado que reserva servicios. |
| `PROFESIONAL` | Presta servicios; gestiona **su propia** agenda. |
| `ADMIN` | Gestiona la organización: servicios, profesionales y visión global. Un `ADMIN` PUEDE ser también profesional (flag en su perfil). |

> **Nota de diseño:** el enunciado agrupa "Profesional / Administrador". Se separan en dos roles porque tienen alcances de datos distintos (agenda propia vs. visión global y gestión del catálogo). Si en tu operación son siempre la misma persona, se pueden colapsar en un solo rol con esta matriz como unión de ambos. **Decisión pendiente (ver sección 6, PEND-01).**

### 2.2 Matriz de permisos

Leyenda: ✅ permitido · ❌ denegado · 🔒 solo sobre recursos propios · 🌐 sobre todos los recursos

| Recurso / Acción | ANONIMO | CLIENTE | PROFESIONAL | ADMIN |
|---|:-:|:-:|:-:|:-:|
| **Cuenta** | | | | |
| Registrarse | ✅ | — | — | — |
| Iniciar sesión / recuperar contraseña | ✅ | ✅ | ✅ | ✅ |
| Ver y editar perfil propio | ❌ | 🔒 | 🔒 | 🔒 |
| Crear usuarios `PROFESIONAL` / `ADMIN` | ❌ | ❌ | ❌ | ✅ |
| Desactivar usuarios | ❌ | ❌ | ❌ | 🌐 |
| **Catálogo** | | | | |
| Listar/ver servicios | ✅ | ✅ | ✅ | ✅ |
| Listar/ver profesionales | ✅ | ✅ | ✅ | ✅ |
| Crear / editar / desactivar servicios | ❌ | ❌ | ❌ | ✅ |
| Asignar servicios a un profesional | ❌ | ❌ | ❌ | ✅ |
| **Disponibilidad** | | | | |
| Consultar slots disponibles | ✅ | ✅ | ✅ | ✅ |
| Definir disponibilidad semanal | ❌ | ❌ | 🔒 | 🌐 |
| Crear / eliminar bloqueos horarios | ❌ | ❌ | 🔒 | 🌐 |
| **Turnos** | | | | |
| Reservar un turno | ❌ | ✅ (para sí) | ❌ | ❌ |
| Ver turnos | ❌ | 🔒 | 🔒 (su agenda) | 🌐 |
| Cancelar turno | ❌ | 🔒 (sujeto a INV-01) | 🔒 (sin ventana) | 🌐 (sin ventana) |
| Marcar `COMPLETADO` / `AUSENTE` | ❌ | ❌ | 🔒 | 🌐 |
| Ver datos de contacto del cliente en un turno | ❌ | — | 🔒 (solo de sus turnos) | 🌐 |
| **Métricas y auditoría** | | | | |
| Ver métricas | ❌ | ❌ | 🔒 | 🌐 |
| Ver log de auditoría | ❌ | ❌ | ❌ | 🌐 |
| **Configuración** | | | | |
| Modificar parámetros globales (ej. ventana de cancelación) | ❌ | ❌ | ❌ | ✅ |

### 2.3 Reglas de autorización

- **AUT-01** La autorización DEBE aplicarse en el **servidor** en cada endpoint; ocultar botones en la UI no constituye control de acceso.
- **AUT-02** Toda consulta sobre recursos "🔒 propios" DEBE filtrar por el ID del usuario autenticado, derivado de la sesión/token, **nunca** de un parámetro enviado por el cliente (prevención de IDOR/BOLA).
- **AUT-03** Ante acceso a un recurso ajeno, el sistema DEBE responder `404` (no `403`) para no revelar su existencia.
- **AUT-04** Un `PROFESIONAL` NO DEBE ver datos de contacto de clientes que no tengan al menos un turno con él.
- **AUT-05** El rol se asigna únicamente por un `ADMIN`; ningún endpoint público permite elegir o elevar rol.
- **AUT-06** Los usuarios desactivados NO DEBEN poder autenticarse; sus turnos futuros `CONFIRMADO` quedan sujetos a la regla INV-08.

---

## 3. Reglas Invariantes del Negocio

Son restricciones **no negociables**: se garantizan a nivel de dominio **y** de persistencia (no solo en la UI ni solo en la capa de aplicación). Una violación es un bug de severidad crítica.

### INV-01 — Ventana mínima de cancelación

- Un `CLIENTE` solo PUEDE cancelar un turno si `inicio_turno − ahora ≥ ventana_cancelacion`.
- **Valor por defecto: 2 horas.** Es un parámetro global configurable por `ADMIN` (`min_cancelacion_horas`, entero ≥ 0), pero la regla en sí es invariante: el sistema siempre la evalúa.
- El cálculo usa **UTC en el servidor**; NUNCA la hora del dispositivo del cliente.
- Si el turno ya comenzó o pasó, no se puede cancelar (cualquiera sea el rol que lo intente, salvo para corregir estado vía INV-09). *(v0.2, propuesta: la exención de ventana del staff no alcanza a turnos ya iniciados; para esos se registra el resultado `COMPLETADO` o `AUSENTE`.)*
- Un turno cancelado fuera de ventana por el cliente es **rechazado** con error de negocio explícito (`CANCELACION_FUERA_DE_VENTANA`), indicando el límite horario.
- `PROFESIONAL` y `ADMIN` están **exentos** de la ventana (pueden cancelar cuando sea), pero DEBEN registrar un motivo y el cliente DEBE ser notificado.
- Cambiar el parámetro **no** es retroactivo: se aplica el valor vigente al momento del intento de cancelación.

### INV-02 — Prohibición de doble reserva y solapamiento

- Para un mismo profesional, **no pueden existir dos turnos en estado activo (`CONFIRMADO`) cuyos intervalos se solapen.**
- Intervalos **semiabiertos** `[inicio, fin)`: un turno 10:00–10:30 y otro 10:30–11:00 **no** se solapan.
- Condición de solapamiento: `A.inicio < B.fin AND B.inicio < A.fin`.
- La regla DEBE garantizarse **en la base de datos**, no solo en código de aplicación, para ser segura bajo concurrencia. Mecanismos aceptables:
  - PostgreSQL: *exclusion constraint* con `tstzrange` y `btree_gist`:
    ```sql
    EXCLUDE USING gist (
      profesional_id WITH =,
      tstzrange(inicio, fin, '[)') WITH &&
    ) WHERE (estado = 'CONFIRMADO')
    ```
  - Alternativa para motores sin soporte de rangos: tabla de *slots* discretos con `UNIQUE (profesional_id, slot_inicio)` y bloqueo transaccional.
- Ante carrera entre dos reservas simultáneas, **exactamente una** DEBE ganar y la otra DEBE recibir `409 Conflict` (`HORARIO_NO_DISPONIBLE`). No se permite "última escritura gana".
- Los turnos cancelados/completados/ausentes NO ocupan el horario (liberan el slot salvo `COMPLETADO`/`AUSENTE` ya pasados, irrelevantes a futuro).
- **Regla complementaria — solapamiento del cliente (INV-02b):** un mismo cliente NO DEBE tener dos turnos `CONFIRMADO` solapados entre sí (aunque sean con profesionales distintos).
- **Regla complementaria — bloqueos (INV-02c):** no se puede reservar dentro de un `BloqueoHorario`, ni crear un bloqueo que solape un turno `CONFIRMADO` sin antes resolver ese turno (cancelarlo explícitamente con notificación).

### INV-03 — Validación obligatoria de datos de contacto

- No se puede crear una cuenta `CLIENTE` ni reservar un turno sin datos de contacto válidos y verificados.
- Campos obligatorios y reglas:

| Campo | Regla |
|---|---|
| `nombre` y `apellido` | Obligatorios, 1–80 caracteres, sin solo espacios. |
| `email` | Obligatorio, formato RFC 5322 simplificado, normalizado a minúsculas, **único** en el sistema. Debe estar **verificado** (enlace con token de un solo uso y expiración) antes de poder reservar. |
| `telefono` | Obligatorio, almacenado en formato **E.164** (ej. `+5491123456789`). Se acepta ingreso con formato local argentino y se normaliza. Validación de formato; verificación por OTP queda fuera del MVP. |

- La validación se realiza en **cliente (UX) y servidor (autoridad)**; el servidor NUNCA confía en la validación del cliente.
- Un turno solo PUEDE crearse si el cliente tiene `email_verificado = true`.
- Los datos de contacto en un turno se leen del perfil actual del cliente (no se duplican), salvo en la auditoría, que guarda una instantánea.
- Si el cliente cambia su email, el nuevo debe verificarse y mientras tanto no puede reservar nuevos turnos.

### INV-04 — Turnos solo en el futuro y dentro de la disponibilidad

- Un turno solo PUEDE crearse con `inicio > ahora + anticipacion_minima` (por defecto 60 minutos, parámetro global).
- Un turno DEBE caer íntegramente dentro de una franja de disponibilidad del profesional y fuera de cualquier bloqueo.
- Los turnos se alinean a la **grilla de slots** del profesional (ver 4.3).

### INV-05 — Duración determinada por el servicio

- `fin = inicio + duracion_servicio`. El cliente NO PUEDE elegir ni alterar la duración.
- La duración se **copia al turno** (snapshot) al momento de reservar: editar el servicio después NO altera turnos existentes.

### INV-06 — Habilitación servicio–profesional

- Solo se puede reservar un servicio con un profesional que lo tenga asignado, y ambos (servicio y profesional) DEBEN estar activos.

### INV-07 — Máquina de estados del turno

Las transiciones válidas son las únicas permitidas; cualquier otra DEBE ser rechazada.

```mermaid
stateDiagram-v2
    [*] --> CONFIRMADO: reservar
    CONFIRMADO --> CANCELADO_CLIENTE: cliente cancela (INV-01)
    CONFIRMADO --> CANCELADO_PROFESIONAL: profesional/admin cancela
    CONFIRMADO --> COMPLETADO: profesional marca (tras inicio)
    CONFIRMADO --> AUSENTE: profesional marca (tras inicio)
    CANCELADO_CLIENTE --> [*]
    CANCELADO_PROFESIONAL --> [*]
    COMPLETADO --> [*]
    AUSENTE --> [*]
```

- Los estados terminales son **inmutables** (salvo corrección administrativa, ver INV-09).
- `COMPLETADO` y `AUSENTE` solo PUEDEN marcarse una vez iniciado el turno (`ahora ≥ inicio`).

### INV-08 — Desactivación con turnos futuros

- No se puede desactivar un servicio o profesional con turnos `CONFIRMADO` futuros sin antes resolverlos (cancelarlos con notificación o reasignarlos manualmente). El sistema DEBE listar los turnos afectados y bloquear la operación hasta resolverlos.

### INV-09 — Trazabilidad e inmutabilidad del historial

- Los turnos **nunca se borran físicamente** (soft-state por estado). Toda transición queda en auditoría: `quién`, `cuándo (UTC)`, `estado_anterior`, `estado_nuevo`, `motivo`.
- Las correcciones administrativas de estado terminal solo las hace `ADMIN`, con motivo obligatorio y registro de auditoría.

### INV-10 — Atomicidad de la reserva

- Reservar = (validar reglas + insertar turno + registrar auditoría) en **una única transacción**. La notificación por email se envía **después** del commit (outbox/cola); un fallo de envío NO DEBE revertir la reserva ni dejarla en estado inconsistente.

### INV-11 — Idempotencia

- La operación de reserva DEBE aceptar una clave de idempotencia (`Idempotency-Key`) para que reintentos por red inestable no generen turnos duplicados.

### INV-12 — Duración compatible con la grilla *(v0.2, propuesta, pendiente de confirmación)*

- La duración de un servicio DEBE ser múltiplo de `slot_min` del profesional para que ese profesional lo ofrezca. Si no lo es, el servicio se considera no habilitado para ese profesional.
- Error: `SERVICIO_NO_HABILITADO_PARA_PROFESIONAL` (422). No se ofrecen horarios ni se aceptan reservas.
- Origen: EB-06.4. Ejemplo: un servicio de 20 min no se puede ofrecer con una grilla de 30 min.

### 3.1 Tabla resumen de errores de negocio

| Código | HTTP | Regla |
|---|:-:|---|
| `CANCELACION_FUERA_DE_VENTANA` | 422 | INV-01 |
| `HORARIO_NO_DISPONIBLE` | 409 | INV-02 / INV-02c / INV-04 |
| `CLIENTE_CON_TURNO_SOLAPADO` | 409 | INV-02b |
| `CONTACTO_INVALIDO` | 422 | INV-03 |
| `EMAIL_NO_VERIFICADO` | 403 | INV-03 |
| `TRANSICION_DE_ESTADO_INVALIDA` | 409 | INV-07 |
| `RECURSO_CON_TURNOS_FUTUROS` | 409 | INV-08 |
| `SERVICIO_NO_HABILITADO_PARA_PROFESIONAL` | 422 | INV-06 / INV-12 |
| `NO_AUTORIZADO` *(v0.2, propuesta)* | 403 | AUT-01 |
| `RECURSO_NO_ENCONTRADO` *(v0.2, propuesta)* | 404 | AUT-03 (recurso ajeno, no revela existencia) |
| `MOTIVO_OBLIGATORIO` *(v0.2, propuesta)* | 422 | INV-01 (cancelación por staff sin motivo) |
| `VALIDACION` *(v0.2, propuesta)* | 422 | Datos de entrada inválidos que no son de contacto (fechas, rangos, parámetros) |
| `ULTIMO_ADMIN` *(v0.2, propuesta)* | 409 | INV-08 (debe quedar al menos un ADMIN activo) |

---

## 4. Modelo de Datos Conceptual

### 4.1 Diagrama entidad-relación

```mermaid
erDiagram
    USUARIO ||--o| PERFIL_PROFESIONAL : "tiene (si rol profesional)"
    PERFIL_PROFESIONAL ||--o{ PROFESIONAL_SERVICIO : ofrece
    SERVICIO ||--o{ PROFESIONAL_SERVICIO : "es ofrecido en"
    PERFIL_PROFESIONAL ||--o{ DISPONIBILIDAD_SEMANAL : define
    PERFIL_PROFESIONAL ||--o{ BLOQUEO_HORARIO : registra
    USUARIO ||--o{ TURNO : "reserva (cliente)"
    PERFIL_PROFESIONAL ||--o{ TURNO : "atiende"
    SERVICIO ||--o{ TURNO : "es reservado en"
    TURNO ||--o{ AUDITORIA_TURNO : "genera"
    USUARIO ||--o{ AUDITORIA_TURNO : "ejecuta"

    USUARIO {
        uuid id PK
        string email UK
        boolean email_verificado
        string password_hash
        string nombre
        string apellido
        string telefono_e164
        enum rol "CLIENTE|PROFESIONAL|ADMIN"
        boolean activo
        timestamptz creado_en
    }
    PERFIL_PROFESIONAL {
        uuid id PK
        uuid usuario_id FK,UK
        string titulo_o_especialidad
        text bio
        int duracion_slot_min "grilla, ej. 15 o 30"
        boolean activo
    }
    SERVICIO {
        uuid id PK
        string nombre
        text descripcion
        int duracion_min
        decimal precio_informativo
        boolean activo
    }
    PROFESIONAL_SERVICIO {
        uuid profesional_id FK
        uuid servicio_id FK
    }
    DISPONIBILIDAD_SEMANAL {
        uuid id PK
        uuid profesional_id FK
        smallint dia_semana "1=lun ... 7=dom"
        time hora_inicio
        time hora_fin
    }
    BLOQUEO_HORARIO {
        uuid id PK
        uuid profesional_id FK
        timestamptz inicio
        timestamptz fin
        string motivo
        uuid creado_por FK
    }
    TURNO {
        uuid id PK
        uuid cliente_id FK
        uuid profesional_id FK
        uuid servicio_id FK
        timestamptz inicio
        timestamptz fin
        int duracion_min_snapshot
        decimal precio_snapshot
        enum estado
        string motivo_cancelacion
        uuid cancelado_por FK
        timestamptz cancelado_en
        timestamptz creado_en
        string idempotency_key UK
    }
    AUDITORIA_TURNO {
        uuid id PK
        uuid turno_id FK
        uuid actor_id FK
        string estado_anterior
        string estado_nuevo
        string motivo
        jsonb instantanea_contacto
        timestamptz ocurrido_en
    }
```

### 4.2 Descripción de entidades

| Entidad | Propósito | Notas |
|---|---|---|
| **Usuario** | Identidad y credenciales de cualquier persona del sistema. | Un solo registro por persona; el `rol` determina permisos. Los datos de contacto (INV-03) viven aquí. |
| **PerfilProfesional** | Datos propios de quien presta servicios. | Relación 1:1 opcional con `Usuario`. Un `ADMIN` que también atiende tiene este perfil. Define la `duracion_slot_min` de su grilla. |
| **Servicio** | Catálogo de prestaciones. | `duracion_min` DEBE ser múltiplo de `duracion_slot_min` de los profesionales que lo ofrecen. |
| **ProfesionalServicio** | Tabla de relación N:M. | Implementa INV-06. |
| **DisponibilidadSemanal** | Plantilla recurrente de horarios de trabajo. | Hora local (`America/Argentina/Buenos_Aires`); las franjas de un mismo día no se solapan entre sí. |
| **BloqueoHorario** | Excepciones puntuales a la disponibilidad. | Rangos en UTC. No puede solapar turnos `CONFIRMADO` (INV-02c). |
| **Turno** | Reserva concreta. Entidad central del dominio. | Guarda *snapshots* de duración y precio (INV-05). Restricción de exclusión por profesional (INV-02). |
| **AuditoriaTurno** | Bitácora inmutable de cambios de estado. | Solo inserciones. Cumple INV-09. |

### 4.3 Disponibilidad calculada (no persistida)

Los slots libres **no se almacenan**: se calculan bajo demanda como:

```
slots_libres(profesional, servicio, fecha) =
    expandir(DisponibilidadSemanal del día, grilla = duracion_slot_min)
  − intervalos de BloqueoHorario
  − intervalos de Turno en estado CONFIRMADO
  − slots que no cumplan anticipacion_minima
  (filtrando los que no entren por duración del servicio)
```

La consulta de disponibilidad es informativa; la **validación definitiva ocurre en el momento de reservar** (INV-02), porque un slot visto como libre puede ocuparse entre la consulta y la reserva.

### 4.4 Parámetros globales de configuración

| Parámetro | Default | Regla asociada |
|---|---|---|
| `min_cancelacion_horas` | `2` | INV-01 |
| `anticipacion_minima_min` | `60` | INV-04 |
| `horizonte_reserva_dias` | `60` | Máximo de días a futuro que se puede reservar. |
| `zona_horaria` | `America/Argentina/Buenos_Aires` | SUP-02 |

### 4.5 Índices y restricciones mínimas requeridas

- `UNIQUE (usuario.email)`.
- `EXCLUDE` de no solapamiento en `turno` por profesional (INV-02) y por cliente (INV-02b), ambos `WHERE estado = 'CONFIRMADO'`.
- `CHECK (fin > inicio)` en `turno` y `bloqueo_horario`.
- `CHECK (duracion_min > 0)` en `servicio`.
- Índice `(profesional_id, inicio)` en `turno` para agenda.
- Índice `(cliente_id, inicio)` en `turno` para "Mis turnos".
- `UNIQUE (turno.idempotency_key)` (INV-11).

---

## 5. Requisitos no funcionales (resumen)

| ID | Requisito |
|---|---|
| RNF-01 | Contraseñas con hash adaptativo (Argon2id o bcrypt); nunca en texto plano ni en logs. |
| RNF-02 | HTTPS obligatorio; cookies de sesión `HttpOnly`, `Secure`, `SameSite`. |
| RNF-03 | Rate limiting en login, registro, recuperación de contraseña y reserva. |
| RNF-04 | Consulta de disponibilidad: p95 < 500 ms para un rango de 7 días. |
| RNF-05 | Reserva (camino feliz): p95 < 800 ms. |
| RNF-06 | Datos personales (email, teléfono) tratados conforme a la **Ley 25.326 de Protección de Datos Personales** (Argentina): consentimiento al registro, derecho de acceso/rectificación/supresión. |
| RNF-07 | Accesibilidad objetivo: WCAG 2.1 nivel AA en los flujos de reserva. |
| RNF-08 | Backups diarios de base de datos; RPO ≤ 24 h. |

---

## 6. Decisiones pendientes y preguntas abiertas

Estas decisiones DEBEN resolverse antes de pasar a la fase de plan/diseño técnico.

| ID | Pregunta | Impacto | Propuesta por defecto |
|---|---|---|---|
| PEND-01 | ¿`PROFESIONAL` y `ADMIN` son roles separados o uno solo? | Matriz RBAC, modelo de usuarios. | Separados (esta spec). |
| PEND-02 | ¿Los profesionales pueden tener una ventana de cancelación propia, distinta de la global? | INV-01, modelo de datos. | Solo global en el MVP. |
| PEND-03 | ¿Qué ocurre con los turnos `CONFIRMADO` cuya hora ya pasó y el profesional nunca marcó resultado? | INV-07. | Job que los pasa a `COMPLETADO` automáticamente tras N horas; N configurable (propuesto: 24 h). |
| PEND-04 | ¿El cliente puede ver el precio y el profesional antes de registrarse (exploración anónima)? | Matriz RBAC. | Sí, catálogo público (esta spec). |
| PEND-05 | ¿Se necesita política de ausentismo (ej. bloqueo tras N ausencias)? | Nueva regla INV. | Fuera del MVP; solo se mide. |
| PEND-06 | ¿Un servicio puede requerir duración distinta según el profesional? | Modelo de datos (`ProfesionalServicio.duracion_min`). | No: duración única por servicio. |
| PEND-07 | Proveedor de email transaccional. | Infraestructura. | A definir en la fase de plan. |
| PEND-08 *(v0.2, propuesta)* | El prototipo no ejercita ALC-01, ALC-02, ALC-03, ALC-11 ni ALC-16, ni el rol `ANONIMO` (catálogo público, PEND-04). ¿Se aceptan como fuera del prototipo o se agregan? | Alcance del prototipo. | Fuera del prototipo; se validan en la implementación real. |
| PEND-09 *(v0.2, propuesta)* | Período de las métricas: el prototipo ofrece «últimos 30 días», «próximos 14 días» y «ventana completa (−30 d a +14 d)». ¿Cuáles son los rangos oficiales y se permite un rango libre? | §1.3. | Los tres rangos del prototipo más rango libre. |

---

## 7. Trazabilidad y siguiente paso (SDD)

| Fase SDD | Artefacto | Estado |
|---|---|---|
| 1. Especificación | `spec.md` (este documento) | ✅ Borrador |
| 2. Clarificación | Resolver PEND-01 a PEND-09 | ⏳ Pendiente |
| 3. Plan técnico | `plan.md` (stack, arquitectura, contratos de API, estrategia de concurrencia) | ⏳ |
| 4. Tareas | `tasks.md` (descomposición trazada a IDs de esta spec: `ALC-*`, `INV-*`, `AUT-*`) | ⏳ |
| 5. Implementación | Código + tests derivados de los criterios de aceptación | ⏳ |

**Regla de trazabilidad:** cada test automatizado DEBERÍA referenciar el ID de la regla que valida (ej. `// verifica INV-02`), de modo que cualquier cambio en la spec identifique de inmediato qué pruebas y código se ven afectados.
