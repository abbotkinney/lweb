"""Experimental LWeb discovery and small-resource handoff service.

The JSON control envelope is an LWeb application-level service record. It is
not an RP-13 opcode and never parses or rewrites RP-13/RP-13E payloads.
"""
from __future__ import annotations
import base64, json, uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from .identity import canonicalize_name, content_id
from .resolver import LocalResolver, Manifest, ResolveResult
from .transport import MessageTooLarge, Transport

class ServiceError(Exception):
    """Base class for LWeb peer-service failures."""
class PeerTimeout(ServiceError):
    """No matching peer response arrived before the deadline."""
class ProtocolMessageError(ServiceError):
    """A peer sent a malformed or unsupported service record."""
class RemoteResourceUnavailable(ServiceError):
    """The remote peer does not have an acceptable local copy."""

@dataclass(frozen=True)
class PeerRecord:
    node_id: str
    services: tuple[str, ...]
    profiles: tuple[str, ...]
    transport_peer: object

def _encode(record: dict[str, Any], maximum: int) -> bytes:
    try:
        payload = json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    except (TypeError, ValueError) as exc:
        raise ProtocolMessageError("service record is not JSON serializable") from exc
    if len(payload) > maximum:
        raise MessageTooLarge(f"service record is {len(payload)} bytes; transport limit is {maximum}")
    return payload

def _decode(payload: bytes) -> dict[str, Any]:
    try:
        value = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ProtocolMessageError("invalid UTF-8 JSON service record") from exc
    if not isinstance(value, dict) or value.get("service_version") != 1:
        raise ProtocolMessageError("unsupported or malformed service record")
    if not isinstance(value.get("request_id"), str):
        raise ProtocolMessageError("service record has no request identifier")
    return value

class LWebPeerService:
    """Discovery and bounded resource handoff over an existing Transport."""
    def __init__(self, node_id: str, transport: Transport, resolver: LocalResolver, *,
                 max_resource_bytes: int = 512,
                 services: tuple[str, ...] = ("discovery", "resource-read"),
                 profiles: tuple[str, ...] = ("rp13", "rp13e")):
        if not node_id or len(node_id) > 128:
            raise ValueError("node_id must contain 1..128 characters")
        if max_resource_bytes < 0:
            raise ValueError("max_resource_bytes must be non-negative")
        self.node_id, self.transport, self.resolver = node_id, transport, resolver
        self.max_resource_bytes = max_resource_bytes
        self.services = tuple(sorted(set(services)))
        self.profiles = tuple(sorted(set(profiles)))
        self.peers: dict[str, PeerRecord] = {}

    def _send(self, record: dict[str, Any], peer: object) -> None:
        self.transport.send(_encode(record, self.transport.max_payload), peer)

    def discover(self, peer: object, *, timeout: float = 1.0) -> PeerRecord:
        request_id = uuid.uuid4().hex
        self._send({"service_version": 1, "kind": "discover", "request_id": request_id,
                    "node_id": self.node_id}, peer)
        response = self.transport.receive(timeout)
        if response is None:
            raise PeerTimeout("discovery response timed out")
        record = _decode(response.data)
        if record.get("kind") != "peer_record" or record.get("request_id") != request_id:
            raise ProtocolMessageError("unexpected discovery response")
        node_id, services, profiles = record.get("node_id"), record.get("services"), record.get("profiles")
        if (not isinstance(node_id, str) or not node_id or
            not isinstance(services, list) or not all(isinstance(x, str) for x in services) or
            not isinstance(profiles, list) or not all(isinstance(x, str) for x in profiles)):
            raise ProtocolMessageError("invalid peer capability record")
        result = PeerRecord(node_id, tuple(services), tuple(profiles), response.peer)
        self.peers[node_id] = result
        return result

    def fetch_resource(self, name: str, peer: object, *, timeout: float = 1.0) -> ResolveResult:
        canonical = canonicalize_name(name)
        request_id = uuid.uuid4().hex
        self._send({"service_version": 1, "kind": "resource_get",
                    "request_id": request_id, "name": canonical}, peer)
        response = self.transport.receive(timeout)
        if response is None:
            raise PeerTimeout("resource response timed out")
        record = _decode(response.data)
        if record.get("request_id") != request_id:
            raise ProtocolMessageError("resource response request identifier mismatch")
        if record.get("kind") == "resource_error":
            raise RemoteResourceUnavailable(str(record.get("reason", "not available")))
        if record.get("kind") != "resource_data" or record.get("name") != canonical:
            raise ProtocolMessageError("unexpected resource response")
        try:
            encoded = record["data"]
            if not isinstance(encoded, str):
                raise TypeError
            data = base64.b64decode(encoded, validate=True)
            metadata = record["manifest"]
            if not isinstance(metadata, dict):
                raise TypeError
            expires = metadata.get("expires_at")
            manifest = Manifest(
                resource_name=canonical, revision=metadata["revision"], cid=metadata["cid"],
                size=metadata["size"], media_type=metadata["media_type"],
                schema_id=metadata.get("schema_id"), schema_version=metadata.get("schema_version"),
                expires_at=datetime.fromisoformat(expires) if expires else None,
                publisher_verified=False, publisher=metadata.get("publisher"))
        except (KeyError, TypeError, ValueError) as exc:
            raise ProtocolMessageError("invalid resource manifest or object encoding") from exc
        if manifest.size > self.max_resource_bytes:
            raise MessageTooLarge("resource exceeds local handoff policy")
        if len(data) != manifest.size or content_id(data) != manifest.cid:
            raise ProtocolMessageError("resource length or CID verification failed")
        self.resolver.put_object(data)
        self.resolver.publish_local_manifest(manifest)
        return self.resolver.resolve(canonical)

    def serve_once(self, *, timeout: float | None = None) -> bool:
        """Handle one request; return False on receive timeout."""
        incoming = self.transport.receive(timeout)
        if incoming is None:
            return False
        request = _decode(incoming.data)
        kind, request_id = request.get("kind"), request["request_id"]
        if kind == "discover":
            self._send({"service_version": 1, "kind": "peer_record", "request_id": request_id,
                        "node_id": self.node_id, "services": list(self.services),
                        "profiles": list(self.profiles)}, incoming.peer)
            return True
        if kind == "resource_get":
            name = request.get("name")
            if not isinstance(name, str):
                raise ProtocolMessageError("resource_get requires a resource name")
            canonical = canonicalize_name(name)
            result = self.resolver.resolve(canonical)
            if not result.found or result.manifest is None or result.data is None:
                self._send({"service_version": 1, "kind": "resource_error",
                            "request_id": request_id, "reason": result.status.value}, incoming.peer)
                return True
            if len(result.data) > self.max_resource_bytes:
                self._send({"service_version": 1, "kind": "resource_error",
                            "request_id": request_id, "reason": "RESOURCE_TOO_LARGE"}, incoming.peer)
                return True
            manifest = result.manifest
            response = {
                "service_version": 1, "kind": "resource_data", "request_id": request_id,
                "name": canonical,
                "manifest": {"revision": manifest.revision, "cid": manifest.cid,
                    "size": manifest.size, "media_type": manifest.media_type,
                    "schema_id": manifest.schema_id, "schema_version": manifest.schema_version,
                    "expires_at": manifest.expires_at.isoformat() if manifest.expires_at else None,
                    "publisher": manifest.publisher},
                "data": base64.b64encode(result.data).decode("ascii")}
            try:
                self._send(response, incoming.peer)
            except MessageTooLarge:
                self._send({
                    "service_version": 1, "kind": "resource_error",
                    "request_id": request_id, "reason": "TRANSPORT_MESSAGE_LIMIT"
                }, incoming.peer)
            return True
        raise ProtocolMessageError(f"unsupported service operation: {kind!r}")
