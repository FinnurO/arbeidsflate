import type { BadgeProps } from '@altinn/altinn-components';
import { DialogStatus } from 'bff-types-generated';
import type { Handling, Rolle, Status } from '../../../../oversikt-api/src/typer.ts';
import { FixedGlobalQueryParams } from '../Inbox/queryParams.ts';
import { PageRoutes } from '../routes.ts';

/** Beholder mock-parametrene når vi lenker internt, slik resten av Arbeidsflate gjør. */
export const medMock = (sti: string, search: string) => {
  const gjeldende = new URLSearchParams(search);
  const nye = new URLSearchParams();
  for (const navn of [FixedGlobalQueryParams.mock, FixedGlobalQueryParams.playwrightId]) {
    const verdi = gjeldende.get(navn);
    if (verdi) {
      nye.set(navn, verdi);
    }
  }
  const query = nye.toString();
  return query ? `${sti}?${query}` : sti;
};

export const aktorSti = (aktorId: string) => `${PageRoutes.oversikt}/aktor/${encodeURIComponent(aktorId)}`;
/** Tjenestesiden; med aktør vises også vurderingen for aktøren. */
export const tjenesteSti = (tjenesteId: string, aktorId?: string) =>
  aktorId
    ? `${aktorSti(aktorId)}/tjenester/${encodeURIComponent(tjenesteId)}`
    : `${PageRoutes.oversikt}/tjenester/${encodeURIComponent(tjenesteId)}`;
export const dialogSti = (dialogId: string) => PageRoutes.inboxItem.replace(':id', dialogId);

/** Ekstern adresse for en lenke-handling, eller undefined for plassholdere («#»). */
export const eksternAdresse = (handling: Handling) =>
  handling.type === 'lenke' && /^https?:\/\//.test(handling.mal) ? handling.mal : undefined;

/** Ruten en handling fører til, eller undefined for eksterne lenker og plassholdere. */
export const handlingSti = (handling: Handling, aktorId?: string) => {
  switch (handling.type) {
    case 'aktor':
      return aktorSti(handling.mal);
    case 'tjeneste':
      return tjenesteSti(handling.mal, aktorId);
    case 'dialog':
      return dialogSti(handling.mal);
    case 'lenke':
      // «flate:<id>» peker til en av demoappene (andre arbeidsflater), se src/flater.
      return handling.mal.startsWith('flate:')
        ? `${PageRoutes.flater}/${handling.mal.slice('flate:'.length)}`
        : undefined;
    default:
      return undefined;
  }
};

const statusfarge: Record<Status, BadgeProps['color']> = {
  'ordnet-automatisk': 'success',
  utfort: 'success',
  'krever-handling': 'warning',
  'til-signering': 'warning',
  'til-behandling': 'neutral',
  'under-arbeid': 'neutral',
  utkast: 'neutral',
  venter: 'neutral',
  'ikke-startet': 'neutral',
  'ikke-aktuelt': 'neutral',
  senere: 'neutral',
  avslatt: 'danger',
};

export const statusBadge = (status: Status, t: (key: string) => string): BadgeProps => ({
  label: t(`oversikt.status.${status}`),
  color: statusfarge[status],
  variant: 'tinted',
  size: 'sm',
});

/** Dialogporten-status oversatt til stegstatus, slik at alt vises med samme merker. */
export const dialogstatusTilStatus: Partial<Record<DialogStatus, Status>> = {
  [DialogStatus.RequiresAttention]: 'krever-handling',
  [DialogStatus.InProgress]: 'under-arbeid',
  [DialogStatus.Draft]: 'utkast',
  [DialogStatus.Awaiting]: 'til-behandling',
  [DialogStatus.Completed]: 'utfort',
};

/**
 * Status for et steg: dialogens status i Dialogporten når steget har en dialog, ellers stegets egen.
 * «Avslått» har ingen egen status i Dialogporten (vedtaket er en avsluttet dialog), så den vinner.
 */
export const stegstatus = (status: Status, dialogstatus: DialogStatus | undefined): Status =>
  status === 'avslatt' ? status : ((dialogstatus && dialogstatusTilStatus[dialogstatus]) ?? status);

type Tekstverdi = { value?: { value: string; languageCode?: string | null }[] } | null | undefined;

export const tekst = (verdi: Tekstverdi) =>
  verdi?.value?.find((del) => del.languageCode === 'nb')?.value ?? verdi?.value?.[0]?.value ?? '';

export const storForbokstav = (tekst: string) => tekst.charAt(0).toUpperCase() + tekst.slice(1);

/** Grupperer i rekkefølgen elementene kommer. */
export const grupperEtter = <T>(elementer: T[], nokkel: (element: T) => string) => {
  const grupper = new Map<string, T[]>();
  for (const element of elementer) {
    grupper.set(nokkel(element), [...(grupper.get(nokkel(element)) ?? []), element]);
  }
  return grupper;
};

export const formaterDato = (dato: string | null | undefined) =>
  dato ? new Date(dato).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

export const formaterKlokkeslett = (dato: string) =>
  new Date(dato).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

/** Har tidspunktet et klokkeslett (og ikke bare en dato)? */
export const harKlokkeslett = (dato: string) => dato.includes('T');

/**
 * Mockdataene har faste datoer. I demoen later vi derfor som det er denne dagen, slik at
 * nedtellinger og tekster stemmer med hverandre uansett når demoen vises.
 */
export const DEMODATO = '2026-11-26T09:00:00+01:00';

export const erDemo = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mock') === 'true';

/** «Nå» for oversikten: demodatoen i demoen, ellers klokka. */
export const na = () => (erDemo() ? new Date(DEMODATO) : new Date());

const dagstart = (dato: Date) => new Date(dato.getFullYear(), dato.getMonth(), dato.getDate());

/** Hele dager fra i dag til datoen. Negativt når datoen er passert. */
export const dagerTil = (dato: string, fra: Date = na()) =>
  Math.round((dagstart(new Date(dato)).getTime() - dagstart(fra).getTime()) / 86_400_000);

type Oversetter = (key: string, options?: Record<string, unknown>) => string;

/** «2 uker og 3 dager igjen», «i morgen», «gikk ut for 2 dager siden». */
export const nedtelling = (dato: string, t: Oversetter) => {
  const dager = dagerTil(dato);
  if (dager < 0) {
    return t('oversikt.nedtelling.passert', { count: -dager });
  }
  if (dager === 0) {
    return t('oversikt.nedtelling.i_dag');
  }
  if (dager === 1) {
    return t('oversikt.nedtelling.i_morgen');
  }
  if (dager > 60) {
    return t('oversikt.nedtelling.igjen', { tid: t('oversikt.tid.maneder', { count: Math.round(dager / 30.4) }) });
  }
  const uker = Math.floor(dager / 7);
  const rest = dager % 7;
  const deler = [
    uker > 0 ? t('oversikt.tid.uker', { count: uker }) : undefined,
    rest > 0 ? t('oversikt.tid.dager', { count: rest }) : undefined,
  ].filter(Boolean);
  return t('oversikt.nedtelling.igjen', { tid: deler.join(` ${t('oversikt.og')} `) });
};

/** «Frist 24. desember 2026 · 4 uker og 1 dag igjen» */
export const fristtekst = (frist: string, t: Oversetter) =>
  `${t('oversikt.frist')}: ${formaterDato(frist)} (${nedtelling(frist, t)})`;

/** Er saken avgjort, så det ikke er noe å gjøre? Et avslag med klagefrist som ikke er gått ut, er ikke det. */
export const erAvgjort = (status: Status, frist?: string) =>
  status === 'utfort' ||
  status === 'ordnet-automatisk' ||
  status === 'ikke-aktuelt' ||
  (status === 'avslatt' && (!frist || dagerTil(frist) < 0));

const hasterang: Record<Status, number> = {
  'krever-handling': 0,
  'til-signering': 0,
  // Et avslag med klagefrist er like mye en oppgave som det som krever handling: nærmeste frist først.
  avslatt: 0,
  utkast: 2,
  'under-arbeid': 2,
  venter: 3,
  'til-behandling': 3,
  'ikke-startet': 4,
  senere: 5,
  utfort: 6,
  'ordnet-automatisk': 6,
  'ikke-aktuelt': 7,
};

/**
 * Sorterer etter hast: det som krever handling først, med nærmeste frist øverst,
 * og det som er avgjort nederst. Ellers beholdes rekkefølgen fra kilden.
 */
export const sorterEtterHast = <T>(elementer: T[], hent: (element: T) => { status: Status; frist?: string }) =>
  elementer
    .map((element, indeks) => ({ element, indeks, ...hent(element) }))
    .sort((a, b) => {
      const rang = (x: { status: Status; frist?: string }) => (erAvgjort(x.status, x.frist) ? 6 : hasterang[x.status]);
      return rang(a) - rang(b) || (a.frist ?? '9999').localeCompare(b.frist ?? '9999') || a.indeks - b.indeks;
    })
    .map(({ element }) => element);

/** Ikonkategori for en status: ferdig, venter, avslått eller krever handling. */
export const statuskategori = (status: Status) => {
  if (status === 'utfort' || status === 'ordnet-automatisk') return 'ferdig' as const;
  if (status === 'avslatt') return 'avslatt' as const;
  if (status === 'krever-handling' || status === 'til-signering') return 'handling' as const;
  if (status === 'ikke-aktuelt' || status === 'ikke-startet' || status === 'senere') return 'ikke-startet' as const;
  return 'venter' as const;
};

/** Hvem ser elementet, sett fra den innloggede. Brukes av «Vis hvem som ser hva». */
export const synlighetstekst = (synligFor: Rolle[] | undefined, rolle: Rolle, t: (key: string) => string) => {
  if (!synligFor) {
    return t('oversikt.synlighet.alle');
  }
  const andre = synligFor.filter((annen) => annen !== rolle);
  if (andre.length === 0) {
    return t('oversikt.synlighet.bare_deg');
  }
  return andre.map((annen) => t(`oversikt.rolle.${annen}`)).join(', ');
};
