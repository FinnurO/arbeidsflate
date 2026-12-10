import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type {
  Handling,
  Kalenderhendelse,
  Klient,
  Oversikt,
  Rolle,
  Status,
  Steg,
  Tilgang,
} from '../../../oversikt-api/src/typer.ts';
import { PageRoutes } from '../pages/routes.ts';
import { ApiFeil, flateSti, hentSomKlient, medDemo } from './api.ts';
import { DEMODATO, dagerTil } from './FlateRamme.tsx';
import styles from './flate.module.css';

// Små hjelpere som helseportalen, Nav og kommunen bruker likt. Filen ligger i hver av de tre mappene, slik at
// appene er uavhengige. Den kan flyttes til flater/ hvis flere apper trenger den.

export const ROLLE: Record<Rolle, string> = {
  selv: 'deg selv',
  foresatt: 'du er foresatt',
  fullmektig: 'du har fullmakt',
  eier: 'du er eier',
  'daglig-leder': 'du er daglig leder',
  styreleder: 'du er styreleder',
  regnskapsforer: 'du er regnskapsfører',
  arving: 'du er arving',
};

export const STATUS: Record<Status, string> = {
  'ordnet-automatisk': 'Ordnet automatisk',
  'krever-handling': 'Du må gjøre noe',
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

/** Fornavnet, f.eks. «Lea» for «Lea Rahimi». Virksomheter og eiendommer får hele navnet. */
export const kortnavn = (tilgang: Tilgang) =>
  tilgang.aktor.type === 'person' ? tilgang.aktor.navn.split(' ')[0] : tilgang.aktor.navn;

/** Meldingen i en feil fra API-et. */
export const feiltekst = (feil: unknown) => (feil instanceof Error ? feil.message : 'Ukjent feil');

/** 403: flaten har ingen hjemmel for noe hos aktøren. */
export const erUtenforOmfang = (feil: unknown) => feil instanceof ApiFeil && feil.status === 403;

/** «i dag», «i morgen», «om 5 dager», «for 2 dager siden», regnet fra demodatoen. */
export const nedtelling = (verdi: string) => {
  const dager = dagerTil(verdi);
  if (dager === 0) {
    return 'i dag';
  }
  if (dager === 1) {
    return 'i morgen';
  }
  if (dager === -1) {
    return 'i går';
  }
  return dager > 0 ? `om ${dager} dager` : `for ${-dager} dager siden`;
};

/** Er tidspunktet passert på demodatoen? */
export const erPassert = (verdi: string) => Date.parse(verdi) < DEMODATO.getTime();

const harKlokkeslett = (verdi: string) => verdi.includes('T') && !verdi.includes('T23:59');

/** «torsdag 3. desember kl. 09.00», eller uten klokkeslett når det er en heldagsfrist. */
export const tidspunkt = (verdi: string) => {
  const tid = new Date(verdi);
  const dag = tid.toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!harKlokkeslett(verdi)) {
    return dag;
  }
  const to = (tall: number) => String(tall).padStart(2, '0');
  return `${dag} kl. ${to(tid.getHours())}.${to(tid.getMinutes())}`;
};

/** Lenken for en handling fra API-et. Lenker uten mål («#») vises ikke. */
export const Handlingslenke = ({
  handling,
  aktorId,
  className = styles.knappSekundar,
  children,
}: {
  handling: Handling;
  /** Aktøren handlingen gjelder, for tjenestelenker. */
  aktorId?: string;
  className?: string;
  children?: ReactNode;
}) => {
  const tekst = children ?? handling.tittel;
  const { type, mal } = handling;
  if (mal.startsWith('flate:')) {
    return (
      <Link className={className} to={medDemo(flateSti(mal.slice('flate:'.length)))}>
        {tekst}
      </Link>
    );
  }
  if (type === 'dialog') {
    return (
      <Link className={className} to={medDemo(PageRoutes.inboxItem.replace(':id', mal))}>
        {tekst}
      </Link>
    );
  }
  if (type === 'aktor') {
    return (
      <Link className={className} to={medDemo(PageRoutes.oversiktAktor.replace(':aktorId', encodeURIComponent(mal)))}>
        {tekst}
      </Link>
    );
  }
  if (type === 'tjeneste') {
    const sti = aktorId
      ? PageRoutes.oversiktAktorTjeneste
          .replace(':aktorId', encodeURIComponent(aktorId))
          .replace(':tjenesteId', encodeURIComponent(mal))
      : PageRoutes.oversiktTjeneste.replace(':tjenesteId', encodeURIComponent(mal));
    return (
      <Link className={className} to={medDemo(sti)}>
        {tekst}
      </Link>
    );
  }
  if (mal.startsWith('https://')) {
    return (
      <a className={className} href={mal} target="_blank" rel="noreferrer" title="Åpnes i ny fane">
        {tekst} <span aria-hidden>↗</span>
      </a>
    );
  }
  return null;
};

/** Handlingen for et steg: stegets egen, ellers dialogen det hører til. */
export const steghandling = (steg: Steg): Handling | undefined =>
  steg.handling ?? (steg.dialogId ? { tittel: 'Åpne i innboksen', type: 'dialog', mal: steg.dialogId } : undefined);

/** Sorterer etter frist, tidligste først. Elementer uten frist kommer sist. */
export const sorterEtterFrist = <T,>(elementer: T[], frist: (element: T) => string | undefined) => {
  const tid = (element: T) => {
    const verdi = frist(element);
    return verdi ? Date.parse(verdi) : Number.POSITIVE_INFINITY;
  };
  return [...elementer].sort((a, b) => tid(a) - tid(b));
};

/**
 * Er hendelsen flatens egen? Kalenderen tar med frister fra alle dialogene i en livssituasjon, også dem en annen
 * virksomhet har sendt. Vi viser bare dem som kommer fra en av de ansvarlige i omfanget, og alt som ikke er
 * dialogfrister (timer, møter, utbetalinger og datoer fra opplysningene).
 */
export const erEgenHendelse = (hendelse: Kalenderhendelse, klient: Klient | undefined) => {
  const ansvarlige = klient?.omfang.ansvarlige;
  if (!ansvarlige || !hendelse.id.includes('.dialog.')) {
    return true;
  }
  const kilde = hendelse.kilde?.virksomhet.toLowerCase() ?? '';
  return ansvarlige.some((navn) => kilde.includes(navn.toLowerCase()));
};

/** Henter oversikten for flere aktører på én gang, med samme nøkkel som useOversikt. */
export const oversiktssporring = (klient: string, aktorId: string) => ({
  queryKey: ['flate', klient, 'oversikt', aktorId],
  queryFn: () => hentSomKlient<Oversikt>(klient, `/aktorer/${encodeURIComponent(aktorId)}/oversikt`),
  retry: false,
});

/**
 * Hvem flaten viser opplysninger for, med hvilken rolle, hvorfor (hjemmelen) og hva den ikke ser.
 */
export const HvemOgHvorfor = ({
  tilganger,
  klient,
  ikkeHer,
  className,
}: {
  tilganger: Tilgang[];
  klient: Klient | undefined;
  /** Kort om hva flaten ikke ser, og hvor det vises i stedet. */
  ikkeHer: string;
  className?: string;
}) => (
  <section className={className} aria-label="Hvem du ser opplysninger for">
    <p>
      {tilganger.length === 0 ? (
        'Vi har ingen opplysninger å vise deg her.'
      ) : (
        <>
          Du ser opplysninger for{' '}
          {tilganger.map((tilgang, nr) => (
            <span key={tilgang.aktor.id}>
              {nr > 0 && (nr === tilganger.length - 1 ? ' og ' : ', ')}
              <strong>{tilgang.aktor.navn}</strong> ({ROLLE[tilgang.rolle]})
            </span>
          ))}
          .
        </>
      )}
    </p>
    <details>
      <summary>Hvorfor ser vi dette?</summary>
      {klient?.hjemmel && <p>{klient.hjemmel}</p>}
      <ul>
        {tilganger.map((tilgang) => (
          <li key={tilgang.aktor.id}>
            {tilgang.aktor.navn}: {tilgang.hjemmel.beskrivelse}
            {tilgang.hjemmel.kilde.system && ` (${tilgang.hjemmel.kilde.system})`}.
          </li>
        ))}
      </ul>
    </details>
    <p className={styles.dempet}>
      <strong>Dette ser vi ikke:</strong> {ikkeHer}
    </p>
  </section>
);
