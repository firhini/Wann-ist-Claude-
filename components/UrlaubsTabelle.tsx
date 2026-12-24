import type { Urlaubsblock } from "@/data/brueckentage";
import { datumTafel, plural, zeitraumKurz } from "@/lib/format";
import { gleicherTag } from "@/lib/zeit";

/** Urlaubsspannen eines Jahres: was man nimmt, was man bekommt. Optional mit Ferienspalte. */
export function UrlaubsTabelle({
  titel,
  bloecke,
  ferien,
}: {
  titel: string;
  bloecke: Urlaubsblock[];
  ferien?: (b: Urlaubsblock) => string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="tabelle">
        <caption className="sr-only">{titel}</caption>
        <thead>
          <tr>
            <th scope="col">Urlaub nehmen</th>
            <th scope="col" className="rechts">
              Urlaub
            </th>
            <th scope="col" className="rechts">
              Frei
            </th>
            <th scope="col" className="lg:pl-6">Am Stück frei</th>
            <th scope="col">Rund um</th>
            {ferien && <th scope="col">Schulferien</th>}
          </tr>
        </thead>
        <tbody>
          {bloecke.map((b) => (
            <tr key={`${zeitraumKurz(b.von, b.bis)}-${b.urlaubstage}`}>
              <th scope="row" className="mono text-daten align-baseline text-ink">
                {b.urlaub.map((u) => (
                  <span key={datumTafel(u.von)} className="block whitespace-nowrap">
                    {gleicherTag(u.von, u.bis) ? datumTafel(u.von) : `${datumTafel(u.von)} bis ${datumTafel(u.bis)}`}{" "}
                  </span>
                ))}
              </th>
              <td className="mono text-daten rechts whitespace-nowrap">
                {b.urlaubstage}
                <span className="max-sm:sr-only"> {plural(b.urlaubstage, "Tag", "Tage")}</span>
              </td>
              <td className="mono text-daten rechts whitespace-nowrap font-medium text-orchid-deep">
                {b.frei}
                <span className="max-sm:sr-only"> Tage</span>
              </td>
              <td className="mono text-daten whitespace-nowrap lg:pl-6">{zeitraumKurz(b.von, b.bis)}</td>
              <td className="min-w-64">{b.feiertage.join(", ")}</td>
              {ferien && <td className="min-w-48">{ferien(b)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
