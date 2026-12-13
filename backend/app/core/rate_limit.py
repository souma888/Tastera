"""Shared auth rate limiter. Memory storage keeps the free deployment self-contained."""

from ipaddress import ip_address
from os import getenv

from fastapi import Request

from slowapi import Limiter
from slowapi.util import get_remote_address


# This public Render service runs on the free plan and cannot receive private
# network traffic. Its Cloudflare ingress overwrites CF-Connecting-IP.
_USE_RENDER_EDGE_IP = (
    getenv("RENDER") == "true"
    and getenv("RENDER_EXTERNAL_HOSTNAME") == "tastera.onrender.com"
)


def client_rate_limit_key(request: Request) -> str:
    if _USE_RENDER_EDGE_IP:
        address = request.headers.get("cf-connecting-ip", "").strip()
        try:
            return str(ip_address(address))
        except ValueError:
            return "render-client-unavailable"
    return get_remote_address(request)


limiter = Limiter(
    key_func=client_rate_limit_key,
    storage_uri=getenv("TASTERA_RATE_LIMIT_STORAGE_URI", "memory://"),
    headers_enabled=True,
)
