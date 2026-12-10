import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import brukere from '../../../oversikt-api/data/brukere.json';
import type { Eksempel } from '../../../oversikt-api/src/typer.ts';
import { PageRoutes } from '../pages/routes.ts';
import { medDemo, useKlient } from './api.ts';
import styles from './flate.module.css';
import { finnFlate } from './register.ts';

const innloggetNavn = () => {
  const id = new URLSearchParams(window.location.search).get('playwrightId');
  const bruker = brukere.find((kandidat) => kandidat.playwrightId === id);
  return bruker ? `${bruker.id.charAt(0).toUpperCase()}${bruker.id.slice(1)} Rahimi` : 'ukjent';
};

/**
 * Felles ramme for demoappene: en tydelig skisselinje øverst, og flatens egen topplinje med navn og farge.
 * Alt under er flatens eget innhold.
 */
export const FlateRamme = ({
  id,
  undertittel,
  meny,
  children,
}: {
  id: string;
  undertittel?: string;
  /** Lenker eller faner i topplinjen. */
  meny?: ReactNode;
  children: ReactNode;
}) => {
  const flate = finnFlate(id);
  const { data: klient } = useKlient(id);
  const stil = { '--flate-farge': flate?.farge, '--flate-kontrast': flate?.kontrast } as CSSProperties;
  return (
    <div className={styles.flate} style={stil}>
      <aside className={styles.skisse} aria-label="Om demoappen">
        <span>
          <strong>Skisse</strong> – ikke en ekte tjeneste.
          {klient?.eksempler?.length ? (
            <>
              {' '}
              Slike tjenester finnes i dag: <Eksempellenker eksempler={klient.eksempler} />.
            </>
          ) : null}
        </span>
        <span className={styles.skisselenker}>
          <Link to={medDemo(PageRoutes.flater)}>Alle flatene</Link>
          <Link to={medDemo(PageRoutes.oversiktDeling)}>Deling og samtykke i Min oversikt</Link>
        </span>
      </aside>
      <header className={styles.topp}>
        <div className={styles.merke}>
          <span className={styles.logo} aria-hidden>
            {(klient?.navn ?? id).charAt(0)}
          </span>
          <span>
            <span className={styles.navn}>{klient?.navn ?? id}</span>
            {undertittel && <span className={styles.undertittel}>{undertittel}</span>}
          </span>
        </div>
        {meny && <nav className={styles.meny}>{meny}</nav>}
        <span className={styles.bruker}>Innlogget med ID-porten: {innloggetNavn()}</span>
      </header>
      <main className={styles.innhold}>{children}</main>
      <footer className={styles.bunn}>
        {klient && (
          <p>
            {klient.type === 'offentlig'
              ? `${klient.navn} viser opplysninger med hjemmel: ${klient.hjemmel}`
              : `${klient.navn} viser bare det du har samtykket til. Du ser og trekker tilbake samtykker i Min oversikt.`}
          </p>
        )}
      </footer>
    </div>
  );
};

/** Et enkelt kort. Demoappene kan bruke det eller lage sine egne. */
export const Kort = ({
  tittel,
  children,
  handling,
}: {
  tittel?: ReactNode;
  children: ReactNode;
  handling?: ReactNode;
}) => (
  <section className={styles.kort}>
    {tittel && <h2 className={styles.korttittel}>{tittel}</h2>}
    {children}
    {handling && <div className={styles.korthandling}>{handling}</div>}
  </section>
);

/** Formaterer en dato som «3. desember 2026». */
export const dato = (verdi: string | undefined) =>
  verdi ? new Date(verdi).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

/** Demoen later som det er 26. november 2026, som Min oversikt. */
export const DEMODATO = new Date('2026-11-26T09:00:00+01:00');

/** Hele dager fra demodatoen til datoen. Negativt når den er passert. */
export const dagerTil = (verdi: string) => {
  const start = (tid: Date) => new Date(tid.getFullYear(), tid.getMonth(), tid.getDate()).getTime();
  return Math.round((start(new Date(verdi)) - start(DEMODATO)) / 86_400_000);
};

/** Navnene på virkelige tjenester av samme slag, som lenker ut når de har adresse. */
export const Eksempellenker = ({ eksempler }: { eksempler: Eksempel[] }) =>
  eksempler.map((eksempel, indeks) => (
    <span key={eksempel.navn}>
      {indeks > 0 && (indeks === eksempler.length - 1 ? ' og ' : ', ')}
      {eksempel.url ? (
        <a href={eksempel.url} target="_blank" rel="noreferrer">
          {eksempel.navn}
        </a>
      ) : (
        eksempel.navn
      )}
    </span>
  ));
