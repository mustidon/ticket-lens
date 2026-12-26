import unittest

from fastapi.testclient import TestClient

from api import app, DATA
from evaluate import CASES


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def predict(self, text):
        response = self.client.post("/predict", json={"text": text})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_clear_request(self):
        result = self.predict("VPN bricht ab")
        self.assertEqual(result["team"], "Netzwerk")
        self.assertIsNone(result["review_reason"])
        self.assertEqual({row["team"] for row in result["ranking"]}, set(DATA))
        scores = [row["score"] for row in result["ranking"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertTrue(all(0 <= score <= 1 for score in scores))

    def test_compound_word(self):
        result = self.predict("Druckerproblem")
        self.assertEqual(result["model"], "character")
        self.assertEqual(result["team"], "Hardware")

    def test_word_tie_is_not_overridden(self):
        result = self.predict("VPN und Drucker")
        self.assertIsNone(result["team"])
        self.assertEqual(result["review_reason"], "ambiguous")

    def test_unknown(self):
        result = self.predict("Urlaub beantragen")
        self.assertIsNone(result["team"])
        self.assertEqual(result["review_reason"], "weak_match")

    def test_validation(self):
        for text in ["  ", None, 42, "a" * 501]:
            with self.subTest(text=text):
                self.assertEqual(self.client.post("/predict", json={"text": text}).status_code, 422)
        self.predict("a" * 500)

    def test_evaluation_has_no_exact_training_duplicates(self):
        train = {s.casefold() for texts in DATA.values() for s in texts}
        cases = {s.casefold() for texts in CASES.values() for s in texts}
        self.assertFalse(train & cases)
