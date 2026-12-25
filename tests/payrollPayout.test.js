/**
 * Payroll payout / settlement: unpaid remainder, overlap, bulk pay, void, and finance totals.
 * Run: node tests/payrollPayout.test.js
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
const MockData = context.MockData;
const OfflineStore = context.OfflineStore;
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function almostEqual(a, b) {
  return Math.abs(Number(a) - Number(b)) < 0.001;
}

function sample() {
  return API.normalizeLive({
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] }],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 2 }],
    workers: [
      { id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 500, active: true, otRule: "global" },
      { id: "W-002", code: "W-002", name: "วิชัย", teamId: "T-01", dailyRate: 400, active: true, otRule: "global" }
    ],
    attendance: [
      { id: "A-1", date: "2026-12-10", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 500 },
      { id: "A-2", date: "2026-12-20", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 500 },
      { id: "A-3", date: "2026-12-10", workerId: "W-002", teamId: "T-01", status: "present", otHours: 0, wage: 400 }
    ],
    contracts: [],
    milestones: [],
    variations: [],
    progressLogs: [],
    advances: [
      { id: "ADV-1", workerId: "W-001", type: "wage", amount: 100, status: "approved", createdAt: "2026-12-10T08:00:00", updatedAt: "2026-12-10T08:00:00" }
    ],
    bonuses: [
      { id: "BN-1", workerId: "W-001", amount: 50, category: "travel", date: "2026-12-10", reason: "เดินทาง" }
    ],
    teamLogs: [],
    transactions: [],
    categories: MockData.defaultCategories(),
    accounts: MockData.defaultAccounts(),
    dailyPlans: [],
    payrollPayouts: [],
    otSettings: MockData.defaultOtSettings(),
    confirmations: {},
    nextWorkerSeq: 3
  });
}

const data = sample();
API.applyLocal(data, "syncAutoTransactions", {});
const financeBefore = API.financeExpenseTotal(data);
assert(financeBefore > 0, "auto finance sync should record wage, bonus, and advance expenses");

const w1 = data.workers[0];
const firstHalf = API.workerPayrollView(data, w1, "2026-12-01", "2026-12-15");
assert(almostEqual(firstHalf.remain, 450), "unpaid net for 1-15 should be wage 500 + bonus 50 - advance 100");
assert(firstHalf.status === "รอจ่าย", "worker with unpaid remainder should show รอจ่าย");

const paid = API.applyLocal(data, "savePayrollPayout", {
  id: "PP-1",
  paidAt: "2026-12-12",
  periodStart: "2026-12-01",
  periodEnd: "2026-12-15",
  accountId: "ACC-02",
  note: "จ่ายก่อนรอบบิล",
  workerIds: ["W-001"]
});
assert(paid.payout && paid.payout.id === "PP-1", "savePayrollPayout should create a payout record");
assert(almostEqual(paid.payout.totalAmount, 450), "payout total should equal unpaid remainder");
assert(data.advances[0].status === "deducted", "approved advances in the settled range should be marked deducted");

const afterPay = API.workerPayrollView(data, w1, "2026-12-01", "2026-12-15");
assert(almostEqual(afterPay.remain, 0), "settled range should have remaining balance 0");
assert(afterPay.status === "จ่ายแล้ว", "settled worker should show จ่ายแล้ว");
assert(API.isPayrollDateSettled(data, "W-001", "2026-12-10"), "paid dates should be marked settled");

const monthView = API.workerPayrollView(data, w1, "2026-12-01", "2026-12-31");
assert(almostEqual(monthView.remain, 500), "overlapping end-of-cycle view should only keep unpaid days after the settled range");
assert(monthView.status === "รอจ่าย", "later unpaid days should still show รอจ่าย");

const overlap = API.workerPayrollView(data, w1, "2026-12-10", "2026-12-20");
assert(almostEqual(overlap.remain, 500), "partial overlap should not subtract the whole earlier payout again");

let doublePayFailed = false;
try {
  API.applyLocal(data, "savePayrollPayout", {
    periodStart: "2026-12-01",
    periodEnd: "2026-12-15",
    workerIds: ["W-001"]
  });
} catch (err) {
  doublePayFailed = /ไม่มียอดรอจ่าย/.test(err.message);
}
assert(doublePayFailed, "paying an already settled range must not create a second payout");

const financeAfterPay = API.financeExpenseTotal(data);
assert(almostEqual(financeAfterPay, financeBefore), "recording a payroll payout must not change finance expense totals");
assert(!data.transactions.some(function (t) { return t.refType === "payroll" || t.source === "auto_payroll"; }), "payouts must not create extra finance ledger rows");

const voided = API.applyLocal(data, "voidPayrollPayout", { id: "PP-1" });
assert(voided.payout.status === "voided", "voidPayrollPayout should mark the payout as voided");
assert(data.advances[0].status === "approved", "voiding a payout should restore deducted advances");
const afterVoid = API.workerPayrollView(data, w1, "2026-12-01", "2026-12-15");
assert(almostEqual(afterVoid.remain, 450), "voiding should restore the unpaid remainder for that range");

const bulk = API.applyLocal(data, "savePayrollPayout", {
  id: "PP-2",
  paidAt: "2026-12-25",
  periodStart: "2026-12-01",
  periodEnd: "2026-12-31",
  accountId: "ACC-03",
  workerIds: ["W-001", "W-002"]
});
assert(bulk.payout.workerCount === 2, "bulk payout should settle every worker who still has a positive remainder");
assert(almostEqual(API.workerPayrollView(data, data.workers[1], "2026-12-01", "2026-12-31").remain, 0), "second worker remainder should be 0 after bulk pay");
assert(almostEqual(API.financeExpenseTotal(data), financeBefore), "bulk payout must still leave finance totals unchanged");

const delta = API.applyDelta(sample(), {
  upsert: { payrollPayouts: [{ id: "PP-DELTA", paidAt: "2026-12-25", periodStart: "2026-12-01", periodEnd: "2026-12-15", totalAmount: 450, status: "paid", items: [{ workerId: "W-001", net: 450 }] }] }
});
assert(delta.payrollPayouts[0].id === "PP-DELTA", "delta upsert should prepend payroll payouts");

(async function () {
  API.resetDemo();
  const demo = API.loadDemo();
  const payable = demo.workers.find(function (w) {
    return API.workerPayrollView(demo, w, "2026-12-16", "2026-12-31").remain > 0;
  });
  assert(payable, "demo seed should have at least one worker with unpaid wages in the current cycle");
  const saved = await API.mutate("savePayrollPayout", {
    paidAt: "2026-12-25",
    periodStart: "2026-12-16",
    periodEnd: "2026-12-31",
    accountId: "ACC-02",
    workerIds: [payable.id]
  });
  assert(saved.data.payrollPayouts.length >= 1, "demo mutate should persist payroll payouts in localStorage");
  const reloaded = API.loadDemo();
  assert(reloaded.payrollPayouts.length >= 1, "payroll payouts should survive a demo reload");

  assert(OfflineStore.actionLabel("savePayrollPayout", { workerIds: ["W-001", "W-002"] }) === "จ่ายค่าแรง 2 คน", "outbox label for bulk payroll should be Thai");
  assert(OfflineStore.actionLabel("voidPayrollPayout", {}) === "ยกเลิกการจ่ายค่าแรง", "outbox label for void should be Thai");

  const gas = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
  assert(gas.indexOf('if (action === "savePayrollPayout") return savePayrollPayout_(req);') >= 0, "Apps Script should dispatch savePayrollPayout");
  assert(gas.indexOf('if (action === "voidPayrollPayout") return voidPayrollPayout_(req);') >= 0, "Apps Script should dispatch voidPayrollPayout");
  assert(gas.indexOf("PayrollPayouts:") >= 0, "Apps Script should declare the PayrollPayouts sheet");
  assert(gas.indexOf("function savePayrollPayout_(req)") >= 0, "Apps Script should implement savePayrollPayout_");

  console.log("payrollPayout tests passed:", passed);
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
