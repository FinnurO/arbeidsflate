import { useQueries } from '@tanstack/react-query';
import type { Oversikt, Status, Tjeneste, Tjenestevurdering } from '../../../../oversikt-api/src/typer.ts';
import { lisens } from '../../pages/Oversikt/Tjenestekilde.tsx';
import { ApiFeil, hentSomKlient } from '../api.ts';
import flate from '../flate.module.css';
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

/** Hvor tjenestebeskrivelsen kommer fra: den åpne tjenestekatalogen, med lisens, eller en lokal oppføring. */
export const Tjenestekilde = ({ tjeneste }: { tjeneste: Tjeneste }) => {
  if (tjeneste.opphav?.type !== 'katalog') {
    return <p className={flate.dempet}>Lokal oppføring, skrevet for hånd i demoen.</p>;
  }
  const lisensen = lisens(tjeneste.opphav.lisens);
  return (
    <p className={flate.dempet}>
      Kilde:{' '}
      <a href={tjeneste.katalogUri ?? tjeneste.opphav.katalog} target="_blank" rel="noreferrer">
        åpen tjenestekatalog (regel-ide)
      </a>
      {lisensen && (
        <>
          ,{' '}
          <a href={lisensen.href} target="_blank" rel="noreferrer">
            {lisensen.navn}
          </a>
        </>
      )}
    </p>
  );
};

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
