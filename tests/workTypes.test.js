/**
 * Custom work types: defaults, add, duplicate/empty handling, persistence, and site creation.
 * Run: node tests/workTypes.test.js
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
  APP_CONFIG: { GAS_WEB_APP_URL: "", STORAGE_KEY: "changthai_workforce_v1" },
  navigator: { onLine: true },
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};
context.window = context;
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "mockData.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "offlineStore.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "api.js"), "utf8"), context);

const API = context.API;
const MockData = context.MockData;
const OfflineStore = context.OfflineStore;
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function labelsOf(types) {
  return (types || []).map(function (row) { return row.label; });
}

const defaults = MockData.normalizeWorkTypes([]);
assert(defaults.length === 3, "normalize should always include the three default work types");
assert(labelsOf(defaults).join(",") === "ก่อสร้าง,รายวัน,งานเหมา", "default labels should stay ก่อสร้าง, รายวัน, งานเหมา");
assert(defaults.every(function (row) { return row.isSystem; }), "default work types should be marked as system");

assert(MockData.normalizeWorkTypeLabel("  งานซ่อม   ด่วน ") === "งานซ่อม ด่วน", "labels should trim and collapse spaces");
assert(MockData.normalizeWorkTypeLabel("   ") === "", "blank labels should normalize to empty");

const harvested = MockData.normalizeWorkTypes([], [{ id: "S-X", type: "WT-legacy" }], [{ id: "T-X", workType: "WT-legacy" }]);
assert(harvested.some(function (row) { return row.id === "WT-legacy"; }), "unknown site/team types should be harvested into the list");

API.resetDemo();
const seeded = API.loadDemo();
assert(labelsOf(seeded.workTypes).slice(0, 3).join(",") === "ก่อสร้าง,รายวัน,งานเหมา", "demo seed should keep default work types");

let emptyFailed = false;
try {
  API.applyLocal(API.loadDemo(), "saveWorkType", { label: "   " });
} catch (err) {
  emptyFailed = String(err.message || err).indexOf("กรุณาใส่ชื่อประเภทงาน") >= 0;
}
assert(emptyFailed, "empty custom work type should be rejected");

const demo = API.loadDemo();
const added = API.applyLocal(demo, "saveWorkType", { id: "WT-REPAIR", label: "  งานซ่อม  " });
assert(added.workType && added.workType.id === "WT-REPAIR", "saveWorkType should keep a client-generated id");
assert(added.workType.label === "งานซ่อม", "saveWorkType should store the trimmed label");
assert(demo.workTypes.some(function (row) { return row.id === "WT-REPAIR" && row.label === "งานซ่อม"; }), "custom work type should land in demo data");
assert(demo.workTypes.filter(function (row) { return row.isSystem; }).length === 3, "adding a custom type should keep the default options");

const dup = API.applyLocal(demo, "saveWorkType", { label: "งานซ่อม" });
assert(dup.duplicate === true && dup.workType.id === "WT-REPAIR", "duplicate custom labels should reuse the existing type");
assert(demo.workTypes.filter(function (row) { return row.label === "งานซ่อม"; }).length === 1, "duplicate labels should not create a second row");

const dupDefault = API.applyLocal(demo, "saveWorkType", { label: "ก่อสร้าง" });
assert(dupDefault.duplicate === true && dupDefault.workType.id === "construction", "default labels should count as duplicates");

const siteResult = API.applyLocal(demo, "addSite", {
  id: "S-REPAIR",
  type: "WT-REPAIR",
  name: "ซ่อมหลังคา บางนา",
  teamRecordId: "T-REPAIR",
  headcount: 4
});
assert(siteResult.site.type === "WT-REPAIR", "new jobs should keep the selected custom work type");
assert(siteResult.team.workType === "WT-REPAIR", "the created team should inherit the custom work type");
assert(!siteResult.contract, "custom work types should not auto-create a lump-sum contract");
assert(siteResult.site.phases && siteResult.site.phases.length > 0, "custom work types should get construction-style phases");
assert(MockData.workTypeLabelOf(demo.workTypes, "WT-REPAIR") === "งานซ่อม", "custom type ids should resolve to their labels");

API.mutate("saveWorkType", { id: "WT-RENO", label: "งานรีโนเวท" }).then(function (saved) {
  assert(saved.data.workTypes.some(function (row) { return row.id === "WT-RENO"; }), "mutate should persist custom work types in demo mode");
  const reloaded = API.loadDemo();
  assert(reloaded.workTypes.some(function (row) { return row.id === "WT-RENO" && row.label === "งานรีโนเวท"; }), "custom work types should survive a demo reload");
  assert(reloaded.workTypes.some(function (row) { return row.id === "construction"; }), "reload should still include default work types");

  const patched = API.applyDelta(API.normalizeLive({
    sites: [],
    teams: [],
    workers: [],
    workTypes: MockData.defaultWorkTypes()
  }), {
    workTypes: MockData.defaultWorkTypes().concat([{ id: "WT-PAINT", label: "งานสี", isSystem: false }])
  });
  assert(patched.workTypes.some(function (row) { return row.id === "WT-PAINT" && row.label === "งานสี"; }), "delta patch should replace workTypes from the backend");
  assert(patched.workTypes.some(function (row) { return row.id === "daily"; }), "delta patch should still keep default work types");

  const memory = OfflineStore.createStore(OfflineStore.createMemoryAdapter());
  const engine = OfflineStore.createOutboxEngine({
    store: memory,
    debounceMs: 0,
    applyLocal: function (data, action, payload) { return API.applyLocal(data, action, payload); },
    applyDelta: API.applyDelta,
    send: async function () { return { ok: true, mode: "delta", result: {}, patch: {} }; },
    isOnline: function () { return true; },
    setTimeout: function (fn) { return setTimeout(fn, 0); },
    clearTimeout: clearTimeout
  });

  return engine.setServerState(API.normalizeLive({
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 0, phases: [] }],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", workType: "construction", headcount: 1 }],
    workers: [{ id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 500, active: true }],
    workTypes: MockData.defaultWorkTypes()
  })).then(function () {
    return engine.enqueueMutation("saveWorkType", { label: "งานระบบไฟ" });
  }).then(function (queued) {
    assert(queued.data.workTypes.some(function (row) { return row.label === "งานระบบไฟ"; }), "offline outbox should apply custom work types locally");
    const stamped = queued.item && queued.item.payload;
    assert(stamped && stamped.id, "offline saveWorkType should stamp a client id for later sync");
    return engine.store.loadSnapshot();
  }).then(function (snap) {
    assert(snap && snap.workTypes && snap.workTypes.some(function (row) { return row.label === "งานระบบไฟ"; }), "custom work types should persist in the offline snapshot");
    console.log("workTypes tests passed:", passed);
  });
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
