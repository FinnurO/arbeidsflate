import { useState } from 'react';
import type { Kalenderhendelse, Opplysning, Steg, Tilgang } from '../../../../oversikt-api/src/typer.ts';
import { useAktorer, useKalender, useKlient, useOversikt } from '../api.ts';
import { dato, FlateRamme } from '../FlateRamme.tsx';
import styles from '../flate.module.css';
import {
  erEgenHendelse,
  erPassert,
  erUtenforOmfang,
  feiltekst,
  Handlingslenke,
  HvemOgHvorfor,
  kortnavn,
  nedtelling,
  ROLLE,
  STATUS,
  steghandling,
  tidspunkt,
} from '../offentlig.tsx';
import css from './helseportalen.module.css';

const ID = 'helseportalen';

const IKKE_HER =
  'Vedtak fra kommunen, saker hos Nav og oppgaver fra skolen vises hos kommunen og Nav, ikke her. Journalen hos fastlegen vises bare når fullmakten gir innsyn i den.';

/** Helseportalen: timer, legeerklæringer, legemidler og planer for deg og dem du representerer. */
export default function Helseportalen() {
  const { data: klient } = useKlient(ID);
  const aktorer = useAktorer(ID);
  const tilganger = aktorer.data ?? [];
  const [valgt, setValgt] = useState<string>();
  // Uten valg viser vi den som har neste time, så siden ikke åpner på en tom person.
  const { data: allehendelser = [] } = useKalender(ID);
  const nesteTimeForAlle = allehendelser.find((hendelse) => hendelse.type === 'time' && !erPassert(hendelse.start));
  const tilgang =
    tilganger.find((kandidat) => kandidat.aktor.id === (valgt ?? nesteTimeForAlle?.aktor)) ?? tilganger[0];
  const harDegSelv = tilganger.some((kandidat) => kandidat.rolle === 'selv');

  return (
    <FlateRamme id={ID} undertittel="Timer, legeerklæringer, legemidler og planer">
      {aktorer.isLoading && <p className={styles.dempet}>Henter dem du kan se helseopplysninger for …</p>}
      {aktorer.isError && (
        <section className={css.kort}>
          <h2>Vi fikk ikke hentet opplysningene</h2>
          <p>{feiltekst(aktorer.error)}</p>
        </section>
      )}
      {aktorer.isSuccess && (
        <>
          <fieldset className={css.velger}>
            <legend className={css.velgertekst}>Du ser:</legend>
            {!harDegSelv && (
              <span className={css.personIkke} title="Det finnes ingen helseopplysninger om deg selv i demoen">
                Deg selv
                <small>ingen opplysninger</small>
              </span>
            )}
            {tilganger.map((kandidat) => (
              <button
                key={kandidat.aktor.id}
                type="button"
                className={css.person}
                aria-pressed={kandidat.aktor.id === tilgang?.aktor.id}
                onClick={() => setValgt(kandidat.aktor.id)}
              >
                {kandidat.rolle === 'selv' ? 'Deg selv' : kortnavn(kandidat)}
                <small>{kandidat.rolle === 'selv' ? kandidat.aktor.navn : ROLLE[kandidat.rolle]}</small>
              </button>
            ))}
          </fieldset>
          {tilgang ? (
            <Person key={tilgang.aktor.id} tilgang={tilgang} />
          ) : (
            <section className={css.kort}>
              <h2>Ingen helseopplysninger</h2>
              <p>Vi har ingen timer, legeerklæringer eller planer å vise deg.</p>
            </section>
          )}
          <HvemOgHvorfor className={css.hvem} tilganger={tilganger} klient={klient} ikkeHer={IKKE_HER} />
        </>
      )}
    </FlateRamme>
  );
}

const Person = ({ tilgang }: { tilgang: Tilgang }) => {
  const aktorId = tilgang.aktor.id;
  const navn = tilgang.rolle === 'selv' ? 'deg' : kortnavn(tilgang);
  const { data: klient } = useKlient(ID);
  const oversikt = useOversikt(ID, aktorId);
  const kalender = useKalender(ID, aktorId);

  if (oversikt.isLoading) {
    return <p className={styles.dempet}>Henter opplysninger om {navn} …</p>;
  }
  if (oversikt.isError) {
    const utenfor = erUtenforOmfang(oversikt.error);
    return (
      <section className={css.kort}>
        <h2>{utenfor ? `Ingen helseopplysninger om ${navn}` : 'Vi fikk ikke hentet opplysningene'}</h2>
        <p>{utenfor ? 'Helseportalen har ingenting å vise for denne personen.' : feiltekst(oversikt.error)}</p>
      </section>
    );
  }

  const opplysninger = oversikt.data?.opplysninger ?? [];
  const steg = (oversikt.data?.livssituasjoner ?? []).flatMap((livssituasjon) =>
    livssituasjon.faser.flatMap((fase) => fase.steg),
  );
  const forslag = oversikt.data?.tjenesteforslag ?? [];
  const hendelser = (kalender.data ?? []).filter((hendelse) => erEgenHendelse(hendelse, klient));
  const kommende = hendelser.filter(
    (hendelse) => (hendelse.type === 'time' || hendelse.type === 'mote') && !erPassert(hendelse.start),
  );
  const nesteTime = kommende.find((hendelse) => hendelse.type === 'time');
  const andre = kommende.filter((hendelse) => hendelse !== nesteTime);
  const timeavtaler = opplysninger.find((opplysning) => opplysning.domene === 'helse.timeavtaler');
  const ovrige = opplysninger.filter((opplysning) => opplysning.domene !== 'helse.timeavtaler');
  const tomt = opplysninger.length === 0 && steg.length === 0 && kommende.length === 0;

  if (tomt) {
    return (
      <section className={css.kort}>
        <h2>Ingenting å vise for {navn} nå</h2>
        <p>Det er ingen timer, legeerklæringer eller planer for {navn} her.</p>
        {tilgang.rolle === 'foresatt' && (
          <p className={styles.dempet}>
            Barn over 12 år kan snakke med helsesykepleier eller lege uten at foreldrene får vite det. Slike samtaler
            ser bare barnet selv.
          </p>
        )}
      </section>
    );
  }

  return (
    <>
      <NesteTime hendelse={nesteTime} navn={navn} timeavtaler={timeavtaler} />
      {andre.length > 0 && (
        <section className={css.kort}>
          <h2>Flere timer og møter</h2>
          <ul className={css.timeliste}>
            {andre.map((hendelse) => (
              <li key={hendelse.id}>
                <span className={css.timedato}>{tidspunkt(hendelse.start)}</span>
                <span>
                  {hendelse.tittel}
                  {hendelse.sted && !hendelse.tittel.includes(hendelse.sted) && (
                    <span className={styles.dempet}> · {hendelse.sted}</span>
                  )}
                </span>
                <span className={styles.merkelapp}>{nedtelling(hendelse.start)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ovrige.length > 0 && (
        <div className={css.rutenett}>
          {ovrige.map((opplysning) => (
            <Opplysningskort key={opplysning.id} opplysning={opplysning} aktorId={aktorId} />
          ))}
        </div>
      )}
      {steg.length > 0 && <Forlop steg={steg} aktorId={aktorId} />}
      {forslag.length > 0 && (
        <section className={css.kort}>
          <h2>Kanskje aktuelt for {navn}</h2>
          <ul className={css.enkelliste}>
            {forslag.map((tjeneste) => (
              <li key={tjeneste.tjenesteId}>
                <strong>{tjeneste.tittel}</strong> hos {tjeneste.ansvarlig}
                {tjeneste.begrunnelse && <span className={styles.dempet}>. {tjeneste.begrunnelse}.</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

const NesteTime = ({
  hendelse,
  navn,
  timeavtaler,
}: {
  hendelse: Kalenderhendelse | undefined;
  navn: string;
  timeavtaler: Opplysning | undefined;
}) => (
  <section className={css.neste} aria-labelledby="neste-time">
    <h2 id="neste-time">Neste time for {navn}</h2>
    {hendelse ? (
      <>
        <p className={css.nestedato}>{tidspunkt(hendelse.start)}</p>
        <p className={css.nestenedtelling}>{nedtelling(hendelse.start)}</p>
        <p>
          {hendelse.sted ?? hendelse.tittel}
          {hendelse.kilde && !hendelse.sted?.includes(hendelse.kilde.virksomhet) && ` · ${hendelse.kilde.virksomhet}`}
        </p>
        {timeavtaler?.beskrivelse && <p className={styles.dempet}>{timeavtaler.beskrivelse}</p>}
        {hendelse.handling && (
          <div className={styles.korthandling}>
            <Handlingslenke handling={hendelse.handling} aktorId={hendelse.aktor} />
          </div>
        )}
      </>
    ) : (
      <p>{navn === 'deg' ? 'Du' : navn} har ingen timer de neste ukene.</p>
    )}
    {timeavtaler?.merknad && <p className={css.merknad}>{timeavtaler.merknad.tekst}</p>}
  </section>
);

interface Legeerklaering {
  utstedt?: string;
  gyldigTil?: string;
  utstedtAv?: string;
  brukesI?: string[];
}

interface Legemidler {
  multidose?: boolean;
  apotek?: string;
  sistEndret?: string;
  endretAv?: string;
}

interface IndividuellPlan {
  ansvarlig?: string;
  sistOppdatert?: string;
  nesteMote?: string;
  mal?: { mal: string; ansvarlig?: string; status?: string }[];
}

interface Pasientreiser {
  reiser?: { dato: string; til?: string; soktRefusjon?: boolean; ledsager?: boolean }[];
}

interface Helsesamtale {
  sted?: string;
}

/** Fristen for å søke refusjon for en pasientreise er seks måneder etter reisen. */
const refusjonsfrist = (reisedato: string) => {
  const frist = new Date(reisedato);
  frist.setUTCMonth(frist.getUTCMonth() + 6);
  return frist.toISOString().slice(0, 10);
};

const Detaljer = ({ opplysning }: { opplysning: Opplysning }) => {
  switch (opplysning.domene) {
    case 'helse.legeerklaering': {
      const data = opplysning.data as Legeerklaering;
      return (
        <dl className={css.fakta}>
          {data.utstedtAv && (
            <>
              <dt>Skrevet av</dt>
              <dd>{data.utstedtAv}</dd>
            </>
          )}
          {data.utstedt && (
            <>
              <dt>Skrevet</dt>
              <dd>{dato(data.utstedt)}</dd>
            </>
          )}
          {data.brukesI && data.brukesI.length > 0 && (
            <>
              <dt>Brukt i</dt>
              <dd>{data.brukesI.length === 1 ? '1 søknad' : `${data.brukesI.length} søknader`}</dd>
            </>
          )}
        </dl>
      );
    }
    case 'helse.legemidler': {
      const data = opplysning.data as Legemidler;
      return (
        <dl className={css.fakta}>
          {data.apotek && (
            <>
              <dt>Apotek</dt>
              <dd>{data.apotek}</dd>
            </>
          )}
          {data.sistEndret && (
            <>
              <dt>Listen sist endret</dt>
              <dd>
                {dato(data.sistEndret)}
                {data.endretAv && ` av ${data.endretAv.toLowerCase()}`}
              </dd>
            </>
          )}
        </dl>
      );
    }
    case 'helse.individuell-plan': {
      const data = opplysning.data as IndividuellPlan;
      return (
        <>
          {data.mal && data.mal.length > 0 && (
            <ul className={css.enkelliste}>
              {data.mal.map((mal) => (
                <li key={mal.mal}>
                  {mal.mal}
                  {mal.ansvarlig && <span className={styles.dempet}> · {mal.ansvarlig}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className={styles.dempet}>
            {data.ansvarlig && `Ansvarlig: ${data.ansvarlig}. `}
            {data.sistOppdatert && `Sist oppdatert ${dato(data.sistOppdatert)}.`}
          </p>
        </>
      );
    }
    case 'helse.pasientreiser': {
      const reiser = (opplysning.data as Pasientreiser).reiser ?? [];
      return (
        <ul className={css.enkelliste}>
          {reiser.map((reise) => (
            <li key={reise.dato}>
              {dato(reise.dato)} til {reise.til ?? 'behandling'}
              {reise.ledsager && ', med ledsager'}
              <span className={styles.dempet}>
                {reise.soktRefusjon ? ' · søkt' : ` · søk innen ${dato(refusjonsfrist(reise.dato))}`}
              </span>
            </li>
          ))}
        </ul>
      );
    }
    case 'skole.helsesamtale': {
      const data = opplysning.data as Helsesamtale;
      return data.sted ? <p className={styles.dempet}>Sted: {data.sted}.</p> : null;
    }
    default:
      return null;
  }
};

const Opplysningskort = ({ opplysning, aktorId }: { opplysning: Opplysning; aktorId: string }) => (
  <section className={css.kort}>
    <h2>{opplysning.tittel}</h2>
    <p className={css.hovedverdi}>{opplysning.hovedverdi}</p>
    {opplysning.beskrivelse && <p>{opplysning.beskrivelse}</p>}
    <Detaljer opplysning={opplysning} />
    {opplysning.punkter && opplysning.punkter.length > 0 && (
      <ul className={css.enkelliste}>
        {opplysning.punkter.map((punkt) => (
          <li key={punkt.tekst}>
            {punkt.tekst} <span className={css.status}>{STATUS[punkt.status]}</span>
          </li>
        ))}
      </ul>
    )}
    {opplysning.merknad && <p className={css.merknad}>{opplysning.merknad.tekst}</p>}
    <p className={css.kilde}>Fra {opplysning.kilde.virksomhet}</p>
    {opplysning.handling && (
      <div className={styles.korthandling}>
        <Handlingslenke handling={opplysning.handling} aktorId={aktorId} />
      </div>
    )}
  </section>
);

const Forlop = ({ steg, aktorId }: { steg: Steg[]; aktorId: string }) => (
  <section className={css.kort}>
    <h2>Oppgaver og forløp i helsetjenesten</h2>
    <ul className={css.stegliste}>
      {steg.map((ett) => {
        const handling = steghandling(ett);
        return (
          <li key={ett.id} data-status={ett.status}>
            <span className={css.status}>{STATUS[ett.status]}</span>
            <span>
              <strong>{ett.tittel}</strong>
              {ett.ansvarlig && <span className={styles.dempet}> · {ett.ansvarlig}</span>}
              {ett.beskrivelse && <span className={css.stegtekst}>{ett.beskrivelse}</span>}
              {ett.tidspunkt && (
                <span className={css.stegtekst}>
                  {tidspunkt(ett.tidspunkt)} ({nedtelling(ett.tidspunkt)})
                </span>
              )}
              {ett.frist && (
                <span className={css.stegtekst}>
                  Frist {dato(ett.frist)} ({nedtelling(ett.frist)})
                </span>
              )}
            </span>
            {handling && <Handlingslenke handling={handling} aktorId={aktorId} />}
          </li>
        );
      })}
    </ul>
  </section>
);
