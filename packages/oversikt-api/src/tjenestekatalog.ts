// Adapter for åpne tjenestekataloger etter CPSV-AP-NO 1.2 / DCAT-AP-NO i JSON-LD, først den åpne
// tjenestekatalogen fra regel-ide (https://finnuro.github.io/regel-ide/katalog/tjenester/catalog.jsonld).
// Utvidelsen ri: (https://finnuro.github.io/regel-ide/ns/rettighet#) gir hjemmel på ledd, ansvarlig og
// klageinstans med hjemmel, og søke- og klagekanaler.
//
// Mappingen bruker bare tekst som står i katalogen. Mangler et felt, blir det stående tomt; ingenting fylles
// inn for hånd. Katalogens URI-er beholdes, så hver tjeneste kan spores tilbake til kilden.
//
// Filene leses som JSON med prefiksene katalogen selv bruker (cpsv:, cv:, dct:, ri: …). Det er ikke en full
// JSON-LD-prosessor: bytter en katalog prefikser, må denne fila lære dem.
import type { Kanal, Myndighet, Rettsregel, Tjeneste } from './typer.ts';

/** En node i JSON-LD-fila, med prefiksene som nøkler. */
export type JsonLd = { [nokkel: string]: unknown };

/** Øyeblikksbildet av katalogen: katalogfila og alle tjenestefilene, som de var. */
export interface Katalogbilde {
  /** URL-en katalogen ble hentet fra. */
  kilde: string;
  /** Når den ble hentet (ISO 8601). */
  hentet: string;
  katalog: JsonLd;
  tjenester: JsonLd[];
}

/** Hvilken katalog som leses, og hvilke lokale id-er katalogtjenestene skal ha. */
export interface Katalogkobling {
  katalog: string;
  /**
   * Lokal id → katalogens URI. Brukes når den håndskrevne oppføringen hadde en annen id enn katalogen,
   * så steg, forslag og vurderinger som peker til id-en, fortsatt virker.
   */
  lokaleId: Record<string, string>;
}

// Små lesere for JSON-LD-verdier.

const liste = (verdi: unknown): unknown[] => (verdi === undefined || verdi === null ? [] : [verdi].flat());

const node = (verdi: unknown): JsonLd | undefined =>
  verdi && typeof verdi === 'object' && !Array.isArray(verdi) ? (verdi as JsonLd) : undefined;

const noder = (verdi: unknown): JsonLd[] =>
  liste(verdi).flatMap((del): JsonLd[] => {
    const funnet = node(del);
    return funnet ? [funnet] : [];
  });

/** Teksten i en literal. Foretrekker bokmål når det finnes flere språk. */
const tekst = (verdi: unknown): string | undefined => {
  const kandidater = liste(verdi)
    .map((del) => (typeof del === 'string' ? { sprak: undefined, tekst: del } : undefined) ?? lesLiteral(del))
    .filter((del): del is { sprak: string | undefined; tekst: string } => Boolean(del?.tekst));
  return (kandidater.find((del) => del.sprak === 'nb') ?? kandidater[0])?.tekst;
};

const lesLiteral = (verdi: unknown) => {
  const literal = node(verdi);
  const innhold = literal?.['@value'];
  return typeof innhold === 'string' || typeof innhold === 'number'
    ? { sprak: typeof literal?.['@language'] === 'string' ? literal['@language'] : undefined, tekst: String(innhold) }
    : undefined;
};

const tekster = (verdi: unknown): string[] =>
  liste(verdi).flatMap((del) => {
    const funnet = tekst(del);
    return funnet ? [funnet] : [];
  });

const iri = (verdi: unknown): string | undefined => {
  const funnet = typeof verdi === 'string' ? verdi : node(verdi)?.['@id'];
  return typeof funnet === 'string' && funnet ? funnet : undefined;
};

/**
 * En IRI som URI (RFC 3987 §3.1): tegn utenfor ASCII, som «§» i ELI-adressene, prosentkodes.
 * Adresser som alt er kodet, kodes ikke på nytt.
 */
export const somUri = (verdi: string | undefined): string | undefined => {
  if (!verdi) return undefined;
  try {
    return encodeURI(decodeURI(verdi));
  } catch {
    return encodeURI(verdi);
  }
};

const utenTomme = <T extends object>(objekt: T): T =>
  Object.fromEntries(
    Object.entries(objekt).filter(([, verdi]) => verdi !== undefined && !(Array.isArray(verdi) && verdi.length === 0)),
  ) as T;

const unike = <T>(verdier: T[]) => [...new Set(verdier)];

/** Id-en katalogen bruker i URL-en, f.eks. «pleiepenger» for …/pleiepenger.jsonld. */
export const katalogId = (uri: string) =>
  decodeURIComponent(uri.split('#')[0].split('/').pop() ?? uri).replace(/\.jsonld$/, '');

// Hjemler

type Lovressurser = Map<string, { tittel?: string; lenke?: string }>;

/** Tittel og Lovdata-lenke (rdfs:seeAlso) for hver eli:LegalResource i tjenesten, slått opp på ELI-en. */
const lovressurser = (tjeneste: JsonLd): Lovressurser =>
  new Map(
    noder(tjeneste['cv:hasLegalResource']).flatMap((ressurs) => {
      const eli = iri(ressurs);
      return eli ? [[eli, { tittel: tekst(ressurs['dct:title']), lenke: iri(ressurs['rdfs:seeAlso']) }] as const] : [];
    }),
  );

/**
 * En ri:Hjemmel som Rettsregel: henvisningen som tekst, Lovdata-lenken til paragrafen (eller paragrafens ELI)
 * som uri, og ELI og eId for stedet i loven.
 */
const tilRettsregel = (hjemmel: JsonLd, lenker: Lovressurser): Rettsregel | undefined => {
  const paragraf = iri(hjemmel['cv:hasLegalResource']);
  const ressurs = paragraf ? lenker.get(paragraf) : undefined;
  const henvisning = tekst(hjemmel['ri:henvisning']) ?? ressurs?.tittel;
  if (!henvisning) return undefined;
  return utenTomme({
    tekst: henvisning,
    uri: somUri(ressurs?.lenke ?? paragraf),
    eli: somUri(iri(hjemmel['ri:eli'])),
    eId: typeof hjemmel['ri:eId'] === 'string' ? hjemmel['ri:eId'] : undefined,
  });
};

const rettsregler = (verdi: unknown, lenker: Lovressurser) =>
  noder(verdi).flatMap((hjemmel) => tilRettsregel(hjemmel, lenker) ?? []);

// Myndigheter

const tilMyndighet = (aktor: JsonLd | undefined, premiss: JsonLd | undefined, lenker: Lovressurser) => {
  const navn = tekst(aktor?.['skos:prefLabel']) ?? tekst(aktor?.['foaf:name']) ?? tekst(aktor?.['dct:title']);
  if (!aktor || !navn) return undefined;
  const orgnr = aktor['ri:organisasjonsnummer'];
  const hjemmel = node(premiss?.['ri:hjemmel']);
  const myndighet: Myndighet = utenTomme({
    navn,
    uri: somUri(iri(aktor)),
    orgnr: typeof orgnr === 'string' && /^[0-9]{9}$/.test(orgnr) ? orgnr : undefined,
    type: typeof premiss?.['ri:type'] === 'string' ? premiss['ri:type'] : undefined,
    undertype: typeof premiss?.['ri:undertype'] === 'string' ? premiss['ri:undertype'] : undefined,
    gjelder: tekst(premiss?.['ri:gjelder']),
    hjemmel: hjemmel ? tilRettsregel(hjemmel, lenker) : undefined,
  });
  return myndighet;
};

const fraPremisser = (verdi: unknown, lenker: Lovressurser) =>
  noder(verdi).flatMap((premiss) => tilMyndighet(node(premiss['ri:aktor']), premiss, lenker) ?? []);

// Kanaler

const kanaler = (tjeneste: JsonLd, lenker: Lovressurser): Kanal[] => {
  const fraHandlinger = noder(tjeneste['ri:handling']).flatMap((handling) => {
    const felles = {
      tittel: tekst(handling['dct:title']),
      handling: typeof handling['ri:handlingstype'] === 'string' ? handling['ri:handlingstype'] : undefined,
      hjemler: rettsregler(handling['ri:hjemmel'], lenker),
    };
    return noder(handling['ri:kanal']).flatMap((kanal) => {
      const url = somUri(iri(kanal['vcard:hasURL']));
      const navn = tekst(kanal['dct:title']) ?? tekst(kanal['dct:description']);
      return url || navn ? [utenTomme({ ...felles, kanal: navn, url })] : [];
    });
  });
  // cv:hasChannel tas med når adressen ikke alt står under en handling.
  const kjente = new Set(fraHandlinger.map((kanal) => kanal.url).filter(Boolean));
  const fraKanaler = noder(tjeneste['cv:hasChannel']).flatMap((kanal) => {
    const url = somUri(iri(kanal['vcard:hasURL']) ?? iri(kanal['cv:hasURL']));
    const navn = tekst(kanal['dct:title']) ?? tekst(kanal['dct:description']);
    if ((!url && !navn) || (url && kjente.has(url))) return [];
    return [utenTomme({ kanal: navn, url })];
  });
  return [...fraHandlinger, ...fraKanaler];
};

const kontaktpunkt = (tjeneste: JsonLd) =>
  noder(tjeneste['cv:contactPoint'])
    .flatMap(
      (punkt) =>
        iri(punkt['cv:contactPage']) ??
        tekst(punkt['dct:description']) ??
        tekst(punkt['cv:email']) ??
        tekst(punkt['cv:telephone']) ??
        [],
    )
    .join('; ') || undefined;

// Tjenesten

export interface Katalogmeta {
  katalog: string;
  hentet: string;
  utgiver?: string;
  lisens?: string;
}

/** Metadata fra katalogfila som gjelder alle tjenestene. */
export const katalogmeta = (bilde: Katalogbilde): Katalogmeta =>
  utenTomme({
    katalog: bilde.kilde,
    hentet: bilde.hentet,
    utgiver:
      tekst(node(bilde.katalog['dct:publisher'])?.['dct:title']) ??
      tekst(node(bilde.katalog['dct:publisher'])?.['foaf:name']),
    lisens: iri(bilde.katalog['dct:license']),
  });

/**
 * Én cpsv:PublicService fra katalogen som Tjeneste i kjerneskjemaet. Gir undefined når tjenesten mangler
 * URI eller tittel, som er det minste som trengs for å vise og spore den.
 */
export const fraKatalog = (tjeneste: JsonLd, meta: Katalogmeta, lokalId?: string): Tjeneste | undefined => {
  const uri = iri(tjeneste);
  const tittel = tekst(tjeneste['dct:title']);
  if (!uri || !tittel) return undefined;
  const lenker = lovressurser(tjeneste);
  const kompetente = noder(tjeneste['cv:hasCompetentAuthority']).flatMap(
    (aktor) => tilMyndighet(aktor, undefined, lenker) ?? [],
  );
  const ansvarlige = fraPremisser(tjeneste['ri:ansvarlig'], lenker);
  const endret = tekst(tjeneste['dct:modified']);
  return utenTomme({
    id: lokalId ?? katalogId(uri),
    katalogUri: uri,
    opphav: utenTomme({
      type: 'katalog' as const,
      katalog: meta.katalog,
      utgiver: meta.utgiver,
      lisens: iri(tjeneste['dct:license']) ?? meta.lisens,
      versjon: tekst(tjeneste['owl:versionInfo']),
      endret: endret && /^\d{4}-\d{2}-\d{2}$/.test(endret) ? endret : undefined,
      hentet: meta.hentet,
    }),
    tittel,
    beskrivelse: tekst(tjeneste['dct:description']) ?? '',
    ansvarlig: unike(kompetente.map((myndighet) => myndighet.navn)).join(', '),
    ansvarlige: ansvarlige.length ? ansvarlige : kompetente,
    klageinstanser: fraPremisser(tjeneste['ri:klageinstans'], lenker),
    hjemler: rettsregler(tjeneste['ri:hjemmel'], lenker),
    livshendelser: noder(tjeneste['cv:isGroupedBy']).flatMap((hendelse) => iri(hendelse) ?? []),
    krav: noder(tjeneste['cv:holdsRequirement']).flatMap((krav) => {
      const kravtittel = tekst(krav['dct:title']);
      return kravtittel
        ? [
            utenTomme({
              tittel: kravtittel,
              beskrivelse: tekst(krav['dct:description']),
              uri: somUri(iri(krav)),
              hjemler: rettsregler(krav['ri:hjemmel'], lenker),
            }),
          ]
        : [];
    }),
    resultat:
      unike(noder(tjeneste['cpsvno:hasPossibleOutput']).flatMap((resultat) => tekst(resultat['dct:title']) ?? [])).join(
        '; ',
      ) || undefined,
    kanaler: kanaler(tjeneste, lenker),
    kontaktpunkt: kontaktpunkt(tjeneste),
    kjenteHull: tekster(tjeneste['ri:kjentHull']),
  });
};

/** Alle tjenestene i øyeblikksbildet, med lokale id-er der koblingen sier det. */
export const katalogtjenester = (bilde: Katalogbilde, kobling?: Katalogkobling): Tjeneste[] => {
  const meta = katalogmeta(bilde);
  const lokalId = new Map(Object.entries(kobling?.lokaleId ?? {}).map(([id, uri]) => [uri, id]));
  return bilde.tjenester.flatMap((tjeneste) => {
    const uri = iri(tjeneste);
    return fraKatalog(tjeneste, meta, uri ? lokalId.get(uri) : undefined) ?? [];
  });
};

/**
 * Slår sammen katalogtjenestene og de håndskrevne. Katalogen vinner når id-en er lik; de håndskrevne som
 * blir igjen, merkes som lokale. erstattet er id-ene til håndskrevne oppføringer katalogen tok over.
 */
export const slaSammen = (lokale: Tjeneste[], katalog: Tjeneste[]) => {
  const fraKatalogen = new Set(katalog.map((tjeneste) => tjeneste.id));
  const erstattet = lokale.filter((tjeneste) => fraKatalogen.has(tjeneste.id)).map((tjeneste) => tjeneste.id);
  const tjenester = [
    ...katalog,
    ...lokale
      .filter((tjeneste) => !fraKatalogen.has(tjeneste.id))
      .map((tjeneste): Tjeneste => ({ ...tjeneste, opphav: tjeneste.opphav ?? { type: 'lokal' } })),
  ];
  return { tjenester, erstattet };
};

/** De håndskrevne tjenestene med katalogtjenestene fra øyeblikksbildet. */
export const medKatalog = (lokale: Tjeneste[], bilde: Katalogbilde | undefined, kobling?: Katalogkobling) =>
  slaSammen(lokale, bilde ? katalogtjenester(bilde, kobling) : []).tjenester;

/**
 * Henter katalogfila og alle tjenestene den lister (dcatno:containsService), og gir et nytt øyeblikksbilde.
 * Feiler hvis katalogen eller en av tjenestene ikke kan hentes, så kalleren kan falle tilbake til det forrige.
 */
export const hentKatalogbilde = async (
  kilde: string,
  hent: (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> = fetch,
  na: () => Date = () => new Date(),
): Promise<Katalogbilde> => {
  const les = async (url: string) => {
    const svar = await hent(url);
    if (!svar.ok) throw new Error(`${url} svarte ${svar.status}`);
    const innhold = node(await svar.json());
    if (!innhold) throw new Error(`${url} er ikke et JSON-LD-objekt`);
    return innhold;
  };
  const katalog = await les(kilde);
  const adresser = noder(katalog['dcatno:containsService'])
    .concat(noder(katalog['dcat:service']))
    .flatMap((tjeneste) => iri(tjeneste) ?? []);
  if (!adresser.length) throw new Error(`${kilde} lister ingen tjenester`);
  const tjenester = await Promise.all(
    unike(adresser).map(async (adresse) => {
      const tjeneste = await les(adresse);
      if (iri(tjeneste) !== adresse) throw new Error(`${adresse} har @id ${iri(tjeneste)}`);
      return tjeneste;
    }),
  );
  return { kilde, hentet: na().toISOString(), katalog, tjenester };
};
