// Synthetic German training tickets. Each row represents one resolved issue.
const training = {
  Zugang: [
    "Passwort vergessen und Konto gesperrt", "Login scheitert nach Passwortwechsel",
    "Anmeldung nicht möglich Benutzer gesperrt", "Passwort zurücksetzen",
    "MFA Code kommt nicht an", "Zugriff auf Ordner verweigert Berechtigung fehlt",
    "Konto entsperren", "Authentifizierung mit neuem Handy schlägt fehl"
  ],
  Netzwerk: [
    "VPN Verbindung bricht ständig ab", "WLAN verbindet sich nicht",
    "Internet ist langsam", "Netzwerk nicht erreichbar", "LAN Kabel ohne Verbindung",
    "VPN Tunnel getrennt", "WLAN Empfang schlecht im Büro", "Internet fällt aus"
  ],
  Hardware: [
    "Monitor bleibt schwarz", "Laptop startet nicht", "Drucker druckt keine Seiten",
    "Tastatur reagiert nicht", "Maus defekt", "Bildschirm flackert",
    "Akku lädt nicht mehr", "Headset Mikrofon ohne Ton"
  ],
  Software: [
    "Excel stürzt beim Öffnen ab", "Outlook empfängt keine Mails",
    "Teams startet nicht", "Word hängt beim Speichern", "Update lässt sich nicht installieren",
    "Software Lizenz abgelaufen", "Programm reagiert nicht", "App zeigt Fehlermeldung"
  ]
};

const skip = new Set("nach auf mit sich ist nicht im ohne beim keine bleibt mehr ständig lässt kommt".split(" "));
function tokens(text) {
  const words = text.normalize("NFC").toLowerCase().match(/\p{L}{3,}/gu) || [];
  return [...new Set(words.filter(w => !skip.has(w)))];
}

function train(groups) {
  const docs = Object.entries(groups).flatMap(([team, rows]) =>
    rows.map(example => ({team, example, words: tokens(example)})));
  const df = new Map();
  for (const {words} of docs)
    for (const word of words) df.set(word, (df.get(word) || 0) + 1);

  // Binary term frequency. Unseen words increase query length but never match.
  function weight(word) {
    return 1 + Math.log((docs.length + 1) / (1 + (df.get(word) || 0)));
  }
  const norm = words => Math.hypot(...words.map(weight)) || 1;
  for (const doc of docs) doc.length = norm(doc.words);

  return function classify(text) {
    const words = tokens(text);
    const length = norm(words);
    const best = new Map();
    for (const doc of docs) {
      const matches = doc.words.filter(w => words.includes(w));
      const dot = matches.reduce((sum, w) => sum + weight(w) ** 2, 0);
      const score = Math.min(1, dot / (length * doc.length));
      if (!best.has(doc.team) || best.get(doc.team).score < score)
        best.set(doc.team, {team: doc.team, example: doc.example, matches, score});
    }
    const ranking = [...best.values()].sort((a,b) => b.score - a.score);
    const [first, second] = ranking;
    let reason = "";
    if (first.score < 0.30) reason = "Zu wenig Ähnlichkeit mit bekannten Fällen.";
    else if (first.score - second.score < 0.14)
      reason = "Zwei Teams liegen zu nah beieinander.";
    return {team: reason ? null : first.team, reason, ranking};
  };
}

const predict = train(training);
if (typeof module !== "undefined") module.exports = {predict, training, train};
