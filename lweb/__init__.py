"""LWeb local-first resource resolution reference package."""
from .identity import InvalidResourceName, canonicalize_name, content_id, resource_id
from .resolver import LocalResolver, Manifest, ResolvePolicy, ResolveResult, ResolveStatus
from .transport import (
    MessageTooLarge, ReceivedMessage, SimulatedTransport, Transport,
    TransportClosed, TransportError, UDPTransport, simulated_pair,
)

__all__ = [
    "InvalidResourceName", "canonicalize_name", "content_id", "resource_id",
    "LocalResolver", "Manifest", "ResolvePolicy", "ResolveResult", "ResolveStatus",
    "MessageTooLarge", "ReceivedMessage", "SimulatedTransport", "Transport",
    "TransportClosed", "TransportError", "UDPTransport", "simulated_pair",
]
