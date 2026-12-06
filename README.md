# De Sneuper: handmatige proef

Ontdek. Vergelijk. Bespaar. De Sneuper is de nieuwe naam van Dealhunter. De bestaande technische pakketnaam, sessiecookie en omgevingsvariabele `DEALHUNTER_ACCESS_TOKEN` blijven behouden voor hosting- en sessiecompatibiliteit. Het lokale beeldmerk `brand.svg` dient ook als favicon.

Deze versie vervangt het demodashboard door een Node 22-server met een zoekknop.
De provider gebruikt de zoekmethode uit PonClick/marktplaats-mcp (referentiecommit
3923ab2aadef47ed2af6ee3b51a9ff3863cb250e); dit is een aangepaste zoekadapter, geen MCP-installatie.
MIT-vermelding staat in LICENSE-PonClick.

Start met `node server.mjs`. Live requests staan standaard uit:
`SEARCH_ENABLED=true` schakelt de proef in. Testen: `node --test`.
Voor hosting: `HOST=0.0.0.0`, `NODE_ENV=production` en een sterke
`DEALHUNTER_ACCESS_TOKEN` via serverinstellingen (nooit in GitHub).
Zonder token weigert productie zoekverzoeken. De browser bewaart de code niet.
PORT wordt door de host ingesteld; healthcheck is /health.

Gebruik één serverinstantie: de globale limiet en resultaatcache zitten in het geheugen
en worden bij herstart gewist. Maximaal één nieuwe zoekopdracht per vijf seconden;
identieke opdrachten binnen die tijd gebruiken de cache. Geen scheduler of retries.
Bij blokkade of fouten toont het dashboard geen oude resultaten als actueel.

Resultaten: maximaal 50 kandidaten, deduplicatie binnen een zoekopdracht,
100 km rond ingevoerde postcode, vaste positieve prijs binnen budget,
en uitsluiting van expliciete defectmeldingen. Ontbrekende prijzen/afstanden
worden uitgesloten. Advertentietekst is niet noodzakelijk volledig; werking
moet bij de verkoper worden gecontroleerd. Geen winstclaim, Telegram of database.

De bestaande Render static site kan deze server niet uitvoeren. Een aparte
webservice of expliciete migratie is nodig. Publiceer pas na beoordeling;
wijzig geen tradingservices. Officiële API kan later dezelfde providerinterface
overnemen. Beschikbaarheid van het website-endpoint geeft geen toestemming.

## Inloggen
Gebruik de bestaande dashboardtoegangscode als wachtwoord. Optioneel 30 dagen ingelogd blijven via een ondertekende HttpOnly/Secure/SameSite=Strict-cookie; anders een browser-sessie met maximaal 12 uur geldigheid. Uitloggen wist de cookie. De server bewaart geen wachtwoord in browseropslag. Een herstart behoudt geldige cookies zolang de servercode ongewijzigd blijft. Roteer DEALHUNTER_ACCESS_TOKEN om alle sessies ongeldig te maken. Maximaal tien mislukte inlogpogingen per kwartier per serverinstantie. Zoekverzoeken gebruiken voortaan de sessiecookie; Bearer-authenticatie is vervangen.

## Categorieën en nieuwprijzen
De Sneuper is bedoeld voor alle beschikbare Marktplaats-categorieën. De zoekterm is standaard leeg. Nieuwprijsvergelijking is optioneel en voorlopig beperkt tot de bestaande Makita-referenties; uitbreiding naar andere productgroepen is toekomstig werk.
36 hoofdcategorieën en bijbehorende subcategorieën overgenomen van Marktplaats op 9 november 2026. De keuze wordt gevalideerd en als l1CategoryId/l2CategoryId meegestuurd; categorie zonder zoekterm is toegestaan. De cache onderscheidt categorieën.
Nieuwprijsreferenties zijn handmatig gecontroleerde winkelprijzen voor Makita DJR187Z, DJR186Z, DHP484Z en DTM51Z, incl. btw en excl. verzending. Alleen passende losse machines worden vergeleken. Onbekende/afwijkende uitvoeringen en referenties ouder dan 30 dagen tonen onbekend. Geen automatische prijsfeed of winstclaim.

## Nieuw ontwerp (17 november 2026)
Licht responsief dashboard met productfoto's van toegestane Marktplaats-imagehosts, modelkeuze, client-side sorteren op prijs/afstand/prijsvergelijking en filter op vergelijkbare nieuwprijzen. Bij een mislukte zoekopdracht blijven eerdere resultaten zichtbaar met expliciete melding. Zes winkelreferenties: ook DTD152Z en DDF482Z toegevoegd, met eigen controledatum. Referenties verlopen na 30 dagen; de modelkeuze toont alleen geldige referenties. Nog geen automatische winkelprijsfeed, installeerbare webapp, App Store-publicatie of abonnementen.

## Recente advertenties
De zoekadapter vraagt datumvolgorde aan en toont alleen kandidaten met een expliciete plaatsingstijd binnen de afgelopen 48 uur. Ontbrekende, ambigue en toekomstige tijdstippen worden uitgesloten. De cache past de leeftijdsgrens opnieuw toe. De onofficiële bron en datumvelden moeten nog live worden gevalideerd.
