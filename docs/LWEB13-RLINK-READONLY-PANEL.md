# LWeb13 R-LINK read-only panel

The LWeb index includes a read-only R-LINK panel alongside the GPU runtime shell. It does not change the GPU runtime or RP13 data path.

## Browser endpoints

The panel uses only same-origin GET requests:

- `/rlink/private/api/v1/snapshot` — authenticated detailed inventory, proxied upstream to `/api/v1/operator/snapshot`.
- `/rlink/private/api/v1/events` — authenticated Server-Sent Events.
- `/rlink/public/api/v1/snapshot` — aggregate-only public summary.

The collector's public `/api/v1/snapshot` response has schema `rlink-public-summary/1`; it contains aggregate counts and traffic totals only. The panel detects this schema and labels it **PUBLIC AGGREGATE ONLY**. It does not misrepresent the summary as an empty detailed network.

## Same-origin authentication and server-side token injection

The browser never receives the R-LINK room token. The deployment proxy applies HTTP Basic authentication to the private read-only routes, then injects the collector's bearer credential on the server-to-server hop.

Files:

- `deploy/nginx/rlink-locations.conf.template` — include inside the existing HTTPS LWeb Nginx server.
- `deploy/nginx/render-rlink-proxy.sh` — renders the template using server environment secrets and writes a mode-0600 Nginx config.
- `deploy/nginx/rlink-authenticated.html` — top-level browser authentication landing page.

Deployment prerequisites:

1. Serve LWeb over HTTPS. Do not use this Basic-auth gate over plain HTTP.
2. Create `/etc/nginx/secrets/rlink.htpasswd` with a strong, individually managed operator credential; keep it outside the repository and readable only by the Nginx master.
3. Set `RLINK_COLLECTOR_UPSTREAM` to `127.0.0.1:8787` or `localhost:8787`. The template uses plain HTTP only over loopback; for a remote collector, first establish a local TLS/SSH/VPN tunnel and point Nginx at its loopback endpoint. Do not send the bearer token over a remote plaintext HTTP hop.
4. Inject `RLINK_ROOM_TOKEN` from the server's secret manager/environment. It must be the raw token whose SHA-256 digest is configured as `RLINK_ROOM_TOKEN_SHA256` in the collector. Never put it in HTML, JavaScript, query strings, or browser storage.
5. Run `deploy/nginx/render-rlink-proxy.sh` as an administrator and reload Nginx only after `nginx -t` succeeds.
6. Open `/rlink/private/auth-check` in a top-level browser tab, authenticate, return to LWeb, then press **Refresh status**. The browser's HTTP-auth cache is scoped to the same origin and realm; EventSource uses the same protected origin after authentication.

The public route explicitly clears the Authorization header before forwarding. The private routes accept only GET and are the only collector paths proxied. There is no wildcard proxy and no browser route to message submission, outbox, enrollment, or radio control.

This repository does not provision Nginx, credentials, TLS certificates, or the collector. Until the deployment snippet is installed and configured, the panel reports the collector as unavailable or aggregate-only. Public enrollment and privileged radio operations remain disabled.

## Trust rules

- Gateway-reported peers remain **Observed** unless a separate explicit enrollment record exists.
- Missing enrollment, qualification, or authorization fields fail closed.
- RTile, event volume, gateway presence, and transport health never confer identity or authority.
- Gateway health is **Unknown** unless both an explicit online/offline value and numeric `updated_epoch` heartbeat are present.
- Recent events display metadata only; payload previews are not rendered.
- No POST/PUT/DELETE, message controls, channel joins, enrollment, key management, or radio operations exist in the panel.

## Tests

```sh
node --test tests/rlink-panel.test.mjs
```
