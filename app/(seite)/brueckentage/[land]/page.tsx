import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqListe } from "@/components/FaqListe";
import { HubKopf } from "@/components/HubKopf";
import { JsonLd } from "@/components/JsonLd";
import { UrlaubsTabelle } from "@/components/UrlaubsTabelle";
import {
  arbeitstageImJahr,
  arbeitstageJeMonat,
  besteMit,
  brueckenPfad,
  echteBrueckentage,
  feiertageNachLage,
  ferienImBlock,
  langeWochenenden,
  nochMoeglich,
  planjahr,
  urlaubsbloecke,
} from "@/data/brueckentage";
import { BUNDESLAENDER, type Bundesland, land as landVon, landNachSlug } from "@/data/bundeslaender";
import { feiertageImLand } from "@/data/feiertage-laender";
import type { Faq } from "@/lib/countdown";
import { MONATE, datumMitWochentag, datumOhneJahr, plural, wochentagName, zeitraumKurz } from "@/lib/format";
import { type Krume, metadaten, schemaFaq, schemaKrumen, schemaWebPage } from "@/lib/seo";
import { type Tag, tagVon } from "@/lib/zeit";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return BUNDESLAENDER.map((b) => ({ land: b.slug }));
}

type Props = { params: Promise<{ land: string }> };

function liste(teile: string[]): string {
  return teile.length < 2 ? (teile[0] ?? "") : `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

function daten(b: Bundesland, heute: Tag) {
  const jahr = planjahr(heute);
  const bloecke = nochMoeglich(urlaubsbloecke(b.code, jahr), heute);
  return {
    jahr,
    bloecke,
    bruecken: echteBrueckentage(b.code, jahr),
    lage: feiertageNachLage(b.code, jahr),
    beste: besteMit(bloecke, 4),
  };
}

function kernsatz(b: Bundesland, d: ReturnType<typeof daten>): string {
  const n = d.bruecken.length;
  const teil1 =
    n === 0
      ? `${d.jahr} gibt es ${b.inName} keinen echten Brückentag.`
      : `${d.jahr} gibt es ${b.inName} ${n === 1 ? "einen Brückentag" : `${n} Brückentage`}: ${liste(d.bruecken.map((x) => datumOhneJahr(x.tag)))}.`;
  const teil2 = d.beste
    ? ` Mit vier Urlaubstagen sind bis zu ${d.beste.frei} freie Tage am Stück drin, zum Beispiel vom ${zeitraumKurz(d.beste.von, d.beste.bis)}.`
    : "";
  return teil1 + teil2;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { land } = await params;
  const b = landNachSlug(land);
  if (!b) return {};
  const d = daten(b, tagVon(new Date()));
  return metadaten({
    titel: `Brückentage ${d.jahr} ${b.name}${d.beste ? `: 4 Tage Urlaub, ${d.beste.frei} Tage frei` : ""}`,
    beschreibung: kernsatz(b, d),
    pfad: brueckenPfad(b.code),
    og: { t: `Brückentage ${d.jahr} ${b.name}`, z: String(d.beste?.frei ?? d.bruecken.length), e: d.beste ? "Tage frei" : "Tage" },
  });
}

export default async function Seite({ params }: Props) {
  const { land } = await params;
  const b = landNachSlug(land);
  if (!b) notFound();
  const now = new Date();
  const heute = tagVon(now);
  const d = daten(b, heute);
  const { jahr, bloecke, bruecken, lage, beste } = d;
  const folge = jahr + 1;
  const folgeBloecke = urlaubsbloecke(b.code, folge);
  const lang = langeWochenenden(b.code, jahr);
  const monate = arbeitstageJeMonat(b.code, jahr);
  const gesamt = arbeitstageImJahr(b.code, jahr);
  const nurTeilweise = feiertageImLand(b.code, jahr, true).filter((f) => f.teilweise);
  const pfad = brueckenPfad(b.code);
  const feiertageGesamt = lage.werktags.length + lage.wochenende.length;
  const krumen: Krume[] = [
    { name: "Start", pfad: "/" },
    { name: "Brückentage", pfad: "/brueckentage" },
    { name: b.name, pfad },
  ];

  const faq: Faq[] = [
    {
      q: `Wie viele Brückentage gibt es ${jahr} ${b.inName}?`,
      a:
        bruecken.length === 0
          ? `Keinen, wenn man nur einzelne Arbeitstage zwischen Feiertag und Wochenende zählt.`
          : `${bruecken.length === 1 ? "Einen" : bruecken.length}: ${bruecken.map((x) => `${datumMitWochentag(x.tag)} (${x.feiertag})`).join("; ")}. Ein Urlaubstag bringt dort ${bruecken[0]?.frei} freie Tage am Stück.`,
    },
    {
      q: `Wie viele Feiertage fallen ${jahr} ${b.inName} auf einen Wochentag?`,
      a: `${lage.werktags.length} von ${feiertageGesamt} landesweiten gesetzlichen Feiertagen liegen zwischen Montag und Freitag.${
        lage.wochenende.length
          ? ` Auf ein Wochenende fallen ${liste(lage.wochenende.map((f) => `${f.name} (${wochentagName(f.tag)})`))}.`
          : ""
      }`,
    },
    {
      q: `Wie viele Arbeitstage hat ${jahr} ${b.inName}?`,
      a: `${gesamt}, gerechnet von Montag bis Freitag und ohne die landesweiten gesetzlichen Feiertage. Den Vergleich aller Länder zeigt die Seite [Arbeitstage ${jahr}](/arbeitstage).`,
    },
    {
      q: "Muss der Arbeitgeber den Brückentag freigeben?",
      a: "Nein, ein Brückentag ist ein normaler Arbeitstag und kostet einen Urlaubstag. Nach § 7 des Bundesurlaubsgesetzes sind die Wünsche der Beschäftigten zu berücksichtigen, außer es sprechen dringende betriebliche Belange oder vorrangige Wünsche anderer dagegen.",
    },
  ];

  return (
    <>
      <JsonLd
        daten={[
          schemaWebPage({ titel: `Brückentage ${jahr} ${b.name}`, beschreibung: kernsatz(b, d), pfad }),
          schemaKrumen(krumen),
          schemaFaq(faq),
        ]}
      />
      <HubKopf
        krumen={krumen}
        h1={`Brückentage ${jahr} ${b.inName}`}
        zeilenTitel={`${b.name} ${jahr}`}
        zeilen={[
          { label: "Echte Brückentage", wert: String(bruecken.length) },
          { label: "Feiertage Mo bis Fr", wert: `${lage.werktags.length} von ${feiertageGesamt}` },
          { label: "Lange Wochenenden", wert: String(lang.length) },
          { label: "Arbeitstage", wert: String(gesamt) },
        ]}
      >
        <p>{kernsatz(b, d)}</p>
      </HubKopf>

      <section className="blatt mt-12">
        <h2 className="text-kopf mb-5">Urlaub {jahr} mit Feiertagen verlängern</h2>
        <UrlaubsTabelle
          titel={`Urlaubsspannen ${jahr} ${b.inName}`}
          bloecke={bloecke}
          ferien={(x) => ferienImBlock(x, b.code)}
        />
        <p className="mono text-fein mt-3 max-w-text text-ink-soft">
          Gezählt für eine Fünf-Tage-Woche von Montag bis Freitag. Spannen, deren erster Urlaubstag vorbei ist, fallen
          aus der Tabelle.
        </p>
      </section>

      <section className="blatt mt-abschnitt">
        <div className="grid border-t border-ink pt-8 lg:grid-cols-12 lg:gap-x-6">
          <h2 className="text-kopf lg:col-span-4">So liegt {jahr}</h2>
          <div className="prosa max-w-text max-lg:mt-5 lg:col-span-7 lg:col-start-6">
            <p>
              {b.name} hat {feiertageGesamt} landesweite gesetzliche Feiertage. {jahr} liegen {lage.werktags.length} davon
              zwischen Montag und Freitag: {liste(lage.werktags.map((f) => `${f.name} (${wochentagName(f.tag)}, ${datumOhneJahr(f.tag)})`))}.
              {lage.wochenende.length > 0 &&
                ` ${liste(lage.wochenende.map((f) => f.name))} ${plural(lage.wochenende.length, "fällt", "fallen")} auf ein Wochenende und ${plural(lage.wochenende.length, "bringt", "bringen")} keinen zusätzlichen freien Tag.`}
            </p>
            {lang.length > 0 && (
              <p>
                Ganz ohne Urlaub gibt es {lang.length === 1 ? "ein langes Wochenende" : `${lang.length} lange Wochenenden`}:{" "}
                {liste(lang.map((x) => `${zeitraumKurz(x.von, x.bis)} (${x.frei} Tage)`))}.
              </p>
            )}
            {beste && (
              <p>
                Wer nur vier Urlaubstage übrig hat, holt mit der Spanne rund um {liste(beste.feiertage)} am meisten heraus:{" "}
                {beste.frei} Tage am Stück, vom {zeitraumKurz(beste.von, beste.bis)}. Steht in der Spalte Schulferien ein
                Ja, sind Reisen meist teurer und Kolleginnen und Kollegen mit Kindern fragen zur selben Zeit.
              </p>
            )}
            {nurTeilweise.map((f) => (
              <p key={f.key}>
                {f.name} ({datumOhneJahr(f.tag)}, {wochentagName(f.tag)}) ist hier nicht mitgerechnet: Der Tag gilt{" "}
                {f.teilweise}.
              </p>
            ))}
            <p>
              Alle Termine mit Countdown stehen unter <Link href={`/feiertage/${b.slug}`}>Feiertage {b.inName}</Link>, die
              Schulferien unter <Link href={`/ferien/${b.slug}`}>Ferien {b.inName}</Link>.
            </p>
          </div>
        </div>
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">
          Arbeitstage {jahr} {b.inName} nach Monat
        </h2>
        <div className="overflow-x-auto">
          <table className="tabelle">
            <caption className="sr-only">
              Arbeitstage und Feiertage {jahr} {b.inName}
            </caption>
            <thead>
              <tr>
                <th scope="col">Monat</th>
                <th scope="col">Feiertage unter der Woche</th>
                <th scope="col" className="rechts">
                  Arbeitstage
                </th>
              </tr>
            </thead>
            <tbody>
              {monate.map((n, i) => (
                <tr key={MONATE[i]}>
                  <th scope="row" className="display text-zeile text-ink">
                    {MONATE[i]}
                  </th>
                  <td>
                    {lage.werktags
                      .filter((f) => f.tag.m === i + 1)
                      .map((f) => f.name)
                      .join(", ") || "keine"}
                  </td>
                  <td className="mono text-daten rechts">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">
          Vorschau: Brückentage {folge} {b.inName}
        </h2>
        <UrlaubsTabelle
          titel={`Urlaubsspannen ${folge} ${b.inName}`}
          bloecke={folgeBloecke}
          ferien={(x) => ferienImBlock(x, b.code)}
        />
      </section>

      <section className="blatt mt-abschnitt">
        <h2 className="text-kopf mb-5">Häufige Fragen</h2>
        <FaqListe faq={faq} />
        <p className="mono text-fein mt-6 max-w-text text-ink-soft">
          Nachbarländer:{" "}
          {b.nachbarn.map((n, i) => (
            <span key={n}>
              {i > 0 && ", "}
              <Link href={brueckenPfad(n)} className="link">
                {landVon(n).name}
              </Link>
            </span>
          ))}
          . Grundlage ist das Feiertagsgesetz des Landes {b.name}, die Schulferien kommen aus dem Kalender der
          Kultusministerkonferenz.
        </p>
      </section>
    </>
  );
}
