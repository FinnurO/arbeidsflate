import { Link, useSearchParams } from 'react-router';
import type { Oversikt } from '../../../../oversikt-api/src/typer.ts';
import { erManglerSamtykke, flateSti, medDemo, useOversikt } from '../api.ts';
import { dato, FlateRamme, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { hrefMedBase, ManglerSamtykke } from '../ManglerSamtykke.tsx';
import { feiltekst, nedtelling, useEgetSamtykke } from '../veiviser.ts';
import { DODSBO, KLIENT } from './deler.tsx';
import styles from './etterpa.module.css';
import { FinnSelv, ManuelleFrister } from './Manuell.tsx';
import { Dodsboet, FristerFraKilden } from './MedSamtykke.tsx';
import { Utlegg } from './Utlegg.tsx';

type Side = 'frister' | 'dodsboet' | 'utlegg';
const SIDER: { id: Side; tekst: string }[] = [
  { id: 'frister', tekst: 'Frister og oppgaver' },
  { id: 'dodsboet', tekst: 'Dødsboet' },
  { id: 'utlegg', tekst: 'Utlegg' },
];

export default function Etterpa() {
  const [parametre] = useSearchParams();
  const side = SIDER.find((kandidat) => kandidat.id === parametre.get('side'))?.id ?? 'frister';
  const oversikt = useOversikt(KLIENT, DODSBO);
  const manglerSamtykke = erManglerSamtykke(oversikt.error);

  return (
    <FlateRamme
      id={KLIENT}
      undertittel="Veiviser for etterlatte"
      meny={SIDER.map((kandidat) => (
        <Link
          key={kandidat.id}
          to={medDemo(flateSti(KLIENT), kandidat.id === 'frister' ? {} : { side: kandidat.id })}
          aria-current={side === kandidat.id ? 'page' : undefined}
        >
          {kandidat.tekst}
        </Link>
      ))}
    >
      {oversikt.isPending && <p className={flate.dempet}>Henter …</p>}
      {oversikt.isError && !manglerSamtykke && <Kort tittel="Noe gikk galt">{feiltekst(oversikt.error)}</Kort>}
      {oversikt.data && <Hode oversikt={oversikt.data} />}

      {side === 'frister' &&
        (oversikt.data ? (
          <FristerFraKilden oversikt={oversikt.data} />
        ) : (
          manglerSamtykke && (
            <div className={styles.toKolonner}>
              <ManuelleFrister />
              <Samtykkeonske />
            </div>
          )
        ))}

      {side === 'dodsboet' &&
        (oversikt.data ? (
          <Dodsboet oversikt={oversikt.data} />
        ) : (
          manglerSamtykke && (
            <div className={styles.toKolonner}>
              <FinnSelv />
              <Samtykkeonske />
            </div>
          )
        ))}

      {side === 'utlegg' && <Utlegg />}
    </FlateRamme>
  );
}

const Samtykkeonske = () => (
  <ManglerSamtykke
    klient={KLIENT}
    aktor={DODSBO}
    aktorNavn="dødsboet etter Reza Rahimi"
    omfang={{ livssituasjoner: ['dodsfall-og-arv'], domener: ['dodsbo'], kalender: true }}
    formal="Hente fristene for gravferd og skifte og oversikten over dødsboet"
    utloper="2027-05-26"
    hvaDuFar="Med samtykke henter Etterpå fristene fra tingretten og Nav, hva som allerede er gjort, og hva boet eier og skylder. Du slipper å skrive inn dødsdatoen og spørre hver bank og hvert register selv."
  />
);

const Hode = ({ oversikt }: { oversikt: Oversikt }) => {
  const { data: samtykke } = useEgetSamtykke(KLIENT, DODSBO);
  const { aktor } = oversikt.tilgang;
  return (
    <section className={styles.hode}>
      <div>
        <h1>{aktor.navn}</h1>
        {aktor.beskrivelse && <p>{aktor.beskrivelse}</p>}
      </div>
      {samtykke && (
        <p className={styles.samtykkelinje}>
          Etterpå henter dette fordi du samtykket {dato(samtykke.gitt)}.
          {samtykke.utloper && ` Samtykket gjelder til ${dato(samtykke.utloper)}, ${nedtelling(samtykke.utloper)}.`}{' '}
          <a href={hrefMedBase(medDemo('/oversikt/deling'))}>Se eller trekk tilbake i Min oversikt</a>
        </p>
      )}
    </section>
  );
};
