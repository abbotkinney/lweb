import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { summarizeSnapshot, trustLabels, classifySnapshot, trustedViewMode } from "../integrations/rlink/lweb13-rlink-panel.mjs";

test("gateway-reported nodes remain observations, never enrolled or authorized", () => {
  const labels = trustLabels({ node_id: "n1", discovery_state: "observed", enrolled: false, qualified: false, authorized: false });
  assert.deepEqual(labels, ["Observed", "Not enrolled", "Not qualified", "Not authorized"]);
});

test("missing trust fields fail closed as observed", () => {
  assert.deepEqual(trustLabels({ node_id: "n2" }), ["Observed", "Not enrolled", "Not qualified", "Not authorized"]);
});

test("only explicitly enrolled and authorized records count as such", () => {
  const summary = summarizeSnapshot({
    nodes: [
      { node_id: "a", discovery_state: "observed", enrolled: true, authorized: true },
      { node_id: "b", discovery_state: "enrolled", enrolled: true, qualified: true, authorized: true },
      { node_id: "c", enrolled: true, authorized: false },
    ],
    gateways: [{ online: true }, { online: false }, {}, { online: true, updated_epoch: 1796950000 }, { online: false, updated_epoch: 1796950000 }],
    recent_events: [{ event_id: "e1" }],
    regional_capacity: { observed_nodes: 2 },
  });
  assert.equal(summary.nodeCount, 3);
  assert.equal(summary.observed, 1);
  assert.equal(summary.enrolled, 2);
  assert.equal(summary.authorized, 1);
  assert.equal(summary.onlineGateways, 1);
  assert.equal(summary.offlineGateways, 1);
  assert.equal(summary.unknownGateways, 3);
  assert.equal(summary.eventCount, 1);
  assert.equal(summary.capacity.observed_nodes, 2);
});

test("malformed snapshot shapes produce safe empty summary", () => {
  const summary = summarizeSnapshot({ nodes: null, gateways: {}, recent_events: "bad" });
  assert.equal(summary.nodeCount, 0);
  assert.equal(summary.gatewayCount, 0);
  assert.equal(summary.eventCount, 0);
});

test("the existing LWeb index mounts the read-only R-LINK panel", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('<rlink-readonly-panel api-base="/rlink"></rlink-readonly-panel>'));
  assert.ok(html.includes('import "./integrations/rlink/lweb13-rlink-panel.mjs"'));
});

test("public collector summary is classified as aggregate-only, never an empty inventory", () => {
  const summary = {schema:"rlink-public-summary/1",privacy:"aggregate-only",gateway_count:4,online_gateway_count:2,observed_node_count:17,traffic_1m:{messages:8,bytes:90}};
  assert.equal(classifySnapshot(summary),"aggregate-only");
  assert.equal(classifySnapshot({nodes:[],gateways:[],recent_events:[]}),"detailed");
  assert.equal(classifySnapshot({}),"unknown");
});

test("panel uses private and public same-origin routes without embedding a bearer token", async () => {
  const source = await readFile(new URL("../integrations/rlink/lweb13-rlink-panel.mjs", import.meta.url), "utf8");
  assert.ok(source.includes("/private/api/v1/snapshot"));
  assert.ok(source.includes("/public/api/v1/snapshot"));
  assert.ok(source.includes("/private/api/v1/events"));
  assert.ok(!source.includes("Authorization"));
  assert.ok(!source.includes("RLINK_ROOM_TOKEN"));
});

test("private snapshot proxy targets the collector's operator-only endpoint", async () => {
  const config = await readFile(new URL("../deploy/nginx/rlink-locations.conf.template", import.meta.url), "utf8");
  const privateStart = config.indexOf("location = /rlink/private/api/v1/snapshot {");
  const eventsStart = config.indexOf("location = /rlink/private/api/v1/events {");
  const publicStart = config.indexOf("location = /rlink/public/api/v1/snapshot {");
  const privateRoute = config.slice(privateStart, eventsStart);
  const publicRoute = config.slice(publicStart, privateStart);
  assert.ok(privateRoute.includes("/api/v1/operator/snapshot"));
  assert.ok(!publicRoute.includes("/api/v1/operator/snapshot"));
});
test("proxy protects detailed GET routes and injects token only server-side", async () => {
  const config = await readFile(new URL("../deploy/nginx/rlink-locations.conf.template", import.meta.url), "utf8");
  assert.ok(config.includes("auth_basic"));
  assert.ok(config.includes('proxy_set_header Authorization "Bearer ${RLINK_ROOM_TOKEN}"'));
  assert.ok(config.includes('proxy_set_header Authorization ""'));
  assert.ok(config.includes("limit_except GET"));
  assert.ok(!config.includes("location /rlink/ {"));
});

test("proxy renderer refuses remote plaintext collector upstreams", async () => {
  const script = await readFile(new URL("../deploy/nginx/render-rlink-proxy.sh", import.meta.url), "utf8");
  assert.ok(script.includes("localhost:*|127.0.0.1:*"));
  assert.ok(script.includes("must be loopback"));
  assert.ok(script.includes("local TLS/SSH/VPN tunnel"));
});
test("proxy renderer uses selective envsubst and restrictive output permissions", async () => {
  const script = await readFile(new URL("../deploy/nginx/render-rlink-proxy.sh", import.meta.url), "utf8");
  assert.ok(script.includes("envsubst '${RLINK_COLLECTOR_UPSTREAM} ${RLINK_ROOM_TOKEN}'"));
  assert.ok(script.includes("chmod 0600"));
  assert.ok(script.includes("nginx -t"));
});

test("snapshot mode fails closed when endpoint returns the wrong privacy schema", () => {
  const detailed = { nodes: [{ node_id: "private-node" }], gateways: [] };
  const aggregate = { schema: "rlink-public-summary/1", privacy: "aggregate-only", observed_node_count: 4 };
  assert.equal(trustedViewMode(detailed, "private"), "private");
  assert.equal(trustedViewMode(aggregate, "public"), "public");
  assert.equal(trustedViewMode(detailed, "public"), "unknown");
  assert.equal(trustedViewMode(aggregate, "private"), "unknown");
  assert.equal(trustedViewMode({ nodes: "unexpected" }, "public"), "unknown");
});
