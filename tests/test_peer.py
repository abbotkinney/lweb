from __future__ import annotations
import threading
import pytest
from lweb.identity import content_id
from lweb.resolver import LocalResolver, Manifest, ResolveStatus
from lweb.transport import MessageTooLarge, simulated_pair
from lweb.peer import LWebPeerService, PeerTimeout, ProtocolMessageError, RemoteResourceUnavailable

def _serve_once(service):
    thread = threading.Thread(target=lambda: service.serve_once(timeout=1), daemon=True)
    thread.start()
    return thread

def test_discovery_records_peer_capabilities():
    left, right = simulated_pair("alpha", "beta", max_payload=1200)
    a, b = LWebPeerService("alpha", left, LocalResolver()), LWebPeerService("beta", right, LocalResolver())
    thread = _serve_once(b)
    record = a.discover("beta")
    thread.join(timeout=1)
    assert record.node_id == "beta" and "discovery" in record.services
    assert record.transport_peer == "beta"
    left.close(); right.close()

def test_resource_handoff_verifies_cid_and_downgrades_remote_trust():
    left, right = simulated_pair("requester", "publisher", max_payload=1200)
    source, destination = LocalResolver(), LocalResolver()
    payload = b"small local resource"
    cid = source.put_object(payload)
    source.publish_local_manifest(Manifest("lweb://venice/demo", 7, cid, len(payload),
                                            publisher_verified=True, publisher="publisher-key"))
    requester = LWebPeerService("requester", left, destination, max_resource_bytes=256)
    publisher = LWebPeerService("publisher", right, source, max_resource_bytes=256)
    thread = _serve_once(publisher)
    result = requester.fetch_resource("LWEB://VENICE/demo", "publisher")
    thread.join(timeout=1)
    assert result.status is ResolveStatus.FOUND_LOCAL_CURRENT and result.data == payload
    assert result.manifest is not None and result.manifest.publisher_verified is False
    left.close(); right.close()

def test_resource_handoff_refuses_remote_oversized_resource():
    left, right = simulated_pair("requester", "publisher", max_payload=1200)
    source = LocalResolver()
    payload = b"x" * 600
    cid = source.put_object(payload)
    source.publish_local_manifest(Manifest("lweb://venice/large", 1, cid, len(payload)))
    requester = LWebPeerService("requester", left, LocalResolver(), max_resource_bytes=100)
    publisher = LWebPeerService("publisher", right, source, max_resource_bytes=100)
    thread = _serve_once(publisher)
    with pytest.raises(RemoteResourceUnavailable):
        requester.fetch_resource("lweb://venice/large", "publisher")
    thread.join(timeout=1)
    left.close(); right.close()

def test_discovery_timeout_is_typed():
    left, right = simulated_pair()
    requester = LWebPeerService("left", left, LocalResolver())
    with pytest.raises(PeerTimeout):
        requester.discover("right", timeout=0.001)
    left.close(); right.close()

def test_resource_handoff_fails_closed_when_response_exceeds_transport_limit():
    left, right = simulated_pair("requester", "publisher", max_payload=120)
    source = LocalResolver()
    payload = b"resource" * 20
    cid = source.put_object(payload)
    source.publish_local_manifest(Manifest("lweb://venice/demo", 1, cid, len(payload)))
    requester = LWebPeerService("requester", left, LocalResolver(), max_resource_bytes=512)
    publisher = LWebPeerService("publisher", right, source, max_resource_bytes=512)
    thread = _serve_once(publisher)
    with pytest.raises(MessageTooLarge):
        requester.fetch_resource("lweb://venice/demo", "publisher")
    thread.join(timeout=1)
    left.close(); right.close()

def test_service_rejects_non_service_bytes():
    left, right = simulated_pair("left", "right")
    left.send(b"not json", "right")
    service = LWebPeerService("right", right, LocalResolver())
    with pytest.raises(ProtocolMessageError):
        service.serve_once(timeout=0.1)
    left.close(); right.close()
