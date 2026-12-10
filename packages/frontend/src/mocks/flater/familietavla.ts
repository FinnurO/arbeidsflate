import { HttpResponse, http } from 'msw';
import data from '../../../../oversikt-api/data/privat/familietavla.json';
import {
  type Familiedata,
  forekomster,
  type Privatavtale,
  tilKalenderhendelse,
} from '../../flater/familietavla/avtaler.ts';
import { delingssvar, innloggetAktor } from './deling.ts';

// Mock av Familietavlas eget API. Avtalene er appens egne data og har ingenting med Oversikt-API-et å gjøre.
// Avtaler brukeren legger til, lagres i nettleseren.
const BASE = '/api/familietavla/v1';
const NOKKEL = 'familietavla-demo-avtaler-v1';

const familiedata: Familiedata = { familie: data.familie, koblinger: data.koblinger };
const demoavtaler = data.avtaler as Privatavtale[];

const lesEgne = (): Privatavtale[] => {
  try {
    return JSON.parse(window.localStorage.getItem(NOKKEL) ?? '[]') as Privatavtale[];
  } catch {
    return [];
  }
};

const lagreEgne = (avtaler: Privatavtale[]) => window.localStorage.setItem(NOKKEL, JSON.stringify(avtaler));

const alleForekomster = (aktor: string) =>
  [...demoavtaler, ...lesEgne()]
    .flatMap((avtale) => forekomster(avtale, familiedata.familie, aktor))
    .sort((a, b) => a.start.localeCompare(b.start));

const ikkeInnlogget = () => HttpResponse.json({ melding: 'Ikke innlogget' }, { status: 401 });

const erDato = (verdi: unknown) => typeof verdi === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(verdi);
const erKlokke = (verdi: unknown) => typeof verdi === 'string' && /^\d{2}:\d{2}$/.test(verdi);

export const handlers = [
  /** Familien og de offentlige aktørene appen kan koble til. */
  http.get(`${BASE}/familie`, () => (innloggetAktor() ? HttpResponse.json(familiedata) : ikkeInnlogget())),

  /** Familiens egne avtaler, som enkeltforekomster. */
  http.get(`${BASE}/avtaler`, () => {
    const aktor = innloggetAktor();
    return aktor ? HttpResponse.json({ avtaler: alleForekomster(aktor) }) : ikkeInnlogget();
  }),

  /** Ny avtale. Lagres i nettleseren. */
  http.post(`${BASE}/avtaler`, async ({ request }) => {
    if (!innloggetAktor()) {
      return ikkeInnlogget();
    }
    const ny = (await request.json()) as Partial<Privatavtale>;
    const gyldig =
      typeof ny.tittel === 'string' &&
      ny.tittel.trim() !== '' &&
      erDato(ny.dato) &&
      Array.isArray(ny.gjelder) &&
      ny.gjelder.length > 0 &&
      (ny.fra === undefined || erKlokke(ny.fra)) &&
      (ny.til === undefined || erKlokke(ny.til));
    if (!gyldig) {
      return HttpResponse.json({ melding: 'Avtalen mangler tittel, dato eller hvem den gjelder' }, { status: 400 });
    }
    const avtale: Privatavtale = {
      id: `egen-${Date.now()}`,
      tittel: ny.tittel?.trim() ?? '',
      kategori: ny.kategori ?? 'privat',
      gjelder: ny.gjelder ?? [],
      dato: ny.dato,
      fra: ny.fra,
      til: ny.til,
      sted: ny.sted?.trim() || undefined,
      egen: true,
    };
    lagreEgne([...lesEgne(), avtale]);
    return HttpResponse.json(avtale, { status: 201 });
  }),

  /** Sletter en avtale brukeren har lagt til selv. Demoavtalene kan ikke slettes. */
  http.delete(`${BASE}/avtaler/:id`, ({ params }) => {
    if (!innloggetAktor()) {
      return ikkeInnlogget();
    }
    const egne = lesEgne();
    if (!egne.some((avtale) => avtale.id === params.id)) {
      return HttpResponse.json({ melding: 'Fant ikke avtalen' }, { status: 404 });
    }
    lagreEgne(egne.filter((avtale) => avtale.id !== params.id));
    return new HttpResponse(null, { status: 204 });
  }),

  /** Det Min oversikt henter når brukeren har valgt å vise familieavtalene der (samtykke med retning inn). */
  http.get(`${BASE}/deling/hendelser`, () =>
    delingssvar('familietavla', (aktor) => alleForekomster(aktor).map(tilKalenderhendelse)),
  ),
];
