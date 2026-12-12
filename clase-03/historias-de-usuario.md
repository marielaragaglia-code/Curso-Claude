# Historias de Usuario Críticas — MVP Gestión de Turnos

| Campo | Valor |
|---|---|
| Base normativa | `spec.md` v0.1.0 |
| Versión | 0.1.0 (borrador) |
| Fecha | 2026-10-30 |
| Zona horaria de los ejemplos | `America/Argentina/Buenos_Aires` (UTC-03:00) |

> **Trazabilidad:** cada historia referencia los IDs de la spec que ejerce (`ALC-*`, `INV-*`, `AUT-*`). Si una regla cambia en `spec.md`, las historias que la citan deben revisarse.
>
> **Sobre el rol "Administrador":** el Flujo 2 se redacta con el rol `ADMIN`. Todo lo que hace sobre agenda y turnos aplica igual a `PROFESIONAL`, pero acotado a **sus propios** recursos (matriz RBAC, sección 2.2 de la spec). Donde hay diferencia, se indica.
>
> **Datos de ejemplo comunes (contexto base de los escenarios):**
> - Hoy: viernes 2026-10-30. Parámetros por defecto: `min_cancelacion_horas = 2`, `anticipacion_minima_min = 60`.
> - Profesional "Dra. Paula Gómez", grilla de 30 min, disponible martes de 09:00 a 13:00.
> - Servicio "Consulta general", duración 30 min.

---

## Índice

**Flujo 1 — Reserva y confirmación (Cliente)**
- [HU-01](#hu-01--consultar-disponibilidad) Consultar disponibilidad
- [HU-02](#hu-02--reservar-un-turno) Reservar un turno
- [HU-03](#hu-03--recibir-confirmación-de-la-reserva) Recibir confirmación de la reserva
- [HU-04](#hu-04--consultar-mis-turnos) Consultar mis turnos
- [HU-05](#hu-05--cancelar-un-turno-propio) Cancelar un turno propio

**Flujo 2 — Gestión de agenda y cancelación (Administrador)**
- [HU-06](#hu-06--definir-la-disponibilidad-semanal) Definir la disponibilidad semanal
- [HU-07](#hu-07--bloquear-un-rango-horario) Bloquear un rango horario
- [HU-08](#hu-08--cancelar-un-turno-como-administrador) Cancelar un turno como administrador
- [HU-09](#hu-09--visualizar-la-agenda-y-registrar-el-resultado-de-los-turnos) Visualizar la agenda y registrar el resultado
- [HU-10](#hu-10--desactivar-un-profesional-con-turnos-futuros) Desactivar un profesional con turnos futuros

**Anexo** — [Matriz de trazabilidad](#matriz-de-trazabilidad)

---

# FLUJO 1 — Reserva y confirmación de turno (Cliente)

## HU-01 — Consultar disponibilidad

**Trazabilidad:** ALC-06, ALC-04, ALC-05, INV-04, INV-06 · §4.3 de la spec

> **Como** Cliente,
> **quiero** ver los horarios libres de un profesional para un servicio en un rango de fechas,
> **para** elegir un turno que se ajuste a mi agenda sin tener que consultar por otro medio.

### Criterios de aceptación

```gherkin
Característica: Consulta de disponibilidad

  Antecedentes:
    Dado que existe el profesional "Paula Gómez" activo
    Y que ofrece el servicio "Consulta general" de 30 minutos
    Y que su disponibilidad semanal es martes de 09:00 a 13:00
    Y que hoy es viernes 2026-10-30 a las 20:00

  Escenario: Se listan solo los slots realmente libres
    Dado que "Paula Gómez" tiene un turno CONFIRMADO el 2026-11-03 de 10:00 a 10:30
    Y que tiene un bloqueo horario el 2026-11-03 de 12:00 a 13:00
    Cuando el cliente consulta la disponibilidad de "Consulta general" con "Paula Gómez" para el 2026-11-03
    Entonces el sistema muestra los slots 09:00, 09:30, 10:30, 11:00 y 11:30
    Y no muestra los slots 10:00, 12:00 ni 12:30

  Escenario: Un visitante sin sesión puede consultar disponibilidad
    Dado que el visitante no inició sesión
    Cuando consulta la disponibilidad de "Paula Gómez" para el 2026-11-03
    Entonces el sistema muestra los slots libres
    Y no expone datos personales de ningún cliente

  Escenario: No se ofrecen slots dentro de la anticipación mínima
    Dado que hoy es martes 2026-11-03 y son las 09:20
    Cuando el cliente consulta la disponibilidad de "Paula Gómez" para hoy
    Entonces no se muestran los slots 09:00, 09:30 ni 10:00
    Y se muestra como primer slot disponible el de 10:30

  Escenario: Un servicio que no entra en el espacio restante no se ofrece
    Dado que "Paula Gómez" tiene un bloqueo el 2026-11-03 de 12:30 a 13:00
    Y que el servicio dura 60 minutos
    Cuando el cliente consulta la disponibilidad para el 2026-11-03
    Entonces el slot 12:00 no se muestra porque el servicio terminaría a las 13:00 pasando por el bloqueo

  Escenario: Profesional que no ofrece el servicio solicitado
    Dado que "Paula Gómez" no tiene asignado el servicio "Control anual"
    Cuando el cliente consulta la disponibilidad de "Control anual" con "Paula Gómez"
    Entonces el sistema responde con el error "SERVICIO_NO_HABILITADO_PARA_PROFESIONAL"
    Y no muestra ningún slot
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-01.1 | Se consulta un rango más allá del `horizonte_reserva_dias` (60 días). | Se devuelve lista vacía para los días fuera de horizonte, con mensaje indicando el límite. |
| EB-01.2 | Se consulta una fecha pasada. | Error de validación `422`; no se devuelven slots. |
| EB-01.3 | El profesional o el servicio fueron desactivados. | No aparecen en el catálogo ni devuelven slots (INV-06). |
| EB-01.4 | **La disponibilidad mostrada es informativa**: un slot "libre" puede ocuparse antes de reservar. | La UI no garantiza el slot; la validación definitiva ocurre en HU-02 (INV-02). |

---

## HU-02 — Reservar un turno

**Trazabilidad:** ALC-07, INV-02, INV-02b, INV-02c, INV-03, INV-04, INV-05, INV-06, INV-10, INV-11, AUT-02

> **Como** Cliente registrado,
> **quiero** reservar un turno en un horario libre de un profesional para un servicio,
> **para** asegurarme la atención sin tener que coordinar por teléfono o mensaje.

### Criterios de aceptación

```gherkin
Característica: Reserva de turno

  Antecedentes:
    Dado que existe el profesional "Paula Gómez" activo
    Y que ofrece el servicio "Consulta general" de 30 minutos, precio informativo $15000
    Y que su disponibilidad semanal es martes de 09:00 a 13:00
    Y que hoy es viernes 2026-10-30 a las 20:00

  Escenario: Reserva exitosa (camino feliz)
    Dado que el cliente "Lucía Pérez" tiene sesión iniciada
    Y que su email está verificado y su teléfono es "+5491123456789"
    Y que el slot del 2026-11-03 a las 10:00 con "Paula Gómez" está libre
    Cuando "Lucía Pérez" reserva "Consulta general" ese día a las 10:00
    Entonces se crea un turno en estado CONFIRMADO
    Y el turno ocupa el intervalo [10:00, 10:30) del 2026-11-03
    Y el turno guarda duración 30 min y precio $15000 como valores del momento de la reserva
    Y se registra un evento de auditoría con estado_anterior vacío y estado_nuevo CONFIRMADO

  Escenario: La duración la fija el servicio, no el cliente
    Dado que "Lucía Pérez" intenta reservar enviando una duración de 120 minutos
    Cuando el sistema procesa la reserva
    Entonces ignora la duración enviada
    Y el turno se crea con duración 30 minutos, la del servicio

  Escenario: Reserva rechazada por email no verificado
    Dado que "Lucía Pérez" tiene sesión iniciada
    Y que su email NO está verificado
    Cuando intenta reservar un turno
    Entonces el sistema responde con el error "EMAIL_NO_VERIFICADO"
    Y no se crea ningún turno
    Y se le ofrece reenviar el enlace de verificación

  Escenario: Reserva rechazada por horario ya ocupado
    Dado que otro cliente ya tiene un turno CONFIRMADO con "Paula Gómez" el 2026-11-03 de 10:00 a 10:30
    Cuando "Lucía Pérez" intenta reservar a las 10:00 ese mismo día
    Entonces el sistema responde con el error "HORARIO_NO_DISPONIBLE"
    Y no se crea ningún turno
    Y se sugieren los slots libres más cercanos

  Escenario: Los turnos contiguos no se consideran solapados
    Dado que existe un turno CONFIRMADO con "Paula Gómez" el 2026-11-03 de 10:00 a 10:30
    Cuando "Lucía Pérez" reserva el slot de 10:30 a 11:00 ese día
    Entonces la reserva se confirma sin error

  Escenario: Reserva rechazada dentro de un bloqueo horario
    Dado que "Paula Gómez" tiene un bloqueo el 2026-11-03 de 12:00 a 13:00
    Cuando "Lucía Pérez" intenta reservar a las 12:00
    Entonces el sistema responde con el error "HORARIO_NO_DISPONIBLE"

  Escenario: Reserva rechazada por solapamiento con otro turno del mismo cliente
    Dado que "Lucía Pérez" tiene un turno CONFIRMADO con "Martín Ruiz" el 2026-11-03 de 10:00 a 10:30
    Cuando intenta reservar con "Paula Gómez" el 2026-11-03 a las 10:00
    Entonces el sistema responde con el error "CLIENTE_CON_TURNO_SOLAPADO"
    Y no se crea el turno

  Esquema del escenario: Reserva rechazada por restricciones de tiempo
    Dado que ahora es <ahora>
    Cuando "Lucía Pérez" intenta reservar el turno que inicia el <inicio_turno>
    Entonces el sistema rechaza la reserva con el error "<error>"

    Ejemplos:
      | ahora            | inicio_turno     | error                    | motivo                                       |
      | 2026-11-03 09:30 | 2026-11-03 10:00 | HORARIO_NO_DISPONIBLE    | menos de 60 min de anticipación mínima       |
      | 2026-11-03 11:00 | 2026-11-03 10:00 | HORARIO_NO_DISPONIBLE    | el turno ya pasó                             |
      | 2026-10-30 20:00 | 2027-02-02 10:00 | HORARIO_NO_DISPONIBLE    | fuera del horizonte de reserva de 60 días    |
      | 2026-10-30 20:00 | 2026-11-04 10:00 | HORARIO_NO_DISPONIBLE    | miércoles, fuera de la disponibilidad semanal|

  Escenario: Reserva con un profesional que no ofrece el servicio
    Dado que "Paula Gómez" no tiene asignado el servicio "Control anual"
    Cuando "Lucía Pérez" intenta reservar "Control anual" con ella
    Entonces el sistema responde con el error "SERVICIO_NO_HABILITADO_PARA_PROFESIONAL"

  Escenario: Un visitante sin sesión no puede reservar
    Dado que el visitante no inició sesión
    Cuando intenta reservar un turno
    Entonces el sistema solicita iniciar sesión o registrarse
    Y no se crea ningún turno

  Escenario: Un Profesional o Administrador no puede reservar como cliente
    Dado que un usuario con rol PROFESIONAL tiene sesión iniciada
    Cuando intenta reservar un turno
    Entonces el sistema responde con un error de autorización
    Y no se crea ningún turno
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-02.1 | **Carrera de concurrencia (crítico):** dos clientes reservan el mismo slot en el mismo instante. | Exactamente **una** reserva se confirma; la otra recibe `409 HORARIO_NO_DISPONIBLE`. Garantizado por la restricción de exclusión en base de datos, no solo por código (INV-02). Debe existir un test de concurrencia. |
| EB-02.2 | **Reintento por red inestable:** el cliente envía la misma solicitud dos veces con la misma `Idempotency-Key`. | Se crea **un solo** turno; el segundo intento devuelve el turno ya creado (INV-11). |
| EB-02.3 | El cliente hace doble clic en "Confirmar". | Igual que EB-02.2: sin turnos duplicados. La UI deshabilita el botón al enviar. |
| EB-02.4 | Falla el envío del email tras confirmar la reserva. | La reserva **permanece confirmada**; el email se reintenta vía cola (INV-10). |
| EB-02.5 | Se desactiva el profesional entre la consulta y la reserva. | Se rechaza con error; no se crea el turno (INV-06). |
| EB-02.6 | Cliente intenta reservar a nombre de otro enviando un `cliente_id` ajeno. | Se ignora el parámetro; el cliente siempre se deriva de la sesión (AUT-02). |
| EB-02.7 | La reserva cruza un cambio de día en UTC (ej. 22:00 local = 01:00 UTC del día siguiente). | El turno se valida y se muestra en hora de Buenos Aires; el almacenamiento en UTC no altera la fecha local visible. |

---

## HU-03 — Recibir confirmación de la reserva

**Trazabilidad:** ALC-10, INV-10

> **Como** Cliente,
> **quiero** recibir una confirmación inmediata y por email de mi turno,
> **para** tener la certeza de que quedó reservado y los datos a mano (cuándo, con quién y qué servicio).

### Criterios de aceptación

```gherkin
Característica: Confirmación de reserva

  Escenario: Confirmación en pantalla y por email
    Dado que "Lucía Pérez" reservó "Consulta general" con "Paula Gómez" el 2026-11-03 a las 10:00
    Entonces la pantalla muestra un resumen con servicio, profesional, fecha, hora de inicio y fin, y precio informativo
    Y la hora se muestra en horario de Buenos Aires
    Y se envía un email a "Lucía Pérez" con los mismos datos
    Y se envía una notificación por email a "Paula Gómez"
    Y el email al cliente indica hasta cuándo puede cancelar sin penalidad según la ventana vigente

  Escenario: El envío de email ocurre después de confirmar la reserva
    Dado que el servicio de email no está disponible
    Cuando "Lucía Pérez" confirma una reserva
    Entonces el turno queda CONFIRMADO igualmente
    Y el sistema encola el email para reintento
    Y el cliente igual ve la confirmación en pantalla y en "Mis turnos"

  Escenario: No se envía confirmación si la reserva fue rechazada
    Dado que la reserva falló con "HORARIO_NO_DISPONIBLE"
    Entonces no se envía ningún email de confirmación
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-03.1 | El email del cliente rebota (casilla inválida o llena). | El turno no se afecta; el rebote se registra para soporte. La confirmación sigue visible en "Mis turnos". |
| EB-03.2 | Reintentos de la cola enviarían el mismo email dos veces. | El envío es idempotente por turno y tipo de evento: no se duplican emails. |
| EB-03.3 | El turno se cancela antes de que el email de confirmación salga de la cola. | Se envía la confirmación y luego la cancelación, en ese orden, o se descarta el pendiente; nunca se invierte el orden. |

---

## HU-04 — Consultar mis turnos

**Trazabilidad:** ALC-08, AUT-02, AUT-03

> **Como** Cliente,
> **quiero** ver mis turnos próximos y pasados con su estado,
> **para** recordar cuándo tengo que asistir y decidir si necesito cancelar.

### Criterios de aceptación

```gherkin
Característica: Mis turnos

  Escenario: El cliente ve solo sus propios turnos
    Dado que "Lucía Pérez" tiene 2 turnos y "Juan Díaz" tiene 3 turnos
    Cuando "Lucía Pérez" abre "Mis turnos"
    Entonces ve exactamente sus 2 turnos
    Y no ve ningún turno de "Juan Díaz"

  Escenario: Separación entre próximos e historial
    Dado que "Lucía Pérez" tiene un turno CONFIRMADO futuro y uno COMPLETADO pasado
    Cuando abre "Mis turnos"
    Entonces el turno CONFIRMADO aparece en "Próximos"
    Y el turno COMPLETADO aparece en "Historial"

  Escenario: Indicador de si todavía se puede cancelar
    Dado que "Lucía Pérez" tiene un turno CONFIRMADO que empieza en 5 horas
    Y que la ventana de cancelación es de 2 horas
    Cuando abre "Mis turnos"
    Entonces el turno muestra la acción "Cancelar" habilitada
    Y se indica el límite horario de cancelación

  Escenario: Intento de acceder a un turno ajeno por URL directa
    Dado que "Juan Díaz" tiene un turno con id "T-999"
    Cuando "Lucía Pérez" solicita directamente el detalle de "T-999"
    Entonces el sistema responde 404
    Y no revela que el turno existe
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-04.1 | Cliente sin ningún turno. | Estado vacío con acceso a explorar servicios; no es un error. |
| EB-04.2 | Manipulación del `cliente_id` en la petición. | Se ignora; el filtro usa el ID de la sesión (AUT-02). |
| EB-04.3 | El botón "Cancelar" figura habilitado pero la ventana venció entre la carga y el clic. | El servidor re-evalúa y rechaza con `CANCELACION_FUERA_DE_VENTANA` (ver HU-05). La UI nunca es la autoridad. |

---

## HU-05 — Cancelar un turno propio

**Trazabilidad:** ALC-09, ALC-10, INV-01, INV-07, INV-09, AUT-02, AUT-03

> **Como** Cliente,
> **quiero** cancelar un turno que ya no puedo cumplir,
> **para** liberar el horario y evitar ausentarme sin avisar.

### Criterios de aceptación

```gherkin
Característica: Cancelación de turno por el cliente

  Antecedentes:
    Dado que la ventana mínima de cancelación es de 2 horas
    Y que "Lucía Pérez" tiene un turno CONFIRMADO con "Paula Gómez" el 2026-11-03 a las 10:00

  Escenario: Cancelación dentro de la ventana permitida
    Dado que ahora es 2026-11-03 07:00
    Cuando "Lucía Pérez" cancela el turno
    Entonces el turno pasa a estado CANCELADO_CLIENTE
    Y el slot de 10:00 a 10:30 vuelve a estar disponible para otros clientes
    Y se registra auditoría con actor "Lucía Pérez", estado_anterior CONFIRMADO y estado_nuevo CANCELADO_CLIENTE
    Y se notifica por email a "Lucía Pérez" y a "Paula Gómez"

  Escenario: Cancelación exactamente en el límite de la ventana
    Dado que ahora es 2026-11-03 08:00
    Cuando "Lucía Pérez" cancela el turno
    Entonces la cancelación se acepta porque faltan exactamente 2 horas

  Escenario: Cancelación rechazada por fuera de la ventana
    Dado que ahora es 2026-11-03 08:01
    Cuando "Lucía Pérez" intenta cancelar el turno
    Entonces el sistema responde con el error "CANCELACION_FUERA_DE_VENTANA"
    Y el mensaje indica que el límite era 2026-11-03 08:00
    Y el turno sigue en estado CONFIRMADO

  Escenario: No se puede cancelar un turno que ya comenzó o pasó
    Dado que ahora es 2026-11-03 10:15
    Cuando "Lucía Pérez" intenta cancelar el turno
    Entonces el sistema responde con el error "CANCELACION_FUERA_DE_VENTANA"
    Y el turno permanece sin cambios

  Escenario: No se puede cancelar un turno que ya está cancelado
    Dado que el turno ya está en estado CANCELADO_CLIENTE
    Cuando "Lucía Pérez" intenta cancelarlo nuevamente
    Entonces el sistema responde con el error "TRANSICION_DE_ESTADO_INVALIDA"

  Escenario: La ventana se evalúa con la hora del servidor
    Dado que el reloj del dispositivo de "Lucía Pérez" está adelantado 3 horas
    Y que la hora real del servidor es 2026-11-03 08:30
    Cuando intenta cancelar el turno
    Entonces el sistema rechaza la cancelación con "CANCELACION_FUERA_DE_VENTANA"

  Escenario: Un cliente no puede cancelar el turno de otro
    Dado que el turno "T-999" pertenece a "Juan Díaz"
    Cuando "Lucía Pérez" intenta cancelar "T-999"
    Entonces el sistema responde 404
    Y el turno no se modifica

  Escenario: Cambiar el parámetro de ventana no es retroactivo
    Dado que el administrador cambia la ventana de 2 horas a 24 horas el 2026-11-03 a las 07:00
    Cuando "Lucía Pérez" intenta cancelar a las 07:30
    Entonces se aplica la ventana de 24 horas vigente en ese momento
    Y la cancelación se rechaza
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-05.1 | **Doble cancelación simultánea** (doble clic o dos pestañas). | Una sola transición ocurre; la segunda recibe `TRANSICION_DE_ESTADO_INVALIDA`. No se envían emails duplicados. |
| EB-05.2 | Cancelación y reserva del mismo slot al mismo tiempo. | El slot liberado se vuelve reservable recién tras confirmarse la cancelación (transaccional). No se genera solapamiento. |
| EB-05.3 | Ventana configurada en `0` horas. | El cliente puede cancelar hasta el instante de inicio; el límite sigue siendo inclusivo. |
| EB-05.4 | Falla el email de cancelación. | La cancelación se mantiene; el email se reintenta vía cola (INV-10). |
| EB-05.5 | Turno cuyo profesional fue desactivado. | Si siguiera CONFIRMADO, el cliente puede cancelarlo bajo las mismas reglas; ver HU-10 para el camino del lado del administrador. |

---

# FLUJO 2 — Gestión de agenda y cancelación de turno (Administrador)

## HU-06 — Definir la disponibilidad semanal

**Trazabilidad:** ALC-11, INV-04, §4.2 (`DisponibilidadSemanal`), AUT-01, AUT-02

> **Como** Administrador (o Profesional sobre su propia agenda),
> **quiero** definir los días y franjas horarias en que se atiende,
> **para** que los clientes solo puedan reservar cuando realmente estoy disponible.

### Criterios de aceptación

```gherkin
Característica: Disponibilidad semanal

  Escenario: Definir franjas de trabajo válidas
    Dado que el administrador gestiona la agenda de "Paula Gómez"
    Cuando define martes de 09:00 a 13:00 y martes de 15:00 a 18:00
    Entonces ambas franjas quedan guardadas
    Y los slots de esas franjas aparecen como reservables para los clientes

  Escenario: Franjas solapadas dentro del mismo día son rechazadas
    Dado que "Paula Gómez" tiene martes de 09:00 a 13:00
    Cuando el administrador intenta agregar martes de 12:00 a 15:00
    Entonces el sistema rechaza el cambio con un error de validación
    Y la disponibilidad existente no se modifica

  Escenario: Hora de fin anterior o igual a la de inicio
    Cuando el administrador intenta definir una franja de 13:00 a 09:00
    Entonces el sistema rechaza el cambio por "fin debe ser posterior al inicio"

  Escenario: Reducir la disponibilidad no afecta turnos ya confirmados
    Dado que "Paula Gómez" tiene un turno CONFIRMADO el martes 2026-11-03 a las 12:00
    Cuando el administrador reduce el horario del martes a 09:00-11:00
    Entonces el sistema lista el turno de las 12:00 como afectado
    Y no cancela el turno automáticamente
    Y exige resolverlo explícitamente (HU-08) antes de aplicar la reducción

  Escenario: Un Profesional solo gestiona su propia disponibilidad
    Dado que "Martín Ruiz" tiene rol PROFESIONAL
    Cuando intenta modificar la disponibilidad de "Paula Gómez"
    Entonces el sistema responde con un error de autorización
    Y no se modifica nada

  Escenario: Un Cliente no puede modificar disponibilidad
    Dado que "Lucía Pérez" tiene rol CLIENTE
    Cuando intenta definir una disponibilidad
    Entonces el sistema responde con un error de autorización
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-06.1 | La franja no es múltiplo de la grilla (ej. 09:00–09:45 con grilla de 30 min). | Se rechaza o se informa que el último tramo parcial no generará slots; debe quedar explícito en la UI. |
| EB-06.2 | Franja que cruza medianoche (ej. 22:00–02:00). | Fuera del MVP: se rechaza y se pide dividir en dos días. |
| EB-06.3 | Se elimina toda la disponibilidad de un día. | Permitido solo si no hay turnos CONFIRMADO futuros ese día, o tras resolverlos. |
| EB-06.4 | Duración de un servicio no es múltiplo de la grilla del profesional. | Validación en alta del servicio/asignación (§4.2); no se ofrece el servicio para ese profesional hasta corregirlo. |

---

## HU-07 — Bloquear un rango horario

**Trazabilidad:** ALC-12, INV-02c, INV-09, AUT-02

> **Como** Administrador (o Profesional sobre su propia agenda),
> **quiero** bloquear rangos horarios puntuales (vacaciones, trámites, descansos),
> **para** que nadie pueda reservar turnos en momentos en los que no voy a atender.

### Criterios de aceptación

```gherkin
Característica: Bloqueo de rangos horarios

  Escenario: Bloqueo sobre un rango sin turnos
    Dado que "Paula Gómez" no tiene turnos CONFIRMADO el 2026-11-10 entre 09:00 y 13:00
    Cuando el administrador crea un bloqueo de 09:00 a 13:00 con motivo "Congreso"
    Entonces el bloqueo se guarda
    Y los slots de ese rango dejan de estar disponibles para reservar

  Escenario: Un cliente no puede reservar dentro de un bloqueo
    Dado que existe un bloqueo de "Paula Gómez" el 2026-11-10 de 09:00 a 13:00
    Cuando un cliente intenta reservar a las 10:00 ese día
    Entonces el sistema responde con el error "HORARIO_NO_DISPONIBLE"

  Escenario: Bloqueo que solapa un turno confirmado es rechazado
    Dado que "Paula Gómez" tiene un turno CONFIRMADO el 2026-11-10 de 10:00 a 10:30
    Cuando el administrador intenta crear un bloqueo de 09:00 a 13:00
    Entonces el sistema responde con el error "HORARIO_NO_DISPONIBLE"
    Y lista el turno de las 10:00 como conflicto a resolver
    Y no se crea el bloqueo

  Escenario: Bloqueo luego de resolver los turnos en conflicto
    Dado que el administrador canceló el turno de las 10:00 con motivo "Profesional no disponible"
    Cuando vuelve a crear el bloqueo de 09:00 a 13:00
    Entonces el bloqueo se guarda correctamente

  Escenario: Bloqueo contiguo a un turno no genera conflicto
    Dado que "Paula Gómez" tiene un turno CONFIRMADO de 10:00 a 10:30
    Cuando el administrador crea un bloqueo de 10:30 a 12:00
    Entonces el bloqueo se guarda sin error

  Escenario: Rango inválido
    Cuando el administrador intenta crear un bloqueo con fin anterior al inicio
    Entonces el sistema rechaza la solicitud con un error de validación

  Escenario: Eliminar un bloqueo libera los slots
    Dado que existe un bloqueo de "Paula Gómez" el 2026-11-10 de 09:00 a 13:00
    Cuando el administrador elimina el bloqueo
    Entonces los slots de ese rango vuelven a estar disponibles según la disponibilidad semanal
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-07.1 | **Carrera:** un cliente reserva dentro del rango mientras el administrador crea el bloqueo. | Solo una operación prevalece de forma consistente; nunca coexisten un bloqueo y un turno CONFIRMADO solapados (INV-02c). |
| EB-07.2 | Bloqueo de varios días (vacaciones de 2 semanas). | Permitido como un único rango; la validación de conflictos lista todos los turnos afectados, no solo el primero. |
| EB-07.3 | Bloqueo en el pasado. | Rechazado: no tiene efecto y falsearía el historial. |
| EB-07.4 | Bloqueo creado por un profesional sobre agenda ajena. | Error de autorización (AUT-02). |
| EB-07.5 | Dos bloqueos solapados entre sí. | Se permiten o se fusionan, pero no deben generar slots duplicados ni inconsistentes al calcular disponibilidad. |

---

## HU-08 — Cancelar un turno como administrador

**Trazabilidad:** ALC-14, ALC-10, INV-01 (exención), INV-07, INV-09, AUT-02

> **Como** Administrador,
> **quiero** cancelar un turno de cualquier cliente indicando el motivo,
> **para** resolver imprevistos (ausencia del profesional, error de carga, emergencia) y que el cliente quede informado.

### Criterios de aceptación

```gherkin
Característica: Cancelación de turno por administrador o profesional

  Antecedentes:
    Dado que "Lucía Pérez" tiene un turno CONFIRMADO con "Paula Gómez" el 2026-11-03 a las 10:00

  Escenario: Cancelación con motivo, fuera de la ventana del cliente
    Dado que ahora es 2026-11-03 09:30
    Cuando el administrador cancela el turno con motivo "Profesional con imprevisto"
    Entonces el turno pasa a estado CANCELADO_PROFESIONAL
    Y la ventana de cancelación de 2 horas NO se aplica
    Y se guarda el motivo, el actor y la fecha en UTC
    Y se notifica por email a "Lucía Pérez" incluyendo el motivo
    Y el slot de 10:00 a 10:30 queda disponible nuevamente

  Escenario: El motivo es obligatorio
    Cuando el administrador intenta cancelar el turno sin indicar motivo
    Entonces el sistema rechaza la operación con un error de validación
    Y el turno permanece CONFIRMADO

  Escenario: Un Profesional puede cancelar los turnos de su propia agenda
    Dado que "Paula Gómez" tiene rol PROFESIONAL
    Cuando cancela el turno de "Lucía Pérez" indicando un motivo
    Entonces el turno pasa a CANCELADO_PROFESIONAL

  Escenario: Un Profesional no puede cancelar turnos de otro profesional
    Dado que el turno "T-500" es de "Martín Ruiz"
    Cuando "Paula Gómez" intenta cancelar "T-500"
    Entonces el sistema responde 404
    Y el turno no se modifica

  Escenario: No se puede cancelar un turno en estado terminal
    Dado que el turno está en estado COMPLETADO
    Cuando el administrador intenta cancelarlo
    Entonces el sistema responde con el error "TRANSICION_DE_ESTADO_INVALIDA"

  Escenario: Cancelación masiva de turnos afectados por una ausencia
    Dado que "Paula Gómez" tiene 4 turnos CONFIRMADO el 2026-11-10
    Cuando el administrador cancela los 4 turnos con motivo "Ausencia del profesional"
    Entonces cada turno pasa a CANCELADO_PROFESIONAL con su propio registro de auditoría
    Y cada cliente recibe su propio email
    Y si la cancelación de uno falla, los demás no se revierten
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-08.1 | Cancelar un turno que el cliente ya canceló un instante antes. | Responde `TRANSICION_DE_ESTADO_INVALIDA`; no se envía un segundo email. |
| EB-08.2 | Cancelar un turno cuyo horario ya pasó y no fue marcado. | Se rechaza la cancelación; corresponde marcarlo `COMPLETADO` o `AUSENTE` (HU-09), o corregirlo vía INV-09. |
| EB-08.3 | El cliente no tiene email válido o fue desactivado. | La cancelación se concreta igual; la falla de notificación se registra para seguimiento manual. |
| EB-08.4 | Motivo con solo espacios o con contenido excesivamente largo. | Validación: se rechaza vacío/solo espacios y se limita la longitud. |
| EB-08.5 | El cancelador no es dueño del recurso (IDOR). | `404` y sin cambios (AUT-02, AUT-03). |

---

## HU-09 — Visualizar la agenda y registrar el resultado de los turnos

**Trazabilidad:** ALC-13, ALC-15, ALC-17, INV-07, INV-09, AUT-04

> **Como** Administrador (o Profesional sobre su propia agenda),
> **quiero** ver la agenda del día y de la semana y marcar cada turno como completado o ausente,
> **para** organizar mi jornada y mantener métricas confiables de asistencia.

### Criterios de aceptación

```gherkin
Característica: Agenda y resultado de turnos

  Escenario: Vista de agenda con detalle de cliente
    Dado que "Paula Gómez" tiene 3 turnos CONFIRMADO el 2026-11-03
    Cuando abre su agenda del día
    Entonces ve los 3 turnos ordenados por hora de inicio
    Y para cada turno ve el nombre y los datos de contacto del cliente, el servicio y el estado

  Escenario: Un Profesional solo ve datos de contacto de sus propios clientes
    Dado que "Martín Ruiz" nunca tuvo turnos con "Lucía Pérez"
    Cuando "Martín Ruiz" intenta ver el contacto de "Lucía Pérez"
    Entonces el sistema no muestra sus datos de contacto

  Escenario: El administrador puede ver la agenda de cualquier profesional
    Cuando el administrador selecciona la agenda de "Paula Gómez"
    Entonces ve sus turnos y bloqueos

  Escenario: Marcar un turno como COMPLETADO una vez iniciado
    Dado que ahora es 2026-11-03 10:45
    Y que existe un turno CONFIRMADO de 10:00 a 10:30
    Cuando el profesional lo marca como COMPLETADO
    Entonces el turno pasa a estado COMPLETADO
    Y se registra la transición en la auditoría

  Escenario: Marcar un turno como AUSENTE
    Dado que ahora es 2026-11-03 10:45
    Y que el cliente no asistió al turno de las 10:00
    Cuando el profesional lo marca como AUSENTE
    Entonces el turno pasa a estado AUSENTE
    Y cuenta para la tasa de ausentismo de las métricas

  Escenario: No se puede marcar el resultado antes de que el turno comience
    Dado que ahora es 2026-11-03 09:00
    Cuando el profesional intenta marcar como COMPLETADO el turno de las 10:00
    Entonces el sistema responde con el error "TRANSICION_DE_ESTADO_INVALIDA"
    Y el turno sigue CONFIRMADO

  Escenario: Un turno cancelado no puede marcarse como completado
    Dado que el turno está en estado CANCELADO_CLIENTE
    Cuando el profesional intenta marcarlo COMPLETADO
    Entonces el sistema responde con el error "TRANSICION_DE_ESTADO_INVALIDA"

  Escenario: Las métricas reflejan los estados registrados
    Dado que en el período hay 6 turnos COMPLETADO, 2 CANCELADO_CLIENTE y 2 AUSENTE
    Cuando el profesional consulta las métricas del período
    Entonces ve la tasa de cancelación y la de ausentismo calculadas sobre esos 10 turnos
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-09.1 | **Turnos CONFIRMADO que ya pasaron sin que nadie los marque.** | Pendiente de decisión (PEND-03 de la spec). Hasta resolverlo, aparecen resaltados como "pendientes de resultado" en la agenda. |
| EB-09.2 | Agenda de un día sin turnos. | Se muestra estado vacío con las franjas disponibles y bloqueos; no es un error. |
| EB-09.3 | Marcado erróneo (ej. AUSENTE en vez de COMPLETADO). | Los estados terminales son inmutables; la corrección solo la hace un `ADMIN` con motivo y auditoría (INV-09). |
| EB-09.4 | Dos usuarios marcan el mismo turno a la vez con resultados distintos. | Gana la primera transición; la segunda recibe `TRANSICION_DE_ESTADO_INVALIDA`. |
| EB-09.5 | Rango de fechas enorme en la agenda o métricas. | Se pagina o limita el rango máximo para cumplir los objetivos de rendimiento (RNF-04). |

---

## HU-10 — Desactivar un profesional con turnos futuros

**Trazabilidad:** INV-08, AUT-06, INV-09, ALC-03, ALC-14

> **Como** Administrador,
> **quiero** dar de baja a un profesional sin dejar clientes con turnos huérfanos,
> **para** evitar que alguien se presente a una cita con un profesional que ya no atiende.

### Criterios de aceptación

```gherkin
Característica: Desactivación de profesional

  Escenario: Desactivación bloqueada si hay turnos futuros confirmados
    Dado que "Paula Gómez" tiene 3 turnos CONFIRMADO en fechas futuras
    Cuando el administrador intenta desactivarla
    Entonces el sistema responde con el error "RECURSO_CON_TURNOS_FUTUROS"
    Y muestra la lista de los 3 turnos afectados
    Y "Paula Gómez" sigue activa

  Escenario: Desactivación exitosa tras resolver todos los turnos
    Dado que el administrador canceló los 3 turnos futuros con motivo "Baja del profesional"
    Cuando desactiva a "Paula Gómez"
    Entonces queda inactiva
    Y deja de aparecer en el catálogo y en la consulta de disponibilidad
    Y no puede iniciar sesión
    Y sus turnos históricos se conservan intactos

  Escenario: Desactivación inmediata si no hay turnos futuros
    Dado que "Paula Gómez" solo tiene turnos pasados o cancelados
    Cuando el administrador la desactiva
    Entonces la desactivación se aplica sin bloqueos

  Escenario: Un profesional no puede desactivarse a sí mismo ni a otros
    Dado que "Paula Gómez" tiene rol PROFESIONAL
    Cuando intenta desactivar a otro usuario o a sí misma
    Entonces el sistema responde con un error de autorización
```

### Casos borde y manejo de errores

| # | Caso borde | Comportamiento esperado |
|---|---|---|
| EB-10.1 | **Un cliente reserva con el profesional mientras se lo desactiva.** | La operación es transaccional: o se desactiva sin turnos futuros nuevos, o se rechaza. No quedan turnos huérfanos. |
| EB-10.2 | El profesional desactivado es también un `ADMIN`. | Debe quedar al menos un `ADMIN` activo; no se permite desactivar al último. |
| EB-10.3 | Reactivar a un profesional desactivado. | Posible por un `ADMIN`; recupera su configuración pero no sus turnos cancelados. |
| EB-10.4 | Se desactiva un **servicio** con turnos futuros. | Misma regla y mismo error (INV-08). |

---

# Matriz de trazabilidad

| Historia | Flujo | Reglas de la spec cubiertas |
|---|:-:|---|
| HU-01 Consultar disponibilidad | 1 | ALC-04/05/06, INV-04, INV-06 |
| HU-02 Reservar un turno | 1 | ALC-07, INV-02, INV-02b, INV-02c, INV-03, INV-04, INV-05, INV-06, INV-10, INV-11, AUT-02 |
| HU-03 Confirmación de reserva | 1 | ALC-10, INV-10 |
| HU-04 Mis turnos | 1 | ALC-08, AUT-02, AUT-03 |
| HU-05 Cancelar turno propio | 1 | ALC-09, INV-01, INV-07, INV-09, AUT-02 |
| HU-06 Disponibilidad semanal | 2 | ALC-11, INV-04, AUT-01, AUT-02 |
| HU-07 Bloquear rango horario | 2 | ALC-12, INV-02c, AUT-02 |
| HU-08 Cancelar como administrador | 2 | ALC-14, ALC-10, INV-01 (exención), INV-07, INV-09 |
| HU-09 Agenda y resultado | 2 | ALC-13, ALC-15, ALC-17, INV-07, AUT-04 |
| HU-10 Desactivar profesional | 2 | INV-08, AUT-06, ALC-03 |

### Reglas de la spec críticas y su cobertura

| Regla | Historias que la ejercitan |
|---|---|
| INV-01 Ventana de cancelación | HU-04, HU-05, HU-08 |
| INV-02 No solapamiento | HU-01, HU-02, HU-07 |
| INV-03 Contacto validado | HU-02, HU-03 |
| INV-07 Máquina de estados | HU-05, HU-08, HU-09 |
| INV-08 Desactivación con turnos futuros | HU-06, HU-10 |

### Observaciones para la siguiente fase

1. **PEND-03 sigue abierto** (turnos pasados sin marcar): afecta HU-09 y las métricas; conviene decidirlo antes de `plan.md`.
2. **Escenarios que requieren test de concurrencia real** (no alcanza con unit tests): EB-02.1, EB-05.1/05.2, EB-07.1, EB-09.4 y EB-10.1.
3. **Falta una historia de registro y verificación de email del cliente** (ALC-01, INV-03). La excluí por foco en los dos flujos pedidos, pero HU-02 depende de ella: si querés, la agrego como HU-00.
