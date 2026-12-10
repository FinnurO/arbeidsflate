import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import brukere from '../../../../oversikt-api/data/brukere.json';
import type { Kalender, Oversikt, Status, Steg } from '../../../../oversikt-api/src/typer.ts';
import { PageRoutes } from '../../pages/routes.ts';
import { ApiFeil, erManglerSamtykke, medDemo, samtykkeSti, useKalender, useOversikt } from '../api.ts';
import { DEMODATO, dagerTil, dato, FlateRamme, Kort } from '../FlateRamme.tsx';
import felles from '../flate.module.css';
import { hrefMedBase, ManglerSamtykke } from '../ManglerSamtykke.tsx';
import { type Bankoversikt, type Dokument, KLIENT, type Konto, type Milepael } from './bankdata.ts';
import styles from './sparebank.module.css';

// Lykke Sparebank: en nettbank som følger byggesaken og bedriftens frister med samtykke. Banken eier kontoene,
// byggelånet og sine egne milepæler. Vedtak, frister og tilskudd eies av kilden og hentes fra Oversikt-API-et.

const APP = `/api/${KLIENT}/v1`;
/** Samtykket for byggelånet varer til lånet er gjort om, anslått til utgangen av 2027. */
const BYGGELAN_UTLOPER = '2027-12-31';
/** Andre samtykker banken ber om, gjelder i ett år fra demodatoen. */
const ETT_AR = `${DEMODATO.getFullYear() + 1}-${String(DEMODATO.getMonth() + 1).padStart(2, '0')}-${String(DEMODATO.getDate()).padStart(2, '0')}`;

const STATUSTEKST: Record<Status, string> = {
  'ordnet-automatisk': 'Ordnet automatisk',
  'krever-handling': 'Krever handling',
  'til-signering': 'Til signering',
  'til-behandling': 'Til behandling',
  'under-arbeid': 'Under arbeid',
  utkast: 'Utkast',
  venter: 'Venter',
  utfort: 'Ferdig',
  'ikke-startet': 'Ikke startet',
  'ikke-aktuelt': 'Ikke aktuelt',
  senere: 'Senere',
  avslatt: 'Avslått',
};

/** Statusene i bolig.stotte hos kilden. */
const ORDNINGSTEKST: Record<string, string> = {
  innvilget: 'Innvilget',
  'ikke-sokt': 'Ikke søkt',
  'under-arbeid': 'Søknad under arbeid',
  'til-behandling': 'Til behandling',
  avslatt: 'Avslått',
  'ikke-aktuelt': 'Ikke aktuelt',
};

interface Ordning {
  ordning: string;
  tittel: string;
  giver: string;
  status: string;
  belop?: number;
  vedtak?: string;
  soknadsfrist?: string;
}

const kr = (belop: number) => `${new Intl.NumberFormat('nb-NO').format(belop)} kr`;
const sum = (poster: { belop: number }[]) => poster.reduce((total, post) => total + post.belop, 0);

const statusklasse = (status: string | undefined) =>
  [
    styles.status,
    status === 'utfort' || status === 'innvilget' || status === 'ordnet-automatisk'
      ? styles.statusOk
      : status === 'ikke-aktuelt' || status === 'avslatt'
        ? styles.statusNei
        : status === 'krever-handling' || status === 'utkast' || status === 'ikke-sokt'
          ? styles.statusVent
          : '',
  ].join(' ');

const nedtelling = (dager: number) =>
  dager === 0 ? 'i dag' : dager === 1 ? 'i morgen' : dager > 1 ? `om ${dager} dager` : `${-dager} dager siden`;

const klokke = (verdi: string) => new Date(verdi).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

const innloggetAktor = () => {
  const id = new URLSearchParams(window.location.search).get('playwrightId');
  return brukere.find((bruker) => bruker.playwrightId === id)?.aktorId;
};

const alleSteg = (oversikt: Oversikt | undefined): Steg[] =>
  oversikt?.livssituasjoner.flatMap((livssituasjon) => livssituasjon.faser.flatMap((fase) => fase.steg)) ?? [];

const ordningene = (oversikt: Oversikt | undefined): Ordning[] =>
  (oversikt?.opplysninger.find((opplysning) => opplysning.domene === 'bolig.stotte')?.data.ordninger as
    | Ordning[]
    | undefined) ?? [];

export default function LykkeSparebank() {
  const [fane, setFane] = useState<'privat' | 'bedrift'>(() =>
    new URLSearchParams(window.location.search).get('fane') === 'bedrift' ? 'bedrift' : 'privat',
  );
  const bank = useQuery({
    queryKey: [KLIENT, 'oversikt'],
    queryFn: async () => {
      const svar = await fetch(`${APP}/oversikt`);
      if (!svar.ok) {
        throw new ApiFeil(svar.status, `Banken svarte ${svar.status}`);
      }
      return (await svar.json()) as Bankoversikt;
    },
    retry: false,
  });

  const meny = (
    <div role="tablist" aria-label="Nettbanken" style={{ display: 'flex', gap: '0.5rem' }}>
      {(['privat', 'bedrift'] as const).map((valg) => (
        <button
          key={valg}
          type="button"
          role="tab"
          aria-selected={fane === valg}
          className={styles.fane}
          onClick={() => setFane(valg)}
        >
          {valg === 'privat' ? 'Privat' : 'Bedrift'}
        </button>
      ))}
    </div>
  );

  return (
    <FlateRamme id={KLIENT} undertittel="Nettbank for privat og bedrift" meny={meny}>
      {bank.isPending && <Kort>Henter kontoene …</Kort>}
      {bank.isError && (
        <Kort tittel="Du er ikke logget inn">
          <p>Åpne banken fra Min oversikt eller listen over flatene, så blir du logget inn.</p>
        </Kort>
      )}
      {bank.data && (fane === 'privat' ? <Privat data={bank.data} /> : <Bedrift data={bank.data} />)}
    </FlateRamme>
  );
}

const Kontoliste = ({ kontoer }: { kontoer: Konto[] }) => (
  <ul className={styles.kontoer}>
    {kontoer.map((konto) => (
      <li key={konto.id} className={styles.konto}>
        <span>
          {konto.navn} <span className={felles.dempet}>{konto.nummer}</span>
        </span>
        <span className={`${styles.belop} ${konto.saldo < 0 ? styles.negativ : ''}`}>{kr(konto.saldo)}</span>
        {konto.merknad && <span className={felles.dempet}>{konto.merknad}</span>}
      </li>
    ))}
  </ul>
);

// Privat: byggelånet for Lykkeveien 12

const Privat = ({ data }: { data: Bankoversikt }) => {
  const { byggelan } = data;
  const oversikt = useOversikt(KLIENT, byggelan.eiendom);
  const kalender = useKalender(KLIENT, byggelan.eiendom);
  const harSamtykke = oversikt.isSuccess;
  const mangler = erManglerSamtykke(oversikt.error);
  return (
    <>
      <div className={styles.kolonner}>
        <Kort tittel={`Hei, ${data.kunde.navn.split(' ')[0]}`}>
          <Kontoliste kontoer={data.kontoer.privat} />
        </Kort>
        <Kort tittel={`Byggelån for ${byggelan.eiendomsnavn}`}>
          <p>
            <span className={`${styles.status} ${styles.statusVent}`}>{byggelan.status}</span> Søkt{' '}
            {dato(byggelan.sokt)}. Rådgiver: {data.kunde.radgiver}.
          </p>
          <p className={felles.dempet}>
            Banken utbetaler byggelånet i deler mens huset bygges, første gang når kommunen har gitt
            igangsettingstillatelse. Når ferdigattesten er gitt, gjøres det om til et vanlig boliglån.
          </p>
        </Kort>
      </div>

      {mangler && (
        <ManglerSamtykke
          klient={KLIENT}
          aktor={byggelan.eiendom}
          aktorNavn={byggelan.eiendomsnavn}
          omfang={{ livssituasjoner: ['bygge-om-bolig'], domener: ['bolig'], kalender: true }}
          formal="Følge byggesaken og tilskuddene for byggelånet til Lykkeveien 12, i stedet for at du sender kopier av tillatelser og vedtak."
          utloper={BYGGELAN_UTLOPER}
          hvaDuFar="Banken ser byggesaken og tilskuddene direkte fra kommunen, Nav og Enova, og regner finansieringsplanen ut fra det kilden sier. Du slipper å sende kopier hver gang noe skjer."
        />
      )}
      {oversikt.isError && !mangler && (
        <Kort tittel="Byggesaken">
          <p>{oversikt.error instanceof Error ? oversikt.error.message : 'Kunne ikke hente byggesaken.'}</p>
        </Kort>
      )}

      {harSamtykke && <Byggesak oversikt={oversikt.data} kalender={kalender.data ?? []} />}

      <Finansieringsplan data={data} oversikt={oversikt.data} />

      <Dokumenter dokumenter={byggelan.dokumenter} oversikt={oversikt.data} harSamtykke={harSamtykke} />

      <Milepaeler milepaeler={data.milepaeler} oversikt={oversikt.data} harSamtykke={harSamtykke} />

      <Deling />
    </>
  );
};

const Byggesak = ({ oversikt, kalender }: { oversikt: Oversikt; kalender: Kalender['hendelser'] }) => {
  const byggesak = oversikt.opplysninger.find((opplysning) => opplysning.domene === 'bolig.byggesak');
  const viktigeSteg = ['nabovarsel', 'byggesoknad', 'igangsettingstillatelse', 'byggestart', 'ferdigattest'];
  const steg = alleSteg(oversikt).filter((kandidat) => viktigeSteg.includes(kandidat.id));
  const kommende = kalender
    .filter((hendelse) => dagerTil(hendelse.start) >= 0)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 5);
  return (
    <div className={styles.kolonner}>
      <Kort tittel="Byggesaken, rett fra kilden">
        {byggesak && (
          <p>
            <strong>{byggesak.hovedverdi}</strong>{' '}
            <span className={felles.dempet}>Kilde: {byggesak.kilde.virksomhet}</span>
          </p>
        )}
        <ul className={styles.steg}>
          {steg.map((kandidat) => (
            <li key={kandidat.id}>
              <p>
                {kandidat.tittel} <span className={statusklasse(kandidat.status)}>{STATUSTEKST[kandidat.status]}</span>
              </p>
              {kandidat.beskrivelse && <p className={felles.dempet}>{kandidat.beskrivelse}</p>}
            </li>
          ))}
        </ul>
      </Kort>
      <Kort tittel="Datoer i byggesaken">
        <ul className={styles.steg}>
          {kommende.map((hendelse) => (
            <li key={hendelse.id}>
              <p>
                <strong>{dato(hendelse.start)}</strong>
                {!hendelse.heldag && hendelse.type !== 'frist' && ` kl. ${klokke(hendelse.start)}`}: {hendelse.tittel}
              </p>
              <p className={felles.dempet}>
                {nedtelling(dagerTil(hendelse.start))}
                {hendelse.kilde?.virksomhet && `, fra ${hendelse.kilde.virksomhet}`}
              </p>
            </li>
          ))}
        </ul>
        <p className={felles.dempet}>
          Møtet i banken står også i byggesaken i Min oversikt, som et privat steg i samme løp.
        </p>
      </Kort>
    </div>
  );
};

const Finansieringsplan = ({ data, oversikt }: { data: Bankoversikt; oversikt?: Oversikt }) => {
  const { byggelan } = data;
  const ordninger = ordningene(oversikt);
  const steg = alleSteg(oversikt);
  const harKilde = ordninger.length > 0;
  const rader = byggelan.tilskudd.map((tilskudd) => {
    const kilde = ordninger.find((ordning) => ordning.ordning === tilskudd.ordning);
    return { tilskudd, kilde, medregnet: kilde?.status !== 'ikke-aktuelt' };
  });
  const kostnader = sum(byggelan.kostnader);
  const egenkapital = sum(byggelan.egenkapital);
  const tilskudd = rader.reduce((total, rad) => total + (rad.medregnet ? rad.tilskudd.forventet : 0), 0);
  const usikre = rader.reduce(
    (total, rad) => total + (rad.medregnet && rad.kilde?.status !== 'innvilget' ? rad.tilskudd.forventet : 0),
    0,
  );
  const tattUt = rader.filter((rad) => !rad.medregnet);
  return (
    <Kort tittel="Finansieringsplan">
      <div className={styles.kolonner}>
        <table className={styles.tabell}>
          <caption className={felles.dempet} style={{ textAlign: 'start' }}>
            Kostnadsoverslag fra arkitekten
          </caption>
          <tbody>
            {byggelan.kostnader.map((post) => (
              <tr key={post.post}>
                <td>{post.post}</td>
                <td className={styles.tall}>{kr(post.belop)}</td>
              </tr>
            ))}
            <tr className={styles.sum}>
              <td>Sum</td>
              <td className={styles.tall}>{kr(kostnader)}</td>
            </tr>
          </tbody>
        </table>
        <table className={styles.tabell}>
          <caption className={felles.dempet} style={{ textAlign: 'start' }}>
            Egenkapital og tilskudd
          </caption>
          <thead>
            <tr>
              <th>Post</th>
              <th>{harKilde ? 'Status hos kilden' : 'Status'}</th>
              <th className={styles.tall}>Beløp</th>
            </tr>
          </thead>
          <tbody>
            {byggelan.egenkapital.map((post) => (
              <tr key={post.post}>
                <td>Egenkapital: {post.post}</td>
                <td>
                  <span className={`${styles.status} ${styles.statusOk}`}>I banken</span>
                </td>
                <td className={styles.tall}>{kr(post.belop)}</td>
              </tr>
            ))}
            {rader.map(({ tilskudd: post, kilde, medregnet }) => (
              <tr key={post.ordning} className={medregnet ? '' : styles.utgatt}>
                <td>
                  {post.tittel}
                  <br />
                  <span className={felles.dempet}>{post.giver}</span>
                </td>
                <td>
                  {kilde ? (
                    <>
                      <span className={statusklasse(kilde.status)}>{ORDNINGSTEKST[kilde.status] ?? kilde.status}</span>
                      {kilde.vedtak && <span className={felles.dempet}> {dato(kilde.vedtak)}</span>}
                      {kilde.soknadsfrist && <span className={felles.dempet}> Frist {dato(kilde.soknadsfrist)}</span>}
                    </>
                  ) : (
                    <span className={styles.status}>{post.oppgittAv ? 'Oppgitt av deg' : 'Ikke kontrollert'}</span>
                  )}
                </td>
                <td className={styles.tall}>{medregnet ? kr(post.forventet) : 'Tatt ut'}</td>
              </tr>
            ))}
            <tr className={styles.sum}>
              <td colSpan={2}>Sum</td>
              <td className={styles.tall}>{kr(egenkapital + tilskudd)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className={styles.lanebehov}>
        <span>Lånebehov</span>
        <strong>{kr(kostnader - egenkapital - tilskudd)}</strong>
      </div>
      {byggelan.ikkeRegnetMed && <p className={felles.dempet}>{byggelan.ikkeRegnetMed}</p>}
      {tattUt.map(({ tilskudd: post }) => (
        <p key={post.ordning} className={styles.merknad}>
          <strong>{post.tittel} er tatt ut av planen.</strong> Du oppga det i lånesøknaden, men kilden sier at det ikke
          er aktuelt: «{steg.find((kandidat) => kandidat.id === post.steg)?.beskrivelse ?? 'Ikke aktuelt.'}» Lånebehovet
          øker med {kr(post.forventet)}.
        </p>
      ))}
      {harKilde ? (
        <p className={felles.dempet}>
          {kr(usikre)} av tilskuddene er ikke innvilget ennå. Banken holder igjen den delen av byggelånet til vedtakene
          kommer, og ser det her med en gang de er fattet. Ikke start arbeidet før vedtakene er kommet.
        </p>
      ) : (
        <p className={felles.dempet}>
          Uten samtykke regner banken med tilskuddene du har oppgitt selv, og ber om kopi av hvert vedtak før pengene
          kan brukes.
        </p>
      )}
    </Kort>
  );
};

const Dokumenter = ({
  dokumenter,
  oversikt,
  harSamtykke,
}: {
  dokumenter: Dokument[];
  oversikt?: Oversikt;
  harSamtykke: boolean;
}) => {
  const steg = alleSteg(oversikt);
  const ordninger = ordningene(oversikt);
  const statusFraKilden = (dokument: Dokument) => {
    const { kilde } = dokument;
    if (kilde?.steg) {
      const funnet = steg.find((kandidat) => kandidat.id === kilde.steg);
      return funnet && `${funnet.ansvarlig ?? 'Kilden'}: ${STATUSTEKST[funnet.status].toLowerCase()}`;
    }
    if (kilde?.ordning) {
      const funnet = ordninger.find((ordning) => ordning.ordning === kilde.ordning);
      return funnet && `${funnet.giver}: ${(ORDNINGSTEKST[funnet.status] ?? funnet.status).toLowerCase()}`;
    }
    if (kilde?.opplysning) {
      const funnet = oversikt?.opplysninger.find((opplysning) => opplysning.id === kilde.opplysning);
      return funnet && `${funnet.kilde.virksomhet}: ${funnet.hovedverdi}`;
    }
    return undefined;
  };
  const fraKilden = dokumenter.filter((dokument) => dokument.kilde);
  const papir = dokumenter.filter((dokument) => !dokument.kilde);
  if (!harSamtykke) {
    return (
      <Kort tittel="Uten samtykke må du sende oss dette">
        <p className={felles.dempet}>
          Banken kan ikke se byggesaken eller vedtakene. Da må du sende kopier, og sende dem på nytt hver gang noe
          endrer seg.
        </p>
        <ul className={styles.dokumenter}>
          {dokumenter.map((dokument) => (
            <li key={dokument.dokument} className={styles.dokument}>
              <span className={styles.ikon} aria-hidden>
                ☐
              </span>
              <p>{dokument.dokument}</p>
            </li>
          ))}
        </ul>
      </Kort>
    );
  }
  return (
    <div className={styles.kolonner}>
      <Kort tittel={`Dette slipper du å sende (${fraKilden.length})`}>
        <p className={felles.dempet}>Banken leser det fra kilden, og ser det med en gang det endrer seg.</p>
        <ul className={styles.dokumenter}>
          {fraKilden.map((dokument) => (
            <li key={dokument.dokument} className={styles.dokument}>
              <span className={styles.ikon} aria-hidden>
                ✓
              </span>
              <div>
                <p>{dokument.dokument}</p>
                <p className={felles.dempet}>{statusFraKilden(dokument) ?? 'Ikke i det du har samtykket til'}</p>
              </div>
            </li>
          ))}
        </ul>
      </Kort>
      <Kort tittel={`Dette må du fortsatt sende (${papir.length})`}>
        <ul className={styles.dokumenter}>
          {papir.map((dokument) => (
            <li key={dokument.dokument} className={styles.dokument}>
              <span className={styles.ikon} aria-hidden>
                ☐
              </span>
              <div>
                <p>{dokument.dokument}</p>
                {dokument.hvorfor && <p className={felles.dempet}>{dokument.hvorfor}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Kort>
    </div>
  );
};

const Milepaeler = ({
  milepaeler,
  oversikt,
  harSamtykke,
}: {
  milepaeler: Milepael[];
  oversikt?: Oversikt;
  harSamtykke: boolean;
}) => {
  const steg = alleSteg(oversikt);
  return (
    <Kort tittel="Bankens milepæler">
      <ul className={styles.frister}>
        {milepaeler.map((milepael) => {
          const dager = milepael.start ? dagerTil(milepael.start) : undefined;
          const kildesteg = steg.find((kandidat) => kandidat.id === milepael.steg);
          return (
            <li key={milepael.id} className={styles.frist}>
              <div className={styles.nedtelling}>
                {dager === undefined ? (
                  <span>Venter på vedtak</span>
                ) : (
                  <>
                    <strong>{dager}</strong>
                    <span>dager</span>
                  </>
                )}
              </div>
              <div>
                <p>
                  <strong>{milepael.tittel}</strong>
                </p>
                <p>
                  {milepael.start
                    ? `${dato(milepael.start)}${milepael.heldag ? '' : ` kl. ${klokke(milepael.start)}`}`
                    : 'Dato ikke satt'}
                  {milepael.sted && `, ${milepael.sted}`}
                </p>
                {milepael.betingelse && (
                  <p>
                    {milepael.betingelse}.{' '}
                    {kildesteg ? (
                      <>
                        Hos kilden nå:{' '}
                        <span className={statusklasse(kildesteg.status)}>{STATUSTEKST[kildesteg.status]}</span>
                      </>
                    ) : (
                      !harSamtykke && (
                        <span className={felles.dempet}>Banken vet det ikke før du sender en kopi av vedtaket.</span>
                      )
                    )}
                  </p>
                )}
                {milepael.beskrivelse && <p className={felles.dempet}>{milepael.beskrivelse}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </Kort>
  );
};

// Bedrift: Lykke Bistro AS

const Bedrift = ({ data }: { data: Bankoversikt }) => {
  const { bedrift } = data;
  const frister = useKalender(KLIENT, bedrift.aktor);
  const [avsatt, setAvsatt] = useState<string[]>([]);
  const avsattBelop = bedrift.avsetninger
    .filter((avsetning) => avsatt.includes(avsetning.hendelse))
    .reduce((total, avsetning) => total + avsetning.belop, 0);
  const kontoer = data.kontoer.bedrift.map((konto) =>
    konto.id === 'driftskonto'
      ? { ...konto, saldo: konto.saldo - avsattBelop }
      : konto.id === 'avsatt'
        ? { ...konto, saldo: konto.saldo + avsattBelop }
        : konto,
  );
  const kommende = (frister.data ?? [])
    .filter((hendelse) => dagerTil(hendelse.start) >= 0)
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    <>
      <div className={styles.kolonner}>
        <Kort tittel={bedrift.navn}>
          <Kontoliste kontoer={kontoer} />
        </Kort>
        <Kort tittel="Starte ny bedrift">
          <p>
            Skal du starte et nytt aksjeselskap, kan banken stifte det digitalt sammen med Brønnøysundregistrene. Flere
            norske banker gjør dette i dag.
          </p>
          <ol className={styles.punkter}>
            <li>Du fyller ut stiftelsesdokumentet og vedtektene i nettbanken.</li>
            <li>Alle stifterne signerer elektronisk.</li>
            <li>Banken oppretter en konto for aksjekapitalen og bekrefter at den er betalt inn.</li>
            <li>Selskapet meldes til Foretaksregisteret, og du får organisasjonsnummeret i Altinn.</li>
          </ol>
          <p className={felles.dempet}>
            Banken sender bare det som trengs for å stifte selskapet. Rollene og fristene ser du etterpå i Min oversikt.
          </p>
        </Kort>
      </div>

      {erManglerSamtykke(frister.error) ? (
        <ManglerSamtykke
          klient={KLIENT}
          aktor={bedrift.aktor}
          aktorNavn={bedrift.navn}
          omfang={{ livssituasjoner: ['starte-og-drive-bedrift'], domener: ['virksomhet'], kalender: true }}
          formal="Vise bedriftens frister i nettbanken, så banken kan minne om dem og sette av penger til skatt og avgift."
          utloper={ETT_AR}
          hvaDuFar="Fristene for a-melding, mva og bevillinger vises med nedtelling, og banken foreslår hvor mye du bør sette av."
        />
      ) : (
        <Kort tittel="Frister mot det offentlige">
          <p className={felles.dempet}>
            Hentet gjennom Oversikt-API-et med samtykket du har gitt i Min oversikt. Fristene eies av Skatteetaten, Nav
            og kommunen. Banken viser dem og hjelper deg å ha pengene klare.
          </p>
          {frister.isPending && <p>Henter fristene …</p>}
          {frister.isError && (
            <p>{frister.error instanceof Error ? frister.error.message : 'Kunne ikke hente fristene.'}</p>
          )}
          <ul className={styles.frister}>
            {kommende.map((hendelse) => {
              const dager = dagerTil(hendelse.start);
              const avsetning = bedrift.avsetninger.find((kandidat) => kandidat.hendelse === hendelse.id);
              const erAvsatt = avsetning && avsatt.includes(avsetning.hendelse);
              return (
                <li key={hendelse.id} className={styles.frist}>
                  <div className={`${styles.nedtelling} ${dager <= 7 ? styles.nedtellingHaster : ''}`}>
                    <strong>{dager}</strong>
                    <span>{dager === 1 ? 'dag' : 'dager'}</span>
                  </div>
                  <div>
                    <p>
                      <strong>{hendelse.tittel}</strong>{' '}
                      {hendelse.status && (
                        <span className={statusklasse(hendelse.status)}>{STATUSTEKST[hendelse.status]}</span>
                      )}
                    </p>
                    <p>
                      Frist {dato(hendelse.start)}, {nedtelling(dager)}.{' '}
                      <span className={felles.dempet}>{hendelse.kilde?.virksomhet}</span>
                    </p>
                    {avsetning && (
                      <div className={styles.forslag}>
                        <div>
                          <p>
                            <strong>{erAvsatt ? `${kr(avsetning.belop)} er satt av` : avsetning.tekst}</strong>
                          </p>
                          <p className={felles.dempet}>
                            {erAvsatt ? 'Pengene står på kontoen Avsatt til skatt og avgift.' : avsetning.grunnlag}
                          </p>
                        </div>
                        <button
                          type="button"
                          className={erAvsatt ? felles.knappSekundar : felles.knapp}
                          onClick={() =>
                            setAvsatt((forrige) =>
                              erAvsatt
                                ? forrige.filter((id) => id !== avsetning.hendelse)
                                : [...forrige, avsetning.hendelse],
                            )
                          }
                        >
                          {erAvsatt ? 'Angre' : `Sett av ${kr(avsetning.belop)}`}
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Kort>
      )}
    </>
  );
};

/** «Vis bankens milepæler i Min oversikt»: et samtykke med retning inn, gitt i Min oversikt. */
const Deling = () => {
  const aktor = innloggetAktor();
  const deling = useQuery({
    queryKey: [KLIENT, 'deling'],
    queryFn: async () => {
      const svar = await fetch(`${APP}/deling/hendelser`);
      if (svar.status === 403) {
        return { delt: false, antall: 0 };
      }
      if (!svar.ok) {
        throw new ApiFeil(svar.status, `Banken svarte ${svar.status}`);
      }
      const { hendelser } = (await svar.json()) as Kalender;
      return { delt: true, antall: hendelser.length };
    },
    retry: false,
  });
  return (
    <Kort tittel="Innstillinger">
      <div className={styles.innstilling}>
        <div>
          <p>
            <strong>Vis bankens milepæler i Min oversikt</strong>
          </p>
          <p className={felles.dempet}>
            Møtet i banken, fristen for lånetilbudet og når byggelånet utbetales, vises i kalenderen i Min oversikt,
            bare for deg. Ingen etat får se dem.
          </p>
        </div>
        {deling.data?.delt ? (
          <p>
            Vises i Min oversikt ({deling.data.antall} milepæler).{' '}
            <a href={hrefMedBase(medDemo(PageRoutes.oversiktDeling))}>Endre eller stopp i Min oversikt</a>
          </p>
        ) : aktor ? (
          <a
            className={felles.knapp}
            href={hrefMedBase(
              samtykkeSti({
                klient: KLIENT,
                aktor,
                omfang: { kalender: true },
                formal: 'Vise bankens milepæler for byggelånet i kalenderen i Min oversikt, bare for deg.',
                utloper: BYGGELAN_UTLOPER,
                retning: 'inn',
              }),
            )}
          >
            Velg i Min oversikt
          </a>
        ) : null}
      </div>
    </Kort>
  );
};
