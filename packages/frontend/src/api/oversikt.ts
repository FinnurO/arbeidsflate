import type {
  Domenetype,
  Kalender,
  Kalenderhendelse,
  Klient,
  Oversikt,
  Sammenheng,
  Samtykke,
  Samtykkeforesporsel,
  Samtykkevisning,
  Tilgang,
  Tjeneste,
  Tjenestevurdering,
} from '../../../oversikt-api/src/typer.ts';
import { useAuthenticatedQuery } from '../auth/useAuthenticatedQuery.ts';
import { QUERY_KEYS } from '../constants/queryKeys.ts';
import { searchDialogs } from './queries.ts';

// Klient for Oversikt-API (packages/oversikt-api/openapi.yaml).
const BASE = '/api/oversikt/v1';

const hent = async <T>(sti: string): Promise<T> => {
  const svar = await fetch(`${BASE}${sti}`, { credentials: 'include' });
  if (!svar.ok) {
    throw new Error(`Oversikt-API svarte ${svar.status} på ${sti}`);
  }
  return svar.json();
};

export const useTilganger = () =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT_TILGANGER],
    queryFn: () => hent<Tilgang[]>('/aktorer'),
  });

export const useSammenhenger = () =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT_SAMMENHENGER],
    queryFn: () => hent<Sammenheng[]>('/sammenhenger'),
  });

export const useOversikt = (aktorId: string | undefined) =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, aktorId],
    queryFn: () => hent<Oversikt>(`/aktorer/${encodeURIComponent(aktorId ?? '')}/oversikt`),
    enabled: Boolean(aktorId),
  });

export const useTjeneste = (tjenesteId: string | undefined) =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT_TJENESTE, tjenesteId],
    queryFn: () => hent<Tjeneste>(`/tjenester/${encodeURIComponent(tjenesteId ?? '')}`),
    enabled: Boolean(tjenesteId),
  });

/** Tjenesten vurdert for aktøren, eller null når den ikke er vurdert (404). */
export const useTjenestevurdering = (aktorId: string | undefined, tjenesteId: string | undefined) =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT_TJENESTE, aktorId, tjenesteId],
    queryFn: async (): Promise<Tjenestevurdering | null> => {
      const sti = `/aktorer/${encodeURIComponent(aktorId ?? '')}/tjenester/${encodeURIComponent(tjenesteId ?? '')}`;
      const svar = await fetch(`${BASE}${sti}`, { credentials: 'include' });
      if (svar.status === 404) {
        return null;
      }
      if (!svar.ok) {
        throw new Error(`Oversikt-API svarte ${svar.status} på ${sti}`);
      }
      return svar.json();
    },
    enabled: Boolean(aktorId && tjenesteId),
  });

/** Dialogene i Dialogporten for aktørene, slik at oversikten kan vise tittel, status og frist derfra. */
export const useDialogerForAktorer = (aktorIder: string[]) =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT_DIALOGER, ...aktorIder],
    queryFn: async () => (await searchDialogs(aktorIder, undefined, undefined)).searchDialogs?.items ?? [],
    enabled: aktorIder.length > 0,
  });

const kalendersti = (aktorId?: string) => (aktorId ? `/aktorer/${encodeURIComponent(aktorId)}/kalender` : '/kalender');

/** Kalenderen for én aktør, eller for alle aktørene den innloggede kan handle for når aktorId mangler. */
export const useKalender = (aktorId?: string) =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, 'kalender', aktorId ?? 'alle'],
    queryFn: async (): Promise<Kalenderhendelse[]> => (await hent<Kalender>(kalendersti(aktorId))).hendelser,
  });

/** Stien til kalenderen, f.eks. til en nedlastingslenke. Med format 'ics' svarer API-et med en iCalendar-fil. */
export const kalenderUrl = (aktorId?: string, format?: 'ics') =>
  `${BASE}${kalendersti(aktorId)}${format ? `?format=${format}` : ''}`;

/**
 * Henter kalenderen som iCalendar og lagrer den som fil. Går via fetch, så det virker også med MSW-mocken,
 * som ikke fanger opp vanlige lenkeklikk.
 */
export const lastNedKalender = async (aktorId?: string) => {
  const sti = kalenderUrl(aktorId, 'ics');
  const svar = await fetch(sti, { credentials: 'include' });
  if (!svar.ok) {
    throw new Error(`Oversikt-API svarte ${svar.status} på ${sti}`);
  }
  const filnavn = svar.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'min-oversikt.ics';
  const url = URL.createObjectURL(await svar.blob());
  const lenke = document.createElement('a');
  lenke.href = url;
  lenke.download = filnavn;
  lenke.click();
  URL.revokeObjectURL(url);
};

// Samtykke og deling

export const useKlienter = () =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, 'klienter'],
    queryFn: () => hent<Klient[]>('/klienter'),
  });

export const useDomenetyper = () =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, 'domener'],
    queryFn: () => hent<Domenetype[]>('/domener'),
  });

export const useSamtykker = () =>
  useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, 'samtykker'],
    queryFn: () => hent<Samtykkevisning[]>('/samtykker'),
  });

const melding = async (svar: Response) =>
  ((await svar.json().catch(() => ({}))) as { melding?: string }).melding ?? `Oversikt-API svarte ${svar.status}`;

export const giSamtykke = async (foresporsel: Samtykkeforesporsel): Promise<Samtykke> => {
  const svar = await fetch(`${BASE}/samtykker`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(foresporsel),
  });
  if (!svar.ok) {
    throw new Error(await melding(svar));
  }
  return svar.json();
};

export const trekkSamtykke = async (id: string) => {
  const svar = await fetch(`${BASE}/samtykker/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' });
  if (!svar.ok) {
    throw new Error(await melding(svar));
  }
};

/**
 * Private hendelser fra tjenester den innloggede har valgt å vise i Min oversikt (samtykke med retning inn).
 * De hentes fra den private kilden hver gang, lagres ikke og deles ikke med noen etat.
 */
export const usePrivateHendelser = () => {
  const { data: samtykker = [] } = useSamtykker();
  const kilder = samtykker.filter(
    (samtykke) => samtykke.retning === 'inn' && samtykke.status === 'aktiv' && samtykke.klientinfo.deler,
  );
  return useAuthenticatedQuery({
    queryKey: [QUERY_KEYS.OVERSIKT, 'private-hendelser', ...kilder.map((kilde) => kilde.id)],
    queryFn: async (): Promise<Kalenderhendelse[]> => {
      const svar = await Promise.all(
        kilder.map(async (kilde) => {
          const respons = await fetch(kilde.klientinfo.deler?.hendelser ?? '', { credentials: 'include' });
          return respons.ok ? ((await respons.json()) as Kalender).hendelser : [];
        }),
      );
      return svar.flat();
    },
    enabled: kilder.length > 0,
  });
};
