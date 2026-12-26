import os
import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from api import app


class FeedbackTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "test.sqlite3"
        env = patch.dict(os.environ, TICKET_DB=str(self.path))
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app)
        self.url = f"/feedback/{uuid4()}"

    def test_retry_and_correction(self):
        data = {"text": "VPN bricht ab", "team": "Netzwerk"}
        for _ in range(2):
            self.assertEqual(self.client.put(self.url, json=data).status_code, 200)
        self.assertEqual(self.client.get("/feedback/stats").json()["confirmed"], 1)
        self.client.put(self.url, json={**data, "team": "Software"})
        self.client.put(f"/feedback/{uuid4()}", json={"text": "VPN und Drucker", "team": "Hardware"})
        self.assertEqual(TestClient(app).get("/feedback/stats").json(),
                         dict(total=2, confirmed=0, corrected=1, manual=1))

    def test_no_ticket_storage(self):
        data = {"text": "VPN SecretExample", "team": "Netzwerk"}
        self.assertEqual(self.client.put(self.url, json=data).status_code, 200)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertNotIn("SecretExample", "".join(db.iterdump()))

    def test_invalid_reviews_do_not_count(self):
        for text, team in [("VPN", "Unknown"), (" ", "Hardware")]:
            self.assertEqual(self.client.put(self.url, json=dict(text=text, team=team)).status_code, 422)
        self.assertEqual(self.client.get("/feedback/stats").json()["total"], 0)
