import { useQueries } from '@tanstack/react-query';
import type { Opplysning, Status, Steg, Tilgang, Tjenesteforslag } from '../../../../oversikt-api/src/typer.ts';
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
  STATUS,
  steghandling,
  tidspunkt,
} from '../offentlig.tsx';
import css from './kommune.module.css';

const ID = 'lykke-kommune';

const IKKE_HER =
  'Timer på sykehuset og hos fastlegen vises hos helseportalen, og saker hos Nav vises hos Nav. Skiftet av dødsboet hører til tingretten.';

type Tema = 'helse' | 'skole' | 'bolig' | 'naering' | 'annet';

const TEMA: { id: Tema; tittel: string }[] = [
  { id: 'helse', tittel: 'Helse og omsorg' },
  { id: 'skole', tittel: 'Skole og barnehage' },
  { id: 'bolig', tittel: 'Bolig og byggesak' },
  { id: 'naering', tittel: 'Næring og bevillinger' },
  { id: 'annet', tittel: 'Annet' },
];

const LIVSSITUASJONSTEMA: Record<string, Tema> = {
  'alvorlig-sykt-barn': 'helse',
  'eldre-og-hjelp-i-hverdagen': 'helse',
  'tt-kort': 'helse',
  'barn-og-skole': 'skole',
  'bygge-om-bolig': 'bolig',
  'starte-og-drive-bedrift': 'naering',
};

/** Skole, barnehage og PP-tjenesten hører til skole, byggesak til bolig, uansett livssituasjon. */
const temaForSteg = (steg: Steg, livssituasjon: string): Tema => {
  const ansvarlig = steg.ansvarlig ?? '';
  if (/skole|barnehage|kontaktlærer|PP-tjenesten/i.test(ansvarlig)) {
    return 'skole';
  }
  if (/byggesak/i.test(ansvarlig)) {
    return 'bolig';
  }
  return LIVSSITUASJONSTEMA[livssituasjon] ?? 'annet';
};

const temaForDomene = (domene: string): Tema => {
  const forste = domene.split('.')[0];
  return forste === 'helse' || forste === 'skole' || forste === 'bolig' ? forste : 'annet';
};

const REKKEFOLGE: Status[] = [
  'krever-handling',
  'til-signering',
  'avslatt',
  'utkast',
  'til-behandling',
  'under-arbeid',
  'venter',
  'ikke-startet',
  'senere',
  'ordnet-automatisk',
  'utfort',
  'ikke-aktuelt',
];

interface Stegrad {
  tilgang: Tilgang;
  steg: Steg;
  tema: Tema;
}

interface Opplysningsrad {
  tilgang: Tilgang;
  opplysning: Opplysning;
  tema: Tema;
}

/** Lykke kommune – Min side: vedtak, skole, byggesak, tilskudd og frister for husstanden. */
export default function LykkeKommune() {
  const { data: klient } = useKlient(ID);
  const aktorer = useAktorer(ID);
  const tilganger = aktorer.data ?? [];
  const oversikter = useQueries({ queries: tilganger.map((tilgang) => oversiktssporring(ID, tilgang.aktor.id)) });
  const kalender = useKalender(ID);
  const frister = (kalender.data ?? []).filter(
    (hendelse) => erEgenHendelse(hendelse, klient) && !erPassert(hendelse.start),
  );

  const steg: Stegrad[] = [];
  const opplysninger: Opplysningsrad[] = [];
  const forslag: { tilgang: Tilgang; forslag: Tjenesteforslag }[] = [];
  tilganger.forEach((tilgang, nr) => {
    const oversikt = oversikter[nr]?.data;
    for (const livssituasjon of oversikt?.livssituasjoner ?? []) {
      for (const ett of livssituasjon.faser.flatMap((fase) => fase.steg)) {
        steg.push({ tilgang, steg: ett, tema: temaForSteg(ett, livssituasjon.type) });
      }
    }
    for (const opplysning of oversikt?.opplysninger ?? []) {
      opplysninger.push({ tilgang, opplysning, tema: temaForDomene(opplysning.domene) });
    }
    for (const ett of oversikt?.tjenesteforslag ?? []) {
      forslag.push({ tilgang, forslag: ett });
    }
  });
  const fristtid = (rad: Stegrad) => (rad.steg.frist ? Date.parse(rad.steg.frist) : Number.POSITIVE_INFINITY);
  steg.sort(
    (a, b) => REKKEFOLGE.indexOf(a.steg.status) - REKKEFOLGE.indexOf(b.steg.status) || fristtid(a) - fristtid(b),
  );
  const henter = oversikter.some((svar) => svar.isLoading);

  return (
    <FlateRamme id={ID} undertittel="Min side">
      {aktorer.isLoading && <p className={styles.dempet}>Henter Min side …</p>}
      {aktorer.isError && (
        <section className={css.boks}>
          <h2>Vi fikk ikke hentet Min side</h2>
          <p>{feiltekst(aktorer.error)}</p>
        </section>
      )}
      {aktorer.isSuccess && (
        <>
          <header className={css.velkommen}>
            <h1>Min side</h1>
            <p>Det kommunen har av vedtak, saker og frister for husstanden din.</p>
            <HvemOgHvorfor tilganger={tilganger} klient={klient} ikkeHer={IKKE_HER} />
          </header>

          <section className={css.boks} aria-labelledby="frister">
            <h2 id="frister">Frister og avtaler</h2>
            {frister.length === 0 ? (
              <p className={styles.dempet}>Ingen frister eller avtaler framover.</p>
            ) : (
              <ul className={css.frister}>
                {frister.map((hendelse) => (
                  <li key={hendelse.id} data-type={hendelse.type}>
                    <span className={css.dato}>
                      <strong>{nedtelling(hendelse.start)}</strong>
                      <span>{tidspunkt(hendelse.start)}</span>
                    </span>
                    <span>
                      {hendelse.type === 'frist' && !/^frist/i.test(hendelse.tittel) ? 'Frist: ' : ''}
                      {hendelse.tittel}
                      <span className={css.liten}>
                        {hendelse.aktorNavn}
                        {hendelse.kilde && ` · ${hendelse.kilde.virksomhet}`}
                      </span>
                    </span>
                    {hendelse.handling && <Handlingslenke handling={hendelse.handling} aktorId={hendelse.aktor} />}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {henter && <p className={styles.dempet}>Henter sakene …</p>}
          {oversikter.some((svar) => svar.isError && !erUtenforOmfang(svar.error)) && (
            <p className={styles.dempet}>Noen av sakene kunne ikke hentes nå.</p>
          )}

          {TEMA.map((tema) => {
            const temasteg = steg.filter((rad) => rad.tema === tema.id);
            const temaopplysninger = opplysninger.filter((rad) => rad.tema === tema.id);
            if (temasteg.length === 0 && temaopplysninger.length === 0) {
              return null;
            }
            return (
              <section key={tema.id} className={css.tema} aria-labelledby={`tema-${tema.id}`}>
                <h2 id={`tema-${tema.id}`}>{tema.tittel}</h2>
                {temaopplysninger.length > 0 && (
                  <div className={css.rutenett}>
                    {temaopplysninger.map((rad) => (
                      <Opplysningskort key={`${rad.tilgang.aktor.id}-${rad.opplysning.id}`} rad={rad} />
                    ))}
                  </div>
                )}
                {temasteg.length > 0 && (
                  <ul className={css.saker}>
                    {temasteg.map((rad) => (
                      <Sak key={`${rad.tilgang.aktor.id}-${rad.steg.id}`} rad={rad} />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}

          {forslag.length > 0 && (
            <section className={css.boks} aria-labelledby="sok-om">
              <h2 id="sok-om">Søk om</h2>
              <p className={styles.dempet}>Tjenester fra kommunen som kan passe for husstanden din nå.</p>
              <ul className={css.sokom}>
                {forslag.map(({ tilgang, forslag: ett }) => (
                  <li key={`${tilgang.aktor.id}-${ett.tjenesteId}`}>
                    <strong>{ett.tittel}</strong>
                    <span className={css.liten}>
                      For {kortnavn(tilgang)}
                      {ett.begrunnelse && `. ${ett.begrunnelse}`}
                    </span>
                    <Handlingslenke
                      handling={{ tittel: 'Les mer og søk', type: 'tjeneste', mal: ett.tjenesteId }}
                      aktorId={tilgang.aktor.id}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </FlateRamme>
  );
}

const Person = ({ tilgang }: { tilgang: Tilgang }) => <span className={css.person}>{kortnavn(tilgang)}</span>;

const Sak = ({ rad }: { rad: Stegrad }) => {
  const { tilgang, steg } = rad;
  const handling = steghandling(steg);
  return (
    <li data-status={steg.status}>
      <span className={css.status}>{STATUS[steg.status]}</span>
      <span>
        <Person tilgang={tilgang} /> {steg.tittel}
        <span className={css.liten}>
          {steg.ansvarlig}
          {steg.frist && ` · Frist ${dato(steg.frist)} (${nedtelling(steg.frist)})`}
          {steg.tidspunkt && ` · ${tidspunkt(steg.tidspunkt)}`}
        </span>
      </span>
      {handling && <Handlingslenke handling={handling} aktorId={tilgang.aktor.id} />}
    </li>
  );
};

interface KommunaleVedtak {
  vedtak?: { tjeneste: string; timerPerManed?: number; fra?: string; levert?: { maned: string; timer: number }[] }[];
}

interface IndividuellPlan {
  ansvarlig?: string;
  mal?: { mal: string; ansvarlig?: string }[];
}

interface Byggesak {
  nabovarselfrist?: string;
  antallNaboer?: number;
  merknader?: number;
  planlagtInnsendt?: string;
  saksbehandlingsfrist?: string;
  ansvarligSoker?: string;
}

const manedsnavn = (maned: string) => new Date(`${maned}-01`).toLocaleDateString('nb-NO', { month: 'long' });

const Detaljer = ({ opplysning }: { opplysning: Opplysning }) => {
  switch (opplysning.domene) {
    case 'helse.kommunale-vedtak': {
      const vedtak = (opplysning.data as KommunaleVedtak).vedtak ?? [];
      return (
        <>
          {vedtak.map((ett) => {
            const siste = ett.levert?.at(-1);
            if (!siste || !ett.timerPerManed) {
              return null;
            }
            // Startet vedtaket midt i måneden, blir «2 av 4 timer» misvisende. Da viser vi bare det som er levert.
            if (ett.fra?.startsWith(siste.maned)) {
              return (
                <p key={ett.tjeneste} className={css.levert}>
                  Levert i {manedsnavn(siste.maned)}: {siste.timer} timer. Vedtaket gjelder fra {dato(ett.fra)}.
                </p>
              );
            }
            return (
              <p key={ett.tjeneste} className={css.levert}>
                <span>
                  Levert i {manedsnavn(siste.maned)}: {siste.timer} av {ett.timerPerManed} timer
                </span>
                <meter min={0} max={ett.timerPerManed} low={ett.timerPerManed * 0.75} value={siste.timer} />
              </p>
            );
          })}
        </>
      );
    }
    case 'helse.individuell-plan': {
      const data = opplysning.data as IndividuellPlan;
      return data.mal?.length ? (
        <ul className={css.punkter}>
          {data.mal.map((mal) => (
            <li key={mal.mal}>
              {mal.mal}
              {mal.ansvarlig && <span className={css.liten}>{mal.ansvarlig}</span>}
            </li>
          ))}
        </ul>
      ) : null;
    }
    case 'bolig.byggesak': {
      const data = opplysning.data as Byggesak;
      return (
        <dl className={css.fakta}>
          {data.nabovarselfrist && (
            <>
              <dt>Naboene kan svare til</dt>
              <dd>
                {dato(data.nabovarselfrist)} ({nedtelling(data.nabovarselfrist)})
                {data.antallNaboer !== undefined &&
                  `, ${data.merknader ?? 0} merknader fra ${data.antallNaboer} naboer`}
              </dd>
            </>
          )}
          {data.planlagtInnsendt && (
            <>
              <dt>Søknaden sendes</dt>
              <dd>{dato(data.planlagtInnsendt)}</dd>
            </>
          )}
          {data.saksbehandlingsfrist && (
            <>
              <dt>Kommunen svarer innen</dt>
              <dd>{dato(data.saksbehandlingsfrist)}</dd>
            </>
          )}
          {data.ansvarligSoker && (
            <>
              <dt>Ansvarlig søker</dt>
              <dd>{data.ansvarligSoker}</dd>
            </>
          )}
        </dl>
      );
    }
    default:
      return null;
  }
};

const Opplysningskort = ({ rad }: { rad: Opplysningsrad }) => {
  const { tilgang, opplysning } = rad;
  return (
    <section className={css.kort}>
      <h3>
        <Person tilgang={tilgang} /> {opplysning.tittel}
      </h3>
      <p className={css.hovedverdi}>{opplysning.hovedverdi}</p>
      {opplysning.beskrivelse && <p>{opplysning.beskrivelse}</p>}
      <Detaljer opplysning={opplysning} />
      {opplysning.punkter && opplysning.punkter.length > 0 && (
        <ul className={css.punkter}>
          {opplysning.punkter.map((punkt) => (
            <li key={punkt.tekst} data-status={punkt.status}>
              {punkt.tekst} <span className={css.status}>{STATUS[punkt.status]}</span>
              {punkt.frist && (
                <span className={css.liten}>
                  Frist {dato(punkt.frist)} ({nedtelling(punkt.frist)})
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {opplysning.merknad && <p className={css.merknad}>{opplysning.merknad.tekst}</p>}
      {opplysning.handling && (
        <div className={styles.korthandling}>
          <Handlingslenke handling={opplysning.handling} aktorId={tilgang.aktor.id} />
        </div>
      )}
    </section>
  );
};
