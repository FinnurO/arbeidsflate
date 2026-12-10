// Kalenderen: frister, timer, møter og utbetalinger avledet av kildedataene, filtrert etter rollen som oversikten.
// tilIcs lager en iCalendar-fil (RFC 5545) og bruker ingen Node-API-er, så nettleseren kan bruke den direkte.

import { erSynlig, type Feilsvar, hentTilganger, tilgangOgKilde } from './sammenstill.ts';
import { finnKlient, type Klientkontekst, omfangFor } from './samtykke.ts';
import type {
  AktorId,
  Aktorkilde,
  Dialogkilde,
  Domeneskjema,
  Handling,
  Kalenderhendelse,
  Kalenderregel,
  Kildedata,
  Rolle,
  Status,
} from './typer.ts';

export type KalenderSvar = { status: 200; hendelser: Kalenderhendelse[] } | Feilsvar;

export interface Kalendervalg {
  /** Første dag som tas med (YYYY-MM-DD). */
  fra?: string;
  /** Siste dag som tas med (YYYY-MM-DD). */
  til?: string;
  /** Domeneskjemaene, nøkkel er domenet. Uten dem blir det ingen hendelser fra Opplysning.data. */
  domeneskjemaer?: Record<string, Domeneskjema>;
  /** Klienten som spør. Den får bare hendelser fra det den får se av oversikten, og bare med kalender i omfanget. */
  kontekst?: Klientkontekst;
}

const DIALOGSTATUS: Record<Dialogkilde['status'], Status | undefined> = {
  RequiresAttention: 'krever-handling',
  InProgress: 'under-arbeid',
  Awaiting: 'venter',
  Draft: 'utkast',
  Completed: 'utfort',
  NotApplicable: undefined,
};

const dialoghandling = (dialogId: string): Handling => ({ tittel: 'Åpne i innboksen', type: 'dialog', mal: dialogId });

const erDato = (verdi: string) => /^\d{4}-\d{2}-\d{2}$/.test(verdi);

/** Siste ledd i party-URN-en, f.eks. «lea-rahimi». Brukes i id-ene. */
const kortId = (aktorId: AktorId) => aktorId.split(':').pop() ?? aktorId;

/** Fjerner felt som er undefined, så svaret bare har feltene som finnes. */
const rydd = (hendelse: Kalenderhendelse): Kalenderhendelse =>
  Object.fromEntries(Object.entries(hendelse).filter(([, verdi]) => verdi !== undefined)) as Kalenderhendelse;

const fyllInn = (mal: string, element: Record<string, unknown>) =>
  mal.replace(/\{([^}]+)\}/g, (_, felt: string) => String(element[felt] ?? ''));

const tekstfelt = (element: Record<string, unknown>, felt: string | undefined) =>
  felt && typeof element[felt] === 'string' ? (element[felt] as string) : undefined;

const nokkel = (hendelse: Kalenderhendelse) =>
  `${hendelse.type}|${hendelse.heldag ? hendelse.start : Date.parse(hendelse.start)}`;

const hendelserForAktor = (
  kildedata: Kildedata,
  kilde: Aktorkilde,
  rolle: Rolle,
  domeneskjemaer: Record<string, Domeneskjema>,
): Kalenderhendelse[] => {
  const { aktor } = kilde;
  const felles = { aktor: aktor.id, aktorNavn: aktor.navn };
  const prefiks = kortId(aktor.id);
  const dialog = (id: string | undefined) =>
    id ? kildedata.dialoger.find((kandidat) => kandidat.id === id) : undefined;
  const hendelser: Kalenderhendelse[] = [];

  // a) og b) Steg med frist eller tidspunkt. Har steget en dialog med frist, vinner dialogens frist.
  const dialogerMedSteg = new Set<string>();
  for (const livssituasjon of kilde.livssituasjoner) {
    for (const steg of livssituasjon.faser.flatMap((fase) => fase.steg)) {
      if (!erSynlig(steg, rolle)) {
        continue;
      }
      if (steg.dialogId) {
        dialogerMedSteg.add(steg.dialogId);
      }
      const stegfelles = {
        ...felles,
        tittel: steg.tittel,
        beskrivelse: steg.beskrivelse,
        status: steg.status,
        kilde: steg.ansvarlig ? { virksomhet: steg.ansvarlig } : undefined,
        handling: steg.handling ?? (steg.dialogId ? dialoghandling(steg.dialogId) : undefined),
        synligFor: steg.synligFor,
      };
      const frist = dialog(steg.dialogId)?.frist ?? steg.frist;
      if (frist) {
        hendelser.push({
          ...stegfelles,
          id: `${prefiks}.${livssituasjon.id}.${steg.id}.frist`,
          type: 'frist',
          start: frist,
          heldag: erDato(frist),
        });
      }
      if (steg.tidspunkt) {
        hendelser.push({
          ...stegfelles,
          id: `${prefiks}.${livssituasjon.id}.${steg.id}.tidspunkt`,
          type: 'mote',
          start: steg.tidspunkt,
          heldag: false,
        });
      }
    }
  }

  // c) Dialoger med frist som oversikten viser, og som ikke allerede er med gjennom et steg.
  for (const referanse of kilde.dialoger) {
    const funnet = dialog(referanse.dialogId);
    if (!funnet?.frist || !erSynlig(referanse, rolle) || dialogerMedSteg.has(funnet.id)) {
      continue;
    }
    hendelser.push({
      ...felles,
      id: `${prefiks}.dialog.${funnet.id}`,
      type: 'frist',
      tittel: funnet.tittel,
      start: funnet.frist,
      heldag: erDato(funnet.frist),
      beskrivelse: funnet.sammendrag,
      status: DIALOGSTATUS[funnet.status],
      kilde: { virksomhet: funnet.avsender },
      handling: dialoghandling(funnet.id),
      synligFor: referanse.synligFor,
    });
  }

  // d) Datofelt i Opplysning.data som domeneskjemaet har merket med x-kalender. Gir et steg eller en dialog
  // allerede en hendelse av samme type på samme tidspunkt, vinner den.
  const finnes = new Set(hendelser.map(nokkel));
  for (const opplysning of kilde.opplysninger) {
    if (!erSynlig(opplysning, rolle)) {
      continue;
    }
    const [domene, type] = opplysning.domene.split('.');
    const regler: Kalenderregel[] = domeneskjemaer[domene]?.$defs?.[type]?.['x-kalender'] ?? [];
    regler.forEach((regel, regelnr) => {
      const liste = regel.liste ? opplysning.data[regel.liste] : [opplysning.data];
      if (!Array.isArray(liste)) {
        return;
      }
      liste.forEach((element: Record<string, unknown> | null, nr) => {
        const start = element && typeof element === 'object' ? tekstfelt(element, regel.start) : undefined;
        if (!element || !start) {
          return;
        }
        const hendelse: Kalenderhendelse = {
          ...felles,
          id: `${prefiks}.${opplysning.id}.${regelnr}${regel.liste ? `.${nr}` : ''}`,
          type: regel.type,
          tittel: fyllInn(regel.tittel, element),
          start,
          heldag: erDato(start),
          slutt: tekstfelt(element, regel.slutt),
          sted: tekstfelt(element, regel.sted),
          beskrivelse: regel.beskrivelse ? fyllInn(regel.beskrivelse, element) : undefined,
          kilde: opplysning.kilde,
          handling: opplysning.handling,
          synligFor: opplysning.synligFor,
        };
        if (!finnes.has(nokkel(hendelse))) {
          finnes.add(nokkel(hendelse));
          hendelser.push(hendelse);
        }
      });
    });
  }
  return hendelser.map(rydd);
};

const iPerioden = (hendelse: Kalenderhendelse, { fra, til }: Kalendervalg) => {
  const dag = hendelse.start.slice(0, 10);
  return (!fra || dag >= fra) && (!til || dag <= til);
};

/** Etter dag, heldagshendelser først, så klokkeslett, så id. */
const sorter = (a: Kalenderhendelse, b: Kalenderhendelse) =>
  a.start.slice(0, 10).localeCompare(b.start.slice(0, 10)) ||
  Number(b.heldag) - Number(a.heldag) ||
  Date.parse(a.start) - Date.parse(b.start) ||
  a.id.localeCompare(b.id);

/**
 * GET /kalender (uten aktorId): alle aktørene den innloggede kan handle for.
 * GET /aktorer/{aktorId}/kalender (med aktorId): én aktør, 403/404 som oversikten.
 */
export const hentKalender = (
  kildedata: Kildedata,
  bruker: AktorId,
  aktorId?: AktorId,
  valg: Kalendervalg = {},
): KalenderSvar => {
  const domeneskjemaer = valg.domeneskjemaer ?? {};
  const kontekst = valg.kontekst ?? {};
  const klient = kontekst.klient ? finnKlient(kildedata, kontekst.klient) : undefined;
  if (kontekst.klient && !klient?.omfang.kalender) {
    return { status: 403, melding: 'Klienten har ikke tilgang til kalenderen', kode: 'utenfor-omfang' };
  }
  // Samtykket må også omfatte kalenderen, ikke bare klientens største omfang.
  const kalenderTillatt = (id: AktorId) => {
    const omfang = omfangFor(kildedata, bruker, id, kontekst);
    return 'omfang' in omfang && (!omfang.omfang || Boolean(omfang.omfang.kalender));
  };
  let hendelser: Kalenderhendelse[];
  if (aktorId) {
    const funnet = tilgangOgKilde(kildedata, bruker, aktorId, kontekst);
    if ('status' in funnet) {
      return funnet;
    }
    if (!kalenderTillatt(aktorId)) {
      return { status: 403, melding: 'Samtykket gjelder ikke kalenderen', kode: 'mangler-samtykke' };
    }
    hendelser = hendelserForAktor(kildedata, funnet.kilde, funnet.tilgang.rolle, domeneskjemaer);
  } else {
    hendelser = hentTilganger(kildedata, bruker, kontekst).flatMap((tilgang) => {
      const funnet = tilgangOgKilde(kildedata, bruker, tilgang.aktor.id, kontekst);
      return 'status' in funnet || !kalenderTillatt(tilgang.aktor.id)
        ? []
        : hendelserForAktor(kildedata, funnet.kilde, tilgang.rolle, domeneskjemaer);
    });
  }
  return { status: 200, hendelser: hendelser.filter((hendelse) => iPerioden(hendelse, valg)).sort(sorter) };
};

// iCalendar (RFC 5545)

const TYPENAVN: Record<Kalenderhendelse['type'], string> = {
  frist: 'Frist',
  time: 'Time',
  mote: 'Møte',
  utbetaling: 'Utbetaling',
};

const tilTekst = (tekst: string) =>
  tekst.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

const utf8 = new TextEncoder();

/** Bretter linjer til høyst 75 oktetter, uten å dele et tegn. Fortsettelseslinjer starter med mellomrom. */
const brett = (linje: string) => {
  const deler: string[] = [];
  let gjeldende = '';
  let lengde = 0;
  for (const tegn of linje) {
    const oktetter = utf8.encode(tegn).length;
    if (lengde + oktetter > 75) {
      deler.push(gjeldende);
      gjeldende = ` ${tegn}`;
      lengde = 1 + oktetter;
    } else {
      gjeldende += tegn;
      lengde += oktetter;
    }
  }
  deler.push(gjeldende);
  return deler.join('\r\n');
};

const utc = (tid: Date) =>
  tid
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
const dato = (dag: string) => dag.replace(/-/g, '');
const nesteDag = (dag: string) => new Date(Date.parse(`${dag}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const EN_TIME = 3_600_000;

const vevent = (hendelse: Kalenderhendelse, tidsstempel: string): string[] => {
  const linjer = ['BEGIN:VEVENT', `UID:${hendelse.id}@oversikt.local`, `DTSTAMP:${tidsstempel}`];
  if (hendelse.heldag) {
    linjer.push(
      `DTSTART;VALUE=DATE:${dato(hendelse.start)}`,
      `DTEND;VALUE=DATE:${dato(nesteDag(hendelse.slutt ?? hendelse.start))}`,
    );
  } else {
    const start = new Date(hendelse.start);
    linjer.push(`DTSTART:${utc(start)}`);
    if (hendelse.slutt) {
      linjer.push(`DTEND:${utc(new Date(hendelse.slutt))}`);
    } else if (hendelse.type === 'time' || hendelse.type === 'mote') {
      linjer.push(`DTEND:${utc(new Date(start.getTime() + EN_TIME))}`);
    }
  }
  const beskrivelse = [`Gjelder: ${hendelse.aktorNavn}`, hendelse.beskrivelse, 'Fra Min oversikt.']
    .filter(Boolean)
    .join('\n');
  linjer.push(
    `SUMMARY:${tilTekst(hendelse.tittel)}`,
    `DESCRIPTION:${tilTekst(beskrivelse)}`,
    `CATEGORIES:${tilTekst(TYPENAVN[hendelse.type])}`,
  );
  if (hendelse.sted) {
    linjer.push(`LOCATION:${tilTekst(hendelse.sted)}`);
  }
  if (hendelse.type === 'frist') {
    linjer.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P1D',
      `DESCRIPTION:${tilTekst(`Frist i morgen: ${hendelse.tittel}`)}`,
      'END:VALARM',
    );
  }
  linjer.push('END:VEVENT');
  return linjer;
};

/** Lager en iCalendar-fil med CRLF-linjeskift. Virker i nettleseren og i Node. */
export const tilIcs = (
  hendelser: Kalenderhendelse[],
  kalendernavn: string,
  valg: { tidsstempel?: Date } = {},
): string => {
  const tidsstempel = utc(valg.tidsstempel ?? new Date());
  const linjer = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Min oversikt//NO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${tilTekst(kalendernavn)}`,
    ...hendelser.flatMap((hendelse) => vevent(hendelse, tidsstempel)),
    'END:VCALENDAR',
  ];
  return `${linjer.map(brett).join('\r\n')}\r\n`;
};
