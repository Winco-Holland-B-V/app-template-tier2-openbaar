import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "@/lib/zod";

function bestanden(map: string): string[] {
  return readdirSync(map, { withFileTypes: true }).flatMap((d) => {
    const pad = join(map, d.name);
    if (d.isDirectory()) return bestanden(pad);
    return /\.tsx?$/.test(d.name) ? [pad] : [];
  });
}

describe("zod", () => {
  it("staat zonder eval", () => {
    expect(z.config().jitless).toBe(true);
  });

  it("wordt nergens rechtstreeks geïmporteerd, alleen via @/lib/zod", () => {
    const rechtstreeks = [...bestanden("src"), ...bestanden("workers")].filter(
      (pad) =>
        pad !== join("src", "lib", "zod.ts") &&
        /from\s+["']zod(\/[^"']*)?["']/.test(readFileSync(pad, "utf8")),
    );
    expect(rechtstreeks, "importeer z uit @/lib/zod, zie de uitleg daar").toEqual([]);
  });
});
