import { HttpResponse, http, passthrough } from 'msw';
import { hentKalender, tilIcs } from '../../../../oversikt-api/src/kalender.ts';
import {
  finnBruker,
  hentOversikt,
  hentSammenhenger,
  hentTilganger,
  hentTjeneste,
  hentTjenestevurdering,
  lagDomenetyper,
} from '../../../../oversikt-api/src/sammenstill.ts';
import {
  giSamtykke,
  hentKlienter,
  hentSamtykker,
  type Klientkontekst,
  trekkSamtykke,
} from '../../../../oversikt-api/src/samtykke.ts';
import type { Samtykkeforesporsel } from '../../../../oversikt-api/src/typer.ts';
import { domeneskjemaer, kildedata, tjenestekatalogKlar } from './kildedata.ts';
import { DEMO_NA, demotidspunkt, lagreSamtykker, lesSamtykker } from './samtykkelager.ts';

// Mock av Oversikt-API (packages/oversikt-api/openapi.yaml). Den innloggede velges med playwrightId,
// slik resten av mockene i Arbeidsflate gjør. Klienten (en annen flate enn Min oversikt) oppgis med
// headeren X-Oversikt-Klient, som står i stedet for client_id i et ekte tilgangstoken.
const BASE = '/api/oversikt/v1';

const innlogget = () => {
  const playwrightId = new URLSearchParams(window.location.search).get('playwrightId');
  return finnBruker(kildedata, playwrightId);
};

const ikkeInnlogget = () =>
  HttpResponse.json({ melding: 'Ingen bruker i Oversikt-mocken for denne playwrightId' }, { status: 401 });

const kontekstFor = (request: Request): Klientkontekst => ({
  klient: request.headers.get('X-Oversikt-Klient') ?? undefined,
  samtykker: lesSamtykker(),
  na: DEMO_NA,
});

const feil = (svar: { status: number; melding: string; kode?: string }) =>
  HttpResponse.json({ melding: svar.melding, ...(svar.kode && { kode: svar.kode }) }, { status: svar.status });

/** GET /kalender og GET /aktorer/{aktorId}/kalender: JSON, eller iCalendar med format=ics eller Accept: text/calendar. */
const kalendersvar = (request: Request, aktorId?: string) => {
  const bruker = innlogget();
  if (!bruker) {
    return ikkeInnlogget();
  }
  const url = new URL(request.url);
  const svar = hentKalender(kildedata, bruker.aktorId, aktorId, {
    fra: url.searchParams.get('fra') ?? undefined,
    til: url.searchParams.get('til') ?? undefined,
    domeneskjemaer,
    kontekst: kontekstFor(request),
  });
  if (svar.status !== 200) {
    return feil(svar);
  }
  const ics =
    url.searchParams.get('format') === 'ics' ||
    (url.searchParams.get('format') !== 'json' && request.headers.get('Accept')?.includes('text/calendar'));
  if (!ics) {
    return HttpResponse.json({ hendelser: svar.hendelser });
  }
  const aktor = aktorId ? kildedata.aktorer.find((kilde) => kilde.aktor.id === aktorId)?.aktor : undefined;
  const filnavn = aktor ? `min-oversikt-${aktor.id.split(':').pop()}.ics` : 'min-oversikt.ics';
  return new HttpResponse(tilIcs(svar.hendelser, aktor ? `Min oversikt – ${aktor.navn}` : 'Min oversikt'), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filnavn}"`,
    },
  });
};

export const oversiktHandlers = [
  // Den åpne tjenestekatalogen hentes fra nettet (se tjenestekatalogKlar i kildedata.ts), ikke fra mocken.
  http.get('https://finnuro.github.io/regel-ide/katalog/*', () => passthrough()),
  // Kommunetjenestene leses rett fra regel-ide sine publiserte filer (src/api/kommune.ts).
  http.get('https://finnuro.github.io/regel-ide/data/kommunetjenester/*', () => passthrough()),
  http.get(`${BASE}/aktorer`, ({ request }) => {
    const bruker = innlogget();
    return bruker ? HttpResponse.json(hentTilganger(kildedata, bruker.aktorId, kontekstFor(request))) : ikkeInnlogget();
  }),
  http.get(`${BASE}/aktorer/:aktorId/oversikt`, ({ params, request }) => {
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    const svar = hentOversikt(
      kildedata,
      bruker.aktorId,
      decodeURIComponent(String(params.aktorId)),
      kontekstFor(request),
    );
    return svar.status === 200 ? HttpResponse.json(svar.oversikt) : feil(svar);
  }),
  http.get(`${BASE}/aktorer/:aktorId/tjenester/:tjenesteId`, async ({ params, request }) => {
    await tjenestekatalogKlar;
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    const svar = hentTjenestevurdering(
      kildedata,
      bruker.aktorId,
      decodeURIComponent(String(params.aktorId)),
      String(params.tjenesteId),
      kontekstFor(request),
    );
    return svar.status === 200 ? HttpResponse.json(svar.vurdering) : feil(svar);
  }),
  http.get(`${BASE}/kalender`, ({ request }) => kalendersvar(request)),
  http.get(`${BASE}/aktorer/:aktorId/kalender`, ({ request, params }) =>
    kalendersvar(request, decodeURIComponent(String(params.aktorId))),
  ),
  http.get(`${BASE}/sammenhenger`, () => {
    const bruker = innlogget();
    return bruker ? HttpResponse.json(hentSammenhenger(kildedata, bruker.aktorId)) : ikkeInnlogget();
  }),
  http.get(`${BASE}/tjenester/:tjenesteId`, async ({ params }) => {
    await tjenestekatalogKlar;
    const tjeneste = hentTjeneste(kildedata, String(params.tjenesteId));
    return tjeneste
      ? HttpResponse.json(tjeneste)
      : HttpResponse.json({ melding: 'Fant ikke tjenesten' }, { status: 404 });
  }),
  http.get(`${BASE}/domener`, () =>
    HttpResponse.json(
      lagDomenetyper(domeneskjemaer, (domene, type) => `${BASE}/skjema/domener/${domene}.schema.json#/$defs/${type}`),
    ),
  ),
  http.get(`${BASE}/klienter`, () => HttpResponse.json(hentKlienter(kildedata))),
  http.get(`${BASE}/samtykker`, ({ request }) => {
    const bruker = innlogget();
    return bruker ? HttpResponse.json(hentSamtykker(kildedata, bruker.aktorId, kontekstFor(request))) : ikkeInnlogget();
  }),
  // Bare Min oversikt kan gi samtykke. En klient som prøver selv, blir avvist.
  http.post(`${BASE}/samtykker`, async ({ request }) => {
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    if (request.headers.get('X-Oversikt-Klient')) {
      return HttpResponse.json({ melding: 'Bare Min oversikt kan gi samtykke' }, { status: 403 });
    }
    const samtykker = lesSamtykker();
    const svar = giSamtykke(kildedata, bruker.aktorId, (await request.json()) as Samtykkeforesporsel, {
      id: `samtykke-${Date.now().toString(36)}`,
      na: demotidspunkt(),
    });
    if (svar.status !== 201) {
      return feil(svar);
    }
    lagreSamtykker([...samtykker, svar.samtykke]);
    return HttpResponse.json(svar.samtykke, { status: 201 });
  }),
  http.delete(`${BASE}/samtykker/:samtykkeId`, ({ params, request }) => {
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    if (request.headers.get('X-Oversikt-Klient')) {
      return HttpResponse.json({ melding: 'Bare Min oversikt kan trekke samtykker' }, { status: 403 });
    }
    const svar = trekkSamtykke(lesSamtykker(), bruker.aktorId, String(params.samtykkeId), demotidspunkt());
    if (svar.status !== 200) {
      return feil(svar);
    }
    lagreSamtykker(svar.samtykker);
    return new HttpResponse(null, { status: 204 });
  }),
];
