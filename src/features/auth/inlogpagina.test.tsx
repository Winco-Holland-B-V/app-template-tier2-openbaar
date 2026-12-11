// @vitest-environment node
import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";
import type { Inlogstand, Inloguitkomst } from "./inloggen.server";
import { IngelogdAls, Inlogpagina } from "./inlogpagina";
import { fout } from "./mailcode";

/**
 * De inlogpagina zoals de server haar maakt, zonder browser: elk onderdeel is een gewoon
 * formulier dat ook zonder JavaScript werkt. De stappen zelf test inloggen.server.test.ts;
 * hier staat wat er op het scherm komt.
 */
const BASIS = {
  metMail: true,
  vooraf: false,
  knoppen: ["cloudflare" as const],
  robotSleutel: null,
  volgende: "/",
};

/** Wat de pagina nu tekent; `teken` zet het klaar. */
let nu: { stand: Inlogstand; uitkomst?: Inloguitkomst };

function Pagina() {
  return <Inlogpagina stand={nu.stand} uitkomst={nu.uitkomst} merk="Voorbeeldwinkel" />;
}

function teken(stand: Inlogstand, uitkomst?: Inloguitkomst, adres = "/login") {
  nu = { stand, uitkomst };
  const Stub = createRoutesStub([{ path: "/login", Component: Pagina }]);
  return renderToString(<Stub initialEntries={[adres]} />);
}

const formulieren = (pagina: string) =>
  [...pagina.matchAll(/<form[^>]*>[\s\S]*?<\/form>/g)].map((treffer) => treffer[0]);

describe("de inlogpagina, kant-en-klaar van de server", () => {
  it("het begin: een adresveld voor klanten en de knop voor medewerkers, elk een formulier met POST", () => {
    const pagina = teken({ ...BASIS, stap: "adres", email: "", fout: null });
    expect(pagina).toContain("Voorbeeldwinkel");
    expect(pagina).toContain("Inloggen</h1>");
    expect(pagina).toContain("Je krijgt een mail met een code van tien cijfers.");
    expect(pagina).toContain("Werk je hier? Gebruik de knop Inloggen voor medewerkers.");
    const lijst = formulieren(pagina);
    expect(lijst).toHaveLength(2);
    for (const formulier of lijst) {
      expect(formulier).toContain('method="post"');
      expect(formulier).toContain('action="/login"');
    }
    expect(lijst[0]).toContain('name="doe" value="vraag"');
    expect(lijst[0]).toContain('name="email"');
    expect(lijst[1]).toContain('name="doe" value="dienst"');
    expect(lijst[1]).toContain('name="dienst" value="cloudflare"');
    // Zonder sleutel geen controle tegen robots op de pagina.
    expect(pagina).not.toContain("robotcontrole");
  });

  it("het pad waar de bezoeker heen wilde blijft in het adres van elk formulier", () => {
    const pagina = teken(
      { ...BASIS, stap: "adres", email: "", fout: null, volgende: "/wagen" },
      undefined,
      "/login?volgende=%2Fwagen",
    );
    for (const formulier of formulieren(pagina)) {
      expect(formulier).toContain('action="/login?volgende=%2Fwagen"');
    }
  });

  it("een fout bij het adres staat bij het veld; het ingevulde adres blijft staan, als tekst", () => {
    const pagina = teken(
      { ...BASIS, stap: "adres", email: "", fout: null },
      {
        soort: "adres",
        email: '"><script>alert(1)</script>',
        fout: fout("adres"),
      },
    );
    expect(pagina).toContain("Dit lijkt geen geldig e-mailadres.");
    expect(pagina).not.toContain("<script>alert(1)</script>");
    expect(pagina).toContain("&lt;script&gt;");
  });

  it("een weigering van de inlogdienst staat los van het adresveld", () => {
    const pagina = teken({ ...BASIS, stap: "adres", email: "", fout: fout("bevestig-adres") });
    expect(pagina).toContain("Je e-mailadres moet nog één keer bevestigd worden.");
    expect(pagina).not.toContain('id="email-fout"');
  });

  it("wie zijn adres nog moet bevestigen, ziet het formulier voor klanten niet (Stack#128)", () => {
    // Een medewerker die daar zijn adres invult, krijgt een klantaccount en sluit zichzelf buiten.
    for (const vooraf of [false, true]) {
      const pagina = teken({
        ...BASIS,
        vooraf,
        stap: "adres",
        email: "",
        fout: fout("bevestig-adres"),
      });
      expect(pagina).toContain("klik op de link in die mail");
      const lijst = formulieren(pagina);
      expect(lijst).toHaveLength(1);
      expect(lijst[0]).toContain('name="dienst" value="cloudflare"');
      expect(pagina).not.toContain('name="email"');
    }
    // Elke andere weigering laat het formulier staan.
    const ander = teken({ ...BASIS, stap: "adres", email: "", fout: fout("dienst") });
    expect(formulieren(ander)).toHaveLength(2);
  });

  it("de code: het veld voor de telefoon, het adres erbij, opnieuw sturen en een ander adres als formulier", () => {
    const pagina = teken({
      ...BASIS,
      stap: "code",
      email: "klant@voorbeeld.nl",
      verstuurdOp: 1_700_000_000_000,
      wachtNog: 0,
      fout: null,
      melding: "Er is een nieuwe code verstuurd.",
    });
    expect(pagina).toContain("Vul de code in</h1>");
    expect(pagina).toContain("klant@voorbeeld.nl");
    expect(pagina).toContain('autoComplete="one-time-code"');
    expect(pagina).toContain('inputMode="numeric"');
    expect(pagina).toContain("Er is een nieuwe code verstuurd.");
    const doe = formulieren(pagina).map((f) => /name="doe" value="([^"]+)"/.exec(f)?.[1]);
    expect(doe).toEqual(["code", "opnieuw", "ander-adres"]);
    expect(formulieren(pagina)[0]).toContain('name="email" value="klant@voorbeeld.nl"');
    // Zonder JavaScript is de knop voor een nieuwe code gewoon te gebruiken.
    expect(formulieren(pagina)[1]).not.toContain('disabled=""');
  });

  it("een foute code houdt de pagina op de code, ook als het geheugen van de pagina al leeg is", () => {
    const pagina = teken(
      { ...BASIS, stap: "adres", email: "", fout: null },
      {
        soort: "code",
        email: "klant@voorbeeld.nl",
        verstuurdOp: null,
        fout: fout("code"),
      },
    );
    expect(pagina).toContain("Vul de code in</h1>");
    expect(pagina).toContain("Deze code klopt niet.");
  });

  it("de link uit de mail: een knop in een formulier naar hetzelfde adres, met de waarschuwing als de mail hier niet is aangevraagd", () => {
    const adres = "/login?token_hash=pkce_0123456789abcdef&type=email";
    const vreemd = teken({ ...BASIS, stap: "link", hierAangevraagd: false }, undefined, adres);
    expect(vreemd).toContain("Heb je deze mail zelf aangevraagd?");
    expect(vreemd).toContain("dan kom je in het account van die ander");
    const [formulier] = formulieren(vreemd);
    expect(formulier).toContain('method="post"');
    expect(formulier).toContain('action="/login?token_hash=pkce_0123456789abcdef&amp;type=email"');
    expect(formulier).toContain('name="doe" value="link"');

    const zelf = teken({ ...BASIS, stap: "link", hierAangevraagd: true }, undefined, adres);
    expect(zelf).toContain("Je bent er bijna.");
    expect(zelf).not.toContain("link-waarschuwing");
  });

  it("naar de inlogdienst: zonder JavaScript stuurt de browser zelf door, en er staat een link", () => {
    const naar =
      "https://abcdefghijklmnopqrst.supabase.co/auth/v1/authorize?provider=custom%3Acloudflare&code_challenge=x";
    const pagina = teken(
      { ...BASIS, stap: "adres", email: "", fout: null },
      {
        soort: "naar-dienst",
        naar,
      },
    );
    const veilig = naar.replaceAll("&", "&amp;");
    expect(pagina).toContain(
      `<noscript><meta http-equiv="refresh" content="0;url=${veilig}"/></noscript>`,
    );
    expect(pagina).toContain(`href="${veilig}"`);
  });

  it("al ingelogd: verder, uitloggen als formulier, en de knop voor medewerkers alleen als die zin heeft", () => {
    const klant = teken({
      ...BASIS,
      stap: "ingelogd",
      adres: "klant@voorbeeld.nl",
      medewerkersknop: true,
      volgende: "/wagen",
    });
    expect(klant).toContain("Je bent al ingelogd</h1>");
    expect(klant).toContain("klant@voorbeeld.nl");
    expect(klant).toContain('href="/wagen"');
    const doe = formulieren(klant).map((f) => /name="doe" value="([^"]+)"/.exec(f)?.[1]);
    expect(doe).toEqual(["dienst", "uitloggen"]);

    const medewerker = teken({
      ...BASIS,
      stap: "ingelogd",
      adres: "baas@klant.nl",
      medewerkersknop: false,
    });
    expect(medewerker).not.toContain("Inloggen voor medewerkers");
  });

  it("met de controle tegen robots: het vak voor Turnstile en een regel voor wie geen JavaScript heeft", () => {
    const pagina = teken({
      ...BASIS,
      robotSleutel: "1x00000000000000000000AA",
      stap: "adres",
      email: "",
      fout: null,
    });
    expect(pagina).toContain('data-testid="robotcontrole"');
    expect(pagina).toContain("Zet JavaScript aan om een code aan te vragen");
  });

  it("alleen lokaal en in de tests: het formulier met een wachtwoord, en de testlogin zonder wachtwoord in de pagina", () => {
    const pagina = teken({
      ...BASIS,
      metMail: false,
      knoppen: [],
      stap: "wachtwoord",
      testlogin: "testgebruiker@stagetwo.nl",
      fout: null,
    });
    const doe = formulieren(pagina).map((f) => /name="doe" value="([^"]+)"/.exec(f)?.[1]);
    expect(doe).toEqual(["testlogin", "wachtwoord"]);
    expect(pagina).toContain("testgebruiker@stagetwo.nl");
    expect(formulieren(pagina)[0]).not.toContain('type="password"');
  });
});

describe("de stand vooraf", () => {
  const VOORAF = { ...BASIS, vooraf: true, knoppen: ["cloudflare" as const, "google" as const] };

  it("het begin: Stuur me een code, daaronder Doorgaan met Google, de knop voor medewerkers en klein Inloggen met wachtwoord", () => {
    const pagina = teken({ ...VOORAF, stap: "adres", email: "", fout: null });
    expect(pagina).toContain("Stuur me een code");
    expect(pagina).toContain("Doorgaan met Google");
    expect(pagina).toContain(
      "Medewerker? Log in met de knop Inloggen voor medewerkers, niet met Google.",
    );
    expect(pagina).toContain('href="/login?met=wachtwoord"');
    const lijst = formulieren(pagina);
    const doe = lijst.map((f) => /name="doe" value="([^"]+)"/.exec(f)?.[1]);
    expect(doe).toEqual(["vraag", "dienst", "dienst"]);
    // Google eerst, de knop voor medewerkers als laatste.
    expect(lijst[1]).toContain('name="dienst" value="google"');
    expect(lijst[2]).toContain('name="dienst" value="cloudflare"');
    // De oude regel van de stand code staat er niet.
    expect(pagina).not.toContain("Werk je hier?");
  });

  it("zonder Google: geen knop en geen zin over Google; het pad waar de bezoeker heen wilde gaat mee", () => {
    const pagina = teken(
      {
        ...VOORAF,
        knoppen: ["cloudflare"],
        stap: "adres",
        email: "",
        fout: null,
        volgende: "/wagen",
      },
      undefined,
      "/login?volgende=%2Fwagen",
    );
    expect(pagina).not.toContain("Google");
    expect(pagina).toContain('href="/login?met=wachtwoord&amp;volgende=%2Fwagen"');
  });

  it("een verbruikte link: de melding bij het adresveld en Stuur me een code", () => {
    const pagina = teken({ ...VOORAF, stap: "adres", email: "", fout: fout("link") });
    expect(pagina).toContain("Deze link is verlopen of al gebruikt.");
    expect(pagina).toContain("Stuur me een code");
  });

  it("de link uit de mail: geen waarschuwing, één knop voor wie geen JavaScript heeft", () => {
    const adres = "/login?token_hash=pkce_0123456789abcdef&type=invite";
    const pagina = teken({ ...VOORAF, stap: "link", hierAangevraagd: false }, undefined, adres);
    expect(pagina).not.toContain("link-waarschuwing");
    expect(pagina).toContain("Je wordt ingelogd.");
    const [formulier] = formulieren(pagina);
    expect(formulier).toContain('method="post"');
    expect(formulier).toContain('action="/login?token_hash=pkce_0123456789abcdef&amp;type=invite"');
    expect(formulier).toContain('name="doe" value="link"');
  });

  it("de code bij vooraf: geen vaste duur in het scherm (die staat in de mail)", () => {
    const pagina = teken({
      ...VOORAF,
      stap: "code",
      email: "klant@voorbeeld.nl",
      verstuurdOp: 1_700_000_000_000,
      wachtNog: 0,
      fout: null,
      melding: null,
    });
    // De duur staat in de mail (link_geldig_dagen in toegang.json), niet vast in het scherm.
    expect(pagina).not.toContain("werkt een dag");
    expect(pagina).not.toContain("kwartier");
    expect(pagina).toContain("Je kunt ook op de link in de mail klikken.");
  });

  it("inloggen met wachtwoord: geen Wachtwoord vergeten, maar terug naar de code", () => {
    const pagina = teken(
      { ...VOORAF, stap: "wachtwoord", testlogin: null, fout: null },
      undefined,
      "/login?met=wachtwoord",
    );
    expect(pagina).toContain('type="password"');
    expect(pagina).not.toContain("/wachtwoord-vergeten");
    expect(pagina).toContain('href="/login"');
    expect(pagina).toContain("Log in met een code per mail.");
  });
});

describe("IngelogdAls", () => {
  it("toont het adres, en niets als er niet net is ingelogd", () => {
    expect(renderToString(<IngelogdAls adres="klant@voorbeeld.nl" />)).toContain(
      "klant@voorbeeld.nl",
    );
    expect(renderToString(<IngelogdAls adres={null} />)).toBe("");
  });
});
