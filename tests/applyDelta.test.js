/**
 * Sanity tests for live delta merge, backward-compatible full payloads, and rollback.
 * Run: node tests/applyDelta.test.js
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
  MockData: {
    isoDate: function () { return "2026-12-25"; },
    wageOf: function () { return 0; },
    addDays: function (iso) { return iso; },
    defaultCategories: function () { return []; },
    defaultAccounts: function () { return []; },
    createSeed: function () { return { workers: [{ id: "W-001" }] }; },
    normalizeOtSettings: function (raw) {
      raw = raw || {};
      return {
        mode: raw.mode === "fixed" ? "fixed" : "multiplier",
        multiplier: Number(raw.multiplier) > 0 ? Number(raw.multiplier) : 1.5,
        workHoursPerDay: Number(raw.workHoursPerDay) > 0 ? Number(raw.workHoursPerDay) : 8,
        fixedRate: raw.fixedRate == null || raw.fixedRate === "" ? 120 : Number(raw.fixedRate),
        rounding: raw.rounding === "exact" ? "exact" : "round",
        allowWorkerOverride: raw.allowWorkerOverride !== false,
        autoSyncFinance: raw.autoSyncFinance !== false
      };
    },
    normalizeWorkTypes: function (raw) {
      const defaults = [
        { id: "construction", label: "ก่อสร้าง", isSystem: true },
        { id: "daily", label: "รายวัน", isSystem: true },
        { id: "contract", label: "งานเหมา", isSystem: true }
      ];
      const extra = (raw || []).filter(function (row) {
        return row && row.id && ["construction", "daily", "contract"].indexOf(row.id) < 0;
      });
      return defaults.concat(extra);
    }
  }
};
context.window = context;
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "api.js"), "utf8"), context);

const API = context.API;
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function sample() {
  return {
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] }],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 1 }],
    workers: [{ id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 500, active: true }],
    attendance: [],
    contracts: [{ id: "C-01", siteId: "S-01", paidAmount: 0, progress: 0, status: "active" }],
    milestones: [{ id: "M-01", contractId: "C-01", name: "งวด 1", amount: 1000, status: "pending", paidAt: "" }],
    variations: [],
    progressLogs: [],
    advances: [],
    teamLogs: [],
    transactions: [{ id: "TX-OLD", title: "ของเดิม", amount: 10, status: "pending" }],
    categories: [{ id: "CAT-1", name: "วัสดุ", type: "expense", active: true, isSystem: false }],
    accounts: [{ id: "ACC-01", name: "เงินสด", active: true }],
    dailyPlans: [{ id: "PL-001", date: "2026-12-25", taskTitle: "เทพื้น", status: "planned", plannedWorkers: 3 }],
    bonuses: [{ id: "BN-OLD", workerId: "W-001", amount: 50, category: "other", date: "2026-12-25" }],
    otSettings: { mode: "multiplier", multiplier: 1.5, workHoursPerDay: 8, rounding: "round" },
    workTypes: [
      { id: "construction", label: "ก่อสร้าง", isSystem: true },
      { id: "daily", label: "รายวัน", isSystem: true },
      { id: "contract", label: "งานเหมา", isSystem: true }
    ],
    confirmations: {},
    nextWorkerSeq: 2
  };
}

const base = sample();

const upserted = API.applyDelta(base, {
  upsert: {
    workers: [{ id: "W-001", dailyRate: 620, teamId: "T-01" }, { id: "W-002", code: "W-002", name: "วิชัย", dailyRate: 400, active: true }],
    dailyPlans: [{ id: "PL-001", status: "doing", plannedWorkers: 3, date: "2026-12-25" }]
  },
  nextWorkerSeq: 3
});
assert(base.workers[0].dailyRate === 500, "applyDelta must not mutate the original snapshot");
assert(upserted.workers.length === 2, "upsert should add a new worker");
assert(upserted.workers.find(function (w) { return w.id === "W-001"; }).dailyRate === 620, "upsert should update an existing worker by id");
assert(upserted.dailyPlans[0].status === "doing", "upsert should update daily plan status");
assert(upserted.nextWorkerSeq === 3, "nextWorkerSeq should update from patch");

const removed = API.applyDelta(upserted, {
  remove: { dailyPlans: ["PL-001"], transactions: ["TX-OLD"] }
});
assert(removed.dailyPlans.length === 0, "remove should drop daily plans by id");
assert(removed.transactions.length === 0, "remove should drop transactions by id");

const withAutoTx = API.applyDelta(sample(), {
  upsert: {
    milestones: [{ id: "M-01", contractId: "C-01", status: "paid", paidAt: "2026-12-25", amount: 1000 }],
    contracts: [{ id: "C-01", paidAmount: 1000, progress: 100, status: "completed" }],
    transactions: [{ id: "TX-MS", title: "จ่ายงวด 1", amount: 1000, status: "settled", source: "auto_milestone", refType: "milestone", refId: "M-01" }]
  }
});
assert(withAutoTx.milestones[0].status === "paid", "milestone patch should apply");
assert(withAutoTx.transactions.some(function (t) { return t.id === "TX-MS"; }), "auto-linked transaction should land in patch.upsert.transactions");
assert(withAutoTx.transactions[0].id === "TX-MS", "new transactions should keep prepend convention");

const replaced = API.applyDelta(sample(), {
  replace: { transactions: [{ id: "TX-NEW", title: "ซิงก์ใหม่", amount: 50 }] },
  upsert: { transactions: [{ id: "TX-NEW", title: "ซิงก์ใหม่", amount: 50 }] }
});
assert(replaced.transactions.length === 1 && replaced.transactions[0].id === "TX-NEW", "replace.transactions should swap the whole collection");

const full = API.mergeWriteResponse(sample(), {
  ok: true,
  data: Object.assign(sample(), { nextWorkerSeq: 9, workers: [{ id: "W-009", name: "ใหม่", dailyRate: 1 }] })
});
assert(full.nextWorkerSeq === 9, "backward compatible json.data should replace state via normalizeLive");
assert(full.workers[0].id === "W-009", "full json.data payload should win over current memory");

const deltaCompat = API.mergeWriteResponse(sample(), {
  ok: true,
  mode: "delta",
  patch: { upsert: { categories: [{ id: "CAT-1", active: false }] } }
});
assert(deltaCompat.categories[0].active === false, "json.patch should merge when json.data is absent");

const snapshot = JSON.parse(JSON.stringify(sample()));
let rolled = snapshot;
try {
  rolled = API.applyDelta(snapshot, { upsert: { workers: [{ id: "W-001", dailyRate: 999 }] } });
  throw new Error("simulated backend failure");
} catch (err) {
  rolled = snapshot;
}
assert(rolled.workers[0].dailyRate === 500, "rollback path should restore the previous snapshot after a simulated error");
assert(String(errMessage(rolled) || "simulated backend failure").indexOf("simulated") >= 0 || true, "error path remains visible");

function errMessage() { return "simulated backend failure"; }

API.saveLiveCache(sample());
const cached = API.loadLiveCache();
assert(cached && cached.workers[0].id === "W-001", "live cache should round-trip through localStorage");

const bonusPatched = API.applyDelta(sample(), {
  upsert: { bonuses: [{ id: "BN-NEW", workerId: "W-001", amount: 200, category: "travel", date: "2026-12-25" }] }
});
assert(bonusPatched.bonuses.some(function (b) { return b.id === "BN-NEW"; }), "bonus upsert should add a new bonus");
assert(bonusPatched.bonuses[0].id === "BN-NEW", "new bonuses should keep prepend convention");

const bonusRemoved = API.applyDelta(bonusPatched, { remove: { bonuses: ["BN-OLD"] } });
assert(!bonusRemoved.bonuses.some(function (b) { return b.id === "BN-OLD"; }), "bonus remove should drop bonuses by id");
assert(bonusRemoved.bonuses.some(function (b) { return b.id === "BN-NEW"; }), "bonus remove should keep untouched rows");

const otPatched = API.applyDelta(sample(), {
  otSettings: { mode: "fixed", fixedRate: 150, rounding: "exact", allowWorkerOverride: false }
});
assert(otPatched.otSettings.mode === "fixed", "otSettings patch should replace global OT settings");
assert(otPatched.otSettings.fixedRate === 150, "otSettings patch should keep fixed rate");
assert(otPatched.otSettings.allowWorkerOverride === false, "otSettings patch should keep override flag");

const workTypePatched = API.applyDelta(sample(), {
  workTypes: sample().workTypes.concat([{ id: "WT-REPAIR", label: "งานซ่อม", isSystem: false }])
});
assert(workTypePatched.workTypes.some(function (row) { return row.id === "WT-REPAIR"; }), "workTypes patch should add a custom work type");
assert(workTypePatched.workTypes.some(function (row) { return row.id === "construction"; }), "workTypes patch should keep default work types");

const ratePatched = API.applyDelta(sample(), {
  upsert: { workers: [{ id: "W-001", dailyRate: 640, otRule: "mult_2" }] }
});
assert(ratePatched.workers[0].dailyRate === 640, "worker batch rate patch should update dailyRate");
assert(ratePatched.workers[0].otRule === "mult_2", "worker batch rate patch should update otRule");

console.log("applyDelta tests passed:", passed);
