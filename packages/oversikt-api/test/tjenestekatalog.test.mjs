// Tester for adapteren mot den åpne tjenestekatalogen (src/tjenestekatalog.ts).
// Fiksturen test/fikstur/katalog-utdrag.json er et utdrag av katalogen fra regel-ide (NLOD 2.0):
// katalogfila og to av tjenestene, pleiepenger (Nav) og avlastning (kommunen), med færre hjemler og vilkår.
// Kjør: pnpm --filter oversikt-api test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {
  fraKatalog,
  hentKatalogbilde,
  katalogmeta,
  katalogtjenester,
  medKatalog,
  slaSammen,
  somUri,
} from '../src/tjenestekatalog.ts';

const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
const les = (sti) => JSON.parse(readFileSync(join(rot, sti), 'utf8'));
const utdrag = les('test/fikstur/katalog-utdrag.json');
const KATALOG = 'https://finnuro.github.io/regel-ide/katalog/tjenester/';
const NLOD = 'http://publications.europa.eu/resource/authority/licence/NLOD_2_0';

const tjenester = katalogtjenester(utdrag);
const finn = (id) => tjenester.find((tjeneste) => tjeneste.id === id);
const pleiepenger = finn('pleiepenger');
const avlastning = finn('avlastning');

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
ajv.addSchema(les('schemas/kjerne.schema.json'));
const validerTjeneste = ajv.getSchema('https://oversikt.local/schemas/kjerne.schema.json#/$defs/Tjeneste');

/** Alle tekstverdier i et JSON-objekt, rekursivt. */
const alleTekster = (verdi) =>
  typeof verdi === 'string'
    ? [verdi]
    : Array.isArray(verdi)
      ? verdi.flatMap(alleTekster)
      : verdi && typeof verdi === 'object'
        ? Object.values(verdi).flatMap(alleTekster)
        : [];

describe('fraKatalog: pleiepenger (Nav)', () => {
  const kilde = utdrag.tjenester.find((tjeneste) => tjeneste['@id'] === `${KATALOG}pleiepenger.jsonld`);

  it('beholder katalogens URI og id-en fra URL-en', () => {
    assert.equal(pleiepenger.katalogUri, kilde['@id']);
    assert.equal(pleiepenger.id, 'pleiepenger');
  });

  it('har navn og beskrivelse ordrett fra katalogen', () => {
    assert.equal(pleiepenger.tittel, kilde['dct:title']['@value']);
    assert.equal(pleiepenger.beskrivelse, kilde['dct:description']['@value']);
  });

  it('har opphav med katalog, lisens, versjon og tidspunkt', () => {
    assert.deepEqual(pleiepenger.opphav, {
      type: 'katalog',
      katalog: `${KATALOG}catalog.jsonld`,
      utgiver: 'Regel-IDE',
      lisens: NLOD,
      versjon: kilde['owl:versionInfo'],
      endret: kilde['dct:modified']['@value'],
      hentet: utdrag.hentet,
    });
  });

  it('har ansvarlig med orgnr, rolle og hjemmel på ledd', () => {
    assert.equal(pleiepenger.ansvarlig, 'Arbeids- og velferdsetaten');
    assert.deepEqual(pleiepenger.ansvarlige, [
      {
        navn: 'Arbeids- og velferdsetaten',
        uri: 'https://organization-catalog.fellesdatakatalog.digdir.no/organizations/889640782',
        orgnr: '889640782',
        type: 'vedtak',
        gjelder: 'vedtak etter folketrygdloven',
        hjemmel: {
          tekst: 'folketrygdloven § 21-11 første ledd',
          uri: 'https://lovdata.no/lov/1997-02-28-19/%C2%A721-11',
          eli: 'https://lovdata.no/eli/lov/1997/02/28/19/nor',
          eId: '§21-11/ledd-1',
        },
      },
    ]);
  });

  it('har klage til Nav og anke til Trygderetten', () => {
    assert.deepEqual(
      pleiepenger.klageinstanser.map((k) => [k.navn, k.type, k.undertype, k.hjemmel.eId]),
      [
        ['Arbeids- og velferdsetaten', 'klage', undefined, '§21-12/ledd-1'],
        ['TRYGDERETTEN', 'overproving', 'anke', '§21-12/ledd-1'],
      ],
    );
  });

  it('har hjemmel med Lovdata-lenke, ELI og eId', () => {
    assert.deepEqual(pleiepenger.hjemler, [
      {
        tekst: 'folketrygdloven § 9-10 første ledd',
        uri: 'https://lovdata.no/lov/1997-02-28-19/%C2%A79-10',
        eli: 'https://lovdata.no/eli/lov/1997/02/28/19/nor',
        eId: '§9-10/ledd-1',
      },
      {
        tekst: 'folketrygdloven § 9-10 andre ledd',
        uri: 'https://lovdata.no/lov/1997-02-28-19/%C2%A79-10',
        eli: 'https://lovdata.no/eli/lov/1997/02/28/19/nor',
        eId: '§9-10/ledd-2',
      },
    ]);
  });

  it('har vilkårene med URI og hjemmel', () => {
    assert.deepEqual(
      pleiepenger.krav.map((krav) => [krav.tittel, krav.uri, krav.hjemler.map((h) => h.eId)]),
      [
        ['Medlem av folketrygden', `${KATALOG}pleiepenger.jsonld#v1`, ['§9-10/ledd-1', '§2-1/ledd-1']],
        [
          'Legeerklæring fra spesialisthelsetjenesten',
          `${KATALOG}pleiepenger.jsonld#v3b`,
          ['§9-16/ledd-1', '§9-16/ledd-2'],
        ],
      ],
    );
    assert.equal(pleiepenger.krav[0].beskrivelse, kilde['cv:holdsRequirement'][0]['dct:description']['@value']);
  });

  it('har søknad og klage på nav.no, uten å gjenta kanalen fra cv:hasChannel', () => {
    assert.deepEqual(
      pleiepenger.kanaler.map((k) => [k.handling, k.tittel, k.kanal, k.url]),
      [
        ['soke', 'Søke om pleiepenger', 'nav.no', 'https://www.nav.no/pleiepenger-barn'],
        ['klage', 'Klage på vedtaket', 'nav.no', 'https://www.nav.no/klage'],
      ],
    );
    assert.equal(pleiepenger.kontaktpunkt, 'https://www.nav.no/kontaktoss');
    assert.equal(pleiepenger.resultat, 'Vedtak om pleiepenger');
  });
});

describe('fraKatalog: avlastning (kommunen)', () => {
  it('har klassen kommune som ansvarlig, uten orgnr', () => {
    assert.equal(avlastning.ansvarlig, 'Kommune (hver for sitt område)');
    assert.deepEqual(
      avlastning.ansvarlige.map((a) => [a.navn, a.type, a.orgnr, a.hjemmel.tekst]),
      [
        ['Kommune (hver for sitt område)', 'sorge_for', undefined, 'helse- og omsorgstjenesteloven § 3-6 første ledd'],
        ['Kommune (hver for sitt område)', 'vedtak', undefined, 'pasient- og brukerrettighetsloven § 2-8 første ledd'],
      ],
    );
  });

  it('har statsforvalteren som klageinstans', () => {
    assert.deepEqual(
      avlastning.klageinstanser.map((k) => [k.navn, k.hjemmel.tekst]),
      [['Statsforvalter (hver for sitt område)', 'pasient- og brukerrettighetsloven § 7-2 første ledd']],
    );
  });

  it('har kanaler og kontaktpunkt som tekst når katalogen ikke har adresse', () => {
    assert.ok(avlastning.kanaler.length > 0);
    for (const kanal of avlastning.kanaler) {
      assert.equal(kanal.url, undefined);
      assert.ok(kanal.kanal);
    }
    assert.equal(avlastning.kontaktpunkt, 'Helse- og omsorgstjenesten i kommunen der familien bor');
  });
});

describe('ingen egenprodusert tekst', () => {
  const kildetekster = new Set(alleTekster(utdrag).flatMap((t) => [t, somUri(t)]));
  for (const tjeneste of tjenester) {
    it(`${tjeneste.id}: hver tekst finnes i katalogen`, () => {
      const { id, opphav, ...felt } = tjeneste;
      for (const verdi of alleTekster(felt)) {
        assert.ok(kildetekster.has(verdi), `«${verdi}» står ikke i katalogen`);
      }
      assert.equal(opphav.type, 'katalog');
    });
  }
});

describe('skjemaet', () => {
  it('fiksturen gir gyldige tjenester', () => {
    for (const tjeneste of tjenester) assert.ok(validerTjeneste(tjeneste), JSON.stringify(validerTjeneste.errors));
  });

  it('hele øyeblikksbildet gir 12 gyldige tjenester', () => {
    const alle = katalogtjenester(les('katalog/apen-tjenestekatalog.json'), les('katalog/koblinger.json'));
    assert.equal(alle.length, 12);
    for (const tjeneste of alle)
      assert.ok(validerTjeneste(tjeneste), `${tjeneste.id}: ${JSON.stringify(validerTjeneste.errors)}`);
  });
});

describe('koblinger og sammenslåing', () => {
  it('gir katalogtjenesten den lokale id-en koblingen sier', () => {
    const tjeneste = katalogtjenester(utdrag, {
      katalog: utdrag.kilde,
      lokaleId: { 'pleiepenger-lokal': `${KATALOG}pleiepenger.jsonld` },
    }).find((kandidat) => kandidat.katalogUri === `${KATALOG}pleiepenger.jsonld`);
    assert.equal(tjeneste.id, 'pleiepenger-lokal');
    assert.equal(tjeneste.katalogUri, `${KATALOG}pleiepenger.jsonld`);
  });

  it('katalogen erstatter håndskrevne med samme id, de andre merkes som lokale', () => {
    const lokale = [
      { id: 'pleiepenger', tittel: 'Håndskrevet', beskrivelse: '', ansvarlig: 'Nav' },
      { id: 'skoleskyss', tittel: 'Skoleskyss', beskrivelse: '', ansvarlig: 'Fylket' },
    ];
    const { tjenester: samlet, erstattet } = slaSammen(lokale, tjenester);
    assert.deepEqual(erstattet, ['pleiepenger']);
    assert.equal(samlet.find((t) => t.id === 'pleiepenger').tittel, 'Pleiepenger ved sykt barn');
    assert.deepEqual(samlet.find((t) => t.id === 'skoleskyss').opphav, { type: 'lokal' });
    assert.equal(samlet.length, 3);
  });

  it('uten øyeblikksbilde vises bare de lokale', () => {
    const lokale = [{ id: 'skoleskyss', tittel: 'Skoleskyss', beskrivelse: '', ansvarlig: 'Fylket' }];
    assert.deepEqual(medKatalog(lokale, undefined), [{ ...lokale[0], opphav: { type: 'lokal' } }]);
  });

  it('hopper over en tjeneste uten tittel', () => {
    const uten = { '@id': `${KATALOG}x.jsonld`, '@type': 'cpsv:PublicService' };
    assert.equal(fraKatalog(uten, katalogmeta(utdrag)), undefined);
  });
});

describe('hentKatalogbilde', () => {
  const filer = new Map([
    [utdrag.kilde, utdrag.katalog],
    ...utdrag.tjenester.map((tjeneste) => [tjeneste['@id'], tjeneste]),
  ]);
  const falskHent =
    (overstyr = {}) =>
    async (url) => {
      const innhold = url in overstyr ? overstyr[url] : filer.get(url);
      return innhold === undefined
        ? { ok: false, status: 404, json: async () => ({}) }
        : { ok: true, status: 200, json: async () => structuredClone(innhold) };
    };
  const na = () => new Date('2026-12-16T12:00:00.000Z');

  it('henter katalogen og alle tjenestene den lister', async () => {
    const bilde = await hentKatalogbilde(utdrag.kilde, falskHent(), na);
    assert.deepEqual(bilde, utdrag);
  });

  it('feiler når en tjeneste mangler, så kalleren kan bruke øyeblikksbildet', async () => {
    await assert.rejects(
      hentKatalogbilde(utdrag.kilde, falskHent({ [`${KATALOG}avlastning.jsonld`]: undefined }), na),
      /avlastning\.jsonld svarte 404/,
    );
  });

  it('feiler når en fil har en annen @id enn adressen', async () => {
    const feil = { ...filer.get(`${KATALOG}avlastning.jsonld`), '@id': `${KATALOG}noe-annet.jsonld` };
    await assert.rejects(
      hentKatalogbilde(utdrag.kilde, falskHent({ [`${KATALOG}avlastning.jsonld`]: feil }), na),
      /har @id/,
    );
  });
});
