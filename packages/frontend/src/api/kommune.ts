import { useQuery } from '@tanstack/react-query';
import kobling from '../../../oversikt-api/katalog/kommune.json';
import {
  hentKommunetjenester,
  KOMMUNENUMMER,
  type Kommunebilde,
  type Kommunekobling,
  kommunevariasjon,
} from '../../../oversikt-api/src/kommunetjenester.ts';
import { QUERY_KEYS } from '../constants/queryKeys.ts';

export const kommunekobling = kobling as Kommunekobling;

/** Kommunen som vises: ?kommune=NNNN, ellers eksempelkommunen som står i for Lykke kommune. */
export const valgtKommune = (search: string) => {
  const valgt = new URLSearchParams(search).get('kommune') ?? '';
  return KOMMUNENUMMER.test(valgt) ? valgt : kommunekobling.kommune.eksempelkommune;
};

/**
 * De kommunale mastertjenestene fra regel-ide for én kommune. Hentes rett fra regel-ide sine publiserte filer,
 * ikke fra Oversikt-API: dette er en åpen kilde som ikke vet noe om familien.
 */
export const useKommunetjenester = (kommunenummer: string = kommunekobling.kommune.eksempelkommune) =>
  useQuery<Kommunebilde>({
    queryKey: [QUERY_KEYS.OVERSIKT_KOMMUNE, kommunenummer],
    queryFn: () => hentKommunetjenester(kommunekobling, kommunenummer, (url) => fetch(url)),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

/** Masteren bak en tjeneste i Min oversikt når den kan variere i familiens kommune. */
export const useKommunevariasjon = (tjenesteId: string) => {
  const { data } = useKommunetjenester();
  return { bilde: data, variasjon: kommunevariasjon(data, tjenesteId) };
};
