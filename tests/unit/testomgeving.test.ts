// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * `VITE_OMGEVING=test` staat sinds versie 49 in .env.development.local, niet meer in .env.local
 * (scripts/lib/testomgeving.mjs): daar maakte de regel `pnpm check` rood zodra de preview had
 * gedraaid.
 *
 * Deze test is van de template en komt met elke versie mee.
 */
const URL_TEST = "https://abcdefghijklmnopqrst.supabase.co";
const LIB = pathToFileURL(resolve(__dirname, "../../scripts/lib/testomgeving.mjs")).href;
const { metTestomgeving, zetTestomgeving, zonderTestomgeving } = (await import(LIB)) as {
  metTestomgeving: (inhoud: string) => string;
  zetTestomgeving: (opties: { map: string }) => void;
  zonderTestomgeving: (inhoud: string) => string;
};

describe("de balk van de testomgeving staat in .env.development.local", () => {
  let map: string;
  beforeEach(() => {
    map = mkdtempSync(join(tmpdir(), "testomgeving-"));
  });
  afterEach(() => rmSync(map, { recursive: true, force: true }));

  it("haalt de regel uit .env.local en zet hem in het bestand van de dev-server", () => {
    writeFileSync(
      join(map, ".env.local"),
      `VITE_SUPABASE_URL=${URL_TEST}\nVITE_OMGEVING=test\nVITE_SUPABASE_SCHEMA=public\n`,
    );
    writeFileSync(join(map, ".env.development.local"), "VITE_TESTLOGIN_EMAIL=a@b.nl\n");
    zetTestomgeving({ map });
    expect(readFileSync(join(map, ".env.local"), "utf8")).toBe(
      `VITE_SUPABASE_URL=${URL_TEST}\nVITE_SUPABASE_SCHEMA=public\n`,
    );
    expect(readFileSync(join(map, ".env.development.local"), "utf8")).toBe(
      "VITE_TESTLOGIN_EMAIL=a@b.nl\nVITE_OMGEVING=test\n",
    );
    // Een tweede keer verandert niets.
    zetTestomgeving({ map });
    expect(readFileSync(join(map, ".env.development.local"), "utf8")).toBe(
      "VITE_TESTLOGIN_EMAIL=a@b.nl\nVITE_OMGEVING=test\n",
    );
  });

  it("maakt het bestand als het er niet is, en laat een .env.local zonder de regel staan", () => {
    writeFileSync(join(map, ".env.local"), "VITE_OMGEVING=productie\n");
    zetTestomgeving({ map });
    expect(readFileSync(join(map, ".env.development.local"), "utf8")).toBe("VITE_OMGEVING=test\n");
    expect(readFileSync(join(map, ".env.local"), "utf8")).toBe("VITE_OMGEVING=productie\n");
    expect(zonderTestomgeving("A=1\nVITE_OMGEVING='test'\n")).toBe("A=1\n");
    expect(metTestomgeving("VITE_OMGEVING=iets\nB=2\n")).toBe("B=2\nVITE_OMGEVING=test\n");
  });
});
