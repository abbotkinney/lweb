# LWeb13 R-LINK read-only panel

The LWeb index includes a read-only R-LINK panel alongside the existing GPU
runtime shell. The GPU runtime and RP13 data path are unchanged.

## Browser integration

The index loads `integrations/rlink/lweb13-rlink-panel.mjs` and mounts:

```html
<rlink-readonly-panel api-base="/rlink"></rlink-readonly-panel>
```

The component makes only these same-origin requests:

- `GET /rlink/api/v1/snapshot`
- `GET /rlink/api/v1/events` (Server-Sent Events)

The R-LINK collector/API contract is implemented in [rp13e integration PR #19](https://github.com/abbotkinney/rp13e/pull/19). The `/rlink` reverse proxy must route to the R-LINK collector. This repository
does not configure or deploy that proxy. Until it exists, the panel reports
the collector as unavailable without affecting the LWeb shell or GPU runtime.

## Display and trust rules

- Gateway-reported peers are **Observed** unless a separate explicit
  enrollment record exists and the node is not marked observed.
- Missing enrollment, qualification, or authorization fields fail closed.
- RTile, event volume, gateway presence, and transport health never confer
  identity or authority.
- Gateway health is **Unknown** unless both an explicit online/offline value
  and a numeric `updated_epoch` heartbeat are present. This avoids displaying
  a collector fallback timestamp as proof of a live gateway.
- Recent events display metadata only; payload previews are not rendered.
- The component contains no POST/PUT/DELETE calls, message controls, channel
  joins, enrollment, key management, or radio operations.

## Security and deployment

The current collector read endpoints do not require a browser bearer token.
Do not place gateway/operator credentials in this page. If node inventory or
locality is sensitive, enforce access control at the same-origin reverse proxy
and restrict access to the LWeb host. Do not enable permissive cross-origin
CORS as a shortcut.

Public enrollment and privileged radio operations remain disabled by the
R-LINK security-gate contract. Adding this panel does not change those gates,
authenticate a node, or establish a production deployment.

## Tests

```sh
node --test tests/rlink-panel.test.mjs
```
