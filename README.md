# Semáforos de proyectos

Aplicación web para docentes que evalúan proyectos en equipo. Muestra cada semana a quién conviene acercarse y, al cierre, sugiere una nota grupal y una individual con la cuenta a la vista. **La nota la decide el docente.**

Funciona en el celular y en la computadora, se puede instalar y sirve sin conexión.

## Qué hace

- **Semana:** semáforo por equipo y por estudiante, con el motivo.
- **Equipo:** historia de cada integrante y nota grupal.
- **Estudiante:** informes, mensaje sugerido y nota individual paso a paso. Registra la decisión y su fundamento.
- **Cierre:** todas las notas en una tabla, con descarga en CSV.
- **GitHub:** cuenta commits sin fusiones ni bots, y PR integrados que aprobó otra persona.
- **Archivos:** trae la planilla «Semáforos de proyectos» (`.xlsx`) y guarda respaldos.
- **IA, optativa:** copia una ficha con códigos, sin nombres ni DNI, y un pedido listo para pegar en el asistente que uses. La aplicación no envía nada a ninguna IA.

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

**Formularios.** El de «Tus datos» pide apellido, nombre, DNI y usuario de GitHub. Los otros tres son el informe semanal, la evaluación de liderazgo y la evaluación 360. Las listas muestran los nombres del curso a quien tenga el enlace.

**En el celular.** En Apps Script, elegí **Implementar › Nueva implementación › Aplicación web**, con «Ejecutar como: yo» y «Quién tiene acceso: solo yo».

## Publicar la versión web

1. En el repositorio, entrá a **Settings › Pages**.
2. En **Branch**, elegí `main` y `/ (root)`. Guardá.
3. En unos minutos aparece la dirección, con la forma `https://USUARIO.github.io/REPOSITORIO/`.

No hay que compilar nada ni instalar dependencias.

## Privacidad

- En la versión web, los datos quedan solo en el dispositivo. En la de Google, quedan en tu planilla. No hay otro servidor ni estadísticas de uso.
- Cada estudiante se identifica con apellido, nombre y DNI. La aplicación le asigna además un código, que une los formularios, la planilla y las fichas para IA.
- En la versión web los datos no están cifrados: usá un dispositivo propio, con clave, y seguí las normas de protección de datos de tu institución.
- El respaldo y el archivo de notas incluyen nombres, DNI y notas. Guardalos en un lugar privado.
- La clave de GitHub, si hace falta, se usa mientras la aplicación está abierta y no se guarda.
- **No subas respaldos ni planillas con datos reales a este repositorio.** El único archivo de datos incluido, `datos/ejemplo.json`, es ficticio: los nombres son inventados y los DNI van del 1 al 23.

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
| `js/app.js` | Pantallas y acciones |
| `js/tablas.js` | Pestañas, validación y conversión de datos |
| `js/datos.js` | Guardado, importación y respaldos |
| `js/unificada.js` | Lector de la planilla unificada |
| `js/nube.js` | Conexión del panel con la planilla de Google |
| `google/servidor.js` | Funciones que corren en Google |
| `js/xlsx.js` | Lector de planillas |
| `js/github.js` | Consulta de repositorios |
| `sw.js` | Uso sin conexión. **Subí `VERSION` al publicar cambios** |

Después de cambiar algo, ejecutá `npm run google` para volver a armar `google/Codigo.txt` y `google/Panel.html`. No edites esos dos a mano.

Pruebas, con Node 20 o posterior: `npm test`. Comparan el motor con los resultados de la planilla.
