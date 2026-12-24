# Arkitektur og byggeklosser

Min oversikt er ikke en ny portal. Det er en sammenstilling av byggeklosser som stort sett finnes allerede: registre
som vet hvem du kan handle for, kataloger som beskriver tjenester og opplysninger, fagsystemer som vet status, og
Dialogporten som bærer oppgaver og meldinger. Det nye er et API som setter dem sammen rundt en livssituasjon, og
et dashbord som viser det.

Denne siden forklarer lagene, byggeklossene og standardene, hvordan løsningen utvides, og hva som mangler for at
den skal virke i virkeligheten. Se [familien](familien.md) for hvem demoen handler om, og [API-guiden](guide.md) for
detaljene i kontrakten.

## Lagene

```mermaid
flowchart TB
  F["<b>Flater</b><br/>Arbeidsflate med Designsystemet<br/>andre flater: Helsenorge, nav.no, kommunens app"]
  O["<b>Oversikt-API</b><br/>sammenstilling · synlighet · tjenestevurdering"]
  B["<b>Felles byggeklosser</b><br/>ID-porten og Maskinporten · Altinn Autorisasjon<br/>Dialogporten · Felles datakatalog · livshendelser"]
  K["<b>Kilder</b><br/>Folkeregisteret · Enhetsregisteret · grunnboken · a-ordningen<br/>Nav · kommunen · sykehuset · skolen · tingretten"]
  F --> O
  O --> B
  O --> K
  F -. dialoger .-> B
  K -. oppgaver og meldinger .-> B
```

Pilene viser hvem som spør hvem. Arbeidsflate henter også dialogene direkte fra Dialogporten, og fagsystemene
legger oppgaver og meldinger dit.

1. **Kilder** eier opplysningene og statusen. De endres ikke for å passe oversikten, men eksponerer det de har
   gjennom API-er som er beskrevet i Felles datakatalog.
2. **Felles byggeklosser** sier hvem du er, hvem du kan handle for, hvilke tjenester som finnes og hva
   opplysningene betyr. De er nasjonale og brukes av alle.
3. **Oversikt-API** setter dette sammen for én aktør og én rolle, og fjerner det rollen ikke skal se, før svaret
   forlater tjenesten.
4. **Flater** viser svaret. Arbeidsflate er én, men kontrakten er laget for at andre også kan bruke den.

## Byggeklossene

| Byggekloss | Hva den gjør i oversikten | Standard eller spesifikasjon | I demoen |
|---|---|---|---|
| ID-porten | Logger inn personen | OpenID Connect | Mock (`playwrightId`) |
| Maskinporten | Gir Oversikt-API tilgang til kildene | OAuth 2.0 | Ikke med |
| Altinn Autorisasjon | Hvem du kan handle for, og med hvilken rolle | Tilgangspakker, roller, fullmakter | `tilganger.json` |
| Folkeregisteret | Foreldreansvar, sivilstand, dødsfall, adresse | Folkeregisterets API | Opplysninger i dataene |
| Enhetsregisteret | Roller i virksomheter | Enhetsregisterets API | `virksomhet.roller` |
| Helsenorge fullmakter | Fullmakt til timeavtaler, ikke journal | Helsenorges fullmaktsmodell | Merknad hos Parvin |
| Samtykke | Deling som ikke har hjemmel, f.eks. til skolen | Altinn samtykke | `krevesSamtykke` |
| Dialogporten | Oppgaver, meldinger, vedtak og frister | Dialogportens API | `dialoger.json` |
| Tjenestekatalogen | Hvilke tjenester som finnes, og hvem som har ansvar | CPSV-AP-NO | `tjenester.json` |
| Begrepskatalogen | Hva «pleiepenger», «avlastning» og «fullmektig» betyr | SKOS-AP-NO-Begrep | Ikke med |
| Informasjonsmodellkatalogen | Hva en opplysning inneholder | ModellDCAT-AP-NO | `schemas/domener` |
| Datasettkatalogen og API-katalogen | Hvor opplysningene finnes og hvordan de hentes | DCAT-AP-NO | `Kilde` på hver opplysning |
| Livshendelser | Felles navn på livssituasjonene | data.norge.no/vocabulary/life-event-type | `Livssituasjon.type` |
| Oversikt-API | Sammenstilling, synlighet og vurdering | OpenAPI 3.1 og JSON Schema 2020-12 | `openapi.yaml`, MSW |
| Arbeidsflate | Flaten der oversikten vises | React, Altinn-komponenter | Denne forken |
| Designsystemet | Komponenter og uttrykk | designsystemet.no | Via Altinn-komponentene |

### Felles datakatalog i mer detalj

Felles datakatalog er det som gjør løsningen generell. Uten den må hver livssituasjon modelleres for hånd. Med den
kan oversikten finne tjenestene, forstå opplysningene og vite hvor de hentes.

```mermaid
flowchart LR
  LH["Livshendelse<br/>«Alvorlig sykt barn»"]
  T["Tjeneste<br/>CPSV-AP-NO<br/>«Pleiepenger»"]
  K["Krav<br/>cv:holdsRequirement"]
  R["Resultat<br/>cpsvno:hasOutputType"]
  B["Begrep<br/>SKOS-AP-NO<br/>«legeerklæring»"]
  IM["Informasjonsmodell<br/>ModellDCAT-AP-NO<br/>helse.legeerklaering"]
  DS["Datasett og API<br/>DCAT-AP-NO"]
  V["Virksomhet<br/>cv:hasCompetentAuthority"]

  T -- cv:isGroupedBy --> LH
  T --> K
  T --> R
  T --> V
  K -- bruker --> B
  IM -- definerer --> B
  DS -- følger --> IM
  T -- relatert tjeneste --> T
```

| Katalog | Spørsmål den svarer på | Brukes til |
|---|---|---|
| Tjenester (CPSV-AP-NO) | Hvilke tjenester hører til livssituasjonen, hvem har rett, hva får du, hva henger sammen | Steg, tjenesteforslag, tjenestesiden |
| Begreper (SKOS-AP-NO) | Hva betyr ordene | Forklaringer og felles språk mellom etatene |
| Informasjonsmodeller (ModellDCAT-AP-NO) | Hva inneholder en opplysning | Domeneskjemaene i `schemas/domener` |
| Datasett og API (DCAT-AP-NO) | Hvem har opplysningen og hvordan hentes den | `Kilde` og kildestatus |
| Livshendelser (vokabular) | Hva heter situasjonen | `Livssituasjon.type` |

**Status i dag.** Tjenestekatalogen har rundt 1 460 offentlige tjenester, men ingen av dem er knyttet til en
livshendelse. Krav, resultater og relasjoner mellom tjenester er sjelden fylt ut. Tjenestesiden i demoen viser dette
felt for felt i `katalogdekning`:

| Det tjenestesiden viser | Felt i CPSV-AP-NO | Finnes i katalogen |
|---|---|---|
| Navn og beskrivelse | `dct:title`, `dct:description` | ja |
| Ansvarlig virksomhet | `cv:hasCompetentAuthority` | ja |
| Regelverk | `cpsv:follows`, `cv:hasLegalResource` | sjelden |
| Hvem har rett | `cv:holdsRequirement` | nei |
| Hva du får | `cpsvno:hasOutputType` | nei |
| Henger sammen med | `cv:relatedService`, `dct:requires` | nei |
| Livssituasjonen | `cv:isGroupedBy` → `cv:LifeEvent` | nei |
| Kontaktinformasjon | `cv:contactPoint` | nei |
| Dette vet vi allerede | fra kildene, med hjemmel | utenfor katalogen |
| Status for deg | fra saksbehandlingen | utenfor katalogen |

De to siste radene hører ikke hjemme i en katalog. De kommer fra kildene, og er grunnen til at Oversikt-API trengs i
tillegg til katalogen.

## Slik flyter et kall

```mermaid
sequenceDiagram
  actor Nora
  participant AF as Arbeidsflate
  participant OA as Oversikt-API
  participant Aut as Altinn Autorisasjon
  participant FDK as Felles datakatalog
  participant K as Kilder
  participant DP as Dialogporten

  Nora->>AF: Åpner Min oversikt
  AF->>OA: GET /aktorer
  OA->>Aut: Hvem kan Nora handle for?
  Aut-->>OA: Amir og Lea (foresatt), Parvin (fullmektig), ...
  OA-->>AF: Aktører med rolle og hjemmel
  Nora->>AF: Velger Parvin
  AF->>OA: GET /aktorer/parvin/oversikt
  OA->>FDK: Tjenester for «Hjelp i hverdagen»
  OA->>K: Pensjon, vedtak, timeavtaler, legemidler
  K-->>OA: Opplysninger med kilde
  OA->>OA: Fjern det fullmektig ikke skal se
  OA-->>AF: Livssituasjoner, steg, opplysninger, dialogId-er
  AF->>DP: Hent dialogene
  DP-->>AF: Vurderingsbesøk, trygghetsalarm, ...
```

Oversikt-API henter ikke dialogene selv. Den peker på dem med `dialogId`, og Arbeidsflate henter dem fra
Dialogporten som før. Da blir det ikke to steder å lese den samme meldingen.

## Kjernen og domenene

Kontrakten har en kjerne som ikke vet noe om skole, helse eller dødsbo, og domener med opplysningstypene.

```mermaid
flowchart LR
  subgraph kjerne["Kjernen (kjerne.schema.json)"]
    Tilgang --> Aktor
    Tilgang --> Hjemmel
    Oversikt --> Livssituasjon --> Fase --> Steg
    Oversikt --> Opplysning
    Oversikt --> Tjenesteforslag
    Oversikt --> Dialogreferanse
    Oversikt --> Involvert
    Steg --> Handling
    Opplysning --> Kilde
  end
  subgraph domener["Domener (schemas/domener)"]
    skole
    virksomhet
    dodsbo
    helse
    pensjon
  end
  Opplysning -- "domene + data" --> domener
```

| Kjernetype | Svarer til | Kommer fra |
|---|---|---|
| `Aktor` | Party i Altinn, person eller enhet | Folkeregisteret, Enhetsregisteret |
| `Tilgang`, `Rolle`, `Hjemmel` | Rolle, tilgangspakke eller fullmakt | Altinn Autorisasjon, Helsenorge |
| `Livssituasjon` | `cv:LifeEvent` | Livshendelsesvokabularet og tjenestekatalogen |
| `Steg` | En tjeneste i livssituasjonen, med status for aktøren | Tjenestekatalogen og fagsystemet |
| `Tjeneste` | `cpsv:PublicService` | Tjenestekatalogen |
| `Tjenestevurdering` | `cv:holdsRequirement` vurdert mot aktøren | Fagsystemet eller regler som kode |
| `Kjentopplysning` | Opplysning som gjenbrukes, «once only» | Kildene, med hjemmel |
| `Opplysning` | Et utsnitt av et datasett | Kilden, beskrevet med DCAT-AP-NO |
| `Opplysning.domene` | En klasse i en informasjonsmodell | ModellDCAT-AP-NO |
| `Kilde` | `dct:publisher` på datasettet | Datasettkatalogen |
| `Dialogreferanse` | En dialog | Dialogporten |
| `Sammenheng` | Relasjon mellom aktører og saker | Utledes av Oversikt-API |

## Slik utvides løsningen

Det meste skjer i data, ikke i kode. Bestemoren Parvin er et eksempel: hun ble lagt til med én ny rolle, ett nytt
domene og to nye opplysningstyper i helse. Dashbordet ble ikke endret.

| Vil du legge til | Endre | Kode i dashbordet |
|---|---|---|
| En ny aktør | En fil i `data/aktorer` og en tilgang | Nei |
| En ny livssituasjon | Faser og steg i aktørens data | Nei |
| En ny tjeneste | En oppføring i tjenestekatalogen | Nei |
| En ny opplysningstype | En `$defs`-oppføring i et domeneskjema | Nei |
| Et nytt domene | En ny fil i `schemas/domener` | Nei |
| En ny rolle | Én verdi i `Rolle` og én tekst i oversettelsene | Nei |
| En ny kilde | En adapter i Oversikt-API som gir `Opplysning` med `Kilde` | Nei |
| En ny flate | Les det samme API-et | Ny flate |

```mermaid
flowchart LR
  A["Ny livssituasjon<br/>f.eks. «Flytte»"] --> B["Finn tjenestene<br/>i tjenestekatalogen"]
  B --> C["Finnes opplysnings-<br/>typene i et domene?"]
  C -- ja --> E["Skriv steg og<br/>opplysninger"]
  C -- nei --> D["Lag domeneskjema<br/>fra informasjonsmodellen"]
  D --> E
  E --> F["pnpm validate"]
  F --> G["Vises i dashbordet"]
```

`pnpm --filter oversikt-api validate` sjekker at kontrakten, dataene, domenetypene, kryssreferansene og alle
API-svarene stemmer. Redigeringsappen og API-referansen finner nye domener selv.

## Andre arbeidsflater og samtykke

Min oversikt er én flate av mange. Familien møter det offentlige på Helsenorge, hos Nav og i kommunen, og bruker
private tjenester som banken, regnskapsprogrammet og en familiekalender. Alle kan hente fra det samme API-et, men
hver av dem ser bare sitt utsnitt. Under [/flater](https://finnuro.github.io/arbeidsflate/flater) ligger åtte små demoapper som viser hvordan.

| Flate | Type | Grunnlag | Ser | Finnes i dag |
|---|---|---|---|---|
| Helseportalen | Offentlig | Hjemmel | Timer, behandlingsforløp og helseopplysninger | [Helsenorge](https://www.helsenorge.no/) |
| Nav | Offentlig | Hjemmel | Egne saker, ytelser og pensjon | [Min side på nav.no](https://www.nav.no/minside) |
| Lykke kommune | Offentlig | Hjemmel | Kommunale vedtak, skole, TT-kort og bolig | [Min kommune fra KS](https://min.kommune.no/) |
| Familietavla | Privat | Samtykke | Datoer fra det offentlige, og deler private avtaler tilbake | [Spond](https://www.spond.com/no/), delte kalendere |
| Lykke Sparebank | Privat | Samtykke | Bedriften og ombyggingen av huset | [DNB: Start aksjeselskap](https://www.dnb.no/starte-as) |
| Bokført | Privat | Samtykke | Frister og oppgaver for bedriften | [Wenche](https://wenche.cloud/), [Fiken](https://fiken.no/), [Tripletex](https://www.tripletex.no/) |
| Følgesvenn | Privat | Samtykke | Det Lea har rett til som alvorlig sykt barn | [Coord](https://coord.no/), [Løvemammaene](https://lovemammaene.no/rettigheter/) |
| Etterpå | Privat | Samtykke | Dødsboet og oppgjøret | [Etterlatt fra Kodebakeriet](https://kodebakeriet.no/) |

Hva hver av dem gjør i dag, og hva skissen legger til, står i [kildegrunnlaget](kilder-samhandling.md#hver-demoapp-og-det-som-finnes-i-dag).

### Offentlige flater: hjemmel og omfang

En offentlig flate er registrert som klient med en hjemmel og et fast **omfang**: hvilke livssituasjoner,
opplysningsdomener og ansvarlige den får se. Nav får stegene der Nav er ansvarlig og opplysningene om ytelser og
pensjon, men ikke skolen eller timene på sykehuset. Klienten sender `X-Oversikt-Klient` (i virkeligheten `client_id`
i tokenet), og API-et avgrenser svaret før det sendes. Sammenhengene mellom livssituasjonene deles aldri med
klienter, fordi de sier mer om familien enn hver kilde gjør alene.

### Private flater: samtykke gitt i Min oversikt

En privat flate får ingenting før brukeren har samtykket. Uten samtykke svarer API-et 403 med koden
`mangler-samtykke`, og flaten sender brukeren til Min oversikt. Der står hva som deles, hvorfor, hvor lenge og på
vegne av hvem, og samtykket gis eller trekkes tilbake der, aldri i den private flaten selv. Et samtykke kan aldri gi
mer enn brukeren selv har tilgang til, og det utløper av seg selv. Under «Deling og samtykke» ser brukeren alle
flatene som har tilgang, med hjemmel eller samtykke, og historikken.

### Den andre veien: private data inn i Min oversikt

Samtykke kan også gå inn. Familietavla og banken deler private avtaler (fotballtrening, bankmøte, jobbreise) til
Min oversikt, som viser dem i kalenderen merket «Privat · bare du ser dette». De blir aldri en del av kildedataene,
og ingen etat ser dem. Slik kan familien ha én kalender for logistikken uten at det offentlige får vite mer.

### Ikke enveis, men asymmetrisk

Private kan hente og vise offentlige data, men bare med samtykke og innenfor et avgrenset omfang. Det offentlige
henter også data fra private, men med hjemmel: arbeidsgivere sender a-meldingen, banker sender
tredjepartsopplysninger til skattemeldingen. Det offentlige skal ikke bruke samtykke for å hente mer enn loven gir
rett til. Det som deles fra private til Min oversikt, deles med brukeren, ikke med etatene.

Prinsippene og kildene er samlet i [kildegrunnlaget for samhandling](kilder-samhandling.md):

1. Private henter data om innbyggeren bare med samtykke som er avgrenset til formål, opplysninger og tid, og som
   gis og trekkes tilbake i en offentlig flate.
2. Det offentlige henter data fra private med hjemmel, ikke med samtykke.
3. Innbyggeren ser alltid hvem som har tilgang til hva, og kan trekke det tilbake.
4. Private flater henter det de trenger og kopierer ikke mer enn nødvendig.
5. Vedtak, frister og kvitteringer eies av kilden. Private flater viser og hjelper, men kilden har siste ord.

### Slik henger det sammen med eksisterende løsninger

Samtykket i demoen er en forenkling. I virkeligheten bør det bygge på samtykkeløsningen i Altinn (som brukes for
lånesøknader i dag), Maskinporten for klientene og tokens avgrenset med `authorization_details`. Omfanget bør
beskrives med de samme livssituasjonene og domenene som tjenestekatalogen bruker, så en privat aktør kan be om
akkurat det den trenger.

## Personvern og tilgang

- **Hjemmel først.** Hver tilgang har en hjemmel med kilde. Oversikten viser ikke noe rollen ikke gir rett til.
- **Filtrering i tjenesten.** `synligFor` og `rolletekster` brukes før svaret sendes, så klienten aldri får det den
  ikke skal vise.
- **Dataminimering.** Leas diagnose og Parvins legemidler er ikke med. Tjenestene trenger bare å vite at Lea følges
  av spesialisthelsetjenesten, og at Parvin har multidose.
- **Fullmakt er ikke innsyn i alt.** Nora ser Parvins timeavtaler, men ikke journalen, og siden sier det.
- **Samtykke når hjemmel mangler.** At Amir har det tungt hjemme, deles bare med skolen hvis Nora sier ja.
- **Sletting.** `lagresTil` viser når opplysningene slettes, slik Digitalt dødsbo sletter etter 12 måneder.

## Mock og virkelighet

| Del | I demoen | I virkeligheten |
|---|---|---|
| Innlogging | `playwrightId` i adressen | ID-porten |
| Tilganger | `tilganger.json` | Altinn Autorisasjon, Folkeregisteret, Enhetsregisteret, Helsenorge |
| Oversikt-API | Kjører i nettleseren (MSW) | Egen tjeneste med Maskinporten mot kildene |
| Opplysninger | JSON-filer | API-er hos kildene |
| Tjenester | Tolv fra den åpne tjenestekatalogen til regel-ide (øyeblikksbilde, CPSV-AP-NO), resten i `tjenester.json`, skrevet for hånd og merket som lokale | Tjenestekatalogen i Felles datakatalog |
| Dialoger | Mockede dialoger i Arbeidsflate | Dialogporten |
| Kommunens tjenester | Kommunale mastertjenester fra regel-ide, hentet direkte fra de publiserte filene; Lykke kommune bruker Orkland kommune som eksempel (`katalog/kommune.json`, `src/kommunetjenester.ts`) | Tjenestekatalogen og kommunenes egne regler |
| Tjenestevurdering | Skrevet for hånd, med vilkår, hjemler og det som mangler | Fagsystemet eller regler som kode |
| Sammenhenger | Skrevet for hånd | Utledet av relasjoner i registrene |
| Klienter og samtykke | `klienter.json`, `samtykker.json` og nettleserens lager | Maskinporten, Altinn samtykke og tokens med `authorization_details` |
| Andre flater | Demoapper under `/flater` | Helsenorge, nav.no, kommunens flater og private tjenester |

## Hull som må tettes

1. **Livshendelser i tjenestekatalogen.** Ingen tjenester er knyttet til en livshendelse i dag, og krav,
   resultater og relasjoner mangler. Uten dem kan ikke stegene og forslagene lages automatisk.
2. **Informasjonsmodeller for opplysningene.** Domeneskjemaene her er laget for demoen. De bør komme fra
   informasjonsmodeller som kildene publiserer, med begreper fra begrepskatalogen.
3. **Status på tvers.** Hver etat har sin egen saksstatus. Oversikten trenger en felles, enkel statusliste, og
   Dialogporten er det nærmeste vi har.
4. **Fullmakter på ett sted.** Fullmakt i Altinn, på Helsenorge og hos Nav er forskjellige ordninger. Nora må i dag
   få fullmakt flere steder for å hjelpe Parvin.
5. **Vurdering av rettigheter.** «Hva har jeg rett til» krever regler som kan kjøres. Det finnes for noen ytelser,
   men ikke som en felles tjeneste. Et første steg er at rettighetene, vilkårene og hjemlene ligger åpent ett sted:
   de tolv rettighetene for familier med alvorlig sykt barn hentes nå fra den åpne tjenestekatalogen til regel-ide,
   med hjemmel ned på ledd, ansvarlig og klageinstans (`katalog/` og `src/tjenestekatalog.ts` i Oversikt-API).
   Selve vurderingen for den enkelte er fortsatt skrevet for hånd. Hovedoppgaven
   [Semantisk Minside](semantisk-minside.md) fra 2007 viste hvordan det kan gjøres, og hva som er vanskelig.
6. **Kommunene.** Mye av hjelpen kommer fra kommunen, som har mange ulike fagsystemer. De må kunne levere dialoger og
   status på en felles måte. Et første steg er å vite hvilke tjenester alle kommuner har plikt til å gi, og hva som er
   lokalt. Siden «Kommunen» i demoen viser de lovpålagte mastertjenestene som regel-ide har laget for alle
   kommunene, med formål, resultat, hjemmel og variasjonsnivå, og kommunens egne regler, skjema og tilleggstjenester.
   Alt er maskinelle forslag; bare hjemmelen er målt sikker for hele lista. Tjenestesiden sier «Vilkårene kan variere i
   Lykke kommune» der masteren er lokal, men selve vurderingen bruker fortsatt de nasjonale vilkårene.
7. **Sammenhenger.** Hvilke situasjoner som påvirker hverandre, er i dag kunnskap i hodene til saksbehandlere. Noe kan
   utledes av registrene, resten må modelleres.
