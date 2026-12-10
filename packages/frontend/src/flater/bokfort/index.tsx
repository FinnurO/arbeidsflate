import { type ReactNode, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Handling, Kalenderhendelse, Oversikt, Status } from '../../../../oversikt-api/src/typer.ts';
import { erManglerSamtykke, flateSti, medDemo, useKalender, useOversikt } from '../api.ts';
import { DEMODATO, dagerTil, dato, FlateRamme, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { hrefMedBase, ManglerSamtykke } from '../ManglerSamtykke.tsx';
import { feiltekst, handlingHref, nedtelling, STATUSTEKST, tone, useEgetSamtykke } from '../veiviser.ts';
import styles from './bokfort.module.css';
import { SendAmelding, useAmelding } from './SendAmelding.tsx';

/** Det Bokført vet selv: meldingene systemet klargjør og sender med systembrukeren. */
const EGNE = [
  {
    id: 'a-melding-desember',
    tittel: 'A-melding for desember',
    frist: '2027-01-05',
    beskrivelse: 'Lønnen for desember kjøres i Bokført for 6 ansatte. A-meldingen lages av lønnskjøringen.',
    mottaker: 'Skatteetaten (a-ordningen)',
    pakke: 'A-ordningen',
    kanSendes: true,
  },
  {
    id: 'mva-melding-6-termin',
    tittel: 'Mva-melding for 6. termin (november og desember)',
    frist: '2027-02-10',
    beskrivelse: 'Bokført klargjør meldingen fra bilagene når terminen er over, etter 31. desember.',
    mottaker: 'Skatteetaten',
    pakke: 'Merverdiavgift',
    kanSendes: false,
  },
];

const KLIENT = 'bokfort';
const BISTRO = 'urn:altinn:organization:identifier-no:lykke-bistro';
const OMFANG = { livssituasjoner: ['starte-og-drive-bedrift'], domener: ['virksomhet'], kalender: true };

type Side = 'frister' | 'tilganger';

export default function Bokfort() {
  const [parametre] = useSearchParams();
  const side: Side = parametre.get('side') === 'tilganger' ? 'tilganger' : 'frister';
  const fane = (mal: Side, tekst: string) => (
    <Link
      to={medDemo(flateSti(KLIENT), mal === 'frister' ? {} : { side: mal })}
      aria-current={side === mal ? 'page' : undefined}
    >
      {tekst}
    </Link>
  );
  return (
    <FlateRamme
      id={KLIENT}
      undertittel="Regnskap og lønn · Lykke Bistro AS"
      meny={
        <>
          {fane('frister', 'Frister')}
          {fane('tilganger', 'Systembruker og samtykke')}
        </>
      }
    >
      {side === 'frister' ? <Frister /> : <Tilganger />}
    </FlateRamme>
  );
}

// Frister

interface Fristrad {
  id: string;
  tittel: string;
  beskrivelse?: string;
  frist?: string;
  fristtekst?: string;
  status?: Status;
  kilde?: string;
  handling?: Handling;
}

const Statusmerke = ({ status, tekst }: { status?: Status; tekst?: string }) =>
  status || tekst ? (
    <span className={styles.status} data-tone={tone(status)}>
      {tekst ?? (status ? STATUSTEKST[status] : '')}
    </span>
  ) : null;

const Datoboks = ({ frist, tekst }: { frist?: string; tekst?: string }) => {
  if (!frist) {
    return <span className={styles.datoUten}>{tekst ?? 'Ingen frist'}</span>;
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

const Nedtelling = ({ frist }: { frist?: string }) =>
  frist ? (
    <span className={`${styles.nedtelling} ${dagerTil(frist) <= 7 ? styles.haster : ''}`}>{nedtelling(frist)}</span>
  ) : null;

const Fristlinje = ({ rad, egen, ekstra }: { rad: Fristrad; egen?: boolean; ekstra?: ReactNode }) => {
  const href = handlingHref(rad.handling, BISTRO);
  return (
    <li className={`${styles.frist} ${egen ? styles.egen : ''}`}>
      <Datoboks frist={rad.frist} tekst={rad.fristtekst} />
      <div>
        <p className={styles.fristtittel}>{rad.tittel}</p>
        {rad.beskrivelse && <p className={styles.fristtekst}>{rad.beskrivelse}</p>}
        <div className={styles.metalinje}>
          {rad.kilde && <span>Ansvarlig: {rad.kilde}</span>}
          {rad.frist && <span>Frist {dato(rad.frist)}</span>}
          {href && rad.handling && (
            <a href={href}>
              {rad.handling.tittel}
              {rad.handling.type === 'dialog' ? ' i Altinn' : ''}
            </a>
          )}
        </div>
        {ekstra}
      </div>
      <div className={styles.hoyre}>
        {rad.status !== 'utfort' && <Nedtelling frist={rad.frist} />}
        <Statusmerke status={rad.status} />
      </div>
    </li>
  );
};

const alleSteg = (oversikt: Oversikt | undefined) =>
  oversikt?.livssituasjoner.flatMap((livssituasjon) => livssituasjon.faser.flatMap((fase) => fase.steg)) ?? [];

const erBokfort = (ansvarlig: string | undefined) => Boolean(ansvarlig?.includes('Bokført'));

/** Frister fra kalenderen, steg som må gjøres uten frist, og forslag som følger av noe som har skjedd. */
const andreFrister = (oversikt: Oversikt | undefined, kalender: Kalenderhendelse[] | undefined) => {
  const rader: Fristrad[] = (kalender ?? [])
    .filter((hendelse) => hendelse.type === 'frist' && !erBokfort(hendelse.kilde?.virksomhet))
    .map((hendelse) => ({
      id: hendelse.id,
      tittel: hendelse.tittel,
      beskrivelse: hendelse.beskrivelse,
      frist: hendelse.start,
      status: hendelse.status,
      kilde: hendelse.kilde?.virksomhet,
      handling: hendelse.handling,
    }));
  const iKalenderen = (stegId: string) => rader.some((rad) => rad.id.includes(`.${stegId}.`));
  for (const steg of alleSteg(oversikt)) {
    const maGjores = steg.status === 'krever-handling' || steg.status === 'til-signering';
    if (maGjores && !steg.frist && !erBokfort(steg.ansvarlig) && !iKalenderen(steg.id)) {
      rader.push({
        id: steg.id,
        tittel: steg.tittel,
        beskrivelse: steg.beskrivelse,
        fristtekst: steg.fristtekst,
        status: steg.status,
        kilde: steg.ansvarlig,
        handling: steg.handling,
      });
    }
  }
  // Det som må gjøres uten frist («snarest») sorteres som om fristen er i dag.
  const tid = (rad: Fristrad) =>
    rad.frist
      ? Date.parse(rad.frist)
      : rad.status === 'krever-handling'
        ? DEMODATO.getTime()
        : Number.POSITIVE_INFINITY;
  return rader.sort((a, b) => tid(a) - tid(b));
};

const Frister = () => {
  const oversikt = useOversikt(KLIENT, BISTRO);
  const harSamtykke = oversikt.isSuccess;
  const kalender = useKalender(KLIENT, BISTRO, oversikt.isSuccess);
  const { data: samtykke } = useEgetSamtykke(KLIENT, BISTRO);
  const amelding = useAmelding();
  const andre = useMemo(
    () => (harSamtykke ? andreFrister(oversikt.data, kalender.data) : []),
    [harSamtykke, oversikt.data, kalender.data],
  );
  const speilet = new Map(alleSteg(oversikt.data).map((steg) => [steg.id, steg]));
  const forslag = oversikt.data?.tjenesteforslag.filter((kandidat) => kandidat.begrunnelse) ?? [];

  return (
    <>
      <header>
        <h1 className={styles.tittel}>Frister for Lykke Bistro AS</h1>
        <p className={styles.ingress}>
          Bokført sender a-melding og mva-melding for bedriften. Et regnskapssystem ser i dag bare det det sender selv.
          {harSamtykke &&
            ` Her sender Bokført ${EGNE.length} av ${EGNE.length + andre.length} frister. Resten ser vi fordi dere har samtykket i Min oversikt.`}
        </p>
      </header>

      <h2 className={styles.seksjonstittel}>Det Bokført sender</h2>
      <ul className={styles.frister}>
        {EGNE.map((egen) => {
          const iOversikten = speilet.get(egen.id);
          const sendt = egen.kanSendes && Boolean(amelding.kvittering);
          return (
            <Fristlinje
              key={egen.id}
              egen
              rad={{
                ...egen,
                kilde: 'Bokført (regnskapssystem)',
                status: sendt ? 'utfort' : (iOversikten?.status ?? 'ikke-startet'),
              }}
              ekstra={
                <>
                  <div className={styles.metalinje}>
                    <span>Mottaker: {egen.mottaker}</span>
                    <span>Sendes med systembrukeren (tilgangspakken {egen.pakke})</span>
                    {iOversikten && <span>Vises også i Min oversikt</span>}
                  </div>
                  {egen.kanSendes && <SendAmelding {...amelding} />}
                </>
              }
            />
          );
        })}
      </ul>

      <h2 className={styles.seksjonstittel}>Andre frister mot det offentlige</h2>
      {oversikt.isPending && <p className={flate.dempet}>Henter fra Min oversikt …</p>}
      {erManglerSamtykke(oversikt.error) && (
        <ManglerSamtykke
          klient={KLIENT}
          aktor={BISTRO}
          aktorNavn="Lykke Bistro AS"
          omfang={OMFANG}
          formal="Vise bedriftens frister og oppgaver mot det offentlige i regnskapssystemet, ved siden av det systemet sender selv."
          utloper="2027-11-26"
          hvaDuFar="Bokført ser bare a-meldingen og mva-meldingen, fordi det er dem systemet sender. Med samtykke ser du også frister hos Nav, kommunen og Skatteetaten som angår bedriften, som inntektsmeldinger og bevillinger."
        />
      )}
      {oversikt.isError && !erManglerSamtykke(oversikt.error) && (
        <Kort tittel="Kunne ikke hente fristene">{feiltekst(oversikt.error)}</Kort>
      )}
      {harSamtykke && (
        <>
          <div className={styles.forklaring}>
            <p>
              Dette sender ikke Bokført. Vi ser det bare fordi dere har samtykket i Min oversikt
              {samtykke?.utloper ? `, og samtykket gjelder til ${dato(samtykke.utloper)}` : ''}. Kilden har siste ord:
              åpne oppgaven i Altinn for å gjøre den.{' '}
              <a href={hrefMedBase(medDemo('/oversikt/deling'))}>Se eller trekk tilbake samtykket i Min oversikt</a>.
            </p>
          </div>
          <ul className={styles.frister}>
            {andre.map((rad) => (
              <Fristlinje key={rad.id} rad={rad} />
            ))}
          </ul>
          {forslag.length > 0 && (
            <>
              <h3 className={styles.seksjonstittel}>Kommer, uten frist ennå</h3>
              <ul className={styles.frister}>
                {forslag.map((kandidat) => (
                  <Fristlinje
                    key={kandidat.tjenesteId}
                    rad={{
                      id: kandidat.tjenesteId,
                      tittel: kandidat.tittel,
                      beskrivelse: kandidat.begrunnelse,
                      kilde: kandidat.ansvarlig,
                      fristtekst: 'Ingen frist ennå',
                    }}
                    ekstra={
                      kandidat.tjenesteId === 'endring-aksjeeiere' ? (
                        <p className={flate.dempet}>
                          Bokført ser bare Lykke Bistro AS, ikke dødsboet som eier aksjene. Når skiftet er ferdig, ser
                          du det i Min oversikt.
                        </p>
                      ) : undefined
                    }
                  />
                ))}
              </ul>
            </>
          )}
          <Registrene oversikt={oversikt.data} />
        </>
      )}
    </>
  );
};

const Registrene = ({ oversikt }: { oversikt: Oversikt }) => (
  <Kort tittel="Det registrene sier om bedriften">
    <table className={styles.tabell}>
      <thead>
        <tr>
          <th>Opplysning</th>
          <th>Verdi</th>
          <th>Kilde</th>
        </tr>
      </thead>
      <tbody>
        {oversikt.opplysninger.map((opplysning) => (
          <tr key={opplysning.id}>
            <td>{opplysning.tittel}</td>
            <td>
              {opplysning.hovedverdi}
              {opplysning.beskrivelse && <div className={flate.dempet}>{opplysning.beskrivelse}</div>}
              {opplysning.merknad && (
                <div>
                  <Statusmerke
                    status={opplysning.merknad.alvorlighet === 'advarsel' ? 'krever-handling' : undefined}
                    tekst={opplysning.merknad.tekst}
                  />
                </div>
              )}
            </td>
            <td className={flate.dempet}>
              {opplysning.kilde.virksomhet}
              {opplysning.kilde.system ? `, ${opplysning.kilde.system}` : ''}
              {opplysning.kilde.hentet ? ` (hentet ${dato(opplysning.kilde.hentet)})` : ''}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </Kort>
);

// Systembruker og samtykke

const Tilganger = () => {
  const { data: samtykke, isPending } = useEgetSamtykke(KLIENT, BISTRO);
  const tilMinOversikt = hrefMedBase(medDemo(`/oversikt/aktor/${encodeURIComponent(BISTRO)}`));
  return (
    <>
      <header>
        <h1 className={styles.tittel}>Systembruker og samtykke</h1>
        <p className={styles.ingress}>
          Bokført har to ulike tilganger for Lykke Bistro AS. Systembrukeren lar Bokført sende. Samtykket lar Bokført se
          bedriftens andre frister. Du ser og fjerner begge selv, men på to ulike steder.
        </p>
      </header>
      <div className={styles.toKolonner}>
        <Kort
          tittel="Systembrukeren i Altinn"
          handling={
            <a className={flate.knappSekundar} href={tilMinOversikt}>
              Se Lykke Bistro AS i Min oversikt
            </a>
          }
        >
          <p>
            En systembruker er en upersonlig bruker som sender på vegne av bedriften. Daglig leder godkjente den i
            Altinn da bedriften tok i bruk Bokført. Den har disse tilgangspakkene:
          </p>
          <ul className={styles.pakker}>
            <li className={styles.pakke}>
              <strong>A-ordningen</strong>
              Sende a-melding og få tilbakemeldinger fra a-ordningen.
            </li>
            <li className={styles.pakke}>
              <strong>Merverdiavgift</strong>
              Sende mva-melding og få kvitteringen.
            </li>
          </ul>
          <p>
            Kvitteringene havner i Altinn-innboksen til bedriften, slik at alle med tilgang ser hva som er sendt.
            Systembrukeren gir ikke Bokført rett til å se noe annet.
          </p>
          <p className={flate.dempet}>
            Du ser og sletter systembrukeren i Altinn, under tilgangene til bedriften. Sletter du den, kan Bokført ikke
            lenger sende for Lykke Bistro AS.
          </p>
        </Kort>
        <Kort
          tittel="Samtykket i Min oversikt"
          handling={
            <a className={flate.knappSekundar} href={hrefMedBase(medDemo('/oversikt/deling'))}>
              Se eller trekk tilbake i Min oversikt
            </a>
          }
        >
          {isPending && <p className={flate.dempet}>Henter samtykket …</p>}
          {!isPending && !samtykke && (
            <p>Bokført har ikke samtykke for Lykke Bistro AS nå, og ser derfor bare det systemet sender selv.</p>
          )}
          {samtykke && (
            <>
              <p>{samtykke.formal}</p>
              <table className={styles.tabell}>
                <tbody>
                  <tr>
                    <th>Gjelder</th>
                    <td>{samtykke.aktorNavn}</td>
                  </tr>
                  <tr>
                    <th>Bokført får se</th>
                    <td>
                      Livssituasjonen «Starte og drive bedrift», opplysninger om virksomheten
                      {samtykke.omfang.kalender ? ' og fristene i kalenderen' : ''}
                    </td>
                  </tr>
                  <tr>
                    <th>Gitt</th>
                    <td>{dato(samtykke.gitt)}</td>
                  </tr>
                  <tr>
                    <th>Utløper</th>
                    <td>{samtykke.utloper ? dato(samtykke.utloper) : 'Ikke satt'}</td>
                  </tr>
                </tbody>
              </table>
            </>
          )}
          <p className={flate.dempet}>
            Samtykket gis og trekkes tilbake i Min oversikt, aldri i Bokført. Det gjelder bare Lykke Bistro AS, ikke deg
            selv eller andre du handler for.
          </p>
        </Kort>
      </div>
      <Kort tittel="Forskjellen">
        <table className={styles.tabell}>
          <thead>
            <tr>
              <th />
              <th>Systembruker</th>
              <th>Samtykke</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Gir Bokført rett til å</th>
              <td>Sende a-melding og mva-melding</td>
              <td>Se bedriftens frister og oppgaver mot det offentlige</td>
            </tr>
            <tr>
              <th>Gis av</th>
              <td>Daglig leder, i Altinn</td>
              <td>Den som kan handle for bedriften, i Min oversikt</td>
            </tr>
            <tr>
              <th>Varer</th>
              <td>Til den slettes</td>
              <td>{samtykke?.utloper ? `Til ${dato(samtykke.utloper)}` : 'Til datoen i samtykket'}</td>
            </tr>
            <tr>
              <th>Fjernes i</th>
              <td>Altinn, under tilganger</td>
              <td>Min oversikt, under Deling og samtykke</td>
            </tr>
          </tbody>
        </table>
      </Kort>
    </>
  );
};
