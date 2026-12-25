// Tester for adapteren mot de kommunale mastertjenestene til regel-ide (src/kommunetjenester.ts).
// Fiksturen test/fikstur/kommune-utdrag.json er et lite utdrag av oversikt.json og kommuner/5059.json fra
// https://finnuro.github.io/regel-ide/data/kommunetjenester/ (NLOD 2.0); se «$kilde» i fila.
// Kjør: pnpm --filter oversikt-api test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  feltstatus,
  hentKommunetjenester,
  kommuneUrl,
  lokalregelmaling,
  kommunevariasjon,
  oversiktUrl,
  rensTittel,
  ryddRegler,
  sammenstillKommune,
} from '../src/kommunetjenester.ts';

const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
const les = (sti) => JSON.parse(readFileSync(join(rot, sti), 'utf8'));
const { oversikt, kommune } = les('test/fikstur/kommune-utdrag.json');
const kobling = les('katalog/kommune.json');
const bilde = sammenstillKommune(oversikt, kommune, kobling);
const finn = (id) => bilde.tjenester.find((tjeneste) => tjeneste.master.id === id);

describe('koblingsfila katalog/kommune.json', () => {
  it('peker til regel-ide og har en eksempelkommune med fire siffer', () => {
    assert.equal(kobling.kilde, 'https://finnuro.github.io/regel-ide/data/kommunetjenester/');
    assert.match(kobling.kommune.eksempelkommune, /^\d{4}$/);
  });

  it('har ingen master to ganger, og hver tjeneste i Min oversikt peker til en relevant master', () => {
    const mastere = kobling.relevante.map((relevant) => relevant.master);
    assert.equal(new Set(mastere).size, mastere.length);
    for (const master of Object.values(kobling.tjenester)) {
      assert.ok(mastere.includes(master), `${master} er ikke blant de relevante`);
    }
  });

  it('peker bare til aktører som finnes i dataene', () => {
    const aktorer = new Set(
      ['amir-rahimi', 'lea-rahimi', 'nora-rahimi', 'parvin-rahimi', 'lykke-bistro', 'lykkeveien-12'].map(
        (fil) => les(`data/aktorer/${fil}.json`).aktor.id,
      ),
    );
    const alle = [
      ...kobling.relevante.flatMap((relevant) => relevant.gjelder),
      ...Object.values(kobling.tillegg).flat(),
    ];
    for (const aktorId of alle) {
      assert.ok(aktorer.has(aktorId), `${aktorId} finnes ikke`);
    }
  });
});

describe('sammenstillKommune', () => {
  it('viser Lykke kommune og sier hvilken kommune dataene er lånt fra', () => {
    assert.equal(bilde.navn, 'Lykke kommune');
    assert.equal(bilde.kommunenummer, '5059');
    assert.equal(bilde.eksempelFra, 'Orkland kommune');
    assert.match(bilde.lisens, /NLOD 2\.0/);
  });

  it('bruker kommunens eget navn når en annen kommune er valgt', () => {
    const annen = sammenstillKommune(oversikt, { ...kommune, kommunenummer: '3103', navn: 'Moss kommune' }, kobling);
    assert.equal(annen.navn, 'Moss kommune');
    assert.equal(annen.eksempelFra, undefined);
  });

  it('tar bare med relevante mastere som finnes i oversikten, i koblingsfilas rekkefølge', () => {
    assert.deepEqual(
      bilde.tjenester.map((tjeneste) => tjeneste.master.id),
      kobling.relevante.map((relevant) => relevant.master).filter((id) => oversikt.mastere.some((m) => m.id === id)),
    );
    assert.equal(finn('alk-skjenk'), undefined);
  });

  it('skiller det som er likt i hele landet fra det som kan variere lokalt', () => {
    assert.equal(finn('skole-ppt').lokal, false);
    assert.equal(finn('skole-sfo').lokal, true);
    assert.equal(finn('skole-sfo').master.niva, 'lokal_forskrift_pakrevd');
  });

  it('kobler kommunens lokale regler og skjema til masteren', () => {
    const sfo = finn('skole-sfo');
    assert.equal(sfo.lokaleRegler.length, 1);
    assert.equal(sfo.lokaleRegler[0].sikker, true);
    assert.match(sfo.lokaleRegler[0].kilde_url, /^https:\/\/www\.orkland\.kommune\.no\//);
    assert.equal(sfo.skjema.length, 1);
    assert.equal(finn('skole-ppt').lokaleRegler.length, 0);
  });

  it('beholder formål, resultat, hjemmel og status per felt fra regel-ide', () => {
    const bhg = finn('bhg-plass').master;
    assert.ok(bhg.formal && bhg.resultat && bhg.hjemmel);
    assert.ok(bhg.hjemler.every((hjemmel) => hjemmel.eli.startsWith('https://lovdata.no/eli/')));
    assert.equal(feltstatus(bhg, 'hjemmel'), 'sikker');
    assert.equal(feltstatus(bhg, 'formal_resultat'), 'usikker');
  });

  it('tar med kommunens tilleggstjenester, de som passer familien først', () => {
    assert.deepEqual(
      bilde.tillegg.map((tillegg) => tillegg.type.id),
      ['tl-idrettsstipend', 'tl-kulturstipend'],
    );
    assert.ok(bilde.tillegg.every((tillegg) => tillegg.type.merke === 'ikke lovpålagt'));
    assert.ok(bilde.tillegg[0].gjelder.includes('urn:altinn:person:identifier-no:amir-rahimi'));
  });

  it('henter målingene, og bare hjemmelen er over terskelen', () => {
    assert.equal(bilde.maling.hjemmel.over_terskel, true);
    assert.equal(bilde.maling.niva.over_terskel, false);
    assert.equal(bilde.maling.formalResultat.over_terskel, false);
    assert.equal(bilde.maling.skjema.over_terskel, false);
  });
});

describe('kommunevariasjon', () => {
  it('gir masteren for en tjeneste som kan variere lokalt', () => {
    assert.equal(kommunevariasjon(bilde, 'skoleskyss')?.master.id, 'skole-skyss');
    assert.equal(kommunevariasjon(bilde, 'avlastning')?.master.id, 'ho-avlastning');
  });

  it('gir ingenting for tjenester som er like i hele landet, eller uten master', () => {
    assert.equal(kommunevariasjon(bilde, 'pp-tjenesten'), undefined);
    assert.equal(kommunevariasjon(bilde, 'pleiepenger'), undefined);
    assert.equal(kommunevariasjon(undefined, 'skoleskyss'), undefined);
  });
});

describe('ryddRegler', () => {
  it('fjerner dubletter, beholder den sikre og sorterer de sikre først', () => {
    const regel = {
      tittel: 'Vedtekter',
      kildetype: 'vedtekt',
      hjemmel: null,
      dato: null,
      kilde_url: 'https://x',
      mastere: [],
    };
    const ryddet = ryddRegler([
      { ...regel, sikker: false },
      { ...regel, tittel: 'vedtekter ', sikker: true },
      { ...regel, tittel: 'Annen', sikker: false, dato: '2024-01-01' },
    ]);
    assert.equal(ryddet.length, 2);
    assert.equal(ryddet[0].sikker, true);
  });
});

describe('hentKommunetjenester', () => {
  it('henter oversikten og kommunefila fra regel-ide', async () => {
    const hentet = [];
    const hent = async (url) => {
      hentet.push(url);
      return new Response(JSON.stringify(url.endsWith('oversikt.json') ? oversikt : kommune));
    };
    const resultat = await hentKommunetjenester(kobling, '5059', hent);
    assert.deepEqual(hentet, [oversiktUrl(kobling.kilde), kommuneUrl(kobling.kilde, '5059')]);
    assert.equal(hentet[1], 'https://finnuro.github.io/regel-ide/data/kommunetjenester/kommuner/5059.json');
    assert.equal(resultat.navn, 'Lykke kommune');
  });

  it('feiler når regel-ide ikke svarer, og godtar bare fire siffer', async () => {
    await assert.rejects(hentKommunetjenester(kobling, '5059', async () => new Response('', { status: 404 })));
    assert.throws(() => kommuneUrl(kobling.kilde, '../x'));
  });
});

describe('rensTittel', () => {
  it('fjerner skjermlesertekst, filstørrelse og «- Lovdata» fra lenketekstene', () => {
    assert.equal(rensTittel('Revidering av forskrift pdf, 147 kB, åpnes i nytt vindu.'), 'Revidering av forskrift');
    assert.equal(rensTittel('Forskrift om SFO - Lovdata Lenke til et annet nettsted.'), 'Forskrift om SFO');
    assert.equal(
      rensTittel('Barnehageplass - søknad Lenke til et annet nettsted, åpnes i nytt vindu.'),
      'Barnehageplass - søknad',
    );
    assert.equal(rensTittel('Vedtekter for SFO'), 'Vedtekter for SFO');
  });
});

describe('lokalregelmaling', () => {
  const p = (riktige) => ({ riktige, n: 60, presisjon: riktige / 60, wilson95: [0.8, 0.97], over_terskel: true });
  it('bruker det sikre kriteriet i runde 2', () => {
    const m = lokalregelmaling({
      dato: '2026-12-25',
      kriterier: { iks: { a_og_b: { ...p(23), over_terskel: false }, sikker: false }, lovdata_id_uavhengig: { a_og_b: p(56), sikker: true } },
    });
    assert.equal(m?.riktige, 56);
    assert.equal(m?.dato, '2026-12-25');
  });
  it('faller tilbake til a_og_b fra runde 1', () => {
    assert.equal(lokalregelmaling({ dato: '2026-12-24', a_og_b: p(56) })?.riktige, 56);
    assert.equal(lokalregelmaling(undefined), undefined);
  });
});
