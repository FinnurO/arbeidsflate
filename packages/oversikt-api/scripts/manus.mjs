// Tegner ett storyboardbilde per scene i videomanuset til docs/manus/scene-N.svg.
// Kjør: node packages/oversikt-api/scripts/manus.mjs
// Avatarene og teksthjelperne hentes fra personas.mjs, så bildene bruker de samme figurene som personakortene.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const her = dirname(fileURLToPath(import.meta.url));
const docs = join(her, '../docs');
const ut = join(docs, 'manus');
const { personas } = JSON.parse(readFileSync(join(docs, 'personas/personas.json'), 'utf8'));

// personas.mjs skriver filer når den kjøres og eksporterer ingenting. Vi henter bare tegnefunksjonene.
const kilde = readFileSync(join(her, 'personas.mjs'), 'utf8');
const start = kilde.indexOf('const FONT');
const slutt = kilde.indexOf('// ---------- Personakort');
if (start < 0 || slutt < 0) throw new Error('Fant ikke avatarfunksjonene i personas.mjs');
const { avatar, bryt, esc, FONT, BLEKK, DEMPET, KANT } = new Function(
  `${kilde.slice(start, slutt)}; return { avatar, bryt, esc, FONT, BLEKK, DEMPET, KANT };`,
)();

const P = Object.fromEntries(personas.map((p) => [p.id, p.avatar]));
const W = 1280;
const H = 720;
const BLA = '#0062ba';
const ROD = '#c0392b';
const GRONN = '#18794e';
const ORANSJE = '#b45309';
const LAPP = '#fde68a';

let teller = 0;
const av = (id, cx, cy, r) => avatar(P[id], cx, cy, r, `${id}-${++teller}`);

const t = (x, y, tekst, { s = 16, v = 400, f = BLEKK, a = 'start', stil = '', rot = 0, ls = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${s}" font-weight="${v}" fill="${f}" text-anchor="${a}"${stil ? ` font-style="${stil}"` : ''}${ls ? ` letter-spacing="${ls}"` : ''}${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${esc(tekst)}</text>`;

const linjer = (tekst, x, y, maks, { s = 16, lh = 1.3, ...rest } = {}) =>
  bryt(tekst, s, maks)
    .map((l, i) => t(x, y + i * s * lh, l, { s, ...rest }))
    .join('');

const rect = (x, y, w, h, { f = '#fff', r = 0, st = '', sw = 1.5, dash = '', op = 1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${st ? ` stroke="${st}" stroke-width="${sw}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;

const pille = (x, y, tekst, { f = '#fff', st = KANT, farge = BLEKK, s = 14, v = 600, a = 'middle' } = {}) => {
  const b = Math.max(40, [...tekst].length * s * 0.58 + 24);
  const x0 = a === 'middle' ? x - b / 2 : x;
  return `${rect(x0, y - s - 6, b, s + 16, { f, r: (s + 16) / 2, st })}${t(x0 + b / 2, y + 1, tekst, { s, v, f: farge, a: 'middle' })}`;
};

const lapp = (x, y, tekst, { rot = 0, b = 150, h = 74, s = 15 } = {}) =>
  `<g transform="rotate(${rot} ${x + b / 2} ${y + h / 2})">${rect(x + 3, y + 4, b, h, { f: 'rgba(0,0,0,.18)', r: 3 })}${rect(x, y, b, h, { f: LAPP, r: 3 })}${rect(x + b / 2 - 14, y - 6, 28, 12, { f: 'rgba(255,255,255,.55)', r: 2 })}${linjer(tekst, x + 12, y + 28, b - 24, { s, v: 600, f: '#5b4a12', stil: 'italic' })}</g>`;

const hake = (x, y, farge = GRONN) =>
  `<circle cx="${x}" cy="${y}" r="10" fill="${farge}"/><path d="M${x - 4.5} ${y} l3.2 3.4 l6 -6.8" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const kryss = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="10" fill="${ROD}"/><path d="M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
const las = (x, y, farge = DEMPET, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-7 -2 v-6 a7 7 0 0 1 14 0 v6" stroke="${farge}" stroke-width="2.6" fill="none"/><rect x="-10" y="-2" width="20" height="16" rx="3" fill="${farge}"/></g>`;
const skjold = (x, y, farge = BLA) =>
  `<path d="M${x} ${y - 14} L${x + 12} ${y - 9} V${y + 1} Q${x + 12} ${y + 11} ${x} ${y + 16} Q${x - 12} ${y + 11} ${x - 12} ${y + 1} V${y - 9} Z" fill="${farge}"/><path d="M${x - 5} ${y + 1} l3.5 3.6 l6.5 -7" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
const sil = (x, y, k = 1, farge = DEMPET) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-40 -18 H40 L12 14 V30 H-12 V14 Z" fill="#fff" stroke="${farge}" stroke-width="3" stroke-linejoin="round"/><g fill="${farge}" opacity=".55">${[-24, -12, 0, 12, 24].map((dx) => `<circle cx="${dx}" cy="-8" r="2.4"/>`).join('')}${[-12, 0, 12].map((dx) => `<circle cx="${dx}" cy="3" r="2.4"/>`).join('')}</g></g>`;

const skjerm = (x, y, w, h, tittel, { farge = BLA, innhold = '', grå = false } = {}) =>
  `${rect(x + 4, y + 6, w, h, { f: 'rgba(30,43,60,.10)', r: 12 })}${rect(x, y, w, h, { f: grå ? '#eef1f5' : '#fff', r: 12, st: KANT })}<path d="M${x} ${y + 12} a12 12 0 0 1 12 -12 h${w - 24} a12 12 0 0 1 12 12 v18 h-${w} Z" fill="${grå ? '#c9d1db' : farge}"/>${t(x + 14, y + 21, tittel, { s: 13, v: 700, f: '#fff' })}${innhold}`;

const kortlinje = (x, y, w, farge = '#e4e9f0') => rect(x, y, w, 9, { f: farge, r: 4.5 });

const svg = (navn, tittel, bakgrunn, innhold) => {
  const fil = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(FONT)}" role="img" aria-label="${esc(tittel)}">
<title>${esc(tittel)}</title>
${bakgrunn}
${innhold}
</svg>
`;
  writeFileSync(join(ut, `${navn}.svg`), fil);
};

const lys = `<rect width="${W}" height="${H}" fill="#f6f8fb"/>`;
const overskrift = (tekst, under = '') =>
  `${t(56, 70, tekst, { s: 34, v: 700 })}${under ? t(56, 102, under, { s: 18, f: DEMPET }) : ''}`;

mkdirSync(ut, { recursive: true });

// ---------- Scene 1: kvelden ved kjøkkenbordet ----------
{
  const tjenester = ['Nav', 'Kommunen', 'Helsenorge', 'Altinn', 'Skolen', 'Tingretten', 'Banken'];
  const farger = ['#3b6fb6', '#4d7c2a', '#c0265a', '#0062ba', '#b45309', '#5b3aa4', '#18794e'];
  const vinduer = tjenester
    .map((navn, i) => {
      const x = 356 + i * 22;
      const y = 236 + i * 20;
      return `${rect(x, y, 230, 118, { f: '#fff', r: 6, st: '#c9d1db', sw: 1 })}<path d="M${x} ${y + 6} a6 6 0 0 1 6 -6 h218 a6 6 0 0 1 6 6 v16 h-230 Z" fill="${farger[i]}"/>${t(x + 10, y + 16, navn, { s: 12, v: 700, f: '#fff' })}${kortlinje(x + 12, y + 36, 150)}${kortlinje(x + 12, y + 54, 190)}${kortlinje(x + 12, y + 72, 120)}`;
    })
    .join('');
  const notater = [
    ['inntektsmelding?', -6, 1040, 196],
    ['nabovarsel', 5, 1128, 236],
    ['skifte?', -3, 1050, 300],
    ['trygghetsalarm', 4, 1120, 352],
  ]
    .map(([tekst, rot, x, y]) => lapp(x, y, tekst, { rot, b: 118, h: 58, s: 14 }))
    .join('');
  svg(
    'scene-1',
    'Scene 1: Nora ved kjøkkenbordet om kvelden med sju innlogginger på skjermen og gule lapper på kjøleskapet',
    `<defs><linearGradient id="natt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16233a"/><stop offset="1" stop-color="#26385a"/></linearGradient><radialGradient id="lampelys" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#natt)"/>`,
    `<rect x="980" y="60" width="150" height="90" rx="6" fill="#1c2c47" stroke="#33496f" stroke-width="3"/>${t(1055, 118, '22:30', { s: 34, v: 700, f: '#ffd98a', a: 'middle' })}
<path d="M560 0 V96" stroke="#0d1626" stroke-width="4"/><path d="M500 140 L530 92 H590 L620 140 Z" fill="#e8b04c"/><path d="M500 140 L180 560 H940 L620 140 Z" fill="url(#lampelys)"/>
<rect x="0" y="560" width="${W}" height="160" fill="#5a3f2e"/><rect x="0" y="560" width="${W}" height="14" fill="#7a5640"/>
<path d="M320 214 H760 V530 H320 Z" fill="#0f1a2b" stroke="#2b3a52" stroke-width="10" stroke-linejoin="round"/>${vinduer}<path d="M290 536 H790 L820 566 H260 Z" fill="#9aa5b1"/>
<circle cx="760" cy="214" r="30" fill="${ROD}"/>${t(760, 226, '7', { s: 32, v: 800, f: '#fff', a: 'middle' })}
${av('nora', 910, 430, 96)}
<rect x="1020" y="150" width="230" height="440" rx="16" fill="#dfe6ee"/><rect x="1020" y="330" width="230" height="6" fill="#c3ccd8"/><rect x="1032" y="190" width="8" height="110" rx="4" fill="#aab5c3"/><rect x="1032" y="360" width="8" height="140" rx="4" fill="#aab5c3"/>
${notater}${lapp(1036, 430, '«Jeg bruker kveldene på å finne ut hvem jeg skal svare først.»', { rot: -2, b: 200, h: 130, s: 16 })}
${pille(170, 650, '7 innlogginger', { f: '#fff', st: '#fff', s: 20, v: 700 })}`,
  );
}

// ---------- Scene 2: seks livssituasjoner ----------
{
  const cx = 640;
  const cy = 385;
  const rundt = [
    { id: 'lea', navn: 'Lea, 5', rolle: 'foresatt', sit: 'Alvorlig sykt barn', v: 180 },
    { id: 'reza', navn: 'Dødsboet etter Reza', rolle: 'arving', sit: 'Dødsfall og arv', v: 240 },
    { id: 'parvin', navn: 'Parvin, 78', rolle: 'fullmektig', sit: 'Hjelp i hverdagen', v: 300 },
    { id: 'lykkeveien-12', navn: 'Lykkeveien 12', rolle: 'eier', sit: 'Bygge om huset', v: 0 },
    { id: 'lykke-bistro', navn: 'Lykke Bistro AS', rolle: 'daglig leder', sit: 'Drive bedrift', v: 60 },
    { id: 'amir', navn: 'Amir, 12', rolle: 'foresatt', sit: 'Barn og skole', v: 120 },
  ];
  let linjerSvg = '';
  let noder = '';
  for (const p of rundt) {
    const rad = (p.v * Math.PI) / 180;
    const x = cx + Math.cos(rad) * 430;
    const y = cy + Math.sin(rad) * 200;
    const farge = P[p.id].aksent;
    linjerSvg += `<path d="M${cx} ${cy} L${x} ${y}" stroke="${farge}" stroke-width="3" opacity=".6"/>`;
    linjerSvg += pille((cx + x) / 2, (cy + y) / 2 + 6, p.rolle, { s: 13, farge, st: farge });
    noder += `<circle cx="${x}" cy="${y}" r="70" fill="none" stroke="${farge}" stroke-width="4"/>${av(p.id, x, y, 60)}`;
    const over = y < cy - 10;
    const ty = over ? y - 112 : y + 96;
    noder += t(x, ty, p.navn, { s: 16, v: 700, a: 'middle' });
    noder += pille(x, ty + (over ? 30 : 26), p.sit, { s: 13, f: farge, st: farge, farge: '#fff' });
  }
  svg(
    'scene-2',
    'Scene 2: Nora i midten med seks livssituasjoner rundt seg: Lea, dødsboet etter Reza, Parvin, huset Lykkeveien 12, Lykke Bistro og Amir',
    lys,
    `${linjerSvg}${noder}<circle cx="${cx}" cy="${cy}" r="92" fill="none" stroke="${BLA}" stroke-width="5"/>${av('nora', cx, cy, 82)}${t(cx, cy + 118, 'Nora', { s: 20, v: 700, a: 'middle' })}
${av('jonas', 1040, 600, 38)}${t(1040, 658, 'Jonas, styreleder', { s: 13, v: 600, f: DEMPET, a: 'middle' })}<path d="M1002 596 Q960 590 926 560" stroke="${P.jonas.aksent}" stroke-width="2.5" stroke-dasharray="5 5" fill="none"/>
${t(56, 60, 'Seks livssituasjoner på én gang', { s: 30, v: 700 })}`,
  );
}

// ---------- Scene 3: ingen ser helheten ----------
{
  const bokser = [
    {
      navn: 'Nav',
      innhold: (x) =>
        `${rect(x + 20, 168, 130, 64, { f: '#eef4fb', r: 8 })}${t(x + 32, 192, 'Pleiepenger', { s: 14, v: 700 })}${t(x + 32, 216, 'venter …', { s: 13, f: DEMPET })}<g transform="translate(${x + 128} 200)"><path d="M-9 -16 H9 L0 0 L9 16 H-9 L0 0 Z" fill="${ORANSJE}"/></g>`,
    },
    {
      navn: 'Kommunen',
      innhold: (x) =>
        `${rect(x + 20, 168, 130, 64, { f: '#fff7ed', r: 8 })}${t(x + 32, 192, 'Skjenkebevilling', { s: 13, v: 700 })}${t(x + 32, 216, 'Stedfortreder:', { s: 12, f: DEMPET })}${rect(x + 116, 205, 26, 16, { f: '#fff', r: 3, st: ROD, dash: '3 3' })}`,
    },
    {
      navn: 'Tingretten',
      innhold: (x) =>
        `<circle cx="${x + 85}" cy="200" r="34" fill="#e4e9f0"/><path d="M${x + 85} 200 L${x + 85} 166 A34 34 0 0 1 ${x + 85 + 34 * Math.sin((72 * Math.PI) / 180)} ${200 - 34 * Math.cos((72 * Math.PI) / 180)} Z" fill="${P.reza.aksent}"/>${t(x + 85, 254, 'Dødsboet: 20 %', { s: 13, v: 700, a: 'middle' })}`,
    },
    {
      navn: 'Sykehuset',
      innhold: (x) =>
        `${rect(x + 20, 168, 130, 64, { f: '#fdf2f5', r: 8 })}${t(x + 32, 192, 'Barneavdelingen', { s: 13, v: 700 })}${t(x + 32, 216, 'Lea · time 3. des', { s: 12, f: DEMPET })}`,
    },
    {
      navn: 'Skolen',
      innhold: (x) =>
        `${rect(x + 20, 168, 130, 64, { f: '#fffbeb', r: 8 })}${t(x + 32, 192, '7. trinn', { s: 14, v: 700 })}${t(x + 32, 216, 'Amir · leirskole', { s: 12, f: DEMPET })}`,
    },
    {
      navn: 'Enova',
      innhold: (x) =>
        `<g transform="rotate(-8 ${x + 85} 200)">${rect(x + 18, 174, 134, 52, { f: '#fff', r: 6, st: ROD, sw: 3 })}${t(x + 85, 196, 'SØK FØR DU', { s: 13, v: 800, f: ROD, a: 'middle', ls: 1 })}${t(x + 85, 214, 'STARTER', { s: 13, v: 800, f: ROD, a: 'middle', ls: 1 })}</g>`,
    },
  ];
  let boksSvg = '';
  let trader = '';
  bokser.forEach((b, i) => {
    const x = 50 + i * 200;
    boksSvg += `${rect(x, 120, 170, 160, { f: '#fff', r: 10, st: KANT })}${t(x + 85, 150, b.navn, { s: 16, v: 700, a: 'middle', f: DEMPET })}${b.innhold(x)}`;
    if (i < bokser.length - 1) boksSvg += rect(x + 178, 108, 14, 184, { f: '#c9d1db', r: 3 });
    trader += `<path d="M${x + 85} 282 C${x + 85} 400 ${300} ${420 + i * 8} 250 ${520}" stroke="${ROD}" stroke-width="3" stroke-dasharray="7 6" fill="none" opacity=".85"/>`;
  });
  const timer = Array.from({ length: 24 }, (_, i) =>
    rect(700 + (i % 12) * 40, 560 + Math.floor(i / 12) * 40, 32, 32, { f: i < 19 ? BLA : '#dfe6ee', r: 5 }),
  ).join('');
  svg(
    'scene-3',
    'Scene 3: seks etater i hver sin boks med vegger mellom, røde tråder fra hver av dem samler seg hos Nora, og tallet 19 timer i uka',
    lys,
    `${t(56, 70, 'Ingen ser helheten', { s: 30, v: 700 })}${boksSvg}${trader}${av('nora', 200, 600, 80)}
${t(700, 470, '19 timer i uka', { s: 56, v: 800, f: BLA })}${t(700, 506, 'Snitt for foreldre til barn med sammensatte behov (median 10)', { s: 17, f: DEMPET })}${timer}${t(700, 670, 'Kilde: Helsedirektoratet, nullpunktsmåling 2021', { s: 13, f: DEMPET })}`,
  );
}

// ---------- Scene 4: én oversikt ----------
{
  const aktorer = [
    ['nora', 'Meg selv', 'Skatt, helse og arbeid', 0],
    ['amir', 'Amir Rahimi', 'Du er foresatt', 4],
    ['lea', 'Lea Rahimi', 'Du er foresatt', 2],
    ['lykke-bistro', 'Lykke Bistro AS', 'Du er daglig leder', 3],
    ['parvin', 'Parvin Rahimi', 'Du har fullmakt', 0],
    ['reza', 'Dødsboet etter Reza', 'Du er arving', 2],
    ['lykkeveien-12', 'Lykkeveien 12', 'Du er eier', 1],
  ];
  const kort = aktorer
    .map(([id, navn, rolle, antall], i) => {
      const x = 180 + (i % 4) * 238;
      const y = 196 + Math.floor(i / 4) * 92;
      const merke = antall
        ? pille(x + 112, y + 66, `${antall} krever handling`, {
            s: 11,
            f: '#fdecea',
            st: '#f5c2bb',
            farge: ROD,
            a: 'start',
          })
        : t(x + 64, y + 66, 'Ingen oppgaver', { s: 12, f: DEMPET });
      return `${rect(x, y, 224, 80, { f: '#fff', r: 10, st: KANT })}${av(id, x + 34, y + 36, 22)}${t(x + 64, y + 30, navn, { s: 14, v: 700 })}${t(x + 64, y + 48, rolle, { s: 12, f: DEMPET })}${antall ? pille(x + 64, y + 68, `${antall} krever handling`, { s: 11, f: '#fdecea', st: '#f5c2bb', farge: ROD, a: 'start' }) : merke}`;
    })
    .join('');
  const sammenheng = (y, fra, til, tittel, knapp) =>
    `${rect(180, y, 600, 96, { f: '#fff', r: 10, st: KANT })}${rect(180, y, 6, 96, { f: BLA, r: 3 })}${pille(200, y + 26, fra, { s: 12, a: 'start', farge: BLA, st: '#bcd4ee', f: '#eef4fb' })}${t(200 + [...fra].length * 7 + 36, y + 27, '→', { s: 16, v: 700, f: BLA })}${pille(200 + [...fra].length * 7 + 58, y + 26, til, { s: 12, a: 'start', farge: BLA, st: '#bcd4ee', f: '#eef4fb' })}${t(204, y + 58, tittel, { s: 15, v: 700 })}${pille(204, y + 82, knapp, { s: 12, a: 'start', f: BLA, st: BLA, farge: '#fff' })}`;
  const dato = (y, dag, tekst, hvem) =>
    `${rect(820, y, 300, 62, { f: '#fff', r: 10, st: KANT })}${rect(832, y + 10, 46, 42, { f: '#eef4fb', r: 6 })}${t(855, y + 32, dag, { s: 18, v: 800, f: BLA, a: 'middle' })}${t(855, y + 47, 'DES', { s: 10, v: 700, f: BLA, a: 'middle' })}${t(890, y + 28, tekst, { s: 13, v: 700 })}${t(890, y + 46, hvem, { s: 12, f: DEMPET })}`;
  svg(
    'scene-4',
    'Scene 4: forsiden i Min oversikt med sju aktørkort, sammenhenger og kommende datoer, mens gule lapper blir til datoer i kalenderen',
    `<rect width="${W}" height="${H}" fill="#e9eef5"/>`,
    `${rect(150, 36, 1000, 664, { f: '#f6f8fb', r: 16, st: '#c9d1db' })}<path d="M150 52 a16 16 0 0 1 16 -16 h968 a16 16 0 0 1 16 16 v20 h-1000 Z" fill="#dfe6ee"/><circle cx="174" cy="54" r="6" fill="#e5484d"/><circle cx="194" cy="54" r="6" fill="#f5a524"/><circle cx="214" cy="54" r="6" fill="#30a46c"/>${rect(420, 44, 460, 20, { f: '#fff', r: 10 })}${t(650, 59, 'Min oversikt', { s: 12, f: DEMPET, a: 'middle' })}
${t(180, 126, 'Hei, Nora', { s: 32, v: 700 })}${t(180, 156, 'Her er alt som gjelder deg og dem du handler for, og hvordan sakene henger sammen.', { s: 15, f: DEMPET })}
${kort}
${t(180, 418, 'Sammenhenger vi har funnet', { s: 18, v: 700 })}
${sammenheng(434, 'Lea Rahimi', 'Lykke Bistro AS', 'Restauranten må sende inntektsmelding for pleiepengene dine', 'Send inntektsmelding')}
${t(204, 552, 'Kilde: Nav; Skatteetaten, a-ordningen', { s: 12, f: DEMPET })}<circle cx="300" cy="548" r="26" fill="none" stroke="${BLEKK}" stroke-width="3"/><path d="M318 566 l18 18" stroke="${BLEKK}" stroke-width="5" stroke-linecap="round"/>
${sammenheng(580, 'Lea Rahimi', 'Lykkeveien 12', 'Huset må tilpasses for Lea', 'Se ombyggingen')}
${t(820, 418, 'Kommende datoer', { s: 18, v: 700 })}
${dato(434, '2', 'Ergoterapeuten ser på tegningene', 'Lykkeveien 12 · kl. 13:00')}${dato(506, '3', 'Time på Barneavdelingen', 'Lea Rahimi · kl. 09:00')}${dato(578, '3', 'Ansvarsgruppemøte', 'Lea Rahimi · kl. 14:00')}
${lapp(1150, 470, 'nabovarsel', { rot: 10, b: 104, h: 52, s: 13 })}${lapp(1170, 560, 'time?', { rot: -8, b: 84, h: 48, s: 13 })}<path d="M1150 500 h-20 M1160 584 h-26" stroke="${DEMPET}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 8"/>`,
  );
}

// ---------- Scene 5: riktig person ser riktig ting ----------
{
  const kortS = (x, y, w, tittel, under, { las: medLas = false, farge = '#fff', grå = false } = {}) =>
    `${rect(x, y, w, 70, { f: grå ? '#eef1f5' : farge, r: 10, st: KANT })}${t(x + 18, y + 30, tittel, { s: 15, v: 700, f: grå ? '#8a96a6' : BLEKK })}${t(x + 18, y + 52, under, { s: 13, f: grå ? '#8a96a6' : DEMPET })}${medLas ? las(x + w - 28, y + 30, grå ? '#8a96a6' : BLA) : ''}`;
  svg(
    'scene-5',
    'Scene 5: samme data går gjennom en sil og deles i Noras og Amirs utsnitt; journalen er låst, og diagnosen står ikke i dataene',
    lys,
    `${t(640, 60, 'Samme data, ulike utsnitt', { s: 30, v: 700, a: 'middle' })}
${[560, 610, 660, 710].map((x, i) => rect(x - 22, 86 + (i % 2) * 14, 44, 30, { f: '#fff', r: 5, st: '#9fb3c8' })).join('')}${sil(640, 160, 1.4)}
<path d="M640 210 C640 250 400 240 340 270" stroke="${DEMPET}" stroke-width="2.5" fill="none" stroke-dasharray="6 6"/><path d="M640 210 C640 250 880 240 940 270" stroke="${DEMPET}" stroke-width="2.5" fill="none" stroke-dasharray="6 6"/>
${rect(60, 270, 560, 420, { f: '#fff', r: 16, st: KANT })}${av('nora', 110, 320, 32)}${t(156, 328, 'Nora ser', { s: 20, v: 700 })}
${kortS(90, 370, 500, 'Samtykke til leirskole', 'Amir · Lykke barneskole')}
${kortS(90, 452, 240, 'Neste time hos fastlegen', 'Parvin')}${kortS(350, 452, 240, 'Journal', 'Fullmakten gir ikke innsyn', { las: true, grå: true })}
${rect(90, 534, 500, 130, { f: '#fff', r: 10, st: KANT })}${t(108, 564, 'Lea', { s: 15, v: 700 })}${t(108, 596, 'Diagnose:', { s: 14, f: '#8a96a6' })}${rect(186, 582, 220, 20, { f: '#eef1f5', r: 4 })}<path d="M180 592 H414" stroke="${ROD}" stroke-width="3"/>${t(108, 640, 'Følges av spesialisthelsetjenesten', { s: 15, v: 600, f: GRONN })}${hake(560, 634)}
${rect(660, 270, 560, 420, { f: '#fffaf3', r: 16, st: KANT })}${av('amir', 710, 320, 32)}${t(756, 328, 'Amir ser', { s: 20, v: 700 })}
${kortS(690, 370, 500, 'Du har lest mer og raskere siden 5. trinn', 'Lykke barneskole')}
${kortS(690, 452, 500, 'Velg fremmedspråk til ungdomsskolen', 'Lykke ungdomsskole')}
${rect(690, 534, 500, 88, { f: '#eef4fb', r: 10, st: '#bcd4ee' })}${t(708, 566, 'Samtale med helsesykepleieren', { s: 16, v: 700 })}${t(708, 594, 'Bare du ser dette', { s: 14, v: 600, f: BLA })}${las(1158, 572, BLA, 1.2)}`,
  );
}

// ---------- Scene 6: samme data, mange flater ----------
{
  const hub = `<ellipse cx="640" cy="236" rx="96" ry="22" fill="#cfe0f3"/><path d="M544 236 V320 A96 22 0 0 0 736 320 V236" fill="${BLA}"/><ellipse cx="640" cy="236" rx="96" ry="22" fill="#4d8fd1"/>${t(640, 290, 'Oversikt-API', { s: 20, v: 800, f: '#fff', a: 'middle' })}`;
  const offentlig = [
    ['Helse', 'Timer og helseopplysninger', 110],
    ['Nav', 'Egne saker og ytelser', 250],
    ['Kommunen', 'Vedtak, skole og byggesak', 390],
  ];
  const privat = [
    ['Familiekalender', 'Datoer fra det offentlige', 110, 'apen'],
    ['Bank', 'Samtykke trukket tilbake', 250, 'trukket'],
    ['Regnskap', 'Venter på samtykke', 390, 'last'],
    ['Foreldreorganisasjon', 'Pleiepenger · Lea', 530, 'sak'],
  ];
  let venstre = `${t(60, 92, 'OFFENTLIGE FLATER · HJEMMEL', { s: 13, v: 800, f: BLA, ls: 1.2 })}`;
  for (const [navn, ser, y] of offentlig) {
    venstre += skjerm(60, y, 300, 110, navn, {
      innhold: `${t(76, y + 58, ser, { s: 14, v: 600 })}${kortlinje(76, y + 72, 200)}${kortlinje(76, y + 88, 150)}${skjold(330, y + 66)}`,
    });
    venstre += `<path d="M362 ${y + 55} C450 ${y + 55} 470 280 544 280" stroke="${BLA}" stroke-width="3" fill="none"/>`;
  }
  venstre += `${t(76, 540, 'Nav ser ikke skolen eller timene på sykehuset', { s: 14, f: DEMPET })}`;
  let hoyre = `${t(920, 92, 'PRIVATE FLATER · SAMTYKKE', { s: 13, v: 800, f: GRONN, ls: 1.2 })}`;
  for (const [navn, ser, y, tilstand] of privat) {
    const grå = tilstand !== 'apen' && tilstand !== 'sak';
    hoyre += skjerm(920, y, 300, 110, navn, {
      farge: GRONN,
      grå,
      innhold: `${t(936, y + 58, ser, { s: 14, v: 600, f: grå ? '#8a96a6' : BLEKK })}${kortlinje(936, y + 72, grå ? 120 : 200, grå ? '#dde3ea' : '#e4e9f0')}${tilstand === 'last' ? las(1190, y + 72, '#8a96a6') : ''}${tilstand === 'sak' ? `${t(936, y + 92, 'Bare lese · til saken er avgjort', { s: 12, f: DEMPET })}<g opacity=".85">${rect(1150, y + 44, 44, 30, { f: '#fff', r: 4, st: DEMPET })}<path d="M1150 ${y + 46} l22 16 l22 -16" stroke="${DEMPET}" stroke-width="1.5" fill="none"/></g>${kryss(1194, y + 46)}${t(1172, y + 92, 'e-post', { s: 11, f: ROD, a: 'middle' })}` : ''}`,
    });
    const strek =
      tilstand === 'apen' || tilstand === 'sak'
        ? `stroke="${GRONN}" stroke-width="3"`
        : tilstand === 'trukket'
          ? `stroke="#c9d1db" stroke-width="3" stroke-dasharray="4 8"`
          : '';
    if (strek) hoyre += `<path d="M918 ${y + 55} C830 ${y + 55} 810 280 736 280" ${strek} fill="none"/>`;
  }
  hoyre += pille(1070, 236, 'Deles: datoer · avgrenset · utløper', {
    s: 12,
    f: '#e7f4ec',
    st: '#a7d7bb',
    farge: GRONN,
  });
  const deling = [
    ['Helse', 'Hjemmel', BLA],
    ['Nav', 'Hjemmel', BLA],
    ['Kommunen', 'Hjemmel', BLA],
    ['Familiekalender', 'Samtykke', GRONN],
    ['Foreldreorganisasjon', 'Samtykke', GRONN],
    ['Bank', 'Trukket tilbake', '#8a96a6'],
  ]
    .map(([navn, grunn, farge], i) => {
      const y = 486 + i * 30;
      return `${t(462, y, navn, { s: 13, v: 600 })}${pille(604, y - 1, grunn, { s: 11, f: '#fff', st: farge, farge, a: 'start' })}${grunn === 'Samtykke' ? pille(690, y - 1, 'Trekk tilbake', { s: 11, f: '#fff', st: ROD, farge: ROD, a: 'start' }) : ''}`;
    })
    .join('');
  svg(
    'scene-6',
    'Scene 6: Oversikt-API i midten; offentlige flater henter med hjemmel, private flater bare med samtykke som Nora gir og trekker tilbake i Min oversikt; foreldreorganisasjonen får lese saken om pleiepengene i stedet for vedlegg på e-post',
    lys,
    `${venstre}${hoyre}${hub}<path d="M640 344 V398" stroke="${BLA}" stroke-width="3"/>${sil(640, 372, 0.6)}
${rect(440, 400, 400, 270, { f: '#fff', r: 16, st: BLA, sw: 2 })}${av('nora', 480, 436, 22)}${t(512, 433, 'Min oversikt', { s: 17, v: 800 })}${t(512, 452, 'Deling og samtykke', { s: 13, f: DEMPET })}${deling}
${rect(452, 652, 0, 0)}<path d="M920 160 C860 140 860 120 800 120 C760 120 760 98 720 98" stroke="${GRONN}" stroke-width="2.5" stroke-dasharray="6 5" fill="none"/>${pille(560, 104, '⚽ Fotballtrening · Privat · bare du ser dette', { s: 12, f: '#fff', st: GRONN, farge: GRONN })}`,
  );
}

// ---------- Scene 7: byggeklossene finnes ----------
{
  const lag = [
    ['Flater', ['Min oversikt', 'Helse', 'Nav', 'Kommunen', 'Familiekalender', 'Bank'], '#eef4fb', BLA],
    ['Oversikt-API', ['Sammenstilling · synlighet · samtykke'], BLA, '#fff'],
    [
      'Felles byggeklosser',
      ['ID-porten', 'Maskinporten', 'Altinn Autorisasjon', 'Altinn Samtykke', 'Dialogporten', 'Felles datakatalog'],
      '#f1f3f6',
      BLEKK,
    ],
    [
      'Kilder',
      ['Folkeregisteret', 'Enhetsregisteret', 'Grunnboken', 'a-ordningen', 'Nav', 'Kommunen', 'Sykehuset', 'Skolen'],
      '#f1f3f6',
      BLEKK,
    ],
  ];
  let lagSvg = '';
  lag.forEach(([navn, klosser, bak, farge], i) => {
    const y = 120 + i * 130;
    const ny = navn === 'Oversikt-API';
    lagSvg += rect(56, y, 820, 104, { f: ny ? '#e3eefa' : '#fff', r: 14, st: ny ? BLA : KANT, sw: ny ? 2.5 : 1.5 });
    lagSvg += t(76, y + 30, navn.toUpperCase(), { s: 13, v: 800, f: ny ? BLA : DEMPET, ls: 1.2 });
    const b = (780 - (klosser.length - 1) * 10) / klosser.length;
    klosser.forEach((k, j) => {
      const x = 76 + j * (b + 10);
      lagSvg += rect(x, y + 44, b, 44, { f: bak, r: 8, st: ny ? BLA : '#d6dde6' });
      lagSvg += linjer(k, x + b / 2, y + 71 - (bryt(k, 13, b - 12).length - 1) * 8, b - 12, {
        s: 13,
        v: 600,
        f: farge,
        a: 'middle',
      });
    });
    if (i < lag.length - 1) lagSvg += `<path d="M466 ${y + 104} v26" stroke="#9fb3c8" stroke-width="3"/>`;
  });
  svg(
    'scene-7',
    'Scene 7: fire lag – flater, Oversikt-API, felles byggeklosser og kilder – der Oversikt-API er den eneste nye klossen; en ny aktør legges til uten å endre dashbordet',
    lys,
    `${t(56, 76, 'Byggeklossene finnes', { s: 30, v: 700 })}${t(56, 104, 'Det eneste nye er Oversikt-API', { s: 17, f: DEMPET })}${lagSvg}
${rect(930, 150, 300, 430, { f: '#fff', r: 16, st: KANT })}${t(1080, 192, 'Ny livssituasjon', { s: 18, v: 700, a: 'middle' })}
${rect(980, 220, 200, 120, { f: '#f6f8fb', r: 10, st: P.parvin.aksent, dash: '6 5' })}${av('parvin', 1030, 280, 30)}${t(1072, 274, 'parvin.json', { s: 13, v: 700, f: P.parvin.aksent })}${t(1072, 294, 'nye data', { s: 12, f: DEMPET })}
<path d="M1080 350 v50" stroke="${DEMPET}" stroke-width="3"/><path d="M1070 392 l10 12 l10 -12" stroke="${DEMPET}" stroke-width="3" fill="none"/>
${rect(970, 414, 220, 120, { f: '#f6f8fb', r: 10, st: KANT })}${t(986, 440, 'Dashbordet', { s: 13, v: 700, f: DEMPET })}${[0, 1, 2].map((j) => rect(986 + j * 66, 456, 58, 30, { f: '#fff', r: 6, st: KANT })).join('')}${hake(1172, 432)}${t(1080, 516, 'ingen endring', { s: 14, v: 700, f: GRONN, a: 'middle' })}
${t(1080, 620, 'Nye data, ikke ny kode', { s: 18, v: 700, f: BLA, a: 'middle' })}`,
  );
}

// ---------- Scene 8: hva som mangler ----------
{
  const felt = [
    ['Navn og beskrivelse', 'ja'],
    ['Ansvarlig virksomhet', 'ja'],
    ['Regelverk', 'sjelden'],
    ['Hvem har rett', 'nei'],
    ['Hva du får', 'nei'],
    ['Henger sammen med', 'nei'],
    ['Livssituasjon', 'nei'],
  ];
  const liste = felt
    .map(([navn, status], i) => {
      const y = 262 + i * 50;
      const ikon =
        status === 'ja'
          ? hake(110, y - 6)
          : status === 'nei'
            ? kryss(110, y - 6)
            : `<circle cx="110" cy="${y - 6}" r="10" fill="${ORANSJE}"/>${t(110, y - 1, '~', { s: 16, v: 800, f: '#fff', a: 'middle' })}`;
      return `${ikon}${t(134, y, navn, { s: 18, v: 600, f: status === 'ja' ? BLEKK : status === 'nei' ? ROD : ORANSJE })}${status === 'sjelden' ? t(470, y, 'sjelden', { s: 15, f: ORANSJE, a: 'end' }) : ''}`;
    })
    .join('');
  const hull = ['Felles status', 'Fullmakter på ett sted', 'Samtykke for én sak', 'Kommunene'];
  const blokker = ['ID-porten', 'Altinn Autorisasjon', 'Dialogporten', 'Felles datakatalog'];
  let lagSvg = rect(560, 420, 670, 200, { f: '#fff', r: 14, st: KANT });
  lagSvg += t(580, 450, 'FELLES BYGGEKLOSSER', { s: 13, v: 800, f: DEMPET, ls: 1.2 });
  [...blokker, ...hull].forEach((k, j) => {
    const x = 580 + (j % 4) * 160;
    const y = 470 + Math.floor(j / 4) * 70;
    const mangler = hull.includes(k);
    lagSvg += rect(x, y, 148, 56, {
      f: mangler ? '#fff' : '#f1f3f6',
      r: 8,
      st: mangler ? ROD : '#d6dde6',
      sw: mangler ? 2.5 : 1.5,
      dash: mangler ? '7 6' : '',
    });
    lagSvg += linjer(k, x + 74, y + (bryt(k, 14, 136).length > 1 ? 24 : 33), 136, {
      s: 14,
      v: 600,
      f: mangler ? ROD : BLEKK,
      a: 'middle',
    });
  });
  svg(
    'scene-8',
    'Scene 8: katalogkortet for pleiepenger med felt som mangler, ca. 1 460 tjenester uten livshendelse, og hull i byggeklosslaget',
    lys,
    `${t(56, 76, 'Hva som mangler', { s: 30, v: 700 })}
${rect(60, 150, 450, 530, { f: '#fff', r: 16, st: KANT })}${t(90, 196, 'Tjenestekatalogen', { s: 13, v: 800, f: DEMPET, ls: 1.2 })}${t(90, 228, 'Pleiepenger', { s: 24, v: 700 })}${liste}
${t(560, 210, 'ca. 1 460', { s: 64, v: 800, f: BLA })}${t(560, 246, 'offentlige tjenester i katalogen', { s: 18, f: DEMPET })}${t(900, 210, '0', { s: 64, v: 800, f: ROD })}${t(900, 246, 'knyttet til en livshendelse', { s: 18, f: DEMPET })}
${skjerm(560, 290, 230, 96, 'Bank', { farge: GRONN, innhold: `${t(576, 346, 'Ber om …', { s: 14, v: 600 })}` })}<path d="M800 338 h40" stroke="${DEMPET}" stroke-width="3"/><path d="M832 330 l10 8 l-10 8" stroke="${DEMPET}" stroke-width="3" fill="none"/>
<g opacity=".75">${rect(856, 304, 220, 68, { f: '#fff', r: 34, st: '#9fb3c8', dash: '4 4' })}${t(966, 346, 'alt om familien?', { s: 18, v: 700, f: DEMPET, a: 'middle', stil: 'italic' })}</g>${t(1100, 330, 'Uten livssituasjoner i', { s: 13, f: DEMPET })}${t(1100, 348, 'katalogen kan ikke', { s: 13, f: DEMPET })}${t(1100, 366, 'omfanget avgrenses', { s: 13, f: DEMPET })}
${lagSvg}`,
  );
}

// ---------- Scene 9: det som trengs nå ----------
{
  svg(
    'scene-9',
    'Scene 9: familien samlet i sofaen om kvelden, Parvin på nettbrett, og sluttkortet for Min oversikt',
    `<defs><linearGradient id="stue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf3e4"/><stop offset="1" stop-color="#f6e2c6"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#stue)"/>`,
    `<rect x="0" y="560" width="760" height="160" fill="#c89f78"/><rect x="60" y="120" width="160" height="200" rx="8" fill="#fff" stroke="#e2c9a6" stroke-width="6"/><path d="M90 280 l30 -60 l25 40 l20 -24 l35 44 Z" fill="#9bc4a8"/><circle cx="170" cy="170" r="18" fill="#f5c04d"/>${t(140, 306, 'Leas tegning', { s: 12, f: DEMPET, a: 'middle' })}
<path d="M90 470 Q90 400 160 400 H640 Q710 400 710 470 V600 H90 Z" fill="#5b7fa8"/><rect x="70" y="470" width="660" height="110" rx="30" fill="#6d91ba"/>
${av('jonas', 190, 440, 58)}${av('nora', 330, 430, 62)}${av('lea', 460, 456, 46)}${av('amir', 590, 444, 52)}
<rect x="545" y="360" width="20" height="40" fill="#8a6a4e"/><rect x="470" y="236" width="170" height="124" rx="12" fill="${BLEKK}"/><rect x="480" y="246" width="150" height="104" rx="6" fill="#e4dcf5"/>${av('parvin', 555, 298, 40)}
${rect(780, 0, 500, 720, { f: '#fff' })}${rect(780, 0, 8, 720, { f: BLA })}
${t(830, 200, 'Min oversikt', { s: 44, v: 800 })}${linjer('Én kilde, mange flater, byggeklosser vi allerede har', 830, 250, 400, { s: 22, f: DEMPET })}
${hake(844, 360)}${t(866, 366, 'Knytt tjenestene til livshendelser', { s: 17, v: 600 })}${hake(844, 404)}${t(866, 410, 'Felles status, fullmakter og samtykke', { s: 17, v: 600 })}${hake(844, 448)}${t(866, 454, 'Noen må få ansvaret for helheten', { s: 17, v: 600 })}
${t(830, 540, 'Prøv demoen', { s: 15, v: 700, f: BLA })}${t(830, 566, 'finnuro.github.io/arbeidsflate', { s: 18, v: 600 })}${linjer('Konsept. Familien er oppdiktet, men situasjonene, reglene og tjenestene er virkelige.', 830, 640, 400, { s: 14, f: DEMPET })}`,
  );
}

console.log('Skrev scene-1.svg … scene-9.svg i docs/manus/');
