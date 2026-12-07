import { HttpResponse, http } from 'msw';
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
import { domeneskjemaer, kildedata } from './kildedata.ts';

// Mock av Oversikt-API (packages/oversikt-api/openapi.yaml). Den innloggede velges med playwrightId,
// slik resten av mockene i Arbeidsflate gjør.
const BASE = '/api/oversikt/v1';

const innlogget = () => {
  const playwrightId = new URLSearchParams(window.location.search).get('playwrightId');
  return finnBruker(kildedata, playwrightId);
};

const ikkeInnlogget = () =>
  HttpResponse.json({ melding: 'Ingen bruker i Oversikt-mocken for denne playwrightId' }, { status: 401 });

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
  });
  if (svar.status !== 200) {
    return HttpResponse.json({ melding: svar.melding }, { status: svar.status });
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
  http.get(`${BASE}/aktorer`, () => {
    const bruker = innlogget();
    return bruker ? HttpResponse.json(hentTilganger(kildedata, bruker.aktorId)) : ikkeInnlogget();
  }),
  http.get(`${BASE}/aktorer/:aktorId/oversikt`, ({ params }) => {
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    const svar = hentOversikt(kildedata, bruker.aktorId, decodeURIComponent(String(params.aktorId)));
    return svar.status === 200
      ? HttpResponse.json(svar.oversikt)
      : HttpResponse.json({ melding: svar.melding }, { status: svar.status });
  }),
  http.get(`${BASE}/aktorer/:aktorId/tjenester/:tjenesteId`, ({ params }) => {
    const bruker = innlogget();
    if (!bruker) {
      return ikkeInnlogget();
    }
    const svar = hentTjenestevurdering(
      kildedata,
      bruker.aktorId,
      decodeURIComponent(String(params.aktorId)),
      String(params.tjenesteId),
    );
    return svar.status === 200
      ? HttpResponse.json(svar.vurdering)
      : HttpResponse.json({ melding: svar.melding }, { status: svar.status });
  }),
  http.get(`${BASE}/kalender`, ({ request }) => kalendersvar(request)),
  http.get(`${BASE}/aktorer/:aktorId/kalender`, ({ request, params }) =>
    kalendersvar(request, decodeURIComponent(String(params.aktorId))),
  ),
  http.get(`${BASE}/sammenhenger`, () => {
    const bruker = innlogget();
    return bruker ? HttpResponse.json(hentSammenhenger(kildedata, bruker.aktorId)) : ikkeInnlogget();
  }),
  http.get(`${BASE}/tjenester/:tjenesteId`, ({ params }) => {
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
];
