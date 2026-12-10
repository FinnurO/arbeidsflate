import { HttpResponse } from 'msw';
import { finnBruker } from '../../../../oversikt-api/src/sammenstill.ts';
import { samtykkestatus } from '../../../../oversikt-api/src/samtykke.ts';
import type { Kalenderhendelse } from '../../../../oversikt-api/src/typer.ts';
import { kildedata } from '../oversikt/kildedata.ts';
import { DEMO_NA, lesSamtykker } from '../oversikt/samtykkelager.ts';

// Private kilder deler hendelser med Min oversikt bare når den innloggede har gitt et samtykke med retning inn.
// Hendelsene vises bare for den innloggede og lagres ikke i Min oversikt.

export const innloggetAktor = () =>
  finnBruker(kildedata, new URLSearchParams(window.location.search).get('playwrightId'))?.aktorId;

export const harDelingssamtykke = (klient: string, aktor: string) =>
  lesSamtykker().some(
    (samtykke) =>
      samtykke.retning === 'inn' &&
      samtykke.klient === klient &&
      samtykke.gittAv === aktor &&
      samtykkestatus(samtykke, DEMO_NA) === 'aktiv',
  );

/** Svaret på GET /api/<klient>/v1/deling/hendelser. */
export const delingssvar = (klient: string, hendelser: (aktor: string) => Kalenderhendelse[]) => {
  const aktor = innloggetAktor();
  if (!aktor) {
    return HttpResponse.json({ melding: 'Ikke innlogget' }, { status: 401 });
  }
  if (!harDelingssamtykke(klient, aktor)) {
    return HttpResponse.json(
      { melding: 'Du har ikke valgt å vise disse i Min oversikt', kode: 'mangler-samtykke' },
      { status: 403 },
    );
  }
  return HttpResponse.json({ hendelser: hendelser(aktor) });
};
