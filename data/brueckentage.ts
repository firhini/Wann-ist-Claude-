import { type Tag, plusTage, tag, tagNr, wochentag } from "@/lib/zeit";
import { type BundeslandCode, land } from "./bundeslaender";
import { ferienImLand, ferienart } from "./ferien";
import { type FeiertagImLand, bundesweiterFeiertagAm, feiertagAm, feiertageImLand } from "./feiertage-laender";

/**
 * Brückentage und Arbeitstage, vollständig aus den Feiertagsgesetzen der Länder gerechnet.
 * Frei sind Samstag, Sonntag und die landesweiten gesetzlichen Feiertage. Feiertage, die nur in
 * einzelnen Gemeinden gelten, zählen nicht mit.
 */

/** Ab Oktober planen die meisten schon das nächste Jahr: Dann steht es vorn. */
export function planjahr(heute: Tag): number {
  return heute.m >= 10 ? heute.y + 1 : heute.y;
}

/** Ein Land oder null: Dann zählen nur die Feiertage, die in allen 16 Ländern gelten. */
export type Gebiet = BundeslandCode | null;

function feiertag(t: Tag, code: Gebiet): string | null {
  return code ? feiertagAm(t, code) : bundesweiterFeiertagAm(t);
}

export function istFrei(t: Tag, code: Gebiet): boolean {
  const wt = wochentag(t);
  return wt === 0 || wt === 6 || feiertag(t, code) !== null;
}

type Block = { von: Tag; bis: Tag; feiertage: string[] };

/** Alle freien Blöcke in einem Zeitraum. `feiertage` nennt nur Feiertage, die auf Mo bis Fr fallen. */
function freieBloecke(von: Tag, bis: Tag, code: Gebiet): Block[] {
  const out: Block[] = [];
  for (let t = von; tagNr(t) <= tagNr(bis); t = plusTage(t, 1)) {
    if (!istFrei(t, code)) continue;
    const wt = wochentag(t);
    const name = wt === 0 || wt === 6 ? null : feiertag(t, code);
    const letzter = out[out.length - 1];
    if (letzter && tagNr(letzter.bis) + 1 === tagNr(t)) {
      letzter.bis = t;
      if (name) letzter.feiertage.push(name);
    } else out.push({ von: t, bis: t, feiertage: name ? [name] : [] });
  }
  return out;
}

export type Urlaubsblock = {
  /** Die Arbeitstage, für die Urlaub nötig ist, als zusammenhängende Spannen. */
  urlaub: { von: Tag; bis: Tag }[];
  urlaubstage: number;
  /** Der freie Zeitraum am Stück. */
  von: Tag;
  bis: Tag;
  frei: number;
  feiertage: string[];
};

function bauen(bloecke: Block[]): Urlaubsblock {
  const erster = bloecke[0] as Block;
  const letzter = bloecke[bloecke.length - 1] as Block;
  const urlaub = bloecke.slice(1).map((b, i) => ({
    von: plusTage((bloecke[i] as Block).bis, 1),
    bis: plusTage(b.von, -1),
  }));
  return {
    urlaub,
    urlaubstage: urlaub.reduce((n, u) => n + tagNr(u.bis) - tagNr(u.von) + 1, 0),
    von: erster.von,
    bis: letzter.bis,
    frei: tagNr(letzter.bis) - tagNr(erster.von) + 1,
    feiertage: [...new Set(bloecke.flatMap((b) => b.feiertage))],
  };
}

/**
 * Lohnende Urlaubsspannen eines Jahres: höchstens neun Urlaubstage, mindestens ein Feiertag unter
 * der Woche. Für jeden freien Zeitraum mit Feiertag bleiben die Varianten übrig, zu denen es keine
 * gibt, die bei gleich viel oder weniger Urlaub mehr freie Tage bringt.
 */
export function urlaubsbloecke(code: Gebiet, jahr: number): Urlaubsblock[] {
  const bloecke = freieBloecke(tag(jahr - 1, 12, 19), tag(jahr + 1, 1, 12), code);
  const alle: Urlaubsblock[] = [];
  bloecke.forEach((_, i) => {
    for (let n = 2; n <= 5; n++) {
      const teil = bloecke.slice(i, i + n);
      if (teil.length < n) break;
      const u = bauen(teil);
      if (u.urlaubstage > 9) break;
      if (u.feiertage.length === 0) continue;
      const urlaubImJahr = u.urlaub.some((x) => x.von.y === jahr || x.bis.y === jahr);
      if (urlaubImJahr) alle.push(u);
    }
  });
  const besser = (a: Urlaubsblock, b: Urlaubsblock) =>
    a.urlaubstage <= b.urlaubstage && a.frei >= b.frei && (a.urlaubstage < b.urlaubstage || a.frei > b.frei);
  const gleicheEcke = (a: Urlaubsblock, b: Urlaubsblock) => a.feiertage.some((f) => b.feiertage.includes(f));
  return alle
    .filter((u) => !alle.some((v) => v !== u && gleicheEcke(u, v) && besser(v, u)))
    // Ein Urlaubstag soll mehr als zwei freie Tage bringen. Zwei volle Wochen dürfen auch genau zwei bringen.
    .filter((u) => u.frei / u.urlaubstage > 2 || (u.urlaubstage === 8 && u.frei >= 16))
    .sort((a, b) => tagNr(a.von) - tagNr(b.von) || a.urlaubstage - b.urlaubstage);
}

export type Brueckentag = { tag: Tag; feiertag: string; von: Tag; bis: Tag; frei: number };

/** Echte Brückentage: ein einzelner Arbeitstag zwischen zwei freien Blöcken, davon einer mit Feiertag. */
export function echteBrueckentage(code: Gebiet, jahr: number): Brueckentag[] {
  const bloecke = freieBloecke(tag(jahr - 1, 12, 19), tag(jahr + 1, 1, 12), code);
  const out: Brueckentag[] = [];
  for (let i = 1; i < bloecke.length; i++) {
    const a = bloecke[i - 1] as Block;
    const b = bloecke[i] as Block;
    const t = plusTage(a.bis, 1);
    const anlass = [...a.feiertage, ...b.feiertage][0];
    if (t.y !== jahr || !anlass || tagNr(b.von) - tagNr(a.bis) !== 2) continue;
    out.push({ tag: t, feiertag: anlass, von: a.von, bis: b.bis, frei: tagNr(b.bis) - tagNr(a.von) + 1 });
  }
  return out;
}

/** Lange Wochenenden ohne einen einzigen Urlaubstag: mindestens drei freie Tage am Stück. */
export function langeWochenenden(code: Gebiet, jahr: number): { von: Tag; bis: Tag; frei: number; feiertage: string[] }[] {
  return freieBloecke(tag(jahr - 1, 12, 19), tag(jahr + 1, 1, 12), code)
    .filter((b) => b.feiertage.length > 0 && tagNr(b.bis) - tagNr(b.von) >= 2 && (b.von.y === jahr || b.bis.y === jahr))
    .map((b) => ({ ...b, frei: tagNr(b.bis) - tagNr(b.von) + 1 }));
}

/** Landesweite Feiertage, getrennt nach Wochentag und Wochenende. */
export function feiertageNachLage(code: BundeslandCode, jahr: number): { werktags: FeiertagImLand[]; wochenende: FeiertagImLand[] } {
  const alle = feiertageImLand(code, jahr, false);
  const amWochenende = (f: FeiertagImLand) => [0, 6].includes(wochentag(f.tag));
  return { werktags: alle.filter((f) => !amWochenende(f)), wochenende: alle.filter(amWochenende) };
}

/** Arbeitstage (Mo bis Fr ohne landesweite Feiertage) je Monat, Index 0 = Januar. */
export function arbeitstageJeMonat(code: BundeslandCode, jahr: number): number[] {
  const out = Array.from({ length: 12 }, () => 0);
  for (let t = tag(jahr, 1, 1); t.y === jahr; t = plusTage(t, 1)) {
    if (!istFrei(t, code)) out[t.m - 1] = (out[t.m - 1] as number) + 1;
  }
  return out;
}

export function arbeitstageImJahr(code: BundeslandCode, jahr: number): number {
  return arbeitstageJeMonat(code, jahr).reduce((a, b) => a + b, 0);
}

export function brueckenPfad(code: BundeslandCode): string {
  return `/brueckentage/${land(code).slug}`;
}

/** Nur Spannen, für die man den Urlaub noch nehmen kann. */
export function nochMoeglich(bloecke: Urlaubsblock[], heute: Tag): Urlaubsblock[] {
  return bloecke.filter((b) => tagNr((b.urlaub[0] as { von: Tag }).von) > tagNr(heute));
}

/** Die ergiebigste Spanne mit genau n Urlaubstagen, bei Gleichstand die frühere. */
export function besteMit(bloecke: Urlaubsblock[], n: number): Urlaubsblock | undefined {
  return bloecke.filter((b) => b.urlaubstage === n).sort((a, b) => b.frei - a.frei || tagNr(a.von) - tagNr(b.von))[0];
}

/** Schulferien des Landes, in die der Urlaub ganz oder teilweise fällt. */
export function ferienImBlock(b: Urlaubsblock, code: BundeslandCode): string {
  const namen = new Set<string>();
  let innen = 0;
  for (const u of b.urlaub)
    for (let t = u.von; tagNr(t) <= tagNr(u.bis); t = plusTage(t, 1)) {
      const f = ferienImLand(code).find((x) =>
        [{ von: x.von, bis: x.bis }, ...x.zusatz].some((z) => tagNr(z.von) <= tagNr(t) && tagNr(t) <= tagNr(z.bis)),
      );
      if (!f) continue;
      innen++;
      const name = ferienart(f.art)?.name;
      if (name) namen.add(name);
    }
  if (innen === 0) return "nein";
  return `${innen === b.urlaubstage ? "ja" : "teilweise"}, ${[...namen].join(" und ")}`;
}
