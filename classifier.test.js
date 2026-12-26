const {test} = require("node:test");
const assert = require("node:assert/strict");
const {predict, training, train} = require("./classifier.js");

const cases = [
  ["Mein Konto wurde gesperrt", "Zugang"],
  ["Kann ich mein Passwort zurücksetzen?", "Zugang"],
  ["MFA Code fehlt", "Zugang"],
  ["VPN bricht ab", "Netzwerk"],
  ["Schlechter WLAN Empfang", "Netzwerk"],
  ["Internet langsam", "Netzwerk"],
  ["Der Monitor ist schwarz", "Hardware"],
  ["Akku lädt kaum", "Hardware"],
  ["Drucker druckt nicht", "Hardware"],
  ["Excel stürzt ab", "Software"],
  ["Outlook empfängt nichts", "Software"],
  ["Lizenz abgelaufen", "Software"],
  ["Hilfe!", null],
  ["Urlaub beantragen", null],
  ["VPN und Drucker", null],
  ["Teams startet nicht, Laptop startet nicht", null],
];
for (const [text, expected] of cases) {
  test(text, () => {
    assert(!Object.values(training).flat().includes(text));
    assert.equal(predict(text).team, expected);
  });
}
test("Blank input has no evidence", () => {
  const result = predict("  ");
  assert.equal(result.team, null);
  assert(result.ranking.every(r => r.score === 0));
});
test("Repetition, punctuation and case cannot boost a term", () => {
  assert.deepEqual(predict("VPN VPN!!"), predict("vpn"));
});
test("Identical evidence never resolves ties by insertion order", () => {
  const classify = train({A:["Drucker defekt"], B:["Drucker defekt"]});
  assert.equal(classify("Drucker defekt").team, null);
});
test("Only matching terms appear in the explanation", () => {
  assert.deepEqual(predict("WLAN Empfang?").ranking[0].matches.sort(), ["empfang","wlan"]);
});

test("Python and offline models use identical training examples", () => {
  assert.deepEqual(training, require("./tickets.json"));
});
