// Adapter mot de kommunale mastertjenestene som regel-ide publiserer (NLOD 2.0):
//   <kilde>oversikt.json            mastertjenestene for hele gruppen «kommunene», tilleggstypene og målingene
//   <kilde>kommuner/<nummer>.json   skjema og lokale regler for én kommune
// Kildeformatet er regel-ide sitt. Her plukkes det ut det Min oversikt trenger for én familie i én kommune,
// etter koblingsfila katalog/kommune.json. Alt er maskinelle forslag fra regel-ide; målingen per felt står i oversikt.json (maling).

/** Hvor mye tjenesten kan variere fra kommune til kommune, slik regel-ide har vurdert det. */
export type Variasjonsniva = 'nasjonalt_lik' | 'lokalt_skjonn' | 'lokal_forskrift_mulig' | 'lokal_forskrift_pakrevd';

/** Status for ett felt i en master: målt sikker, eller et usikkert forslag. */
export interface Feltstatus {
  status: string;
  kontrollert?: boolean;
  i_utvalget?: boolean;
  maling?: string;
}

export interface Kommunemaster {
  id: string;
  tittel: string;
  omrade: string;
  pliktart?: string;
  lovpalagt: boolean;
  formal: string;
  resultat: string;
  malgruppe?: string[];
  hjemmel: string;
  hjemler?: { etikett: string; eli: string }[];
  niva: Variasjonsniva;
  hjemmel_lokal_forskrift?: string | null;
  lokalt_skjonn?: string | null;
  lokal_pris?: { hjemmel: string; form: string } | null;
  maling?: Record<string, Feltstatus>;
  merknader?: string[];
}

export interface Tilleggstype {
  id: string;
  tittel: string;
  merke: string;
  merknader?: string[];
}

/** En måling av presisjon: andelen riktige i et utvalg, med Wilson-intervall. */
export interface Presisjon {
  riktige: number;
  n: number;
  presisjon: number;
  wilson95?: [number, number];
  over_terskel: boolean;
  dato?: string;
}

export interface Kommuneoversikt {
  lisens: string;
  beskrivelse?: string;
  maling?: {
    mastere?: { hjemmel?: Presisjon; niva?: Presisjon; formal_resultat?: Presisjon };
    skjema?: Presisjon;
  };
  mastere: Kommunemaster[];
  tilleggstyper: Tilleggstype[];
  lokale_regler?: {
    maling?: {
      dato?: string;
      /** Runde 1 (til 2026-12-24). */
      a_og_b?: Presisjon;
      /** Runde 2 (fra 2026-12-25): ett mål per kriterium; det sikre kriteriet er lovdata_id_uavhengig. */
      kriterier?: Record<string, { a_og_b?: Presisjon; sikker?: boolean } | null>;
    };
  };
  kommuner: { kommunenummer: string; navn: string; orgnr: string | null; fil: string }[];
}

export interface Lokalregel {
  tittel: string;
  kildetype: string;
  tjenesteomrade?: string;
  hjemmel: string | null;
  dato: string | null;
  kilde_url: string;
  mastere: string[];
  sikker: boolean;
}

export interface Skjemalenke {
  navn: string;
  url: string;
}

export interface Kommunefil {
  kommunenummer: string;
  navn: string;
  orgnr: string | null;
  skjema: Record<string, Skjemalenke[]>;
  lokale_regler: Lokalregel[];
}

/** katalog/kommune.json: hvilke mastere som gjelder familien, og hvilke tjenester i Min oversikt de svarer til. */
export interface Kommunekobling {
  kilde: string;
  kommune: { navn: string; eksempelkommune: string };
  relevante: { master: string; gjelder: string[]; hvorfor?: string }[];
  tillegg?: Record<string, string[]>;
  tjenester?: Record<string, string>;
}

export interface Kommunetjeneste {
  master: Kommunemaster;
  gjelder: string[];
  hvorfor?: string;
  /** Tjenesten kan variere lokalt (alt annet enn «nasjonalt_lik»). */
  lokal: boolean;
  /** Kommunens lokale regler som regel-ide har koblet til masteren, de sikre først. */
  lokaleRegler: Lokalregel[];
  skjema: Skjemalenke[];
  /** Tjenesten i Min oversikt som masteren svarer til, hvis det finnes en. */
  tjenesteId?: string;
}

export interface Tilleggstjeneste {
  type: Tilleggstype;
  skjema: Skjemalenke[];
  gjelder: string[];
}

export interface Kommunebilde {
  /** Navnet som vises: Lykke kommune i demoen, ellers kommunens eget navn. */
  navn: string;
  kommunenummer: string;
  /** Kommunen dataene er hentet fra, når den ikke er den som vises (Lykke er oppdiktet). */
  eksempelFra?: string;
  kilde: string;
  lisens: string;
  maling: {
    hjemmel?: Presisjon;
    niva?: Presisjon;
    formalResultat?: Presisjon;
    skjema?: Presisjon;
    lokaleRegler?: Presisjon & { dato?: string };
  };
  tjenester: Kommunetjeneste[];
  tillegg: Tilleggstjeneste[];
  kommuner: { kommunenummer: string; navn: string }[];
}

export const KOMMUNENUMMER = /^\d{4}$/;

export const oversiktUrl = (kilde: string) => new URL('oversikt.json', kilde).href;
export const kommuneUrl = (kilde: string, kommunenummer: string) => {
  if (!KOMMUNENUMMER.test(kommunenummer)) {
    throw new Error(`Ugyldig kommunenummer: ${kommunenummer}`);
  }
  return new URL(`kommuner/${kommunenummer}.json`, kilde).href;
};

/**
 * Lenketekst fra kommunenes nettsider uten det skrapingen fikk med av skjermlesertekst, filstørrelse og
 * «- Lovdata»: «Vedtekter pdf, 147 kB, åpnes i nytt vindu.» blir «Vedtekter».
 */
export const rensTittel = (tittel: string) =>
  tittel
    .replace(/\s*Lenke til et annet nettsted[^.]*\.?/gi, '')
    .replace(/\s*(pdf|docx?|xlsx?),\s*\d+([,.]\d+)?\s*[kM]B[^.]*\.?/gi, '')
    .replace(/,?\s*åpnes i nytt vindu\.?/gi, '')
    .replace(/\s*-\s*Lovdata\s*$/i, '')
    .trim();

/** Lokale regler uten dubletter (samme tittel), de sikre først, så de nyeste. Titlene renses. */
export const ryddRegler = (regler: Lokalregel[]): Lokalregel[] => {
  const sett = new Map<string, Lokalregel>();
  for (const opprinnelig of regler) {
    const regel = { ...opprinnelig, tittel: rensTittel(opprinnelig.tittel) };
    const nokkel = regel.tittel.toLowerCase();
    const forrige = sett.get(nokkel);
    if (
      !forrige ||
      (regel.sikker && !forrige.sikker) ||
      (regel.sikker === forrige.sikker && !forrige.dato && regel.dato)
    ) {
      sett.set(nokkel, regel);
    }
  }
  return [...sett.values()].sort(
    (a, b) => Number(b.sikker) - Number(a.sikker) || (b.dato ?? '').localeCompare(a.dato ?? ''),
  );
};

/** Skjema uten dubletter (samme adresse), med rensede navn. */
/** Målingen av de sikre lokale reglene: runde 2 har ett mål per kriterium, runde 1 hadde bare a_og_b. */
export const lokalregelmaling = (maling: NonNullable<Kommuneoversikt['lokale_regler']>['maling']) => {
  const sikker = Object.values(maling?.kriterier ?? {}).find((k) => k?.sikker && k.a_og_b)?.a_og_b ?? maling?.a_og_b;
  return sikker && { ...sikker, dato: maling?.dato };
};

const ryddSkjema = (skjema: Skjemalenke[] = []) => [
  ...new Map(skjema.map((ett) => [ett.url, { ...ett, navn: rensTittel(ett.navn) }])).values(),
];

/**
 * Setter sammen det Min oversikt viser for én kommune: de aktuelle masterne med kommunens lokale regler og skjema,
 * og kommunens tilleggstjenester. Mastere som ikke finnes i oversikten (lenger), hoppes over.
 */
export const sammenstillKommune = (
  oversikt: Kommuneoversikt,
  kommune: Kommunefil,
  kobling: Kommunekobling,
): Kommunebilde => {
  const mastere = new Map(oversikt.mastere.map((master) => [master.id, master]));
  const tjenesteFor = new Map(Object.entries(kobling.tjenester ?? {}).map(([tjeneste, master]) => [master, tjeneste]));
  const reglerFor = (masterId: string) =>
    ryddRegler(kommune.lokale_regler.filter((regel) => regel.mastere.includes(masterId)));

  const tjenester = kobling.relevante.flatMap((relevant): Kommunetjeneste[] => {
    const master = mastere.get(relevant.master);
    if (!master) {
      return [];
    }
    return [
      {
        master,
        gjelder: relevant.gjelder,
        hvorfor: relevant.hvorfor,
        lokal: master.niva !== 'nasjonalt_lik',
        lokaleRegler: reglerFor(master.id),
        skjema: ryddSkjema(kommune.skjema[master.id]),
        tjenesteId: tjenesteFor.get(master.id),
      },
    ];
  });

  const tillegg = oversikt.tilleggstyper
    .filter((type) => kommune.skjema[type.id]?.length)
    .map((type) => ({ type, skjema: ryddSkjema(kommune.skjema[type.id]), gjelder: kobling.tillegg?.[type.id] ?? [] }))
    .sort((a, b) => b.gjelder.length - a.gjelder.length || a.type.tittel.localeCompare(b.type.tittel, 'nb'));

  const erEksempel = kommune.kommunenummer === kobling.kommune.eksempelkommune;
  const regelmaling = oversikt.lokale_regler?.maling;
  return {
    navn: erEksempel ? kobling.kommune.navn : kommune.navn,
    kommunenummer: kommune.kommunenummer,
    eksempelFra: erEksempel ? kommune.navn : undefined,
    kilde: kobling.kilde,
    lisens: oversikt.lisens,
    maling: {
      hjemmel: oversikt.maling?.mastere?.hjemmel,
      niva: oversikt.maling?.mastere?.niva,
      formalResultat: oversikt.maling?.mastere?.formal_resultat,
      skjema: oversikt.maling?.skjema,
      lokaleRegler: lokalregelmaling(regelmaling),
    },
    tjenester,
    tillegg,
    kommuner: oversikt.kommuner
      .map(({ kommunenummer, navn }) => ({ kommunenummer, navn }))
      .sort((a, b) => a.navn.localeCompare(b.navn, 'nb')),
  };
};

/** Masteren bak en tjeneste i Min oversikt, når den kan variere i kommunen. Brukes i tjenestevurderingen. */
export const kommunevariasjon = (bilde: Kommunebilde | undefined, tjenesteId: string) =>
  bilde?.tjenester.find((tjeneste) => tjeneste.tjenesteId === tjenesteId && tjeneste.lokal);

/** Status for et felt i masteren: «sikker» bare når regel-ide har målt det sikkert. */
export const feltstatus = (master: Kommunemaster, felt: 'hjemmel' | 'niva' | 'formal_resultat') =>
  master.maling?.[felt]?.status === 'sikker' ? 'sikker' : 'usikker';

/** Henter oversikten og kommunefila fra regel-ide. Kaster hvis noen av dem ikke svarer. */
export const hentKommunetjenester = async (
  kobling: Kommunekobling,
  kommunenummer: string,
  hent: (url: string) => Promise<Response>,
): Promise<Kommunebilde> => {
  const json = async <T>(url: string): Promise<T> => {
    const svar = await hent(url);
    if (!svar.ok) {
      throw new Error(`${url} svarte ${svar.status}`);
    }
    return (await svar.json()) as T;
  };
  const [oversikt, kommune] = await Promise.all([
    json<Kommuneoversikt>(oversiktUrl(kobling.kilde)),
    json<Kommunefil>(kommuneUrl(kobling.kilde, kommunenummer)),
  ]);
  return sammenstillKommune(oversikt, kommune, kobling);
};
