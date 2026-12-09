"""Canonical resource names and content identities for the v0.1 profile."""
from __future__ import annotations
import hashlib
import re
import unicodedata
from urllib.parse import urlsplit

class InvalidResourceName(ValueError):
    """Resource name is ambiguous or outside the v0.1 grammar."""

_AUTHORITY_RE = re.compile(r"^[a-z0-9][a-z0-9.-]*$")

def canonicalize_name(name: str) -> str:
    """Canonicalize lweb://authority/path; preserve path case and NFC-normalize."""
    if not isinstance(name, str) or not name:
        raise InvalidResourceName("resource name must be a non-empty string")
    if any(ord(ch) < 0x20 or ord(ch) == 0x7f for ch in name):
        raise InvalidResourceName("control characters are forbidden")
    if any(ch in name for ch in ("%","\\","?","#")):
        raise InvalidResourceName("percent escapes, backslashes, query, and fragment are forbidden")
    normalized = unicodedata.normalize("NFC", name)
    parsed = urlsplit(normalized)
    if parsed.scheme.lower() != "lweb" or not parsed.netloc or not parsed.path:
        raise InvalidResourceName("expected lweb://<authority>/<path>")
    try:
        has_port = parsed.port is not None
    except ValueError as exc:
        raise InvalidResourceName("invalid authority port") from exc
    if parsed.username is not None or parsed.password is not None or has_port:
        raise InvalidResourceName("userinfo and ports are not allowed")
    authority = parsed.netloc.lower()
    if not _AUTHORITY_RE.fullmatch(authority):
        raise InvalidResourceName("authority must be an ASCII DNS-like namespace label")
    segments = parsed.path[1:].split("/")
    if not parsed.path.startswith("/") or any(s in ("", ".", "..") for s in segments):
        raise InvalidResourceName("empty, dot, and dot-dot path segments are forbidden")
    if any(unicodedata.category(ch) == "Cc" for ch in parsed.path):
        raise InvalidResourceName("control characters are forbidden in path")
    return f"lweb://{authority}/" + "/".join(segments)

def resource_id(name: str) -> str:
    """Full SHA-256 RID of the canonical UTF-8 resource name."""
    return "sha256:" + hashlib.sha256(canonicalize_name(name).encode("utf-8")).hexdigest()

def content_id(data: bytes) -> str:
    """Full SHA-256 CID of exact immutable bytes."""
    if not isinstance(data, bytes):
        raise TypeError("content must be bytes")
    return "sha256:" + hashlib.sha256(data).hexdigest()
