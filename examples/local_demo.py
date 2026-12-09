"""Run a complete local-only LWeb resolution round trip.

Install first with: python -m pip install -e .
Then run: python examples/local_demo.py
"""
from lweb import LocalResolver, Manifest, ResolvePolicy

resolver = LocalResolver()
payload = b'{"message":"Hello from the local LWeb cache","offline":true}'
cid = resolver.put_object(payload)
resolver.publish_local_manifest(
    Manifest(
        resource_name="lweb://venice/demo/hello",
        revision=1,
        cid=cid,
        size=len(payload),
        media_type="application/json",
        schema_id="venice.demo-message",
        schema_version=1,
        publisher_verified=True,
        publisher="demo-local-key",
    )
)

result = resolver.resolve(
    "lweb://venice/demo/hello",
    ResolvePolicy(
        require_verified_publisher=True,
        supported_schemas={"venice.demo-message": (1,)},
    ),
)

print("status:", result.status.value)
print("RID:", result.rid)
print("CID:", result.manifest.cid if result.manifest else "none")
print("verified:", result.verified)
print("payload:", result.data.decode("utf-8") if result.data else "unavailable")
