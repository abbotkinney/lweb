"""Transport-neutral byte delivery primitives for LWeb.

Adapters carry opaque protocol bytes. They do not parse, rewrite, authenticate,
or assign meaning to RP-13/RP-13E messages.
"""
from __future__ import annotations

import queue
import socket
import threading
from dataclasses import dataclass
from typing import Protocol, runtime_checkable


class TransportError(Exception):
    """Base class for adapter delivery failures."""


class TransportClosed(TransportError):
    """The local transport endpoint has been closed."""


class MessageTooLarge(TransportError):
    """A message exceeds the configured adapter payload limit."""


@dataclass(frozen=True)
class ReceivedMessage:
    """Opaque bytes and the adapter-specific source locator."""

    data: bytes
    peer: object


@runtime_checkable
class Transport(Protocol):
    """Minimal message transport contract; payload semantics belong above it."""

    @property
    def max_payload(self) -> int: ...

    def send(self, data: bytes, peer: object | None = None) -> None:
        """Deliver one message or raise a typed TransportError."""

    def receive(self, timeout: float | None = None) -> ReceivedMessage | None:
        """Return one message, or None when the timeout elapses."""

    def close(self) -> None: ...


def _validate_payload(data: bytes, maximum: int) -> None:
    if not isinstance(data, bytes):
        raise TypeError("transport payload must be bytes")
    if len(data) > maximum:
        raise MessageTooLarge(f"payload is {len(data)} bytes; limit is {maximum}")


class _SimulatedLink:
    def __init__(self, names: tuple[str, str], max_payload: int):
        if max_payload <= 0:
            raise ValueError("max_payload must be positive")
        self.names = names
        self.max_payload = max_payload
        self.queues = (queue.Queue(), queue.Queue())
        self.closed = [False, False]
        self.lock = threading.Lock()


class SimulatedTransport:
    """One endpoint of a deterministic, in-memory, point-to-point link."""

    _CLOSED = object()

    def __init__(self, link: _SimulatedLink, index: int):
        self._link = link
        self._index = index

    @property
    def name(self) -> str:
        return self._link.names[self._index]

    @property
    def max_payload(self) -> int:
        return self._link.max_payload

    def send(self, data: bytes, peer: object | None = None) -> None:
        _validate_payload(data, self.max_payload)
        target = 1 - self._index
        expected = self._link.names[target]
        if peer is not None and peer != expected:
            raise TransportError(f"simulated peer {peer!r} is not connected")
        with self._link.lock:
            if self._link.closed[self._index]:
                raise TransportClosed("local simulated endpoint is closed")
            if self._link.closed[target]:
                raise TransportClosed("remote simulated endpoint is closed")
            self._link.queues[target].put((bytes(data), self.name))

    def receive(self, timeout: float | None = None) -> ReceivedMessage | None:
        if timeout is not None and timeout < 0:
            raise ValueError("timeout must be non-negative or None")
        with self._link.lock:
            if self._link.closed[self._index]:
                raise TransportClosed("local simulated endpoint is closed")
        try:
            item = self._link.queues[self._index].get(timeout=timeout)
        except queue.Empty:
            return None
        if item is self._CLOSED:
            raise TransportClosed("local simulated endpoint is closed")
        data, peer = item
        return ReceivedMessage(data=data, peer=peer)

    def close(self) -> None:
        with self._link.lock:
            if not self._link.closed[self._index]:
                self._link.closed[self._index] = True
                self._link.queues[self._index].put(self._CLOSED)


def simulated_pair(
    left: str = "left", right: str = "right", *, max_payload: int = 1200
) -> tuple[SimulatedTransport, SimulatedTransport]:
    """Create two connected endpoints for tests and software-only simulations."""
    if not left or not right or left == right:
        raise ValueError("endpoint names must be non-empty and distinct")
    link = _SimulatedLink((left, right), max_payload)
    return SimulatedTransport(link, 0), SimulatedTransport(link, 1)


class UDPTransport:
    """Bounded UDP datagram adapter; provides no reliability or security."""

    def __init__(
        self,
        bind: tuple[str, int] = ("0.0.0.0", 0),
        *,
        max_payload: int = 1200,
        receive_buffer: int | None = None,
    ):
        if not 1 <= max_payload <= 65507:
            raise ValueError("max_payload must be between 1 and 65507")
        if receive_buffer is not None and receive_buffer < max_payload:
            raise ValueError("receive_buffer must be at least max_payload")
        self._max_payload = max_payload
        self._receive_buffer = receive_buffer or max_payload
        self._socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self._socket.bind(bind)
        self._closed = False
        self._lock = threading.Lock()

    @property
    def address(self) -> tuple[str, int]:
        return self._socket.getsockname()

    @property
    def max_payload(self) -> int:
        return self._max_payload

    def send(self, data: bytes, peer: object | None = None) -> None:
        _validate_payload(data, self.max_payload)
        if not isinstance(peer, tuple) or len(peer) != 2:
            raise ValueError("UDP peer must be an (IPv4 address, port) tuple")
        with self._lock:
            if self._closed:
                raise TransportClosed("UDP endpoint is closed")
            try:
                sent = self._socket.sendto(data, peer)
            except OSError as exc:
                raise TransportError(f"UDP send failed: {exc}") from exc
        if sent != len(data):
            raise TransportError("UDP datagram was not sent in full")

    def receive(self, timeout: float | None = None) -> ReceivedMessage | None:
        if timeout is not None and timeout < 0:
            raise ValueError("timeout must be non-negative or None")
        with self._lock:
            if self._closed:
                raise TransportClosed("UDP endpoint is closed")
            try:
                self._socket.settimeout(timeout)
                data, peer = self._socket.recvfrom(self._receive_buffer + 1)
            except socket.timeout:
                return None
            except OSError as exc:
                if self._closed:
                    raise TransportClosed("UDP endpoint is closed") from exc
                raise TransportError(f"UDP receive failed: {exc}") from exc
        if len(data) > self.max_payload:
            raise MessageTooLarge("received UDP datagram exceeds configured payload limit")
        return ReceivedMessage(data=data, peer=peer)

    def close(self) -> None:
        with self._lock:
            if not self._closed:
                self._closed = True
                self._socket.close()

    def __enter__(self) -> "UDPTransport":
        return self

    def __exit__(self, exc_type, exc, traceback) -> None:
        self.close()
