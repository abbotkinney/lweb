from __future__ import annotations

import socket
import threading

import pytest

from lweb.transport import (
    MessageTooLarge,
    TransportClosed,
    UDPTransport,
    simulated_pair,
)


def test_simulated_transport_preserves_opaque_bytes_and_peer():
    left, right = simulated_pair("node-a", "node-b")
    payload = bytes(range(256))
    left.send(payload)
    message = right.receive(timeout=0.1)
    assert message is not None
    assert message.data == payload
    assert message.peer == "node-a"
    left.close()
    right.close()


def test_simulated_transport_timeout_returns_none():
    left, right = simulated_pair()
    assert left.receive(timeout=0.001) is None
    left.close()
    right.close()


def test_simulated_transport_enforces_payload_limit():
    left, right = simulated_pair(max_payload=3)
    with pytest.raises(MessageTooLarge):
        left.send(b"four")
    left.close()
    right.close()


def test_simulated_transport_rejects_unknown_peer():
    left, right = simulated_pair()
    with pytest.raises(Exception):
        left.send(b"x", peer="somewhere-else")
    left.close()
    right.close()


def test_simulated_transport_rejects_send_after_close():
    left, right = simulated_pair()
    left.close()
    with pytest.raises(TransportClosed):
        left.send(b"x")
    right.close()


def test_udp_loopback_preserves_datagram_and_source():
    receiver = UDPTransport(("127.0.0.1", 0), max_payload=256)
    sender = UDPTransport(("127.0.0.1", 0), max_payload=256)
    try:
        payload = b"RP-13/RP-13E opaque test vector\x00\xff"
        sender.send(payload, receiver.address)
        message = receiver.receive(timeout=1)
        assert message is not None
        assert message.data == payload
        assert message.peer == sender.address
    finally:
        sender.close()
        receiver.close()


def test_udp_receive_timeout_returns_none():
    with UDPTransport(("127.0.0.1", 0)) as endpoint:
        assert endpoint.receive(timeout=0.001) is None


def test_udp_rejects_oversized_send():
    with UDPTransport(("127.0.0.1", 0), max_payload=2) as endpoint:
        with pytest.raises(MessageTooLarge):
            endpoint.send(b"abc", ("127.0.0.1", 9))


def test_udp_requires_explicit_peer():
    with UDPTransport(("127.0.0.1", 0)) as endpoint:
        with pytest.raises(ValueError):
            endpoint.send(b"x")


def test_udp_rejects_invalid_payload_limit():
    with pytest.raises(ValueError):
        UDPTransport(("127.0.0.1", 0), max_payload=0)
