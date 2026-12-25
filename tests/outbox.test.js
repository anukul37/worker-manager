/**
 * Offline outbox, photo queue, coalescing, failure quarantine, and snapshot reconciliation.
 * Run: node tests/outbox.test.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const store = {};
const localStorage = {
  getItem: function (key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
  setItem: function (key, value) { store[key] = String(value); },
  removeItem: function (key) { delete store[key]; }
};

const context = {
  console: console,
  localStorage: localStorage,
  Buffer: Buffer,
  atob: function (b64) { return Buffer.from(b64, "base64").toString("binary"); },
  btoa: function (bin) { return Buffer.from(bin, "binary").toString("base64"); },
  APP_CONFIG: { GAS_WEB_APP_URL: "", STORAGE_KEY: "changthai_workforce_v1" },
  navigator: { onLine: true }
};
context.window = context;
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "mockData.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "offlineStore.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "api.js"), "utf8"), context);

const API = context.API;
const OfflineStore = context.OfflineStore;
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function sample() {
  return API.normalizeLive({
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] }],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 1 }],
    workers: [{ id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 500, active: true, otRule: "global" }],
    attendance: [],
    contracts: [],
    milestones: [],
    variations: [],
    progressLogs: [],
    advances: [],
    bonuses: [],
    teamLogs: [],
    transactions: [],
    categories: [{ id: "CAT-1", name: "วัสดุ", type: "expense", active: true, isSystem: false }],
    accounts: [{ id: "ACC-01", name: "เงินสด", active: true }],
    dailyPlans: [],
    otSettings: { mode: "multiplier", multiplier: 1.5, workHoursPerDay: 8, rounding: "round" },
    confirmations: {},
    nextWorkerSeq: 2
  });
}

function tinyPhoto() {
  return "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
}

function makeEngine(sendImpl, extra) {
  const memory = OfflineStore.createStore(OfflineStore.createMemoryAdapter());
  const calls = [];
  const engine = OfflineStore.createOutboxEngine(Object.assign({
    store: memory,
    debounceMs: 0,
    backoffMs: [5, 10, 15, 20],
    applyLocal: function (data, action, payload) { return API.applyLocal(data, action, payload); },
    applyDelta: API.applyDelta,
    send: async function (action, payload) {
      calls.push({ action: action, payload: payload });
      if (sendImpl) return sendImpl(action, payload, calls);
      return { ok: true, mode: "delta", result: { id: payload.id || "SRV-1" }, patch: {} };
    },
    isOnline: function () { return context.navigator.onLine !== false; },
    setTimeout: function (fn) { return setTimeout(fn, 0); },
    clearTimeout: clearTimeout
  }, extra || {}));
  engine._calls = calls;
  engine._store = memory;
  return engine;
}

async function wait(ms) {
  await new Promise(function (resolve) { setTimeout(resolve, ms); });
}

(async function () {
  const extracted = OfflineStore.extractPhotos("addProgressLog", {
    siteId: "S-01",
    photos: [tinyPhoto(), tinyPhoto()],
    note: "เทพื้น"
  });
  assert(extracted.photos.length === 2, "extractPhotos should pull attached photos out of the payload");
  assert(!extracted.payload.photos.length, "JSON queue payload should not keep photo data URLs");
  assert(extracted.payload.photoCount === 2, "stripped payload should remember photo count");
  assert(!OfflineStore.payloadHasBlob(extracted.payload), "stripped payload must not contain blobs or data URLs");

  const fifo = makeEngine(async function (action, payload) {
    return {
      ok: true,
      result: { id: payload.id },
      patch: action === "addAdvance"
        ? { upsert: { advances: [{ id: payload.id, workerId: payload.workerId, amount: payload.amount, status: "pending" }] } }
        : { upsert: { transactions: [{ id: payload.id, title: payload.title, amount: payload.amount, source: "manual" }] } }
    };
  });
  await fifo.setServerState(sample());
  await fifo.enqueueMutation("addAdvance", { workerId: "W-001", amount: 200, note: "แรก" });
  await fifo.enqueueMutation("saveTransaction", { title: "ค่าปูน", amount: 80, type: "expense" });
  await wait(20);
  await fifo.flush({ force: true });
  assert(fifo._calls.length === 2, "FIFO flush should send both queued writes");
  assert(fifo._calls[0].action === "addAdvance", "FIFO flush must send the first enqueue first");
  assert(fifo._calls[1].action === "saveTransaction", "FIFO flush must send the second enqueue second");
  const afterFifo = await fifo.stats();
  assert(afterFifo.total === 0, "successful flush should delete outbox rows");

  await fifo.flush({ force: true });
  assert(fifo._calls.length === 2, "idempotent second flush should not resend completed writes");

  const photos = makeEngine(async function (action, payload) {
    assert(Array.isArray(payload.photos) && payload.photos.length === 2, "photos must be reattached only at send time");
    assert(String(payload.photos[0]).indexOf("data:") === 0, "send-time photos should be data URLs");
    return {
      ok: true,
      result: { id: payload.id, photos: ["https://example.com/p1.jpg"] },
      patch: { upsert: { progressLogs: [{ id: payload.id, siteId: "S-01", photos: ["https://example.com/p1.jpg"], percent: 40 }] } }
    };
  });
  await photos.setServerState(sample());
  await photos.enqueueMutation("addProgressLog", {
    siteId: "S-01",
    percent: 40,
    note: "เทพื้น",
    photos: [tinyPhoto(), tinyPhoto()]
  });
  const queued = await photos._store.listOutbox();
  assert(queued.length === 1, "progress log should sit in the outbox before flush");
  assert(!OfflineStore.payloadHasBlob(queued[0].payload), "outbox payload JSON must strip photo blobs");
  const storedPhotos = await photos._store.getPhotos(queued[0].id);
  assert(storedPhotos.length === 2, "photos store should keep attached images separately");
  await photos.flush({ force: true });
  const photosAfter = await photos._store.getPhotos(queued[0].id);
  const outboxAfter = await photos._store.listOutbox();
  assert(outboxAfter.length === 0, "successful photo sync should delete the outbox row");
  assert(photosAfter.length === 0, "successful photo sync should delete photos rows and free device storage");

  const coalesce = makeEngine(async function (action, payload) {
    return { ok: true, result: { otSettings: payload.otSettings }, patch: { otSettings: payload.otSettings } };
  });
  await coalesce.setServerState(sample());
  context.navigator.onLine = false;
  await coalesce.enqueueMutation("saveOtSettings", { otSettings: { mode: "fixed", fixedRate: 100 } });
  await coalesce.enqueueMutation("saveOtSettings", { otSettings: { mode: "fixed", fixedRate: 180 } });
  const otItems = await coalesce._store.listOutbox();
  assert(otItems.length === 1, "rapid saveOtSettings writes should coalesce into one pending item");
  assert(Number(otItems[0].payload.otSettings.fixedRate) === 180, "coalesced OT settings should keep the latest state");

  await coalesce.enqueueMutation("saveAttendanceBatch", {
    date: "2026-12-25",
    records: [{ workerId: "W-001", teamId: "T-01", status: "present", otHours: 0 }]
  });
  await coalesce.enqueueMutation("saveAttendanceBatch", {
    date: "2026-12-25",
    records: [{ workerId: "W-001", teamId: "T-01", status: "half", otHours: 1 }]
  });
  const attItems = (await coalesce._store.listOutbox()).filter(function (row) { return row.action === "saveAttendanceBatch"; });
  assert(attItems.length === 1, "toggling the same attendance row should coalesce");
  assert(attItems[0].payload.records[0].status === "half", "coalesced attendance should keep the latest status");
  context.navigator.onLine = true;

  const fail = makeEngine(async function (action) {
    if (action === "saveCategory") {
      const err = new Error("กรุณาใส่ชื่อหมวดหมู่");
      err.permanent = true;
      throw err;
    }
    return { ok: true, result: { id: "TX-OK" }, patch: { upsert: { transactions: [{ id: "TX-OK", title: "ผ่าน", amount: 10 }] } } };
  });
  await fail.setServerState(sample());
  await fail.enqueueMutation("saveCategory", { name: "", type: "expense" }).catch(function () {});
  // empty name throws locally; enqueue a valid-looking payload then fail on send
  const failEngine = makeEngine(async function (action, payload) {
    if (action === "addAdvance") {
      const err = new Error("ไม่พบคนงาน");
      err.permanent = true;
      throw err;
    }
    return {
      ok: true,
      result: { id: payload.id },
      patch: { upsert: { transactions: [{ id: payload.id, title: payload.title, amount: payload.amount, source: "manual" }] } }
    };
  });
  await failEngine.setServerState(sample());
  await failEngine.enqueueMutation("addAdvance", { workerId: "W-001", amount: 50 });
  await failEngine.enqueueMutation("saveTransaction", { title: "ค่าทราย", amount: 30, type: "expense" });
  await failEngine.flush({ force: true });
  const failStats = await failEngine.stats();
  assert(failStats.failed === 1, "permanent error should quarantine the failed item");
  assert(failStats.pending === 0, "later healthy items should still flush after a failed item");
  assert(failEngine._calls.some(function (c) { return c.action === "saveTransaction"; }), "queue must continue after a failed item");
  const failedRow = (await failEngine._store.listOutbox())[0];
  assert(failedRow.status === "failed", "failed item should stay inspectable in the queue");
  await failEngine.retryFailed();
  const retried = await failEngine._store.listOutbox();
  assert(!retried.length || retried[0].status !== "failed" || failEngine._calls.filter(function (c) { return c.action === "addAdvance"; }).length >= 2, "retry should reset failed items and attempt send again");

  const recover = makeEngine(async function (action, payload, calls) {
    if (calls.filter(function (c) { return c.action === action; }).length === 1) {
      throw new Error("เชื่อมต่อไม่สำเร็จ");
    }
    return {
      ok: true,
      result: { id: payload.id },
      patch: { upsert: { advances: [{ id: payload.id, workerId: "W-001", amount: 90, status: "pending" }] } }
    };
  });
  await recover.setServerState(sample());
  context.navigator.onLine = false;
  await recover.enqueueMutation("addAdvance", { workerId: "W-001", amount: 90 });
  await recover.flush();
  assert((await recover.stats()).pending === 1, "offline flush should keep the item pending");
  context.navigator.onLine = true;
  await recover.flush({ force: true });
  assert(recover._calls.length === 1, "first online flush should attempt the pending write");
  await wait(15);
  await recover.flush({ force: true });
  assert((await recover.stats()).total === 0, "manual/online retry should recover a transient failure");

  const recon = makeEngine(async function () {
    throw new Error("เชื่อมต่อไม่สำเร็จ");
  });
  const server = sample();
  await recon.setServerState(server);
  context.navigator.onLine = false;
  await recon.enqueueMutation("addAdvance", { id: "ADV-LOCAL", workerId: "W-001", amount: 120 });
  const staleServer = sample();
  const reconciled = await recon.reconcile(staleServer);
  assert((reconciled.advances || []).some(function (a) { return a.id === "ADV-LOCAL" || Number(a.amount) === 120; }), "reconcile must keep unsynced pending writes when server data refreshes");
  const stillQueued = await recon.stats();
  assert(stillQueued.pending === 1, "reconcile must not wipe the pending outbox");
  context.navigator.onLine = true;

  const labels = OfflineStore.actionLabel("addProgressLog", { photoCount: 2 }, 2);
  assert(labels.indexOf("รูป 2 ภาพ") >= 0, "progress photo queue label should be Thai and include photo count");
  assert(OfflineStore.coalesceKeyFor("saveOtSettings", {}) === "saveOtSettings", "OT settings should use a stable coalesce key");

  console.log("outbox tests passed:", passed);
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
