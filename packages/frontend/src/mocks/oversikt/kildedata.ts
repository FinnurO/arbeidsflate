import {
  hentKatalogbilde,
  type Katalogbilde,
  type Katalogkobling,
  medKatalog,
} from '../../../../oversikt-api/src/tjenestekatalog.ts';
import type {
  Aktorkilde,
  Bruker,
  Dialogkilde,
  Domeneskjema,
  Kildedata,
  Klient,
  Sammenhengkilde,
  Samtykke,
  Tilgangkilde,
  Tjeneste,
} from '../../../../oversikt-api/src/typer.ts';

// Kildedataene ligger i packages/oversikt-api/data og redigeres i redigeringsappen der.
const filer = import.meta.glob<unknown>('../../../../oversikt-api/data/**/*.json', {
  eager: true,
  import: 'default',
});
const domenefiler = import.meta.glob<Domeneskjema>('../../../../oversikt-api/schemas/domener/*.schema.json', {
  eager: true,
  import: 'default',
});

// Øyeblikksbildet av den åpne tjenestekatalogen (pnpm --filter oversikt-api katalog) og hvilke lokale id-er
// katalogtjenestene har. Lest som glob så TypeScript ikke utleder en type for hele katalogen.
const katalogfiler = import.meta.glob<unknown>('../../../../oversikt-api/katalog/*.json', {
  eager: true,
  import: 'default',
});
const katalogfil = <T>(navn: string) =>
  Object.entries(katalogfiler).find(([sti]) => sti.endsWith(`/katalog/${navn}`))?.[1] as T | undefined;
const katalogbilde = katalogfil<Katalogbilde>('apen-tjenestekatalog.json');
const katalogkobling = katalogfil<Katalogkobling>('koblinger.json');

const fil = <T>(navn: string): T => {
  const treff = Object.entries(filer).find(([sti]) => sti.endsWith(`/data/${navn}`));
  return (treff?.[1] ?? []) as T;
};

export const kildedata: Kildedata = {
  brukere: fil<Bruker[]>('brukere.json'),
  tilganger: fil<Tilgangkilde[]>('tilganger.json'),
  sammenhenger: fil<Sammenhengkilde[]>('sammenhenger.json'),
  tjenester: medKatalog(fil<Tjeneste[]>('tjenester.json'), katalogbilde, katalogkobling),
  dialoger: fil<Dialogkilde[]>('dialoger.json'),
  klienter: fil<Klient[]>('klienter.json'),
  samtykker: fil<Samtykke[]>('samtykker.json'),
  aktorer: Object.entries(filer)
    .filter(([sti]) => sti.includes('/data/aktorer/'))
    .map(([, innhold]) => innhold as Aktorkilde),
};

export const domeneskjemaer: Record<string, Domeneskjema> = Object.fromEntries(
  Object.entries(domenefiler).map(([sti, skjema]) => [
    sti.split('/').pop()?.replace('.schema.json', '') ?? sti,
    skjema,
  ]),
);

const VENT_PA_KATALOGEN_MS = 4000;

/**
 * Hvis det er slått på, hentes tjenestekatalogen på nytt når mocken starter, og katalogtjenestene byttes ut.
 * Svarer ikke katalogen innen fristen, brukes øyeblikksbildet. På i Pages-bygget; ellers med ?katalog=direkte.
 * ?katalog=bilde slår det av.
 */
const hentDirekte = () => {
  const valg = new URLSearchParams(window.location.search).get('katalog');
  return valg === 'direkte' || (valg !== 'bilde' && import.meta.env.VITE_STATIC_MOCK === 'true');
};

export const tjenestekatalogKlar: Promise<void> =
  katalogkobling && typeof window !== 'undefined' && hentDirekte()
    ? Promise.race([
        hentKatalogbilde(katalogkobling.katalog, (url) =>
          fetch(url, { headers: { Accept: 'application/ld+json' } }),
        ).then((bilde) => {
          kildedata.tjenester = medKatalog(fil<Tjeneste[]>('tjenester.json'), bilde, katalogkobling);
        }),
        new Promise<void>((_, avvis) =>
          setTimeout(() => avvis(new Error(`svarte ikke innen ${VENT_PA_KATALOGEN_MS} ms`)), VENT_PA_KATALOGEN_MS),
        ),
      ]).catch((feil: unknown) => {
        console.info(
          `Tjenestekatalogen kunne ikke hentes direkte (${feil instanceof Error ? feil.message : feil}); bruker øyeblikksbildet fra ${katalogbilde?.hentet}.`,
        );
      })
    : Promise.resolve();
