// Validerer kontrakten, kildedataene og alle API-svar som mocken lager.
// Kjør: corepack pnpm --filter oversikt-api validate
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';
import { hentKalender, tilIcs } from '../src/kalender.ts';
import {
  hentOversikt,
  hentSammenhenger,
  hentTilganger,
  hentTjeneste,
  hentTjenestevurdering,
  lagDomenetyper,
} from '../src/sammenstill.ts';

const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
const les = (sti) => JSON.parse(readFileSync(join(rot, sti), 'utf8'));
const feil = [];
const meld = (hvor, melding) => feil.push(`${hvor}: ${melding}`);

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
// Domeneskjemaene merker datofelt som blir kalenderhendelser med x-kalender (se src/kalender.ts).
ajv.addKeyword({
  keyword: 'x-kalender',
  schemaType: 'array',
  metaSchema: {
    type: 'array',
    items: {
      type: 'object',
      required: ['start', 'type', 'tittel'],
      properties: {
        liste: { type: 'string' },
        start: { type: 'string' },
        slutt: { type: 'string' },
        sted: { type: 'string' },
        type: { enum: ['frist', 'time', 'mote', 'utbetaling'] },
        tittel: { type: 'string' },
        beskrivelse: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
});
const kjerne = les('schemas/kjerne.schema.json');
const kildedataSkjema = les('schemas/kildedata.schema.json');
ajv.addSchema(kjerne);
ajv.addSchema(kildedataSkjema);
const domeneskjemaer = Object.fromEntries(
  readdirSync(join(rot, 'schemas/domener'))
    .filter((fil) => fil.endsWith('.schema.json'))
    .map((fil) => [fil.replace('.schema.json', ''), les(`schemas/domener/${fil}`)]),
);
for (const skjema of Object.values(domeneskjemaer)) {
  ajv.addSchema(skjema);
}
// Strict-modus slår bare til når et skjema kompileres, så kompiler alle $defs med en gang.
for (const skjema of [kjerne, kildedataSkjema, ...Object.values(domeneskjemaer)]) {
  for (const navn of Object.keys(skjema.$defs ?? {})) {
    try {
      ajv.getSchema(`${skjema.$id}#/$defs/${navn}`);
    } catch (e) {
      meld(`${skjema.$id}#/$defs/${navn}`, e.message);
    }
  }
}

const sjekk = (ref, data, hvor) => {
  const valider = ajv.getSchema(ref);
  if (!valider) {
    meld(hvor, `fant ikke skjemaet ${ref}`);
    return;
  }
  if (!valider(data)) {
    for (const e of valider.errors) {
      meld(hvor, `${e.instancePath || '/'} ${e.message}`);
    }
  }
};
const KJERNE = `${kjerne.$id}#/$defs/`;
const KILDE = `${kildedataSkjema.$id}#/$defs/`;

// 1. Alle $ref i OpenAPI peker til noe som finnes.
const openapi = parse(readFileSync(join(rot, 'openapi.yaml'), 'utf8'));
const refs = JSON.stringify(openapi).match(/"\$ref":"[^"]+"/g) ?? [];
for (const ref of refs.map((r) => r.slice(8, -1))) {
  if (ref.startsWith('#/')) {
    const finnes = ref
      .slice(2)
      .split('/')
      .reduce((node, del) => node?.[del], openapi);
    if (!finnes) meld('openapi.yaml', `${ref} finnes ikke`);
  } else {
    const [fil, peker] = ref.split('#');
    if (!fil.endsWith('kjerne.schema.json')) meld('openapi.yaml', `ukjent fil i ${ref}`);
    else if (!ajv.getSchema(`${kjerne.$id}#${peker}`)) meld('openapi.yaml', `${ref} finnes ikke`);
  }
}

// 1b. x-kalender peker til felt som finnes: start og slutt er datoer, sted og plassholdere er felt i elementet.
let antallKalenderregler = 0;
for (const [domene, skjema] of Object.entries(domeneskjemaer)) {
  for (const [type, definisjon] of Object.entries(skjema.$defs ?? {})) {
    for (const regel of definisjon['x-kalender'] ?? []) {
      const hvor = `schemas/domener/${domene}.schema.json ${type} x-kalender`;
      antallKalenderregler++;
      let felt = definisjon.properties ?? {};
      if (regel.liste) {
        const liste = felt[regel.liste];
        if (liste?.type !== 'array' || !liste.items?.properties) {
          meld(hvor, `liste «${regel.liste}» er ikke en liste med objekter`);
          continue;
        }
        felt = liste.items.properties;
      }
      for (const navn of [regel.start, regel.slutt].filter(Boolean)) {
        if (!['date', 'date-time'].includes(felt[navn]?.format))
          meld(hvor, `«${navn}» er ikke et dato- eller tidsfelt`);
      }
      if (regel.sted && felt[regel.sted]?.type !== 'string') meld(hvor, `sted «${regel.sted}» er ikke et tekstfelt`);
      for (const mal of [regel.tittel, regel.beskrivelse].filter(Boolean)) {
        for (const [, navn] of mal.matchAll(/\{([^}]+)\}/g)) {
          if (!felt[navn]) meld(hvor, `plassholderen {${navn}} finnes ikke`);
        }
      }
    }
  }
}

// 2. Kildedataene mot kildedata-skjemaet.
const aktorfiler = readdirSync(join(rot, 'data/aktorer')).filter((fil) => fil.endsWith('.json'));
const kildedata = {
  brukere: les('data/brukere.json'),
  tilganger: les('data/tilganger.json'),
  sammenhenger: les('data/sammenhenger.json'),
  tjenester: les('data/tjenester.json'),
  dialoger: les('data/dialoger.json'),
  aktorer: aktorfiler.map((fil) => les(`data/aktorer/${fil}`)),
};
sjekk(`${KILDE}Brukere`, kildedata.brukere, 'data/brukere.json');
sjekk(`${KILDE}Tilganger`, kildedata.tilganger, 'data/tilganger.json');
sjekk(`${KILDE}Sammenhenger`, kildedata.sammenhenger, 'data/sammenhenger.json');
sjekk(`${KILDE}Tjenester`, kildedata.tjenester, 'data/tjenester.json');
sjekk(`${KILDE}Dialoger`, kildedata.dialoger, 'data/dialoger.json');
for (const [i, fil] of aktorfiler.entries()) sjekk(`${KILDE}Aktorkilde`, kildedata.aktorer[i], `data/aktorer/${fil}`);

// 3. Opplysning.data mot domeneskjemaet, og referanser på tvers av filene.
const aktorIder = new Set(kildedata.aktorer.map((a) => a.aktor.id));
const dialogIder = new Set(kildedata.dialoger.map((d) => d.id));
const tjenesteIder = new Set(kildedata.tjenester.map((t) => t.id));
const sjekkHandling = (handling, hvor) => {
  const finnes = { dialog: dialogIder, tjeneste: tjenesteIder, aktor: aktorIder }[handling.type];
  if (finnes && !finnes.has(handling.mal))
    meld(hvor, `handlingen «${handling.tittel}» peker til ukjent ${handling.type}`);
};
kildedata.aktorer.forEach((kilde, i) => {
  const hvor = `data/aktorer/${aktorfiler[i]}`;
  for (const opplysning of kilde.opplysninger) {
    const [domene, type] = opplysning.domene.split('.');
    const skjema = domeneskjemaer[domene];
    if (!skjema?.$defs?.[type]) meld(hvor, `opplysning ${opplysning.id}: ukjent domene ${opplysning.domene}`);
    else sjekk(`${skjema.$id}#/$defs/${type}`, opplysning.data, `${hvor} opplysning ${opplysning.id}`);
  }
  const steg = kilde.livssituasjoner.flatMap((l) => l.faser.flatMap((f) => f.steg));
  for (const s of steg) {
    if (s.dialogId && !dialogIder.has(s.dialogId)) meld(hvor, `steg ${s.id}: ukjent dialog ${s.dialogId}`);
    if (s.tjenesteId && !tjenesteIder.has(s.tjenesteId)) meld(hvor, `steg ${s.id}: ukjent tjeneste ${s.tjenesteId}`);
  }
  for (const d of kilde.dialoger) {
    const dialog = kildedata.dialoger.find((x) => x.id === d.dialogId);
    if (!dialog) meld(hvor, `ukjent dialog ${d.dialogId}`);
    else if (dialog.party !== kilde.aktor.id) meld(hvor, `dialog ${d.dialogId} tilhører ${dialog.party}`);
  }
  for (const f of kilde.tjenesteforslag) {
    if (!tjenesteIder.has(f.tjenesteId)) meld(hvor, `ukjent tjeneste ${f.tjenesteId}`);
  }
  for (const v of kilde.tjenestevurderinger ?? []) {
    if (!tjenesteIder.has(v.tjenesteId)) meld(hvor, `tjenestevurdering: ukjent tjeneste ${v.tjenesteId}`);
  }
  const handlinger = [
    ...steg.map((s) => s.handling),
    ...kilde.opplysninger.map((o) => o.handling),
    ...(kilde.tjenestevurderinger ?? []).flatMap((v) => v.handlinger ?? []),
    ...(kilde.kildestatus ?? []).map((k) => k.handling),
    ...(kilde.hjelp ?? []).flatMap((h) => h.handlinger),
  ].filter(Boolean);
  for (const h of handlinger) sjekkHandling(h, hvor);
});
for (const t of kildedata.tilganger) {
  if (!aktorIder.has(t.aktor)) meld('data/tilganger.json', `ukjent aktør ${t.aktor}`);
}
for (const { sammenheng } of kildedata.sammenhenger) {
  for (const id of [sammenheng.fra, sammenheng.til]) {
    if (!aktorIder.has(id)) meld('data/sammenhenger.json', `${sammenheng.id}: ukjent aktør ${id}`);
  }
  for (const h of sammenheng.handlinger ?? []) sjekkHandling(h, `data/sammenhenger.json ${sammenheng.id}`);
}

// 4. Alle svar mocken kan gi, mot kjernen.
let antallSvar = 0;
let antallHendelser = 0;

// Kalenderen skal ikke vise noe rollen ikke ser i oversikten.
const sjekkKalendersynlighet = (hendelser, tilganger, hvor) => {
  for (const h of hendelser) {
    const rolle = tilganger.find((t) => t.aktor.id === h.aktor)?.rolle;
    if (!rolle) meld(hvor, `${h.id} gjelder en aktør uten tilgang`);
    else if (h.synligFor && !h.synligFor.includes(rolle)) meld(hvor, `${h.id} er ikke synlig for ${rolle}`);
  }
};

// Enkel strukturkontroll av iCalendar-filen.
const utf8 = new TextEncoder();
const sjekkIcs = (ics, antall, hvor) => {
  const linjer = ics.split('\r\n');
  if (linjer.some((l) => /[\r\n]/.test(l))) meld(hvor, 'iCalendar har linjeskift som ikke er CRLF');
  if (linjer[0] !== 'BEGIN:VCALENDAR' || linjer.at(-2) !== 'END:VCALENDAR' || linjer.at(-1) !== '')
    meld(hvor, 'iCalendar begynner eller slutter feil');
  if (linjer.some((l) => utf8.encode(l).length > 75)) meld(hvor, 'iCalendar har linjer over 75 oktetter');
  const begynner = linjer.filter((l) => l === 'BEGIN:VEVENT').length;
  const slutter = linjer.filter((l) => l === 'END:VEVENT').length;
  if (begynner !== antall || slutter !== antall) meld(hvor, `iCalendar har ${begynner} VEVENT, ventet ${antall}`);
};

for (const bruker of kildedata.brukere) {
  const tilganger = hentTilganger(kildedata, bruker.aktorId);
  for (const t of tilganger) sjekk(`${KJERNE}Tilgang`, t, `GET /aktorer (${bruker.id})`);
  for (const s of hentSammenhenger(kildedata, bruker.aktorId)) {
    sjekk(`${KJERNE}Sammenheng`, s, `GET /sammenhenger (${bruker.id})`);
  }
  for (const t of tilganger) {
    const svar = hentOversikt(kildedata, bruker.aktorId, t.aktor.id);
    if (svar.status !== 200) meld(`oversikt ${bruker.id} → ${t.aktor.navn}`, svar.melding);
    else {
      sjekk(`${KJERNE}Oversikt`, svar.oversikt, `GET /aktorer/{id}/oversikt (${bruker.id} → ${t.aktor.navn})`);
      if (svar.oversikt.opplysninger.some((o) => o.rolletekster)) {
        meld(`oversikt ${bruker.id} → ${t.aktor.navn}`, 'rolletekster skal ikke være med i svaret');
      }
    }
    antallSvar++;
    const kilde = kildedata.aktorer.find((a) => a.aktor.id === t.aktor.id);
    for (const v of kilde?.tjenestevurderinger ?? []) {
      const vurdering = hentTjenestevurdering(kildedata, bruker.aktorId, t.aktor.id, v.tjenesteId);
      if (vurdering.status === 200) {
        sjekk(`${KJERNE}Tjenestevurdering`, vurdering.vurdering, `GET /aktorer/{id}/tjenester/${v.tjenesteId}`);
        antallSvar++;
      }
    }
  }
  antallSvar += 2;

  // Kalenderen: samlet og per aktør, som JSON og som iCalendar.
  const kalendere = [
    {
      sti: 'GET /kalender',
      navn: 'Min oversikt',
      svar: hentKalender(kildedata, bruker.aktorId, undefined, { domeneskjemaer }),
    },
    ...tilganger.map((t) => ({
      sti: `GET /aktorer/{id}/kalender (${t.aktor.navn})`,
      navn: `Min oversikt – ${t.aktor.navn}`,
      svar: hentKalender(kildedata, bruker.aktorId, t.aktor.id, { domeneskjemaer }),
    })),
  ];
  for (const { sti, navn, svar } of kalendere) {
    const hvor = `${sti} (${bruker.id})`;
    if (svar.status !== 200) {
      meld(hvor, svar.melding);
      continue;
    }
    sjekk(`${KJERNE}Kalender`, { hendelser: svar.hendelser }, hvor);
    const ider = svar.hendelser.map((h) => h.id);
    if (new Set(ider).size !== ider.length) meld(hvor, 'id-ene er ikke unike');
    sjekkKalendersynlighet(svar.hendelser, tilganger, hvor);
    sjekkIcs(tilIcs(svar.hendelser, navn), svar.hendelser.length, hvor);
    antallSvar += 2;
    if (sti === 'GET /kalender') antallHendelser += svar.hendelser.length;
  }
}
for (const t of kildedata.tjenester) {
  sjekk(`${KJERNE}Tjeneste`, hentTjeneste(kildedata, t.id), `GET /tjenester/${t.id}`);
  antallSvar++;
}
const domenetyper = lagDomenetyper(domeneskjemaer, (d, t) => `/schemas/domener/${d}.schema.json#/$defs/${t}`);
for (const d of domenetyper) sjekk(`${KJERNE}Domenetype`, d, 'GET /domener');

if (feil.length) {
  console.error(`${feil.length} feil:\n${feil.map((f) => `  ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(
  `OK: openapi.yaml, ${aktorfiler.length + 5} datafiler, ${domenetyper.length} domenetyper i ${Object.keys(domeneskjemaer).length} domener, ${antallKalenderregler} kalenderregler, ${antallSvar} API-svar (${antallHendelser} kalenderhendelser)`,
);
