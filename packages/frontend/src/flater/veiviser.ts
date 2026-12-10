import { useQuery } from '@tanstack/react-query';
import type { Handling, Samtykkevisning, Status } from '../../../oversikt-api/src/typer.ts';
import { hentSomKlient, medDemo } from './api.ts';
import { dagerTil } from './FlateRamme.tsx';
import { hrefMedBase } from './ManglerSamtykke.tsx';

// Felles hjelpere for de private demoappene Bokført, Følgesvenn og Etterpå.

export const STATUSTEKST: Record<Status, string> = {
  'ordnet-automatisk': 'Ordnet automatisk',
  'krever-handling': 'Må gjøres',
  'til-signering': 'Til signering',
  'til-behandling': 'Til behandling',
  'under-arbeid': 'Pågår',
  utkast: 'Utkast',
  venter: 'Venter',
  utfort: 'Ferdig',
  'ikke-startet': 'Ikke startet',
  'ikke-aktuelt': 'Ikke aktuelt',
  senere: 'Senere',
  avslatt: 'Avslått',
};

/** «om 9 dager», «i dag», «2 dager siden». Regnet fra demodatoen. */
export const nedtelling = (frist: string) => {
  const dager = dagerTil(frist);
  if (dager === 0) {
    return 'i dag';
  }
  if (dager === 1) {
    return 'i morgen';
  }
  if (dager > 1) {
    return `om ${dager} dager`;
  }
  return dager === -1 ? 'i går' : `${-dager} dager siden`;
};

/**
 * Samtykket klienten har for aktøren. I en ekte løsning står utløpet i samtykketokenet fra Maskinporten.
 * Mocken har ikke token, så vi leser samtykkelisten og bruker bare vårt eget.
 */
export const useEgetSamtykke = (klient: string, aktor: string) =>
  useQuery({
    queryKey: ['flate', klient, 'samtykke', aktor],
    queryFn: async () =>
      (await hentSomKlient<Samtykkevisning[]>(klient, '/samtykker')).find(
        (samtykke) =>
          samtykke.klient === klient &&
          samtykke.aktor === aktor &&
          samtykke.retning === 'ut' &&
          samtykke.status === 'aktiv',
      ) ?? null,
  });

/** Hvor en handling fra kilden peker. Ukjente mål («#») gir ingen lenke. */
export const handlingHref = (handling: Handling | undefined, aktor: string) => {
  if (!handling || handling.mal === '#') {
    return undefined;
  }
  switch (handling.type) {
    case 'dialog':
      return hrefMedBase(medDemo(`/inbox/${handling.mal}`));
    case 'tjeneste':
      return hrefMedBase(medDemo(`/oversikt/aktor/${encodeURIComponent(aktor)}/tjenester/${handling.mal}`));
    case 'aktor':
      return hrefMedBase(medDemo(`/oversikt/aktor/${encodeURIComponent(handling.mal)}`));
    default:
      return handling.mal.startsWith('flate:')
        ? hrefMedBase(medDemo(`/flater/${handling.mal.slice('flate:'.length)}`))
        : handling.mal;
  }
};

/** Fargetone for et statusmerke. */
export const tone = (status: Status | undefined) => {
  switch (status) {
    case 'krever-handling':
    case 'til-signering':
    case 'avslatt':
      return 'handling';
    case 'utfort':
    case 'ordnet-automatisk':
      return 'ferdig';
    case 'til-behandling':
    case 'venter':
    case 'under-arbeid':
    case 'utkast':
      return 'venter';
    default:
      return undefined;
  }
};

export const feiltekst = (feil: unknown) => (feil instanceof Error ? feil.message : 'Noe gikk galt.');
