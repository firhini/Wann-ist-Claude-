import type { NextConfig } from "next";

/**
 * Adresse der Seite. Reihenfolge: eigene Angabe (NEXT_PUBLIC_SITE_URL), sonst die Hauptadresse,
 * die Netlify beim Build in URL bereitstellt, sonst die eigene Domain. Eine netlify.app-Adresse
 * wird nie übernommen: Die Seite läuft unter nochtage.de, und nur diese Adresse soll in Canonical,
 * Sitemap und Vorschaubildern stehen. Der Wert wird fest eingebaut, damit Server und Browser
 * dieselbe Adresse kennen.
 */
const DOMAIN = "https://nochtage.de";
const netlifyUrl = process.env.URL && !/\.netlify\.app\/?$/.test(process.env.URL) ? process.env.URL : undefined;
const SEITEN_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? netlifyUrl ?? DOMAIN).replace(/\/$/, "");

const config: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_SITE_URL: SEITEN_URL },
  reactStrictMode: true,
  // Spätestens nach zwei Stunden darf keine alte Seite mehr ausgeliefert werden: Dann rechnet der Server
  // sie erst neu und antwortet danach. Ohne diese Grenze gilt ein Jahr, und selten besuchte Seiten
  // zeigten Google eine tagealte Tageszahl.
  expireTime: 7200,
  // Die OG-Schriften werden zur Laufzeit per fs gelesen und müssen ins Deployment.
  outputFileTracingIncludes: {
    "/og/[...teile]": ["./assets/og/**"],
    "/og/**": ["./assets/og/**"],
  },
  async headers() {
    return [
      // Geteilte Countdowns und Widgets gehören nicht in den Index.
      { source: "/c", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/embed/:pfad*", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
    ];
  },
};

export default config;
