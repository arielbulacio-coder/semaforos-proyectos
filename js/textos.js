/** Mensajes para estudiantes, sin colores, notas ni datos de terceros. Pedidos para un asistente de IA, sin nombres ni DNI. */
export function mensaje(motivo, nombre = '') {
  const t = /bloqueo/i.test(motivo) ? 'Vi que marcaste un bloqueo. ¿Me contás qué probaste hasta ahora? Buscamos un momento para verlo.'
    : /informe/i.test(motivo) ? 'No encontré tu informe de la semana. Si lo enviaste, avisame. Si no pudiste, contame qué pasó.'
    : /acceso|datos/i.test(motivo) ? 'No pude abrir el repositorio o me falta un dato para ver tu avance. ¿Podés revisar los permisos y tu usuario?'
    : /meta/i.test(motivo) ? 'Veo avances tuyos, aunque vienen por debajo de lo que acordamos. ¿Cómo lo ves? ¿Hay algo que te esté frenando?'
    : /sin aportes/i.test(motivo) ? 'No veo avances tuyos en el último tiempo y quería saber cómo estás. Si algo te traba, lo vemos. Si hiciste algo que no quedó registrado, contame y lo sumamos.'
    : /al día/i.test(motivo) ? 'Quería contarte que venís al día con el proyecto. ¿Hay algo en lo que te gustaría avanzar o que quieras revisar?'
    : 'Quería saber cómo venís con el proyecto y cómo se están organizando en el equipo. ¿Lo charlamos esta semana?';
  return `Hola${nombre ? ', ' + nombre : ''}:\n\n${t}\n\nSaludos`;
}
const reglas = 'No supongas causas personales. No propongas ni opines sobre la nota. Usá solo los códigos.';
export const pedidoIndividual = f => `Esta es la ficha de un estudiante, sin nombre, DNI ni correo.\n\n${f}\n\nPrepará una entrevista de diez minutos:\n1. Resumí en tres líneas qué muestran los datos.\n2. Decime qué no puede saberse con ellos.\n3. Proponé cuatro preguntas abiertas, de la más general a la más específica.\n4. Si hay un bloqueo, sugerí un primer paso para destrabarlo.\n${reglas}`;
export const pedidoGrupal = f => `Esta es la ficha de un equipo de proyecto.\n\n${f}\n\n1. Describí cómo se reparte el trabajo según los datos.\n2. Señalá qué habría que comprobar en el repositorio.\n3. Proponé una agenda de veinte minutos para reunirme con el equipo, con un acuerdo concreto al final.\n${reglas}`;
