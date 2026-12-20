# LWeb

**LWeb is a local-first resource and application environment.** It gives devices a consistent way to name, resolve, validate, cache, and present resources across local storage, nearby peers, and explicitly configured gateways.

LWeb is not a replacement for the Internet, DNS, IP, HTTP, or routing. It is an application/resource layer that can use those systems when available and remain useful when they are not.

## Project status

| Area | Status |
|---|---|
| Resource Resolution v0.1 | Experimental specification imported from RP-13 |
| Python local resolver | Initial reference implementation in this branch |\n| Simulated + UDP transports | Experimental byte-preserving adapters; software tests added |\n| Peer discovery + small-resource handoff | Experimental simulated service; bounded single-message transfer |
| LAN peer adapter / gateway | Not implemented |
| RP-13 / RP-13E adapters | Boundaries documented; no new wire or security behavior |
| Embedded C / JavaScript runtimes | Planned |

## Architecture

- **LWeb** owns resource names, RIDs, CIDs, manifests, resolution policy, cache semantics, runtime APIs, and applications.
- **RP-13** remains a separate compact wire protocol.
- **RP-13E** remains a separate security/authority project.
- LWeb consumes published RP-13/RP-13E contracts through adapters; it does not absorb or redefine them.

See [Architecture](docs/ARCHITECTURE.md), [Transport Independence](docs/TRANSPORT_INDEPENDENCE.md), [Protocol boundaries](docs/PROTOCOL_BOUNDARIES.md), [Roadmap](docs/ROADMAP.md), and [Resource Resolution v0.1](spec/LWEB_RESOURCE_RESOLUTION_V0_1.md).

## Quick start

Python 3.11+:

```bash
python -m pip install -e ".[dev]"
python -m pytest
```

The resolver remains local-first. The experimental transport layer includes an in-memory simulated link and an IPv4 UDP datagram adapter. An experimental peer service adds capability discovery and bounded small-resource handoff over those transports. These services do not parse RP-13/RP-13E frames, authenticate peers, provide bulk streaming, or enable radio I/O. See [Transport Adapter Contract v0.1](docs/TRANSPORT_ADAPTER_V0_1.md) and [Discovery and Handoff v0.1](docs/DISCOVERY_AND_HANDOFF_V0_1.md).

Run the example after installation:

```bash
python examples/local_demo.py
```

## Design invariants

1. Local installed/cached resources are checked before remote sources.
2. Resource name, RID, CID, and locator are different concepts.
3. Content is immutable by CID and verified before it is returned.
4. Network discovery and gateway access are opt-in policy decisions.
5. RP-13 v1 frame and opcode semantics are not changed by LWeb.
6. RP-13E owns its security envelope and authority rules.
7. Proposed binary indexes are not formats until separately specified and tested.\n8. A resource has one identity regardless of transport; adapters do not redefine resource or protocol semantics.\n9. Discovery and route selection are LWeb responsibilities; authorization remains with the applicable security/profile authority.\n10. Large resources use an appropriate high-capacity path rather than being forced through constrained radio links.

Work in feature branches. Preserve protocol repositories and frozen RFCs. Do not merge experimental changes into canonical protocol branches without review and conformance evidence.
