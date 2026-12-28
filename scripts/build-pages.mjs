// Writes index.html (Spanish) and en/index.html (English) from one template,
// so each language has its own address for search engines.
//   node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const template = readFileSync(new URL('scripts/page.template.html', root), 'utf8');

const pages = {
  es: {
    file: 'index.html',
    URL: 'https://cualpuente.com/',
    HOME: '/',
    LOCALE: 'es_MX',
    LOCALE_ALT: 'en_US',
    TITLE: 'Cuál puente: tiempos de espera Juárez–El Paso, ahorita',
    DESC: 'El mejor puente para cruzar de Juárez a El Paso ahorita. Compara la fila en Santa Fe, Stanton, Libre, Zaragoza y Santa Teresa con los tiempos de espera de CBP.',
    OG_TITLE: 'El mejor puente para cruzar a El Paso, ahorita',
    OG_DESC: 'Compara la fila en los cinco puentes de Juárez a El Paso y cruza por el más rápido.',
    OG_IMAGE: 'og-es.jpg',
    OG_ALT: 'cuálpuente. El mejor puente para cruzar a El Paso, ahorita.',
    LEAD: 'Ahorita, cruza por',
    ABOUT_TITLE: 'Tiempos de espera en los puentes de Juárez a El Paso',
    ABOUT_BODY: 'Cuálpuente compara la fila en los cinco cruces hacia El Paso: Santa Fe (Paso del Norte), Stanton, el puente Libre (Córdova-Américas), Zaragoza (Ysleta) y Santa Teresa. Te dice cuál te conviene ahorita según tu carril, sea normal, Ready Lane, SENTRI o a pie, y la zona de Juárez de donde sales.',
    Q1: '¿De dónde salen los tiempos?',
    A1: 'De CBP, la aduana de Estados Unidos, que publica su estimado de espera en cada puente más o menos cada hora. El camino al puente se calcula con datos de tráfico de TomTom; si usas tu ubicación, es un cálculo aproximado nuestro. Son estimados, no garantías.',
    Q2: '¿Qué es el Ready Lane?',
    A2: 'Un carril para quienes llevan un documento con chip RFID, como la passport card, la visa láser reciente o la tarjeta de residente nueva. Todos los adultos del carro necesitan uno.',
    Q3: '¿Y para cruzar de El Paso a Juárez?',
    A3: 'Todavía no hay una fuente pública y confiable de esos tiempos, así que por ahora sólo mostramos el cruce hacia El Paso.',
    NOSCRIPT: 'Esta página necesita JavaScript para mostrar los tiempos de espera.',
    FOOT_PRIVACY: 'Tu ubicación se queda en tu teléfono; no la guardamos. Contamos las visitas sin cookies.',
    FOOT_CONTACT: '¿Ideas, o algo no cuadra? Escríbenos:',
    FEEDBACK: '¿Qué le falta? Cuéntanos',
    FEEDBACK_SUBJECT: 'Idea%20para%20cu%C3%A1lpuente',
  },
  en: {
    file: 'en/index.html',
    URL: 'https://cualpuente.com/en/',
    HOME: '/en/',
    LOCALE: 'en_US',
    LOCALE_ALT: 'es_MX',
    TITLE: 'Which bridge? Juárez to El Paso border wait times, right now',
    DESC: 'The best bridge to cross from Juárez into El Paso right now. Compare the line at Paso del Norte, Stanton, Bridge of the Americas, Zaragoza and Santa Teresa using CBP wait times.',
    OG_TITLE: 'The best bridge into El Paso, right now',
    OG_DESC: 'Compare the line at all five bridges from Juárez into El Paso and take the fastest one.',
    OG_IMAGE: 'og-en.jpg',
    OG_ALT: 'cuálpuente. The best bridge into El Paso, right now.',
    LEAD: 'Right now, cross at',
    ABOUT_TITLE: 'Border wait times at the Juárez–El Paso bridges',
    ABOUT_BODY: 'Cuálpuente compares the line at the five crossings into El Paso: Paso del Norte (Santa Fe), Stanton, the Bridge of the Americas (BOTA, the free bridge), Ysleta–Zaragoza and Santa Teresa. It tells you which one is best right now for your lane, whether general, Ready Lane, SENTRI or on foot, and the part of Juárez you are leaving from.',
    Q1: 'Where do the times come from?',
    A1: 'From CBP, U.S. Customs and Border Protection, which posts its estimated wait at each bridge about once an hour. The drive to the bridge uses TomTom traffic data; if you use your location, it is our own rough estimate. These are estimates, not guarantees.',
    Q2: 'What is the Ready Lane?',
    A2: 'A lane for travelers carrying an RFID-enabled document, such as a U.S. passport card, a recent border crossing card or a newer green card. Every adult in the car needs one.',
    Q3: 'What about crossing from El Paso to Juárez?',
    A3: 'There is no reliable public source for those waits yet, so for now the site only covers the crossing into El Paso.',
    NOSCRIPT: 'This page needs JavaScript to show the wait times.',
    FOOT_PRIVACY: 'Your location stays on your phone; we never store it. Visits are counted without cookies.',
    FOOT_CONTACT: 'Ideas, or something look off? Write to us:',
    FEEDBACK: "What's missing? Tell us",
    FEEDBACK_SUBJECT: 'Idea%20for%20cu%C3%A1lpuente',
  },
};

for (const [lang, page] of Object.entries(pages)) {
  const jsonld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'cuálpuente',
    alternateName: ['Cuál puente', '¿Cuál puente?', 'Which bridge'],
    url: page.URL,
    description: page.DESC,
    inLanguage: lang === 'es' ? 'es-MX' : 'en-US',
    applicationCategory: 'TravelApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    areaServed: [
      { '@type': 'City', name: 'Ciudad Juárez' },
      { '@type': 'City', name: 'El Paso' },
    ],
  });
  const values = {
    ...page, LANG: lang, JSONLD: jsonld,
    ES_CURRENT: lang === 'es' ? ' aria-current="true"' : '',
    EN_CURRENT: lang === 'en' ? ' aria-current="true"' : '',
  };
  const html = template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Missing ${key} for ${lang}`);
    return values[key];
  });
  mkdirSync(new URL('en/', root), { recursive: true });
  writeFileSync(new URL(page.file, root), html);
  console.log('wrote', page.file);
}
