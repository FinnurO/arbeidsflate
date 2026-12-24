# Semantisk Minside: en hovedoppgave fra 2007 lest i 2026

I 2007 leverte Kjetil Helberg og Steinar Skagemo hovedoppgaven
[«Semantisk Minside – Semantisk web og rettighetsinformasjon»](https://www.helberg.no/sms.pdf) ved Avdeling for
forvaltningsinformatikk, Universitetet i Oslo. Oppgaven spør om ny teknologi kan få rettighetsinformasjon fram til dem
som har rett til noe, før de selv vet at de skal lete etter den. Nesten tjue år senere er spørsmålet det samme som
Min oversikt prøver å svare på. Denne siden oppsummerer oppgaven, sammenligner den med Min oversikt og foreslår hva vi
bør ta med oss.

Sidetall i parentes viser til de trykte sidetallene i oppgaven.

## Peder og Marte, som ikke visste

Oppgaven bygger på ett scenario (s. 1, 13–18). Peder og Marte er nyutdannede lærere i Oslo, leier en liten leilighet
og har begge studielån. Datteren blir født i januar. Barnetrygden kommer av seg selv, fordi sykehuset melder fødselen
til folkeregisteret. Engangsstønaden finner de selv. Det de ikke finner, er bostøtte fra Husbanken og rentefritak på
studielånet fra Lånekassen. Til sammen ville det gitt dem rundt 24 000 kroner mer det første halvåret, nesten en
fjerdedel mer å leve for.

Ingen gjorde noe galt. Reglene var kunngjort, og informasjonen fantes. Men Navs sider om fødsel nevnte ikke Husbanken
eller Lånekassen, bostøtte lå under «Bolig» og ikke under «Familie», og Minside viste alle tjenester til alle uten å
si hvilke som gjaldt dem (s. 42, 55, 70–72). Husbanken kjente reglene, men ikke inntekten deres. Folkeregisteret kjente
barnet, men ikke reglene. Ingen satt med begge deler.

Forfatterne trekker en lærdom som er like sann i dag: ikke alle vet hvilken livssituasjon de er i, og de fleste er i
flere samtidig (s. 55). Peder og Marte var både småbarnsforeldre og leietakere.

## Hva de foreslo

Forslaget heter S.M.S., Semantisk Minside (kapittel 7). Det bygger på Minside, innbyggerportalen staten lanserte i
desember 2006, og på Dag Wiese Schartums metode for å gjøre lov om til noe en datamaskin kan bruke.

1. **Sammenstillingen skjer hos innbyggeren, ikke hos etatene.** Når du logger inn og samtykker, henter S.M.S.
   opplysningene om deg fra flere etater inn i et arbeidsminne som bare du har tilgang til. Når du logger ut, slettes
   alt. Etatene får ikke hverandres data, og det lages ikke noe nytt register med alt om alle (s. 78, 81, 91–92).
2. **Regelverket gjøres om til kode og publiseres åpent.** Hver regel peker til paragrafen i Lovdata og har med den
   autentiske teksten. Etatene bør publisere den samme omformingen som saksbehandlingssystemene deres bruker, så
   tolkningen kan etterprøves (s. 82–83, 112, 116–117).
3. **Relevans med begrunnelse.** Tjenester du kan ha rett til, løftes fram, og du ser hvorfor. Tjenester som ikke
   gjelder deg, tones ned, men skjules ikke, og du ser hvorfor de ikke gjelder. Signalet er hvor mange av
   inngangskravene som er oppfylt, for eksempel tre av fire (s. 79–80, 93).
4. **«Kanskje» er et eget svar.** Et «nei» fordi du ikke oppfyller et krav er noe annet enn et «nei» fordi
   opplysningen mangler. Det siste bør bli «kanskje», med en forklaring på hva som mangler (s. 99, 114).
5. **Du kan prøve med egne tall.** Du kan endre en opplysning for å se hva som skjer, uten at kilden endres. Det
   samme gjelder å se hva det gir å gifte seg eller gå ned i inntekt (s. 80, 93–94).
6. **Tredjeparter leverer regler, ikke får data.** I rettighetsspørsmål er forvaltningen selv part i saken, skriver
   forfatterne (s. 91). Derfor bør en pasientforening eller en fagforening kunne legge inn sin egen tolkning av
   regelverket. Reglene hentes inn og kjøres på opplysningene i S.M.S., og opplysningene sendes aldri ut til
   tredjeparten (krav K-21, s. 83).
7. **Endringer markeres.** Et øyeblikksbilde i profilen gjør at S.M.S. kan vise hva som har endret seg siden sist,
   for eksempel at du har fått barn (s. 92, 94).

Prototypen kjørte Lånekassens regler for rentefritak på Peders opplysninger og fant at han oppfylte alle kravene, så
lenge han selv oppga at han hadde omsorgen for barnet (s. 102–108). Bostøtte var vanskeligere. Inntektsgrensen står
ikke i inngangsvilkårene, men i reglene for hvor mye du får. En maskin som bare ser på vilkårene, ville derfor sagt at
nesten alle barnefamilier kunne ha rett til bostøtte (s. 110). Forfatterne foreslår derfor egne veiledningsregler,
merket som tilnærmede, ved siden av de presise reglene for vedtak (s. 112).

Forfatterne er åpne om det som ikke er løst: hvem som har ansvaret når veiledningen er feil, hvordan regelverk
vedlikeholdes og sikres mot endring, at opplysningsbegreper som «inntekt» betyr forskjellige ting i ulike lover, og at
de som trenger rettighetsinformasjon mest, ofte er de siste som tar i bruk ny teknologi (s. 99, 121–122).

## Sammenligning med Min oversikt

| | Semantisk Minside, 2007 | Min oversikt, 2026 |
|---|---|---|
| Utgangspunkt | Rettigheter du ikke vet om | Livssituasjoner med steg, frister og tjenester |
| Hvem det gjelder | Den som er logget inn | Familien: barn, foreldre med fullmakt, bedriften og dødsboet |
| Opplysningene | Hentes ved innlogging og slettes ved utlogging | Sammenstilles i Oversikt-API-et, med `lagresTil` |
| Regelverket | Omformet, åpent, med lenke til Lovdata | `tjenestevurdering` er skrevet for hånd i demoen, med vilkår og lenke til Lovdata |
| Relevans | Andel oppfylte inngangskrav og begrunnelse | `tjenesteforslag` med begrunnelse og `tjenestevurdering` med status og sammendrag |
| Usikkerhet | «Kanskje» når opplysninger mangler | `utfall` «kanskje» med en liste over det som mangler |
| Det som ikke gjelder deg | Tones ned og forklares | Forklares under «Hvorfor ser jeg ikke flere tjenester?» |
| Private aktører | Leverer regler inn, får aldri data ut | Får data ut med samtykke, kan dele private avtaler inn |
| Samtykke | Ett samtykke ved første innlogging | Per klient, aktør, formål, omfang og tid, kan trekkes tilbake |
| Kalender | Minside hadde en kalender, uten hendelser ved lansering | Frister, timer og møter fra alle kilder, med iCalendar |
| Sammenhenger | Tjenester kan utløse hverandre (s. 84) | Sammenhenger mellom livssituasjoner på tvers av familien |
| Egne tall og «hva om» | Ja | Nei |
| Endringer siden sist | Ja | Nei |

Det slående er hvor mye av grunnideen som står seg. Oppgaven beskriver det vi kaller livssituasjoner, tjenesteforslag
og tjenestevurdering, og den forutser problemet med at hver etat bare kjenner sin del. Teknologien er en annen. RDF,
N3 og regelmotoren CWM er byttet ut med JSON Schema, OpenAPI og regler som kode, men problemet med felles
opplysningsbegreper er det samme. Oppgaven ville løse det med SERES, vi viser til Felles datakatalog og
informasjonsmodeller.

To forskjeller er viktige.

**Representasjon.** Oppgaven har ingen modell for å handle på vegne av andre. Den nevner bare at mange søker for andre
som en grunn til å vise tjenester som ikke gjelder en selv (s. 80). Min oversikt er bygd rundt at Nora handler for Lea,
Amir, Parvin, bedriften og dødsboet, med hjemmel for hver rolle.

**Retningen på samarbeidet med private.** Oppgaven sender regler inn og holder data hjemme. Min oversikt sender data ut
til private apper med samtykke. Begge deler har sin plass, men oppgavens modell er mer personvernvennlig der den
holder: en tolkning av regelverket trenger ikke opplysningene dine for å bli publisert, bare for å bli kjørt.

## Forslag til endringer i Min oversikt

Forslagene er ordnet etter hvor mye de gir for hvor lite arbeid.

1. **Gi tjenestevurderingen et utfall og en liste over det som mangler.** I dag har `Tjenestevurdering` status,
   sammendrag og kjente opplysninger. Legg til et `utfall` med verdiene `oppfylt`, `ikke-oppfylt`, `kanskje` og
   `ikke-vurdert`, og et felt `mangler` med opplysningene som skal til for å avgjøre det. Da kan Min oversikt si
   «du kan ha rett til bostøtte, det avhenger av inntekten» i stedet for å tie. Det treffer også bostøtteproblemet fra
   oppgaven, der inntektsgrensen ligger i beregningen.
2. **Vis hvilke vilkår som er oppfylt, med hjemmel.** Legg til `vilkar` i tjenestevurderingen: en liste over
   inngangskravene, om hvert er oppfylt, hvilken opplysning det bygger på og en lenke til paragrafen i Lovdata. Det
   gir «tre av fire krav er oppfylt» og etterprøvbarhet, som oppgaven krever (K-10, K-17, K-18).
3. **Merk veiledning som veiledning.** En vurdering bør si om den er `veiledende` eller bygger på et vedtak, og
   hvem som har laget regelen. Det følger av prinsippet om at kilden har siste ord, og gjør ansvaret tydelig når
   vurderingen tar feil.
4. **Forklar det som ikke vises.** Legg til en liste over tjenester i livssituasjonen som ikke gjelder aktøren, med
   grunnen, bak en lenke som «Hvorfor ser jeg ikke dette?». Oppgaven gir fire grunner til det: automatikken kan ta
   feil, folk søker for andre, de vil se hva endringer kan gi, og det er demokratisk innsyn (s. 80).
5. **Et tredje samtykkemønster: regler inn, data blir hjemme.** I dag finnes «ut» (private får data) og «inn» (private
   deler avtaler til Min oversikt). Legg til at en privat aktør eller en organisasjon kan publisere en regelpakke som
   Min oversikt kjører for brukeren, uten at opplysningene forlater Min oversikt. Følgesvenn eller en
   foreldreorganisasjon som [Løvemammaene](https://lovemammaene.no/rettigheter/), som allerede har en god oversikt over
   rettighetene, kunne da vise hva familien kan ha rett til uten å få vite noe om Lea. Valget av regelpakke må
   behandles som sensitivt, slik oppgaven påpeker (s. 89, 94).
6. **«Hva om» med egne tall.** La brukeren endre en opplysning for å se hva som skjer, uten å skrive tilbake til
   kilden, og med tydelig merking av hva som er egne tall. Familien Rahimi Berg kunne for eksempel sett hva det betyr
   for tjenestene at Parvin flytter inn hos dem. Det krever regler som kan kjøres, så det kommer etter forslag 1 og 2.
7. **«Nytt siden sist».** Vis hva som har endret seg siden forrige besøk: nye vedtak, nye frister og nye forslag.
   Dialogporten har lesestatus for dialoger, men oversikten mangler det for steg og forslag.
8. **Behandle avledede opplysninger som personopplysninger.** Tjenestevurderinger og sammenhenger er nye opplysninger
   som Min oversikt lager. Kapittelet om personvern i [arkitekturen](arkitektur.md#personvern-og-tilgang) bør si
   hvor lenge de lagres, hvem som ser dem og at de aldri deles med klienter, slik sammenhengene allerede ikke gjør.
9. **Samtykkelisten er selv sensitiv.** At familien har samtykket til Følgesvenn, sier at et barn er alvorlig sykt.
   Listen over samtykker bør bare vises for den som har gitt dem, og en klient skal aldri se hvilke andre klienter
   brukeren har koblet til. API-et gjør det allerede slik, men det bør stå som et krav.
10. **Ikke glem dem som ikke logger inn.** Oppgaven påpeker at de som trenger hjelpen mest, ofte ikke bruker digitale
    tjenester (s. 122). Fullmakt hjelper noe, slik Nora hjelper Parvin. Men det offentlige bør også kunne bruke de
    samme vurderingene til å ta kontakt, når det har hjemmel til det.

Forslag 1 til 4 er bygd i demoen, se [under](#forslag-1-til-4-i-demoen). Forslag 5 og 6 krever regler som kan
kjøres, som er punkt 5 i [hullene som må tettes](arkitektur.md#hull-som-må-tettes). Forslag 7 til 10 er krav til en
virkelig løsning.

## Forslag 1 til 4 i demoen

Fra 11. desember 2026 har `Tjenestevurdering` et `utfall` (`oppfylt`, `ikke-oppfylt`, `kanskje` eller
`ikke-vurdert`), en liste med `vilkar` og en liste med `mangler`. Hvert vilkår sier om det er oppfylt, hvilken
opplysning det bygger på, og hvilken regel det kommer fra, med lenke til Lovdata. Vilkår som er alternativer, som
avstand, farlig skolevei og helse for skoleskyss, har samme verdi i `alternativ`, og da holder det at ett av dem er
oppfylt. `grunnlag` sier om vurderingen er veiledning eller bygger på et vedtak, og hvem som avgjør saken. Oversikten
for hver aktør har en liste `ikkeAktuelt` med tjenester som ikke gjelder, med grunnen og om de kan bli aktuelle senere.
Validatoren sjekker at utfallet følger av vilkårene, og at «kanskje» alltid har en liste over det som mangler.

Ti vurderinger har vilkår. Ni av dem ender i «kanskje», som i oppgaven: det er sjelden at alle opplysningene finnes.
Bostøtte for Parvin er et eksempel på problemet oppgaven fant. Inntektsgrensen ligger i beregningen, og det avgjørende
er om delen hennes hos Nora og Jonas blir en egen bolig.

Hjemlene er hentet fra Lovdata, nav.no og Husbanken 10. og 11. desember 2026. Arbeidet avdekket tre feil i demodataene,
som nå er rettet. Krav om at pleiepengene må redusere arbeidstiden med minst 20 prosent står ikke i loven. Kravet om at
legeerklæringen for TT-kort ikke kan være eldre enn seks måneder, gjelder ikke alle fylker. Og Husbankens tilskudd til
aldersvennlig oppgradering gjelder også leid bolig. Parvin kan ikke søke fordi hun ikke har flyttet inn ennå, ikke fordi
hun ikke eier huset. TT-ordningen er ikke lovfestet, så vurderingen viser til Troms fylkeskommunes retningslinjer som
eksempel.

## Kilde

Kjetil Helberg og Steinar Skagemo: *Semantisk Minside – Semantisk web og rettighetsinformasjon*. Hovedoppgave,
Avdeling for forvaltningsinformatikk, Det juridiske fakultet, Universitetet i Oslo, 1. mai 2007.
<https://www.helberg.no/sms.pdf>
