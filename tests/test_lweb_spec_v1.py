import hashlib
import json
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from lweb_spec_v1 import (  # noqa: E402
    LWebSpecError,
    canonical_anchors_bytes,
    canonical_states_bytes,
    crc32_ieee,
    decode_wire_fragment,
    encode_wire_fragment,
    resolve_canoe_route,
    resolve_reference,
)

FIXTURE = json.loads((ROOT / "fixtures/lweb-spec-v1.json").read_text(encoding="utf-8"))


class LWebV1FixtureTests(unittest.TestCase):
    def test_anchor_bytes_match_literal_fixture_before_fingerprints(self):
        cartridge = FIXTURE["cartridge"]
        actual = canonical_anchors_bytes(cartridge["anchors"])
        expected = cartridge["anchors_utf8"].encode("utf-8")
        self.assertEqual(actual, expected)
        self.assertEqual(len(actual), cartridge["anchors_byte_length"])
        digest = hashlib.sha256(actual).hexdigest()
        self.assertEqual(digest, cartridge["anchors_sha256"])
        self.assertEqual(digest[:8], cartridge["table_hash_u32_be"])

    def test_state_bytes_match_literal_fixture_before_fingerprint(self):
        cartridge = FIXTURE["cartridge"]
        actual = canonical_states_bytes(cartridge["states"])
        expected = cartridge["states_utf8"].encode("utf-8")
        self.assertEqual(actual, expected)
        self.assertEqual(len(actual), cartridge["states_byte_length"])
        self.assertEqual(f"{crc32_ieee(actual):08x}", cartridge["states_crc32_ieee"])

    def test_anchor_input_order_does_not_change_canonical_bytes(self):
        anchors = list(reversed(FIXTURE["cartridge"]["anchors"]))
        self.assertEqual(
            canonical_anchors_bytes(anchors),
            FIXTURE["cartridge"]["anchors_utf8"].encode("utf-8"),
        )

    def test_state_ids_are_sorted_numerically_not_lexicographically(self):
        states = {"10": "ten", "2": "two", "1": "one"}
        self.assertEqual(
            canonical_states_bytes(states),
            b'{"1":"one","2":"two","10":"ten"}',
        )

    def test_compiler_rejects_duplicate_ids_unknown_keys_and_wrong_types(self):
        anchors = FIXTURE["cartridge"]["anchors"]
        with self.assertRaises(ValueError):
            canonical_anchors_bytes(anchors + [dict(anchors[0])])
        with self.assertRaises(ValueError):
            canonical_anchors_bytes([{**anchors[0], "extra": 1}])
        with self.assertRaises(ValueError):
            canonical_anchors_bytes([{**anchors[0], "lat_e7": True}])
        with self.assertRaises(ValueError):
            canonical_states_bytes({"01": "bad"})
        with self.assertRaises(ValueError):
            canonical_states_bytes({"0": 7})

    def test_address_positive_vectors(self):
        for vector in FIXTURE["address_vectors"]["valid"]:
            with self.subTest(reference=vector["input"]):
                self.assertEqual(
                    resolve_reference(vector["input"], FIXTURE["registry"]),
                    vector["expected"],
                )

    def test_address_negative_vectors(self):
        for vector in FIXTURE["address_vectors"]["invalid"]:
            with self.subTest(reference=vector["input"]):
                with self.assertRaises(LWebSpecError) as caught:
                    resolve_reference(vector["input"], FIXTURE["registry"])
                self.assertEqual(caught.exception.code, vector["error"])

    def test_canoe_route_vectors_are_a_separate_namespace(self):
        for vector in FIXTURE["address_vectors"]["canoe_route_valid"]:
            self.assertEqual(
                resolve_canoe_route(vector["input"], FIXTURE["registry"]),
                vector["expected"],
            )
        for vector in FIXTURE["address_vectors"]["canoe_route_invalid"]:
            with self.assertRaises(LWebSpecError) as caught:
                resolve_canoe_route(vector["input"], FIXTURE["registry"])
            self.assertEqual(caught.exception.code, vector["error"])

    def test_x256_valid_vector_round_trips(self):
        vector = FIXTURE["wire_vectors"]["valid"]
        frame = decode_wire_fragment(vector["fragment"])
        self.assertEqual(frame.hex(), vector["frame_hex"])
        self.assertEqual(len(frame), vector["frame_byte_length"])
        self.assertEqual(encode_wire_fragment(frame), vector["fragment"])

    def test_x256_invalid_vectors_reject_noncanonical_unused_bits_and_namespace_mixups(self):
        for vector in FIXTURE["wire_vectors"]["invalid"]:
            with self.subTest(fragment=vector["fragment"]):
                with self.assertRaises(LWebSpecError) as caught:
                    decode_wire_fragment(vector["fragment"])
                self.assertEqual(caught.exception.code, vector["error"])


if __name__ == "__main__":
    unittest.main()
