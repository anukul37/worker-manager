/**
 * Edit/delete coverage for jobs, workers, teams, work types, and related records.
 * Run: node tests/entityCrud.test.js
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
    sites: [
      { id: "S-01", name: "บางนา", location: "บางนา", type: "construction", foreman: "สมชาย", budget: 1000, headcount: 2, dueDate: "2026-12-31", progress: 10, status: "active", phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] },
      { id: "S-02", name: "งานเหมา", location: "ลาดพร้าว", type: "contract", foreman: "วิชัย", budget: 9000, headcount: 3, dueDate: "2026-11-30", progress: 0, status: "active", phases: [] }
    ],
    teams: [
      { id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", workType: "construction", foreman: "สมชาย", headcount: 1 },
      { id: "T-02", name: "ทีมเหมา", siteId: "S-02", workType: "contract", foreman: "วิชัย", headcount: 1 }
    ],
    workers: [
      { id: "W-001", code: "W-001", name: "สมชาย", role: "ช่างไม้", teamId: "T-01", dailyRate: 500, phone: "081", active: true, otRule: "global" },
      { id: "W-002", code: "W-002", name: "วิชัย", role: "กรรมกร", teamId: "T-02", dailyRate: 0, phone: "", active: true, otRule: "global" }
    ],
    attendance: [{ id: "A-01", date: "2026-12-25", workerId: "W-001", teamId: "T-01", status: "present", otHours: 1, wage: 560 }],
    contracts: [{ id: "C-01", siteId: "S-02", title: "งานเหมา", teamId: "T-02", totalValue: 9000, retentionPct: 5, paidAmount: 0, dueDate: "2026-11-30", progress: 0, status: "active" }],
    milestones: [{ id: "M-01", contractId: "C-01", name: "งวด 1", amount: 3000, dueDate: "2026-11-30", status: "pending", paidAt: "" }],
    variations: [{ id: "V-01", contractId: "C-01", type: "add", title: "งานเพิ่มคาน", amount: 500, date: "2026-12-20", note: "" }],
    progressLogs: [{ id: "P-01", siteId: "S-01", teamId: "T-01", contractId: "", date: "2026-12-25", percent: 10, note: "เริ่มงาน", photos: [] }],
    advances: [{ id: "ADV-01", workerId: "W-001", type: "wage", amount: 200, note: "เดิม", status: "pending", createdAt: "2026-12-25T00:00:00.000Z" }],
    bonuses: [{ id: "BN-01", date: "2026-12-25", workerId: "W-001", siteId: "S-01", category: "travel", amount: 150, reason: "เดินทาง" }],
    teamLogs: [{ id: "TL-01", date: "2026-12-25", teamId: "T-01", output: "เทพื้น", photos: [] }],
    transactions: [],
    categories: [],
    accounts: [{ id: "ACC-01", name: "เงินสด", active: true }],
    dailyPlans: [{ id: "PL-001", date: "2026-12-25", siteId: "S-01", teamId: "T-01", taskTitle: "เทพื้น", status: "planned", plannedWorkers: 2 }],
    workTypes: [
      { id: "construction", label: "ก่อสร้าง", isSystem: true },
      { id: "daily", label: "รายวัน", isSystem: true },
      { id: "contract", label: "งานเหมา", isSystem: true },
      { id: "WT-REPAIR", label: "งานซ่อม", isSystem: false }
    ],
    payrollPayouts: []
  });
}

const data = sample();

const editedSite = API.applyLocal(data, "updateSite", {
  id: "S-01",
  name: "บ้านบางนาใหม่",
  location: "บางนา กทม.",
  foreman: "สมหญิง",
  budget: 2500,
  headcount: 4,
  dueDate: "2027-01-15",
  teamName: "ทีมบางนา",
  status: "active",
  type: "construction"
});
assert(editedSite.site.name === "บ้านบางนาใหม่" && editedSite.site.budget === 2500, "updateSite should edit job fields");
assert(editedSite.team && editedSite.team.name === "ทีมบางนา", "updateSite should update the linked team name");

const editedWorker = API.applyLocal(data, "updateWorker", {
  id: "W-001",
  currentName: "สมชาย",
  name: "สมชาย ใจดี",
  rename: true,
  fullEdit: true,
  code: "W-101",
  role: "หัวหน้าช่าง",
  phone: "089",
  dailyRate: 650,
  teamId: "T-01",
  active: true,
  otRule: "mult_15"
});
assert(editedWorker.worker.name === "สมชาย ใจดี" && editedWorker.worker.code === "W-101", "updateWorker should edit name and code");
assert(editedWorker.worker.role === "หัวหน้าช่าง" && editedWorker.worker.dailyRate === 650, "updateWorker should edit role and daily rate");

API.applyLocal(data, "updateWorkType", { id: "WT-REPAIR", label: "งานซ่อมด่วน" });
assert(data.workTypes.some(function (row) { return row.id === "WT-REPAIR" && row.label === "งานซ่อมด่วน"; }), "custom work types should be renameable");

API.applyLocal(data, "updateTeam", { id: "T-01", name: "ทีมโครงสร้างบางนา", foreman: "สมหญิง", siteId: "S-01", workType: "construction" });
assert(data.teams.find(function (t) { return t.id === "T-01"; }).name === "ทีมโครงสร้างบางนา", "updateTeam should edit team fields");

API.applyLocal(data, "updateContract", { id: "C-01", title: "สัญญาเหมาใหม่", totalValue: 12000, dueDate: "2026-12-15", status: "active", progress: 20 });
assert(data.contracts[0].title === "สัญญาเหมาใหม่" && data.contracts[0].totalValue === 12000, "updateContract should edit contract fields");

API.applyLocal(data, "updateMilestone", { id: "M-01", name: "งวดเริ่มงาน", amount: 4000, dueDate: "2026-12-01" });
assert(data.milestones[0].name === "งวดเริ่มงาน" && data.milestones[0].amount === 4000, "updateMilestone should edit milestone fields");

API.applyLocal(data, "updateVariation", { id: "V-01", title: "งานเพิ่มเสา", amount: 800, type: "add", date: "2026-12-21", note: "ปรับแบบ" });
assert(data.variations[0].title === "งานเพิ่มเสา" && data.contracts[0].totalValue === 12300, "updateVariation should rewrite the VO and contract total");

API.applyLocal(data, "updateAdvance", { id: "ADV-01", amount: 350, type: "emergency", note: "ฉุกเฉิน" });
assert(data.advances[0].amount === 350 && data.advances[0].type === "emergency", "updateAdvance should edit pending advances");
data.advances[0].status = "deducted";
API.applyLocal(data, "updateAdvance", { id: "ADV-01", amount: 999, note: "หักแล้วแต่แก้หมายเหตุได้" });
assert(data.advances[0].amount === 350 && data.advances[0].note === "หักแล้วแต่แก้หมายเหตุได้", "deducted advances should still allow note edits");

API.applyLocal(data, "updateBonus", { id: "BN-01", amount: 180, reason: "ปิดงานไว", category: "diligence", date: "2026-12-25" });
assert(data.bonuses[0].amount === 180 && data.bonuses[0].reason === "ปิดงานไว", "updateBonus should edit bonus rows");

API.applyLocal(data, "updateTeamLog", { id: "TL-01", date: "2026-12-25", output: "เทพื้นเสร็จ" });
assert(data.teamLogs[0].output === "เทพื้นเสร็จ", "updateTeamLog should edit daily team output");

API.applyLocal(data, "updateProgressLog", { id: "P-01", date: "2026-12-25", percent: 25, note: "คืบหน้า" });
assert(data.progressLogs[0].percent === 25 && data.sites.find(function (s) { return s.id === "S-01"; }).progress === 25, "updateProgressLog should edit progress and site percent");

API.applyLocal(data, "deleteAttendance", { id: "A-01" });
assert(!data.attendance.some(function (a) { return a.id === "A-01"; }), "deleteAttendance should remove the check-in row");

API.applyLocal(data, "deleteBonus", { id: "BN-01" });
API.applyLocal(data, "deleteAdvance", { id: "ADV-01" });
API.applyLocal(data, "deleteTeamLog", { id: "TL-01" });
API.applyLocal(data, "deleteProgressLog", { id: "P-01" });
API.applyLocal(data, "deleteVariation", { id: "V-01" });
API.applyLocal(data, "deleteMilestone", { id: "M-01" });
assert(!data.bonuses.length && !data.advances.length && !data.teamLogs.length && !data.progressLogs.length, "related operational records should delete cleanly");
assert(!data.variations.length && !data.milestones.length, "contract child rows should delete cleanly");

API.applyLocal(data, "deleteWorker", { id: "W-001" });
assert(!data.workers.some(function (w) { return w.id === "W-001"; }), "deleteWorker should remove the worker");

API.applyLocal(data, "deleteWorkType", { id: "WT-REPAIR" });
assert(!data.workTypes.some(function (row) { return row.id === "WT-REPAIR"; }), "custom work types should be deletable");

let systemTypeBlocked = false;
try { API.applyLocal(data, "deleteWorkType", { id: "construction" }); } catch (err) {
  systemTypeBlocked = String(err.message || err).indexOf("เริ่มต้น") >= 0;
}
assert(systemTypeBlocked, "system work types must stay undeletable");

API.applyLocal(data, "deleteTeam", { id: "T-01" });
assert(!data.teams.some(function (t) { return t.id === "T-01"; }), "deleteTeam should remove the team");

API.applyLocal(data, "deleteSite", { id: "S-02" });
assert(!data.sites.some(function (s) { return s.id === "S-02"; }), "deleteSite should remove the job");
assert(!data.contracts.some(function (c) { return c.id === "C-01"; }), "deleteSite should remove linked contracts");
assert(data.workers.find(function (w) { return w.id === "W-002"; }).teamId === "", "deleteSite should unlink workers from removed teams");

const confirmCopy = API.entityDeleteConfirm("worker", { name: "สมชาย ใจดี" }, { warning: "บันทึกที่เกี่ยวข้องจะถูกลบด้วย" });
assert(confirmCopy.title === "ยืนยันการลบ", "delete confirmation title should be Thai");
assert(confirmCopy.body.indexOf("สมชาย ใจดี") >= 0, "delete confirmation should name the item");
assert(confirmCopy.confirmLabel === "ยืนยันลบ" && confirmCopy.cancelLabel === "ยกเลิก", "delete confirmation should offer cancel and confirm");

API.resetDemo();
API.mutate("updateSite", { id: API.loadDemo().sites[0].id, name: "ไซต์ที่แก้ในโหมดทดลอง", type: API.loadDemo().sites[0].type }).then(function (saved) {
  assert(saved.data.sites[0].name === "ไซต์ที่แก้ในโหมดทดลอง", "demo mutate should persist edited jobs");
  const reloaded = API.loadDemo();
  assert(reloaded.sites[0].name === "ไซต์ที่แก้ในโหมดทดลอง", "edited jobs should survive a demo reload");
  return API.mutate("deleteWorker", { id: reloaded.workers[0].id });
}).then(function (deleted) {
  const goneId = deleted.result && deleted.result.id;
  assert(goneId && !deleted.data.workers.some(function (w) { return w.id === goneId; }), "demo mutate should persist worker deletes");
  const htmlSrc = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const gasSrc = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
  assert(htmlSrc.indexOf('id="entityDeleteModal"') >= 0 && htmlSrc.indexOf('id="entityEditModal"') >= 0, "app should use shared Thai edit and delete modals");
  assert(appSrc.indexOf("window.confirm") < 0, "delete actions should not use window.confirm");
  assert(appSrc.indexOf('data-edit-site') >= 0 && appSrc.indexOf('data-del-worker') >= 0, "jobs and workers should expose edit and delete buttons");
  assert(appSrc.indexOf('data-edit-adv') >= 0 && appSrc.indexOf('data-del-bonus') >= 0, "payroll advances and bonuses should be editable or deletable");
  assert(gasSrc.indexOf('action === "updateSite"') >= 0 && gasSrc.indexOf('action === "deleteWorker"') >= 0, "Apps Script should accept the new update and delete actions");
  assert(gasSrc.indexOf("function deleteSite_") >= 0 && gasSrc.indexOf("function deleteWorkType_") >= 0, "Apps Script should implement site and work-type deletes");
  assert(OfflineStore.actionLabel("deleteSite", {}) === "ลบงาน / ไซต์", "outbox labels for deletes should be Thai");
  console.log("entityCrud tests passed:", passed);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
