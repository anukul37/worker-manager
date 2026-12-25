/**
 * Finance category breakdown: income/expense grouping, shares, and summary UI hooks.
 * Run: node tests/financeCategory.test.js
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
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function almostEqual(a, b) {
  return Math.abs(Number(a) - Number(b)) < 0.001;
}

const rows = [
  { id: "TX-1", date: "2026-12-20", type: "income", category: "รับเงินงวดงาน", title: "งวด 1", amount: 8000, status: "settled" },
  { id: "TX-2", date: "2026-12-21", type: "income", category: "รับเงินงวดงาน", title: "งวด 2", amount: 2000, status: "settled" },
  { id: "TX-3", date: "2026-12-22", type: "income", category: "รายรับอื่น", title: "ขายเศษเหล็ก", amount: 500, status: "pending" },
  { id: "TX-4", date: "2026-12-20", type: "expense", category: "จ่ายค่าแรง", title: "จ่ายค่าแรง สมชาย", amount: 1200, status: "settled" },
  { id: "TX-5", date: "2026-12-21", type: "expense", category: "จ่ายค่าแรง", title: "จ่ายค่าแรง วิชัย", amount: 800, status: "settled" },
  { id: "TX-6", date: "2026-12-22", type: "expense", category: "เงินเบิกรายคน", title: "เบิกเงิน สมชาย", amount: 500, status: "settled" },
  { id: "TX-7", date: "2026-12-23", type: "expense", category: "วัสดุก่อสร้าง", title: "ค่าทราย", amount: 1500, status: "settled" },
  { id: "TX-8", date: "2026-12-24", type: "expense", category: "วัสดุก่อสร้าง", title: "ค่าปูน", amount: 300, status: "pending" },
  { id: "TX-9", date: "2026-12-25", type: "expense", category: "ค่าแรงรายวัน / OT", title: "ค่าแรงทีม", amount: 9999, status: "settled", source: "auto_wage", refType: "wage" }
];

const income = API.financeCategoryBreakdown(rows, "income");
assert(income.categories.length === 1, "pending income must stay out of the settled category breakdown");
assert(income.categories[0].name === "รับเงินงวดงาน", "income breakdown should group by category name");
assert(income.categories[0].count === 2, "income category should count settled entries");
assert(almostEqual(income.total, 10000), "income total should ignore pending rows");
assert(almostEqual(income.categories[0].share, 1), "a single income category should be 100% of income");

const expense = API.financeCategoryBreakdown(rows, "expense");
assert(expense.categories.length === 3, "expense breakdown should list each settled cash category");
assert(!expense.categories.some(function (c) { return c.name === "ค่าแรงรายวัน / OT"; }), "unpaid wage accruals must not appear in the cash category breakdown");
assert(expense.categories[0].name === "จ่ายค่าแรง", "largest expense category should sort first");
assert(expense.categories[0].count === 2, "payroll category should count each worker payout row");
assert(almostEqual(expense.categories[0].amount, 2000), "payroll category total should sum per-worker payout rows");
assert(almostEqual(expense.total, 4000), "expense total should be settled cash out only");
assert(almostEqual(expense.categories[0].share, 0.5), "payroll share should be half of settled expenses");
assert(almostEqual(expense.categories.reduce(function (s, c) { return s + c.share; }, 0), 1), "expense category shares should add up to 100%");
assert(expense.categories[0].items[0].title === "จ่ายค่าแรง วิชัย", "expanded category items should list newest entries first");

const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
assert(appSrc.indexOf("สรุปรายรับ-รายจ่ายตามหมวดหมู่") >= 0, "finance overview should include a detailed category summary");
assert(appSrc.indexOf("รายรับตามหมวดหมู่") >= 0 && appSrc.indexOf("รายจ่ายตามหมวดหมู่") >= 0, "summary should split income and expense categories");
assert(appSrc.indexOf("data-fin-cat-open") >= 0, "category rows should be able to open the filtered ledger");
assert(appSrc.indexOf("data-fin-cat-toggle") >= 0, "category rows should expand to show items inline");
assert(appSrc.indexOf("fin-donut-legend") >= 0, "expense donut card should show amounts and percentages beside the chart");
assert(appSrc.indexOf("legend: { display: false }") >= 0, "donut chart should rely on the visible amount legend instead of hover-only labels");

console.log("finance category tests passed:", passed);
