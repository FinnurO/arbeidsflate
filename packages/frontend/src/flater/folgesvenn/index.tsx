import { Link, useSearchParams } from 'react-router';
import type { Oversikt, Status, Steg } from '../../../../oversikt-api/src/typer.ts';
import { erManglerSamtykke, flateSti, medDemo, useKalender, useOversikt } from '../api.ts';
import { DEMODATO, dagerTil, dato, FlateRamme, Kort } from '../FlateRamme.tsx';
import flate from '../flate.module.css';
import { hrefMedBase, ManglerSamtykke } from '../ManglerSamtykke.tsx';
import { feiltekst, handlingHref, nedtelling, useEgetSamtykke } from '../veiviser.ts';
import { alleSteg, KLIENT, LEA, Statusmerke, Tjenestekilde, useTjenester } from './deler.tsx';
import styles from './folgesvenn.module.css';
import { Soknadshjelper } from './Soknadshjelper.tsx';

type Side = 'lopet' | 'rettigheter' | 'soknad';
const SIDER: { id: Side; tekst: string }[] = [
  { id: 'lopet', tekst: 'Løpet' },
  { id: 'rettigheter', tekst: 'Rettigheter' },
  { id: 'soknad', tekst: 'Søknadshjelp' },
];

export default function Folgesvenn() {
  const [parametre] = useSearchParams();
  const side = SIDER.find((kandidat) => kandidat.id === parametre.get('side'))?.id ?? 'lopet';
  const oversikt = useOversikt(KLIENT, LEA);
  return (
    <FlateRamme
      id={KLIENT}
      undertittel="Veiviser for foreldre"
      meny={SIDER.map((kandidat) => (
        <Link
          key={kandidat.id}
          to={medDemo(flateSti(KLIENT), kandidat.id === 'lopet' ? {} : { side: kandidat.id })}
          aria-current={side === kandidat.id ? 'page' : undefined}
        >
          {kandidat.tekst}
        </Link>
      ))}
    >
      {oversikt.isPending && <p className={flate.dempet}>Henter Leas løp …</p>}
      {erManglerSamtykke(oversikt.error) && (
        <ManglerSamtykke
          klient={KLIENT}
          aktor={LEA}
          aktorNavn="Lea"
          omfang={{
            livssituasjoner: ['alvorlig-sykt-barn'],
            domener: ['helse.ytelser', 'helse.kommunale-vedtak', 'helse.individuell-plan'],
            kalender: true,
          }}
          formal="Vise hvor dere er i løpet og fylle ut søknader med opplysninger det offentlige allerede har."
          utloper="2027-05-26"
          hvaDuFar="Følgesvenn viser hvor dere er i løpet, hva som haster, og hvilke rettigheter dere kanskje ikke har søkt. Søknadshjelpen fylles ut med det Nav, kommunen og sykehuset allerede vet, så dere slipper å fortelle historien på nytt."
        />
      )}
      {oversikt.isError && !erManglerSamtykke(oversikt.error) && (
        <Kort tittel="Kunne ikke hente løpet">{feiltekst(oversikt.error)}</Kort>
      )}
      {oversikt.data && (
        <>
          <Barnet oversikt={oversikt.data} />
          {side === 'lopet' && <Lopet oversikt={oversikt.data} />}
          {side === 'rettigheter' && <Rettigheter oversikt={oversikt.data} />}
          {side === 'soknad' && <Soknadshjelper oversikt={oversikt.data} />}
        </>
      )}
    </FlateRamme>
  );
}

const Barnet = ({ oversikt }: { oversikt: Oversikt }) => {
  const { data: samtykke } = useEgetSamtykke(KLIENT, LEA);
  const { aktor } = oversikt.tilgang;
  return (
    <section className={styles.barn}>
      <div>
        <h1>{aktor.navn}</h1>
        {aktor.beskrivelse && <p>{aktor.beskrivelse}</p>}
      </div>
      {samtykke && (
        <p className={styles.samtykkelinje}>
          Følgesvenn ser Leas løp fordi du samtykket {dato(samtykke.gitt)}.
          {samtykke.utloper &&
            ` Samtykket gjelder til ${dato(samtykke.utloper)}, ${nedtelling(samtykke.utloper)}. Da må du gi det på nytt hvis dere vil fortsette.`}{' '}
          <a href={hrefMedBase(medDemo('/oversikt/deling'))}>Se eller trekk tilbake i Min oversikt</a>
        </p>
      )}
    </section>
  );
};

// Løpet

const ferdig = (steg: Steg) => ['utfort', 'ordnet-automatisk', 'ikke-aktuelt'].includes(steg.status);
const MA_GJORES: Status[] = ['krever-handling', 'til-signering', 'avslatt'];

const Oppgave = ({ steg, venter }: { steg: Steg; venter?: boolean }) => {
  const href = handlingHref(steg.handling, LEA);
  const frist = steg.frist;
  return (
    <li className={`${styles.oppgave} ${venter ? styles.venterPaAndre : ''}`}>
      <div>
        <h3>{steg.status === 'avslatt' ? `${steg.tittel}: avslått, dere kan klage` : steg.tittel}</h3>
        {steg.beskrivelse && <p>{steg.beskrivelse}</p>}
        <div className={styles.metalinje}>
          {steg.ansvarlig && <span>Ansvarlig: {steg.ansvarlig}</span>}
          {frist && (
            <span>
              {steg.status === 'avslatt' ? 'Klagefrist' : 'Frist'} {dato(frist)}
            </span>
          )}
          {!frist && steg.fristtekst && <span>{steg.fristtekst}</span>}
          {href && steg.handling && (
            <a href={href}>
              {steg.handling.tittel}
              {steg.handling.type === 'dialog' ? ' i Altinn' : ''}
            </a>
          )}
        </div>
      </div>
      <div className={styles.hoyre}>
        {frist && (
          <span className={`${styles.nedtelling} ${dagerTil(frist) <= 7 ? styles.haster : ''}`}>
            {nedtelling(frist)}
          </span>
        )}
        <Statusmerke status={steg.status} />
      </div>
    </li>
  );
};

const Lopet = ({ oversikt }: { oversikt: Oversikt }) => {
  const kalender = useKalender(KLIENT, LEA);
  const steg = alleSteg(oversikt);
  const etterFrist = (a: Steg, b: Steg) =>
    (a.frist ? Date.parse(a.frist) : Number.POSITIVE_INFINITY) -
    (b.frist ? Date.parse(b.frist) : Number.POSITIVE_INFINITY);
  const neste = steg
    .filter((kandidat) => MA_GJORES.includes(kandidat.status) && (!kandidat.frist || dagerTil(kandidat.frist) >= 0))
    .sort(etterFrist);
  const venter = steg.filter((kandidat) => kandidat.status === 'venter');
  const avtaler = (kalender.data ?? [])
    .filter((hendelse) => hendelse.type === 'time' || hendelse.type === 'mote')
    .filter((hendelse) => dagerTil(hendelse.start) >= 0 && dagerTil(hendelse.start) <= 21)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const team = oversikt.involverte?.filter((person) => !person.erDeg && person.gruppe !== 'Foreldre') ?? [];

  return (
    <>
      {oversikt.livssituasjoner.map((livssituasjon) => (
        <section key={livssituasjon.id}>
          <h2 className={styles.seksjonstittel}>Hvor er dere i løpet</h2>
          {livssituasjon.forklaring && <p className={styles.ingress}>{livssituasjon.forklaring}</p>}
          <ol className={styles.faser}>
            {livssituasjon.faser.map((fase) => {
              const antallFerdig = fase.steg.filter(ferdig).length;
              const aktiv = fase.id === livssituasjon.aktivFase;
              return (
                <li key={fase.id} className={`${styles.fase} ${aktiv ? styles.aktiv : ''}`}>
                  <div className={styles.fasehode}>
                    <h3>{fase.tittel}</h3>
                    {aktiv && <span className={styles.her}>Dere er her</span>}
                  </div>
                  {fase.beskrivelse && <p className={flate.dempet}>{fase.beskrivelse}</p>}
                  <div className={styles.framdrift} aria-hidden>
                    <span style={{ width: `${(antallFerdig / Math.max(fase.steg.length, 1)) * 100}%` }} />
                  </div>
                  <span className={flate.dempet}>
                    {antallFerdig} av {fase.steg.length} ferdig
                  </span>
                  <ul className={styles.steg}>
                    {fase.steg.map((kandidat) => (
                      <li key={kandidat.id}>
                        <span>{kandidat.tittel}</span>
                        <Statusmerke status={kandidat.status} />
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <h2 className={styles.seksjonstittel}>Neste steg</h2>
      {neste.length === 0 ? (
        <p>Ingenting venter på dere akkurat nå.</p>
      ) : (
        <ul className={styles.oppgaver}>
          {neste.map((kandidat) => (
            <Oppgave key={kandidat.id} steg={kandidat} />
          ))}
        </ul>
      )}

      {venter.length > 0 && (
        <>
          <h3 className={styles.seksjonstittel}>Venter på noen andre</h3>
          <ul className={styles.oppgaver}>
            {venter.map((kandidat) => (
              <Oppgave key={kandidat.id} steg={kandidat} venter />
            ))}
          </ul>
          <p className={flate.dempet}>
            Følgesvenn ser bare Lea. Hvis noe venter på arbeidsgiveren din, ser du det i Min oversikt.
          </p>
        </>
      )}

      <div className={styles.toKolonner}>
        <Kort tittel="De neste tre ukene">
          {avtaler.length === 0 ? (
            <p className={flate.dempet}>Ingen timer eller møter.</p>
          ) : (
            <ul className={styles.enkelListe}>
              {avtaler.map((hendelse) => (
                <li key={hendelse.id}>
                  <strong>
                    {new Date(hendelse.start).toLocaleDateString('nb-NO', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                    {!hendelse.heldag &&
                      ` kl. ${new Date(hendelse.start).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`}
                  </strong>
                  <div>
                    {hendelse.tittel}
                    {hendelse.sted && !hendelse.tittel.includes(hendelse.sted) ? `, ${hendelse.sted}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className={flate.dempet}>Regnet fra {dato(DEMODATO.toISOString())}.</p>
        </Kort>
        <Kort tittel="Teamet rundt Lea">
          <ul className={styles.enkelListe}>
            {team.map((person) => {
              const href = handlingHref(person.handling, LEA);
              return (
                <li key={person.navn}>
                  <strong>{person.navn}</strong>
                  {person.tilstand && (
                    <>
                      {' '}
                      <span className={flate.merkelapp}>{person.tilstand.tekst}</span>
                    </>
                  )}
                  {person.beskrivelse && <div className={flate.dempet}>{person.beskrivelse}</div>}
                  {href && person.handling && <a href={href}>{person.handling.tittel}</a>}
                </li>
              );
            })}
          </ul>
        </Kort>
      </div>
    </>
  );
};

// Rettigheter

const Rettigheter = ({ oversikt }: { oversikt: Oversikt }) => {
  const steg = alleSteg(oversikt);
  const forslag = [
    ...oversikt.tjenesteforslag.map((kandidat) => ({
      tjenesteId: kandidat.tjenesteId,
      tittel: kandidat.tittel,
      ansvarlig: kandidat.ansvarlig,
      begrunnelse: kandidat.begrunnelse,
    })),
    ...steg
      .filter((kandidat) => kandidat.status === 'ikke-startet' && kandidat.tjenesteId)
      .filter((kandidat) => !oversikt.tjenesteforslag.some((annet) => annet.tjenesteId === kandidat.tjenesteId))
      .map((kandidat) => ({
        tjenesteId: kandidat.tjenesteId ?? kandidat.id,
        tittel: kandidat.tittel,
        ansvarlig: kandidat.ansvarlig ?? '',
        begrunnelse: kandidat.beskrivelse,
      })),
  ];
  const detaljer = useTjenester(forslag.map((kandidat) => kandidat.tjenesteId));
  const harAllerede = steg.filter((kandidat) => kandidat.status === 'utfort');

  return (
    <>
      <header>
        <h2 className={styles.seksjonstittel}>Rettigheter dere kanskje ikke har søkt</h2>
        <p className={styles.ingress}>
          Forslagene kommer fra Nav, kommunen og sykehuset, ut fra det de vet om Lea. Diagnosen står ikke i
          opplysningene, og Følgesvenn trenger den ikke.
        </p>
      </header>
      <div className={flate.rutenett}>
        {forslag.map((kandidat, indeks) => {
          const { tjeneste, vurdering, vurderingHentet } = detaljer[indeks] ?? {};
          return (
            <section key={kandidat.tjenesteId} className={styles.rettighet}>
              <h3>{kandidat.tittel}</h3>
              <span className={flate.dempet}>{kandidat.ansvarlig}</span>
              {kandidat.begrunnelse && <p className={styles.begrunnelse}>{kandidat.begrunnelse}</p>}
              {tjeneste?.beskrivelse && <p>{tjeneste.beskrivelse}</p>}
              {tjeneste && <Tjenestekilde tjeneste={tjeneste} />}
              {vurdering && (
                <p>
                  <Statusmerke status={vurdering.status} /> {vurdering.sammendrag}
                </p>
              )}
              {vurderingHentet && !vurdering && (
                <p className={flate.dempet}>Ikke vurdert for Lea ennå, så dere må ta det opp selv.</p>
              )}
              <a
                href={hrefMedBase(
                  medDemo(`/oversikt/aktor/${encodeURIComponent(LEA)}/tjenester/${kandidat.tjenesteId}`),
                )}
              >
                Les mer i Min oversikt
              </a>
            </section>
          );
        })}
      </div>
      <Kort tittel="Det dere allerede har">
        <ul className={styles.enkelListe}>
          {harAllerede.map((kandidat) => (
            <li key={kandidat.id}>
              <strong>{kandidat.tittel}</strong>
              {kandidat.beskrivelse && <div className={flate.dempet}>{kandidat.beskrivelse}</div>}
            </li>
          ))}
        </ul>
      </Kort>
    </>
  );
};
