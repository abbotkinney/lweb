from datetime import datetime, timedelta, timezone
import pytest
from lweb.identity import InvalidResourceName, canonicalize_name, content_id, resource_id
from lweb.resolver import LocalResolver, Manifest, ResolvePolicy, ResolveStatus

def test_nfc_and_authority_canonicalization():
    assert canonicalize_name("LWEB://VENICE/cafe\u0301/report") == "lweb://venice/café/report"

def test_rid_is_stable_for_canonical_equivalent_names():
    assert resource_id("LWEB://VENICE/surf/report") == resource_id("lweb://venice/surf/report")

@pytest.mark.parametrize("name", ["", "https://venice/report", "lweb://venice",
    "lweb://venice/a//b", "lweb://venice/../secret", "lweb://venice/%2e%2e/secret",
    "lweb://user@venice/report", "lweb://venice:80/report", "lweb://venice:bad/report"])
def test_rejects_invalid_names(name):
    with pytest.raises(InvalidResourceName):
        canonicalize_name(name)

def test_content_id_known_sha256_vector():
    assert content_id(b"abc") == "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"

def test_local_hit_verifies_content():
    resolver = LocalResolver()
    payload = b"Venice local resource"
    cid = resolver.put_object(payload)
    resolver.publish_local_manifest(Manifest("lweb://venice/demo", 1, cid, len(payload), publisher_verified=True))
    result = resolver.resolve("lweb://venice/demo", ResolvePolicy(require_verified_publisher=True))
    assert result.status is ResolveStatus.FOUND_LOCAL_CURRENT
    assert result.data == payload and result.verified and result.provenance == "local"

def test_missing_resource_is_typed_not_found():
    assert LocalResolver().resolve("lweb://venice/missing").status is ResolveStatus.NOT_FOUND

def test_expired_manifest_requires_explicit_stale_policy():
    resolver = LocalResolver()
    payload = b"old"
    cid = resolver.put_object(payload)
    expiry = datetime.now(timezone.utc) - timedelta(hours=1)
    resolver.publish_local_manifest(Manifest("lweb://venice/old", 1, cid, len(payload), expires_at=expiry))
    assert resolver.resolve("lweb://venice/old").status is ResolveStatus.EXPIRED
    stale = resolver.resolve("lweb://venice/old", ResolvePolicy(allow_stale=True))
    assert stale.status is ResolveStatus.FOUND_LOCAL_STALE and stale.data == payload

def test_size_limit():
    resolver = LocalResolver()
    data = b"12345"
    cid = resolver.put_object(data)
    resolver.publish_local_manifest(Manifest("lweb://venice/large", 1, cid, len(data)))
    assert resolver.resolve("lweb://venice/large", ResolvePolicy(max_bytes=4)).status is ResolveStatus.RESOURCE_TOO_LARGE

def test_schema_compatibility_is_explicit():
    resolver = LocalResolver()
    data = b"{}"
    cid = resolver.put_object(data)
    resolver.publish_local_manifest(Manifest("lweb://venice/state", 1, cid, len(data),
        schema_id="venice.state", schema_version=2))
    result = resolver.resolve("lweb://venice/state", ResolvePolicy(supported_schemas={"venice.state": (1,)}))
    assert result.status is ResolveStatus.SCHEMA_UNSUPPORTED

def test_corrupt_local_object_is_rejected():
    resolver = LocalResolver()
    data = b"original"
    cid = content_id(data)
    resolver._objects[cid] = b"tampered"
    resolver.publish_local_manifest(Manifest("lweb://venice/corrupt", 1, cid, len(data)))
    assert resolver.resolve("lweb://venice/corrupt").status is ResolveStatus.HASH_MISMATCH
