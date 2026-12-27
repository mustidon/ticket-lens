import React from "react";
import { Item, teams, colors, day } from "./model";
import { Download } from "lucide-react";

// Extract a sentence verbatim; preserve negations rather than inventing a diagnosis.
export function summary(text: string) {
  const sentences =
    text
      .match(/[^.!?\n]+[.!?]*/g)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [];
  const score = (s: string) =>
    (s.match(
      /\b(?:seit|nicht|kein\w*|fehlt|gesperrt|defekt|ausfall|ausgefallen|stürzt|fehler\w*|betrifft|alle|verweigert|offline|schwarz|abbrüche|problem\w*)\b/gi,
    )?.length ?? 0) *
      2 +
    Math.min(s.length, 100) / 100;
  return sentences.sort((a, b) => score(b) - score(a))[0] ?? text;
}
export function breakdown(rows: Item[], now: number) {
  return teams.map((team) => {
    const items = rows.filter((x) => x.team === team);
    const active = items.filter((x) => x.status !== 2);
    return {
      team,
      total: items.length,
      open: active.length,
      urgent: active.filter((x) => x.priority === 2).length,
      aged: active.filter((x) => x.created <= now - 48 * 3600000).length,
      resolved: items.length - active.length,
    };
  });
}
export default function Insights({
  items,
  en,
  names,
  select,
}: {
  items: Item[];
  en: boolean;
  names: string[];
  select: (team: string) => void;
}) {
  const now = Date.now();
  const stats = breakdown(items, now);
  const headings = en
    ? ["Team", "Total", "Unresolved", "High¹", "48h+¹", "Resolved"]
    : ["Team", "Gesamt", "Ungelöst", "Hoch¹", "48 Std.+¹", "Gelöst"];
  const week = items.filter((x) => x.created >= day(now, -6)).length;
  const prior = items.filter(
    (x) => x.created >= day(now, -13) && x.created < day(now, -6),
  ).length;
  const rate = items.length
    ? Math.round(
        (100 * stats.reduce((n, x) => n + x.resolved, 0)) / items.length,
      ) + " %"
    : "–";
  const rows = stats.map((x, i) => [
    names[i],
    x.total,
    x.open,
    x.urgent,
    x.aged,
    x.resolved,
  ]);
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        ["\ufeff" + [headings, ...rows].map((r) => r.join(";")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "ticket-lens.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="insights">
      <div className="row">
        <h2>{en ? "Team workload" : "Auslastung nach Team"}</h2>
        <button onClick={download}>
          <Download size={17} /> CSV
        </button>
      </div>
      <div className="numbers">
        {[
          [en ? "Last 7 days" : "Letzte 7 Tage", week],
          [en ? "Previous 7 days" : "7 Tage davor", prior],
          [en ? "Resolved share" : "Anteil gelöst", rate],
          [
            en ? "Unresolved ≥ 48h" : "Ungelöst ≥ 48 Std.",
            stats.reduce((n, x) => n + x.aged, 0),
          ],
        ].map(([label, v]) => (
          <div key={label}>
            {label}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              {headings.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <th>
                  <button onClick={() => select(teams[i])}>
                    <em style={{ background: colors[i] }} />
                    {r[0]}
                  </button>
                </th>
                {r.slice(1).map((v, j) => (
                  <td key={j} data-label={headings[j + 1]}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {en
          ? "¹ Unresolved tickets only. Age starts at creation. Select a team to see its tickets."
          : "¹ Nur ungelöste Tickets. Alter ab Erstellung. Ein Klick auf das Team öffnet seine Tickets."}
      </p>
    </section>
  );
}
