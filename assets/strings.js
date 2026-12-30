// Every word the site and the app show, and how times and durations are written.
// No DOM and no state: each formatter is told the language.

// Clock times are El Paso's, whatever the phone is set to.
export const TZ = 'America/Denver';

export const T = {
  es: {
    title: 'Cuál puente: tiempos de espera Juárez–El Paso, ahorita',
    lead: 'Ahorita, cruza por',
    looking: 'Buscando el mejor puente',
    lane: { car: 'en carril general', ready: 'en Ready Lane', sentri: 'en SENTRI', walk: 'a pie' },
    line: (lane) => `de fila ${lane}`,
    inLine: 'de fila',
    plusDrive: (m) => `de fila, más unos ${dur(m, 'es')} de camino`,
    seeOthers: 'Los otros puentes',
    hintSetShort: 'Camino aproximado',
    factTrend: 'Última hora',
    trendShort: (d) => (d >= 5 ? `Subió ${dur(d, 'es')}` : d <= -5 ? `Bajó ${dur(-d, 'es')}` : 'Sin cambio'),
    noLine: 'Sin fila',
    drive: (m) => `Más unos ${dur(m, 'es')} de camino`,
    trendUp: (d) => `Subiendo: ${dur(d, 'es')} más que hace una hora`,
    trendDown: (d) => `Bajando: ${dur(d, 'es')} menos que hace una hora`,
    trendFlat: 'Estable desde hace una hora',
    fresh: (time) => `Actualizado a las ${time}. Tiempos estimados, no garantizados.`,
    old: (time, age) => `Ojo: la última lectura es de las ${time}, hace ${age}.`,
    sample: (day, time) => `Datos de muestra del ${day}, ${time}.`,
    noneLead: 'Ahorita no hay',
    noneName: 'Sin lectura',
    noneWait: (lane) => `CBP no reporta filas abiertas ${lane}.`,
    failLead: 'No pudimos leer los tiempos de CBP',
    failName: 'Sin conexión',
    failWait: 'Lo intentamos de nuevo en un minuto.',
    modes: '¿Cómo cruzas?',
    mode: { car: 'Carril general', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'A pie' },
    modeSub: { car: 'En carro, con pasaporte o visa', ready: 'En carro, con tarjeta con chip', sentri: 'En carro, con membresía SENTRI', walk: 'Cruzo caminando' },
    step: (n) => `Pregunta ${n} de 2`,
    remember: 'Lo recordamos para la próxima vez. Lo puedes cambiar cuando quieras.',
    originSub: 'Así contamos también el camino al puente.',
    zones: 'O elige una zona de Juárez',
    skip: 'Saltar por ahora',
    noOrigin: 'Sin punto de partida',
    privacy: 'Tu ubicación se queda en tu teléfono. No la guardamos.',
    cancel: 'Cancelar',
    inApp: 'Avísame cuando baje, en la app',
    cams: 'Ver la fila en vivo',
    // The bridge someone keeps.
    mineLead: 'Tu puente',
    mineSet: 'Este es mi puente',
    mineUnset: 'Es tu puente. Quitar',
    mineFaster: (name, saves) => `${name}: ${dur(saves, 'es')} menos`,
    mineShut: (name, state) => `Tu puente, ${name}: ${{ closed: 'carril cerrado', na: 'no tiene este carril' }[state] || 'sin lectura'}`,
    from: (name) => `Desde ${name}`,
    fromGeo: 'Desde mi ubicación',
    fromAny: 'Punto de partida',
    others: 'Los otros puentes',
    parts: (w, d) => `${w} de fila, ${d} de camino`,
    estimate: 'Tiempos estimados, no garantizados.',
    state: { closed: 'Cerrado', na: 'No aplica', pending: 'Sin lectura' },
    today: (name) => `${name} hoy`,
    todaySub: (lane, time) => `La fila ${lane} desde las ${time}`,
    chartAlt: (a, b) => `La fila pasó de ${dur(a, 'es')} a ${dur(b, 'es')}`,
    chartEmpty: 'La gráfica de hoy aparece cuando haya unas horas de lecturas.',
    factWait: 'Fila',
    factHeld: 'Última lectura',
    factLanes: 'Carriles abiertos',
    factToll: 'Peaje en Juárez',
    tollFree: 'Gratis',
    tollPesos: (n) => `${n} pesos`,
    tollShort: (n) => (n ? `Peaje $${n}` : 'Sin peaje'),
    factUsual: 'Lo normal a esta hora',
    factEases: 'Suele bajar',
    easesAt: (hour, wait) => `como a las ${hour} (${wait})`,
    usualKey: { wk: 'Línea tenue: un día entre semana normal.', sat: 'Línea tenue: un sábado normal.', sun: 'Línea tenue: un domingo normal.' },
    noticeEs: 'Aviso de CBP',
    noticeAuto: 'Traducción automática. El aviso original, en inglés:',
    factHours: 'Horario',
    factNotice: 'Aviso de CBP, en inglés',
    hours24: '24 horas',
    otherLanes: 'Con otro carril',
    origins: '¿De dónde sales?',
    geo: 'Usar mi ubicación',
    hintGeoFail: 'No pudimos ver tu ubicación. Elige una zona.',
    share: 'Compartir',
    shareText: (name, wait, lane) => `Ahorita: ${name}, ${wait} ${lane}.`,
    copied: 'Copiado. Pégalo donde quieras.',
    // What a shared link shows in a chat, and the page behind it.
    cardTitle: (name, wait, lane, time) => `${name}, ${wait} ${lane}, a las ${time}`,
    cardPlain: 'El mejor puente para cruzar a El Paso, ahorita',
    cardAbout: 'Ábrelo para ver cómo va ahorita.',
    cardTag: 'El mejor puente, ahorita.',
    cardOpen: 'Ver cómo va ahorita',
    install: 'Agregar a inicio',
    iosHint: 'En iPhone: toca Compartir en Safari y luego "Agregar a inicio".',
    min: 'min',
    h: 'h',
    source: 'Tiempos de espera de U.S. Customs and Border Protection para cruzar de Juárez a El Paso. Son estimados, cambian rápido y no están garantizados. El tiempo de camino también es un estimado. Confirma antes de salir. Cuálpuente no es parte de CBP ni de ningún gobierno.',
    langLabel: 'Idioma',
    // The app only.
    back: 'Atrás',
    sayAnswer: (name) => `Ahorita, cruza por ${name}.`,
    sayMine: (name) => `Tu puente, ${name}.`,
    sayWait: (wait, drive) => `${wait} de fila${drive ? `, más unos ${drive} de camino` : ''}.`,
    sayNoLine: (drive) => `Sin fila${drive ? `, más unos ${drive} de camino` : ''}.`,
    sayFresh: (time) => `Actualizado a las ${time}.`,
    // Widgets.
    widgetFresh: (time) => `Actualizado ${time}`,
    widgetOld: (when) => `Lectura vieja: ${when}`,
    widgetOldShort: 'Vieja',
    widgetOpen: 'Abre la app para ver tu puente.',
    widgetSame: 'Igual que en la app',
    // Alerts.
    alertAsk: 'Avísame cuando baje',
    alertTitle: 'Avísame cuando baje de…',
    alertOther: 'Otro tiempo',
    alertSet: (wait) => `Avísame abajo de ${wait}`,
    alertNow: (wait) => `Ahorita: ${wait}`,
    alertWhen: 'Te avisamos cuando CBP publique una lectura nueva, normalmente dentro de la hora.',
    alertOnce: 'Es un solo aviso. Si no baja en 12 horas, se quita solo.',
    alertPermission: 'Tu teléfono te va a pedir permiso para mandarte notificaciones. Solo las usamos para tus avisos.',
    alertDenied: 'Las notificaciones de cuálpuente están apagadas. Para recibir avisos, préndelas en los ajustes de tu teléfono.',
    alertSettings: 'Abrir ajustes',
    alertFail: 'No pudimos guardar el aviso. Inténtalo de nuevo en un momento.',
    alertRemoveFail: 'No pudimos quitar el aviso. Inténtalo de nuevo en un momento.',
    alertHave: 'Ya tienes un aviso',
    alertReplace: (name, wait) => `Es para ${name}, abajo de ${wait}. ¿Lo cambiamos por este?`,
    alertChange: 'Cambiar',
    alerts: 'Tus avisos',
    alertsNone: 'No tienes avisos. Pon uno desde la página de un puente.',
    alertBelow: (wait) => `Abajo de ${wait}`,
    alertUntil: (time) => `Hasta las ${time}`,
    alertAlready: 'La fila ya está así de corta. El aviso te llega en unos minutos.',
    alertMine: (wait) => `Tu aviso: abajo de ${wait}`,
    alertRemove: 'Quitar aviso',
    pushFell: (name, wait) => `${name} bajó a ${wait}`,
    pushIs: (name, wait) => `${name} está en ${wait}`,
    pushNoLine: (name) => `${name} está sin fila`,
    pushBody: (lane, time) => `${lane}, actualizado a las ${time}.`,
    // About. The questions are the site's own; a test keeps them the same.
    about: 'Acerca de cuálpuente',
    questions: [
      ['¿De dónde salen los tiempos?', 'De CBP, la aduana de Estados Unidos, que publica su estimado de espera en cada puente más o menos cada hora. El camino al puente se calcula con datos de tráfico de TomTom; si usas tu ubicación, es un cálculo aproximado nuestro. Son estimados, no garantías.'],
      ['¿Qué es el Ready Lane?', 'Un carril para quienes llevan un documento con chip RFID, como la passport card, la visa láser reciente o la tarjeta de residente nueva. Todos los adultos del carro necesitan uno.'],
      ['¿Y para cruzar de El Paso a Juárez?', 'Todavía no hay una fuente pública y confiable de esos tiempos, así que por ahora sólo mostramos el cruce hacia El Paso.'],
    ],
    sourceLink: 'Ver los tiempos en la página de CBP',
    privacyAlerts: 'Si pones un aviso, guardamos el aviso y la clave que nos permite mandártelo. Se borran a más tardar un día después de que termina.',
    feedback: '¿Qué le falta? Cuéntanos',
    feedbackSubject: 'Idea para cuálpuente',
    privacyPolicy: 'Política de privacidad',
    terms: 'Términos de uso',
  },
  en: {
    title: 'Which bridge? Juárez to El Paso border wait times, right now',
    lead: 'Right now, take',
    looking: 'Finding the best bridge',
    lane: { car: 'in the general lanes', ready: 'in the Ready Lane', sentri: 'in SENTRI', walk: 'on foot' },
    line: (lane) => `in line ${lane}`,
    inLine: 'in line',
    plusDrive: (m) => `in line, plus about ${dur(m, 'en')} to get there`,
    seeOthers: 'The other bridges',
    hintSetShort: 'Approximate drive',
    factTrend: 'Past hour',
    trendShort: (d) => (d >= 5 ? `Up ${dur(d, 'en')}` : d <= -5 ? `Down ${dur(-d, 'en')}` : 'No change'),
    noLine: 'No line',
    drive: (m) => `Plus about ${dur(m, 'en')} to get there`,
    trendUp: (d) => `Growing: ${dur(d, 'en')} longer than an hour ago`,
    trendDown: (d) => `Shrinking: ${dur(d, 'en')} shorter than an hour ago`,
    trendFlat: 'Steady for the past hour',
    fresh: (time) => `Updated at ${time}. Estimated times, not guaranteed.`,
    old: (time, age) => `Heads up: the last reading is from ${time}, ${age} ago.`,
    sample: (day, time) => `Sample data from ${day}, ${time}.`,
    noneLead: 'Right now there is',
    noneName: 'No reading',
    noneWait: (lane) => `CBP is not reporting any open lines ${lane}.`,
    failLead: "We couldn't read CBP's wait times",
    failName: 'Offline',
    failWait: 'Trying again in a minute.',
    modes: 'How are you crossing?',
    mode: { car: 'General lanes', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'On foot' },
    modeSub: { car: 'By car, with a passport or visa', ready: 'By car, with a chip-enabled card', sentri: 'By car, with a SENTRI membership', walk: 'Walking across' },
    step: (n) => `Question ${n} of 2`,
    remember: "We'll remember it for next time. You can change it whenever you like.",
    originSub: 'So we can count the drive to the bridge too.',
    zones: 'Or pick an area of Juárez',
    skip: 'Skip for now',
    noOrigin: 'No starting point',
    privacy: "Your location stays on your phone. We don't store it.",
    cancel: 'Cancel',
    inApp: 'Tell me when it drops, in the app',
    cams: 'See the line live',
    mineLead: 'Your bridge',
    mineSet: 'This is my bridge',
    mineUnset: 'This is your bridge. Remove',
    mineFaster: (name, saves) => `${name}: ${dur(saves, 'en')} less`,
    mineShut: (name, state) => `Your bridge, ${name}: ${{ closed: 'lane closed', na: "doesn't have this lane" }[state] || 'no reading'}`,
    from: (name) => `From ${name}`,
    fromGeo: 'From my location',
    fromAny: 'Starting point',
    others: 'The other bridges',
    parts: (w, d) => `${w} in line, ${d} driving`,
    estimate: 'Estimated times, not guaranteed.',
    state: { closed: 'Closed', na: 'Not offered', pending: 'No reading' },
    today: (name) => `${name} today`,
    todaySub: (lane, time) => `The line ${lane} since ${time}`,
    chartAlt: (a, b) => `The line went from ${dur(a, 'en')} to ${dur(b, 'en')}`,
    chartEmpty: "Today's chart appears once there are a few hours of readings.",
    factWait: 'Line',
    factHeld: 'Last reading',
    factLanes: 'Lanes open',
    factToll: 'Toll in Juárez',
    tollFree: 'Free',
    tollPesos: (n) => `${n} pesos`,
    tollShort: (n) => (n ? `Toll $${n}` : 'No toll'),
    factUsual: 'Usual at this hour',
    factEases: 'Usually eases',
    easesAt: (hour, wait) => `around ${hour} (${wait})`,
    usualKey: { wk: 'Faint line: a typical weekday.', sat: 'Faint line: a typical Saturday.', sun: 'Faint line: a typical Sunday.' },
    factHours: 'Hours',
    factNotice: 'CBP notice',
    hours24: '24 hours',
    otherLanes: 'By another lane',
    origins: 'Where are you leaving from?',
    geo: 'Use my location',
    hintGeoFail: "We couldn't see your location. Pick an area.",
    share: 'Share',
    shareText: (name, wait, lane) => `Right now: ${name}, ${wait} ${lane}.`,
    copied: 'Copied. Paste it anywhere.',
    cardTitle: (name, wait, lane, time) => `${name}, ${wait} ${lane}, at ${time}`,
    cardPlain: 'The best bridge into El Paso, right now',
    cardAbout: 'Open it to see the line now.',
    cardTag: 'The best bridge, right now.',
    cardOpen: 'See the line now',
    install: 'Add to Home Screen',
    iosHint: 'On iPhone: tap Share in Safari, then "Add to Home Screen".',
    min: 'min',
    h: 'h',
    source: 'Wait times from U.S. Customs and Border Protection for crossing from Juárez into El Paso. They are estimates, change quickly and are not guaranteed. Drive time is an estimate too. Check before you leave. Cuálpuente is not part of CBP or any government.',
    langLabel: 'Language',
    // The app only.
    back: 'Back',
    sayAnswer: (name) => `Right now, take ${name}.`,
    sayMine: (name) => `Your bridge, ${name}.`,
    sayWait: (wait, drive) => `${wait} in line${drive ? `, plus about ${drive} to get there` : ''}.`,
    sayNoLine: (drive) => `No line${drive ? `, plus about ${drive} to get there` : ''}.`,
    sayFresh: (time) => `Updated at ${time}.`,
    // Widgets.
    widgetFresh: (time) => `Updated ${time}`,
    widgetOld: (when) => `Old reading: ${when}`,
    widgetOldShort: 'Old',
    widgetOpen: 'Open the app to see your bridge.',
    widgetSame: 'Same as the app',
    // Alerts.
    alertAsk: 'Tell me when it drops',
    alertTitle: 'Tell me when it drops below…',
    alertOther: 'Another time',
    alertSet: (wait) => `Tell me below ${wait}`,
    alertNow: (wait) => `Right now: ${wait}`,
    alertWhen: "We'll tell you when CBP publishes a new reading, usually within the hour.",
    alertOnce: "It's a single alert. If the line doesn't drop in 12 hours, it goes away on its own.",
    alertPermission: 'Your phone will ask to let us send you notifications. We only use them for your alerts.',
    alertDenied: "Notifications for cuálpuente are off. To get alerts, turn them on in your phone's settings.",
    alertSettings: 'Open settings',
    alertFail: "We couldn't save the alert. Try again in a moment.",
    alertRemoveFail: "We couldn't remove the alert. Try again in a moment.",
    alertHave: 'You already have an alert',
    alertReplace: (name, wait) => `It's for ${name}, below ${wait}. Replace it with this one?`,
    alertChange: 'Replace',
    alerts: 'Your alerts',
    alertsNone: "You don't have any alerts. Set one from a bridge's page.",
    alertBelow: (wait) => `Below ${wait}`,
    alertUntil: (time) => `Until ${time}`,
    alertAlready: 'The line is already that short. Your alert will arrive in a few minutes.',
    alertMine: (wait) => `Your alert: below ${wait}`,
    alertRemove: 'Remove alert',
    pushFell: (name, wait) => `${name} dropped to ${wait}`,
    pushIs: (name, wait) => `${name} is at ${wait}`,
    pushNoLine: (name) => `${name} has no line`,
    pushBody: (lane, time) => `${lane}, updated at ${time}.`,
    // About. The questions are the site's own; a test keeps them the same.
    about: 'About cuálpuente',
    questions: [
      ['Where do the times come from?', 'From CBP, U.S. Customs and Border Protection, which posts its estimated wait at each bridge about once an hour. The drive to the bridge uses TomTom traffic data; if you use your location, it is our own rough estimate. These are estimates, not guarantees.'],
      ['What is the Ready Lane?', 'A lane for travelers carrying an RFID-enabled document, such as a U.S. passport card, a recent border crossing card or a newer green card. Every adult in the car needs one.'],
      ['What about crossing from El Paso to Juárez?', 'There is no reliable public source for those waits yet, so for now we only cover the crossing into El Paso.'],
    ],
    sourceLink: "See the times on CBP's page",
    privacyAlerts: 'If you set an alert, we store the alert and the key that lets us send it to you. Both are deleted within a day after it ends.',
    feedback: "What's missing? Tell us",
    feedbackSubject: 'Idea for cuálpuente',
    privacyPolicy: 'Privacy policy',
    terms: 'Terms of use',
  },
};

const locale = (lang) => (lang === 'es' ? 'es-MX' : 'en-US');

// Making a formatter is slow and using one is fast, so each is made once.
const formats = {};
const format = (lang, options) => (formats[lang + JSON.stringify(options)] ||= new Intl.DateTimeFormat(locale(lang), { ...options, timeZone: TZ }));

export const clock = (iso, lang) => format(lang, { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso))
  .replace(/\s?([ap])\.\s?m\./i, ' $1m').toLowerCase();

export const dayText = (iso, lang) => format(lang, { day: 'numeric', month: 'long' }).format(new Date(iso));

// The day in few letters: 26 dic, Dec 26.
export const dayShort = (iso, lang) => format(lang, { day: 'numeric', month: 'short' }).format(new Date(iso)).replace(/ de |\./g, (x) => (x === '.' ? '' : ' '));

// Minutes as people say them: 45 min, 1 h, 2 h 4 min.
export function dur(minutes, lang) {
  const t = T[lang];
  const total = Math.round(minutes);
  if (total < 60) return `${total} ${t.min}`;
  const h = Math.floor(total / 60);
  const m = total - h * 60;
  return m ? `${h} ${t.h} ${m} ${t.min}` : `${h} ${t.h}`;
}

export const ageText = (minutes, lang) => dur(Math.max(1, minutes), lang);

// The same, written out for a screen reader: una hora y 4 minutos.
export function spoken(minutes, lang) {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const [hour, hours, minute, mins, and] = lang === 'es'
    ? ['una hora', 'horas', 'un minuto', 'minutos', ' y '] : ['one hour', 'hours', 'one minute', 'minutes', ' and '];
  const parts = [];
  if (h) parts.push(h === 1 ? hour : `${h} ${hours}`);
  if (m || !h) parts.push(m === 1 ? minute : `${m} ${mins}`);
  return parts.join(and);
}

// A wait, where two minutes or less is no line at all.
export const waitWords = (min, lang) => (min <= 2 ? T[lang].noLine : dur(min, lang));

export const hourLabel = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;

export function hoursText(raw, lang) {
  if (!raw) return '';
  if (/24/.test(raw)) return T[lang].hours24;
  if (lang === 'en') return raw.replace('-', ' to ').replace('Midnight', 'midnight').replace('Noon', 'noon');
  return raw.replace('-', ' a ').replace('Midnight', 'medianoche').replace('Noon', 'mediodía');
}
