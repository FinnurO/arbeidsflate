import type { AktorId, Kalenderhendelse, Omfang } from '../../../../oversikt-api/src/typer.ts';

// Familietavlas egne data (packages/oversikt-api/data/privat/familietavla.json). De eies av appen, ikke av
// det offentlige. Mocken av appens API bruker funksjonene her til å gjøre avtalene om til enkeltforekomster
// og til Kalenderhendelse, slik Min oversikt kan vise dem når brukeren har valgt det.

export const KLIENT = 'familietavla';

export type Kategori = 'jobb' | 'fritid' | 'barnehage' | 'skole' | 'privat' | 'bursdag' | 'ferie' | 'flytting';

export interface Familiemedlem {
  id: string;
  navn: string;
  beskrivelse?: string;
  farge: string;
  /** Kan følge de andre til timer og møter. Brukes til å si hvem som er ledig når noe krasjer. */
  folger?: boolean;
}

/** En offentlig aktør Familietavla kan hente datoer for, med samtykke. */
export interface Kobling {
  aktor: AktorId;
  navn: string;
  /** Familiemedlemmet aktøren er, hvis den er en person. Gir fargen. */
  person?: string;
  farge?: string;
  /** Hvem i familien som må være med på timer og møter for denne aktøren. Brukes til å finne kollisjoner. */
  deltakere: string[];
  omfang: Omfang;
  formal: string;
  hvaDuFar: string;
}

/** En avtale slik den lagres: én gang, over flere dager, eller gjentakende. */
export interface Privatavtale {
  id: string;
  tittel: string;
  kategori: Kategori;
  /** Familiemedlemmene avtalen gjelder. */
  gjelder: string[];
  sted?: string;
  beskrivelse?: string;
  /** YYYY-MM-DD. Første dag. */
  dato?: string;
  /** YYYY-MM-DD. Siste dag for avtaler som varer flere hele dager. */
  tilDato?: string;
  /** HH:MM. Mangler den, varer avtalen hele dagen. */
  fra?: string;
  til?: string;
  /** 1 er mandag, 7 er søndag. */
  ukedager?: number[];
  perioder?: { fra: string; til: string }[];
  unntak?: string[];
  /** Lagt til i appen (nettleseren), ikke en del av demodataene. */
  egen?: boolean;
}

export interface Familiedata {
  familie: Familiemedlem[];
  koblinger: Kobling[];
}

/** Én forekomst av en avtale, som en Kalenderhendelse med det Familietavla trenger i tillegg. */
export interface Familieavtale extends Kalenderhendelse {
  avtaleId: string;
  kategori: Kategori;
  gjelder: string[];
  egen?: boolean;
}

/** Vinterstid hele perioden. */
const SONE = '+01:00';

const tidspunkt = (dato: string, klokke: string) => `${dato}T${klokke}:00${SONE}`;

/** Dagene i perioden, som YYYY-MM-DD. */
const dagerMellom = (fra: string, til: string) => {
  const dager: string[] = [];
  const dag = new Date(`${fra}T12:00:00Z`);
  const slutt = new Date(`${til}T12:00:00Z`);
  while (dag <= slutt) {
    dager.push(dag.toISOString().slice(0, 10));
    dag.setUTCDate(dag.getUTCDate() + 1);
  }
  return dager;
};

/** 1 er mandag, 7 er søndag. */
const ukedag = (dato: string) => new Date(`${dato}T12:00:00Z`).getUTCDay() || 7;

const navnene = (gjelder: string[], familie: Familiemedlem[]) => {
  if (gjelder.length >= familie.length) {
    return 'Hele familien';
  }
  const navn = gjelder.map((id) => familie.find((medlem) => medlem.id === id)?.navn ?? id);
  return navn.length > 1 ? `${navn.slice(0, -1).join(', ')} og ${navn.at(-1)}` : (navn[0] ?? '');
};

/** Gjør en avtale om til forekomstene den har. */
export const forekomster = (avtale: Privatavtale, familie: Familiemedlem[], aktor: AktorId): Familieavtale[] => {
  const datoer = avtale.ukedager?.length
    ? (avtale.perioder ?? [])
        .flatMap((periode) => dagerMellom(periode.fra, periode.til))
        .filter((dato) => avtale.ukedager?.includes(ukedag(dato)) && !avtale.unntak?.includes(dato))
    : avtale.dato
      ? [avtale.dato]
      : [];
  const gjelder = navnene(avtale.gjelder, familie);
  return datoer.map((dato) => {
    const heldag = !avtale.fra;
    return {
      id: `${KLIENT}.${avtale.id}.${dato}`,
      avtaleId: avtale.id,
      kategori: avtale.kategori,
      gjelder: avtale.gjelder,
      egen: avtale.egen,
      privat: { klient: KLIENT, gjelder },
      aktor,
      aktorNavn: gjelder,
      type: 'mote',
      tittel: avtale.tittel,
      start: heldag ? dato : tidspunkt(dato, avtale.fra ?? '00:00'),
      heldag,
      slutt: heldag ? (avtale.tilDato ?? dato) : avtale.til ? tidspunkt(dato, avtale.til) : undefined,
      sted: avtale.sted,
      beskrivelse: avtale.beskrivelse,
      kilde: { virksomhet: 'Familietavla AS', system: 'Familietavla' },
    };
  });
};

/** Det Min oversikt får: bare feltene i Kalenderhendelse, uten Familietavlas egne. */
const EGNE_FELT = new Set(['avtaleId', 'kategori', 'gjelder', 'egen']);

export const tilKalenderhendelse = (avtale: Familieavtale): Kalenderhendelse =>
  Object.fromEntries(
    Object.entries(avtale).filter(([felt, verdi]) => verdi !== undefined && !EGNE_FELT.has(felt)),
  ) as unknown as Kalenderhendelse;
