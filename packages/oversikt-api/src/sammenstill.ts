// Setter sammen API-svarene fra kildedataene og filtrerer etter den innloggedes rolle.
// Brukes av MSW-mocken i Arbeidsflate og av scripts/validate.mjs.

import { avgrens, finnKlient, type Klientkontekst, omfangFor } from './samtykke.ts';
import type {
  AktorId,
  Aktorkilde,
  Domenetype,
  Kildedata,
  Opplysning,
  Oversikt,
  Rolle,
  Sammenheng,
  Tilgang,
  Tjeneste,
  Tjenestevurdering,
} from './typer.ts';

const KREVER_HANDLING = new Set(['krever-handling', 'til-signering']);

export const erSynlig = (element: { synligFor?: Rolle[] }, rolle: Rolle) =>
  !element.synligFor || element.synligFor.includes(rolle);

export const finnBruker = (kildedata: Kildedata, playwrightId: string | null) =>
  kildedata.brukere.find((bruker) => bruker.playwrightId === playwrightId);

/**
 * Kildedataene for aktøren, avgrenset til det klienten får se. undefined når en klient med hjemmel ikke får se noe.
 * En privat klient med samtykke får et tomt svar i stedet, for samtykket gjelder selv om det ikke er noe å vise nå.
 */
const avgrensetKilde = (kildedata: Kildedata, bruker: AktorId, aktorId: AktorId, kontekst: Klientkontekst) => {
  const kilde = kildedata.aktorer.find((aktor) => aktor.aktor.id === aktorId);
  const omfang = omfangFor(kildedata, bruker, aktorId, kontekst);
  if (!kilde || !('omfang' in omfang)) {
    return undefined;
  }
  const avgrenset = avgrens(
    kilde,
    omfang.omfang,
    (dialogId) => kildedata.dialoger.find((dialog) => dialog.id === dialogId)?.avsender,
  );
  const tom = omfang.omfang && avgrenset.livssituasjoner.length === 0 && avgrenset.opplysninger.length === 0;
  const samtykke = Boolean(kontekst.klient && finnKlient(kildedata, kontekst.klient)?.grunnlag === 'samtykke');
  return tom && !samtykke ? undefined : avgrenset;
};

const lagTilgang = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId: AktorId,
  kontekst: Klientkontekst = {},
): Tilgang | undefined => {
  const kilde = kildedata.tilganger.find((tilgang) => tilgang.bruker === bruker && tilgang.aktor === aktorId);
  const aktorkilde = avgrensetKilde(kildedata, bruker, aktorId, kontekst);
  if (!kilde || !aktorkilde) {
    return undefined;
  }
  const antallKreverHandling = aktorkilde.livssituasjoner
    .flatMap((livssituasjon) => livssituasjon.faser)
    .flatMap((fase) => fase.steg)
    .filter((steg) => erSynlig(steg, kilde.rolle) && KREVER_HANDLING.has(steg.status)).length;
  return {
    aktor: aktorkilde.aktor,
    rolle: kilde.rolle,
    rolletekst: kilde.rolletekst,
    hjemmel: kilde.hjemmel,
    antallKreverHandling,
  };
};

/**
 * GET /aktorer: den innloggede selv først, deretter i rekkefølgen i tilganger.json.
 * En klient får bare aktørene den har hjemmel eller samtykke for.
 */
export const hentTilganger = (kildedata: Kildedata, bruker: AktorId, kontekst: Klientkontekst = {}): Tilgang[] =>
  kildedata.tilganger
    .filter((tilgang) => tilgang.bruker === bruker)
    .sort((a, b) => Number(b.aktor === bruker) - Number(a.aktor === bruker))
    .map((tilgang) => lagTilgang(kildedata, bruker, tilgang.aktor, kontekst))
    .filter((tilgang): tilgang is Tilgang => Boolean(tilgang));

/** GET /sammenhenger */
export const hentSammenhenger = (kildedata: Kildedata, bruker: AktorId): Sammenheng[] =>
  kildedata.sammenhenger.filter((kilde) => kilde.bruker === bruker).map((kilde) => kilde.sammenheng);

export type Feilsvar = { status: 403 | 404; melding: string; kode?: string };
export type OversiktSvar = { status: 200; oversikt: Oversikt } | Feilsvar;
export type TjenestevurderingSvar = { status: 200; vurdering: Tjenestevurdering } | Feilsvar;

export const tilgangOgKilde = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId: AktorId,
  kontekst: Klientkontekst = {},
): { tilgang: Tilgang; kilde: Aktorkilde } | Feilsvar => {
  if (!kildedata.aktorer.some((aktor) => aktor.aktor.id === aktorId)) {
    return { status: 404, melding: 'Fant ikke aktøren' };
  }
  if (!kildedata.tilganger.some((tilgang) => tilgang.bruker === bruker && tilgang.aktor === aktorId)) {
    return { status: 403, melding: 'Du har ikke tilgang til denne aktøren' };
  }
  const omfang = omfangFor(kildedata, bruker, aktorId, kontekst);
  if (!('omfang' in omfang)) {
    return omfang;
  }
  const tilgang = lagTilgang(kildedata, bruker, aktorId, kontekst);
  const kilde = avgrensetKilde(kildedata, bruker, aktorId, kontekst);
  return tilgang && kilde
    ? { tilgang, kilde }
    : { status: 403, melding: 'Klienten har ikke hjemmel for noe hos denne aktøren', kode: 'utenfor-omfang' };
};

/** Bytter inn teksten for rollen, fjerner rolletekstene fra svaret og filtrerer punktene. */
const tilpassTekst = ({ rolletekster, punkter, ...opplysning }: Opplysning, rolle: Rolle): Opplysning => ({
  ...opplysning,
  ...rolletekster?.[rolle],
  ...(punkter && { punkter: punkter.filter((punkt) => erSynlig(punkt, rolle)) }),
});

const synlige = <T extends { synligFor?: Rolle[] }>(elementer: T[] | undefined, rolle: Rolle) =>
  elementer?.filter((element) => erSynlig(element, rolle));

/** GET /aktorer/{aktorId}/oversikt */
export const hentOversikt = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId: AktorId,
  kontekst: Klientkontekst = {},
): OversiktSvar => {
  const funnet = tilgangOgKilde(kildedata, bruker, aktorId, kontekst);
  if ('status' in funnet) {
    return funnet;
  }
  const { tilgang, kilde } = funnet;
  const { rolle } = tilgang;
  return {
    status: 200,
    oversikt: {
      tilgang,
      livssituasjoner: kilde.livssituasjoner.map((livssituasjon) => ({
        ...livssituasjon,
        faser: livssituasjon.faser.map((fase) => ({
          ...fase,
          steg: fase.steg.filter((steg) => erSynlig(steg, rolle)),
        })),
      })),
      opplysninger: kilde.opplysninger
        .filter((opplysning) => erSynlig(opplysning, rolle))
        .map((opplysning) => tilpassTekst(opplysning, rolle)),
      tjenesteforslag: kilde.tjenesteforslag.filter((forslag) => erSynlig(forslag, rolle)),
      dialoger: kilde.dialoger.filter((dialog) => erSynlig(dialog, rolle)),
      ikkeAktuelt: synlige(kilde.ikkeAktuelt, rolle),
      // Sammenhengene på tvers av aktører er Min oversikts egne og deles ikke med klienter.
      sammenhenger: kontekst.klient
        ? []
        : hentSammenhenger(kildedata, bruker).filter(
            (sammenheng) => sammenheng.fra === aktorId || sammenheng.til === aktorId,
          ),
      involverte: synlige(kilde.involverte, rolle),
      kildestatus: synlige(kilde.kildestatus, rolle),
      hjelp: synlige(kilde.hjelp, rolle),
      lagresTil: kilde.lagresTil,
    },
  };
};

/** GET /aktorer/{aktorId}/tjenester/{tjenesteId} */
export const hentTjenestevurdering = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId: AktorId,
  tjenesteId: string,
  kontekst: Klientkontekst = {},
): TjenestevurderingSvar => {
  const funnet = tilgangOgKilde(kildedata, bruker, aktorId, kontekst);
  if ('status' in funnet) {
    return funnet;
  }
  const { tilgang, kilde } = funnet;
  const vurdering = kilde.tjenestevurderinger?.find(
    (kandidat) => kandidat.tjenesteId === tjenesteId && erSynlig(kandidat, tilgang.rolle),
  );
  const tjeneste = hentTjeneste(kildedata, tjenesteId);
  if (!vurdering || !tjeneste) {
    return { status: 404, melding: 'Tjenesten er ikke vurdert for denne aktøren' };
  }
  const { tjenesteId: _, synligFor: __, ...resten } = vurdering;
  return { status: 200, vurdering: { ...resten, aktor: kilde.aktor, tjeneste } };
};

/** GET /tjenester/{tjenesteId} */
export const hentTjeneste = (kildedata: Kildedata, tjenesteId: string): Tjeneste | undefined =>
  kildedata.tjenester.find((tjeneste) => tjeneste.id === tjenesteId);

/**
 * GET /domener: avledet av skjemafilene, så et nytt domene bare krever en ny fil i schemas/domener.
 * Nøkkelen i skjemaer er filnavnet uten .schema.json, f.eks. «skole».
 */
export const lagDomenetyper = (
  skjemaer: Record<string, { $defs?: Record<string, { title?: string }> }>,
  skjemaUrl: (domene: string, type: string) => string,
): Domenetype[] =>
  Object.entries(skjemaer).flatMap(([domene, skjema]) =>
    Object.entries(skjema.$defs ?? {}).map(([type, definisjon]) => ({
      id: `${domene}.${type}`,
      domene,
      tittel: definisjon.title ?? type,
      skjema: skjemaUrl(domene, type),
    })),
  );
