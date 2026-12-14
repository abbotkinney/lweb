# LWeb Addressing and Cartridge Specification v1

**Status:** v1 implementation contract.  
**Scope:** canonical local resource references, Venice cartridge byte identity, Canoe route fragments, and the textual representation of an RP13E envelope.  
**Authority boundary:** this document does not change RP13's 13-byte inner frame or RP13E's 19-byte authenticated envelope.

## 1. Address forms

LWeb has three distinct textual forms:

- Canonical machine URI: `lweb://<table-hash>/<target-path>`
- Human/MCP shorthand: `@<alias>[/<alias-target>]`
- Canoe internal route: `#lweb=<table-hash>/<target-path>`

A wire-envelope fragment is a separate namespace:

- `#x256=<canonical-unpadded-base64url>`

The forms are not interchangeable. In particular, `#lweb=` is never decoded as wire data, and `#x256=` is never sent to the resource resolver.

The superseded pseudo-TLD forms `.rpp` and `.ptr` are not part of v1. No URN registration or DNS integration is required.

## 2. Canonical grammar

The following grammar is ASCII and case-sensitive:

```abnf
canonical-uri = "lweb://" table-hash target-path
canoe-route   = "#lweb=" table-hash target-path
wire-fragment = "#x256=" 26base64url-char

table-hash = 8lower-hex
target-path = "" / "/" / anchor-path / state-path / gateway-path
anchor-path = "/a/" uint-dec
state-path = "/a/" uint-dec "/s/" uint-dec
gateway-path = "/g/" uint-dec

alias-ref = "@" alias-label [alias-target]
alias-label = 1*(lower-alpha / DIGIT / "-")
alias-target = "/a" uint-dec [":s" uint-dec] / "/g" uint-dec
uint-dec = "0" / (nonzero-digit *DIGIT)
lower-alpha = %x61-7A
lower-hex = DIGIT / %x61-66
nonzero-digit = %x31-39
base64url-char = ALPHA / DIGIT / "-" / "_"
```

Additional requirements:

- `table-hash` is exactly eight lowercase hexadecimal characters.
- `uint-dec` has no leading zero except the value `0`.
- The only root forms are `lweb://<hash>` and `lweb://<hash>/`.
- Anchor, anchor-scoped state, and gateway paths are disjoint typed entities.
- A state path always includes its anchor: bare `/s/<id>` is invalid.
- Alias labels are lowercase ASCII letters, digits, and hyphens only.
- Bare `@venice` resolves to the Venice cartridge root, canonical `lweb://ed5de7e1/`.
- Alias `@venice/a1:s2` maps to `lweb://ed5de7e1/a/1/s/2`; `@venice/g7` maps to `lweb://ed5de7e1/g/7`.

## 3. Local resolution and errors

Resolution is strictly local. It MUST NOT invoke DNS, HTTP, network discovery, OS protocol dispatch, or an external-browser fallback. A host that does not implement the scheme must report it as unsupported rather than handing it to another browser.

The resolver MUST return typed results for cartridge, anchor, state, and gateway entities. It MUST reject unknown IDs rather than guessing or substituting.

Stable error codes:

- `ERR_SYNTAX`
- `ERR_UNKNOWN_ALIAS`
- `ERR_UNKNOWN_TABLE`
- `ERR_UNKNOWN_ANCHOR`
- `ERR_UNKNOWN_STATE`
- `ERR_UNKNOWN_GATEWAY`
- `ERR_INVALID_FRAME`

The `#lweb=` parser and `#x256=` parser MUST remain separate. There is no cross-namespace fallback.

## 4. Venice cartridge canonical bytes

The fixture at `fixtures/lweb-spec-v1.json` is the shared source of literal canonical UTF-8 bytes and cross-language vectors.

### 4.1 Anchors

Anchors are sorted by numeric `id` ascending. Each record is serialized with exactly this key order:

1. `id`
2. `lat_e7`
3. `lon_e7`
4. `name`

The array is compact JSON encoded as UTF-8, with no whitespace, using commas and colons only as separators. Unknown keys, duplicate IDs, non-integer coordinates/IDs, non-string names, and invalid UTF-8 are rejected.

The canonical anchor byte string is 459 bytes. Its SHA-256 is:

```text
ed5de7e146f10eb9f900f516767452927b57b48963627ff54f5d0a5db7047a44
```

`table_hash` is the first four SHA-256 bytes interpreted big-endian: `0xED5DE7E1`. This 32-bit fingerprint is a compact table-match hint, **not** a collision-resistant content address or authenticator.

### 4.2 States

States are a compact JSON object mapping decimal-string IDs to plain string labels. Entries are ordered by numeric ID ascending, not lexicographic string order. The exact serialized bytes are in the shared fixture.

The canonical state byte string is 144 bytes. IEEE CRC-32 is `0x0CBEF5B8`. This CRC is a compatibility/corruption check, not authentication.

### 4.3 Verification order

Python and JavaScript implementations MUST compare the serialized raw bytes byte-for-byte with the literal fixture strings before checking byte lengths, SHA-256, or CRC32. A matching length or digest alone does not replace the byte comparison.

The full SHA-256 belongs in the asset manifest. RP13E authentication remains the responsibility of its authenticated-envelope implementation and must be bound to the active cartridge identity using the separately defined key policy.

## 5. RP13E wire fragment

The RP13 inner frame remains exactly 13 bytes. The RP13E authenticated envelope remains exactly 19 bytes. The `#x256=` fragment contains exactly 26 ASCII Base64URL characters without padding.

A decoder MUST:

1. require the exact `#x256=` prefix;
2. require exactly 26 characters from the Base64URL alphabet;
3. decode to exactly 19 bytes;
4. re-encode without padding and require exact equality with the input.

The final comparison enforces the four unused trailing bits to be zero. Noncanonical encodings are rejected with `ERR_INVALID_FRAME`. This parser validates representation and length only; it does not replace RP13E authentication, replay, or admission checks.

## 6. Shared conformance

The Python and JavaScript suites consume the same JSON fixture. They MUST agree on:

- literal canonical anchor and state bytes;
- numeric ordering and fixed key ordering;
- malformed cartridge input rejection;
- canonical URI and alias resolution;
- typed unknown-resource failures;
- strict separation of Canoe route and wire-fragment namespaces;
- canonical 19-byte Base64URL decoding and rejection of noncanonical trailing bits.

Run:

```sh
python3 -m unittest discover -s tests -p 'test_lweb_spec_v1.py' -v
node --test tests/lweb-spec-v1.test.mjs
```

Passing these tests establishes local serialization/address-format conformance only. It does not establish radio interoperability, RP13E authentication correctness, production key management, or Android host integration.
