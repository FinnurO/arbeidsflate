import type { Opplysning, Oversikt, Steg } from '../../../../oversikt-api/src/typer.ts';
import { useKalender } from '../api.ts';
import { dato, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { handlingHref } from '../veiviser.ts';
import { DODSBO, Fristliste, type Fristrad, KLIENT, Statusmerke } from './deler.tsx';
import styles from './etterpa.module.css';

const Lenke = ({ handling }: { handling: Steg['handling'] }) => {
  const href = handlingHref(handling, DODSBO);
  return href && handling ? (
    <a href={href}>
      {handling.tittel}
      {handling.type === 'dialog' ? ' i Altinn' : ''}
    </a>
  ) : null;
};

const alleSteg = (oversikt: Oversikt) =>
  oversikt.livssituasjoner.flatMap((livssituasjon) => livssituasjon.faser.flatMap((fase) => fase.steg));

const finn = (oversikt: Oversikt, domene: string) =>
  oversikt.opplysninger.find((opplysning) => opplysning.domene === domene);

const kildetekst = (opplysning: Opplysning) =>
  [opplysning.kilde.virksomhet, opplysning.kilde.system].filter(Boolean).join(', ') +
  (opplysning.kilde.hentet ? `, hentet ${dato(opplysning.kilde.hentet)}` : '');

/** Boligen i dødsboet: om den skal selges, og hvorfor. Står i merknaden fra kilden. */
export const Boligsalg = ({ oversikt }: { oversikt: Oversikt }) => {
  const eiendom = finn(oversikt, 'dodsbo.eiendom');
  if (!eiendom?.merknad) {
    return null;
  }
  const selges = eiendom.merknad.tekst.toLowerCase().includes('selge');
  return (
    <section className={styles.salg}>
      <h2>{selges ? 'Boligen skal selges' : 'Boligen'}</h2>
      <p>{eiendom.merknad.tekst}</p>
      <p className={flate.dempet}>
        {eiendom.hovedverdi}. {eiendom.beskrivelse}. Kilde: {kildetekst(eiendom)}.
      </p>
    </section>
  );
};

// Frister og oppgaver

export const FristerFraKilden = ({ oversikt }: { oversikt: Oversikt }) => {
  const kalender = useKalender(KLIENT, DODSBO);
  const medDato: Fristrad[] = (kalender.data ?? [])
    .filter((hendelse) => hendelse.type === 'frist')
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .map((hendelse) => ({
      id: hendelse.id,
      tittel: hendelse.tittel,
      beskrivelse: hendelse.beskrivelse,
      frist: hendelse.start,
      status: hendelse.status,
      ansvarlig: hendelse.kilde?.virksomhet,
      lenke: <Lenke handling={hendelse.handling} />,
    }));
  const iKalenderen = (steg: Steg) => medDato.some((rad) => rad.id.includes(`.${steg.id}.`));
  const ferdig = (steg: Steg) => ['utfort', 'ordnet-automatisk', 'ikke-aktuelt'].includes(steg.status);
  const harProklamafrist = Boolean(finn(oversikt, 'dodsbo.gjeld')?.data.proklamaFrist);
  const utenDato: Fristrad[] = alleSteg(oversikt)
    .filter((steg) => !ferdig(steg) && !iKalenderen(steg))
    .map((steg) => ({
      id: steg.id,
      tittel: steg.tittel,
      beskrivelse:
        steg.id === 'proklama' && !harProklamafrist
          ? `${steg.beskrivelse ?? ''} Ikke bestilt ennå, så det er ingen frist for kreditorene.`
          : steg.beskrivelse,
      utenDato: steg.status === 'senere' ? 'Senere' : 'Ingen dato',
      status: steg.status,
      ansvarlig: steg.ansvarlig,
      lenke: <Lenke handling={steg.handling} />,
    }));
  const skatt = finn(oversikt, 'dodsbo.skatt');
  if (skatt) {
    utenDato.push({
      id: skatt.id,
      tittel: skatt.hovedverdi,
      beskrivelse: skatt.beskrivelse,
      utenDato: typeof skatt.data.skattemeldingLeveres === 'string' ? skatt.data.skattemeldingLeveres : 'Ingen dato',
      ansvarlig: skatt.kilde.virksomhet,
    });
  }
  // Forslag som allerede er et steg (som gravferdsstønaden), vises bare én gang.
  const forslag = oversikt.tjenesteforslag.filter(
    (kandidat) => !alleSteg(oversikt).some((steg) => steg.tittel.toLowerCase().includes(kandidat.tittel.toLowerCase())),
  );
  const arvinger = oversikt.involverte?.filter((person) => person.gruppe === 'Arvinger') ?? [];
  const signert = arvinger.filter((person) => person.tilstand?.type === 'ferdig').length;

  return (
    <>
      <Boligsalg oversikt={oversikt} />
      <h2 className={styles.seksjonstittel}>Fristene</h2>
      <p className={styles.ingress}>
        Hentet fra tingretten, Nav og Skatteetaten. Du har ikke skrevet inn noe. Kilden har siste ord, så åpne oppgaven
        der for å gjøre den.
      </p>
      {kalender.isPending ? <p className={flate.dempet}>Henter fristene …</p> : <Fristliste rader={medDato} />}
      <h3 className={styles.seksjonstittel}>Uten dato ennå</h3>
      <Fristliste rader={utenDato} />

      <h2 className={styles.seksjonstittel}>Oppgaver per fase</h2>
      {oversikt.livssituasjoner.map((livssituasjon) => (
        <ol key={livssituasjon.id} className={styles.faser}>
          {livssituasjon.faser.map((fase) => (
            <li key={fase.id} className={`${styles.fase} ${fase.id === livssituasjon.aktivFase ? styles.aktiv : ''}`}>
              <h3>
                {fase.tittel}
                {fase.id === livssituasjon.aktivFase && (
                  <>
                    {' '}
                    <span className={flate.merkelapp}>Nå</span>
                  </>
                )}
              </h3>
              <ul className={styles.steg}>
                {fase.steg.map((steg) => (
                  <li key={steg.id}>
                    <strong>{steg.tittel}</strong>
                    <Statusmerke status={steg.status} />
                    {steg.beskrivelse && <p>{steg.beskrivelse}</p>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ))}

      <div className={styles.toKolonner}>
        {arvinger.length > 0 && (
          <Kort tittel={`Arvingene: ${signert} av ${arvinger.length} har signert`}>
            <ul className={flate.liste}>
              {arvinger.map((person) => (
                <li key={person.navn}>
                  <strong>{person.navn}</strong>
                  {person.beskrivelse && <span className={flate.dempet}> · {person.beskrivelse}</span>}
                  {person.tilstand && (
                    <>
                      {' '}
                      <span className={flate.merkelapp}>{person.tilstand.tekst}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </Kort>
        )}
        {forslag.length > 0 && (
          <Kort tittel="Dette må kanskje ordnes også">
            <ul className={flate.liste}>
              {forslag.map((kandidat) => (
                <li key={kandidat.tjenesteId}>
                  <strong>{kandidat.tittel}</strong>
                  <div className={flate.dempet}>
                    {kandidat.ansvarlig}
                    {kandidat.begrunnelse ? `. ${kandidat.begrunnelse}.` : ''}
                  </div>
                </li>
              ))}
            </ul>
          </Kort>
        )}
      </div>
    </>
  );
};

// Dødsboet

const GJELDSTYPE: Record<string, string> = {
  boliglan: 'Boliglån',
  kredittkort: 'Kredittkort',
  forbrukslan: 'Forbrukslån',
  annen: 'Annen gjeld',
};

const AVTALETYPE: Record<string, string> = { pensjon: 'Pensjon', livsforsikring: 'Livsforsikring' };

type Rad = Record<string, unknown>;
const liste = (opplysning: Opplysning, felt: string) => (opplysning.data[felt] as Rad[] | undefined) ?? [];

const detaljer = (opplysning: Opplysning): string[] => {
  switch (opplysning.domene) {
    case 'dodsbo.bankkontoer':
      return liste(opplysning, 'kontoer').map((konto) => `${konto.kontotype} i ${konto.bank}`);
    case 'dodsbo.gjeld':
      return liste(opplysning, 'poster').map(
        (post) => `${GJELDSTYPE[String(post.type)] ?? String(post.type)} hos ${post.kreditor}`,
      );
    case 'dodsbo.eiendom':
      return liste(opplysning, 'eiendommer').map((eiendom) =>
        [
          `Bolig i ${eiendom.kommune ?? eiendom.navn}`,
          eiendom.eierandel ? `eierandel ${eiendom.eierandel}` : '',
          ...((eiendom.heftelser as string[] | undefined) ?? []),
        ]
          .filter(Boolean)
          .join(', '),
      );
    case 'dodsbo.kjoretoy':
      return liste(opplysning, 'kjoretoy').map((kjoretoy) => {
        const type = String(kjoretoy.type);
        return type.charAt(0).toUpperCase() + type.slice(1);
      });
    case 'dodsbo.pensjon-forsikring':
      return liste(opplysning, 'avtaler').map(
        (avtale) =>
          `${AVTALETYPE[String(avtale.type)] ?? String(avtale.type)} i ${avtale.selskap}` +
          (avtale.begunstigetUtenforBoet ? '. Utbetales til den som er begunstiget, ikke til boet' : ''),
      );
    case 'dodsbo.aksjer':
      return liste(opplysning, 'poster').map((post) => `${post.andelProsent} % av ${post.selskap}`);
    default:
      return [];
  }
};

export const Dodsboet = ({ oversikt }: { oversikt: Oversikt }) => (
  <>
    <Boligsalg oversikt={oversikt} />
    <h2 className={styles.seksjonstittel}>Hva boet eier og skylder</h2>
    <p className={styles.ingress}>
      Hentet fra bankene, Kartverket, Statens vegvesen, Skatteetaten og forsikringsselskapene, slik Digitalt dødsbo
      gjør. Du trenger ikke spørre hver av dem selv.
    </p>
    <div className={flate.rutenett}>
      {oversikt.opplysninger.map((opplysning) => {
        const punkter = detaljer(opplysning);
        return (
          <section key={opplysning.id} className={styles.post}>
            <h3>{opplysning.tittel}</h3>
            <p className={styles.hovedverdi}>{opplysning.hovedverdi}</p>
            {opplysning.beskrivelse && <p>{opplysning.beskrivelse}</p>}
            {punkter.length > 0 && (
              <ul className={styles.detaljer}>
                {punkter.map((punkt) => (
                  <li key={punkt}>{punkt}</li>
                ))}
              </ul>
            )}
            {opplysning.merknad && opplysning.domene !== 'dodsbo.eiendom' && (
              <p className={styles.merknad}>{opplysning.merknad.tekst}</p>
            )}
            <p className={flate.dempet}>Kilde: {kildetekst(opplysning)}</p>
          </section>
        );
      })}
    </div>
    {oversikt.lagresTil && (
      <p className={flate.dempet}>
        Opplysningene om dødsboet slettes {dato(oversikt.lagresTil)}. Etterpå kopierer dem ikke, men henter dem på nytt
        hver gang.
      </p>
    )}
  </>
);
