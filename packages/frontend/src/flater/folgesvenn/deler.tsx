import { useQueries } from '@tanstack/react-query';
import type { Oversikt, Status, Tjeneste, Tjenestevurdering } from '../../../../oversikt-api/src/typer.ts';
import { ApiFeil, hentSomKlient } from '../api.ts';
import { STATUSTEKST, tone } from '../veiviser.ts';
import styles from './folgesvenn.module.css';

export const KLIENT = 'folgesvenn';
export const LEA = 'urn:altinn:person:identifier-no:lea-rahimi';

export const Statusmerke = ({ status }: { status?: Status }) =>
  status ? (
    <span className={styles.status} data-tone={tone(status)}>
      {STATUSTEKST[status]}
    </span>
  ) : null;

export const alleSteg = (oversikt: Oversikt) =>
  oversikt.livssituasjoner.flatMap((livssituasjon) => livssituasjon.faser.flatMap((fase) => fase.steg));

const hentVurdering = async (tjenesteId: string) => {
  try {
    return await hentSomKlient<Tjenestevurdering>(
      KLIENT,
      `/aktorer/${encodeURIComponent(LEA)}/tjenester/${encodeURIComponent(tjenesteId)}`,
    );
  } catch (feil) {
    // 404 betyr at etaten ikke har vurdert tjenesten for Lea.
    if (feil instanceof ApiFeil && feil.status === 404) {
      return null;
    }
    throw feil;
  }
};

/** Tjenestebeskrivelsen og etatens vurdering (null når den ikke er vurdert) for hver tjeneste. */
export const useTjenester = (ider: string[]) => {
  const tjenester = useQueries({
    queries: ider.map((id) => ({
      queryKey: ['flate', KLIENT, 'tjeneste', id],
      queryFn: () => hentSomKlient<Tjeneste>(KLIENT, `/tjenester/${encodeURIComponent(id)}`),
      retry: false,
    })),
  });
  const vurderinger = useQueries({
    queries: ider.map((id) => ({
      queryKey: ['flate', KLIENT, 'vurdering', LEA, id],
      queryFn: () => hentVurdering(id),
      retry: false,
    })),
  });
  return ider.map((id, indeks) => ({
    id,
    tjeneste: tjenester[indeks]?.data,
    vurdering: vurderinger[indeks]?.data,
    vurderingHentet: vurderinger[indeks]?.isSuccess,
  }));
};
