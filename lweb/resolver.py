"""Local-only resolver. No network or gateway adapters are enabled."""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Mapping
from .identity import canonicalize_name, content_id, resource_id

class ResolveStatus(str, Enum):
    FOUND_LOCAL_CURRENT = "FOUND_LOCAL_CURRENT"
    FOUND_LOCAL_STALE = "FOUND_LOCAL_STALE"
    NOT_FOUND = "NOT_FOUND"
    EXPIRED = "EXPIRED"
    UNTRUSTED_PUBLISHER = "UNTRUSTED_PUBLISHER"
    HASH_MISMATCH = "HASH_MISMATCH"
    SCHEMA_UNSUPPORTED = "SCHEMA_UNSUPPORTED"
    RESOURCE_TOO_LARGE = "RESOURCE_TOO_LARGE"

@dataclass(frozen=True)
class Manifest:
    resource_name: str
    revision: int
    cid: str
    size: int
    media_type: str = "application/octet-stream"
    schema_id: str | None = None
    schema_version: int | None = None
    expires_at: datetime | None = None
    publisher_verified: bool = False
    publisher: str | None = None

    def __post_init__(self):
        object.__setattr__(self, "resource_name", canonicalize_name(self.resource_name))
        if self.revision < 0 or self.size < 0:
            raise ValueError("revision and size must be non-negative")
        if not self.cid.startswith("sha256:") or len(self.cid) != 71:
            raise ValueError("CID must be sha256:<64 hex>")
        try:
            int(self.cid[7:], 16)
        except ValueError as exc:
            raise ValueError("CID digest must be hexadecimal") from exc
        if (self.schema_id is None) != (self.schema_version is None):
            raise ValueError("schema_id and schema_version must be supplied together")
        if self.expires_at is not None and self.expires_at.tzinfo is None:
            raise ValueError("expires_at must be timezone-aware")

    @property
    def rid(self) -> str:
        return resource_id(self.resource_name)

@dataclass(frozen=True)
class ResolvePolicy:
    allow_stale: bool = False
    require_verified_publisher: bool = False
    max_bytes: int = 1_048_576
    supported_schemas: Mapping[str, tuple[int, ...]] = field(default_factory=dict)

@dataclass(frozen=True)
class ResolveResult:
    status: ResolveStatus
    resource_name: str
    rid: str
    manifest: Manifest | None = None
    data: bytes | None = None
    provenance: str = "local"
    verified: bool = False
    detail: str | None = None

    @property
    def found(self) -> bool:
        return self.data is not None and self.status in {
            ResolveStatus.FOUND_LOCAL_CURRENT, ResolveStatus.FOUND_LOCAL_STALE}

class LocalResolver:
    """Resolve only from explicitly installed local manifests and objects."""
    def __init__(self, manifests: Mapping[str, Manifest] | None = None,
                 objects: Mapping[str, bytes] | None = None):
        self._manifests = dict(manifests or {})
        self._objects = dict(objects or {})

    def put_object(self, data: bytes) -> str:
        cid = content_id(data)
        self._objects[cid] = data
        return cid

    def publish_local_manifest(self, manifest: Manifest) -> None:
        self._manifests[manifest.resource_name] = manifest

    def resolve(self, name: str, policy: ResolvePolicy | None = None,
                *, now: datetime | None = None) -> ResolveResult:
        policy = policy or ResolvePolicy()
        canonical = canonicalize_name(name)
        rid = resource_id(canonical)
        manifest = self._manifests.get(canonical)
        if manifest is None:
            return ResolveResult(ResolveStatus.NOT_FOUND, canonical, rid)
        if manifest.size > policy.max_bytes:
            return ResolveResult(ResolveStatus.RESOURCE_TOO_LARGE, canonical, rid, manifest,
                                 detail="manifest exceeds caller byte limit")
        if policy.require_verified_publisher and not manifest.publisher_verified:
            return ResolveResult(ResolveStatus.UNTRUSTED_PUBLISHER, canonical, rid, manifest)
        if manifest.schema_id is not None:
            if manifest.schema_version not in policy.supported_schemas.get(manifest.schema_id, ()):
                return ResolveResult(ResolveStatus.SCHEMA_UNSUPPORTED, canonical, rid, manifest)
        data = self._objects.get(manifest.cid)
        if data is None:
            return ResolveResult(ResolveStatus.NOT_FOUND, canonical, rid, manifest,
                                 detail="manifest exists but object is not local")
        if len(data) != manifest.size or content_id(data) != manifest.cid:
            return ResolveResult(ResolveStatus.HASH_MISMATCH, canonical, rid, manifest,
                                 detail="local bytes do not match manifest size and CID")
        current = now or datetime.now(timezone.utc)
        if current.tzinfo is None:
            raise ValueError("now must be timezone-aware")
        stale = manifest.expires_at is not None and current > manifest.expires_at
        if stale and not policy.allow_stale:
            return ResolveResult(ResolveStatus.EXPIRED, canonical, rid, manifest)
        return ResolveResult(
            ResolveStatus.FOUND_LOCAL_STALE if stale else ResolveStatus.FOUND_LOCAL_CURRENT,
            canonical, rid, manifest, data, provenance="local", verified=True,
            detail="stale verified local content" if stale else "verified local content")
