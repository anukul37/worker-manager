/**
 * Attendance period summary for payroll printout and daily history.
 * Run: node tests/attendanceSummary.test.js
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

const data = API.normalizeLive({
  sites: [
    { id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [] },
    { id: "S-02", name: "ลาดพร้าว", type: "construction", progress: 10, phases: [] }
  ],
  teams: [
    { id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 2 },
    { id: "T-02", name: "ทีมโครงสร้าง", siteId: "S-02", headcount: 1 }
  ],
  workers: [
    { id: "W-001", code: "W-001", name: "สมชาย", role: "ช่างไม้", teamId: "T-01", dailyRate: 600, active: true, otRule: "global" },
    { id: "W-002", code: "W-002", name: "วิชัย", role: "ผู้ช่วยช่าง", teamId: "T-01", dailyRate: 400, active: true, otRule: "global" },
    { id: "W-003", code: "W-003", name: "อนุชา", role: "ช่างเหล็ก", teamId: "T-02", dailyRate: 640, active: true, otRule: "global" }
  ],
  attendance: [
    { id: "A-1", date: "2026-12-10", workerId: "W-001", teamId: "T-01", status: "present", otHours: 2, wage: 825 },
    { id: "A-2", date: "2026-12-11", workerId: "W-001", teamId: "T-01", status: "half", otHours: 0, wage: 300 },
    { id: "A-3", date: "2026-12-12", workerId: "W-002", teamId: "T-01", status: "absent", otHours: 0, wage: 0 },
    { id: "A-4", date: "2026-12-20", workerId: "W-003", teamId: "T-02", status: "present", otHours: 1, wage: 760 },
    { id: "A-5", date: "2026-12-26", workerId: "W-001", teamId: "T-01", status: "present", otHours: 0, wage: 600 }
  ],
  advances: [
    { id: "ADV-1", workerId: "W-001", type: "wage", amount: 200, status: "approved", createdAt: "2026-12-11T08:00:00", updatedAt: "2026-12-11T08:00:00" }
  ],
  bonuses: [
    { id: "BN-1", date: "2026-12-10", workerId: "W-001", siteId: "S-01", category: "travel", amount: 80, reason: "ค่าเดินทาง", createdAt: "2026-12-10T08:00:00" }
  ],
  contracts: [],
  milestones: [],
  variations: [],
  progressLogs: [],
  teamLogs: [],
  transactions: [],
  categories: [],
  accounts: [],
  dailyPlans: [],
  payrollPayouts: [],
  otSettings: context.MockData.defaultOtSettings(),
  confirmations: {},
  nextWorkerSeq: 4
});

const firstHalf = API.attendancePeriodSummary(data, { start: "2026-12-01", end: "2026-12-15" });
assert(firstHalf.people.length === 3, "unfiltered summary should include every active worker");
const somchai = firstHalf.people.find(function (row) { return row.worker.id === "W-001"; });
assert(somchai.present === 1 && somchai.half === 1 && somchai.absent === 0, "worker day counts should stay inside the selected range");
assert(somchai.otHours === 2, "OT hours should sum inside the selected range");
assert(somchai.bonus === 80, "bonus in range should be included");
assert(somchai.advanced === 200, "approved advance in range should be deducted");
assert(somchai.status === "ค้างจ่าย", "unpaid remainder should show ค้างจ่าย");
assert(firstHalf.totals.present === 1 && firstHalf.totals.half === 1 && firstHalf.totals.absent === 1, "KPI day totals should add present, half-day, and absent counts");
assert(firstHalf.history[0].date === "2026-12-12", "daily history should sort newest date first");
assert(firstHalf.history[firstHalf.history.length - 1].date === "2026-12-10", "older history rows should stay below newer dates");

const teamOnly = API.attendancePeriodSummary(data, { start: "2026-12-01", end: "2026-12-31", teamId: "T-01" });
assert(teamOnly.people.length === 2, "team filter should keep only that team's workers");
assert(teamOnly.history.every(function (row) { return row.teamId === "T-01"; }), "team filter should keep history on the same team");

const siteOnly = API.attendancePeriodSummary(data, { start: "2026-12-01", end: "2026-12-31", siteId: "S-02" });
assert(siteOnly.people.length === 1 && siteOnly.people[0].worker.id === "W-003", "site filter should keep workers from teams on that site");

const oneWorker = API.attendancePeriodSummary(data, { start: "2026-12-01", end: "2026-12-31", workerId: "W-002" });
assert(oneWorker.people.length === 1 && oneWorker.totals.absent === 1, "worker filter should summarize only the selected worker");

const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const cssSrc = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
assert(appSrc.indexOf('["summary", "สรุป & พิมพ์รายงาน"]') >= 0, "attendance page should add the summary and print tab");
assert(appSrc.indexOf("window.print()") >= 0, "summary tab should print or save PDF with window.print");
assert(appSrc.indexOf("เข้าไปแก้ไข") >= 0, "history rows should offer a jump back to daily check-in");
assert(appSrc.indexOf("รายงานสรุปการทำงานและจ่ายค่าแรงคนงาน") >= 0, "print header should use the approved Thai report title");
assert(appSrc.indexOf("โครงการ/ทีม") >= 0 && appSrc.indexOf("จำนวนคน") >= 0, "print header should include the two-column metadata strip");
assert(cssSrc.indexOf("@media print") >= 0 && cssSrc.indexOf(".att-print-sign") >= 0, "print stylesheet should include A4 report and signature block");
assert(cssSrc.indexOf("size: A4 portrait") >= 0, "print page should be A4 portrait");
assert(cssSrc.indexOf("grid-template-columns: repeat(4, 1fr) !important") >= 0, "print KPI cards should stay in a compact 4-column row");
assert(cssSrc.indexOf("overflow: visible !important") >= 0, "print tables should not keep a horizontal scrollbar");
assert(cssSrc.indexOf("break-inside: avoid") >= 0 && cssSrc.indexOf("page-break-inside: avoid") >= 0, "signature block should stay together on one page");
assert(cssSrc.indexOf("ผู้จัดทำ") < 0, "signature labels belong in the report markup");
assert(appSrc.indexOf("ผู้จัดทำ") >= 0 && appSrc.indexOf("ผู้รับเงิน") >= 0 && appSrc.indexOf("ผู้อนุมัติ") >= 0, "print report should include the three signature roles");
assert(appSrc.indexOf("ลงชื่อ ................................") >= 0 && appSrc.indexOf("( ................................ )") >= 0 && appSrc.indexOf("วันที่ ....../....../..........") >= 0, "signature block should include sign, name, and date lines");

console.log("attendance summary tests passed:", passed);
