"""Integration tests against a pinned checkout of the canonical RP13 repository."""
from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path

import pytest

from lweb.rp13 import RP13CodecAdapter, RP13IntegrationError


RP13_SOURCE = Path(os.environ.get("RP13_SOURCE", "rp13"))
codec_path = RP13_SOURCE / "rp13_codec.py"
vectors_path = RP13_SOURCE / "vectors.json"

if not codec_path.is_file() or not vectors_path.is_file():
    pytest.skip("canonical RP13 checkout not supplied", allow_module_level=True)

spec = importlib.util.spec_from_file_location("canonical_rp13_codec", codec_path)
assert spec and spec.loader
codec = importlib.util.module_from_spec(spec)
spec.loader.exec_module(codec)
adapter = RP13CodecAdapter(codec)
vectors = json.loads(vectors_path.read_text(encoding="utf-8"))


def test_all_canonical_v1_golden_vectors_are_accepted_byte_exactly():
    accepted = 0
    for vector in vectors["vectors"]:
        raw = bytes.fromhex(vector["hex"])
        expected = vector["expected"]
        if expected.get("action") == "DROP":
            with pytest.raises(RP13IntegrationError):
                adapter.inspect_v1(raw)
            continue
        inspected = adapter.inspect_v1(raw)
        assert inspected.raw == raw
        assert adapter.transport_payload(inspected) == raw
        assert inspected.decoded["version"] == 0
        assert inspected.decoded["opcode"] == int(expected["opcode"], 16)
        accepted += 1
    assert accepted >= 10


def test_rp13e_reserved_version_is_not_misclassified_as_v1():
    vector = next(v for v in vectors["vectors"]
                  if v["expected"].get("action") == "DROP")
    with pytest.raises(RP13IntegrationError):
        adapter.inspect_v1(bytes.fromhex(vector["hex"]))


@pytest.mark.parametrize("raw", [b"", b"\x01" * 12, b"\x01" * 14])
def test_non_13_byte_payload_is_rejected(raw):
    with pytest.raises(RP13IntegrationError):
        adapter.inspect_v1(raw)


def test_adapter_rejects_unknown_v1_opcode():
    # Version 0, opcode 0x3f: reserved/unknown in the canonical codec.
    with pytest.raises(RP13IntegrationError):
        adapter.inspect_v1(bytes([0x3F]) + bytes(12))
