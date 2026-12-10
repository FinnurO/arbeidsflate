import { useQuery } from '@tanstack/react-query';
import type { Kalender, Kalenderhendelse, Klient, Omfang, Oversikt, Tilgang } from '../../../oversikt-api/src/typer.ts';
import { PageRoutes } from '../pages/routes.ts';

// Demoappene er klienter av Oversikt-API-et. De sender klient-id-en sin i X-Oversikt-Klient, som står i stedet
// for client_id i et ekte tilgangstoken fra ID-porten eller Maskinporten. API-et avgrenser svaret etter hjemmel
// (offentlige flater) eller samtykke (private flater).
const BASE = '/api/oversikt/v1';

/** Svar fra API-et som ikke er 200. kode «mangler-samtykke» betyr at flaten må be brukeren om samtykke. */
export class ApiFeil extends Error {
  constructor(
    readonly status: number,
    melding: string,
    readonly kode?: string,
  ) {
    super(melding);
  }
}

export const erManglerSamtykke = (feil: unknown) => feil instanceof ApiFeil && feil.kode === 'mangler-samtykke';

export const hentSomKlient = async <T>(klient: string, sti: string): Promise<T> => {
  const svar = await fetch(`${BASE}${sti}`, { headers: { 'X-Oversikt-Klient': klient } });
  if (!svar.ok) {
    const innhold = (await svar.json().catch(() => ({}))) as { melding?: string; kode?: string };
    throw new ApiFeil(svar.status, innhold.melding ?? `API-et svarte ${svar.status}`, innhold.kode);
  }
  return svar.json();
};

const ikkeIgjen = { retry: (antall: number, feil: unknown) => !(feil instanceof ApiFeil) && antall < 2 };

/** Aktørene flaten får se for den innloggede: med hjemmel, eller med samtykke. */
export const useAktorer = (klient: string) =>
  useQuery({
    queryKey: ['flate', klient, 'aktorer'],
    queryFn: () => hentSomKlient<Tilgang[]>(klient, '/aktorer'),
    ...ikkeIgjen,
  });

export const useOversikt = (klient: string, aktorId: string | undefined) =>
  useQuery({
    queryKey: ['flate', klient, 'oversikt', aktorId],
    queryFn: () => hentSomKlient<Oversikt>(klient, `/aktorer/${encodeURIComponent(aktorId ?? '')}/oversikt`),
    enabled: Boolean(aktorId),
    ...ikkeIgjen,
  });

/** Kalenderen for én aktør, eller alt flaten får se når aktorId mangler. */
export const useKalender = (klient: string, aktorId?: string, enabled = true) =>
  useQuery({
    queryKey: ['flate', klient, 'kalender', aktorId ?? 'alle'],
    queryFn: async () =>
      (
        await hentSomKlient<Kalender>(
          klient,
          aktorId ? `/aktorer/${encodeURIComponent(aktorId)}/kalender` : '/kalender',
        )
      ).hendelser as Kalenderhendelse[],
    enabled,
    ...ikkeIgjen,
  });

/** Klientregisteret (data/klienter.json): navn, virksomhet, grunnlag og største omfang. */
export const useKlient = (klient: string) =>
  useQuery({
    queryKey: ['flate', 'klienter'],
    queryFn: async () => (await fetch(`${BASE}/klienter`)).json() as Promise<Klient[]>,
    select: (klienter) => klienter.find((kandidat) => kandidat.id === klient),
  });

export const useKlienter = () =>
  useQuery({
    queryKey: ['flate', 'klienter'],
    queryFn: async () => (await fetch(`${BASE}/klienter`)).json() as Promise<Klient[]>,
  });

/** Beholder mock-parametrene (innlogget bruker) når vi lenker mellom flatene og Min oversikt. */
export const medDemo = (sti: string, ekstra: Record<string, string> = {}) => {
  const gjeldende = new URLSearchParams(window.location.search);
  const nye = new URLSearchParams();
  for (const navn of ['mock', 'playwrightId']) {
    const verdi = gjeldende.get(navn);
    if (verdi) {
      nye.set(navn, verdi);
    }
  }
  for (const [navn, verdi] of Object.entries(ekstra)) {
    nye.set(navn, verdi);
  }
  return `${sti}?${nye}`;
};

/** Stien til en flate i demoen. */
export const flateSti = (id: string) => `/flater/${id}`;

export interface Samtykkeonske {
  klient: string;
  aktor: string;
  omfang: Omfang;
  formal: string;
  /** date */
  utloper?: string;
  /** inn: Min oversikt skal vise klientens private hendelser. */
  retning?: 'ut' | 'inn';
  /** Hvor brukeren skal tilbake etterpå. Standard er flaten selv. */
  tilbake?: string;
}

/**
 * Lenken til samtykkesiden i Min oversikt. Samtykket gis alltid der, i den offentlige flaten,
 * aldri i den private flaten selv.
 */
export const samtykkeSti = ({ klient, aktor, omfang, formal, utloper, retning, tilbake }: Samtykkeonske) =>
  medDemo(PageRoutes.oversiktSamtykke, {
    klient,
    aktor,
    formal,
    ...(omfang.livssituasjoner?.length && { livssituasjoner: omfang.livssituasjoner.join(',') }),
    ...(omfang.domener?.length && { domener: omfang.domener.join(',') }),
    ...(omfang.kalender && { kalender: '1' }),
    ...(utloper && { utloper }),
    ...(retning && { retning }),
    tilbake: tilbake ?? `${window.location.pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ''), '')}`,
  });
