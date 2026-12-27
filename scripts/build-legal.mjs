// Writes the privacy policy and terms of use, in Spanish and English.
//   node scripts/build-legal.mjs            drafts, in app/store/pages/
//   node scripts/build-legal.mjs --publish  the real pages, at the addresses the app links to
import { mkdirSync, writeFileSync } from 'node:fs';

// Fill these in before publishing.
const WHO = '[[your legal name]]';
const WHERE = '[[city, state and country]]';

const MAIL = '<a href="mailto:hello@cualpuente.com">hello@cualpuente.com</a>';
const link = (url) => `<a href="${url}">${url.replace('https://', '').replace(/\/$/, '')}</a>`;
const CBP = link('https://bwt.cbp.gov/');

const pages = [
  {
    lang: 'es', path: 'privacidad', other: ['/en/privacy/', 'English'], title: 'Política de privacidad',
    intro: `Esta política cubre cualpuente.com y la app cuálpuente. El responsable es ${WHO}, en ${WHERE}. En corto: no hay cuentas, no hay anuncios y no te rastreamos.`,
    body: [
      ['Tu ubicación', ['Si nos das permiso, tu ubicación se usa en tu teléfono para calcular el camino a cada puente. No se envía a nadie. La app puede recordar en tu teléfono la zona de Juárez más cercana, para sus widgets. Puedes usar todo sin dar tu ubicación.']],
      ['Si pones un aviso en la app', [
        'Guardamos el aviso (puente, carril, minutos e idioma) y la clave que permite mandarle notificaciones a tu teléfono. Los usamos solo para mandarte ese aviso.',
        'El aviso se borra cuando te llega, cuando lo quitas o a las 12 horas. Después de mandarlo, guardamos la clave hasta un día más para confirmar que llegó. Nuestra base de datos conserva copias de recuperación automáticas hasta 30 días; no las usamos para nada más.',
      ]],
      ['Lo que se queda en tu teléfono', ['Tu carril, tu zona, tu idioma, tu aviso y la última lectura se guardan en tu teléfono o navegador para mostrarte la respuesta más rápido.']],
      ['Quién nos ayuda', [
        'Cloudflare aloja nuestro servidor. Expo, Apple y Google entregan las notificaciones; para eso, Expo recibe también un identificador de la instalación de la app. GitHub aloja el sitio web. Pueden procesar datos en Estados Unidos y otros países.',
        'Al consultar los tiempos, tu teléfono se conecta con CBP y con nuestro servidor. Como en cualquier página, reciben tu dirección de internet. Nosotros no la guardamos; solo contamos solicitudes por un momento para evitar abusos.',
      ]],
      ['Visitas al sitio web', ['Contamos las visitas a cualpuente.com con Cloudflare Web Analytics, sin cookies. La app no tiene ninguna herramienta de medición.']],
      ['Lo que no hacemos', ['No vendemos ni compartimos tus datos para publicidad. No te pedimos nombre, correo ni documentos.']],
      ['Tus opciones', [`Puedes quitar tu aviso en “Tus avisos”, y apagar la ubicación o las notificaciones en los ajustes de tu teléfono. Para pedir acceso, corrección o eliminación de tus datos, u oponerte a su uso, escríbenos a ${MAIL}. Como no sabemos quién eres, quizá te pidamos ayuda para encontrar tu aviso.`]],
      ['Menores', ['cuálpuente no está dirigida a menores de 13 años.']],
      ['Cambios', ['Si esta política cambia, publicaremos aquí la nueva versión con su fecha.']],
    ],
  },
  {
    lang: 'en', path: 'en/privacy', other: ['/privacidad/', 'Español'], title: 'Privacy policy',
    intro: `This policy covers cualpuente.com and the cuálpuente app. The person responsible is ${WHO}, in ${WHERE}. In short: there are no accounts, no ads, and we don't track you.`,
    body: [
      ['Your location', ['If you allow it, your location is used on your phone to work out the drive to each bridge. It is not sent to anyone. The app may remember on your phone the nearest area of Juárez, for its widgets. Everything works without your location.']],
      ['If you set an alert in the app', [
        'We store the alert (bridge, lane, minutes and language) and the key that lets us send notifications to your phone. We use them only to send you that alert.',
        'The alert is deleted when it reaches you, when you remove it, or after 12 hours. After sending it, we keep the key for up to one more day to confirm it arrived. Our database keeps automatic recovery copies for up to 30 days; we use them for nothing else.',
      ]],
      ['What stays on your phone', ['Your lane, area, language, alert and the last reading are saved on your phone or browser so we can show the answer faster.']],
      ['Who helps us', [
        'Cloudflare hosts our server. Expo, Apple and Google deliver notifications; for that, Expo also receives an identifier of the app’s installation. GitHub hosts the website. They may process data in the United States and other countries.',
        'To read the times, your phone connects to CBP and to our server. As with any website, they receive your internet address. We don’t store it; we only count requests for a moment to prevent abuse.',
      ]],
      ['Visits to the website', ['We count visits to cualpuente.com with Cloudflare Web Analytics, without cookies. The app has no analytics of any kind.']],
      ['What we don’t do', ['We don’t sell your data or share it for advertising. We don’t ask for your name, email or documents.']],
      ['Your choices', [`You can remove your alert under “Your alerts”, and turn off location or notifications in your phone’s settings. To ask to see, correct or delete your data, or to object to its use, write to ${MAIL}. Because we don’t know who you are, we may need your help to find your alert.`]],
      ['Children', ['cuálpuente is not directed at children under 13.']],
      ['Changes', ['If this policy changes, we’ll publish the new version here with its date.']],
    ],
  },
  {
    lang: 'es', path: 'terminos', other: ['/en/terms/', 'English'], title: 'Términos de uso',
    intro: `Estos términos aplican a cualpuente.com y a la app cuálpuente, de ${WHO}. Al usarlas, los aceptas.`,
    body: [
      ['Qué es', ['cuálpuente compara los tiempos de espera para cruzar de Ciudad Juárez a El Paso y sugiere un puente. También puede mandarte un aviso cuando baje una fila.']],
      ['Es independiente', [`cuálpuente no es parte de U.S. Customs and Border Protection (CBP) ni de ningún gobierno, y no los representa. Los tiempos de espera vienen de los datos públicos de CBP: ${CBP}.`]],
      ['Son estimados', ['CBP actualiza cada puente más o menos cada hora. Los tiempos de espera y de camino son estimados, pueden estar equivocados o atrasados y no están garantizados. Un aviso puede llegar tarde o no llegar. Confirma antes de salir, sobre todo si tienes prisa o una emergencia.']],
      ['Al manejar', ['No uses cuálpuente mientras manejas. Respeta las señales, las leyes y las indicaciones de las autoridades.']],
      ['Documentos y carriles', ['Tú eres responsable de llevar los documentos correctos y de usar el carril que te corresponde. cuálpuente no da asesoría legal ni migratoria.']],
      ['Uso justo', ['Puedes usar cuálpuente gratis para ti. No intentes dañar el servicio, saturarlo ni saltarte sus límites.']],
      ['Responsabilidad', ['Ofrecemos cuálpuente tal como está. Hasta donde la ley lo permita, no respondemos por retrasos, gastos u otras pérdidas que resulten de usarla o de no poder usarla. Nada aquí limita los derechos que la ley te da como consumidor.']],
      ['Cambios', ['Podemos cambiar o suspender el servicio, y actualizar estos términos. La versión vigente siempre estará aquí, con su fecha.']],
      ['Contacto', [`Escríbenos a ${MAIL}.`]],
    ],
  },
  {
    lang: 'en', path: 'en/terms', other: ['/terminos/', 'Español'], title: 'Terms of use',
    intro: `These terms apply to cualpuente.com and the cuálpuente app, by ${WHO}. By using them, you accept these terms.`,
    body: [
      ['What it is', ['cuálpuente compares wait times for crossing from Ciudad Juárez into El Paso and suggests a bridge. It can also send you an alert when a line drops.']],
      ['It is independent', [`cuálpuente is not part of U.S. Customs and Border Protection (CBP) or any government, and does not represent them. Wait times come from CBP’s public data: ${CBP}.`]],
      ['They are estimates', ['CBP updates each bridge about once an hour. Wait and drive times are estimates, may be wrong or out of date, and are not guaranteed. An alert may arrive late or not at all. Check before you leave, especially if you are in a hurry or have an emergency.']],
      ['When driving', ['Don’t use cuálpuente while driving. Follow signs, laws and the instructions of the authorities.']],
      ['Documents and lanes', ['You are responsible for carrying the right documents and using the lane that applies to you. cuálpuente does not give legal or immigration advice.']],
      ['Fair use', ['You may use cuálpuente for yourself, free of charge. Don’t try to harm the service, overload it or get around its limits.']],
      ['Responsibility', ['We offer cuálpuente as it is. As far as the law allows, we are not liable for delays, costs or other losses that come from using it or being unable to use it. Nothing here limits the rights the law gives you as a consumer.']],
      ['Changes', ['We may change or suspend the service, and update these terms. The current version will always be here, with its date.']],
      ['Contact', [`Write to us at ${MAIL}.`]],
    ],
  },
];

const publish = process.argv.includes('--publish');
const today = new Date();
const css = `@font-face{font-family:"Inter Tight";src:url(/assets/fonts/inter-tight.woff2) format("woff2");font-weight:400 700}
body{margin:0;background:#0c1233;color:#fff;font:400 1.0625rem/1.6 "Inter Tight",system-ui,sans-serif}
main{max-width:38rem;margin:auto;padding:2rem 1.75rem 5rem}
nav{display:flex;justify-content:space-between}nav a{display:inline-block;padding:.75rem 0}
h1{font-size:2.25rem;line-height:1.1;letter-spacing:-.045em;font-weight:600;margin:2.5rem 0 .5rem}
h2{font-size:1.125rem;font-weight:600;margin:2.25rem 0 .5rem}
p{margin:0 0 .9rem;color:rgba(255,255,255,.84)}a{color:inherit;text-underline-offset:.25em}`;

function html(p) {
  const date = new Intl.DateTimeFormat(p.lang === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'long', timeZone: 'America/Denver' }).format(today);
  const dated = publish ? (p.lang === 'es' ? `Vigente desde el ${date}.` : `In effect since ${date}.`) : (p.lang === 'es' ? 'Borrador, sin publicar.' : 'Draft, not published.');
  return `<!doctype html>
<html lang="${p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title} · cuálpuente</title>
${publish ? `<link rel="canonical" href="https://cualpuente.com/${p.path}/">` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${css}</style>
</head>
<body>
<main>
<nav><a href="${p.lang === 'es' ? '/' : '/en/'}">cuálpuente</a><a href="${p.other[0]}" hreflang="${p.lang === 'es' ? 'en' : 'es'}" lang="${p.lang === 'es' ? 'en' : 'es'}">${p.other[1]}</a></nav>
<h1>${p.title}</h1>
<p>${dated}</p>
<p>${p.intro}</p>
${p.body.map(([h, ps]) => `<h2>${h}</h2>\n${ps.map((x) => `<p>${x}</p>`).join('\n')}`).join('\n')}
</main>
</body>
</html>
`;
}

if (publish && (WHO + WHERE).includes('[[')) {
  console.error('Fill in WHO and WHERE at the top of this file first.');
  process.exit(1);
}
for (const p of pages) {
  const dir = new URL(`../${publish ? '' : 'app/store/pages/'}${p.path}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), html(p));
}
console.log(publish ? 'wrote the pages; they go live when main is pushed' : 'wrote drafts in app/store/pages/');
