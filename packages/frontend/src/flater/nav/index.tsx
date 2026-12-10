import { type UseQueryResult, useQueries } from '@tanstack/react-query';
import type {
  Kalenderhendelse,
  Opplysning,
  Oversikt,
  Status,
  Steg,
  Tilgang,
} from '../../../../oversikt-api/src/typer.ts';
import { useAktorer, useKalender, useKlient } from '../api.ts';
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
  oversiktssporring,
  ROLLE,
  STATUS,
  sorterEtterFrist,
  steghandling,
} from '../offentlig.tsx';
import css from './nav.module.css';

const ID = 'nav';

const IKKE_HER =
  'Timer på sykehuset og hos fastlegen, kommunens vedtak, skolen og skatt for restauranten vises hos helseportalen, kommunen og Skatteetaten, ikke her.';

/** Rekkefølgen sakene vises i: det som krever noe av deg først, det som er ferdig sist. */
const REKKEFOLGE: Status[] = [
  'krever-handling',
  'til-signering',
  'avslatt',
  'utkast',
  'til-behandling',
  'venter',
  'under-arbeid',
  'ikke-startet',
  'senere',
  'ordnet-automatisk',
  'utfort',
  'ikke-aktuelt',
];

const etterStatus = (a: Steg, b: Steg) => REKKEFOLGE.indexOf(a.status) - REKKEFOLGE.indexOf(b.status);

/** Krever steget noe av deg? Et avslag gjør det så lenge klagefristen ikke er ute. */
const trengerHandling = (steg: Steg) =>
  steg.status === 'krever-handling' ||
  steg.status === 'til-signering' ||
  (steg.status === 'avslatt' && Boolean(steg.frist) && !erPassert(steg.frist ?? ''));

const alleSteg = (oversikt: Oversikt | undefined) =>
  (oversikt?.livssituasjoner ?? []).flatMap((livssituasjon) => livssituasjon.faser.flatMap((fase) => fase.steg));

const erHjelpemiddel = (steg: Steg) => /hjelpemiddel|tilpasning|ombygging/i.test(`${steg.ansvarlig} ${steg.tittel}`);

interface Sak {
  tilgang: Tilgang;
  svar: UseQueryResult<Oversikt>;
}

/** Nav – dine saker: søknader, vedtak, ytelser og utbetalinger for alle du kan handle for hos Nav. */
export default function Nav() {
  const { data: klient } = useKlient(ID);
  const aktorer = useAktorer(ID);
  const tilganger = aktorer.data ?? [];
  const oversikter = useQueries({ queries: tilganger.map((tilgang) => oversiktssporring(ID, tilgang.aktor.id)) });
  const kalender = useKalender(ID);
  const hendelser = (kalender.data ?? []).filter((hendelse) => erEgenHendelse(hendelse, klient));

  const saker: Sak[] = tilganger.map((tilgang, nr) => ({ tilgang, svar: oversikter[nr] }));
  const gjoremal = sorterEtterFrist(
    saker.flatMap(({ tilgang, svar }) =>
      alleSteg(svar.data)
        .filter(trengerHandling)
        .map((steg) => ({ tilgang, steg })),
    ),
    ({ steg }) => steg.frist,
  );
  const antall = (sak: Sak) => alleSteg(sak.svar.data).filter(trengerHandling).length;
  const sortert = [...saker].sort((a, b) => antall(b) - antall(a));

  return (
    <FlateRamme id={ID} undertittel="Dine saker">
      {aktorer.isLoading && <p className={styles.dempet}>Henter sakene dine …</p>}
      {aktorer.isError && (
        <section className={css.boks}>
          <h2>Vi fikk ikke hentet sakene</h2>
          <p>{feiltekst(aktorer.error)}</p>
        </section>
      )}
      {aktorer.isSuccess && (
        <>
          <header className={css.overskrift}>
            <h1>Dine saker hos Nav</h1>
            <p>For deg og dem du kan handle for. Det som krever noe av deg, står først.</p>
          </header>
          <HvemOgHvorfor className={css.hvem} tilganger={tilganger} klient={klient} ikkeHer={IKKE_HER} />

          <section className={css.gjoremal} aria-labelledby="gjoremal">
            <h2 id="gjoremal">Dette må du gjøre</h2>
            {gjoremal.length === 0 ? (
              <p>Du har ingen oppgaver hos Nav nå.</p>
            ) : (
              <ol className={css.liste}>
                {gjoremal.map(({ tilgang, steg }) => {
                  const handling = steghandling(steg);
                  return (
                    <li key={`${tilgang.aktor.id}-${steg.id}`} className={css.gjoremalrad}>
                      <span className={css.frist}>
                        {steg.frist ? (
                          <>
                            <strong>{nedtelling(steg.frist)}</strong>
                            <span>{dato(steg.frist)}</span>
                          </>
                        ) : (
                          <strong>Snart</strong>
                        )}
                      </span>
                      <span>
                        <strong>{steg.status === 'avslatt' ? `Klag på avslag: ${steg.tittel}` : steg.tittel}</strong>
                        <span className={css.hvemgjelder}>Gjelder {tilgang.aktor.navn}</span>
                        {steg.beskrivelse && <span className={css.tekst}>{steg.beskrivelse}</span>}
                      </span>
                      {handling && (
                        <Handlingslenke handling={handling} aktorId={tilgang.aktor.id} className={styles.knapp} />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {sortert.map((sak) => (
            <Personsaker key={sak.tilgang.aktor.id} sak={sak} hendelser={hendelser} />
          ))}
        </>
      )}
    </FlateRamme>
  );
}

const Utbetalinger = ({ hendelser }: { hendelser: Kalenderhendelse[] }) => (
  <ul className={css.liste}>
    {hendelser.map((hendelse) => (
      <li key={hendelse.id} className={css.rad}>
        <span className={css.frist}>
          <strong>{dato(hendelse.start)}</strong>
          <span>{nedtelling(hendelse.start)}</span>
        </span>
        <span>{hendelse.tittel}</span>
        {hendelse.handling && <Handlingslenke handling={hendelse.handling} aktorId={hendelse.aktor} />}
      </li>
    ))}
  </ul>
);

const Personsaker = ({ sak, hendelser }: { sak: Sak; hendelser: Kalenderhendelse[] }) => {
  const { tilgang, svar } = sak;
  const aktorId = tilgang.aktor.id;
  const tittel = (
    <h2 className={css.persontittel}>
      {tilgang.rolle === 'selv' ? 'Dine egne saker' : tilgang.aktor.navn}
      <span className={css.rolle}>{ROLLE[tilgang.rolle]}</span>
    </h2>
  );

  if (svar.isLoading) {
    return (
      <section className={css.person}>
        {tittel}
        <p className={styles.dempet}>Henter …</p>
      </section>
    );
  }
  if (svar.isError) {
    return (
      <section className={css.person}>
        {tittel}
        <p className={styles.dempet}>
          {erUtenforOmfang(svar.error) ? `Nav har ingen saker for ${kortnavn(tilgang)}.` : feiltekst(svar.error)}
        </p>
      </section>
    );
  }

  const steg = alleSteg(svar.data).sort(etterStatus);
  const soknader = steg.filter((ett) => !erHjelpemiddel(ett));
  const hjelpemidler = steg.filter(erHjelpemiddel);
  const opplysninger = svar.data?.opplysninger ?? [];
  const egneUtbetalinger = hendelser.filter(
    (hendelse) => hendelse.aktor === aktorId && hendelse.type === 'utbetaling' && !erPassert(hendelse.start),
  );
  // Forslag som allerede er et steg i saken, f.eks. «Søk om gravferdsstønad», vises ikke to ganger.
  const forslag = (svar.data?.tjenesteforslag ?? []).filter(
    (tjeneste) => !steg.some((ett) => ett.tittel.toLowerCase().includes(tjeneste.tittel.toLowerCase())),
  );
  const tomt = steg.length === 0 && opplysninger.length === 0 && forslag.length === 0;

  return (
    <section className={css.person}>
      {tittel}
      {tomt && <p className={styles.dempet}>Nav har ingen saker for {kortnavn(tilgang)} nå.</p>}
      {soknader.length > 0 && <Sakliste overskrift="Søknader og vedtak" steg={soknader} aktorId={aktorId} />}
      {hjelpemidler.length > 0 && (
        <Sakliste overskrift="Hjelpemidler og tilpasning av bolig" steg={hjelpemidler} aktorId={aktorId} />
      )}
      {opplysninger.map((opplysning) => (
        <Ytelse key={opplysning.id} opplysning={opplysning} aktorId={aktorId} />
      ))}
      {egneUtbetalinger.length > 0 && (
        <div className={css.del}>
          <h3>Utbetalinger</h3>
          <Utbetalinger hendelser={egneUtbetalinger} />
        </div>
      )}
      {forslag.length > 0 && (
        <div className={css.del}>
          <h3>Dette kan du også søke om</h3>
          <ul className={css.forslag}>
            {forslag.map((tjeneste) => (
              <li key={tjeneste.tjenesteId}>
                <strong>{tjeneste.tittel}</strong>
                {tjeneste.begrunnelse && <span className={styles.dempet}> – {tjeneste.begrunnelse}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

const Sakliste = ({ overskrift, steg, aktorId }: { overskrift: string; steg: Steg[]; aktorId: string }) => (
  <div className={css.del}>
    <h3>{overskrift}</h3>
    <ul className={css.liste}>
      {steg.map((ett) => {
        const handling = steghandling(ett);
        return (
          <li key={ett.id} className={css.rad} data-status={ett.status}>
            <span className={css.status}>{STATUS[ett.status]}</span>
            <span>
              {ett.tittel}
              {ett.frist && (
                <span className={css.hvemgjelder}>
                  {ett.status === 'avslatt' ? 'Klagefrist' : 'Frist'} {dato(ett.frist)} ({nedtelling(ett.frist)})
                </span>
              )}
              {ett.ansvarlig && ett.ansvarlig !== 'Nav' && <span className={css.hvemgjelder}>{ett.ansvarlig}</span>}
            </span>
            {handling && <Handlingslenke handling={handling} aktorId={aktorId} />}
          </li>
        );
      })}
    </ul>
  </div>
);

const Ytelse = ({ opplysning, aktorId }: { opplysning: Opplysning; aktorId: string }) => (
  <div className={css.del}>
    <h3>{opplysning.tittel}</h3>
    <p className={css.hovedverdi}>{opplysning.hovedverdi}</p>
    {opplysning.beskrivelse && <p className={css.tekstavsnitt}>{opplysning.beskrivelse}</p>}
    {opplysning.punkter && opplysning.punkter.length > 0 && (
      <ul className={css.liste}>
        {opplysning.punkter.map((punkt) => (
          <li key={punkt.tekst} className={css.rad} data-status={punkt.status}>
            <span className={css.status}>{STATUS[punkt.status]}</span>
            <span>
              {punkt.tekst}
              {punkt.frist && (
                <span className={css.hvemgjelder}>
                  {punkt.status === 'avslatt' ? 'Klagefrist' : 'Frist'} {dato(punkt.frist)} ({nedtelling(punkt.frist)})
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    )}
    {opplysning.handling && (
      <p className={css.tekstavsnitt}>
        <Handlingslenke handling={opplysning.handling} aktorId={aktorId} />
      </p>
    )}
  </div>
);
