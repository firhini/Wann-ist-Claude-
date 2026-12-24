import type { Metadata } from "next";
import Link from "next/link";
import { FaqListe } from "@/components/FaqListe";
import { HubKopf } from "@/components/HubKopf";
import { JsonLd } from "@/components/JsonLd";
import { UrlaubsTabelle } from "@/components/UrlaubsTabelle";
import {
  arbeitstageImJahr,
  besteMit,
  brueckenPfad,
  echteBrueckentage,
  feiertageNachLage,
  nochMoeglich,
  planjahr,
  urlaubsbloecke,
} from "@/data/brueckentage";
import { BUNDESLAENDER } from "@/data/bundeslaender";
import { GESETZLICH } from "@/data/feiertage-laender";
import type { Faq } from "@/lib/countdown";
import { datumMitWochentag, datumOhneJahr, wochentagName, zeitraumKurz } from "@/lib/format";
import { type Krume, metadaten, schemaFaq, schemaKrumen, schemaWebPage } from "@/lib/seo";
import { type Tag, tagVon, wochentag } from "@/lib/zeit";

export const revalidate = 3600;

const krumen: Krume[] = [
  { name: "Start", pfad: "/" },
  { name: "Brückentage", pfad: "/brueckentage" },
];

function daten(heute: Tag) {
  const jahr = planjahr(heute);
  const bloecke = nochMoeglich(urlaubsbloecke(null, jahr), heute);
  const bundesweit = GESETZLICH.filter((f) => f.laender === "alle")
    .map((f) => ({ name: f.name, tag: f.datum(jahr) as Tag }))
    .map((f) => ({ ...f, werktag: ![0, 6].includes(wochentag(f.tag)) }));
  return { jahr, bloecke, bruecken: echteBrueckentage(null, jahr), beste: besteMit(bloecke, 4), bundesweit };
}

function kernsatz(d: ReturnType<typeof daten>): string {
  const werktags = d.bundesweit.filter((f) => f.werktag).length;
  return `${d.jahr} fallen ${werktags} von ${d.bundesweit.length} bundesweiten Feiertagen auf einen Wochentag.${
    d.beste
      ? ` Mit vier Urlaubstagen gibt es trotzdem überall bis zu ${d.beste.frei} freie Tage am Stück, zum Beispiel vom ${zeitraumKurz(d.beste.von, d.beste.bis)}.`
      : ""
  }`;
}

export function generateMetadata(): Metadata {
  const d = daten(tagVon(new Date()));
  return metadaten({
    titel: `Brückentage ${d.jahr}: Urlaub planen in allen Bundesländern`,
    beschreibung: `${kernsatz(d)} Tabellen für jedes Bundesland.`,
    pfad: "/brueckentage",
    og: { t: `Brückentage ${d.jahr}`, z: String(d.beste?.frei ?? 0), e: "Tage frei" },
  });
}

export default function Seite() {
  const now = new Date();
  const d = daten(tagVon(now));
  const { jahr, bloecke, bruecken, bundesweit } = d;
  const laender = BUNDESLAENDER.map((b) => ({
    b,
    bruecken: echteBrueckentage(b.code, jahr),
    lage: feiertageNachLage(b.code, jahr),
    arbeitstage: arbeitstageImJahr(b.code, jahr),
  }));
  const wochenende = bundesweit.filter((f) => !f.werktag);
  const faq: Faq[] = [
    {
      q: "Was ist ein Brückentag?",
      a: "Ein einzelner Arbeitstag zwischen einem Feiertag und dem Wochenende, meist ein Freitag nach einem Donnerstagsfeiertag oder ein Montag vor einem Dienstagsfeiertag. In Österreich heißt er Fenstertag.",
    },
    {
      q: `Welche Brückentage gibt es ${jahr} in ganz Deutschland?`,
      a: bruecken.length
        ? `${bruecken.map((x) => `${datumMitWochentag(x.tag)} (${x.feiertag})`).join("; ")}. Weitere kommen in den Ländern dazu, die eigene Feiertage haben.`
        : "Keinen, der überall gilt. In einzelnen Ländern gibt es welche durch eigene Feiertage.",
    },
    {
      q: `Welche Feiertage fallen ${jahr} auf ein Wochenende?`,
      a: wochenende.length
        ? `Von den bundesweiten: ${wochenende.map((f) => `${f.name} (${wochentagName(f.tag)}, ${datumOhneJahr(f.tag)})`).join(", ")}. Nachgeholt werden sie in Deutschland nicht.`
        : "Von den bundesweiten Feiertagen keiner.",
    },
    {
      q: "Wie ist gerechnet?",
      a: "Mit einer Fünf-Tage-Woche von Montag bis Freitag und den gesetzlichen Feiertagen des jeweiligen Landes. Heiligabend und Silvester zählen als Arbeitstage, weil sie keine gesetzlichen Feiertage sind. Viele Betriebe geben dort ganz oder halb frei, dann reicht entsprechend weniger Urlaub.",
    },
  ];
  return (
    <>
      <JsonLd
        daten={[
          schemaWebPage({ titel: `Brückentage ${jahr}`, beschreibung: kernsatz(d), pfad: "/brueckentage" }),
          schemaKrumen(krumen),
          schemaFaq(faq),
        ]}
      />
      <HubKopf
        krumen={krumen}
        h1={`Brückentage ${jahr}`}
        zeilenTitel="Bundesweite Feiertage"
        zeilen={bundesweit.map((f) => ({
          label: f.name,
          wert: `${wochentagName(f.tag).slice(0, 2)}, ${datumOhneJahr(f.tag)}`,
        }))}
      >
        <p>{kernsatz(d)}</p>
      </HubKopf>

      <section className="blatt mt-12">
        <h2 className="text-kopf mb-5">Brückentage {jahr} nach Bundesland</h2>
        <div className="overflow-x-auto">
          <table className="tabelle">
            <caption className="sr-only">Brückentage, Feiertage und Arbeitstage {jahr} je Bundesland</caption>
            <thead>
              <tr>
                <th scope="col">Bundesland</th>
                <th scope="col">Echte Brückentage</th>
                <th scope="col" className="rechts">
                  Feiertage Mo bis Fr
                </th>
                <th scope="col" className="rechts">
                  Arbeitstage
                </th>
              </tr>
            </thead>
            <tbody>
              {laender.map((l) => (
                <tr key={l.b.code}>
                  <th scope="row" className="display text-zeile text-ink">
                    <Link href={brueckenPfad(l.b.code)} className="link-still">
                      {l.b.name}
                    </Link>
                  </th>
                  <td className="mono text-daten">
                    {l.bruecken.map((x) => datumOhneJahr(x.tag)).join(", ") || "keiner"}
                  </td>
                  <td className="mono text-daten rechts">{l.lage.werktags.length}</td>
                  <td className="mono text-daten rechts">{l.arbeitstage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Klappt in jedem Bundesland</h2>
        <UrlaubsTabelle titel={`Urlaubsspannen ${jahr} mit bundesweiten Feiertagen`} bloecke={bloecke} />
        <p className="mono text-fein mt-3 max-w-text text-ink-soft">
          Hier zählen nur Feiertage, die überall gelten. In Ländern mit zusätzlichen Feiertagen ist mehr möglich, die
          Länderseiten rechnen das aus.
        </p>
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Vorschau auf {jahr + 1}</h2>
        <UrlaubsTabelle
          titel={`Urlaubsspannen ${jahr + 1} mit bundesweiten Feiertagen`}
          bloecke={urlaubsbloecke(null, jahr + 1)}
        />
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Häufige Fragen</h2>
        <FaqListe faq={faq} />
        <p className="mt-6 max-w-text">
          Zum Weiterplanen: <Link href="/arbeitstage" className="link">Arbeitstage {jahr}</Link>,{" "}
          <Link href="/feiertage" className="link">alle Feiertage</Link> und{" "}
          <Link href="/ferien" className="link">die Schulferien der Länder</Link>.
        </p>
      </section>
    </>
  );
}
