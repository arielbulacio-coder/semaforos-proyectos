# Semáforos de proyectos

Aplicación web para docentes que evalúan proyectos en equipo. Muestra cada semana a quién conviene acercarse y, al cierre, sugiere una nota grupal y una individual con la cuenta a la vista. **La nota la decide el docente.**

Funciona en el celular y en la computadora, se puede instalar y sirve sin conexión.

## Qué hace

- **Semana:** semáforo por equipo y por estudiante, con el motivo.
- **Equipo:** historia de cada integrante y nota grupal.
- **Scrum:** roles, sprints, entregas y reparto de los aportes de cada equipo, con la lista de lo que falta.
- **Informes:** general, por equipo o por estudiante, con filtros por comisión, equipo y estudiante. Se imprimen o se guardan en PDF. En la edición de Google también se envían por correo, a mano o solos.
- **Estudiante:** informes, mensaje sugerido y nota individual paso a paso. Registra la decisión y su fundamento.
- **Cierre:** todas las notas en una tabla, con descarga en CSV.
- **GitHub:** cuenta commits sin fusiones ni bots, y PR integrados que aprobó otra persona.
- **Archivos:** trae la planilla «Semáforos de proyectos» (`.xlsx`) y guarda respaldos.
- **IA, optativa:** copia una ficha con códigos, sin nombres ni DNI, y un pedido listo para pegar en el asistente que uses. La versión web no envía nada a ninguna IA.

## Demo

La [aplicación publicada](https://arielbulacio-coder.github.io/semaforos-proyectos/) trae dos cursos inventados, Aplicaciones Móviles y Diseño Web Full Stack, con casos distintos: un equipo al día, uno con el trabajo concentrado, uno que se frena, un abandono y uno atrasado. Los cambios no se guardan. Enlaces directos: [`#/demo/moviles`](https://arielbulacio-coder.github.io/semaforos-proyectos/#/demo/moviles) y [`#/demo/web`](https://arielbulacio-coder.github.io/semaforos-proyectos/#/demo/web).

## Conectarla con los datos reales

La pantalla de inicio puede tener un acceso a cada curso. El panel se abre en Google, con tu cuenta, y lee y guarda en tu planilla privada. La aplicación solo recuerda el enlace, en tu dispositivo: no recibe nombres, DNI ni notas.

1. En la planilla del curso, entrá a **Extensiones › Apps Script › Implementar › Nueva implementación › Aplicación web**, con «Ejecutar como: yo» y «Quién tiene acceso: solo yo».
2. Copiá la dirección que termina en `/exec`.
3. En la aplicación, elegí **Conectar un curso** y pegala.

Si cambiás el código del script, publicá una versión nueva desde **Implementar › Gestionar implementaciones** para que la dirección la use. Si el panel no abre, usá un perfil de Chrome donde solo esté tu cuenta de Google.

## Dos formas de usarla

- **Dentro de Google (recomendada para trabajar en línea).** Una planilla privada tuya reúne todo: lee tu planilla unificada de proyectos, recibe los formularios y abre el panel. No hay que descargar ni subir archivos.
- **Como aplicación web instalable.** Guarda los datos en el dispositivo y funciona sin conexión.

Las dos usan las mismas reglas de cálculo.

## Instalarla en Google

1. Creá una hoja de cálculo nueva en [sheets.new](https://sheets.new). No la compartas: va a tener nombres, DNI y notas.
2. Entrá a **Extensiones › Apps Script**. Reemplazá lo que haya en `Código.gs` por el contenido de [`google/Codigo.txt`](google/Codigo.txt).
3. Tocá **+ › HTML**, escribí `Panel` como nombre y reemplazá su contenido por el de [`google/Panel.html`](google/Panel.html). Guardá.
4. Volvé a la planilla y recargala. Seguí los pasos 1 a 5 del menú **Semáforos**. La primera vez, Google pide que autorices tu propio script.

Para copiar un archivo entero, abrilo en GitHub y usá el botón **Copy raw file**.

**Planilla unificada.** Cada pestaña es una comisión y cada fila, un equipo. Se reconocen estas columnas: `Nro de equipo`, `Integrantes…`, `Mails`, `Nombre App`, `Link de repositorio…`, `Trello` o `tablero`, `Padlet` y `Link de producción…`. Volver a traerla suma lo nuevo y no borra ni pisa lo que cargaste. No pongas DNI ni notas en ella si la comparten los estudiantes.

**Más de una materia.** Usá una planilla por materia: cada una tiene su calendario, sus comisiones, sus formularios y sus entregas, y una misma persona puede estar en un equipo distinto en cada una. Con la primera instalada, elegí **Archivo › Hacer una copia** antes de cargar datos. En la copia hay que autorizar el script y volver a cargar las claves. El paso 1 del menú pregunta el nombre de la materia. Todas comparten el cupo diario de correos de tu cuenta.

**Lista del curso.** Pegá en el panel, en Cargar, las columnas comisión, apellido, nombre, DNI y correo. Con ella se arman los formularios.

**Formularios.** Las listas ya traen los nombres, y las ve quien tenga el enlace.

| Formulario | Quién lo completa | Cuándo |
|---|---|---|
| Alta del equipo, de 4 a 6 integrantes: nombre y resumen de la aplicación, integrantes, usuarios de GitHub, repositorio y tablero Kanban | Scrum Master | Una vez, y cuando algo cambie |
| Entregas del equipo: enlaces | Scrum Master | En cada entrega |
| Planilla del Scrum Master: cumplimiento del equipo, planificación y cierre de sprints | Scrum Master | Cada semana |
| Aviso al docente: alguien abandonó o no participa | Scrum Master o, si es quien falta, Product Owner | Cuando haga falta |
| Avance semanal: qué hice, qué voy a hacer, qué me traba | Todos | Cada semana |
| Evaluación 360 final | Todos | Al cierre |

Una respuesta enviada antes del lunes a las 6 cuenta para la semana que terminó. Compartí los enlaces la primera vez; después, cada informe trae los que le tocan a cada persona, con su nombre o su equipo ya elegido.

**Avisos por integrantes que no participan.** El aviso llega por correo en el momento y queda en el panel. No aparece en los informes de los estudiantes. El docente habla con la persona, anota qué hizo y elige un estado. Con «Baja confirmada», esa persona deja de contar en las metas del equipo y no recibe más informes, pero sus datos se conservan. Además, el resumen del lunes señala a quienes llevan dos semanas sin avance ni aportes.

**Entregables.** Equipo Scrum completo y repositorio de GitHub (semana 2), tablero Kanban (3), requerimientos y prototipos (5), modelo de datos (6), demo del primer parcial (8), pruebas realizadas (11), descarga o producción, registro de uso de IA, y video y presentación final (13). Se cambian en la pestaña `Entregas`: borrá una fila o modificá su semana. Después, actualizá los formularios.

**Descuentos por incumplimientos.** En la edición de Google están activos. Se cambian o se apagan en **Ajustes**.

| Incumplimiento | A quién | Descuento inicial |
|---|---|---|
| Avance semanal sin responder | Cada estudiante | 0,10 por semana. Se tolera uno |
| Planilla del Scrum Master sin responder | Scrum Master | 0,10 por semana |
| Evaluación 360 sin responder | Cada estudiante | 0,50 |
| Entrega fuera de término | Equipo | 0,10 por semana, hasta 0,30 por entrega |
| Entrega sin presentar o con un enlace que no abre | Equipo | 0,50 mientras falte |

El tope es de 1,50 para el equipo y 1,50 para cada estudiante. El descuento del equipo se resta de la nota grupal; el individual, de la nota individual sugerida. El docente puede marcar un caso como justificado y entonces no descuenta. El motivo no se guarda. Los informes semanales avisan los incumplimientos, para que cada persona pueda responder a tiempo. Los valores son un punto de partida, sin validar: acordalos con el curso y publicalos antes de empezar. Los repositorios privados necesitan que el docente tenga acceso y una clave de GitHub que pueda leerlos; sin eso figuran como enlaces que no abren.

**Pestaña `Unificada`.** Una fila por estudiante: apellido, nombre, DNI, mail, usuario de GitHub, comisión, equipo, nombre y resumen de la aplicación, rol y enlaces. Se arma sola: no la edites a mano.

**Scrum.** Es obligatorio: Scrum Master y Product Owner distintos, Product Backlog, sprints de dos semanas con objetivo, incremento aceptado por el Product Owner y una mejora por retrospectiva. El porcentaje de cumplimiento no cambia ninguna nota por su cuenta.

**Evaluación 360.** Se crea al final, desde Cargar › Planilla, cuando los equipos ya no cambian. El panel muestra cuántas personas respondieron y permite mandarles el enlace a las que faltan.

**Planilla unificada.** La pestaña `Unificada` se arma sola con la lista del curso y con lo que cargan los líderes. No se edita a mano: se vuelve a escribir en cada actualización.

**Informes a pedido.** En Informes se filtra por comisión, equipo o estudiante. El informe filtrado se puede enviar a los propios estudiantes, a otra lista de correos o al correo del docente. Hay dos versiones: la completa, con semáforos y notas, y la de estudiantes, sin ellos. El servidor no envía la completa a un correo que figure en el curso como de un estudiante. Lo que no entra en el cupo diario queda en espera y sale después.

**Informes automáticos.** Cada lunes se leen los formularios y los repositorios, se controlan los enlaces y se redactan los informes. **Empiezan en modo de prueba:** solo el docente los ve, hasta que los active en el panel. Una cuenta personal de Google envía unos 100 correos por día; los que no entran salen al día siguiente. El curso tiene que saber que recibirá informes automáticos y qué datos usan. En la misma pantalla se elige si sale el informe individual, el grupal o ambos, cada una o dos semanas, y qué docentes reciben el general.

**Claude, optativo.** Con una clave de la API, Claude redacta el comentario de cada equipo y de cada persona. Recibe códigos, aportes y los textos del avance semanal, de los que se quitan nombres, DNI, correos y usuarios del curso. Un control descarta los textos que mencionan notas, a otra persona o un número que no está en los datos. Los controles reducen errores, no los eliminan. Sin clave, o si Claude no responde, el informe sale solo con los datos. El uso de la API se paga aparte: poné un límite de gasto.

**En el celular.** Conectá el curso como se explica arriba y abrilo desde la aplicación.

## Publicar la versión web

1. En el repositorio, entrá a **Settings › Pages**.
2. En **Branch**, elegí `main` y `/ (root)`. Guardá.
3. En unos minutos aparece la dirección, con la forma `https://USUARIO.github.io/REPOSITORIO/`.

No hay que compilar nada ni instalar dependencias.

## Privacidad

- En la versión web, los datos quedan solo en el dispositivo. En la de Google, quedan en tu planilla. No hay otro servidor ni estadísticas de uso. Si cargás una clave de Claude, los datos descriptos arriba van a esa API.
- Cada estudiante se identifica con apellido, nombre y DNI. La aplicación le asigna además un código, que une los formularios, la planilla y las fichas para IA.
- En la versión web los datos no están cifrados: usá un dispositivo propio, con clave, y seguí las normas de protección de datos de tu institución.
- El respaldo y el archivo de notas incluyen nombres, DNI y notas. Guardalos en un lugar privado.
- En la versión web, la clave de GitHub se usa mientras la aplicación está abierta y no se guarda. En la de Google, las claves quedan en las propiedades del script: las puede ver quien edite la planilla o el script.
- **No subas respaldos ni planillas con datos reales a este repositorio.** Los nombres, DNI y correos de la demo y de `datos/ejemplo.json`, que se usa en las pruebas, son inventados.

## Cómo se calcula

| Resultado | Regla inicial |
|---|---|
| Verde | 80 % o más de la meta acumulada, sin alertas |
| Rojo | Menos del 50 %, o dos semanas seguidas sin aportes |
| Amarillo | Situación intermedia, una semana sin aportes, un bloqueo, un informe pendiente o una alerta de liderazgo |
| Pendiente | No se pudieron revisar los aportes |
| Nota grupal | Técnica (4) + colaboración (2,5) + gestión (2) + reflexión (0,5) + defensa (1) |
| Nota individual | Nota grupal × factor de 0,40 a 1,05 |
| Factor | Pares 40 %, contribución 30 %, esfuerzo 20 % y liderazgo 10 % |

Las metas, los umbrales y los pesos se cambian en **Ajustes**. Son valores de ejemplo: no están validados en cursos reales.

## Límites

- Está pensada para cursos donde todas las personas programan. Los commits indican actividad, no calidad.
- Los estudiantes no entran a la aplicación. Sus respuestas llegan desde un formulario, a través de la planilla, o las carga el docente.
- Cada dispositivo tiene sus propios datos. Para pasar de uno a otro se usa un respaldo.
- Sin clave, GitHub admite pocas consultas por hora. Con muchos equipos hace falta una clave de solo lectura.

## Para quien quiera modificarla

| Archivo | Contenido |
|---|---|
| `js/motor.js` | Reglas de cálculo |
| `js/scrum.js` | Scrum, entregas, reparto e informe semanal |
| `js/informe.js` | Informes detallados por estudiante, equipo y comisión |
| `js/app.js` | Pantallas y acciones |
| `js/tablas.js` | Pestañas, validación y conversión de datos |
| `js/demo.js` | Cursos inventados de la demo |
| `js/cursos.js` | Enlaces a los paneles de Google |
| `js/datos.js` | Guardado, importación y respaldos |
| `js/unificada.js` | Lector de la planilla unificada |
| `js/nube.js` | Conexión del panel con la planilla de Google |
| `google/servidor.js`, `formularios.js`, `informes.js` | Funciones que corren en Google |
| `js/xlsx.js` | Lector de planillas |
| `js/github.js` | Consulta de repositorios |
| `sw.js` | Uso sin conexión. **Subí `VERSION` al publicar cambios** |

Después de cambiar algo, ejecutá `npm run google` para volver a armar `google/Codigo.txt` y `google/Panel.html`. No edites esos dos a mano.

Pruebas, con Node 20 o posterior: `npm test`. Comparan el motor con los resultados de la planilla.
