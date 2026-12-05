"""Vercel Python Serverless entrypoint routing all /api/* requests to AetherisHandler."""
from __future__ import annotations

import pathlib
import sys

WEBSITE_ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(WEBSITE_ROOT) not in sys.path:
    sys.path.insert(0, str(WEBSITE_ROOT))

from server import AetherisHandler, init_db  # noqa: E402

init_db()


class handler(AetherisHandler):
    """Vercel @vercel/python BaseHTTPRequestHandler entrypoint."""
    pass
