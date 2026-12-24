import type { Metadata } from "next";
import Link from "next/link";
import { FaqListe } from "@/components/FaqListe";
import { HubKopf } from "@/components/HubKopf";
import { JsonLd } from "@/components/JsonLd";
import { arbeitstageImJahr, arbeitstageJeMonat, brueckenPfad, planjahr } from "@/data/brueckentage";
import { BUNDESLAENDER } from "@/data/bundeslaender";
import type { Faq } from "@/lib/countdown";
import { MONATE } from "@/lib/format";
import { type Krume, metadaten, schemaFaq, schemaKrumen, schemaWebPage } from "@/lib/seo";
import { plusTage, tag, tageImJahr, tagVon, wochentag } from "@/lib/zeit";

export const revalidate = 3600;

const krumen: Krume[] = [
  { name: "Start", pfad: "/" },
  { name: "Arbeitstage", pfad: "/arbeitstage" },
];

function daten(jahr: number) {
  const laender = BUNDESLAENDER.map((b) => ({ b, monate: arbeitstageJeMonat(b.code, jahr), summe: arbeitstageImJahr(b.code, jahr) }));
  const summen = laender.map((l) => l.summe);
  const min = Math.min(...summen);
  const max = Math.max(...summen);
  let wochentage = 0;
  for (let i = 0; i < tageImJahr(jahr); i++) if (![0, 6].includes(wochentag(plusTage(tag(jahr, 1, 1), i)))) wochentage++;
  return { jahr, laender, min, max, wochentage, namen: (n: number) => laender.filter((l) => l.summe === n).map((l) => l.b.name) };
}

function liste(teile: string[]): string {
  return teile.length < 2 ? (teile[0] ?? "") : `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

function kernsatz(d: ReturnType<typeof daten>): string {
  return `${d.jahr} hat je nach Bundesland ${d.min} bis ${d.max} Arbeitstage. Am wenigsten sind es in ${liste(d.namen(d.min))}.`;
}

export function generateMetadata(): Metadata {
  const d = daten(planjahr(tagVon(new Date())));
  return metadaten({
    titel: `Arbeitstage ${d.jahr} nach Bundesland und Monat`,
    beschreibung: `${kernsatz(d)} Tabelle für alle 16 Länder und 12 Monate, Feiertage abgezogen.`,
    pfad: "/arbeitstage",
    og: { t: `Arbeitstage ${d.jahr}`, z: String(d.max), e: "Tage" },
  });
}

function Matrix({ d }: { d: ReturnType<typeof daten> }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabelle matrix">
        <caption className="sr-only">Arbeitstage {d.jahr} je Bundesland und Monat</caption>
        <thead>
          <tr>
            <th scope="col">Bundesland</th>
            {MONATE.map((m) => (
              <th key={m} scope="col" className="rechts" abbr={m}>
                {m.slice(0, 3)}
              </th>
            ))}
            <th scope="col" className="rechts">
              Jahr
            </th>
          </tr>
        </thead>
        <tbody>
          {d.laender.map((l) => (
            <tr key={l.b.code}>
              <th scope="row" className="text-klein whitespace-nowrap text-ink">
                <Link href={brueckenPfad(l.b.code)} className="link-still">
                  {l.b.name}
                </Link>
              </th>
              {l.monate.map((n, i) => (
                <td key={MONATE[i]} className="mono text-daten rechts">
                  {n}
                </td>
              ))}
              <td className="mono text-daten rechts font-medium text-orchid-deep">{l.summe}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Seite() {
  const jahr = planjahr(tagVon(new Date()));
  const d = daten(jahr);
  const f = daten(jahr + 1);
  const v = daten(jahr - 1);
  const faq: Faq[] = [
    {
      q: `Wie viele Arbeitstage hat ${jahr}?`,
      a: `${jahr} hat ${d.wochentage} Tage von Montag bis Freitag. Nach Abzug der landesweiten gesetzlichen Feiertage bleiben ${d.min} bis ${d.max} Arbeitstage. Die meisten haben ${liste(d.namen(d.max))}.`,
    },
    {
      q: "Zählen Heiligabend und Silvester als Arbeitstage?",
      a: "Ja. Beide sind keine gesetzlichen Feiertage, deshalb stehen sie hier als Arbeitstage, wenn sie auf Montag bis Freitag fallen. Viele Tarifverträge und Betriebe geben ganz oder halb frei.",
    },
    {
      q: "Wie viele Tage arbeite ich wirklich?",
      a: `Zieh von der Zahl deines Bundeslandes deinen Urlaub ab. Bei 30 Urlaubstagen und ${d.max} Arbeitstagen bleiben ${d.max - 30} Tage, Krankheit nicht gerechnet. Wie du den Urlaub geschickt legst, zeigen die [Brückentage ${jahr}](/brueckentage).`,
    },
    {
      q: "Was ist der Unterschied zwischen Arbeitstag und Werktag?",
      a: "Werktage sind nach dem Bundesurlaubsgesetz alle Kalendertage, die nicht Sonn- oder gesetzliche Feiertage sind, also auch der Samstag. Arbeitstage sind die Tage, an denen man tatsächlich arbeitet, meist Montag bis Freitag.",
    },
  ];
  return (
    <>
      <JsonLd
        daten={[
          schemaWebPage({ titel: `Arbeitstage ${jahr}`, beschreibung: kernsatz(d), pfad: "/arbeitstage" }),
          schemaKrumen(krumen),
          schemaFaq(faq),
        ]}
      />
      <HubKopf
        krumen={krumen}
        h1={`Arbeitstage ${jahr}`}
        zeilenTitel="Im Vergleich"
        zeilen={[
          { label: `Montage bis Freitage ${jahr}`, wert: String(d.wochentage) },
          { label: `Arbeitstage ${jahr}`, wert: `${d.min} bis ${d.max}` },
          { label: `Arbeitstage ${jahr - 1}`, wert: `${v.min} bis ${v.max}` },
          { label: `Arbeitstage ${jahr + 1}`, wert: `${f.min} bis ${f.max}` },
        ]}
      >
        <p>{kernsatz(d)}</p>
      </HubKopf>
      <section className="blatt mt-12">
        <h2 className="text-kopf mb-5">Arbeitstage {jahr} nach Monat</h2>
        <Matrix d={d} />
        <p className="mono text-fein mt-3 max-w-text text-ink-soft">
          Montag bis Freitag ohne landesweite gesetzliche Feiertage. Feiertage, die nur in einzelnen Gemeinden gelten,
          sind nicht abgezogen: Mariä Himmelfahrt in Bayern, Fronleichnam in Teilen von Sachsen und Thüringen.
        </p>
      </section>
      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Arbeitstage {jahr + 1} nach Monat</h2>
        <Matrix d={f} />
      </section>
      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Häufige Fragen</h2>
        <FaqListe faq={faq} />
      </section>
    </>
  );
}
