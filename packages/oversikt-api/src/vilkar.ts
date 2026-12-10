import type { Utfall, Vilkar } from './typer.ts';

type Svar = Vilkar['oppfylt'];

/** Vilkårene gruppert: hvert vilkår for seg, og alternativer med samme `alternativ` sammen. */
export const vilkarsgrupper = (vilkar: Vilkar[]): Vilkar[][] => {
  const grupper = new Map<string, Vilkar[]>();
  for (const [indeks, ett] of vilkar.entries()) {
    const nokkel = ett.alternativ ?? `#${indeks}`;
    grupper.set(nokkel, [...(grupper.get(nokkel) ?? []), ett]);
  }
  return [...grupper.values()];
};

/** Svaret for en gruppe: ja når ett alternativ holder, nei når ingen gjør det, ellers ukjent. */
export const gruppesvar = (gruppe: Vilkar[]): Svar => {
  const svar = gruppe.map((ett) => ett.oppfylt);
  return svar.includes('ja') ? 'ja' : svar.every((ett) => ett === 'nei') ? 'nei' : 'ukjent';
};

/** Utfallet vilkårene gir: ett «nei» gir ikke-oppfylt, ellers gir ett «ukjent» kanskje. */
export const utfallAvVilkar = (vilkar: Vilkar[]): Utfall => {
  const svar = vilkarsgrupper(vilkar).map(gruppesvar);
  return svar.includes('nei') ? 'ikke-oppfylt' : svar.includes('ukjent') ? 'kanskje' : 'oppfylt';
};
