# Oversikt-API

Felles API for «Min oversikt»-dashbordene i Arbeidsflate: ett dashbord for alle livssituasjoner, der
innholdet kommer fra én domeneuavhengig kontrakt. Status: konsept med mockdata.

- **Guide** med begreper, flyt, eksempler og hvordan man legger til et domene: [`docs/guide.md`](docs/guide.md)
- **Referanse** med alle felt og eksempelsvar for Nora og Amir: https://finnuro.github.io/arbeidsflate/api/
  (lages lokalt med `pnpm --filter oversikt-api docs`)
- **Andre flater og samtykke:** offentlige flater med hjemmel, private med samtykke, i
  [`docs/arkitektur.md`](docs/arkitektur.md#andre-arbeidsflater-og-samtykke) og
  [`docs/kilder-samhandling.md`](docs/kilder-samhandling.md). Demoappene ligger på https://finnuro.github.io/arbeidsflate/flater

## Innhold

| Sti | Hva |
|---|---|
| `openapi.yaml` | Kontrakten (OpenAPI 3.1), base `/api/oversikt/v1` |
| `schemas/kjerne.schema.json` | Kjernetypene: aktør, tilgang med hjemmel, livssituasjon/fase/steg, opplysning med kilde, tjenesteforslag, sammenheng |
| `schemas/domener/*.schema.json` | Én fil per domene (skole, virksomhet, dødsbo). Hver `$defs`-oppføring er én opplysningstype |
| `schemas/kildedata.schema.json` | Formatet til filene i `data/` |
| `data/` | Mockdata for familien Rahimi Berg |
| `katalog/apen-tjenestekatalog.json` | Øyeblikksbilde av den åpne tjenestekatalogen fra regel-ide (CPSV-AP-NO, NLOD 2.0), med kilde-URL og tidspunkt |
| `katalog/koblinger.json` | Hvilken katalog som leses, og lokale id-er for katalogtjenester som hadde en annen id her |
| `src/tjenestekatalog.ts` | Adapteren: henter katalogen og gjør hver `cpsv:PublicService` om til en `Tjeneste` |
| `katalog/kommune.json` | Hvilke kommunale mastertjenester fra regel-ide som er aktuelle for familien, eksempelkommunen for Lykke kommune og koblingen til tjenestene her |
| `src/kommunetjenester.ts` | Adapteren for kommunetjenestene: leser `oversikt.json` og `kommuner/<nr>.json` fra https://finnuro.github.io/regel-ide/data/kommunetjenester/ (NLOD 2.0) uten å kopiere dem |
| `src/sammenstill.ts` | Setter sammen API-svarene og filtrerer etter den innloggedes rolle |
| `scripts/validate.mjs` | Validerer kontrakt, data og alle API-svar mocken kan gi |
| `scripts/hent-tjenestekatalog.mjs` | Henter katalogen og oppdaterer øyeblikksbildet |
| `test/` | Tester for adapteren, med et utdrag av katalogen i `test/fikstur/` |
| `editor/`, `scripts/editor-server.mjs` | Redigeringsapp for mockdataene |
| `scripts/bundle.mjs`, `docs/referanse.html` | Samler kontrakten med skjemaer og eksempelsvar til `dist/` for referansen |
| `docs/guide.md` | Forklaring av API-et |

## Prinsipper

- **Kjernen kjenner ikke domenene.** En `Opplysning` har visningsfelt (tittel, hovedverdi, beskrivelse, merknad,
  kilde med hentet-tidspunkt) som er nok til å tegne et kort, og `domene` + `data` for detaljene.
- **Nytt domene = ny skjemafil.** Legg en fil i `schemas/domener/`. `GET /domener` og redigeringsappen finner
  typene automatisk. Kjernen og dashbordet endres ikke.
- **Oppgaver og meldinger er dialoger i Dialogporten.** Oversikt-API peker bare til dem (`dialogId`) og knytter
  dem til livssituasjon og steg. Tittel, status og frist hentes fra Dialogporten.
- **Rollen styrer hva som vises.** `synligFor` på steg, opplysninger, tjenesteforslag og dialogreferanser angir
  hvilke roller som ser elementet. Mangler feltet, ser alle med tilgang det. Slik ser Amir helsesamtalen, mens
  foresatte ikke gjør det.
- **Aktør-id er party-URN** som i Altinn, så aktørvelgeren i Arbeidsflate og oversikten henger sammen.
- **Tekst kan tilpasses rollen.** `Opplysning.rolletekster` gir for eksempel enklere tekst når barnet selv ser
  kortet. Tjenesten bytter inn teksten og fjerner feltet i svaret.
- **Det personlige ligger i aktørens oversikt, ikke i katalogen.** `GET /aktorer/{id}/tjenester/{tjenesteId}`
  gir tjenesten vurdert for aktøren: status, hva som allerede er kjent (med kilde) og hva som må gjøres.
- **Oversikten sier også hva den ikke vet.** `kildestatus` viser kilder som ikke svarte, `lagresTil` når
  opplysningene slettes, og `involverte` andre parter (for eksempel medarvinger som må signere).

## Kjøre

Fra rotmappen i repoet (pnpm via `corepack pnpm` hvis pnpm ikke er på PATH):

- Validere: `pnpm --filter oversikt-api validate`
- Teste adapteren for tjenestekatalogen: `pnpm --filter oversikt-api test`
- Hente tjenestekatalogen på nytt: `pnpm --filter oversikt-api katalog` (skriver bare når innholdet er endret;
  `--tving` skriver alltid). Svarer ikke katalogen, beholdes det forrige øyeblikksbildet, og kommandoen feiler ikke.
- Redigeringsapp: `pnpm --filter oversikt-api editor`, åpne http://127.0.0.1:5391
- Dashbordene: `pnpm --filter frontend dev`, åpne `/?mock=true&playwrightId=rahimi-berg` (Nora) eller
  `/?mock=true&playwrightId=rahimi-berg-amir` (Amir), og velg «Min oversikt» i menyen. Gå inn via forsiden;
  direkte lasting av en underside med mock kan gi blank side.

Arbeidsflate-mocken leser `data/` direkte (`packages/frontend/src/mocks/oversikt`), også profil, parties og
dialoger for de to mockhistoriene. Endringer i redigeringsappen vises etter at siden lastes på nytt.

## Tjenestene: åpen tjenestekatalog og lokale oppføringer

Tjenestene kommer fra to steder:

1. **Den åpne tjenestekatalogen fra regel-ide**
   (https://finnuro.github.io/regel-ide/katalog/tjenester/catalog.jsonld, CPSV-AP-NO 1.2 med utvidelsen
   `ri:`, lisens NLOD 2.0). `src/tjenestekatalog.ts` mapper navn, beskrivelse, ansvarlig og klageinstans med
   hjemmel, hjemmel med Lovdata-lenke, ELI og eId, vilkår med hjemmel, søke- og klagekanaler, kontaktpunkt og
   kjente hull. Bare tekst fra katalogen brukes. `katalogUri` er katalogens URI, uendret, og `opphav` sier hvilken
   katalog, lisens, versjon og når den ble hentet.
2. **`data/tjenester.json`**, skrevet for hånd. De får `opphav.type: "lokal"` og merkes som lokale på siden.

Har en håndskrevet oppføring samme id som en katalogtjeneste, vinner katalogen. Validatoren feiler hvis
`tjenester.json` fortsatt har en oppføring katalogen dekker.

Dataflyten: `pnpm --filter oversikt-api katalog` henter katalogfila og alle tjenestefilene den lister, og lagrer dem
uendret i `katalog/apen-tjenestekatalog.json`. Validatoren, referansen og mocken i Arbeidsflate mapper
øyeblikksbildet og slår det sammen med de håndskrevne. Pages-bygget (`build:pages`) henter katalogen først. I
Pages-bygget prøver mocken i tillegg å hente katalogen direkte når siden lastes, og bruker øyeblikksbildet hvis den
ikke svarer innen fire sekunder. Lokalt kan det slås på med `?katalog=direkte` og av med `?katalog=bilde`.

## GitHub Pages

`pnpm --filter frontend build:pages` lager et statisk mock-bygg (`vite build --mode pages`,
`packages/frontend/vite/pagesStaticMock.ts`): MSW er alltid på, appen ligger under `/<repo>/`, Nora er valgt
når adressen ikke sier noe annet, og `404.html` gjør at direkte lenker til undersider virker. Vanlige bygg
påvirkes ikke.

Publisering skjer med arbeidsflyten `.github/workflows/pages-oversikt.yml`, som bare kjøres manuelt. Slå først på
GitHub Pages i repoinnstillingene med kilde «GitHub Actions». Demoen blir da offentlig tilgjengelig, med de
oppdiktede dataene i `data/`. Bytt bruker med `?playwrightId=rahimi-berg-amir`.

## Kjente hull

- Tjenestekatalogen i Felles datakatalog har i dag ingen livshendelser, krav, resultater eller relasjoner mellom
  tjenester. Tjenesteinnholdet her er derfor modellert for hånd, og `katalogdekning` viser hva som mangler. Unntaket
  er de tolv rettighetene for familier med alvorlig sykt barn, som kommer fra den åpne tjenestekatalogen (over).
- Skjema-id-ene bruker `https://oversikt.local/…`, som ikke er et ekte navnerom.
- Ingen skriveoperasjoner (samtykke, deling av oppgaver); handlingene er lenker eller plassholdere.
