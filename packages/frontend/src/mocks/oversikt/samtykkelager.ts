import type { Samtykke } from '../../../../oversikt-api/src/typer.ts';
import { kildedata } from './kildedata.ts';

// Samtykkene i demoen. De starter med data/samtykker.json, og endringer (gi, trekke tilbake) lagres i
// nettleseren, slik at Min oversikt og demoappene ser det samme. «Nullstill demoen» sletter endringene.
const NOKKEL = 'oversikt-demo-samtykker-v1';

/** Demoen later som det er denne dagen. Samme som DEMODATO i frontend. */
export const DEMO_NA = new Date('2026-11-26T09:00:00+01:00');

export const lesSamtykker = (): Samtykke[] => {
  try {
    const lagret = window.localStorage.getItem(NOKKEL);
    return lagret ? (JSON.parse(lagret) as Samtykke[]) : (kildedata.samtykker ?? []);
  } catch {
    return kildedata.samtykker ?? [];
  }
};

export const lagreSamtykker = (samtykker: Samtykke[]) => {
  window.localStorage.setItem(NOKKEL, JSON.stringify(samtykker));
};

export const nullstillSamtykker = () => {
  window.localStorage.removeItem(NOKKEL);
};

/** Et nytt tidspunkt for «gitt» og «trukket»: demodatoen, med dagens klokkeslett så rekkefølgen blir riktig. */
export const demotidspunkt = () => {
  const na = new Date();
  const tid = new Date(DEMO_NA);
  tid.setHours(na.getHours(), na.getMinutes(), na.getSeconds());
  return tid;
};
