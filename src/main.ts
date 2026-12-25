import "./style.css";
import { LWebGraph, LWebGraphError, type GraphNode, type TopologySnapshot } from "../vendor/lweb-graph/index";

const httpUrl = import.meta.env.VITE_LWEB_GRAPH_HTTP_URL?.trim();
const websocketUrl = import.meta.env.VITE_LWEB_GRAPH_WEBSOCKET_URL?.trim();
const eventNamespace = import.meta.env.VITE_LWEB_GRAPH_EVENTS_NAMESPACE?.trim();
const eventName = import.meta.env.VITE_LWEB_GRAPH_EVENTS_NAME?.trim();

const byId = <T extends HTMLElement>(id: string) => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Required UI element #${id} is missing`);
  return node as T;
};
const statusText = byId<HTMLSpanElement>("connection-status");
const statusDot = byId<HTMLSpanElement>("status-dot");
const notice = byId<HTMLParagraphElement>("notice");
const connectButton = byId<HTMLButtonElement>("connect");
const refreshButton = byId<HTMLButtonElement>("refresh");
const peersView = byId<HTMLDivElement>("peers");
const topologyView = byId<HTMLDivElement>("topology");
const eventsView = byId<HTMLDivElement>("events");
const peerCount = byId<HTMLSpanElement>("node-count");
const linkCount = byId<HTMLSpanElement>("link-count");
const eventStatus = byId<HTMLSpanElement>("event-status");

let graph: LWebGraph | undefined;
let connected = false;
let connecting = false;
let subscription: { close(): Promise<void> } | undefined;

function setStatus(label: string, state: "offline" | "connecting" | "online" | "error") {
  statusText.textContent = label;
  statusDot.dataset.state = state;
}
function showMessage(target: HTMLElement, message: string) {
  target.replaceChildren();
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = message;
  target.append(p);
}
function nodeCard(node: GraphNode) {
  const item = document.createElement("div");
  item.className = "node-row";
  const main = document.createElement("div");
  main.className = "node-main";
  const id = document.createElement("strong");
  id.textContent = node.nodeRef;
  const meta = document.createElement("span");
  meta.textContent = node.transports.length ? node.transports.join(" · ") : "No transport advertised";
  main.append(id, meta);
  const state = document.createElement("span");
  state.className = "node-state";
  state.textContent = node.verification + " / " + node.authorization;
  item.append(main, state);
  return item;
}
function renderNodes(nodes: GraphNode[]) {
  peersView.replaceChildren();
  if (!nodes.length) return showMessage(peersView, "The gateway returned no topology nodes.");
  for (const node of nodes) peersView.append(nodeCard(node));
}
function renderTopology(snapshot: TopologySnapshot) {
  topologyView.replaceChildren();
  if (!snapshot.links.length) {
    showMessage(topologyView, "The gateway returned no observed links.");
  } else {
    for (const link of snapshot.links) {
      const row = document.createElement("div");
      row.className = "link-row";
      const path = document.createElement("strong");
      path.textContent = `${link.fromNodeRef} → ${link.toNodeRef}`;
      const meta = document.createElement("span");
      meta.textContent = `${link.transport} · ${link.direction}`;
      row.append(path, meta);
      topologyView.append(row);
    }
  }
  linkCount.textContent = String(snapshot.links.length);
}
function renderEvent(delivery: { phase: string; event?: { kind: string; createdAt: string; payload: string } | null; detail?: string | null }) {
  if (delivery.phase === "HISTORY_COMPLETE") {
    eventStatus.textContent = "Live";
    return;
  }
  if (!delivery.event) {
    if (delivery.detail) {
      const p = document.createElement("p");
      p.className = "event-row";
      p.textContent = delivery.detail;
      eventsView.prepend(p);
    }
    return;
  }
  const row = document.createElement("div");
  row.className = "event-row";
  const kind = document.createElement("strong");
  kind.textContent = delivery.event.kind;
  const when = document.createElement("time");
  when.dateTime = delivery.event.createdAt;
  when.textContent = new Date(delivery.event.createdAt).toLocaleString();
  const payload = document.createElement("code");
  payload.textContent = delivery.event.payload;
  row.append(kind, when, payload);
  eventsView.prepend(row);
  while (eventsView.children.length > 50) eventsView.lastElementChild?.remove();
}
function friendlyError(error: unknown) {
  if (error instanceof LWebGraphError) return `${error.code ?? "GRAPH_ERROR"}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}
async function refreshNetwork() {
  if (!graph) throw new Error("No Graph client is connected");
  const [discovery, topology] = await Promise.all([graph.discover(), graph.topology()]);
  renderNodes(discovery.nodes);
  peerCount.textContent = String(discovery.nodes.length);
  renderTopology(topology);
  const caveats = [...discovery.partialReasons, ...topology.partialReasons];
  notice.textContent = caveats.length
    ? "Gateway responded with partial data: " + [...new Set(caveats)].join("; ")
    : "Gateway responded to discovery and topology requests. Results are supplied by the live service.";
}
async function connect() {
  if (connecting || connected) return;
  if (!httpUrl) {
    setStatus("Backend not configured", "offline");
    notice.textContent = "Set VITE_LWEB_GRAPH_HTTP_URL to the real GraphQL HTTP gateway. A WebSocket endpoint is additionally required for live subscriptions. No simulated peers are shown.";
    return;
  }
  connecting = true;
  connectButton.disabled = true;
  setStatus("Connecting…", "connecting");
  notice.textContent = "Contacting the configured L-Web Graph service…";
  try {
    graph = new LWebGraph({ httpUrl, websocketUrl });
    await refreshNetwork();
    connected = true;
    refreshButton.disabled = false;
    setStatus("Gateway responding", "online");
    if (websocketUrl && eventNamespace && eventName) {
      subscription = await graph.subscribe(
        { topic: { namespace: eventNamespace, name: eventName }, history: "AVAILABLE" },
        renderEvent,
        (error) => {
          eventStatus.textContent = "Subscription error";
          showMessage(eventsView, friendlyError(error));
        },
      );
      eventStatus.textContent = "Subscribing";
    } else {
      eventStatus.textContent = "Subscription not configured";
      showMessage(eventsView, websocketUrl ? "Configure VITE_LWEB_GRAPH_EVENTS_NAMESPACE and VITE_LWEB_GRAPH_EVENTS_NAME to subscribe to a real event topic." : "Configure VITE_LWEB_GRAPH_WEBSOCKET_URL and a real event topic to enable live subscriptions.");
    }
  } catch (error) {
    await subscription?.close().catch(() => undefined);
    subscription = undefined;
    await graph?.close().catch(() => undefined);
    graph = undefined;
    connected = false;
    setStatus("Connection failed", "error");
    notice.textContent = friendlyError(error);
    showMessage(peersView, "No topology node data received.");
    showMessage(topologyView, "No topology data received.");
  } finally {
    connecting = false;
    connectButton.disabled = false;
  }
}
connectButton.addEventListener("click", () => void connect());
refreshButton.addEventListener("click", async () => {
  refreshButton.disabled = true;
  try {
    await refreshNetwork();
  } catch (error) {
    notice.textContent = friendlyError(error);
    setStatus("Gateway error", "error");
  } finally {
    refreshButton.disabled = false;
  }
});
window.addEventListener("pagehide", () => {
  void subscription?.close();
  void graph?.close();
});

if (!httpUrl) {
  setStatus("Backend not configured", "offline");
} else {
  setStatus("HTTP gateway configured · not connected", "offline");
  notice.textContent = "The HTTP endpoint is configured. Connect to request real peer discovery and topology.";
}
