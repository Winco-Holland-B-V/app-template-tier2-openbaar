# <projectnaam>

<!-- Vervang <projectnaam> en de regel hieronder bij het opzetten van een project.
     Alles boven de markering hoort bij dít project en wordt bij /stagetwo-tier2:updaten
     nooit overschreven. -->

<!-- Wat deze app doet, in één zin, vanuit de gebruiker geschreven. -->

<!-- Heeft deze app een database? Dan staat de testdatabase (het Supabase-project
     waar de preview naar wijst en waar je lokaal tegenaan mag kijken) in
     stack.config.json onder `testdatabase`. Noem hier eventueel de naam van dat
     project en van het productieproject, zodat niemand ze verwart. -->

<!-- stack:begin -->

Dit bestand geldt voor elke agent die in deze repo werkt: Claude Code, Codex, Cursor, Copilot
of een mens zonder agent. Voor deze repo is dit de enige tekst over hoe de app is opgebouwd en
hoe werk erin terechtkomt.

**Voor wie dit geschreven is.** Voor de bouwer: iemand die aan de app werkt zonder
beheersleutels. Werkt hier de eigenaar of de beheerder van de omgeving, dan staat dat in een
`CLAUDE.md` boven deze repo of in de instructie van het Project, met wat voor hem anders is (wie
merget, welke sleutels er zijn). De controles hieronder gelden voor iedereen.

## Klaar is

Een pull request die geen concept meer is, **alle** checks groen, en de Cloudflare-preview-link
in de PR (de workflow `Preview uitrollen` zet hem erbij). Een rode check repareer je zelf. Een PR
begint als concept; is de gebruiker tevreden, dan zet je hem op klaar en wacht je op de checks.
De hele route staat in `docs/routes/verder-werken.md`.

## Wat de controles afdwingen

De Kwaliteitspoort houdt een pull request tegen die hieroverheen gaat.

- Geen geheime sleutel in de app-bundel. Alleen de Supabase anon key en de Sentry DSN mogen in
  een `VITE_`-variabele (`guard:secrets`). Alles met een geheime sleutel gaat naar een Edge
  Function.
- Elke nieuwe tabel heeft RLS, een `grant` en policies, met een test dat gebruiker B niet bij de
  gegevens van A komt, en geen `using (true)` zonder reden in `open_tabellen`
  (`guard:rls`, `guard:rls-tests`).
- Een databasewijziging is een migratie in `supabase/migrations/`, en precies één repo schrijft
  naar een database: staat `database` op `"gedeeld"`, dan geen migraties hier
  (`guard:migrations`).
- Geen `any`, `@ts-ignore`, `as unknown as` of non-null `!`: los de echte typefout op
  (`guard:escapes`).
- Wie code wijzigt, wijzigt ook een test; bij een bugfix eerst de test die de bug laat zien
  (`guard:tests`).
- Cloudflare maakt en serveert alleen de pagina's: geen D1, KV, R2 of Durable Objects. Het eigen
  domein staat open, het workers.dev-adres en de previews staan achter Access
  (`guard:cloudflare`).
- Code op de server (een `loader` of `action`) leest met de sessie van de bezoeker of als
  anoniem, nooit met meer: `supabaseVoorVerzoek(context)`, `gebruiker(context)` of
  `vereisGebruiker(context)` uit `@/lib/server/sessie.server`. Geen eigen Supabase-client, geen
  `auth.getSession()` op de server, geen eigen cache (`caches`, `cf.cacheEverything`), en een
  `loader` wijzigt niets: opslaan gaat via een `action`, en een `.rpc(` in een loader alleen naar
  een functie uit `leesfuncties` in `stack.config.json`. Een browser-scherm staat in een bestand
  dat op `.client.tsx` eindigt (`guard:server`).
- De tests van de template draaien echt, met de servercode van de template (`guard:testlat`).
- De gedeelde bestanden van de template wijzig je niet per project (`guard:template`).
- Naar `main` pushen kan niet. Uitrollen gebeurt door te mergen, nooit met de hand
  (`wrangler deploy`, `supabase db push`, `supabase link`).

## Wat geen controle afdwingt, maar wel geldt

- Opleveren gaat via de Cloudflare-preview van de pull request, nooit via een
  `localhost`-adres. `pnpm dev` weigert daarom; dat is geen storing. Meekijken op de eigen
  computer mag wel: wil de gebruiker eerst het scherm zien en bijsturen, volg dan "Eerst
  schetsen, dan bouwen" in `docs/routes/verder-werken.md`.
- Lokaal kijk je tegen de testdatabase, nooit tegen productie. Je logt in als testgebruiker
  (de knop op het inlogscherm): een goedgekeurde klant, nooit medewerker. Een scherm voor
  medewerkers bekijk je op de preview. Het wachtwoord van de testgebruiker komt nooit in git,
  een PR-tekst of het gesprek, en je vraagt de gebruiker er nooit om. Geen sleutel van productie
  in `.env.local`.
- Geen geheim in de Worker: geen service role key, geen `.dev.vars`, geen `vars` buiten de
  openbare lijst.
- Een pagina met een sessie komt nooit in een cache. Alleen een pagina die voor iedereen gelijk
  is, vraagt er een met `openbaarCache(context, { seconden })`; zet zelf geen `Cache-Control`.
- Een omleiding naar een adres uit het verzoek (`?volgende=`) gaat door `veiligPad` of
  `volgendePad` uit `@/lib/server/veilig-pad`.
- Wat alleen in de browser kan (camera, scanner, printen, Excel of PDF maken) wordt een
  browser-scherm: `browserScherm` uit `@/lib/browser-scherm`. Iets van een ander domein laden
  zet je met een reden in `stack.config.json` onder `browser`; scripts van elders nooit.
- Invoer van buiten valideer je met Zod, met `z` uit `@/lib/zod` (nooit rechtstreeks uit
  `"zod"`: dat bestand zet Zod zonder `eval`, voor de Content-Security-Policy). Databasetypes komen uit `pnpm db:types`, nooit met de
  hand.
- Mail uit een functie gaat via `richtMail`; buiten productie komt hij dan alleen op het
  testadres.
- Een fout uit productie bekijk je eerst in Sentry, via de koppeling in claude.ai.
- Heeft de app geen database (`database: false` in `stack.config.json`), verzin er dan geen.
  Zet de stand van `database` niet zelf om.
- Migraties zijn aanvullend: een kolom erbij in de ene PR, gebruiken in de volgende.
- Eén pull request is één onderwerp, met in de tekst wat er is gewijzigd en waarom.

## Lees dit voordat je eraan begint

| Je gaat | Lees |
|---|---|
| iets wijzigen, toevoegen of repareren | `docs/routes/verder-werken.md` |
| een tabel, kolom of policy wijzigen | `docs/routes/databasewijziging.md` |
| iets doen in `supabase/functions/` | `docs/routes/functies.md` |
| de app lokaal bekijken buiten de Claude-app | `docs/routes/lokaal-kijken.md` |
| een openbare pagina, prijzen of bestellen | `docs/routes/webshop.md` |
| een bestaande app van de gewone tier 2 omzetten | `docs/routes/omzetten-naar-openbaar.md` |
| een probleem oplossen dat bekend voorkomt | `docs/solutions/` |
| weten waarom het zo is, ook wat op de server mag | `docs/WERKWIJZE.md`, "Server en browser" |

Een compleet nieuwe app begint niet hier, maar met `/stagetwo-tier2:nieuwe-app` in een lege map.

## Commando's

`pnpm check` (typecontrole, lint, unittests en guards), `pnpm build`, `pnpm test`,
`pnpm test:e2e`, `pnpm env:test` (lokaal tegen de testdatabase, zonder Docker),
`pnpm db:types:uit-ci` (types uit de laatste run op GitHub), `pnpm db:types`, `pnpm test:rls`.
De rest staat in `package.json` en in de routes.

## Stack

React Router in de framework-stand (de server maakt elke pagina; een `loader` of `action` in
`src/routes/` draait op de server), Vite + React + TypeScript (strict), Tailwind + shadcn/ui,
Zod, pnpm. Eén Cloudflare Worker: de servercode en de gebouwde bestanden. Inloggen op `/login`:
klanten met een code per mail, medewerkers via Cloudflare. Supabase als `database` in
`stack.config.json` aan staat: `false` (geen database), `"gedeeld"` (de database van een andere
app, alleen via het schema `api`) of `true` (een eigen database, met een testdatabase onder
`testdatabase`). Fouten: Sentry. `supabase/functions/` draait op Deno, de rest in de browser
en op de Worker; die imports zijn niet uitwisselbaar.

## De gedeelde bestanden

`.github/workflows/`, `.claude/`, `scripts/`, `docs/WERKWIJZE.md`, `docs/routes/`, de servercode
van de template (`workers/app.ts`, `src/entry.server.tsx`, `src/lib/server/`, `public/_headers`)
en dit blok
komen uit de template en worden bijgewerkt met `/stagetwo-tier2:updaten`, als pull request. Los
een probleem eerst op in de eigen code van de app. Moet een gedeeld bestand echt anders, dan kan
dat bewust, met de regel `Bevestigd: templatebestanden gewijzigd` in de PR-tekst; de volgende
update slaat dat bestand dan over. Wil je dat de verbetering voor elk project komt, geef het dan
door aan Stage Two.

<!-- stack:end -->
