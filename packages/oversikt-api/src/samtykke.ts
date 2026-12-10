// Klienter og samtykke: hvem som får se hva av oversikten.
//
// Uten klient er det Min oversikt selv som spør, og den innloggede ser alt rollen gir rett til.
// En offentlig klient (f.eks. en helseportal) ser det hjemmelen dens dekker, avgrenset av rollen.
// En privat klient (f.eks. en bank eller en familieapp) ser bare det den innloggede har samtykket til,
// og bare så lenge samtykket gjelder. Avgrensningen skjer før rollefiltreringen, så en klient
// aldri kan se mer enn den innloggede selv.

import type {
  AktorId,
  Aktorkilde,
  Kildedata,
  Klient,
  Omfang,
  Samtykke,
  Samtykkeforesporsel,
  Samtykkevisning,
} from './typer.ts';

/** Hvem som spør, og hvilke samtykker som gjelder. Mocken holder samtykkene i nettleseren. */
export interface Klientkontekst {
  klient?: string;
  samtykker?: Samtykke[];
  /** «Nå», for utløp. Demoen bruker en fast dato. */
  na?: Date;
}

export type Omfangsvar = { omfang: Omfang | null } | { status: 403 | 404; melding: string; kode?: string };

export const finnKlient = (kildedata: Kildedata, id: string) => kildedata.klienter?.find((klient) => klient.id === id);

const samtykkene = (kildedata: Kildedata, kontekst: Klientkontekst) => kontekst.samtykker ?? kildedata.samtykker ?? [];

export const samtykkestatus = (samtykke: Samtykke, na: Date = new Date()): Samtykkevisning['status'] => {
  if (samtykke.trukket) {
    return 'trukket';
  }
  if (samtykke.utloper && samtykke.utloper < na.toISOString().slice(0, 10)) {
    return 'utlopt';
  }
  return 'aktiv';
};

const unik = (verdier: (string[] | undefined)[]) => {
  const alle = verdier.flatMap((verdi) => verdi ?? []);
  return alle.length ? [...new Set(alle)] : undefined;
};

/** Slår sammen flere omfang, f.eks. to samtykker til samme klient. */
export const slaSammen = (omfang: Omfang[]): Omfang => ({
  livssituasjoner: unik(omfang.map((del) => del.livssituasjoner)),
  domener: unik(omfang.map((del) => del.domener)),
  // Et samtykke uten ansvarlige gir alle stegene, og da vinner det.
  ansvarlige: omfang.some((del) => !del.ansvarlige) ? undefined : unik(omfang.map((del) => del.ansvarlige)),
  kalender: omfang.some((del) => del.kalender),
});

/** Er alt i ønsket innenfor grensen? Brukes når en klient ber om samtykke. */
export const erInnenfor = (onsket: Omfang, grense: Omfang) =>
  (onsket.livssituasjoner ?? []).every((verdi) => grense.livssituasjoner?.includes(verdi)) &&
  (onsket.domener ?? []).every((verdi) => grense.domener?.some((domene) => dekker(domene, verdi))) &&
  (!onsket.kalender || Boolean(grense.kalender));

/**
 * Hva klienten får se av én aktør. null betyr ingen avgrensning (Min oversikt selv).
 * Gir 403 når en privat klient mangler samtykke, slik at klienten kan be om det.
 */
export const omfangFor = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId: AktorId,
  kontekst: Klientkontekst = {},
): Omfangsvar => {
  if (!kontekst.klient) {
    return { omfang: null };
  }
  const klient = finnKlient(kildedata, kontekst.klient);
  if (!klient) {
    return { status: 403, melding: 'Ukjent klient', kode: 'ukjent-klient' };
  }
  if (klient.grunnlag === 'hjemmel') {
    return { omfang: klient.omfang };
  }
  const gjeldende = samtykkene(kildedata, kontekst).filter(
    (samtykke) =>
      samtykke.retning === 'ut' &&
      samtykke.klient === klient.id &&
      samtykke.gittAv === bruker &&
      samtykke.aktor === aktorId &&
      samtykkestatus(samtykke, kontekst.na) === 'aktiv',
  );
  if (gjeldende.length === 0) {
    return {
      status: 403,
      melding: `${klient.navn} har ikke samtykke til å se denne aktøren`,
      kode: 'mangler-samtykke',
    };
  }
  return { omfang: slaSammen(gjeldende.map((samtykke) => samtykke.omfang)) };
};

/** «helse» dekker «helse.timeavtaler», og en type dekker seg selv. */
const dekker = (tillatt: string, domene: string) => domene === tillatt || domene.startsWith(`${tillatt}.`);

const domeneTillatt = (domene: string, omfang: Omfang) =>
  Boolean(omfang.domener?.some((tillatt) => dekker(tillatt, domene)));

const stegTillatt = (ansvarlig: string | undefined, omfang: Omfang) =>
  !omfang.ansvarlige ||
  Boolean(ansvarlig && omfang.ansvarlige.some((navn) => ansvarlig.toLowerCase().includes(navn.toLowerCase())));

/**
 * Avgrenser kildedataene for én aktør til omfanget. Livssituasjoner, tjenesteforslag, ikke aktuelle tjenester og dialoger følger
 * livssituasjonen, og når omfanget har ansvarlige, også avsenderen. Opplysninger følger domenet. Personer, hjelp og kildestatus følger med når klienten
 * får se minst én livssituasjon.
 */
export const avgrens = (
  kilde: Aktorkilde,
  omfang: Omfang | null,
  /** Avsenderen av en dialog. En klient med ansvarlige ser bare dialogene fra dem. */
  avsenderFor: (dialogId: string) => string | undefined = () => undefined,
): Aktorkilde => {
  if (!omfang) {
    return kilde;
  }
  const livssituasjoner = kilde.livssituasjoner
    .filter((livssituasjon) => omfang.livssituasjoner?.includes(livssituasjon.type))
    .map((livssituasjon) => ({
      ...livssituasjon,
      faser: livssituasjon.faser
        .map((fase) => ({ ...fase, steg: fase.steg.filter((steg) => stegTillatt(steg.ansvarlig, omfang)) }))
        .filter((fase) => fase.steg.length > 0),
    }))
    .filter((livssituasjon) => livssituasjon.faser.length > 0);
  const tillatt = new Set(livssituasjoner.map((livssituasjon) => livssituasjon.id));
  const iLivssituasjon = (element: { livssituasjon?: string }) =>
    Boolean(element.livssituasjon && tillatt.has(element.livssituasjon));
  const tjenesteforslag = kilde.tjenesteforslag.filter(
    (forslag) => iLivssituasjon(forslag) && stegTillatt(forslag.ansvarlig, omfang),
  );
  // Vurderinger følger tjenestene klienten ser, enten som forslag eller som steg.
  const tjenester = new Set([
    ...tjenesteforslag.map((forslag) => forslag.tjenesteId),
    ...livssituasjoner.flatMap((livssituasjon) =>
      livssituasjon.faser.flatMap((fase) => fase.steg.flatMap((steg) => steg.tjenesteId ?? [])),
    ),
  ]);
  const harLivssituasjon = livssituasjoner.length > 0;
  return {
    ...kilde,
    livssituasjoner,
    // Har omfanget domener, avgjør de hvilke opplysninger klienten får. Ellers følger de livssituasjonen, men ikke
    // for en etat som bare ser egne steg.
    opplysninger: kilde.opplysninger.filter((opplysning) =>
      omfang.domener ? domeneTillatt(opplysning.domene, omfang) : !omfang.ansvarlige && iLivssituasjon(opplysning),
    ),
    tjenesteforslag,
    ikkeAktuelt: kilde.ikkeAktuelt?.filter(
      (tjeneste) => iLivssituasjon(tjeneste) && stegTillatt(tjeneste.ansvarlig, omfang),
    ),
    dialoger: kilde.dialoger.filter(
      (referanse) => iLivssituasjon(referanse) && stegTillatt(avsenderFor(referanse.dialogId), omfang),
    ),
    tjenestevurderinger: kilde.tjenestevurderinger?.filter((vurdering) => tjenester.has(vurdering.tjenesteId)),
    involverte: harLivssituasjon ? kilde.involverte : undefined,
    hjelp: harLivssituasjon ? kilde.hjelp : undefined,
    kildestatus: harLivssituasjon ? kilde.kildestatus : undefined,
  };
};

/** GET /klienter */
export const hentKlienter = (kildedata: Kildedata): Klient[] => kildedata.klienter ?? [];

/** GET /samtykker: samtykkene den innloggede har gitt, nyeste først, med klient og status. En klient får bare sine egne. */
export const hentSamtykker = (
  kildedata: Kildedata,
  bruker: AktorId,
  kontekst: Klientkontekst = {},
): Samtykkevisning[] =>
  samtykkene(kildedata, kontekst)
    // En klient ser bare sine egne samtykker. Min oversikt ser alle.
    .filter((samtykke) => samtykke.gittAv === bruker && (!kontekst.klient || samtykke.klient === kontekst.klient))
    .flatMap((samtykke) => {
      const klientinfo = finnKlient(kildedata, samtykke.klient);
      const aktor = kildedata.aktorer.find((kilde) => kilde.aktor.id === samtykke.aktor)?.aktor;
      return klientinfo
        ? [
            {
              ...samtykke,
              klientinfo,
              aktorNavn: aktor?.navn ?? samtykke.aktor,
              status: samtykkestatus(samtykke, kontekst.na),
            },
          ]
        : [];
    })
    .sort((a, b) => b.gitt.localeCompare(a.gitt));

export type Samtykkesvar = { status: 201; samtykke: Samtykke } | { status: 400 | 403 | 404; melding: string };

/**
 * POST /samtykker: den innloggede gir en privat klient samtykke for en aktør hun kan handle for.
 * Omfanget kan ikke være større enn det klienten har oppgitt at den trenger.
 */
export const giSamtykke = (
  kildedata: Kildedata,
  bruker: AktorId,
  foresporsel: Samtykkeforesporsel,
  { id, na = new Date() }: { id: string; na?: Date },
): Samtykkesvar => {
  const klient = finnKlient(kildedata, foresporsel.klient);
  if (!klient) {
    return { status: 404, melding: 'Ukjent klient' };
  }
  if (klient.grunnlag !== 'samtykke') {
    return { status: 400, melding: `${klient.navn} bruker hjemmel og trenger ikke samtykke` };
  }
  const retning = foresporsel.retning ?? 'ut';
  if (retning === 'inn' && !klient.deler) {
    return { status: 400, melding: `${klient.navn} deler ingenting med Min oversikt` };
  }
  const harTilgang = kildedata.tilganger.some(
    (tilgang) => tilgang.bruker === bruker && tilgang.aktor === foresporsel.aktor,
  );
  if (!harTilgang) {
    return { status: 403, melding: 'Du kan ikke gi samtykke for denne aktøren' };
  }
  if (retning === 'ut' && !erInnenfor(foresporsel.omfang, klient.omfang)) {
    return { status: 400, melding: 'Samtykket gjelder mer enn klienten har oppgitt at den trenger' };
  }
  if (!foresporsel.formal.trim()) {
    return { status: 400, melding: 'Formålet mangler' };
  }
  return {
    status: 201,
    samtykke: {
      id,
      klient: klient.id,
      retning,
      gittAv: bruker,
      aktor: foresporsel.aktor,
      omfang: foresporsel.omfang,
      formal: foresporsel.formal,
      gitt: na.toISOString(),
      utloper: foresporsel.utloper,
    },
  };
};

/** DELETE /samtykker/{id}: trekker samtykket tilbake. Det slettes ikke, slik at historikken vises. */
export const trekkSamtykke = (
  samtykker: Samtykke[],
  bruker: AktorId,
  id: string,
  na: Date = new Date(),
): { status: 200; samtykker: Samtykke[] } | { status: 404; melding: string } => {
  const finnes = samtykker.some((samtykke) => samtykke.id === id && samtykke.gittAv === bruker);
  if (!finnes) {
    return { status: 404, melding: 'Fant ikke samtykket' };
  }
  return {
    status: 200,
    samtykker: samtykker.map((samtykke) =>
      samtykke.id === id && !samtykke.trukket ? { ...samtykke, trukket: na.toISOString() } : samtykke,
    ),
  };
};
