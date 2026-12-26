"""Experimental German ticket routing. No ticket text is persisted."""
import json
import re
import unicodedata
from pathlib import Path

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, StringConstraints
from sklearn.feature_extraction.text import TfidfVectorizer
from typing import Annotated

DATA = json.loads(Path(__file__).with_name("tickets.json").read_text(encoding="utf-8"))
STOP = set("nach auf mit sich ist nicht im ohne beim keine bleibt mehr ständig lässt kommt".split())


def clean(text):
    words = re.findall(r"[^\W\d_]{3,}", unicodedata.normalize("NFC", text).lower())
    return " ".join(w for w in words if w not in STOP)


class Router:
    def __init__(self, mode="char_wb"):
        self.rows = [(team, example) for team, examples in DATA.items() for example in examples]
        self.vectorizer = TfidfVectorizer(
            analyzer=mode, ngram_range=(3, 5) if mode == "char_wb" else (1, 1),
            binary=True, preprocessor=clean,
        )
        self.examples = self.vectorizer.fit_transform(example for _, example in self.rows)

    def predict(self, text):
        # Both sides have unit length, so their dot product is cosine similarity.
        query = self.vectorizer.transform([text])
        scores = (self.examples @ query.T).toarray().ravel()
        best = {}
        for (team, example), score in zip(self.rows, scores):
            if team not in best or score > best[team]["score"]:
                best[team] = dict(team=team, example=example, score=min(float(score), 1.0))
        ranking = sorted(best.values(), key=lambda row: -row["score"])
        first, second = ranking[:2]
        reason = None
        if first["score"] < 0.30:
            reason = "weak_match"
        elif first["score"] - second["score"] < 0.14:
            reason = "ambiguous"
        return dict(team=None if reason else first["team"], review_reason=reason, ranking=ranking)


class Ticket(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


app = FastAPI(title="Ticket Lens", version="1.0")


def route(text):
    # A longer word can dominate character matching. Never override a close vote.
    result = words.predict(text)
    if result["review_reason"] == "weak_match":
        return {**characters.predict(text), "model": "character"}
    return {**result, "model": "word"}


words = Router("word")
characters = Router()


@app.post("/predict")
def predict(ticket: Ticket):
    """Suggest a team or return null and explain why review is needed."""
    return route(ticket.text)
