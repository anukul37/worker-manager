/**
 * Finance cashflow: advances + net payroll payouts, no double-counting of unpaid wages/bonuses.
 * Run: node tests/financeCashflow.test.js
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
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function almostEqual(a, b) {
  return Math.abs(Number(a) - Number(b)) < 0.001;
}

function laborCashRows(data) {
  return (data.transactions || []).filter(function (t) {
    return t.type === "expense" && t.status !== "pending" && (t.refType === "advance" || t.refType === "payroll" || t.source === "auto_advance" || t.source === "auto_payroll");
  });
}

function sample() {
  return API.normalizeLive({
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] }],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 1 }],
    workers: [
      { id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 600, active: true, otRule: "global" }
    ],
    attendance: [
      { id: "A-1", date: "2026-12-23", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 600 },
      { id: "A-2", date: "2026-12-24", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 600 },
      { id: "A-3", date: "2026-12-25", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 600 }
    ],
    contracts: [],
    milestones: [],
    variations: [],
    progressLogs: [],
    advances: [
      { id: "ADV-600", workerId: "W-001", type: "wage", amount: 600, status: "approved", createdAt: "2026-12-24T08:00:00", updatedAt: "2026-12-24T08:00:00" },
      { id: "ADV-500", workerId: "W-001", type: "wage", amount: 500, status: "approved", createdAt: "2026-12-25T08:00:00", updatedAt: "2026-12-25T08:00:00" }
    ],
    bonuses: [
      { id: "BN-500", workerId: "W-001", amount: 500, category: "travel", date: "2026-12-25", siteId: "S-01", reason: "เดินทาง" }
    ],
    teamLogs: [],
    transactions: [
      {
        id: "TX-OLD-WAGE",
        date: "2026-12-25",
        siteId: "S-01",
        type: "expense",
        category: "ค่าแรงรายวัน / OT",
        title: "ค่าแรงทีม ทีมช่างไม้ วันที่ 2026-12-25",
        amount: 1800,
        status: "settled",
        source: "auto_wage",
        refType: "wage",
        refId: "2026-12-25:T-01"
      },
      {
        id: "TX-OLD-BONUS",
        date: "2026-12-25",
        siteId: "S-01",
        type: "expense",
        category: "เงินเพิ่มพิเศษ",
        title: "เงินเพิ่ม สมชาย",
        amount: 500,
        status: "settled",
        source: "auto_bonus",
        refType: "bonus",
        refId: "BN-500"
      }
    ],
    categories: MockData.defaultCategories(),
    accounts: MockData.defaultAccounts(),
    dailyPlans: [],
    payrollPayouts: [],
    otSettings: MockData.defaultOtSettings(),
    confirmations: {},
    nextWorkerSeq: 2
  });
}

const data = sample();
API.applyLocal(data, "syncAutoTransactions", {});

assert(!data.transactions.some(API.isLaborAccrualTx), "resync must drop leftover attendance and bonus accrual rows");
assert(almostEqual(API.financeExpenseTotal(data), 1100), "before payout, cash out should be only the two advances 600+500");
assert(laborCashRows(data).length === 2, "ledger should show the two advance cash outs only");

const view = API.workerPayrollView(data, data.workers[0], "2026-12-16", "2026-12-31");
assert(almostEqual(view.remain, 1200), "remaining net should be wage 1800 + bonus 500 - advances 1100");

const paid = API.applyLocal(data, "savePayrollPayout", {
  id: "PP-CASH",
  paidAt: "2026-12-25",
  periodStart: "2026-12-16",
  periodEnd: "2026-12-31",
  accountId: "ACC-02",
  slipPhoto: "data:image/png;base64,aaa",
  workerIds: ["W-001"]
});
assert(almostEqual(paid.payout.totalAmount, 1200), "payroll payout should pay the remaining net 1200");

const cashRows = laborCashRows(data);
const advanceTotal = cashRows.filter(function (t) { return t.refType === "advance"; }).reduce(function (s, t) { return s + Number(t.amount); }, 0);
const payoutRows = cashRows.filter(function (t) { return t.refType === "payroll"; });
assert(almostEqual(advanceTotal, 1100), "advances remain cash out after settlement");
assert(payoutRows.length === 1, "single-site payout should create one finance row");
assert(almostEqual(payoutRows[0].amount, 1200), "payout finance amount should be the net cash paid");
assert(payoutRows[0].source === "auto_payroll", "payout row source should be auto_payroll");
assert(payoutRows[0].category === "จ่ายค่าแรง", "payout row should use the payroll category");
assert(payoutRows[0].accountId === "ACC-02", "payout row should keep the payout account");
assert(payoutRows[0].siteId === "S-01", "payout row should keep the worker site");
assert(String(payoutRows[0].title).indexOf("สมชาย") >= 0, "payout row should show the worker");
assert(String(payoutRows[0].counterparty).indexOf("สมชาย") >= 0, "payout row should show the worker as counterparty");
assert(payoutRows[0].slipUrl, "payout row should keep the slip");
assert(almostEqual(API.financeExpenseTotal(data), 2300), "cash out must be advances 1100 + payout 1200 = earned 2300, with zero double-counting");
assert(!data.transactions.some(API.isLaborAccrualTx), "paying wages must not recreate attendance or bonus accrual rows");

API.applyLocal(data, "syncAutoTransactions", {});
assert(almostEqual(API.financeExpenseTotal(data), 2300), "resync after payout must keep the same cash total");

API.applyLocal(data, "voidPayrollPayout", { id: "PP-CASH" });
assert(!data.transactions.some(function (t) { return t.refType === "payroll"; }), "voiding a payout must remove its finance row");
assert(almostEqual(API.financeExpenseTotal(data), 1100), "after void, cash out should return to the advances only");
assert(almostEqual(API.workerPayrollView(data, data.workers[0], "2026-12-16", "2026-12-31").remain, 1200), "voiding should restore the unpaid remainder");

const seed = MockData.createSeed();
assert(!seed.transactions.some(function (t) { return t.source === "auto_wage" || t.source === "auto_bonus" || t.refType === "wage" || t.refType === "bonus"; }), "demo seed must not pre-create unpaid wage or bonus expenses");
assert(seed.categories.some(function (c) { return c.name === "จ่ายค่าแรง"; }), "demo categories should include จ่ายค่าแรง");

const gas = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
assert(gas.indexOf("function upsertPayrollPayoutTransactions_(payoutId)") >= 0, "Apps Script should sync payroll payouts into finance");
assert(gas.indexOf("function purgeLaborAccrualTransactions_()") >= 0, "Apps Script should purge leftover wage and bonus accrual rows");
assert(gas.indexOf('financeCategoryName_("CAT-EX-09", "จ่ายค่าแรง")') >= 0, "Apps Script payout rows should use the payroll category");
assert(gas.indexOf("financeCashflowNeedsSync_") >= 0, "Apps Script should migrate old finance rows when loading data");
assert(gas.indexOf('title: "จ่ายค่าแรง " + name') >= 0, "Apps Script payout rows should be split per worker");

console.log("financeCashflow tests passed:", passed);
