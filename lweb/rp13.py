"""Thin integration boundary to the canonical RP-13 v1 codec.

The codec is supplied by the canonical RP13 repository at test/runtime setup.
This module intentionally contains no wire-format implementation.
"""
from __future__ import annotations

from dataclasses import dataclass
from types import ModuleType
from typing import Any


class RP13IntegrationError(ValueError):
    """A payload is not a valid canonical RP-13 v1 frame."""


@dataclass(frozen=True)
class RP13Frame:
    raw: bytes
    decoded: dict[str, Any]


class RP13CodecAdapter:
    """Validate/inspect RP-13 frames using an injected canonical codec module.

    The adapter never constructs, rewrites, wraps, or authenticates frames.
    The original immutable bytes are the transport payload.
    """

    def __init__(self, codec: ModuleType):
        if not callable(getattr(codec, "decode", None)):
            raise TypeError("canonical codec must expose decode(frame, strict=...)")
        self._codec = codec

    def inspect_v1(self, frame: bytes) -> RP13Frame:
        if not isinstance(frame, bytes):
            raise TypeError("RP-13 frame must be bytes")
        if len(frame) != 13:
            raise RP13IntegrationError("RP-13 v1 frame must be exactly 13 bytes")
        decoded = self._codec.decode(frame, strict=False)
        if decoded is None or decoded.get("version") != 0:
            raise RP13IntegrationError("frame is not a recognized RP-13 v1 frame")
        return RP13Frame(raw=frame, decoded=decoded)

    @staticmethod
    def transport_payload(frame: RP13Frame) -> bytes:
        """Return the exact canonical frame bytes, unchanged."""
        return frame.raw
