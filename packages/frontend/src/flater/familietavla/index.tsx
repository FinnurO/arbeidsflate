import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, type FormEvent, useMemo, useState } from 'react';
import brukere from '../../../../oversikt-api/data/brukere.json';
import type { Kalender, Kalenderhendelse } from '../../../../oversikt-api/src/typer.ts';
import { PageRoutes } from '../../pages/routes.ts';
import { ApiFeil, erManglerSamtykke, hentSomKlient, medDemo, samtykkeSti } from '../api.ts';
import { DEMODATO, FlateRamme, Kort } from '../FlateRamme.tsx';
import felles from '../flate.module.css';
import { hrefMedBase, ManglerSamtykke } from '../ManglerSamtykke.tsx';
import { finnFlate } from '../register.ts';
import {
  type Familieavtale,
  type Familiedata,
  type Familiemedlem,
  type Kategori,
  KLIENT,
  type Kobling,
} from './avtaler.ts';
import styles from './familietavla.module.css';
import {
  dagnokkel,
  finnKollisjoner,
  fraAvtale,
  fraNokkel,
  fraOffentlig,
  type Kollisjon,
  klokke,
  leggTilDager,
  mandag,
  type Post,
  posterPaDag,
  ukedagOgDato,
  ukenummer,
} from './visning.ts';

// Familietavla: en privat familiekalender. Familiens egne avtaler ligger i appen. Offentlige datoer hentes fra
// Oversikt-API-et, men bare for aktører brukeren har samtykket til i Min oversikt, én om gangen.

const APP = `/api/${KLIENT}/v1`;
const HOVEDFARGE = finnFlate(KLIENT)?.farge ?? '#7a3e9d';
const I_DAG = dagnokkel(DEMODATO);
/** Uka etter demodatoen. Der skjer det mest. */
const START = leggTilDager(mandag(DEMODATO), 7);
/** Samtykkene Familietavla ber om, gjelder i ett år. */
const UTLOPER = `${DEMODATO.getFullYear() + 1}-${I_DAG.slice(5)}`;

const KATEGORIER: { id: Kategori; navn: string }[] = [
  { id: 'privat', navn: 'Privat' },
  { id: 'jobb', navn: 'Jobb' },
  { id: 'fritid', navn: 'Fritid' },
  { id: 'barnehage', navn: 'Barnehage' },
  { id: 'skole', navn: 'Skole' },
  { id: 'bursdag', navn: 'Bursdag' },
];

const innloggetAktor = () => {
  const id = new URLSearchParams(window.location.search).get('playwrightId');
  return brukere.find((bruker) => bruker.playwrightId === id)?.aktorId;
};

const hentApp = async <T,>(sti: string, init?: RequestInit): Promise<T> => {
  const svar = await fetch(`${APP}${sti}`, init);
  if (!svar.ok) {
    const innhold = (await svar.json().catch(() => ({}))) as { melding?: string; kode?: string };
    throw new ApiFeil(svar.status, innhold.melding ?? `Familietavla svarte ${svar.status}`, innhold.kode);
  }
  return (svar.status === 204 ? undefined : await svar.json()) as T;
};

const ikkeIgjen = (antall: number, feil: unknown) => !(feil instanceof ApiFeil) && antall < 2;

const farge = (verdi: string) => ({ '--farge': verdi }) as CSSProperties;

const somListe = (navn: string[]) =>
  navn.length > 1 ? `${navn.slice(0, -1).join(', ')} og ${navn.at(-1)}` : (navn[0] ?? '');

export default function Familietavla() {
  const queryClient = useQueryClient();
  const [visning, setVisning] = useState<'uke' | 'maned'>('uke');
  const [fokus, setFokus] = useState(START);
  const [skjulte, setSkjulte] = useState<string[]>([]);

  const familiedata = useQuery({
    queryKey: [KLIENT, 'familie'],
    queryFn: () => hentApp<Familiedata>('/familie'),
    retry: ikkeIgjen,
  });
  const avtaler = useQuery({
    queryKey: [KLIENT, 'avtaler'],
    queryFn: async () => (await hentApp<{ avtaler: Familieavtale[] }>('/avtaler')).avtaler,
    retry: ikkeIgjen,
  });
  const familie = familiedata.data?.familie ?? [];
  const koblinger = familiedata.data?.koblinger ?? [];

  // Samme nøkkel og kall som useKalender i api.ts, men for en liste aktører som kommer fra appens eget API.
  const kalendere = useQueries({
    queries: koblinger.map((kobling) => ({
      queryKey: ['flate', KLIENT, 'kalender', kobling.aktor],
      queryFn: async () =>
        (await hentSomKlient<Kalender>(KLIENT, `/aktorer/${encodeURIComponent(kobling.aktor)}/kalender`))
          .hendelser as Kalenderhendelse[],
      retry: ikkeIgjen,
    })),
  });

  const poster = useMemo(() => {
    const egne = (avtaler.data ?? []).map((avtale) => fraAvtale(avtale, familie, HOVEDFARGE));
    const offentlige = koblinger.flatMap((kobling, i) =>
      (kalendere[i]?.data ?? []).map((hendelse) => fraOffentlig(hendelse, kobling, familie, HOVEDFARGE)),
    );
    return [...egne, ...offentlige];
  }, [avtaler.data, familie, koblinger, kalendere]);

  const kollisjoner = useMemo(() => finnKollisjoner(poster, familie), [poster, familie]);
  const iKrasj = useMemo(
    () => new Set(kollisjoner.flatMap((kollisjon) => [kollisjon.a.id, kollisjon.b.id])),
    [kollisjoner],
  );
  const synlige = poster.filter((post) => post.nokler.some((nokkel) => !skjulte.includes(nokkel)));

  const slett = useMutation({
    mutationFn: (avtaleId: string) => hentApp<void>(`/avtaler/${encodeURIComponent(avtaleId)}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KLIENT] }),
  });

  const navn = (ider: string[]) => somListe(ider.map((id) => familie.find((medlem) => medlem.id === id)?.navn ?? id));

  const visDag = (dag: string) => {
    setFokus(fraNokkel(dag));
    setVisning('uke');
  };

  const meny = (
    <>
      <button type="button" className={styles.fane} aria-pressed={visning === 'uke'} onClick={() => setVisning('uke')}>
        Uke
      </button>
      <button
        type="button"
        className={styles.fane}
        aria-pressed={visning === 'maned'}
        onClick={() => setVisning('maned')}
      >
        Måned
      </button>
    </>
  );

  if (familiedata.isError || avtaler.isError) {
    return (
      <FlateRamme id={KLIENT} undertittel="Familiekalender" meny={meny}>
        <Kort tittel="Fant ikke familien">
          <p>
            Du må være logget inn for å se familiekalenderen. Åpne Familietavla fra Min oversikt eller listen over
            flatene.
          </p>
        </Kort>
      </FlateRamme>
    );
  }

  // Er ingen koblet til ennå, forklarer vi hvorfor med det fulle samtykkekortet for den som betyr mest.
  const alleSvart = kalendere.length > 0 && kalendere.every((kalender) => !kalender.isPending);
  const ingenKoblet = alleSvart && kalendere.every((kalender) => !kalender.isSuccess);
  const manglende = koblinger.filter((_, i) => erManglerSamtykke(kalendere[i]?.error));
  const forsteManglende = manglende.find((kobling) => kobling.person === 'lea') ?? manglende[0];

  return (
    <FlateRamme id={KLIENT} undertittel="Familiekalenderen til Rahimi Berg" meny={meny}>
      {ingenKoblet && forsteManglende && (
        <ManglerSamtykke
          klient={KLIENT}
          aktor={forsteManglende.aktor}
          aktorNavn={forsteManglende.navn}
          omfang={forsteManglende.omfang}
          formal={forsteManglende.formal}
          utloper={UTLOPER}
          hvaDuFar={`${forsteManglende.hvaDuFar} Du kobler til én person eller ett hus om gangen.`}
        />
      )}

      <div className={styles.toppkolonner}>
        <Kort tittel="Familien">
          <ul className={styles.personer}>
            {[
              ...familie.map((medlem) => ({ id: medlem.id, navn: medlem.navn, farge: medlem.farge })),
              ...koblinger
                .filter((kobling) => !kobling.person)
                .map((kobling) => ({ id: kobling.aktor, navn: kobling.navn, farge: kobling.farge ?? HOVEDFARGE })),
            ].map((valg) => (
              <li key={valg.id}>
                <button
                  type="button"
                  className={styles.person}
                  style={farge(valg.farge)}
                  aria-pressed={!skjulte.includes(valg.id)}
                  onClick={() =>
                    setSkjulte((forrige) =>
                      forrige.includes(valg.id) ? forrige.filter((id) => id !== valg.id) : [...forrige, valg.id],
                    )
                  }
                >
                  <span className={styles.prikk} aria-hidden />
                  {valg.navn}
                </button>
              </li>
            ))}
          </ul>
          <p className={felles.dempet}>
            Trykk på et navn for å skjule eller vise avtalene. Offentlige datoer har dobbel strek og merket «Offentlig».
          </p>
        </Kort>

        <Kort tittel="Offentlige datoer">
          <p className={felles.dempet}>
            Familietavla ser ingenting fra det offentlige før du har samtykket i Min oversikt, for én om gangen.
          </p>
          <ul className={styles.koblinger}>
            {koblinger.map((kobling, i) => (
              <Koblingsrad
                key={kobling.aktor}
                kobling={kobling}
                familie={familie}
                antall={kalendere[i]?.data?.length}
                laster={kalendere[i]?.isPending ?? true}
                feil={kalendere[i]?.error}
              />
            ))}
            {familie
              .filter((medlem) => !koblinger.some((kobling) => kobling.person === medlem.id))
              .map((medlem) => (
                <li key={medlem.id} className={styles.kobling}>
                  <span className={styles.prikk} style={farge(medlem.farge)} aria-hidden />
                  <span className={styles.koblingnavn}>{medlem.navn}</span>
                  <span className={styles.mangler}>Ingen offentlige datoer å hente i demoen</span>
                </li>
              ))}
          </ul>
        </Kort>
      </div>

      {kollisjoner.length > 0 && (
        <section className={`${felles.kort} ${styles.kollisjoner}`} aria-labelledby="kollisjoner">
          <h2 id="kollisjoner" className={felles.korttittel}>
            {kollisjoner.length === 1 ? '1 ting krasjer' : `${kollisjoner.length} ting krasjer`}
          </h2>
          <ul className={styles.kollisjonsliste}>
            {kollisjoner.map((kollisjon) => (
              <Kollisjonsrad key={kollisjon.id} kollisjon={kollisjon} navn={navn} onVis={visDag} />
            ))}
          </ul>
        </section>
      )}

      <section className={felles.kort} aria-labelledby="kalender">
        {visning === 'uke' ? (
          <Ukevisning
            fokus={fokus}
            poster={synlige}
            iKrasj={iKrasj}
            onFokus={setFokus}
            onSlett={(avtaleId) => slett.mutate(avtaleId)}
          />
        ) : (
          <Manedsvisning fokus={fokus} poster={synlige} iKrasj={iKrasj} onFokus={setFokus} onVelgDag={visDag} />
        )}
        {avtaler.isPending && <p className={felles.dempet}>Henter avtalene …</p>}
      </section>

      <NyAvtale familie={familie} standarddato={dagnokkel(fokus)} />

      <Deling />
    </FlateRamme>
  );
}

const Koblingsrad = ({
  kobling,
  familie,
  antall,
  laster,
  feil,
}: {
  kobling: Kobling;
  familie: Familiemedlem[];
  antall?: number;
  laster: boolean;
  feil: unknown;
}) => {
  const fargen = familie.find((medlem) => medlem.id === kobling.person)?.farge ?? kobling.farge ?? HOVEDFARGE;
  const lenke = hrefMedBase(
    samtykkeSti({
      klient: KLIENT,
      aktor: kobling.aktor,
      omfang: kobling.omfang,
      formal: kobling.formal,
      utloper: UTLOPER,
    }),
  );
  return (
    <li className={styles.kobling}>
      <span className={styles.prikk} style={farge(fargen)} aria-hidden />
      <span className={styles.koblingnavn}>{kobling.navn}</span>
      {laster ? (
        <span className={styles.mangler}>Henter …</span>
      ) : erManglerSamtykke(feil) ? (
        <>
          <span className={styles.mangler}>Ikke koblet til</span>
          <a className={styles.lenkeknapp} href={lenke} title={kobling.hvaDuFar}>
            Koble til
          </a>
        </>
      ) : feil instanceof ApiFeil && feil.kode === 'utenfor-omfang' ? (
        // API-et svarer 403 når samtykket finnes, men ingenting hos aktøren er innenfor det.
        <span className={styles.koblet}>Koblet til, ingen datoer innenfor samtykket</span>
      ) : feil ? (
        <span className={styles.mangler}>{feil instanceof Error ? feil.message : 'Kunne ikke hente datoene'}</span>
      ) : (
        <span className={styles.koblet}>Koblet til, {antall === 1 ? '1 dato' : `${antall ?? 0} datoer`}</span>
      )}
    </li>
  );
};

const Kollisjonsrad = ({
  kollisjon,
  navn,
  onVis,
}: {
  kollisjon: Kollisjon;
  navn: (ider: string[]) => string;
  onVis: (dag: string) => void;
}) => {
  const { a, b, hvem, ledige } = kollisjon;
  const tid = (post: Post) =>
    post.fra !== undefined && post.til !== undefined ? `kl. ${klokke(post.fra)}–${klokke(post.til)}` : '';
  return (
    <li className={styles.kollisjon}>
      <div>
        <p>
          <strong>{ukedagOgDato(a.fraDag)}:</strong> {a.tittel} ({a.etikett}, {tid(a)}) krasjer med {b.tittel} (
          {b.etikett}, {tid(b)}) for {navn(hvem)}.
        </p>
        <p className={felles.dempet}>
          {ledige.length > 0
            ? `${navn(ledige)} er ledig og kan bli med.`
            : 'Ingen av de voksne er ledige. Noe må flyttes.'}
          {a.offentlig && ` ${a.tittel} kommer fra ${a.kilde ?? 'det offentlige'} og flyttes der.`}
        </p>
      </div>
      <button type="button" className={felles.knappSekundar} onClick={() => onVis(a.fraDag)}>
        Vis uka
      </button>
    </li>
  );
};

const Postvisning = ({ post, krasj, onSlett }: { post: Post; krasj: boolean; onSlett: (avtaleId: string) => void }) => {
  const klasser = [
    styles.post,
    post.heldag && styles.postHeldag,
    post.offentlig && styles.postOffentlig,
    krasj && styles.postKrasj,
  ]
    .filter(Boolean)
    .join(' ');
  const tid = post.frist
    ? post.type === 'utbetaling'
      ? 'Utbetaling'
      : 'Frist'
    : post.heldag
      ? 'Hele dagen'
      : `${klokke(post.fra ?? 0)}–${klokke(post.til ?? 0)}`;
  return (
    <details className={klasser} style={farge(post.farger[0] ?? HOVEDFARGE)}>
      <summary>
        <span className={styles.posttid}>{tid}</span>
        <span className={styles.posttittel}>{post.tittel}</span>
        <span className={styles.postmeta}>
          {post.farger.map((fargen) => (
            <span key={fargen} className={styles.prikk} style={farge(fargen)} aria-hidden />
          ))}
          {post.etikett}
          {post.offentlig && <span className={styles.offentligmerke}>Offentlig</span>}
          {krasj && <span className={styles.krasjmerke}>Krasjer</span>}
        </span>
      </summary>
      <div className={styles.postdetaljer}>
        {post.sted && <p>Sted: {post.sted}</p>}
        {post.beskrivelse && <p>{post.beskrivelse}</p>}
        <p className={felles.dempet}>
          {post.offentlig
            ? `Fra ${post.kilde ?? 'det offentlige'}, hentet gjennom Oversikt-API-et med ditt samtykke. Kilden eier datoen.`
            : post.egen
              ? 'Lagt til av deg i Familietavla.'
              : 'Familiens egen avtale i Familietavla.'}
        </p>
        {post.antattSlutt && (
          <p className={felles.dempet}>Kilden sier ikke når det slutter. Familietavla regner med en time.</p>
        )}
        {post.egen && post.avtaleId && (
          <div>
            <button type="button" className={felles.knappSekundar} onClick={() => onSlett(post.avtaleId ?? '')}>
              Slett avtalen
            </button>
          </div>
        )}
      </div>
    </details>
  );
};

const Ukevisning = ({
  fokus,
  poster,
  iKrasj,
  onFokus,
  onSlett,
}: {
  fokus: Date;
  poster: Post[];
  iKrasj: Set<string>;
  onFokus: (dag: Date) => void;
  onSlett: (avtaleId: string) => void;
}) => {
  const start = mandag(fokus);
  const dager = Array.from({ length: 7 }, (_, i) => dagnokkel(leggTilDager(start, i)));
  const slutt = leggTilDager(start, 6);
  const periode = `${start.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })} – ${slutt.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  return (
    <>
      <div className={styles.verktoy}>
        <h2 id="kalender">
          Uke {ukenummer(start)} <span className={felles.dempet}>{periode}</span>
        </h2>
        <div className={styles.navigering}>
          <button type="button" className={felles.knappSekundar} onClick={() => onFokus(leggTilDager(start, -7))}>
            Forrige uke
          </button>
          <button type="button" className={felles.knappSekundar} onClick={() => onFokus(START)}>
            Til start
          </button>
          <button type="button" className={felles.knappSekundar} onClick={() => onFokus(leggTilDager(start, 7))}>
            Neste uke
          </button>
        </div>
      </div>
      <div className={styles.uke}>
        {dager.map((dag) => {
          const dagens = posterPaDag(poster, dag);
          const tid = fraNokkel(dag);
          return (
            <div key={dag} className={`${styles.dag} ${dag === I_DAG ? styles.dagIdag : ''}`}>
              <div className={styles.daghode}>
                <span>{tid.toLocaleDateString('nb-NO', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
                {dag === I_DAG && <span className={felles.dempet}>I dag</span>}
              </div>
              {dagens.map((post) => (
                <Postvisning key={post.id} post={post} krasj={iKrasj.has(post.id)} onSlett={onSlett} />
              ))}
              {dagens.length === 0 && <span className={felles.dempet}>Ingenting</span>}
            </div>
          );
        })}
      </div>
    </>
  );
};

const Manedsvisning = ({
  fokus,
  poster,
  iKrasj,
  onFokus,
  onVelgDag,
}: {
  fokus: Date;
  poster: Post[];
  iKrasj: Set<string>;
  onFokus: (dag: Date) => void;
  onVelgDag: (dag: string) => void;
}) => {
  // Torsdagen i uka bestemmer måneden, slik at uka 30. november–6. desember hører til desember.
  const torsdag = leggTilDager(mandag(fokus), 3);
  const forste = new Date(torsdag.getFullYear(), torsdag.getMonth(), 1, 12);
  const siste = new Date(forste.getFullYear(), forste.getMonth() + 1, 0, 12);
  const start = mandag(forste);
  const antallDager = Math.ceil(((siste.getTime() - start.getTime()) / 86_400_000 + 1) / 7) * 7;
  const dager = Array.from({ length: antallDager }, (_, i) => leggTilDager(start, i));
  const tittel = forste.toLocaleDateString('nb-NO', { month: 'long', year: 'numeric' });
  return (
    <>
      <div className={styles.verktoy}>
        <h2 id="kalender" style={{ textTransform: 'capitalize' }}>
          {tittel}
        </h2>
        <div className={styles.navigering}>
          <button
            type="button"
            className={felles.knappSekundar}
            onClick={() => onFokus(new Date(forste.getFullYear(), forste.getMonth() - 1, 15, 12))}
          >
            Forrige måned
          </button>
          <button
            type="button"
            className={felles.knappSekundar}
            onClick={() => onFokus(new Date(forste.getFullYear(), forste.getMonth() + 1, 15, 12))}
          >
            Neste måned
          </button>
        </div>
      </div>
      <div className={styles.maned}>
        {['ma', 'ti', 'on', 'to', 'fr', 'lø', 'sø'].map((dag) => (
          <div key={dag} className={styles.manedhode}>
            {dag}
          </div>
        ))}
        {dager.map((tid) => {
          const dag = dagnokkel(tid);
          const dagens = posterPaDag(poster, dag);
          const utenfor = tid.getMonth() !== forste.getMonth();
          const krasj = dagens.some((post) => iKrasj.has(post.id));
          return (
            <button
              type="button"
              key={dag}
              className={[styles.manedcelle, utenfor && styles.manedcelleUtenfor, krasj && styles.manedcelleKrasj]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onVelgDag(dag)}
              aria-label={`${ukedagOgDato(dag)}: ${dagens.length} avtaler${krasj ? ', noe krasjer' : ''}. Vis uka.`}
            >
              <span className={styles.manedtall}>{tid.getDate()}</span>
              {dagens.slice(0, 3).map((post) => (
                <span key={post.id} className={styles.manedpost}>
                  <span className={styles.prikk} style={farge(post.farger[0] ?? HOVEDFARGE)} aria-hidden />
                  {post.tittel}
                </span>
              ))}
              {dagens.length > 3 && <span className={felles.dempet}>+{dagens.length - 3} til</span>}
            </button>
          );
        })}
      </div>
    </>
  );
};

const NyAvtale = ({ familie, standarddato }: { familie: Familiemedlem[]; standarddato: string }) => {
  const queryClient = useQueryClient();
  const [tittel, setTittel] = useState('');
  const [dato, setDato] = useState('');
  const [fra, setFra] = useState('');
  const [til, setTil] = useState('');
  const [sted, setSted] = useState('');
  const [kategori, setKategori] = useState<Kategori>('privat');
  const [gjelder, setGjelder] = useState<string[]>([]);
  const lagre = useMutation({
    mutationFn: () =>
      hentApp('/avtaler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tittel,
          dato: dato || standarddato,
          fra: fra || undefined,
          til: fra && til ? til : undefined,
          sted,
          kategori,
          gjelder,
        }),
      }),
    onSuccess: () => {
      setTittel('');
      setFra('');
      setTil('');
      setSted('');
      return queryClient.invalidateQueries({ queryKey: [KLIENT] });
    },
  });
  const send = (hendelse: FormEvent) => {
    hendelse.preventDefault();
    lagre.mutate();
  };
  return (
    <Kort tittel="Legg til en avtale">
      <form className={styles.skjema} onSubmit={send}>
        <label>
          Hva
          <input type="text" value={tittel} onChange={(e) => setTittel(e.target.value)} required />
        </label>
        <label>
          Dato
          <input type="date" value={dato || standarddato} onChange={(e) => setDato(e.target.value)} required />
        </label>
        <label>
          Fra (tomt er hele dagen)
          <input type="time" value={fra} onChange={(e) => setFra(e.target.value)} />
        </label>
        <label>
          Til
          <input type="time" value={til} onChange={(e) => setTil(e.target.value)} disabled={!fra} />
        </label>
        <label>
          Hvor
          <input type="text" value={sted} onChange={(e) => setSted(e.target.value)} />
        </label>
        <label>
          Type
          <select value={kategori} onChange={(e) => setKategori(e.target.value as Kategori)}>
            {KATEGORIER.map((valg) => (
              <option key={valg.id} value={valg.id}>
                {valg.navn}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Hvem gjelder det?</legend>
          {familie.map((medlem) => (
            <label key={medlem.id} className={styles.avkrysning}>
              <input
                type="checkbox"
                checked={gjelder.includes(medlem.id)}
                onChange={(e) =>
                  setGjelder((forrige) =>
                    e.target.checked ? [...forrige, medlem.id] : forrige.filter((id) => id !== medlem.id),
                  )
                }
              />
              <span className={styles.prikk} style={farge(medlem.farge)} aria-hidden />
              {medlem.navn}
            </label>
          ))}
        </fieldset>
        <div>
          <button type="submit" className={felles.knapp} disabled={lagre.isPending || gjelder.length === 0}>
            Legg til
          </button>
        </div>
      </form>
      {gjelder.length === 0 && <p className={felles.dempet}>Velg minst én i familien.</p>}
      {lagre.isError && <p className={styles.feil}>{lagre.error.message}</p>}
      <p className={felles.dempet}>
        Avtalen lagres i Familietavla (i nettleseren i denne demoen). Krasjer den med noe, ser du det over kalenderen.
      </p>
    </Kort>
  );
};

/** «Vis familieavtalene i Min oversikt»: et samtykke med retning inn, gitt i Min oversikt. */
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
        throw new ApiFeil(svar.status, `Familietavla svarte ${svar.status}`);
      }
      const { hendelser } = (await svar.json()) as Kalender;
      return { delt: true, antall: hendelser.length };
    },
    retry: ikkeIgjen,
  });
  return (
    <Kort tittel="Innstillinger">
      <div className={styles.innstilling}>
        <div>
          <p>
            <strong>Vis familieavtalene i Min oversikt</strong>
          </p>
          <p className={felles.dempet}>
            Avtalene vises bare for deg, i kalenderen i Min oversikt, ved siden av de offentlige datoene. Ingen etat får
            se dem, og Min oversikt lagrer dem ikke.
          </p>
        </div>
        {deling.data?.delt ? (
          <p>
            <span className={styles.koblet}>Vises i Min oversikt ({deling.data.antall} avtaler).</span>{' '}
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
                formal: 'Vise familiens egne avtaler i kalenderen i Min oversikt, bare for deg.',
                utloper: UTLOPER,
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
