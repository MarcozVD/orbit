"""Orbit -> Hermes gateway hook.

Hermes loads this file in-process when the gateway starts (a ``HOOK.yaml`` plus this
``handler.py`` dropped in ``<profile home>/hooks/orbit-telegram/``). On every inbound message
(``agent:start``) it looks for the reply format of CONTRATOS §11 — ``SÍ <bloque>``,
``NO <bloque>``, ``OTRA <bloque>`` — and, only for the configured chats, forwards it to the
Orbit local API (``POST /api/notices/:id/respond``).

Design rules (L4.2, L4.6, L4.12):

* Orbit never polls its own bot; the gateway owns the bot token (D12).
* Only messages from an allow-listed chat are considered. Everything else is ignored.
* The text must match the reply grammar exactly; anything else is ignored, never executed.
* The block id in the message is matched against an *unanswered* notice of the local API; an
  unknown or already answered id does nothing (the API would answer 409 anyway).
* The local token comes from a private config file; it is never printed or logged, and the hook
  writes nothing to stdout.
"""

from __future__ import annotations

import json
import logging
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

LOGGER = logging.getLogger("hooks.orbit-telegram")

#: ``SÍ``/``SI`` (and the accent-less spelling people actually type) + a block id. Block ids
#: look like ``block:<uuid>:<epoch>``, so ``:`` and ``-`` are part of the grammar; spaces are not.
RESPONSE = re.compile(r"^(si|sí|no|otra)\s+([0-9A-Za-z:._-]{8,96})$", re.IGNORECASE)
ANSWERS = {"si": "yes", "sí": "yes", "no": "no", "otra": "other"}
MAX_TEXT_CHARS = 500
TIMEOUT_SECONDS = 3
TOKEN = re.compile(r"^[0-9a-fA-F]{64}$")


def config_path() -> Path:
    """Private config written by ``install.ps1``/``install.sh``; never inside the repository."""
    override = os.environ.get("ORBIT_HERMES_HOOK_CONFIG")
    if override:
        return Path(override)
    if os.name == "nt":
        base = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
        return Path(base) / "orbit" / "hermes-hook.json"
    return Path.home() / ".config" / "orbit" / "hermes-hook.json"


def load_config() -> dict | None:
    """Reads and validates the config. A malformed source disables the hook (fail closed).

    The token is never stored in the hook: it comes from the environment when the gateway
    exports it, otherwise from a private file outside the repository (L4.12).
    """
    api = os.environ.get("ORBIT_API_URL")
    token = os.environ.get("ORBIT_API_TOKEN")
    chats = os.environ.get("ORBIT_TELEGRAM_CHATS")
    if api and token and chats:
        raw = {
            "api_url": api,
            "token": token,
            "chat_ids": [chat.strip() for chat in chats.split(",") if chat.strip()],
        }
    else:
        try:
            raw = json.loads(config_path().read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
    if not isinstance(raw, dict):
        return None
    api = raw.get("api_url")
    token = raw.get("token")
    chats = raw.get("chat_ids")
    if not isinstance(api, str) or not isinstance(token, str) or not TOKEN.match(token):
        return None
    parsed = urllib.parse.urlsplit(api)
    if parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        return None
    if parsed.query or parsed.fragment or parsed.username or parsed.password:
        return None
    if parsed.path not in {"", "/"}:
        return None
    if not isinstance(chats, list) or not 1 <= len(chats) <= 10:
        return None
    allowed = [str(chat) for chat in chats if isinstance(chat, (str, int))]
    if len(allowed) != len(chats):
        return None
    return {
        "api_url": api.rstrip("/"),
        "token": token,
        "chat_ids": set(allowed),
    }


def parse_response(text: str) -> tuple[str, str] | None:
    """``"SÍ <id>"`` -> ``("yes", id)``; anything else -> ``None``."""
    if not isinstance(text, str) or len(text) > MAX_TEXT_CHARS:
        return None
    match = RESPONSE.match(text.strip())
    if match is None:
        return None
    answer = ANSWERS.get(match.group(1).lower())
    block_id = match.group(2)
    if answer is None:
        return None
    return answer, block_id


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a redirect with the local token attached (L4.12)."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _request(api: str, token: str, path: str, payload: dict | None = None) -> dict | None:
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        api + path,
        data=data,
        method="GET" if payload is None else "POST",
        headers={
            "X-Orbit-Token": token,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}), _NoRedirect()
    )
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        LOGGER.info("Orbit answered %s for %s", error.code, path.split("?")[0])
        return None
    except (urllib.error.URLError, OSError, ValueError) as error:
        LOGGER.info("Orbit is not reachable: %s", type(error).__name__)
        return None
    if not body:
        return {}
    try:
        parsed = json.loads(body)
    except ValueError:
        return None
    return parsed if isinstance(parsed, dict) else None


def find_notice(api: str, token: str, block_id: str) -> str | None:
    listing = _request(api, token, "/api/notices?answered=false")
    if listing is None:
        return None
    notices = listing.get("notices")
    if not isinstance(notices, list):
        return None
    for notice in notices:
        if not isinstance(notice, dict):
            continue
        block = notice.get("proposed_block")
        if isinstance(block, dict) and block.get("id") == block_id:
            notice_id = notice.get("id")
            return notice_id if isinstance(notice_id, str) else None
    return None


def handle(event_type: str, context: dict) -> None:
    if event_type != "agent:start" or not isinstance(context, dict):
        return
    if context.get("platform") != "telegram":
        return
    parsed = parse_response(context.get("message"))
    if parsed is None:
        return
    config = load_config()
    if config is None:
        return
    if str(context.get("chat_id")) not in config["chat_ids"]:
        return
    answer, block_id = parsed
    notice_id = find_notice(config["api_url"], config["token"], block_id)
    if notice_id is None:
        return
    endpoint = "/api/notices/" + urllib.parse.quote(notice_id, safe="") + "/respond"
    _request(config["api_url"], config["token"], endpoint, {"answer": answer, "block_id": block_id})


if __name__ == "__main__":  # `python handler.py` for a manual smoke test.
    logging.basicConfig(level=logging.INFO, stream=sys.stderr)
    handle("agent:start", json.loads(sys.stdin.read() or "{}"))
