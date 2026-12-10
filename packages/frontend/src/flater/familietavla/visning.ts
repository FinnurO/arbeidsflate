import type { Kalenderhendelse, Kalenderhendelsetype, Status } from '../../../../oversikt-api/src/typer.ts';
import type { Familieavtale, Familiemedlem, Kobling } from './avtaler.ts';

// Alt i kalenderen gjøres om til poster: familiens egne avtaler og de offentlige datoene, med farge og
// hvem som er med. Kollisjonene regnes ut her.

export interface Post {
  id: string;
  tittel: string;
  heldag: boolean;
  /** Fristen er en dag, ikke et tidsrom. */
  frist: boolean;
  /** YYYY-MM-DD, første og siste dag posten vises. */
  fraDag: string;
  tilDag: string;
  /** Millisekunder. Bare for poster med klokkeslett. */
  fra?: number;
  til?: number;
  /** Uten sluttid fra kilden regner vi en time. */
  antattSlutt?: boolean;
  offentlig: boolean;
  /** Hvem eller hva posten gjelder, f.eks. «Lea» eller «Lykkeveien 12». */
  etikett: string;
  farger: string[];
  /** Familiemedlemmer og aktører posten hører til, for filteret. */
  nokler: string[];
  /** Hvem i familien som må være med. */
  deltakere: string[];
  type: Kalenderhendelsetype;
  sted?: string;
  beskrivelse?: string;
  kilde?: string;
  status?: Status;
  avtaleId?: string;
  egen?: boolean;
}

export interface Kollisjon {
  id: string;
  a: Post;
  b: Post;
  /** De som er med på begge. */
  hvem: string[];
  /** De som kan følge og er ledige på tidspunktet. */
  ledige: string[];
}

const EN_TIME = 60 * 60 * 1000;

/** YYYY-MM-DD i lokal tid. */
export const dagnokkel = (tid: Date) =>
  `${tid.getFullYear()}-${String(tid.getMonth() + 1).padStart(2, '0')}-${String(tid.getDate()).padStart(2, '0')}`;

export const fraNokkel = (dag: string) => new Date(`${dag}T12:00:00`);

export const leggTilDager = (tid: Date, dager: number) => {
  const ny = new Date(tid);
  ny.setDate(ny.getDate() + dager);
  return ny;
};

export const mandag = (tid: Date) => {
  const dag = new Date(tid.getFullYear(), tid.getMonth(), tid.getDate(), 12);
  return leggTilDager(dag, -((dag.getDay() + 6) % 7));
};

/** ISO-ukenummeret. */
export const ukenummer = (tid: Date) => {
  const torsdag = leggTilDager(mandag(tid), 3);
  const forsteTorsdag = leggTilDager(mandag(new Date(torsdag.getFullYear(), 0, 4)), 3);
  return 1 + Math.round((torsdag.getTime() - forsteTorsdag.getTime()) / (7 * 24 * EN_TIME));
};

export const klokke = (ms: number) => new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

export const ukedagOgDato = (dag: string) =>
  fraNokkel(dag).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });

const tidsrom = (start: string, slutt: string | undefined, heldag: boolean) => {
  if (heldag) {
    return { fraDag: start.slice(0, 10), tilDag: (slutt ?? start).slice(0, 10) };
  }
  const fra = Date.parse(start);
  const til = slutt ? Date.parse(slutt) : fra + EN_TIME;
  return { fraDag: dagnokkel(new Date(fra)), tilDag: dagnokkel(new Date(fra)), fra, til, antattSlutt: !slutt };
};

export const fraAvtale = (avtale: Familieavtale, familie: Familiemedlem[], hovedfarge: string): Post => {
  const medlemmer = familie.filter((medlem) => avtale.gjelder.includes(medlem.id));
  const helFamilie = medlemmer.length >= familie.length;
  return {
    id: avtale.id,
    tittel: avtale.tittel,
    heldag: avtale.heldag,
    frist: false,
    ...tidsrom(avtale.start, avtale.slutt, avtale.heldag),
    antattSlutt: false,
    offentlig: false,
    etikett: avtale.aktorNavn,
    farger: helFamilie ? [hovedfarge] : medlemmer.map((medlem) => medlem.farge),
    nokler: avtale.gjelder,
    deltakere: avtale.gjelder,
    type: avtale.type,
    sted: avtale.sted,
    beskrivelse: avtale.beskrivelse,
    avtaleId: avtale.avtaleId,
    egen: avtale.egen,
  };
};

export const fraOffentlig = (
  hendelse: Kalenderhendelse,
  kobling: Kobling,
  familie: Familiemedlem[],
  hovedfarge: string,
): Post => {
  const frist = hendelse.type === 'frist' || hendelse.type === 'utbetaling';
  const farge = familie.find((medlem) => medlem.id === kobling.person)?.farge ?? kobling.farge ?? hovedfarge;
  return {
    id: hendelse.id,
    tittel: hendelse.tittel,
    // Frister og utbetalinger vises som en dag, ikke som et tidsrom som kan krasje.
    heldag: hendelse.heldag || frist,
    frist,
    ...tidsrom(hendelse.start, hendelse.slutt, hendelse.heldag || frist),
    offentlig: true,
    etikett: kobling.navn,
    farger: [farge],
    nokler: [kobling.person ?? kobling.aktor],
    deltakere: kobling.deltakere,
    type: hendelse.type,
    sted: hendelse.sted,
    beskrivelse: hendelse.beskrivelse,
    kilde: hendelse.kilde?.virksomhet,
    status: hendelse.status,
  };
};

const overlapper = (a: Post, b: Post) =>
  a.fra !== undefined &&
  a.til !== undefined &&
  b.fra !== undefined &&
  b.til !== undefined &&
  a.fra < b.til &&
  b.fra < a.til;

/** To poster med klokkeslett som overlapper, og som har minst én i familien felles. */
export const finnKollisjoner = (poster: Post[], familie: Familiemedlem[]): Kollisjon[] => {
  const tidfestet = poster.filter((post) => !post.heldag).sort((a, b) => (a.fra ?? 0) - (b.fra ?? 0));
  const kollisjoner: Kollisjon[] = [];
  for (const [i, a] of tidfestet.entries()) {
    for (const b of tidfestet.slice(i + 1)) {
      if ((b.fra ?? 0) >= (a.til ?? 0)) {
        break;
      }
      const hvem = a.deltakere.filter((id) => b.deltakere.includes(id));
      if (!overlapper(a, b) || hvem.length === 0) {
        continue;
      }
      // Den offentlige først: det er den som ikke kan flyttes.
      const [forst, sist] = b.offentlig && !a.offentlig ? [b, a] : [a, b];
      const opptatt = (id: string) =>
        tidfestet.some((annen) => annen !== forst && annen.deltakere.includes(id) && overlapper(annen, forst));
      const ledige = familie
        .filter((medlem) => medlem.folger && forst.deltakere.includes(medlem.id) && !opptatt(medlem.id))
        .map((medlem) => medlem.id);
      kollisjoner.push({ id: `${forst.id}|${sist.id}`, a: forst, b: sist, hvem, ledige });
    }
  }
  return kollisjoner;
};

/** Postene som skal vises på en dag, heldag og frister først. */
export const posterPaDag = (poster: Post[], dag: string) =>
  poster
    .filter((post) => post.fraDag <= dag && post.tilDag >= dag)
    .sort((a, b) => Number(b.heldag) - Number(a.heldag) || (a.fra ?? 0) - (b.fra ?? 0));
