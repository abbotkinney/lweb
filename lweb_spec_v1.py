"""LWeb v1 canonical cartridge bytes and local reference resolution.

This module deliberately performs no DNS, HTTP, network, or OS URI dispatch.
"""
from __future__ import annotations

import base64
import binascii
import re
import zlib
from collections.abc import Mapping, Sequence
from typing import Any

_UINT = re.compile(r"(?:0|[1-9][0-9]*)\\Z")
_HASH = re.compile(r"[0-9a-f]{8}\\Z")
_ALIAS = re.compile(r"@([a-z0-9-]+)(/.*)?\\Z")
_URI = re.compile(r"lweb://([0-9a-f]{8})(.*)\\Z")
_ANCHOR = re.compile(r"/a/(0|[1-9][0-9]*)\\Z")
_STATE = re.compile(r"/a/(0|[1-9][0-9]*)/s/(0|[1-9][0-9]*)\\Z")
_GATEWAY = re.compile(r"/g/(0|[1-9][0-9]*)\\Z")
_ALIAS_ANCHOR = re.compile(r"/a(0|[1-9][0-9]*)(?::s(0|[1-9][0-9]*))?\\Z")
_ALIAS_GATEWAY = re.compile(r"/g(0|[1-9][0-9]*)\\Z")
_B64URL_26 = re.compile(r"[A-Za-z0-9_-]{26}\\Z")


class LWebSpecError(ValueError):
    """A stable, machine-readable LWeb v1 resolution/decoding failure."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _fail(code: str) -> None:
    raise LWebSpecError(code)


def _exact_int(value: Any, field: str) -> int:
    if type(value) is not int:
        raise ValueError(f"{field} must be an integer (bool is not accepted)")
    return value


def canonical_anchors_bytes(anchors: Sequence[Mapping[str, Any]]) -> bytes:
    """Serialize anchors in numeric ID order and fixed key order."""
    import json

    if not isinstance(anchors, Sequence) or isinstance(anchors, (str, bytes, bytearray)):
        raise ValueError("anchors must be a sequence of objects")
    normalized = []
    seen: set[int] = set()
    for anchor in anchors:
        if not isinstance(anchor, Mapping) or set(anchor.keys()) != {"id", "lat_e7", "lon_e7", "name"}:
            raise ValueError("anchor keys must be exactly id, lat_e7, lon_e7, name")
        item_id = _exact_int(anchor["id"], "id")
        lat = _exact_int(anchor["lat_e7"], "lat_e7")
        lon = _exact_int(anchor["lon_e7"], "lon_e7")
        name = anchor["name"]
        if not isinstance(name, str):
            raise ValueError("name must be a string")
        if item_id < 0 or item_id in seen:
            raise ValueError("anchor IDs must be unique non-negative integers")
        seen.add(item_id)
        # UTF-8 encoding below rejects lone surrogate code points.
        normalized.append((item_id, lat, lon, name))
    normalized.sort(key=lambda item: item[0])
    pieces = []
    for item_id, lat, lon, name in normalized:
        pieces.append(
            '{"id":' + str(item_id)
            + ',"lat_e7":' + str(lat)
            + ',"lon_e7":' + str(lon)
            + ',"name":' + json.dumps(name, ensure_ascii=False, separators=(",", ":"))
            + '}'
        )
    return ("[" + ",".join(pieces) + "]").encode("utf-8")


def canonical_states_bytes(states: Mapping[str, str]) -> bytes:
    """Serialize decimal-string state IDs in numeric order."""
    import json

    if not isinstance(states, Mapping):
        raise ValueError("states must be a mapping")
    normalized: list[tuple[int, str]] = []
    seen: set[int] = set()
    for key, label in states.items():
        if not isinstance(key, str) or not _UINT.fullmatch(key):
            raise ValueError("state IDs must be canonical unsigned decimal strings")
        state_id = int(key)
        if state_id in seen:
            raise ValueError("duplicate numeric state ID")
        if not isinstance(label, str):
            raise ValueError("state labels must be strings")
        seen.add(state_id)
        normalized.append((state_id, label))
    normalized.sort(key=lambda item: item[0])
    return (
        "{"
        + ",".join(
            json.dumps(str(state_id), ensure_ascii=False)
            + ":"
            + json.dumps(label, ensure_ascii=False, separators=(",", ":"))
            for state_id, label in normalized
        )
        + "}"
    ).encode("utf-8")


def _parse_path(path: str) -> tuple[str, int | None, int | None]:
    if path in ("", "/"):
        return ("cartridge", None, None)
    match = _ANCHOR.fullmatch(path)
    if match:
        return ("anchor", int(match.group(1)), None)
    match = _STATE.fullmatch(path)
    if match:
        return ("state", int(match.group(1)), int(match.group(2)))
    match = _GATEWAY.fullmatch(path)
    if match:
        return ("gateway", int(match.group(1)), None)
    _fail("ERR_SYNTAX")


def _resolve_parsed(table_hash: str, path: str, registry: Mapping[str, Any]) -> dict[str, Any]:
    if not _HASH.fullmatch(table_hash):
        _fail("ERR_SYNTAX")
    tables = registry.get("tables", {})
    table = tables.get(table_hash)
    if table is None:
        _fail("ERR_UNKNOWN_TABLE")
    kind, first, second = _parse_path(path)
    if kind == "cartridge":
        return {"kind": "cartridge", "table_hash": table_hash}
    if kind == "anchor":
        if first not in table.get("anchor_ids", []):
            _fail("ERR_UNKNOWN_ANCHOR")
        return {"kind": "anchor", "table_hash": table_hash, "anchor_id": first}
    if kind == "state":
        if first not in table.get("anchor_ids", []):
            _fail("ERR_UNKNOWN_ANCHOR")
        if second not in table.get("state_ids", []):
            _fail("ERR_UNKNOWN_STATE")
        return {"kind": "state", "table_hash": table_hash, "anchor_id": first, "state_id": second}
    if first not in table.get("gateway_ids", []):
        _fail("ERR_UNKNOWN_GATEWAY")
    return {"kind": "gateway", "table_hash": table_hash, "gateway_id": first}


def resolve_reference(reference: str, registry: Mapping[str, Any]) -> dict[str, Any]:
    """Resolve canonical lweb:// URIs or local @alias shorthand only."""
    if not isinstance(reference, str):
        _fail("ERR_SYNTAX")
    if reference.startswith("lweb://"):
        match = _URI.fullmatch(reference)
        if not match:
            _fail("ERR_SYNTAX")
        return _resolve_parsed(match.group(1), match.group(2), registry)
    if reference.startswith("@"):
        match = _ALIAS.fullmatch(reference)
        if not match:
            _fail("ERR_SYNTAX")
        label, suffix = match.group(1), match.group(2) or ""
        aliases = registry.get("aliases", {})
        table_hash = aliases.get(label)
        if table_hash is None:
            _fail("ERR_UNKNOWN_ALIAS")
        path = ""
        if suffix:
            anchor_match = _ALIAS_ANCHOR.fullmatch(suffix)
            gateway_match = _ALIAS_GATEWAY.fullmatch(suffix)
            if anchor_match:
                anchor_id = anchor_match.group(1)
                state_id = anchor_match.group(2)
                path = f"/a/{anchor_id}" + (f"/s/{state_id}" if state_id is not None else "")
            elif gateway_match:
                path = f"/g/{gateway_match.group(1)}"
            else:
                _fail("ERR_SYNTAX")
        return _resolve_parsed(table_hash, path, registry)
    _fail("ERR_SYNTAX")


def resolve_canoe_route(route: str, registry: Mapping[str, Any]) -> dict[str, Any]:
    """Resolve only the Canoe #lweb= fragment namespace."""
    if not isinstance(route, str) or not route.startswith("#lweb="):
        _fail("ERR_SYNTAX")
    return resolve_reference("lweb://" + route[6:], registry)


def decode_wire_fragment(fragment: str) -> bytes:
    """Decode a canonical #x256= 19-byte RP13E envelope representation."""
    if not isinstance(fragment, str) or not fragment.startswith("#x256="):
        _fail("ERR_INVALID_FRAME")
    encoded = fragment[6:]
    if not _B64URL_26.fullmatch(encoded):
        _fail("ERR_INVALID_FRAME")
    try:
        frame = base64.urlsafe_b64decode(encoded + "==")
    except (binascii.Error, ValueError):
        _fail("ERR_INVALID_FRAME")
    if len(frame) != 19:
        _fail("ERR_INVALID_FRAME")
    canonical = base64.urlsafe_b64encode(frame).decode("ascii").rstrip("=")
    if canonical != encoded:
        _fail("ERR_INVALID_FRAME")
    return frame


def encode_wire_fragment(frame: bytes | bytearray | memoryview) -> str:
    raw = bytes(frame)
    if len(raw) != 19:
        _fail("ERR_INVALID_FRAME")
    return "#x256=" + base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def crc32_ieee(data: bytes) -> int:
    return zlib.crc32(data) & 0xFFFFFFFF
