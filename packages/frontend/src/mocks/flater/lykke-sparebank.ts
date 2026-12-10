import { HttpResponse, http } from 'msw';
import data from '../../../../oversikt-api/data/privat/lykke-sparebank.json';
import { type Bankoversikt, milepaelerSomHendelser } from '../../flater/lykke-sparebank/bankdata.ts';
import { delingssvar, innloggetAktor } from './deling.ts';

// Mock av Lykke Sparebanks eget API. Kontoene, byggelånet og milepælene er bankens egne data.
const BASE = '/api/lykke-sparebank/v1';

const bankdata = data as unknown as Bankoversikt;

export const handlers = [
  /** Bankens egne data for den innloggede. */
  http.get(`${BASE}/oversikt`, () =>
    innloggetAktor() ? HttpResponse.json(bankdata) : HttpResponse.json({ melding: 'Ikke innlogget' }, { status: 401 }),
  ),

  /** Det Min oversikt henter når brukeren har valgt å vise bankens milepæler der (samtykke med retning inn). */
  http.get(`${BASE}/deling/hendelser`, () =>
    delingssvar('lykke-sparebank', (aktor) => milepaelerSomHendelser(bankdata, aktor)),
  ),
];
