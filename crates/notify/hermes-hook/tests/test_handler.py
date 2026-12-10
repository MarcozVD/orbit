"""Tests for the Orbit Hermes gateway hook.

Runs with the standard library only:

    python -m unittest discover -s crates/notify/hermes-hook/tests -v

They cover the reply parser, the chat filter and the two-step call to the local API, against a
stub HTTP server that mimics `GET /api/notices?answered=false` and
`POST /api/notices/:id/respond`.
"""

import importlib.util
import io
import json
import os
import sys
import tempfile
import threading
import unittest
from contextlib import redirect_stderr, redirect_stdout
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOOK_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HOOK_DIR))

spec = importlib.util.spec_from_file_location("orbit_hermes_hook", HOOK_DIR / "handler.py")
handler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(handler)

TOKEN = "a" * 64
CHAT = "5246211784"
BLOCK = "block:0f0e6a52-6d2b-4b0a-9d78-0d5f61a8b7c1:1796994000"


class StubOrbit(BaseHTTPRequestHandler):
    notices = []
    requests = []
    respond_status = 200
    redirect = False

    def log_message(self, *args):  # keep the test output clean
        pass

    def do_GET(self):  # noqa: N802 (http.server API)
        self.__class__.requests.append(("GET", self.path, None, self.headers.get("X-Orbit-Token")))
        if self.__class__.redirect:
            self.send_response(302)
            self.send_header("Location", "http://example.com/steal")
            self.end_headers()
            return
        self._json(200, {"notices": self.__class__.notices})

    def do_POST(self):  # noqa: N802 (http.server API)
        length = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(length) or b"{}")
        self.__class__.requests.append(("POST", self.path, body, self.headers.get("X-Orbit-Token")))
        self._json(self.__class__.respond_status, {})

    def _json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class HookTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), StubOrbit)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        StubOrbit.requests = []
        StubOrbit.notices = [
            {
                "id": "notice-1",
                "kind": "deadline_soon",
                "message": "[Orbit] Mañana vence…",
                "proposed_block": {"id": BLOCK},
                "answer": None,
            }
        ]
        StubOrbit.respond_status = 200
        StubOrbit.redirect = False
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.config = Path(self.directory.name) / "hermes-hook.json"
        self.config.write_text(
            json.dumps({"api_url": self.base, "token": TOKEN, "chat_ids": [CHAT]}), encoding="utf-8"
        )
        self.previous = os.environ.get("ORBIT_HERMES_HOOK_CONFIG")
        os.environ["ORBIT_HERMES_HOOK_CONFIG"] = str(self.config)
        self.addCleanup(self._restore_env)

    def _restore_env(self):
        if self.previous is None:
            os.environ.pop("ORBIT_HERMES_HOOK_CONFIG", None)
        else:
            os.environ["ORBIT_HERMES_HOOK_CONFIG"] = self.previous

    def deliver(self, message, chat=CHAT, platform="telegram"):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            handler.handle("agent:start", {"platform": platform, "chat_id": chat, "message": message})
        return out.getvalue(), err.getvalue()

    # --- parser ---------------------------------------------------------------------------

    def test_parser_accepts_the_contract_answers_with_or_without_accent(self):
        self.assertEqual(handler.parse_response("SÍ " + BLOCK), ("yes", BLOCK))
        self.assertEqual(handler.parse_response("si " + BLOCK), ("yes", BLOCK))
        self.assertEqual(handler.parse_response("  No " + BLOCK + "  "), ("no", BLOCK))
        self.assertEqual(handler.parse_response("OTRA " + BLOCK), ("other", BLOCK))
        self.assertEqual(handler.parse_response("otra " + BLOCK.lower()), ("other", BLOCK))

    def test_parser_rejects_anything_that_is_not_the_exact_grammar(self):
        for text in [
            None,
            "",
            "SÍ",
            "SÍ ",
            "SÍ bloque con espacios",
            "hola SÍ " + BLOCK,
            "SÍ " + BLOCK + "; rm -rf /",
            "SÍ " + BLOCK + "\nNO " + BLOCK,
            "SÍ <" + BLOCK + ">",
            "SÍ x",
            "SÍ " + "a" * 200,
        ]:
            self.assertIsNone(handler.parse_response(text), text)

    # --- filtering ------------------------------------------------------------------------

    def test_ignores_messages_from_other_chats_and_other_platforms(self):
        self.deliver("SÍ " + BLOCK, chat="999")
        self.deliver("SÍ " + BLOCK, platform="discord")
        self.deliver("cualquier otra cosa")
        self.assertEqual(StubOrbit.requests, [])

    def test_ignores_everything_when_the_config_is_missing(self):
        self.config.unlink()
        self.deliver("SÍ " + BLOCK)
        self.assertEqual(StubOrbit.requests, [])

    def test_ignores_a_config_with_a_foreign_api_or_short_token(self):
        for payload in [
            {"api_url": "http://example.com", "token": TOKEN, "chat_ids": [CHAT]},
            {"api_url": self.base, "token": "short", "chat_ids": [CHAT]},
            {"api_url": self.base, "token": TOKEN, "chat_ids": []},
        ]:
            self.config.write_text(json.dumps(payload), encoding="utf-8")
            self.deliver("SÍ " + BLOCK)
        self.assertEqual(StubOrbit.requests, [])

    def test_the_environment_can_supply_the_config_instead_of_the_file(self):
        self.config.unlink()
        os.environ["ORBIT_API_URL"] = self.base
        os.environ["ORBIT_API_TOKEN"] = TOKEN
        os.environ["ORBIT_TELEGRAM_CHATS"] = CHAT
        self.addCleanup(
            lambda: [os.environ.pop(name, None) for name in (
                "ORBIT_API_URL", "ORBIT_API_TOKEN", "ORBIT_TELEGRAM_CHATS",
            )]
        )
        self.deliver("SÍ " + BLOCK)
        self.assertEqual([request[0] for request in StubOrbit.requests], ["GET", "POST"])

    # --- end to end -----------------------------------------------------------------------

    def test_yes_creates_the_block_through_the_contract_route(self):
        out, err = self.deliver("SÍ " + BLOCK)
        self.assertEqual(out, "")
        self.assertEqual(err, "")
        self.assertEqual(len(StubOrbit.requests), 2)
        (method, path, body, token), (method2, path2, body2, token2) = StubOrbit.requests
        self.assertEqual((method, path), ("GET", "/api/notices?answered=false"))
        self.assertEqual((method2, path2), ("POST", "/api/notices/notice-1/respond"))
        self.assertEqual(body2, {"answer": "yes", "block_id": BLOCK})
        self.assertEqual(token, TOKEN)
        self.assertEqual(token2, TOKEN)

    def test_unknown_block_ids_never_reach_the_respond_route(self):
        self.deliver("SÍ 11111111-2222-3333-4444-555555555555")
        self.assertEqual([request[0] for request in StubOrbit.requests], ["GET"])

    def test_conflicts_and_errors_do_not_raise_or_leak_the_token(self):
        StubOrbit.respond_status = 409
        out, err = self.deliver("NO " + BLOCK)
        self.assertEqual(out, "")
        self.assertNotIn(TOKEN, err)
        self.assertEqual(StubOrbit.requests[-1][0], "POST")

    def test_a_redirect_is_not_followed_with_the_token(self):
        StubOrbit.redirect = True
        out, err = self.deliver("SÍ " + BLOCK)
        self.assertEqual(out, "")
        self.assertNotIn(TOKEN, err)
        self.assertEqual([request[0] for request in StubOrbit.requests], ["GET"])


if __name__ == "__main__":
    unittest.main()
