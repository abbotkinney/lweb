import { LWebWorkerRegistry } from "../registry/lweb-worker-registry.js";
import { LWebWorkerPeer } from "../registry/lweb-worker-peer.js";

const $ = selector => document.querySelector(selector);
const notice = $("#notice"), peerState = $("#peer-state"), gpuState = $("#gpu-state");
const diagnostics = $("#diagnostics"), workersView = $("#workers"), jobsView = $("#jobs");
const registry = new LWebWorkerRegistry();
let identity = null, runtimeReport = null, worker = null, peer = null, socket = null;
const jobs = [];
const now = () => Date.now();
function say(message, kind = "") { notice.textContent = message; notice.className = "status " + kind; }
function safe(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderJobs() {
  jobsView.innerHTML = jobs.length ? "<table><thead><tr><th>Job</th><th>Backend</th><th>State</th><th>Correctness</th></tr></thead><tbody>" +
    jobs.map(j => "<tr><td>" + safe(j.jobId) + "</td><td>" + safe(j.backend || "—") + "</td><td>" + safe(j.state) + "</td><td>" + safe(j.correctness || "—") + "</td></tr>").join("") + "</tbody></table>" : "No jobs submitted yet.";
}
async function renderWorkers() {
  const records = await registry.listWorkers();
  workersView.innerHTML = records.length ? "<table><thead><tr><th>Worker identity</th><th>State</th><th>Capabilities</th><th>Lease expires</th><th>Sequence</th></tr></thead><tbody>" +
    records.map(r => "<tr><td><code>" + safe(r.workerId.slice(0, 30)) + "…</code></td><td>" + safe(r.state) + "</td><td>" + safe(r.capabilities.map(c => c.name || c).join(", ")) + "</td><td>" + new Date(r.expiresAtMs).toLocaleTimeString() + "</td><td>" + r.sequence + "</td></tr>").join("") + "</tbody></table>" : "No unexpired worker records.";
  diagnostics.textContent = JSON.stringify({ localIdentity: identity?.workerId || null, gpuRuntime: runtimeReport, knownWorkerCount: records.length, connectedPeer: Boolean(peer), relayReadyState: socket?.readyState ?? null }, null, 2);
}
function setPeerState(message) { peerState.textContent = message.state + (message.reason ? " · " + message.reason : ""); }
function startGpuWorker() {
  if (worker) return;
  worker = new Worker(new URL("./lweb-gpu-worker.js", import.meta.url), { type: "module" });
  worker.onmessage = async event => {
    const m = event.data;
    if (m.type === "status" && (m.state === "ready" || m.state === "cpu-only")) {
      gpuState.textContent = "Worker " + m.state + " · GPU device: " + (m.gpuReady ? "initialized" : "not available");
      runtimeReport = m.report;
      $("#run-job").disabled = false;
      await publishRecord();
      await renderWorkers();
    } else if (m.type === "job-result") {
      const j = jobs.find(x => x.jobId === m.jobId);
      if (j) Object.assign(j, { state: "completed", backend: m.backend, correctness: m.correctness });
      renderJobs();
      say("Job " + m.jobId + " completed using " + m.backend + " with " + m.correctness + ".", "good");
    } else if (m.type === "job-error" || m.type === "worker-error") {
      const j = jobs.find(x => x.jobId === m.jobId);
      if (j) j.state = "failed";
      renderJobs();
      say(m.error || "Worker error", "warn");
    } else if (m.type === "runtime-status") {
      runtimeReport = m.report;
      diagnostics.textContent = JSON.stringify({ localIdentity: identity?.workerId || null, gpuRuntime: runtimeReport }, null, 2);
    }
  };
  worker.onerror = event => say("GPU worker error: " + event.message, "warn");
  worker.postMessage({ type: "init" });
}
async function publishRecord() {
  if (!identity) throw new Error("Initialize local worker first");
  const record = await registry.publishLocalRecord({
    state: "online",
    leaseMs: 60_000,
    capabilities: [{ name: "webgpu-affine-f32", version: "1", available: Boolean(runtimeReport?.state === "ready") }, { name: "cpu-affine-f32", version: "1", available: true }],
    transports: [{ kind: "websocket", state: socket?.readyState === 1 ? "available" : "unknown", observedAtMs: now() }]
  });
  if (peer && socket?.readyState === 1) await peer.publish(record);
  await renderWorkers();
  say("Published signed local worker record · sequence " + record.sequence, "good");
  return record;
}
$("#initialize").addEventListener("click", async () => {
  $("#initialize").disabled = true;
  try {
    identity = await registry.getOrCreateIdentity();
    $("#publish").disabled = false;
    $("#connect").disabled = false;
    startGpuWorker();
    say("Local worker identity ready: " + identity.workerId.slice(0, 28) + "…");
    await renderWorkers();
  } catch (error) { say("Initialization failed: " + error.message, "warn"); $("#initialize").disabled = false; }
});
$("#publish").addEventListener("click", () => publishRecord().catch(e => say(e.message, "warn")));
$("#connect").addEventListener("click", async () => {
  try {
    const endpoint = $("#endpoint").value.trim();
    const url = new URL(endpoint);
    if (!["wss:", "ws:"].includes(url.protocol)) throw new Error("Endpoint must use ws:// or wss://");
    if (location.protocol === "https:" && url.protocol !== "wss:") throw new Error("HTTPS control panels require a secure WSS peer connection");
    socket = new WebSocket(url);
    socket.addEventListener("open", async () => {
      try {
        peer = new LWebWorkerPeer({ registry, socket, onState: setPeerState, onMessage: async m => { if (m.type === "worker-record-accepted") await renderWorkers(); } });
        $("#disconnect").disabled = false;
        const record = await publishRecord();
        await peer.publish(record);
      } catch (error) { say("Peer setup failed: " + error.message, "warn"); }
    }, { once: true });
    socket.addEventListener("error", () => setPeerState({ state: "error", reason: "websocket connection failed" }), { once: true });
  } catch (error) { say("Connection failed: " + error.message, "warn"); }
});
$("#disconnect").addEventListener("click", () => {
  peer?.stop("user-disconnected"); peer = null;
  socket?.close(); socket = null;
  $("#disconnect").disabled = true;
  setPeerState({ state: "disconnected" });
});
$("#run-job").addEventListener("click", () => {
  if (!worker) return;
  const jobId = "local-" + now().toString(36);
  jobs.unshift({ jobId, state: "offered", backend: "pending", correctness: "pending" });
  renderJobs();
  worker.postMessage({ type: "run-affine", jobId, values: new Float32Array([0, 1, 2, 3, 4, 5, 6, 7]), scale: 2, bias: 1, backend: "auto" });
  jobs[0].state = "running";
  renderJobs();
});
window.addEventListener("beforeunload", () => {
  peer?.stop("page-unload");
  socket?.close();
  worker?.postMessage({ type: "shutdown" });
});
renderWorkers().catch(error => say("Registry unavailable: " + error.message, "warn"));
