import json
import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from api import app


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.accounts = {"Ada": {"key": "x"*32, "role": "viewer"},
                         "Bo": {"key": "y"*32, "role": "editor"}}
        self.env = patch.dict(os.environ, DESK_USERS=json.dumps(self.accounts), DESK_KEY="old")
        self.env.start()
        self.addCleanup(self.env.stop)

    def test_guest_blocked(self):
        for url in ["/tickets", "/feedback/stats", "/session"]:
            self.assertEqual(self.client.get(url).status_code, 401)
        self.assertEqual(self.client.get("/session", headers={"Authorization": "Bearer old"}).status_code, 401)

    def test_viewer_cannot_edit(self):
        headers = {"Authorization": "Bearer "+"x"*32}
        self.assertEqual(self.client.get("/session", headers=headers).json(), {"name":"Ada","role":"viewer"})
        data = dict(text="VPN",team="Netzwerk",priority=1,status=1,version=1)
        self.assertEqual(self.client.put("/tickets/1", json=data, headers=headers).status_code,403)
        self.assertEqual(self.client.post("/tickets", json=data, headers=headers).status_code,403)

    def test_editor(self):
        headers = {"Authorization": "Bearer "+"y"*32}
        self.assertEqual(self.client.get("/session", headers=headers).json(), {"name":"Bo","role":"editor"})

    def test_duplicate_keys_blocked(self):
        self.accounts["Bo"]["key"] = "x"*32
        with patch.dict(os.environ, DESK_USERS=json.dumps(self.accounts)):
            self.assertEqual(self.client.get("/session").status_code,503)

    def test_hosted_mode_fails_closed(self):
        with patch.dict(os.environ, DESK_USERS="", REQUIRE_ACCOUNTS="1"):
            self.assertEqual(self.client.get("/tickets").status_code,503)
