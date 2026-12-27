import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from api import app


class DeskTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.entry = dict(text="VPN und Drucker", team="Review", priority=1, status=0, version=0)

    def test_viewer_cannot_write(self):
        with patch.dict(os.environ, DESK_KEY=""):
            self.assertEqual(self.client.post("/tickets", json=self.entry).status_code, 403)

    def test_reject_invalid_status(self):
        response = self.client.post("/tickets", json={**self.entry, "status": 7})
        self.assertEqual(response.status_code, 422)

    @unittest.skipUnless(os.getenv("TEST_DATABASE_URL"), "requires disposable PostgreSQL")
    def test_shared_queue(self):
        with patch.dict(os.environ, DATABASE_URL=os.environ["TEST_DATABASE_URL"], DESK_KEY="test"):
            headers = {"Authorization": "Bearer test"}
            response = self.client.post("/tickets", json=self.entry, headers=headers)
            self.assertEqual(response.status_code, 201)
            ticket = response.json()
            url = f"/tickets/{ticket['id']}"
            change = dict(self.entry, version=1, team="Hardware", status=2)
            self.assertEqual(self.client.put(url, json=change).status_code, 403)
            saved = self.client.put(url, json=change, headers=headers)
            self.assertEqual(saved.status_code, 200)
            self.assertEqual(saved.json()["version"], 2)
            self.assertEqual(self.client.put(url, json=change, headers=headers).status_code, 409)
            self.assertIn(saved.json(), self.client.get("/tickets").json())
