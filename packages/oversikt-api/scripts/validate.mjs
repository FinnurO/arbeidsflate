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
import { erInnenfor, hentSamtykker } from '../src/samtykke.ts';
import { katalogtjenester, slaSammen } from '../src/tjenestekatalog.ts';
import { utfallAvVilkar } from '../src/vilkar.ts';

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
// Tjenestene er de håndskrevne i data/tjenester.json pluss øyeblikksbildet av den åpne tjenestekatalogen.
const lokaleTjenester = les('data/tjenester.json');
const katalogbilde = les('katalog/apen-tjenestekatalog.json');
const katalogkobling = les('katalog/koblinger.json');
const fraKatalogen = katalogtjenester(katalogbilde, katalogkobling);
const { tjenester, erstattet } = slaSammen(lokaleTjenester, fraKatalogen);
const kildedata = {
  brukere: les('data/brukere.json'),
  tilganger: les('data/tilganger.json'),
  sammenhenger: les('data/sammenhenger.json'),
  tjenester,
  dialoger: les('data/dialoger.json'),
  klienter: les('data/klienter.json'),
  samtykker: les('data/samtykker.json'),
  aktorer: aktorfiler.map((fil) => les(`data/aktorer/${fil}`)),
};
sjekk(`${KILDE}Brukere`, kildedata.brukere, 'data/brukere.json');
sjekk(`${KILDE}Tilganger`, kildedata.tilganger, 'data/tilganger.json');
sjekk(`${KILDE}Sammenhenger`, kildedata.sammenhenger, 'data/sammenhenger.json');
sjekk(`${KILDE}Tjenester`, lokaleTjenester, 'data/tjenester.json');

// 2b. Øyeblikksbildet av tjenestekatalogen: hver tjeneste blir en gyldig Tjeneste, koblingene peker til
// tjenester som finnes, og tjenester.json har ikke lenger oppføringer katalogen dekker.
if (katalogbilde.kilde !== katalogkobling.katalog)
  meld('katalog/apen-tjenestekatalog.json', `er hentet fra ${katalogbilde.kilde}, ikke ${katalogkobling.katalog}`);
if (Number.isNaN(Date.parse(katalogbilde.hentet)))
  meld('katalog/apen-tjenestekatalog.json', 'mangler hentet-tidspunkt');
if (fraKatalogen.length !== katalogbilde.tjenester.length)
  meld(
    'katalog/apen-tjenestekatalog.json',
    `${katalogbilde.tjenester.length - fraKatalogen.length} tjenester kunne ikke leses`,
  );
const katalogUrier = new Set(katalogbilde.tjenester.map((t) => t['@id']));
for (const [id, uri] of Object.entries(katalogkobling.lokaleId)) {
  if (!katalogUrier.has(uri)) meld('katalog/koblinger.json', `${id} peker til ${uri}, som ikke er i katalogen`);
}
for (const id of erstattet) meld('data/tjenester.json', `${id} kommer fra tjenestekatalogen og skal ikke stå her`);
const tjenesteIdListe = kildedata.tjenester.map((t) => t.id);
if (new Set(tjenesteIdListe).size !== tjenesteIdListe.length) meld('tjenester', 'id-ene er ikke unike');
sjekk(`${KILDE}Dialoger`, kildedata.dialoger, 'data/dialoger.json');
sjekk(`${KILDE}Klienter`, kildedata.klienter, 'data/klienter.json');
sjekk(`${KILDE}Samtykker`, kildedata.samtykker, 'data/samtykker.json');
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
    // Utfallet skal følge av vilkårene: ett «nei» gir ikke-oppfylt, ellers gir ett «ukjent» kanskje.
    if (v.vilkar?.length && v.utfall && v.utfall !== 'ikke-vurdert') {
      const ventet = utfallAvVilkar(v.vilkar);
      if (v.utfall !== ventet)
        meld(hvor, `tjenestevurdering ${v.tjenesteId}: utfall ${v.utfall}, vilkårene gir ${ventet}`);
    }
    if (v.utfall === 'kanskje' && !v.mangler?.length)
      meld(hvor, `tjenestevurdering ${v.tjenesteId}: kanskje uten mangler`);
  }
  const livssituasjonIder = new Set(kilde.livssituasjoner.map((l) => l.id));
  for (const i of kilde.ikkeAktuelt ?? []) {
    if (i.livssituasjon && !livssituasjonIder.has(i.livssituasjon)) {
      meld(hvor, `ikke aktuelt ${i.tjenesteId}: ukjent livssituasjon ${i.livssituasjon}`);
    }
    if (kilde.tjenesteforslag.some((f) => f.tjenesteId === i.tjenesteId)) {
      meld(hvor, `ikke aktuelt ${i.tjenesteId}: er også foreslått`);
    }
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

// 3b. Klienter og samtykker henger sammen med tilgangene.
const klientIder = new Set(kildedata.klienter.map((k) => k.id));
if (klientIder.size !== kildedata.klienter.length) meld('data/klienter.json', 'id-ene er ikke unike');
for (const k of kildedata.klienter) {
  if ((k.type === 'offentlig') !== (k.grunnlag === 'hjemmel'))
    meld('data/klienter.json', `${k.id}: offentlige klienter bruker hjemmel, private samtykke`);
  if (k.grunnlag === 'hjemmel' && !k.hjemmel) meld('data/klienter.json', `${k.id}: mangler hjemmel`);
}
for (const s of kildedata.samtykker) {
  const hvor = `data/samtykker.json ${s.id}`;
  const klient = kildedata.klienter.find((k) => k.id === s.klient);
  if (!klient) meld(hvor, `ukjent klient ${s.klient}`);
  else if (klient.grunnlag !== 'samtykke') meld(hvor, `${klient.id} bruker hjemmel og skal ikke ha samtykke`);
  else if (s.retning === 'ut' && !erInnenfor(s.omfang, klient.omfang)) meld(hvor, 'omfanget er større enn klientens');
  else if (s.retning === 'inn' && !klient.deler) meld(hvor, `${klient.id} deler ingenting`);
  if (!kildedata.tilganger.some((t) => t.bruker === s.gittAv && t.aktor === s.aktor))
    meld(hvor, 'den som ga samtykket, har ikke tilgang til aktøren');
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
// 5. Klientene: svarene er gyldige, og en klient ser aldri mer enn den innloggede ser selv.
const DEMODATO = new Date('2026-11-26T09:00:00+01:00');
const steg = (oversikt) =>
  new Set(oversikt.livssituasjoner.flatMap((l) => l.faser.flatMap((f) => f.steg.map((x) => x.id))));
let antallKlientsvar = 0;
for (const bruker of kildedata.brukere) {
  for (const s of hentSamtykker(kildedata, bruker.aktorId, { na: DEMODATO })) {
    sjekk(`${KJERNE}Samtykkevisning`, s, `GET /samtykker (${bruker.id})`);
  }
  for (const klient of kildedata.klienter) {
    const kontekst = { klient: klient.id, na: DEMODATO };
    const hvor = `${klient.id} (${bruker.id})`;
    for (const t of hentTilganger(kildedata, bruker.aktorId, kontekst)) {
      sjekk(`${KJERNE}Tilgang`, t, `GET /aktorer ${hvor}`);
      const egen = hentOversikt(kildedata, bruker.aktorId, t.aktor.id);
      const svar = hentOversikt(kildedata, bruker.aktorId, t.aktor.id, kontekst);
      antallKlientsvar++;
      if (svar.status !== 200 || egen.status !== 200) {
        meld(`oversikt ${hvor} → ${t.aktor.navn}`, svar.melding ?? egen.melding);
        continue;
      }
      sjekk(`${KJERNE}Oversikt`, svar.oversikt, `GET /aktorer/{id}/oversikt ${hvor} → ${t.aktor.navn}`);
      const egneSteg = steg(egen.oversikt);
      const egneOpplysninger = new Set(egen.oversikt.opplysninger.map((o) => o.id));
      for (const id of steg(svar.oversikt))
        if (!egneSteg.has(id)) meld(hvor, `ser steget ${id}, som den innloggede ikke ser`);
      for (const o of svar.oversikt.opplysninger)
        if (!egneOpplysninger.has(o.id)) meld(hvor, `ser opplysningen ${o.id}, som den innloggede ikke ser`);
      if (svar.oversikt.sammenhenger.length) meld(hvor, 'sammenhengene skal ikke deles med klienter');
    }
    const kalender = hentKalender(kildedata, bruker.aktorId, undefined, { domeneskjemaer, kontekst });
    const egenKalender = hentKalender(kildedata, bruker.aktorId, undefined, { domeneskjemaer });
    if (kalender.status === 200 && egenKalender.status === 200) {
      sjekk(`${KJERNE}Kalender`, { hendelser: kalender.hendelser }, `GET /kalender ${hvor}`);
      // En klient med ansvarlige ser bare dialogfrister fra dem, ikke fra andre etater.
      const ansvarlige = klient.omfang.ansvarlige?.map((navn) => navn.toLowerCase());
      for (const h of kalender.hendelser) {
        const avsender = h.kilde?.virksomhet?.toLowerCase() ?? '';
        if (ansvarlige && h.id.includes('.dialog.') && !ansvarlige.some((navn) => avsender.includes(navn)))
          meld(hvor, `ser dialogfristen ${h.id} fra ${h.kilde?.virksomhet}, som ikke er blant de ansvarlige`);
      }
      // Kalenderen slår sammen like hendelser fra steg, dialoger og opplysninger. Når klienten ikke ser steget,
      // kan samme dato dukke opp fra dialogen eller opplysningen i stedet. Det er greit når den innloggede ser kilden.
      const egne = new Set(egenKalender.hendelser.map((h) => h.id));
      const synligeKilder = new Set(
        hentTilganger(kildedata, bruker.aktorId).flatMap((t) => {
          const o = hentOversikt(kildedata, bruker.aktorId, t.aktor.id);
          if (o.status !== 200) return [];
          const slug = t.aktor.id.split(':').pop();
          return [
            ...o.oversikt.dialoger.map((d) => `${slug}.dialog.${d.dialogId}`),
            ...o.oversikt.opplysninger.map((x) => `${slug}.${x.id}`),
            ...[...steg(o.oversikt)].map((id) => `${slug}.${id}`),
          ];
        }),
      );
      const kildeTil = (id) => [...synligeKilder].some((kilde) => id === kilde || id.startsWith(`${kilde}.`));
      for (const h of kalender.hendelser)
        if (!egne.has(h.id) && !kildeTil(h.id)) meld(hvor, `ser kalenderhendelsen ${h.id}`);
      antallKlientsvar++;
    }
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
  `OK: openapi.yaml, ${aktorfiler.length + 7} datafiler, ${kildedata.tjenester.length} tjenester (${fraKatalogen.length} fra tjenestekatalogen hentet ${katalogbilde.hentet}), ${kildedata.klienter.length} klienter (${antallKlientsvar} klientsvar), ${domenetyper.length} domenetyper i ${Object.keys(domeneskjemaer).length} domener, ${antallKalenderregler} kalenderregler, ${antallSvar} API-svar (${antallHendelser} kalenderhendelser)`,
);
