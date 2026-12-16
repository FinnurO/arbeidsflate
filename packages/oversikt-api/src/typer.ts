// Typer som speiler schemas/kjerne.schema.json og schemas/kildedata.schema.json.
// Skjemaene er kilden; hold disse i takt når skjemaene endres.

export type AktorId = string;

export type Rolle =
  | 'selv'
  | 'foresatt'
  | 'daglig-leder'
  | 'styreleder'
  | 'regnskapsforer'
  | 'arving'
  | 'fullmektig'
  | 'eier';

export type Status =
  | 'ordnet-automatisk'
  | 'krever-handling'
  | 'til-signering'
  | 'til-behandling'
  | 'under-arbeid'
  | 'utkast'
  | 'venter'
  | 'utfort'
  | 'ikke-startet'
  | 'ikke-aktuelt'
  | 'senere'
  | 'avslatt';

export interface Kilde {
  virksomhet: string;
  orgnr?: string;
  system?: string;
  hentet?: string;
}

export interface Hjemmel {
  beskrivelse: string;
  kilde: Kilde;
}

export interface Aktor {
  id: AktorId;
  type: 'person' | 'organisasjon' | 'dodsbo' | 'eiendom';
  navn: string;
  initialer?: string;
  beskrivelse?: string;
  fodselsdato?: string;
}

export interface Tilgang {
  aktor: Aktor;
  rolle: Rolle;
  rolletekst?: string;
  hjemmel: Hjemmel;
  antallKreverHandling?: number;
}

export interface Handling {
  tittel: string;
  type: 'dialog' | 'tjeneste' | 'aktor' | 'lenke';
  mal: string;
  primar?: boolean;
}

export interface Opplysningsbruk {
  opplysning: string;
  kilde: string;
}

export interface Steg {
  id: string;
  tittel: string;
  beskrivelse?: string;
  status: Status;
  ansvarlig?: string;
  frist?: string;
  fristtekst?: string;
  /** date-time. Når steget er en avtale, et møte eller et besøk. */
  tidspunkt?: string;
  bruker?: Opplysningsbruk[];
  dialogId?: string;
  tjenesteId?: string;
  handling?: Handling;
  synligFor?: Rolle[];
}

export interface Fase {
  id: string;
  tittel: string;
  beskrivelse?: string;
  steg: Steg[];
}

export interface Livssituasjon {
  id: string;
  type: string;
  tittel: string;
  aktivFase?: string;
  forklaring?: string;
  faser: Fase[];
}

export interface Merknad {
  tekst: string;
  alvorlighet: 'info' | 'advarsel';
}

export interface Opplysning {
  id: string;
  domene: string;
  tittel: string;
  hovedverdi: string;
  beskrivelse?: string;
  handling?: Handling;
  rolletekster?: Partial<Record<Rolle, Rolletekst>>;
  merknad?: Merknad;
  punkter?: Punkt[];
  kilde: Kilde;
  livssituasjon?: string;
  synligFor?: Rolle[];
  data: Record<string, unknown>;
}

export interface Punkt {
  tekst: string;
  status: Status;
  /** date-time */
  frist?: string;
  synligFor?: Rolle[];
}

export interface Rolletekst {
  tittel?: string;
  hovedverdi?: string;
  beskrivelse?: string;
}

export interface Involvert {
  gruppe: string;
  navn: string;
  initialer?: string;
  type?: 'person' | 'organisasjon';
  beskrivelse?: string;
  erDeg?: boolean;
  tilstand?: { tekst: string; type: 'ferdig' | 'venter' | 'info' };
  handling?: Handling;
  synligFor?: Rolle[];
}

export interface Kildestatus {
  kilde: Kilde;
  melding: string;
  handling?: Handling;
  synligFor?: Rolle[];
}

export interface Hjelp {
  tittel: string;
  handlinger: Handling[];
  synligFor?: Rolle[];
}

export interface Kjentopplysning {
  opplysning: string;
  verdi: string;
  kilde: string;
}

export type Utfall = 'oppfylt' | 'ikke-oppfylt' | 'kanskje' | 'ikke-vurdert';

/** Regelen et vilkår eller en grunn bygger på, helst med lenke til Lovdata. */
export interface Rettsregel {
  tekst: string;
  uri?: string;
  /** ELI for loven eller forskriften. */
  eli?: string;
  /** Stedet i dokumentet, f.eks. «§9-10/ledd-1». */
  eId?: string;
}

export interface Myndighet {
  navn: string;
  uri?: string;
  orgnr?: string;
  type?: string;
  undertype?: string;
  gjelder?: string;
  hjemmel?: Rettsregel;
}

export interface Kanal {
  tittel?: string;
  handling?: string;
  kanal?: string;
  url?: string;
  hjemler?: Rettsregel[];
}

export interface Tjenesteopphav {
  type: 'katalog' | 'lokal';
  katalog?: string;
  utgiver?: string;
  lisens?: string;
  versjon?: string;
  endret?: string;
  hentet?: string;
}

export interface Vilkar {
  tekst: string;
  oppfylt: 'ja' | 'nei' | 'ukjent';
  opplysning?: string;
  /** Vilkår med samme verdi er alternativer: det holder at ett av dem er oppfylt. */
  alternativ?: string;
  hjemmel?: Rettsregel;
}

export interface Mangel {
  opplysning: string;
  hvorfor?: string;
  hvordan?: string;
}

export interface Vurderingsgrunnlag {
  type: 'veiledning' | 'vedtak';
  regeleier: string;
}

/** En tjeneste i livssituasjonen som ikke gjelder aktøren, med grunnen. */
export interface IkkeAktuelt {
  tjenesteId: string;
  tittel: string;
  ansvarlig: string;
  grunn: string;
  kanBliAktuelt: boolean;
  hjemmel?: Rettsregel;
  livssituasjon?: string;
  synligFor?: Rolle[];
}

/** Felt som vurderingen og kilden til den har felles. */
interface Vurderingsfelt {
  utfall?: Utfall;
  vilkar?: Vilkar[];
  mangler?: Mangel[];
  grunnlag?: Vurderingsgrunnlag;
}

export interface Tjenestevurdering extends Vurderingsfelt {
  aktor: Aktor;
  tjeneste: Tjeneste;
  status: Status;
  sammendrag: string;
  kjenteOpplysninger?: Kjentopplysning[];
  merknad?: Merknad;
  handlinger?: Handling[];
}

export interface Tjenesteforslag {
  tjenesteId: string;
  tittel: string;
  ansvarlig: string;
  begrunnelse?: string;
  livssituasjon?: string;
  synligFor?: Rolle[];
}

export interface Dialogreferanse {
  dialogId: string;
  livssituasjon?: string;
  steg?: string;
  synligFor?: Rolle[];
}

export interface Sammenheng {
  id: string;
  fra: AktorId;
  til: AktorId;
  tittel: string;
  beskrivelse: string;
  kilder?: Kilde[];
  handlinger?: Handling[];
  krevesSamtykke?: boolean;
}

export interface Katalogfelt {
  visning: string;
  felt: string;
  dekning: 'ja' | 'sjelden' | 'nei' | 'utenfor-katalogen';
}

export interface Tjeneste {
  id: string;
  /** Tjenestens URI i katalogen, uendret. */
  katalogUri?: string;
  opphav?: Tjenesteopphav;
  tittel: string;
  beskrivelse: string;
  ansvarlig: string;
  ansvarlige?: Myndighet[];
  klageinstanser?: Myndighet[];
  hjemler?: Rettsregel[];
  livshendelser?: string[];
  krav?: { tittel: string; beskrivelse?: string; uri?: string; hjemler?: Rettsregel[] }[];
  kanaler?: Kanal[];
  kjenteHull?: string[];
  resultat?: string;
  relaterte?: { tjenesteId?: string; tittel: string; relasjon: string }[];
  kontaktpunkt?: string;
  katalogdekning?: Katalogfelt[];
}

export interface Domenetype {
  id: string;
  domene: string;
  tittel: string;
  skjema: string;
}

export interface Oversikt {
  tilgang: Tilgang;
  livssituasjoner: Livssituasjon[];
  opplysninger: Opplysning[];
  tjenesteforslag: Tjenesteforslag[];
  dialoger: Dialogreferanse[];
  sammenhenger: Sammenheng[];
  ikkeAktuelt?: IkkeAktuelt[];
  involverte?: Involvert[];
  kildestatus?: Kildestatus[];
  hjelp?: Hjelp[];
  lagresTil?: string;
}

export type Kalenderhendelsetype = 'frist' | 'time' | 'mote' | 'utbetaling';

export interface Kalenderhendelse {
  id: string;
  /** Satt når hendelsen kommer fra en privat kilde brukeren har koblet til. Vises bare for brukeren. */
  privat?: { klient: string; gjelder?: string };
  aktor: AktorId;
  aktorNavn: string;
  type: Kalenderhendelsetype;
  tittel: string;
  /** date-time, eller date når heldag er sann. */
  start: string;
  heldag: boolean;
  /** Samme format som start. For heldag er det siste dag. */
  slutt?: string;
  sted?: string;
  beskrivelse?: string;
  status?: Status;
  kilde?: Kilde;
  handling?: Handling;
  synligFor?: Rolle[];
}

export interface Kalender {
  hendelser: Kalenderhendelse[];
}

// Klienter og samtykke

/**
 * Hva en klient får se. Livssituasjoner er Livssituasjon.type, domener er første ledd i Opplysning.domene
 * (f.eks. «helse» for «helse.ytelser»). Kalenderen avledes av det samme utvalget.
 */
export interface Omfang {
  livssituasjoner?: string[];
  /** Hele domener («helse») eller enkelttyper («helse.timeavtaler»). */
  domener?: string[];
  /**
   * Bare steg der Steg.ansvarlig inneholder en av disse, f.eks. «Nav». Slik ser en etat sine egne steg
   * i en livssituasjon, ikke alt som skjer hos de andre. Mangler den, følger alle stegene med.
   */
  ansvarlige?: string[];
  kalender?: boolean;
}

/**
 * En flate som bruker Oversikt-API-et, eller som Min oversikt henter fra. Offentlige klienter får tilgang med
 * hjemmel innenfor omfanget sitt. Private klienter får bare det innbyggeren har samtykket til.
 */
export interface Klient {
  id: string;
  navn: string;
  type: 'offentlig' | 'privat';
  grunnlag: 'hjemmel' | 'samtykke';
  virksomhet: Kilde;
  beskrivelse: string;
  /** For grunnlag hjemmel: hva hjemmelen er. */
  hjemmel?: string;
  /** Det meste klienten kan få: hele hjemmelen, eller det den kan be om samtykke til. */
  omfang: Omfang;
  /** Klienten deler private hendelser som Min oversikt kan vise for brukeren (retning inn). */
  deler?: { hendelser: string };
  /** Eksempler på virkelige tjenester av samme slag. Bare til forklaring i demoen. */
  eksempler?: Eksempel[];
}

/** En virkelig tjeneste som ligner en demoklient, og hva den gjør i dag. */
export interface Eksempel {
  navn: string;
  url?: string;
  hva: string;
}

export interface Samtykke {
  id: string;
  klient: string;
  /** ut: klienten henter fra Oversikt-API-et. inn: Min oversikt henter fra klienten og viser det bare for brukeren. */
  retning: 'ut' | 'inn';
  /** Den innloggede som ga samtykket. */
  gittAv: AktorId;
  /** Aktøren dataene gjelder. For retning inn er det den som ga samtykket. */
  aktor: AktorId;
  omfang: Omfang;
  formal: string;
  /** date-time */
  gitt: string;
  /** date */
  utloper?: string;
  /** date-time */
  trukket?: string;
}

export interface Samtykkevisning extends Samtykke {
  klientinfo: Klient;
  aktorNavn: string;
  status: 'aktiv' | 'trukket' | 'utlopt';
}

export interface Samtykkeforesporsel {
  klient: string;
  retning?: 'ut' | 'inn';
  aktor: AktorId;
  omfang: Omfang;
  formal: string;
  utloper?: string;
}

// Domeneskjemaer (schemas/domener)

/**
 * Annotasjonen x-kalender på en $defs-oppføring: hvilke datofelt i Opplysning.data som blir kalenderhendelser.
 * start, slutt og sted er feltnavn. tittel og beskrivelse kan ha {felt}-plassholdere.
 */
export interface Kalenderregel {
  /** Listefeltet det skal itereres over. Mangler det, brukes data selv. */
  liste?: string;
  start: string;
  slutt?: string;
  sted?: string;
  type: Kalenderhendelsetype;
  tittel: string;
  beskrivelse?: string;
}

export interface Domeneskjema {
  $id?: string;
  title?: string;
  $defs?: Record<string, { title?: string; 'x-kalender'?: Kalenderregel[] } & Record<string, unknown>>;
}

// Kildedata for mocken (schemas/kildedata.schema.json)

export interface Bruker {
  id: string;
  aktorId: AktorId;
  playwrightId: string;
}

export interface Tilgangkilde {
  bruker: AktorId;
  aktor: AktorId;
  rolle: Rolle;
  rolletekst?: string;
  hjemmel: Hjemmel;
}

export interface Aktorkilde {
  aktor: Aktor;
  livssituasjoner: Livssituasjon[];
  opplysninger: Opplysning[];
  tjenesteforslag: Tjenesteforslag[];
  dialoger: Dialogreferanse[];
  involverte?: Involvert[];
  kildestatus?: Kildestatus[];
  hjelp?: Hjelp[];
  lagresTil?: string;
  tjenestevurderinger?: Tjenestevurderingkilde[];
  ikkeAktuelt?: IkkeAktuelt[];
}

export interface Tjenestevurderingkilde extends Vurderingsfelt {
  tjenesteId: string;
  status: Status;
  sammendrag: string;
  kjenteOpplysninger?: Kjentopplysning[];
  merknad?: Merknad;
  handlinger?: Handling[];
  synligFor?: Rolle[];
}

export interface Sammenhengkilde {
  bruker: AktorId;
  sammenheng: Sammenheng;
}

export interface Dialogkilde {
  id: string;
  party: AktorId;
  tittel: string;
  sammendrag: string;
  avsender: string;
  tjeneste?: string;
  status: 'NotApplicable' | 'InProgress' | 'Draft' | 'Awaiting' | 'RequiresAttention' | 'Completed';
  utvidetStatus?: string;
  frist?: string;
  opprettet: string;
  lest?: boolean;
}

export interface Kildedata {
  brukere: Bruker[];
  tilganger: Tilgangkilde[];
  aktorer: Aktorkilde[];
  sammenhenger: Sammenhengkilde[];
  tjenester: Tjeneste[];
  dialoger: Dialogkilde[];
  klienter?: Klient[];
  samtykker?: Samtykke[];
}
