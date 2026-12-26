# Ticket Lens

A small, explainable classifier for German IT support tickets. It suggests **one of four teams** or leaves the decision to a human. No backend, API key or external model.

**[Try the live demo](https://mustidon.github.io/ticket-lens/)**

**Offline:** [Download the project](https://github.com/mustidon/ticket-lens/archive/refs/heads/main.zip), unzip it and open `index.html` in a modern browser. Keep `classifier.js` next to it.

| Try this | Expected | Why |
| --- | --- | --- |
| Meine VPN-Verbindung bricht ständig ab. | Netzwerk | Strong overlap with a network example |
| VPN und Drucker | Manuell prüfen | Competing teams have similar evidence |
| Wo beantrage ich Urlaub? | Manuell prüfen | No relevant vocabulary |

## Architecture

1. [classifier.js](classifier.js) fits an in-memory nearest-neighbor model to 32 synthetic tickets, eight per team. It normalizes German text and weights unique terms using smoothed inverse document frequency.
2. Each query is compared to all examples using cosine similarity. Unseen terms increase the query norm but add no matching evidence. Each team gets its best example's score.
3. The classifier abstains if the top score is below 0.30 or the gap to the runner-up is below 0.14. These are demonstration thresholds, not calibrated probabilities.
4. [index.html](index.html) displays the ranking and matching words or asks for more information. No tickets are stored or submitted.

## Verification

Run `node --test classifier.test.js` with Node.js 20+; no package installation required. [Tests](classifier.test.js) cover routing, abstention, ties, normalization and explanations.

The fixtures are regression cases, not an independent accuracy benchmark. The model cannot infer negation or reliably handle synonyms. For example, “Kein Problem mit dem Drucker” can still suggest Hardware. Before using real tickets, evaluate on independently labeled data and report both the fraction routed and the error rate among routed tickets.

Developed with assistance from OpenAI Codex. All ticket examples are fictional.
