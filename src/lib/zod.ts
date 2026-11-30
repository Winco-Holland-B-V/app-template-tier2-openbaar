import { z } from "zod";

/**
 * Zod zonder `eval`. Zod 4 probeert bij een objectschema of hij code mag maken met
 * `new Function` (dat maakt controleren iets sneller). De Content-Security-Policy van de app
 * verbiedt dat, en de browser meldt elke poging, ook als Zod de weigering netjes opvangt.
 *
 * Sinds Zod 4.6.7 gebeurt die poging al bij het maken van het schema, dus bovenin een
 * bestand. Daarom importeert elk bestand `z` van hier en nooit rechtstreeks uit "zod": zo
 * staat de instelling altijd vóór het eerste schema, wat de volgorde van de imports ook is.
 * `src/lib/zod.test.ts` kijkt dat na.
 */
z.config({ jitless: true });

export { z };
