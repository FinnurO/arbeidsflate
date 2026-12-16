// Henter den åpne tjenestekatalogen (katalog/koblinger.json sier hvilken) og lagrer et øyeblikksbilde i
// katalog/apen-tjenestekatalog.json, med kilde-URL og tidspunkt. Demoen er statisk og leser øyeblikksbildet.
//
// Kjør: pnpm --filter oversikt-api katalog          (skriver bare når innholdet er endret)
//       pnpm --filter oversikt-api katalog --tving  (skriver alltid, med nytt tidspunkt)
//
// Feiler aldri bygget: svarer ikke katalogen, beholdes det forrige øyeblikksbildet, og skriptet avslutter med 0.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hentKatalogbilde } from '../src/tjenestekatalog.ts';

const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
const kobling = JSON.parse(readFileSync(join(rot, 'katalog/koblinger.json'), 'utf8'));
const fil = join(rot, 'katalog/apen-tjenestekatalog.json');
const tving = process.argv.includes('--tving');
const TIDSAVBRUDD_MS = 15_000;

const hent = (url) =>
  fetch(url, { signal: AbortSignal.timeout(TIDSAVBRUDD_MS), headers: { Accept: 'application/ld+json' } });

try {
  const bilde = await hentKatalogbilde(kobling.katalog, hent);
  const forrige = existsSync(fil) ? JSON.parse(readFileSync(fil, 'utf8')) : undefined;
  const innhold = (b) => JSON.stringify({ kilde: b.kilde, katalog: b.katalog, tjenester: b.tjenester });
  if (!tving && forrige && innhold(forrige) === innhold(bilde)) {
    console.log(`Tjenestekatalogen er uendret siden ${forrige.hentet} (${bilde.tjenester.length} tjenester).`);
  } else {
    writeFileSync(fil, `${JSON.stringify(bilde, null, 2)}\n`);
    console.log(`Lagret ${bilde.tjenester.length} tjenester fra ${bilde.kilde} (hentet ${bilde.hentet}).`);
  }
} catch (feil) {
  const reserve = existsSync(fil)
    ? `bruker øyeblikksbildet fra ${JSON.parse(readFileSync(fil, 'utf8')).hentet}`
    : 'ingen øyeblikksbilde finnes';
  console.warn(`Kunne ikke hente tjenestekatalogen (${feil.message}); ${reserve}.`);
}
