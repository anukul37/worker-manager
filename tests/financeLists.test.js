/**
 * Finance accounts and categories: add, rename, delete, persistence, and rename consistency.
 * Run: node tests/financeLists.test.js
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

function sample() {
  return API.normalizeLive({
    sites: [{ id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [] }],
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
    transactions: [
      { id: "TX-1", date: "2026-12-20", type: "expense", category: "วัสดุก่อสร้าง", title: "ค่าทราย", amount: 900, status: "settled", accountId: "ACC-01", source: "manual" }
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
assert(data.accounts.some(function (a) { return a.name === "โอนบัญชีบริษัท"; }), "default accounts should include โอนบัญชีบริษัท");
assert(data.accounts.some(function (a) { return a.name === "พร้อมเพย์"; }), "default accounts should include พร้อมเพย์");

const addedAcc = API.applyLocal(data, "saveAccount", { id: "ACC-NEW", name: "บัญชีกรุงเทพ", type: "bank", openingBalance: 12000 });
assert(addedAcc.account && addedAcc.account.name === "บัญชีกรุงเทพ", "saveAccount should add a new account");
assert(data.accounts.some(function (a) { return a.id === "ACC-NEW"; }), "new account should land in the accounts list");

API.applyLocal(data, "saveAccount", { id: "ACC-01", name: "บัญชีบริษัทหลัก", type: "bank", openingBalance: 850000 });
assert(data.accounts.find(function (a) { return a.id === "ACC-01"; }).name === "บัญชีบริษัทหลัก", "saveAccount should rename an existing default account");
assert(data.transactions[0].accountId === "ACC-01", "renaming an account should keep existing entries linked by account id");

let usedAccountBlocked = false;
try { API.applyLocal(data, "deleteAccount", { id: "ACC-01" }); } catch (err) { usedAccountBlocked = /ยังไม่มีรายการ/.test(err.message); }
assert(usedAccountBlocked, "accounts that still have ledger rows must not be deleted");

API.applyLocal(data, "deleteAccount", { id: "ACC-NEW" });
assert(!data.accounts.some(function (a) { return a.id === "ACC-NEW"; }), "unused accounts should be deletable");

const addedCat = API.applyLocal(data, "saveCategory", { id: "CAT-NEW", name: "ค่าน้ำมันเครื่องจักร", type: "expense" });
assert(addedCat.category && addedCat.category.name === "ค่าน้ำมันเครื่องจักร", "saveCategory should add a custom category");

API.applyLocal(data, "saveCategory", { id: "CAT-EX-01", name: "วัสดุหน้างาน", type: "expense" });
assert(data.categories.find(function (c) { return c.id === "CAT-EX-01"; }).name === "วัสดุหน้างาน", "saveCategory should rename an existing category");
assert(data.transactions[0].category === "วัสดุหน้างาน", "renaming a category should update existing finance entries");

API.applyLocal(data, "saveCategory", { id: "CAT-EX-09", name: "ค่าแรงสุทธิ", type: "expense" });
assert(API.categoryNameById(data, "CAT-EX-09", "จ่ายค่าแรง") === "ค่าแรงสุทธิ", "renamed payroll category should resolve by id");

let usedCatBlocked = false;
API.applyLocal(data, "saveTransaction", {
  date: "2026-12-25",
  type: "expense",
  category: "ค่าน้ำมันเครื่องจักร",
  title: "เติมน้ำมัน",
  amount: 400,
  accountId: "ACC-02",
  status: "settled"
});
try { API.applyLocal(data, "deleteCategory", { id: "CAT-NEW" }); } catch (err) { usedCatBlocked = /ยังไม่มีรายการ/.test(err.message); }
assert(usedCatBlocked, "custom categories that still have entries must not be deleted");

API.applyLocal(data, "saveCategory", { id: "CAT-UNUSED", name: "หมวดทดลอง", type: "income" });
API.applyLocal(data, "deleteCategory", { id: "CAT-UNUSED" });
assert(!data.categories.some(function (c) { return c.id === "CAT-UNUSED"; }), "unused custom categories should be deletable");

let systemCatBlocked = false;
try { API.applyLocal(data, "deleteCategory", { id: "CAT-EX-09" }); } catch (err) { systemCatBlocked = /เริ่มต้น/.test(err.message); }
assert(systemCatBlocked, "default categories should stay protected from delete");

const breakdown = API.financeCategoryBreakdown(data.transactions, "expense");
assert(breakdown.categories.some(function (c) { return c.name === "วัสดุหน้างาน"; }), "category summary should use the renamed category");

(async function () {
  API.resetDemo();
  const saved = await API.mutate("saveAccount", { name: "บัญชีทดลอง", type: "cash", openingBalance: 1000 });
  assert(saved.data.accounts.some(function (a) { return a.name === "บัญชีทดลอง"; }), "demo mutate should persist new accounts");
  const renamed = await API.mutate("saveCategory", { id: "CAT-IN-05", name: "รายรับหน้างาน", type: "income" });
  assert(renamed.data.categories.some(function (c) { return c.id === "CAT-IN-05" && c.name === "รายรับหน้างาน"; }), "demo mutate should persist renamed categories");
  const reloaded = API.loadDemo();
  assert(reloaded.accounts.some(function (a) { return a.name === "บัญชีทดลอง"; }), "custom accounts should survive a demo reload");
  assert(reloaded.categories.some(function (c) { return c.id === "CAT-IN-05" && c.name === "รายรับหน้างาน"; }), "renamed categories should survive a demo reload");

  assert(OfflineStore.actionLabel("saveAccount", { name: "บัญชีทดลอง" }) === "บันทึกบัญชี", "outbox label for saveAccount should be Thai");
  assert(OfflineStore.actionLabel("deleteAccount", {}) === "ลบบัญชี", "outbox label for deleteAccount should be Thai");
  assert(OfflineStore.actionLabel("deleteCategory", {}) === "ลบหมวดหมู่", "outbox label for deleteCategory should be Thai");

  const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert(appSrc.indexOf('["financeLists", "บัญชีและหมวดหมู่"]') >= 0, "database page should have an accounts and categories tab");
  assert(appSrc.indexOf("setupFinanceListsHtml") >= 0, "database page should render the full accounts and categories manager");
  assert(appSrc.indexOf('data-setup-tab="financeLists"') >= 0, "finance page should keep a shortcut to database account and category management");
  assert(htmlSrc.indexOf('id="financeManageModal"') < 0, "account and category management should not live in a finance modal");
  assert(htmlSrc.indexOf('id="financeManageDeleteModal"') >= 0, "account and category deletes should ask for confirmation");

  const gas = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
  assert(gas.indexOf('if (action === "deleteAccount") return deleteAccount_(req);') >= 0, "Apps Script should dispatch deleteAccount");
  assert(gas.indexOf('if (action === "deleteCategory") return deleteCategory_(req);') >= 0, "Apps Script should dispatch deleteCategory");
  assert(gas.indexOf('setMeta_("financeAccounts"') >= 0 && gas.indexOf('setMeta_("financeCategories"') >= 0, "Apps Script should persist finance lists to Meta");
  assert(gas.indexOf("function persistFinanceListsMeta_()") >= 0, "Apps Script should implement Meta persistence for accounts and categories");

  console.log("finance lists tests passed:", passed);
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
