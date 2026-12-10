import type { Omfang } from '../../../oversikt-api/src/typer.ts';
import { samtykkeSti, useKlient } from './api.ts';
import styles from './flate.module.css';

/**
 * Vises når API-et svarer «mangler-samtykke». Forklarer hva flaten vil vise, og sender brukeren til
 * Min oversikt for å gi samtykket. Samtykket gis aldri i den private flaten selv.
 */
export const ManglerSamtykke = ({
  klient,
  aktor,
  aktorNavn,
  omfang,
  formal,
  utloper,
  hvaDuFar,
}: {
  klient: string;
  aktor: string;
  aktorNavn: string;
  omfang: Omfang;
  formal: string;
  utloper?: string;
  /** Hva brukeren får i flaten når samtykket er gitt. */
  hvaDuFar: string;
}) => {
  const { data: info } = useKlient(klient);
  return (
    <section className={styles.samtykke}>
      <h2>Hent opplysningene om {aktorNavn} fra det offentlige</h2>
      <p>{hvaDuFar}</p>
      <p className={styles.dempet}>
        {info?.navn ?? klient} ser ingenting før du har samtykket i Min oversikt. Der ser du nøyaktig hva som deles,
        hvorfor og hvor lenge, og du kan trekke samtykket tilbake når du vil.
      </p>
      <div>
        <a className={styles.knapp} href={hrefMedBase(samtykkeSti({ klient, aktor, omfang, formal, utloper }))}>
          Gi samtykke i Min oversikt
        </a>
      </div>
    </section>
  );
};

/** Lenker ut av flaten går via vanlig navigasjon, så Min oversikt starter med riktig innlogging. */
export const hrefMedBase = (sti: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}${sti}`;
