import type { ReactNode } from 'react';
import type { Status } from '../../../../oversikt-api/src/typer.ts';
import { dagerTil, dato } from '../FlateRamme.tsx';
import { nedtelling, STATUSTEKST, tone } from '../veiviser.ts';
import styles from './etterpa.module.css';

export const KLIENT = 'etterpa';
export const DODSBO = 'urn:altinn:organization:identifier-no:dodsbo-reza-rahimi';

export const Statusmerke = ({ status }: { status?: Status }) =>
  status ? (
    <span className={styles.status} data-tone={tone(status)}>
      {STATUSTEKST[status]}
    </span>
  ) : null;

export interface Fristrad {
  id: string;
  tittel: string;
  beskrivelse?: string;
  /** date eller date-time */
  frist?: string;
  /** Vises i stedet for datoen når fristen mangler. */
  utenDato?: string;
  status?: Status;
  ansvarlig?: string;
  lenke?: ReactNode;
}

const Datoboks = ({ frist, tekst }: { frist?: string; tekst?: string }) => {
  if (!frist) {
    return <span className={styles.datoUten}>{tekst ?? 'Ingen dato'}</span>;
  }
  const tid = new Date(frist);
  return (
    <span className={styles.dato}>
      <strong>{tid.getDate()}</strong>
      <span>
        {tid.toLocaleDateString('nb-NO', { month: 'short' })} {tid.getFullYear()}
      </span>
    </span>
  );
};

export const Fristliste = ({ rader }: { rader: Fristrad[] }) => (
  <ul className={styles.frister}>
    {rader.map((rad) => (
      <li key={rad.id} className={styles.frist}>
        <Datoboks frist={rad.frist} tekst={rad.utenDato} />
        <div>
          <p className={styles.fristtittel}>{rad.tittel}</p>
          {rad.beskrivelse && <p className={styles.fristtekst}>{rad.beskrivelse}</p>}
          <div className={styles.metalinje}>
            {rad.ansvarlig && <span>{rad.ansvarlig}</span>}
            {rad.frist && <span>Frist {dato(rad.frist)}</span>}
            {rad.lenke}
          </div>
        </div>
        <div className={styles.hoyre}>
          {rad.frist && (
            <span className={`${styles.nedtelling} ${dagerTil(rad.frist) <= 14 ? styles.haster : ''}`}>
              {nedtelling(rad.frist)}
            </span>
          )}
          <Statusmerke status={rad.status} />
        </div>
      </li>
    ))}
  </ul>
);
