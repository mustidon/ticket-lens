# Ticket Lens 2.1 · IT service desk

**[Open the interactive dashboard](https://mustidon.github.io/ticket-lens/)** · [Original classifier](https://mustidon.github.io/ticket-lens/classic.html) · [v1 snapshot](https://github.com/mustidon/ticket-lens/tree/archive/v1.0)

Who should handle “VPN und Drucker”? An automated guess can send a ticket to the wrong queue. This prototype shows the two closest teams and defers the decision when the evidence is weak or conflicting.

[![Ticket Lens dashboard with incoming ticket trend, team distribution and latest requests](dashboard.jpg)](https://mustidon.github.io/ticket-lens/)

### Try it in a minute

1. Select **Neues Ticket** → **VPN und Drucker**. Compare the similarity scores. The request stays in **Prüfung**.
2. Suppose the printer is faulty. Assign **Hardware**, save and search by ID. Reopen it and select **Gelöst**.
3. Return to **Übersicht**. Click the resolved count to check the list. Switch DE/EN or reset the demo in the footer.

The sample queue contains 78 synthetic tickets. The chart counts arrivals by local calendar day; team and status totals cover the entire queue. High priority counts unresolved tickets only. Priorities are editable keyword suggestions, **not** predictions. The model understands German examples only.

### New in 2.1

- **Analyse / Analytics** compares arrivals in the last seven calendar days (including today) against the preceding seven. The resolved share uses all tickets. The 48-hour column counts unresolved tickets from creation, not SLA violations. Select a team or export only totals as CSV.
- **Summary:** for multi-sentence requests the desk extracts one sentence using incident terms and length, preserving the original wording. It is not generative AI. Try “Guten Morgen! Seit gestern startet mein Laptop nicht. Danke!”
- **Routing:** the demo now tries 3–5 character fragments on weak word matches, requiring at least five matching fragments and the same similarity and margin gates. Try “Druckerproblem”. Close word votes are never overridden. A limited phrase check sends “Kein Problem mit dem Drucker” for review. The browser and Python feature weights differ.
- **Shared desk:** [account configuration and deployment](DEPLOY.md). Individual viewer/editor keys replace the local shared key when configured.

![Queue breakdown by team, unresolved age and priority](analytics.jpg)

### Two modes, one React + TypeScript UI

| | GitHub Pages | Local Docker stack |
|---|---|---|
| Data | Browser localStorage, resettable | Empty PostgreSQL queue, named volume |
| Access | Viewer toggle for demonstration | Named viewer/editor keys or local guest mode |
| Suggestion | Word + character fallback | Same UI model; separate hybrid scikit-learn experiment via /predict |

**Local stack:** Set `DESK_KEY` to a private random value in your shell. Run `docker compose up --build --wait`, then open [the desk](http://127.0.0.1:8000/desk/) and enter that value in the sign-in bar above the dashboard to edit. In default local mode without a key the queue is read-only. Refresh to see other editors’ changes. In this default local mode use fictional data only: the local database stores the ticket text, readers need no login, and the key is shared, not per-user identity. Keep this prototype on localhost. No employee or customer data.

**Development:** Node 22, `npm ci`, `npm test`, `npm run build`. Open index.html with desk.js and desk.css beside it. Edit src/ and rebuild before committing; the generated assets let Pages serve the app without a separate build service. Run Python tests as below. Set TEST_DATABASE_URL only to a disposable PostgreSQL instance to include the concurrent-edit test.

### Design decisions and acceptance checks

- The public preview is isolated per browser. A recruiter can change status without affecting other visitors. The offline viewer toggle is not access control.
- The API checks the editor key and validates status, priority, text length and team. Two editors opening version 1 cannot both update it: a conditional SQL update increments the version, and a stale save returns 409. See [integration tests](test_desk.py).
- Keep classification independent of urgency. A high-priority mixed request still needs review. See [model tests](src/model.test.ts).
- The original feedback experiment stores metadata separately from the service desk. A team change in the desk does not train a model or submit feedback.

## Original classifier and experiments

| Try this | Expected | Why |
| --- | --- | --- |
| Meine VPN-Verbindung bricht ständig ab. | Netzwerk | Strong overlap with a network example |
| VPN und Drucker | Manuell prüfen | Competing teams have similar evidence |
| Wo beantrage ich Urlaub? | Manuell prüfen | No relevant vocabulary |

## Browser architecture

1. [classifier.js](classifier.js) fits an in-memory nearest-neighbor model to 64 synthetic tickets, sixteen per team. It normalizes German text and weights unique terms using smoothed inverse document frequency.
2. Each query is compared to all examples using cosine similarity. Unseen terms increase the query norm but add no matching evidence. Each team gets its best example's score.
3. The classifier abstains if the top score is below 0.30 or the gap to the runner-up is below 0.14. These are demonstration thresholds, not calibrated probabilities.
4. [classic.html](classic.html) displays the ranking and matching words or asks for more information. No tickets are stored or submitted.

## Verification

Run `node --test classifier.test.js` with Node.js 20+; no package installation required. [Tests](classifier.test.js) cover routing, abstention, ties, normalization and explanations.

The fixtures are regression cases, not an independent accuracy benchmark. The all-clear guard recognizes only a few explicit phrases; it cannot reliably interpret negation or sarcasm. Before using real tickets, evaluate on independently labeled data and report both the fraction routed and the error rate among routed tickets.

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

`docker compose down` keeps the volume; `docker compose down -v` deletes local reviews and tickets. Without Docker, the database defaults to `feedback.sqlite3` in the working directory (override with `TICKET_DB`).

## Why two models?

The word model misses German compounds. A character model (3–5 character sequences within word boundaries) recognizes them, but can overweight a long term like “Drucker” compared with “VPN”. The hybrid keeps close word votes open for review and only tries character matching when the word score is weak. Both Python models use scikit-learn TF-IDF and ignore out-of-vocabulary features, unlike the browser's custom scoring.

Run `python -m unittest -v` and `python evaluate.py`. The latter compares decisions on [20 synthetic examples](evaluate.py), including four that should go to a human.

| Python strategy | Correct routes | Wrong routes | Manual reviews |
| --- | ---: | ---: | ---: |
| Words | 12 | 0 | 8 |
| Characters | 15 | 1 | 4 |
| Hybrid | 15 | 0 | 5 |

One valid request still goes to review. These examples informed the fallback design, so the results are diagnostic, not an estimate of accuracy on new tickets.


