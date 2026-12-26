/**
 * Finance ledger display order: newest date first, then most recently added.
 * Run: node tests/financeLedgerSort.test.js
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

function ids(rows) {
  return rows.map(function (row) { return row.id; }).join(",");
}

const source = [
  { id: "TX-OLD", date: "2026-12-25", title: "รายการเก่า", createdAt: "2026-12-25T08:00:00.000Z" },
  { id: "TX-MID", date: "2026-12-26", title: "เงินค่างวด", createdAt: "2026-12-26T09:00:00.000Z" },
  { id: "TX-NEW", date: "2026-12-26", title: "ซื้อลวด", createdAt: "2026-12-26T11:30:00.000Z" }
];

const sorted = API.sortFinanceLedgerRows(source, source);
assert(ids(sorted) === "TX-NEW,TX-MID,TX-OLD", "ledger should show the newest date first, then the latest same-day entry");
assert(ids(source) === "TX-OLD,TX-MID,TX-NEW", "sorting must not mutate the original transaction list");

const filtered = source.filter(function (row) { return row.date === "2026-12-26"; });
assert(ids(API.sortFinanceLedgerRows(filtered, source)) === "TX-NEW,TX-MID", "filters should keep working on the newest-first order");

const sameStamp = [
  { id: "TX-A", date: "2026-12-26", title: "รายการแรก", createdAt: "2026-12-26T10:00:00.000Z" },
  { id: "TX-B", date: "2026-12-26", title: "รายการหลัง", createdAt: "2026-12-26T10:00:00.000Z" }
];
assert(ids(API.sortFinanceLedgerRows(sameStamp, sameStamp)) === "TX-B,TX-A", "same date and timestamp should fall back to last-added first");

const missingStamp = [
  { id: "TX-1", date: "2026-12-24", title: "ไม่มีเวลา" },
  { id: "TX-2", date: "2026-12-26", title: "ใหม่กว่า" },
  { id: "TX-3", date: "2026-12-26", title: "ใหม่สุดในวันเดียวกัน" }
];
assert(ids(API.sortFinanceLedgerRows(missingStamp, missingStamp)) === "TX-3,TX-2,TX-1", "missing createdAt should still put the newest date and last-added row first");

const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
assert(appSrc.indexOf("API.sortFinanceLedgerRows(financeRows().filter(") >= 0, "ledger table should sort the filtered finance rows newest first");

console.log("finance ledger sort tests passed:", passed);
