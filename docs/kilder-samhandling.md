# Kildegrunnlag: offentlige og private arbeidsflater

Faktagrunnlaget bak demoappene og kapittelet om samhandling i [arkitekturen](arkitektur.md). Hentet 8. desember 2026, eksemplene utvidet 10. desember 2026 (Løvemammaene 10. og 11. desember).
«Lest» betyr at kilden er lest. «Søk» betyr at opplysningen bare kommer fra søkeresultater og bør sjekkes før den
brukes utenfor demoen.

## Private tjenester som eksempler

| Tjeneste | Hva den er | Bruker offentlige data? | Sender til det offentlige? |
|---|---|---|---|
| [Etterlatt](https://kodebakeriet.no) fra Kodebakeriet AS (lest) | Veiviser for etterlatte. Du legger inn dødsdatoen, og appen regner ut frister for gravferd og skifte, gir oppgaver i fire faser, tekstmaler og påminnelser, og lar deg føre opp utlegg. Alt lagres lokalt på enheten. Begravelsesbyråer kan tilby den. | Nei. Lenker til offentlige sider. | Nei |
| [Coord](https://coord.no/) fra Coord AS (lest) | Veiviser for foreldre og pårørende til barn med sykdom eller funksjonsnedsettelse: KI-chat om rettigheter, et personlig løp med neste steg, søknadshjelper (særlig hjelpestønad), håndbøker. | Nei. Bruker regelverket som innhold. | Nei. Hjelper brukeren å skrive søknaden. |
| [Løvemammaene](https://lovemammaene.no/) (lest) | Frivillig organisasjon for foreldre til barn med kronisk sykdom eller funksjonsnedsettelse, stiftet 2019. Nettstedet er åpent uten innlogging og har [en alfabetisk oversikt over 82 rettigheter og ordninger](https://lovemammaene.no/rettigheter/), fra pleiepenger og hjelpestønad til TT-kort, skoleskyss og klage. Sidene er grundige og oppdaterte. [Pleiepenger](https://lovemammaene.no/pleiepenger/) lenker til folketrygdloven i Lovdata og til nav.no, og [bolig](https://lovemammaene.no/bolig/) til Husbanken og klagenemnda. Klagemaler ligger i et lukket område for medlemmer. Medlemmer kan få hjelp på e-post og telefon til å kartlegge rettigheter og gå gjennom søknader og klager. | Nei. Forklarer regelverket med egne ord og lenker til kildene. | Nei. Familien sender selv, organisasjonen hjelper. |
| [Wenche](https://wenche.cloud) (lest, åpen kildekode) | Gratis innsendingsverktøy for passive holdingselskaper og små AS: aksjonærregisteroppgave, skattemelding for AS og årsregnskap. | Ja. ID-porten, Enhetsregisteret, Maskinporten. | Ja. Via Altinn 3, kvitteringen havner i Altinn-innboksen. |

Felles for de tre første: de gjør en jobb det offentlige ikke gjør (veiledning, oversikt, tekstmaler), men brukeren må
selv skrive inn det det offentlige allerede vet. Det er det samtykkemodellen i Oversikt-API-et skal løse.

### Å dele en sak med noen som hjelper

Løvemammaene viser en type privat flate demoappene ikke dekker: en organisasjon du ikke logger inn hos for å se din
egen sak, men som hjelper deg med den. I dag betyr det at familien videresender vedtak, legeerklæringer og søknader på
e-post. Det er helseopplysninger om et barn, og personvernerklæringen på nettstedet omtaler bare medlemsopplysninger
og nyhetsbrev, ikke sakspapirer.

Med samtykkemodellen kunne familien dele akkurat den ene saken. Et eksempel er pleiepengene til Lea: vurderingen med
vilkårene, dialogen med Nav og fristen for inntektsmeldingen. Delingen kan bare leses, varer til saken er avgjort
eller en klagefrist er ute, og kan trekkes tilbake. Organisasjonen trenger ikke egen innlogging mot det offentlige og
lagrer ingenting selv. Omfanget i dag er livssituasjoner, domener og ansvarlige virksomheter. Å dele én sak krever et
smalere omfang, for eksempel én tjeneste for én aktør. Det er ikke bygd ennå.

Rettighetsoversikten deres er også et eksempel på det hovedoppgaven [Semantisk Minside](semantisk-minside.md) kalte
en tredjepart: en tolkning av regelverket fra noen som står på familiens side, ikke på forvaltningens.

Offentlig sammenheng (søk): [digital gravferdsmelding](https://www.statsforvalteren.no/nb/vestfold-og-telemark/gravplassmyndighet/digital-gravferdsmelding/)
skal være i hele landet i løpet av 2026. [Digitalt dødsbo](https://www.regjeringen.no/no/aktuelt/digital-losning-skal-gjore-motet-med-det-offentlige-enklere-etter-dodsfall/id3037433/)
henter opplysninger om avdødes økonomi fra banker, Kartverket og Skatteetaten.

## Hver demoapp og det som finnes i dag

Demoappene er skisser med oppdiktede navn. Hver av dem bygger på virkelige tjenester, og forskjellen er den samme hver
gang: skissen henter det det offentlige allerede vet, i stedet for at brukeren skriver det inn.

| Skisse | Finnes i dag | Hva den gjør i dag | Det skissen legger til |
|---|---|---|---|
| Helseportalen | [Helsenorge](https://www.helsenorge.no/) | Timer, resepter, journal og fullmakt til å se det for andre | Timer og planer for alle du er foresatt eller fullmektig for, og hva du ikke ser og hvorfor |
| Nav – dine saker | [Min side på nav.no](https://www.nav.no/minside) | Saker, vedtak, utbetalinger og meldinger fra Nav | Frister for hele familien samlet, også det bedriften må sende |
| Lykke kommune – Min side | [Min kommune fra KS](https://min.kommune.no/) (søk) | Felles flate for kommunene: brev, skjemaer, fakturaer, eiendom og byggesaker | Vedtak, skole og tilskudd i samme bilde som byggesaken |
| Familietavla | [Spond](https://www.spond.com/no/) (søk) og delte kalendere i Google, Outlook og iCloud | Spond samler treninger og kamper per lag. Familiekalenderen må fylles ut for hånd | Offentlige timer og frister kommer inn av seg selv, og appen sier fra når noe krasjer |
| Lykke Sparebank | [DNB: Start aksjeselskap](https://www.dnb.no/starte-as) (søk) | Stifte AS i nettbanken sammen med Brønnøysundregistrene | Følger byggesaken og tilskuddene direkte fra kilden, i stedet for kopier |
| Bokført | [Wenche](https://wenche.cloud/), [Fiken](https://fiken.no/) og [Tripletex](https://www.tripletex.no/) | Sender oppgaver og meldinger til det offentlige | Viser også fristene systemet ikke sender selv, som skjenkebevilling og inntektsmelding |
| Følgesvenn | [Coord](https://coord.no/) og [Løvemammaene](https://lovemammaene.no/rettigheter/) | Rettigheter, et personlig løp og søknadshjelp. Familien skriver inn alt selv eller sender sakspapirene | Vet hvor dere er i løpet og fyller ut søknaden med det det offentlige vet |
| Etterpå | [Etterlatt fra Kodebakeriet](https://kodebakeriet.no/) (lest 8. desember, svarte ikke 10. desember) | Regner ut frister fra dødsdatoen du skriver inn, lagrer alt på telefonen | Henter fristene, arvingene og dødsboet fra kilden |

## Samhandling mellom offentlig og privat i dag

**Private henter offentlige data med samtykke.**

- Samtykkebasert lånesøknad (DSOP): kunden samtykker i Altinn, og Skatteetaten sender opplysningene rett til banken.
  Samtykket gjelder én gang og en avgrenset periode (søk,
  [Skatteetaten](https://www.skatteetaten.no/nn/presse/nyhenderommet/enklere-a-soke-boliglan/)).
- Altinn samtykke er flyttet til Altinn 3, og samtykketokenet utstedes av Maskinporten (søk).
- [Systembruker](https://docs.altinn.studio/nb/authorization/what-do-you-get/systemuser/) (lest): en upersonlig bruker
  som får fullmakter på vegne av en virksomhet. Kunden ser og sletter fullmaktene i Altinn. Fra 2026 må systemer
  som sender a-melding, ha tilgangspakker (søk).

**Private leverer data til det offentlige, med hjemmel.**

- A-melding og mva-melding sendes fra lønns- og regnskapssystemer. Skatteetatens Frister-API gir
  systemleverandører kundens frister (søk, [sluttbrukersystemer](https://www.skatteetaten.no/samarbeidspartnere/sluttbrukersystemer/)).
- Banker leverer tredjepartsopplysninger om innskudd, lån og renter til Skatteetaten (søk).
- DSOP Kontroll, der banker leverer kontoopplysninger til kontrolletater, ble satt på pause i 2021 fordi
  rettsgrunnlaget var uklart, og skal få forskriftshjemmel
  ([regjeringen.no](https://www.regjeringen.no/no/aktuelt/endring-i-skatteforvaltningsforskrifta-for-innhenting-av-kontrollopplysningar-gjennom-dsop2/id3084186/), lest).

**Offentlige flater som viser private kilder.** Den digitale postkassen leveres av private aktører, og samme
postkasse tar imot post fra private avsendere (søk). Fastleger og avtalespesialister kan kobles på Helsenorge (søk).

## Regelverket i demoen

**TT-kort** (søk, Telemarks reglement som eksempel). Fylkeskommunen bestemmer, og reglene varierer. Vilkår: varig og
alvorlig funksjonsnedsettelse som gjør at man ikke kan bruke vanlig kollektivtransport. Legeerklæringen kan ikke være
eldre enn 6 måneder. I Telemark sendes søknaden til bostedskommunen, som sender den videre. Man får et årlig beløp
etter sone og betaler en egenandel per tur. Søknaden er stort sett en PDF.

**Byggesøknad** ([plan- og bygningsloven § 21-7](https://lovdata.no/lov/2008-06-27-71/§21-7), lest). Ombygging og
påbygg krever som regel ansvarlig søker (§ 20-3). Naboene har minst 2 uker til å komme med merknader (§ 21-3).
Saksbehandlingsfristen er 12 uker, eller 3 uker uten nabomerknader og uten behov for samtykke fra andre myndigheter.
Søknader og nabovarsel går ofte via Fellestjenester PLAN og BYGG i Altinn.

**Enova** ([enova.no/privat](https://www.enova.no/privat/), lest). Man må søke før man starter, og fakturaene må være
datert etter vedtaket. Det gis støtte til blant annet etterisolering, vinduer og dører, væske-til-vann- og
luft-til-vann-varmepumpe, balansert ventilasjon, solceller og energirådgivning.

**Tilpasning av bolig.** Kommunen gir behovsprøvd tilskudd til tilpasning og til utredning og prosjektering, og kan
kombinere det med startlån (søk). Husbanken gir fra 21. september 2026 tilskudd til aldersvennlig oppgradering av
egen bolig: 25 prosent, inntil 75 000 kr, ikke til tiltak som er påbegynt
([regjeringen.no](https://www.regjeringen.no/no/aktuelt/fra-i-dag-kan-du-soke-tilskudd-for-aldersvennlig-oppgradering-av-egen-bolig/id3172991/), søk).

**Nav hjelpemidler** ([nav.no/tilskudd-til-ombygging](https://www.nav.no/tilskudd-til-ombygging), lest). Trappeheis,
løfteplattform og rampe søkes via kommunens ergoterapeut, og hjelpemiddelsentralen fatter vedtak. Nav kan gi tilskudd
til ombygging i stedet for heis eller rampe når funksjonsnedsettelsen varer mer enn 2 år. Tilskuddet kan inngå i en
felles finansieringsplan med kommunen, Husbanken og banken. Arbeidet skal ikke starte før vedtaket foreligger.

**Banker og regnskapssystemer** (søk). DNB lar deg stifte AS i nettbanken, laget sammen med
Brønnøysundregistrene ([dnb.no/starte-as](https://www.dnb.no/starte-as)). Vi fant ingen kilde for at SpareBank 1 gjør
det samme. Regnskapssystemer sender a-melding, mva-melding, skattemelding for AS og årsregnskap. Fra juni
2026 må aksjonærregisteroppgaven sendes fra et sluttbrukersystem.

## Prinsippene vi har lagt til grunn

1. Private henter data om innbyggeren bare med samtykke som er avgrenset til formål, opplysninger og tid, og som gis
   og trekkes tilbake i en offentlig flate.
2. Det offentlige henter data fra private med hjemmel, ikke med samtykke.
3. Innbyggeren ser alltid hvem som har tilgang til hva, og kan trekke det tilbake.
4. Private flater henter det de trenger og kopierer ikke mer enn nødvendig.
5. Vedtak, frister og kvitteringer eies av kilden. Private flater viser og hjelper, men kilden har siste ord.
