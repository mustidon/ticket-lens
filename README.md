# Ticket Lens

A small, explainable classifier for German IT support tickets. It suggests **one of four teams** or leaves the decision to a human. The browser demo runs offline. An optional Python API compares three routing strategies using the same synthetic tickets.

**[Try the live demo](https://mustidon.github.io/ticket-lens/)**

**Offline:** [Download the project](https://github.com/mustidon/ticket-lens/archive/refs/heads/main.zip), unzip it and open `index.html` in a modern browser. Keep `classifier.js` next to it.

| Try this | Expected | Why |
| --- | --- | --- |
| Meine VPN-Verbindung bricht ständig ab. | Netzwerk | Strong overlap with a network example |
| VPN und Drucker | Manuell prüfen | Competing teams have similar evidence |
| Wo beantrage ich Urlaub? | Manuell prüfen | No relevant vocabulary |

## Browser architecture

1. [classifier.js](classifier.js) fits an in-memory nearest-neighbor model to 32 synthetic tickets, eight per team. It normalizes German text and weights unique terms using smoothed inverse document frequency.
2. Each query is compared to all examples using cosine similarity. Unseen terms increase the query norm but add no matching evidence. Each team gets its best example's score.
3. The classifier abstains if the top score is below 0.30 or the gap to the runner-up is below 0.14. These are demonstration thresholds, not calibrated probabilities.
4. [index.html](index.html) displays the ranking and matching words or asks for more information. No tickets are stored or submitted.

## Verification

Run `node --test classifier.test.js` with Node.js 20+; no package installation required. [Tests](classifier.test.js) cover routing, abstention, ties, normalization and explanations.

The fixtures are regression cases, not an independent accuracy benchmark. The model cannot infer negation or reliably handle synonyms. For example, “Kein Problem mit dem Drucker” can still suggest Hardware. Before using real tickets, evaluate on independently labeled data and report both the fraction routed and the error rate among routed tickets.

Developed with assistance from OpenAI Codex. All ticket examples are fictional.

## Local Python API

Use Python 3.12 in a virtual environment. From the project root:

```sh
python -m pip install -r requirements.txt
python -m uvicorn api:app
```

Open [the interactive API docs](http://127.0.0.1:8000/docs) and try **POST /predict** with `{"text":"Druckerproblem"}`. Expect Hardware via the character model. For `{"text":"VPN und Drucker"}`, expect a null team and an ambiguous review reason. Send 1–500 trimmed characters. The API returns example matches and scores, never a calibrated probability. The public demo does not contact this service.

## Review a prediction locally

Run `docker compose up --build --wait` instead of starting Python manually. Open [Swagger UI](http://127.0.0.1:8000/docs) and choose **Try it out** on each endpoint:

1. **POST /predict** with `{"text":"VPN und Drucker"}`. The classifier leaves the decision open.
2. **PUT /feedback/{review_id}** with ID `7845e21d-4025-49bb-b478-370b028ecace` and body `{"text":"VPN und Drucker","team":"Hardware"}`. Imagine a reviewer verified the printer is faulty. Use a fresh random UUID per ticket; repeating an ID replaces its review.
3. **GET /feedback/stats** returns `{"total":1,"confirmed":0,"corrected":0,"manual":1}` on a fresh database. Manual means the model abstained. Try another ID with a clear VPN request to compare.

The server recomputes the suggestion at review time and saves only the UUID, team labels, model type and review reason in SQLite. Feedback does not retrain the classifier. These counts describe the reviewed subset only. Use fictional examples and keep this unauthenticated service local. The public browser demo stays offline and has no access to the database.

`docker compose down` keeps the volume; `docker compose down -v` deletes local reviews. Without Docker, the database defaults to `feedback.sqlite3` in the working directory (override with `TICKET_DB`).

## Why two models?

The word model misses German compounds. A character model (3–5 character sequences within word boundaries) recognizes them, but can overweight a long term like “Drucker” compared with “VPN”. The hybrid keeps close word votes open for review and only tries character matching when the word score is weak. Both Python models use scikit-learn TF-IDF and ignore out-of-vocabulary features, unlike the browser's custom scoring.

Run `python -m unittest -v` and `python evaluate.py`. The latter compares decisions on [20 synthetic examples](evaluate.py), including four that should go to a human.

| Python strategy | Correct routes | Wrong routes | Manual reviews |
| --- | ---: | ---: | ---: |
| Words | 12 | 0 | 8 |
| Characters | 15 | 1 | 4 |
| Hybrid | 15 | 0 | 5 |

One valid request still goes to review. These examples informed the fallback design, so the results are diagnostic, not an estimate of accuracy on new tickets.
