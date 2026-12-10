import { useEffect, useState } from 'react';
import flate from '../flate.module.css';
import { Fristliste, type Fristrad } from './deler.tsx';
import styles from './etterpa.module.css';

// Slik veivisere for etterlatte fungerer i dag: du skriver inn dødsdatoen, og appen regner ut fristene etter de
// generelle reglene. Appen vet ikke om reglene passer for akkurat dette dødsboet, og alt lagres bare på enheten.

const NOKKEL = 'etterpa-demo-dodsdato';

const tilIso = (tid: Date) =>
  `${tid.getFullYear()}-${String(tid.getMonth() + 1).padStart(2, '0')}-${String(tid.getDate()).padStart(2, '0')}`;

const fraIso = (verdi: string) => {
  const [ar, maned, dag] = verdi.split('-').map(Number);
  return new Date(ar ?? 0, (maned ?? 1) - 1, dag ?? 1);
};

const leggTilDager = (verdi: string, dager: number) => {
  const tid = fraIso(verdi);
  tid.setDate(tid.getDate() + dager);
  return tilIso(tid);
};

const leggTilManeder = (verdi: string, maneder: number) => {
  const tid = fraIso(verdi);
  tid.setMonth(tid.getMonth() + maneder);
  return tilIso(tid);
};

/** Virkedager mandag til fredag. Helligdager er ikke regnet med. */
const leggTilVirkedager = (verdi: string, dager: number) => {
  const tid = fraIso(verdi);
  let igjen = dager;
  while (igjen > 0) {
    tid.setDate(tid.getDate() + 1);
    if (tid.getDay() !== 0 && tid.getDay() !== 6) {
      igjen -= 1;
    }
  }
  return tilIso(tid);
};

const reglene = (dodsdato: string): Fristrad[] => [
  {
    id: 'gravferd',
    tittel: 'Gravferden',
    beskrivelse:
      'Gravferden skal som regel holdes senest 10 virkedager etter dødsfallet. Helligdager er ikke regnet med.',
    frist: leggTilVirkedager(dodsdato, 10),
    ansvarlig: 'Begravelsesbyrået og gravplassmyndigheten',
  },
  {
    id: 'skifteform',
    tittel: 'Velg skifteform',
    beskrivelse:
      'Innen 60 dager etter dødsfallet må arvingene overta boet til privat skifte eller be om offentlig skifte.',
    frist: leggTilDager(dodsdato, 60),
    ansvarlig: 'Tingretten',
  },
  {
    id: 'gravferdsstonad',
    tittel: 'Søk om gravferdsstønad',
    beskrivelse: 'Søknaden må komme innen 6 måneder etter dødsfallet. Du må selv finne ut om boet har rett til stønad.',
    frist: leggTilManeder(dodsdato, 6),
    ansvarlig: 'Nav',
  },
  {
    id: 'proklama',
    tittel: 'Proklama',
    beskrivelse:
      'Valgfritt. Kreditorene får 6 uker fra kunngjøringen til å melde krav. Du må selv bestille det og regne ut datoen.',
    utenDato: 'Når du bestiller',
    ansvarlig: 'Tingretten',
  },
  {
    id: 'skattemelding',
    tittel: 'Skattemelding for dødsboet',
    beskrivelse: 'Leveres våren året etter dødsfallet. Sjekk fristen hos Skatteetaten.',
    utenDato: `Våren ${fraIso(dodsdato).getFullYear() + 1}`,
    ansvarlig: 'Skatteetaten',
  },
];

export const ManuelleFrister = () => {
  const [dodsdato, setDodsdato] = useState(() => window.localStorage.getItem(NOKKEL) ?? '');
  useEffect(() => {
    if (dodsdato) {
      window.localStorage.setItem(NOKKEL, dodsdato);
    } else {
      window.localStorage.removeItem(NOKKEL);
    }
  }, [dodsdato]);
  const gyldig = /^\d{4}-\d{2}-\d{2}$/.test(dodsdato);
  return (
    <section className={`${flate.kort} ${styles.manuell}`}>
      <h2 className={flate.korttittel}>Uten samtykke: skriv inn selv</h2>
      <p>
        Slik fungerer veivisere for etterlatte i dag. Du skriver inn dødsdatoen, og Etterpå regner ut fristene etter de
        vanlige reglene. Du må selv sjekke om de gjelder, og finne ut hva som allerede er gjort.
      </p>
      <div className={styles.datofelt}>
        <label htmlFor="dodsdato">Dødsdato</label>
        <input id="dodsdato" type="date" value={dodsdato} onChange={(hendelse) => setDodsdato(hendelse.target.value)} />
      </div>
      {gyldig ? (
        <Fristliste rader={reglene(dodsdato)} />
      ) : (
        <p className={flate.dempet}>Skriv inn dødsdatoen for å se fristene.</p>
      )}
      <p className={flate.dempet}>Dødsdatoen lagres bare på denne enheten.</p>
    </section>
  );
};

const FINN_SELV = [
  { tittel: 'Bankkontoer', hvor: 'Kontakt hver bank avdøde kan ha brukt, med skifteattest eller formuesfullmakt.' },
  { tittel: 'Gjeld', hvor: 'Se etter fakturaer og brev, og vurder proklama så kreditorene melder seg.' },
  { tittel: 'Eiendom', hvor: 'Søk i grunnboken hos Kartverket.' },
  { tittel: 'Kjøretøy', hvor: 'Se vognkortet eller spør Statens vegvesen.' },
  { tittel: 'Pensjon og forsikring', hvor: 'Sjekk Norsk Pensjon og kontakt forsikringsselskapene.' },
  { tittel: 'Testament og ektepakt', hvor: 'Spør tingretten og Brønnøysundregistrene.' },
  { tittel: 'Faste trekk', hvor: 'Gå gjennom kontoutskriftene og si opp abonnementer.' },
];

export const FinnSelv = () => (
  <section className={`${flate.kort} ${styles.manuell}`}>
    <h2 className={flate.korttittel}>Uten samtykke: finn ut selv hva boet eier og skylder</h2>
    <p>Etterpå vet ingenting om dødsboet. Du må spørre hver bank, hvert register og hvert selskap selv.</p>
    <ul className={styles.sjekkliste}>
      {FINN_SELV.map((punkt) => (
        <li key={punkt.tittel}>
          <input type="checkbox" aria-label={punkt.tittel} />
          <div>
            <strong>{punkt.tittel}</strong>
            <p className={flate.dempet}>{punkt.hvor}</p>
          </div>
        </li>
      ))}
    </ul>
  </section>
);
