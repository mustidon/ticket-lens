// The same word model powers the classic demo.
import { predict } from "../classifier.js";
export { predict };
export const teams = ["Netzwerk", "Zugang", "Software", "Hardware", "Review"];
export const colors = ["#087e73", "#6582ec", "#ecae4a", "#a98adb", "#a4afbe"];
export type Item = {
  id: number;
  text: string;
  team: string;
  status: number;
  priority: number;
  created: number;
  version: number;
};
export const priority = (t: string) =>
  /ausfall|alle betroffen|standort|dringend|komplett/i.test(t)
    ? 2
    : /vpn|gesperrt|startet nicht|absturz/i.test(t)
      ? 1
      : 0;
export function day(time: number, offset = 0) {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return +d;
}
export function trend(items: Item[], days: number, now: number) {
  return Array.from({ length: days }, (_, i) => {
    const date = day(now, i - days + 1);
    return { date, count: items.filter((x) => day(x.created) === date).length };
  });
}
export function seed(now: number) {
  const examples = [
    "VPN am Standort Köln ausgefallen",
    "Konto nach Passwortwechsel gesperrt",
    "Outlook empfängt keine Mails",
    "Monitor bleibt schwarz",
    "WLAN im Besprechungsraum instabil",
    "MFA Code kommt nicht an",
    "Excel stürzt beim Öffnen ab",
    "Drucker im Lager offline",
    "LAN Verbindung unterbrochen",
    "Berechtigung für Projektordner fehlt",
    "Update lässt sich nicht installieren",
    "Headset ohne Ton",
    "Internet am Standort ausgefallen",
    "Anmeldung am Portal nicht möglich",
    "Software Lizenz abgelaufen",
    "Laptop startet nicht",
  ];
  const items: Item[] = [];
  [3, 5, 4, 8, 6, 3, 4, 7, 5, 9, 6, 8, 4, 6].forEach((n, i) => {
    for (let j = 0; j < n; j++) {
      const k = (i * 3 + j) % examples.length;
      const id = 1201 + items.length,
        last = i === 13;
      const review = (last && j === 4) || (!last && id % 17 === 0);
      const text = review ? "VPN und Drucker" : examples[k];
      items.unshift({
        id,
        text,
        team: review ? "Review" : teams[k % 4],
        priority: priority(text),
        status: review ? 0 : last ? j % 2 : i < 9 || j % 3 === 0 ? 2 : j % 2,
        created:
          day(now, i - 13) +
          Math.floor(((last ? now - day(now) : 65000000) * (j + 1)) / (n + 1)),
        version: 1,
      });
    }
  });
  return items;
}
