/**
 * ChangThai Workforce — Google Apps Script backend
 * ใช้ Google Sheets เป็นฐานข้อมูล และ Google Drive เก็บรูปหน้างาน / สลิป
 *
 * วิธีใช้ครั้งแรก
 * 1) สร้าง Google Sheet ว่าง แล้วเปิด Extensions → Apps Script
 * 2) วางไฟล์นี้ทั้งไฟล์ แล้วกดบันทึก
 * 3) เลือกฟังก์ชัน setupDatabase แล้วกด Run จากนั้นอนุญาตสิทธิ์ Sheets และ Drive
 * 4) ถ้าต้องการข้อมูลตัวอย่าง ให้รัน seedSampleData
 * 5) Deploy → New deployment → Web app
 *    Execute as: Me
 *    Who has access: Anyone
 * 6) คัดลอก URL ที่ลงท้ายด้วย /exec ไปวางในแอป
 *
 * ถ้าพบรหัสคนงานซ้ำ เช่น W-001 ซ้ำหลายแถว ให้รัน repairDuplicateWorkerIds จากตัวแก้ไขสคริปต์
 *
 * ล็อก API ภายหลัง: Project Settings → Script Properties
 * เพิ่มคีย์ API_TOKEN แล้วใส่ค่าเดียวกันในหน้าตั้งค่าของแอป
 * ถ้ายังไม่ตั้ง API_TOKEN ระบบจะเปิดให้เรียกได้ เพื่อให้ติดตั้งครั้งแรกง่าย
 *
 * คำสั่งเขียนข้อมูลคืนค่าแบบ delta เป็นค่าเริ่มต้น:
 *   { ok: true, mode: "delta", action, result, patch }
 * ส่ง full: true หากต้องการชุดข้อมูลครบทั้งก้อนในฟิลด์ data
 */

var TZ = "Asia/Bangkok";
var PHOTO_ROOT_NAME = "WorkerManager_Photos";
var DEFAULT_PHASE_NAMES = ["งานดิน/ฐานราก", "โครงสร้าง ค.ส.ล.", "ก่ออิฐ/ฉาบปูน", "กระเบื้อง/สถาปัตย์", "ระบบไฟ/ประปา"];

var SHEETS = {
  Sites: ["id", "name", "location", "type", "foreman", "budget", "headcount", "dueDate", "progress", "phasesJson", "createdAt", "status"],
  Teams: ["id", "name", "siteId", "workType", "foreman", "headcount"],
  Workers: ["id", "code", "name", "role", "teamId", "dailyRate", "phone", "active", "otRule"],
  Attendance: ["id", "date", "workerId", "teamId", "status", "otHours", "wage", "updatedAt"],
  Contracts: ["id", "siteId", "title", "teamId", "totalValue", "retentionPct", "paidAmount", "dueDate", "progress", "status"],
  Milestones: ["id", "contractId", "name", "amount", "dueDate", "status", "paidAt"],
  Variations: ["id", "contractId", "type", "title", "amount", "date", "note"],
  ProgressLogs: ["id", "siteId", "teamId", "contractId", "date", "percent", "note", "photoUrls", "photoIds", "createdAt"],
  Advances: ["id", "workerId", "type", "amount", "note", "slipUrl", "slipId", "status", "overrideNote", "createdAt", "updatedAt"],
  TeamLogs: ["id", "date", "teamId", "output", "photoUrls", "photoIds", "createdAt"],
  Transactions: ["id", "date", "siteId", "type", "category", "title", "counterparty", "accountId", "amount", "status", "source", "refType", "refId", "slipUrl", "slipId", "note", "createdAt", "updatedAt"],
  Categories: ["id", "name", "type", "isSystem", "active", "sortOrder", "createdAt"],
  Accounts: ["id", "name", "type", "openingBalance", "active", "createdAt"],
  DailyPlans: ["id", "date", "siteId", "teamId", "phase", "shift", "taskTitle", "targetNote", "plannedWorkers", "materials", "status", "blockerNote", "createdAt", "updatedAt"],
  Bonuses: ["id", "date", "workerId", "siteId", "category", "amount", "reason", "createdAt"],
  PayrollPayouts: ["id", "paidAt", "periodStart", "periodEnd", "accountId", "note", "slipUrl", "slipId", "status", "totalAmount", "workerCount", "itemsJson", "createdAt", "updatedAt", "voidedAt"],
  Meta: ["key", "value"]
};

var DEFAULT_OT_SETTINGS = {
  mode: "multiplier",
  multiplier: 1.5,
  workHoursPerDay: 8,
  fixedRate: 120,
  rounding: "round",
  allowWorkerOverride: true,
  autoSyncFinance: true
};

var DEFAULT_WORK_TYPES = [
  { id: "construction", label: "ก่อสร้าง", isSystem: true },
  { id: "daily", label: "รายวัน", isSystem: true },
  { id: "contract", label: "งานเหมา", isSystem: true }
];

var COLLECTION_SHEETS = {
  sites: "Sites",
  teams: "Teams",
  workers: "Workers",
  attendance: "Attendance",
  contracts: "Contracts",
  milestones: "Milestones",
  variations: "Variations",
  progressLogs: "ProgressLogs",
  advances: "Advances",
  bonuses: "Bonuses",
  teamLogs: "TeamLogs",
  transactions: "Transactions",
  categories: "Categories",
  accounts: "Accounts",
  dailyPlans: "DailyPlans",
  payrollPayouts: "PayrollPayouts"
};

var _ctx = null;

function beginRequest_() {
  _ctx = {
    ss: null,
    sheets: {},
    tables: {},
    raw: {},
    dirty: { upsert: {}, remove: {}, all: {}, replace: {} },
    includeNextWorkerSeq: false,
    includeConfirmations: false,
    includeOtSettings: false,
    includeWorkTypes: false,
    txState: null,
    financeMaps: null,
    otSettings: null,
    workTypes: null
  };
}

function endRequest_() {
  _ctx = null;
}

function ss_() {
  if (_ctx && _ctx.ss) return _ctx.ss;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (_ctx) {
    _ctx.ss = ss;
    ss.getSheets().forEach(function (sheet) {
      _ctx.sheets[sheet.getName()] = sheet;
    });
  }
  return ss;
}

function touch_(collection, id) {
  if (!_ctx || !collection) return;
  if (id == null || id === "") {
    _ctx.dirty.all[collection] = true;
    return;
  }
  if (!_ctx.dirty.upsert[collection]) _ctx.dirty.upsert[collection] = {};
  _ctx.dirty.upsert[collection][String(id)] = true;
}

function touchAll_(collection) {
  if (!_ctx || !collection) return;
  _ctx.dirty.all[collection] = true;
}

function touchRemove_(collection, id) {
  if (!_ctx || !collection || id == null || id === "") return;
  if (!_ctx.dirty.remove[collection]) _ctx.dirty.remove[collection] = {};
  _ctx.dirty.remove[collection][String(id)] = true;
  if (_ctx.dirty.upsert[collection]) delete _ctx.dirty.upsert[collection][String(id)];
}

function touchReplace_(collection) {
  if (!_ctx || !collection) return;
  _ctx.dirty.replace[collection] = true;
}

function invalidateSheet_(name) {
  if (!_ctx) return;
  delete _ctx.tables[name];
  delete _ctx.raw[name];
  if (name === "Transactions") _ctx.txState = null;
  _ctx.financeMaps = null;
}

function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    ensureHeader_(sheet, SHEETS[name]);
  });
  var leftover = ss.getSheetByName("Sheet1") || ss.getSheetByName("ชีต1");
  if (leftover && ss.getSheets().length > 1 && leftover.getLastRow() === 0) {
    ss.deleteSheet(leftover);
  }
  seedFinanceDefaults_();
  ensurePayrollSchema_();
  ensureWorkTypesMeta_();
  ensureSitesSchema_();
  if (sheetExists_("Transactions")) syncAutoTransactions_();
  var folders = ensurePhotoFolders_();
  PropertiesService.getScriptProperties().setProperty("PHOTO_FOLDER_ID", folders.root.getId());
  setMeta_("setupAt", new Date().toISOString());
  SpreadsheetApp.getActiveSpreadsheet().toast("สร้างชีตและโฟลเดอร์รูปเรียบร้อย", "ChangThai Workforce", 6);
  return { ok: true, folderId: folders.root.getId() };
}

function seedFinanceDefaults_() {
  var now = new Date().toISOString();
  if (!readSheetSafe_("Categories").length) {
    var storedCats = parseJson_(getMeta_("financeCategories"), []);
    if (Array.isArray(storedCats) && storedCats.length) {
      appendRows_("Categories", storedCats.map(function (c) {
        return [c.id, c.name, c.type, c.isSystem === true || String(c.isSystem) === "true", c.active !== false && String(c.active) !== "false", num_(c.sortOrder), c.createdAt || now];
      }));
    } else {
      appendRows_("Categories", [
        ["CAT-IN-01", "รับเงินงวดงาน", "income", true, true, 1, now],
        ["CAT-IN-02", "เงินมัดจำโครงการ", "income", false, true, 2, now],
        ["CAT-IN-03", "งานเพิ่ม (VO)", "income", true, true, 3, now],
        ["CAT-IN-04", "รับคืนเงินเบิก", "income", false, true, 4, now],
        ["CAT-IN-05", "รายรับอื่น", "income", false, true, 5, now],
        ["CAT-EX-01", "วัสดุก่อสร้าง", "expense", false, true, 1, now],
        ["CAT-EX-02", "ค่าแรงรายวัน / OT", "expense", true, true, 2, now],
        ["CAT-EX-03", "เงินเบิกรายคน", "expense", true, true, 3, now],
        ["CAT-EX-04", "จ่ายงวดทีมเหมา", "expense", true, true, 4, now],
        ["CAT-EX-05", "ค่าเครื่องจักร / ขนส่ง", "expense", false, true, 5, now],
        ["CAT-EX-06", "ค่าดำเนินการหน้างาน", "expense", false, true, 6, now],
        ["CAT-EX-07", "ค่าใช้จ่ายอื่น", "expense", false, true, 7, now],
        ["CAT-EX-08", "เงินเพิ่มพิเศษ", "expense", true, true, 8, now],
        ["CAT-EX-09", "จ่ายค่าแรง", "expense", true, true, 9, now]
      ]);
    }
  } else {
    ensureBonusCategory_();
    ensurePayrollCategory_();
  }
  if (!readSheetSafe_("Accounts").length) {
    var storedAcc = parseJson_(getMeta_("financeAccounts"), []);
    if (Array.isArray(storedAcc) && storedAcc.length) {
      appendRows_("Accounts", storedAcc.map(function (a) {
        return [a.id, a.name, a.type || "bank", num_(a.openingBalance), a.active !== false && String(a.active) !== "false", a.createdAt || now];
      }));
    } else {
      appendRows_("Accounts", [
        ["ACC-01", "โอนบัญชีบริษัท", "bank", 0, true, now],
        ["ACC-02", "เงินสดย่อยหน้างาน", "cash", 0, true, now],
        ["ACC-03", "พร้อมเพย์", "promptpay", 0, true, now],
        ["ACC-04", "เช็คธนาคาร", "cheque", 0, true, now]
      ]);
    }
  }
  persistFinanceListsMeta_();
}

function seedSampleData() {
  setupDatabase();
  beginRequest_();
  var workers = readSheet_("Workers");
  if (workers.length) {
    SpreadsheetApp.getActiveSpreadsheet().toast("มีข้อมูลคนงานอยู่แล้ว จึงไม่เขียนทับ", "ChangThai Workforce", 6);
    endRequest_();
    return { ok: true, skipped: true };
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var today = today_();
    var yesterday = addDays_(today, -1);
    var sites = [
      ["S-01", "บ้านพักอาศัย บางนา", "บางนา กรุงเทพฯ", "construction", "สมชาย ใจดี", 4800000, 44, addDays_(today, 86), 62, JSON.stringify(defaultPhases_(62)), new Date().toISOString()],
      ["S-02", "รีโนเวทอาคาร ลาดพร้าว", "ลาดพร้าว กรุงเทพฯ", "construction", "วิชัย มั่นคง", 2200000, 20, addDays_(today, 54), 48, JSON.stringify(defaultPhases_(48)), new Date().toISOString()],
      ["S-03", "โกดังสินค้า สมุทรปราการ", "บางพลี สมุทรปราการ", "construction", "ประเสริฐ แสงทอง", 6500000, 24, addDays_(today, 120), 37, JSON.stringify(defaultPhases_(37)), new Date().toISOString()],
      ["S-04", "งานรายวัน โครงการบางนา", "บางนา กรุงเทพฯ", "daily", "มานะ บุญมา", 960000, 22, addDays_(today, 40), 55, "[]", new Date().toISOString()],
      ["S-05", "งานเหมาโครงสร้าง ลาดพร้าว", "ลาดพร้าว กรุงเทพฯ", "contract", "อนุชา ศรีสุข", 1850000, 18, addDays_(today, 33), 66, "[]", new Date().toISOString()]
    ];
    appendRows_("Sites", sites);
    appendRows_("Teams", [
      ["T-01", "ทีมช่างไม้ บางนา", "S-01", "construction", "สมชาย ใจดี", 6],
      ["T-02", "ทีมโครงสร้าง ลาดพร้าว", "S-02", "construction", "วิชัย มั่นคง", 5],
      ["T-03", "ทีมก่อสร้าง โกดัง", "S-03", "construction", "ประเสริฐ แสงทอง", 6],
      ["T-04", "ทีมรายวัน บางนา", "S-04", "daily", "มานะ บุญมา", 5],
      ["T-05", "ทีมเหมาโครงสร้าง", "S-05", "contract", "อนุชา ศรีสุข", 5],
      ["T-06", "ทีมระบบไฟ/ประปา", "S-01", "construction", "ธนา พูนผล", 6]
    ]);
    var people = [
      ["W-001", "W-001", "สมชาย ใจดี", "โฟร์แมนช่างไม้", "T-01", 750, "0810000001", true, "global"],
      ["W-002", "W-002", "วิชัย รักงาน", "ช่างไม้", "T-01", 620, "0810000002", true],
      ["W-003", "W-003", "ประเสริฐ มั่นคง", "ช่างไม้", "T-01", 600, "", true],
      ["W-004", "W-004", "สุดา แสงทอง", "ผู้ช่วยช่าง", "T-01", 420, "", true],
      ["W-005", "W-005", "มานะ บุญมา", "ช่างไม้", "T-01", 580, "", true],
      ["W-006", "W-006", "กมล ศรีสุข", "กรรมกร", "T-01", 400, "", true],
      ["W-007", "W-007", "อนุชา วงศ์ใหญ่", "โฟร์แมนโครงสร้าง", "T-02", 780, "", true],
      ["W-008", "W-008", "นภา ทองดี", "ช่างเหล็ก", "T-02", 640, "", true],
      ["W-009", "W-009", "ปิยะ พูนผล", "ช่างปูน", "T-02", 600, "", true],
      ["W-010", "W-010", "วราภรณ์ ชูเกียรติ", "ผู้ช่วยช่าง", "T-02", 430, "", true],
      ["W-011", "W-011", "ศักดิ์ชัย สายชล", "ช่างเหล็ก", "T-02", 630, "", true],
      ["W-012", "W-012", "อรุณี อินทร์แก้ว", "โฟร์แมนก่อสร้าง", "T-03", 760, "", true],
      ["W-013", "W-013", "บุญมี คำมูล", "ช่างก่ออิฐ", "T-03", 560, "", true],
      ["W-014", "W-014", "จินตนา เพชรรัตน์", "ช่างฉาบ", "T-03", 540, "", true],
      ["W-015", "W-015", "ไพโรจน์ สุขสวัสดิ์", "ช่างปูน", "T-03", 590, "", true],
      ["W-016", "W-016", "มาลี นาคทอง", "กรรมกร", "T-03", 400, "", true],
      ["W-017", "W-017", "สุรชัย จันทร์เพ็ญ", "ช่างก่ออิฐ", "T-03", 550, "", true],
      ["W-018", "W-018", "รัตนา บุญเรือง", "โฟร์แมนรายวัน", "T-04", 700, "", true],
      ["W-019", "W-019", "เอกชัย ศิริวัฒน์", "กรรมกร", "T-04", 400, "", true],
      ["W-020", "W-020", "พรทิพย์ แก้วมณี", "ผู้ช่วยช่าง", "T-04", 420, "", true],
      ["W-021", "W-021", "ชัยวัฒน์ พงษ์ไพร", "ช่างสี", "T-04", 520, "", true],
      ["W-022", "W-022", "นงลักษณ์ รุ่งเรือง", "กรรมกร", "T-04", 400, "", true],
      ["W-023", "W-023", "ธีระ ทิพย์มณี", "หัวหน้าทีมเหมา", "T-05", 0, "", true],
      ["W-024", "W-024", "วันเพ็ญ สายทอง", "ช่างโครงสร้าง", "T-05", 0, "", true],
      ["W-025", "W-025", "อำนาจ ใจดี", "ช่างไม้แบบ", "T-05", 0, "", true],
      ["W-026", "W-026", "สุภาพร รักงาน", "กรรมกรเหมา", "T-05", 0, "", true],
      ["W-027", "W-027", "เกรียงไกร มั่นคง", "ช่างโครงสร้าง", "T-05", 0, "", true],
      ["W-028", "W-028", "พิมพ์ใจ แสงทอง", "โฟร์แมนระบบ", "T-06", 740, "", true],
      ["W-029", "W-029", "ณรงค์ บุญมา", "ช่างไฟ", "T-06", 650, "", true],
      ["W-030", "W-030", "ศิริพร ศรีสุข", "ช่างประปา", "T-06", 620, "", true],
      ["W-031", "W-031", "ประยุทธ วงศ์ใหญ่", "ผู้ช่วยช่างไฟ", "T-06", 450, "", true],
      ["W-032", "W-032", "กาญจนา ทองดี", "ช่างแอร์", "T-06", 600, "", true],
      ["W-033", "W-033", "สมศักดิ์ พูนผล", "ช่างไฟ", "T-06", 640, "", true]
    ];
    people = people.map(function (row) {
      while (row.length < 9) row.push("global");
      return row;
    });
    appendRows_("Workers", people);
    var att = [];
    people.forEach(function (p, idx) {
      [yesterday, today].forEach(function (date, di) {
        var status = (idx + di) % 11 === 0 ? "absent" : (idx + di) % 7 === 0 ? "half" : "present";
        var ot = status === "absent" ? 0 : (idx % 5 === 0 ? 1 : 0);
        att.push(["A-" + date + "-" + p[0], date, p[0], p[4], status, ot, wageOf_(p[5], status, ot, { otRule: p[8] || "global" }), new Date().toISOString()]);
      });
    });
    appendRows_("Attendance", att);
    appendRows_("Contracts", [
      ["C-01", "S-05", "เหมาโครงสร้างอาคาร ลาดพร้าว", "T-05", 1850000, 5, 555000, addDays_(today, 33), 66, "active"],
      ["C-02", "S-02", "เหมางานฉาบและฝ้า ชั้น 2-3", "T-02", 420000, 5, 126000, addDays_(today, 21), 40, "active"]
    ]);
    appendRows_("Milestones", [
      ["M-01", "C-01", "งวด 1 งานฐานรากและเสา", 555000, addDays_(today, -20), "paid", addDays_(today, -18)],
      ["M-02", "C-01", "งวด 2 คานและพื้นชั้น 1", 740000, addDays_(today, 8), "pending", ""],
      ["M-03", "C-01", "งวด 3 ส่งมอบโครงสร้าง", 555000, addDays_(today, 33), "pending", ""],
      ["M-04", "C-02", "งวด 1 เตรียมผิวและฉาบหยาบ", 126000, addDays_(today, -6), "paid", addDays_(today, -5)],
      ["M-05", "C-02", "งวด 2 ฉาบละเอียดและฝ้า", 168000, addDays_(today, 10), "pending", ""],
      ["M-06", "C-02", "งวด 3 ส่งมอบงาน", 126000, addDays_(today, 21), "pending", ""]
    ]);
    appendRows_("Variations", [
      ["V-01", "C-01", "add", "เพิ่มคานคอดินโซนหลังบ้าน", 48000, addDays_(today, -9), "เจ้าของงานขอเพิ่มตามแบบปรับปรุง"]
    ]);
    appendRows_("ProgressLogs", [
      ["P-01", "S-01", "T-01", "", yesterday, 62, "ติดตั้งโครงหลังคาฝั่งทิศเหนือเสร็จ", "[]", "[]", yesterday + "T16:40:00"],
      ["P-02", "S-05", "T-05", "C-01", today, 66, "ผูกเหล็กพื้นชั้น 1 โซนกลาง", "[]", "[]", today + "T14:10:00"]
    ]);
    appendRows_("Advances", [
      ["ADV-01", "W-002", "wage", 1000, "เบิกค่าเดินทางกลับบ้าน", "", "", "pending", "", today + "T08:15:00", today + "T08:15:00"],
      ["ADV-02", "W-019", "emergency", 500, "ค่ายาลูก", "", "", "pending", "", today + "T09:02:00", today + "T09:02:00"],
      ["ADV-03", "W-029", "wage", 2000, "เบิกล่วงหน้าค่าแรงรอบนี้", "", "", "approved", "", yesterday + "T15:40:00", yesterday + "T18:10:00"]
    ]);
    setMeta_("nextWorkerSeq", "34");
    setMeta_("nextDailyPlanSeq", "8");
    setMeta_("confirmations", JSON.stringify({}));
    appendRows_("DailyPlans", [
      ["PL-001", yesterday, "S-01", "T-01", "โครงสร้าง ค.ส.ล.", "08:00–17:00", "ติดตั้งเชิงชายและไม้แปฝั่งทิศเหนือ", "ปิดงานเชิงชายให้ครบแนว", 6, "ไม้แป ตะปู บันได", "done", "", yesterday + "T07:40:00", yesterday + "T16:50:00"],
      ["PL-002", yesterday, "S-02", "T-02", "ก่ออิฐ/ฉาบปูน", "08:00–17:00", "ฉาบผนังชั้น 2 ฝั่งลิฟต์", "ฉาบให้ได้ 80%", 5, "ปูนฉาบ เกรียง", "done", "", yesterday + "T07:45:00", yesterday + "T17:05:00"],
      ["PL-003", today, "S-01", "T-01", "โครงสร้าง ค.ส.ล.", "08:00–17:00", "เก็บงานโครงหลังคาและเชิงชาย", "ปิดแนวเชิงชายฝั่งทิศใต้", 6, "ไม้เชิงชาย สกรู", "doing", "", today + "T07:30:00", today + "T09:10:00"],
      ["PL-004", today, "S-01", "T-06", "ระบบไฟ/ประปา", "08:00–17:00", "เดินท่อร้อยสายไฟชั้น 1", "เดินท่อโซนห้องนอนให้ครบ", 6, "ท่อ PVC ข้อต่อ", "planned", "", today + "T07:35:00", today + "T07:35:00"],
      ["PL-005", today, "S-02", "T-02", "ก่ออิฐ/ฉาบปูน", "08:00–17:00", "ฉาบละเอียดผนังชั้น 2", "ฉาบห้องประชุมให้เสร็จ", 5, "ปูนฉาบละเอียด", "delayed", "รอวัสดุปูนฉาบเข้าไซต์ช่วงบ่าย", today + "T07:40:00", today + "T10:20:00"],
      ["PL-006", today, "S-04", "T-04", "", "08:00–17:00", "ขนอิฐมวลเบาและเก็บเศษวัสดุ", "ขนให้ครบ 800 ก้อน", 5, "รถเข็น ถุงมือ", "doing", "", today + "T07:50:00", today + "T08:40:00"],
      ["PL-007", today, "S-05", "T-05", "", "08:00–17:00", "ผูกเหล็กพื้นชั้น 1 โซนกลาง", "ผูกเหล็กให้ครบก่อนเทพื้น", 5, "เหล็กเส้น ลวดผูก", "planned", "", today + "T07:55:00", today + "T07:55:00"]
    ]);
    syncAutoTransactions_();
    SpreadsheetApp.getActiveSpreadsheet().toast("ใส่ข้อมูลตัวอย่างแล้ว", "ChangThai Workforce", 6);
    return { ok: true };
  } finally {
    lock.releaseLock();
    endRequest_();
  }
}

function repairDuplicateWorkerIds() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = sheet_("Workers");
    var values = sheet.getDataRange().getValues();
    var used = {};
    var max = 0;
    var seen = {};
    var changes = [];
    var i;
    for (i = 1; i < values.length; i++) {
      var id = String(values[i][0] || "");
      var code = String(values[i][1] || id);
      var n = Math.max(workerSeq_(id), workerSeq_(code));
      if (n > max) max = n;
      if (id) used[id] = true;
      if (code) used[code] = true;
    }
    for (i = 1; i < values.length; i++) {
      var currentId = String(values[i][0] || "");
      var currentCode = String(values[i][1] || currentId);
      var name = String(values[i][2] || "");
      var key = currentId || currentCode;
      if (!key) {
        max += 1;
        var fresh = formatWorkerCode_(max);
        while (used[fresh]) {
          max += 1;
          fresh = formatWorkerCode_(max);
        }
        sheet.getRange(i + 1, 1).setValue(fresh);
        sheet.getRange(i + 1, 2).setValue(fresh);
        used[fresh] = true;
        changes.push("แถว " + (i + 1) + " (" + name + ") ไม่มีรหัส จึงตั้งเป็น " + fresh);
        continue;
      }
      if (!seen[key]) {
        seen[key] = { row: i + 1, name: name };
        if (currentId !== currentCode) {
          sheet.getRange(i + 1, 2).setValue(currentId);
          changes.push("แถว " + (i + 1) + " ปรับ code ให้ตรงกับ id " + currentId);
        }
        continue;
      }
      max += 1;
      var next = formatWorkerCode_(max);
      while (used[next]) {
        max += 1;
        next = formatWorkerCode_(max);
      }
      sheet.getRange(i + 1, 1).setValue(next);
      sheet.getRange(i + 1, 2).setValue(next);
      used[next] = true;
      changes.push("แถว " + (i + 1) + " (" + name + ") รหัสซ้ำ " + key + " → " + next + " (เก็บบันทึกเช็กชื่อ/เบิกของรหัสเดิมไว้กับแถวแรก เพราะแยกไม่ได้โดยไม่คลุมเครือ)");
    }
    setMeta_("nextWorkerSeq", String(max + 1));
    Logger.log("repairDuplicateWorkerIds: " + (changes.length ? changes.join(" | ") : "ไม่พบรหัสซ้ำ"));
    SpreadsheetApp.getActiveSpreadsheet().toast(changes.length ? ("ซ่อมรหัสคนงานแล้ว " + changes.length + " รายการ") : "ไม่พบรหัสคนงานซ้ำ", "ChangThai Workforce", 8);
    return { ok: true, changes: changes };
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  return handleRequest_(e && e.parameter ? e.parameter : {});
}

function doPost(e) {
  var payload = {};
  try {
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }
  } catch (err) {
    return json_({ ok: false, error: "อ่านข้อมูลคำขอไม่สำเร็จ" });
  }
  return handleRequest_(payload);
}

function handleRequest_(req) {
  try {
    checkToken_(req);
    var action = req.action || "ping";
    if (action === "ping") {
      return json_({ ok: true, mode: "live", message: "เชื่อมต่อ Google Sheets สำเร็จ", time: new Date().toISOString() });
    }
    beginRequest_();
    ensurePayrollSchema_();
    ensureWorkTypesMeta_();
    ensureSitesSchema_();
    if (action === "getAllData") {
      var readLock = LockService.getScriptLock();
      readLock.waitLock(30000);
      var all;
      try {
        if (financeCashflowNeedsSync_()) syncAutoTransactions_();
        all = getAllData_();
      } finally {
        readLock.releaseLock();
      }
      endRequest_();
      return json_({ ok: true, data: all });
    }
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    var result;
    var patch;
    var fullData = null;
    try {
      var clientId = String(req.clientId || "").trim();
      var cachedIdem = clientId ? readIdempotency_(clientId) : null;
      if (cachedIdem && cachedIdem.result) {
        result = cachedIdem.result;
        touchResultIds_(action, result);
      } else {
        result = dispatchWrite_(action, req);
        if (clientId) writeIdempotency_(clientId, result);
      }
      flushTransactions_();
      patch = buildPatch_(action, result);
      if (req.full === true || req.full === "true") {
        fullData = getAllData_();
      }
    } finally {
      lock.releaseLock();
    }
    var out = { ok: true, mode: "delta", action: action, result: result, patch: patch };
    if (fullData) out.data = fullData;
    endRequest_();
    return json_(out);
  } catch (err) {
    endRequest_();
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function dispatchWrite_(action, req) {
  if (action === "addSite") return addSite_(req);
  if (action === "addContract") return addContract_(req);
  if (action === "addWorker") return addWorker_(req);
  if (action === "bulkAddWorkers") return bulkAddWorkers_(req);
  if (action === "updateWorker") return updateWorker_(req);
  if (action === "saveAttendanceBatch") return saveAttendanceBatch_(req);
  if (action === "addTeamLog") return addTeamLog_(req);
  if (action === "addProgressLog") return addProgressLog_(req);
  if (action === "updateSitePhase") return updateSitePhase_(req);
  if (action === "updateSitePhases" || action === "saveSite") return updateSitePhases_(req);
  if (action === "addSitePhase") return addSitePhase_(req);
  if (action === "deleteSitePhase") return deleteSitePhase_(req);
  if (action === "addAdvance") return addAdvance_(req);
  if (action === "updateAdvanceStatus") return updateAdvanceStatus_(req);
  if (action === "batchApproveAdvances") return batchApproveAdvances_();
  if (action === "toggleMilestone") return toggleMilestone_(req);
  if (action === "addVariation") return addVariation_(req);
  if (action === "saveTransaction") return saveTransaction_(req);
  if (action === "updateTransaction") return updateTransaction_(req);
  if (action === "updateTransactionStatus") return updateTransactionStatus_(req);
  if (action === "deleteTransaction") return deleteTransaction_(req);
  if (action === "saveCategory") return saveCategory_(req);
  if (action === "toggleCategoryActive") return toggleCategoryActive_(req);
  if (action === "deleteCategory") return deleteCategory_(req);
  if (action === "saveAccount") return saveAccount_(req);
  if (action === "deleteAccount") return deleteAccount_(req);
  if (action === "syncAutoTransactions") return syncAutoTransactions_();
  if (action === "saveDailyPlan") return saveDailyPlan_(req);
  if (action === "updateDailyPlanStatus") return updateDailyPlanStatus_(req);
  if (action === "deleteDailyPlan") return deleteDailyPlan_(req);
  if (action === "copyDailyPlans") return copyDailyPlans_(req);
  if (action === "saveOtSettings") return saveOtSettings_(req);
  if (action === "saveWorkType") return saveWorkType_(req);
  if (action === "saveWorkerRatesBatch") return saveWorkerRatesBatch_(req);
  if (action === "saveBonusesBatch") return saveBonusesBatch_(req);
  if (action === "deleteBonus") return deleteBonus_(req);
  if (action === "savePayrollPayout") return savePayrollPayout_(req);
  if (action === "voidPayrollPayout") return voidPayrollPayout_(req);
  if (action === "updateSite" || action === "saveSiteDetails") return updateSite_(req);
  if (action === "deleteSite") return deleteSite_(req);
  if (action === "deleteWorker") return deleteWorker_(req);
  if (action === "updateWorkType") return updateWorkType_(req);
  if (action === "deleteWorkType") return deleteWorkType_(req);
  if (action === "updateTeam") return updateTeam_(req);
  if (action === "deleteTeam") return deleteTeam_(req);
  if (action === "deleteAttendance") return deleteAttendance_(req);
  if (action === "updateTeamLog") return updateTeamLog_(req);
  if (action === "deleteTeamLog") return deleteTeamLog_(req);
  if (action === "updateProgressLog") return updateProgressLog_(req);
  if (action === "deleteProgressLog") return deleteProgressLog_(req);
  if (action === "updateContract") return updateContract_(req);
  if (action === "deleteContract") return deleteContract_(req);
  if (action === "updateMilestone") return updateMilestone_(req);
  if (action === "deleteMilestone") return deleteMilestone_(req);
  if (action === "updateVariation") return updateVariation_(req);
  if (action === "deleteVariation") return deleteVariation_(req);
  if (action === "updateAdvance") return updateAdvance_(req);
  if (action === "deleteAdvance") return deleteAdvance_(req);
  if (action === "updateBonus") return updateBonus_(req);
  throw new Error("ไม่รู้จักคำสั่ง " + action);
}

function cloneRow_(r) {
  var o = {};
  Object.keys(r || {}).forEach(function (k) { o[k] = r[k]; });
  return o;
}

function mapSite_(r) {
  r = cloneRow_(r);
  r.budget = num_(r.budget);
  r.headcount = num_(r.headcount);
  r.progress = num_(r.progress);
  r.phases = normalizePhases_(r.phasesJson, r.type, r.progress);
  r.status = r.status === "completed" ? "completed" : "active";
  delete r.phasesJson;
  return r;
}

function mapTeam_(r) {
  r = cloneRow_(r);
  r.headcount = num_(r.headcount);
  return r;
}

function mapWorker_(r) {
  r = cloneRow_(r);
  r.dailyRate = num_(r.dailyRate);
  r.active = String(r.active) !== "false";
  r.otRule = r.otRule ? String(r.otRule) : "global";
  return r;
}

function mapBonus_(r) {
  return {
    id: r.id,
    date: dateOnly_(r.date),
    workerId: r.workerId,
    siteId: r.siteId || "",
    category: r.category || "other",
    amount: num_(r.amount),
    reason: r.reason || "",
    createdAt: r.createdAt || ""
  };
}

function mapPayrollPayout_(r) {
  var items = parseJson_(r.itemsJson, []);
  if (!Array.isArray(items)) items = [];
  return {
    id: r.id,
    paidAt: dateOnly_(r.paidAt),
    periodStart: dateOnly_(r.periodStart),
    periodEnd: dateOnly_(r.periodEnd),
    accountId: r.accountId || "ACC-02",
    note: r.note || "",
    slipPhoto: r.slipUrl || "",
    slipUrl: r.slipUrl || "",
    slipId: r.slipId || "",
    status: r.status === "voided" ? "voided" : "paid",
    totalAmount: num_(r.totalAmount),
    workerCount: num_(r.workerCount) || items.length,
    items: items,
    createdAt: r.createdAt || "",
    updatedAt: r.updatedAt || "",
    voidedAt: r.voidedAt || ""
  };
}

function mapAttendance_(r) {
  r = cloneRow_(r);
  r.otHours = num_(r.otHours);
  r.wage = num_(r.wage);
  r.date = dateOnly_(r.date);
  return r;
}

function mapContract_(r) {
  r = cloneRow_(r);
  r.totalValue = num_(r.totalValue);
  r.retentionPct = num_(r.retentionPct);
  r.paidAmount = num_(r.paidAmount);
  r.progress = num_(r.progress);
  r.dueDate = dateOnly_(r.dueDate);
  return r;
}

function mapMilestone_(r) {
  r = cloneRow_(r);
  r.amount = num_(r.amount);
  r.dueDate = dateOnly_(r.dueDate);
  r.paidAt = dateOnly_(r.paidAt);
  return r;
}

function mapVariation_(r) {
  r = cloneRow_(r);
  r.amount = num_(r.amount);
  r.date = dateOnly_(r.date);
  return r;
}

function mapAdvance_(r) {
  return {
    id: r.id,
    workerId: r.workerId,
    type: r.type,
    amount: num_(r.amount),
    note: r.note,
    slipPhoto: r.slipUrl || "",
    slipId: r.slipId || "",
    status: r.status,
    overrideNote: r.overrideNote || "",
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  };
}

function mapTeamLog_(r) {
  return {
    id: r.id,
    date: r.date,
    teamId: r.teamId,
    output: r.output,
    photos: parseJson_(r.photoUrls, []),
    photoIds: parseJson_(r.photoIds, []),
    createdAt: r.createdAt
  };
}

function mapTransaction_(r) {
  r = cloneRow_(r);
  r.amount = num_(r.amount);
  r.date = dateOnly_(r.date);
  return r;
}

function mapCategory_(r) {
  r = cloneRow_(r);
  r.isSystem = String(r.isSystem) === "true" || r.isSystem === true;
  r.active = String(r.active) !== "false";
  r.sortOrder = num_(r.sortOrder);
  return r;
}

function mapAccount_(r) {
  r = cloneRow_(r);
  r.openingBalance = num_(r.openingBalance);
  r.active = String(r.active) !== "false";
  return r;
}

function mappedCollection_(collection) {
  var sheetName = COLLECTION_SHEETS[collection];
  if (!sheetName) return [];
  var rows = collection === "transactions" || collection === "categories" || collection === "accounts" || collection === "dailyPlans" || collection === "bonuses" || collection === "payrollPayouts"
    ? readSheetSafe_(sheetName)
    : readSheet_(sheetName);
  if (collection === "sites") return rows.map(mapSite_);
  if (collection === "teams") return rows.map(mapTeam_);
  if (collection === "workers") return rows.map(mapWorker_);
  if (collection === "attendance") return rows.map(mapAttendance_);
  if (collection === "contracts") return rows.map(mapContract_);
  if (collection === "milestones") return rows.map(mapMilestone_);
  if (collection === "variations") return rows.map(mapVariation_);
  if (collection === "progressLogs") return rows.map(mapLog_);
  if (collection === "advances") return rows.map(mapAdvance_);
  if (collection === "teamLogs") return rows.map(mapTeamLog_);
  if (collection === "transactions") return rows.map(mapTransaction_);
  if (collection === "categories") return rows.map(mapCategory_);
  if (collection === "accounts") return rows.map(mapAccount_);
  if (collection === "dailyPlans") return rows.map(mapDailyPlan_);
  if (collection === "bonuses") return rows.map(mapBonus_);
  if (collection === "payrollPayouts") return rows.map(mapPayrollPayout_);
  return rows;
}

function getAllData_() {
  return {
    version: 2,
    sites: mappedCollection_("sites"),
    teams: mappedCollection_("teams"),
    workers: mappedCollection_("workers"),
    attendance: mappedCollection_("attendance"),
    contracts: mappedCollection_("contracts"),
    milestones: mappedCollection_("milestones"),
    variations: mappedCollection_("variations"),
    progressLogs: mappedCollection_("progressLogs"),
    advances: mappedCollection_("advances"),
    teamLogs: mappedCollection_("teamLogs"),
    transactions: mappedCollection_("transactions"),
    categories: loadFinanceCategories_(),
    accounts: loadFinanceAccounts_(),
    dailyPlans: mappedCollection_("dailyPlans"),
    bonuses: mappedCollection_("bonuses"),
    payrollPayouts: mappedCollection_("payrollPayouts"),
    otSettings: getOtSettings_(),
    workTypes: getWorkTypes_(),
    confirmations: parseJson_(getMeta_("confirmations"), {}),
    nextWorkerSeq: num_(getMeta_("nextWorkerSeq") || 1)
  };
}

function buildPatch_(action, result) {
  var patch = { upsert: {}, remove: {} };
  var collections = Object.keys(COLLECTION_SHEETS);
  var i;
  if (_ctx && _ctx.txState) {
    Object.keys(_ctx.txState.upsertedIds || {}).forEach(function (id) { touch_("transactions", id); });
    Object.keys(_ctx.txState.removedIds || {}).forEach(function (id) { touchRemove_("transactions", id); });
  }
  if (action === "syncAutoTransactions") touchReplace_("transactions");
  if (action === "addWorker" || action === "bulkAddWorkers" || action === "updateWorker") {
    if (_ctx) _ctx.includeNextWorkerSeq = true;
  }
  for (i = 0; i < collections.length; i++) {
    var key = collections[i];
    var mapped = null;
    if (_ctx && _ctx.dirty.replace[key]) {
      mapped = mappedCollection_(key);
      patch.replace = patch.replace || {};
      patch.replace[key] = mapped;
      patch.upsert[key] = mapped;
      continue;
    }
    if (_ctx && _ctx.dirty.all[key]) {
      patch.upsert[key] = mappedCollection_(key);
    } else if (_ctx && _ctx.dirty.upsert[key]) {
      mapped = mappedCollection_(key);
      var wanted = _ctx.dirty.upsert[key];
      patch.upsert[key] = mapped.filter(function (row) { return wanted[String(row.id)]; });
    }
    if (_ctx && _ctx.dirty.remove[key]) {
      patch.remove[key] = Object.keys(_ctx.dirty.remove[key]);
    }
  }
  if (_ctx && _ctx.includeNextWorkerSeq) patch.nextWorkerSeq = num_(getMeta_("nextWorkerSeq") || 1);
  if (_ctx && _ctx.includeConfirmations) patch.confirmations = parseJson_(getMeta_("confirmations"), {});
  if (_ctx && _ctx.includeOtSettings) patch.otSettings = getOtSettings_();
  if (_ctx && _ctx.includeWorkTypes) patch.workTypes = getWorkTypes_();
  if (result && result.plan && result.plan.id) {
    patch.upsert.dailyPlans = patch.upsert.dailyPlans || [];
    var hasPlan = patch.upsert.dailyPlans.some(function (p) { return String(p.id) === String(result.plan.id); });
    if (!hasPlan) patch.upsert.dailyPlans.push(result.plan);
  }
  return patch;
}

function findRowIndexById_(sheetName, id) {
  if (!id) return -1;
  var values = sheetValues_(sheetName);
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) return i;
  }
  return -1;
}

function readIdempotency_(clientId) {
  if (!clientId) return null;
  return parseJson_(getMeta_("idem:" + clientId), null);
}

function writeIdempotency_(clientId, result) {
  if (!clientId) return;
  setMeta_("idem:" + clientId, JSON.stringify({ result: result, at: new Date().toISOString() }));
}

function touchResultIds_(action, result) {
  result = result || {};
  if (result.id) {
    if (action === "addProgressLog") touch_("progressLogs", result.id);
    if (action === "addTeamLog") touch_("teamLogs", result.id);
    if (action === "addAdvance" || action === "updateAdvanceStatus" || action === "updateAdvance") touch_("advances", result.id);
    if (action === "addVariation" || action === "updateVariation") touch_("variations", result.id);
    if (action === "saveTransaction" || action === "updateTransaction" || action === "updateTransactionStatus") touch_("transactions", result.id);
    if (action === "saveCategory" || action === "toggleCategoryActive") touch_("categories", result.id);
    if (action === "saveAccount") touch_("accounts", result.id);
    if (action === "deleteCategory") touchRemove_("categories", result.id);
    if (action === "deleteAccount") touchRemove_("accounts", result.id);
    if (action === "toggleMilestone" || action === "updateMilestone") touch_("milestones", result.id);
    if (action === "updateTeamLog") touch_("teamLogs", result.id);
    if (action === "updateProgressLog") touch_("progressLogs", result.id);
    if (action === "updateBonus") touch_("bonuses", result.id);
    if (action === "updateTeam") touch_("teams", result.id);
    if (action === "updateContract") touch_("contracts", result.id);
    if (action === "updateSite" || action === "saveSiteDetails") touch_("sites", result.id || result.siteId);
    if (action === "deleteBonus" || action === "deleteDailyPlan" || action === "deleteTransaction") {
      /* already removed */
    }
  }
  if (result.siteId) touch_("sites", result.siteId);
  if (result.teamId) touch_("teams", result.teamId);
  if (result.workerId) touch_("workers", result.workerId);
  if (result.contractId) touch_("contracts", result.contractId);
  if (result.plan && result.plan.id) touch_("dailyPlans", result.plan.id);
  if (result.contract && result.contract.id) touch_("contracts", result.contract.id);
  (result.ids || []).forEach(function (id) {
    if (action === "saveBonusesBatch") touch_("bonuses", id);
  });
  if (result.payout && result.payout.id) touch_("payrollPayouts", result.payout.id);
  if ((action === "savePayrollPayout" || action === "voidPayrollPayout") && result.id) touch_("payrollPayouts", result.id);
  (result.workerIds || []).forEach(function (id) { touch_("workers", id); });
}

function preferredId_(req, prefix) {
  var id = String((req && (req.id || req.clientRecordId)) || "").trim();
  return id || uid_(prefix);
}

function addSite_(req) {
  var existingSiteId = String(req.id || req.siteId || "").trim();
  if (existingSiteId && findRowIndexById_("Sites", existingSiteId) >= 0) {
    var existingTeam = "";
    readSheet_("Teams").forEach(function (t) {
      if (String(t.siteId) === existingSiteId) existingTeam = t.id;
    });
    return { siteId: existingSiteId, teamId: existingTeam, contract: null, duplicate: true };
  }
  var siteId = existingSiteId || uid_("S");
  var teamId = String(req.teamRecordId || "").trim() || uid_("T");
  var type = resolveWorkTypeId_(req.type || "construction");
  var phases = usesConstructionPhases_(type) ? defaultPhases_(0) : [];
  appendRows_("Sites", [[
    siteId, req.name, req.location || "", type, req.foreman || "", num_(req.budget), num_(req.headcount),
    req.dueDate || "", 0, JSON.stringify(phases), new Date().toISOString(), req.status === "completed" ? "completed" : "active"
  ]]);
  appendRows_("Teams", [[teamId, req.teamName || ("ทีม" + req.name), siteId, type, req.foreman || "", num_(req.headcount)]]);
  touch_("sites", siteId);
  touch_("teams", teamId);
  var contract = null;
  if (type === "contract") {
    contract = addContract_({
      id: req.contractId,
      siteId: siteId,
      title: req.name,
      teamId: teamId,
      totalValue: req.budget,
      dueDate: req.dueDate,
      milestoneIds: req.milestoneIds
    });
  }
  return { siteId: siteId, teamId: teamId, contract: contract };
}

function addContract_(req) {
  var id = String(req.id || "").trim() || uid_("C");
  if (findRowIndexById_("Contracts", id) >= 0) return { id: id, duplicate: true };
  var total = num_(req.totalValue);
  appendRows_("Contracts", [[id, req.siteId, req.title, req.teamId, total, 5, 0, req.dueDate || "", 0, "active"]]);
  var parts = [0.3, 0.4, 0.3];
  var names = ["งวด 1 เริ่มงาน", "งวด 2 งานกลางทาง", "งวด 3 ส่งมอบ"];
  var milestoneRows = names.map(function (name, i) {
    var mid = (req.milestoneIds && req.milestoneIds[i]) ? String(req.milestoneIds[i]) : uid_("M");
    return [mid, id, name, Math.round(total * parts[i]), req.dueDate || "", "pending", ""];
  });
  appendRows_("Milestones", milestoneRows);
  touch_("contracts", id);
  milestoneRows.forEach(function (row) { touch_("milestones", row[0]); });
  return { id: id };
}

function addWorker_(req) {
  var requested = String(req.id || req.code || "").trim();
  if (requested && findRowIndexById_("Workers", requested) >= 0) {
    return { workerId: requested, duplicate: true };
  }
  var code = requested || nextWorkerCode_();
  appendRows_("Workers", [[code, code, req.name, req.role || "กรรมกร", req.teamId || "", num_(req.dailyRate), req.phone || "", true, req.otRule || "global"]]);
  recountTeam_(req.teamId);
  touch_("workers", code);
  if (req.teamId) touch_("teams", req.teamId);
  if (_ctx) _ctx.includeNextWorkerSeq = true;
  return { workerId: code };
}

function bulkAddWorkers_(req) {
  var rows = [];
  var codes = [];
  (req.workers || []).forEach(function (w) {
    if (!w || !w.name) return;
    var requested = String(w.id || w.code || "").trim();
    if (requested && findRowIndexById_("Workers", requested) >= 0) {
      codes.push(requested);
      return;
    }
    var code = requested || nextWorkerCode_(true);
    codes.push(code);
    rows.push([code, code, w.name, w.role || "กรรมกร", req.teamId || "", num_(w.dailyRate), w.phone || "", true, w.otRule || "global"]);
  });
  if (rows.length) appendRows_("Workers", rows);
  if (codes.length) setMeta_("nextWorkerSeq", String(workerSeq_(codes[codes.length - 1]) + 1));
  recountTeam_(req.teamId);
  codes.forEach(function (code) { touch_("workers", code); });
  if (req.teamId) touch_("teams", req.teamId);
  if (_ctx) _ctx.includeNextWorkerSeq = true;
  return { count: rows.length };
}

function updateWorker_(req) {
  var values = sheetValues_("Workers");
  var matches = [];
  var i;
  for (i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id) || String(values[i][1]) === String(req.id)) matches.push(i);
  }
  if (!matches.length) throw new Error("ไม่พบคนงาน");
  var rowIndex = matches[0];
  if (matches.length > 1) {
    var lookupName = req.currentName || req.name;
    var named = matches.filter(function (idx) { return lookupName && String(values[idx][2]) === String(lookupName); });
    if (named.length === 1) rowIndex = named[0];
    else throw new Error("พบรหัสคนงานซ้ำ กรุณารัน repairDuplicateWorkerIds ก่อนบันทึก");
  }
  var oldTeam = values[rowIndex][4];
  var rowValues = values[rowIndex].slice();
  while (rowValues.length < SHEETS.Workers.length) rowValues.push("");
  if (req.name && (req.rename || req.fullEdit || req.name)) rowValues[2] = req.name;
  if (req.code != null && String(req.code).trim()) {
    var nextCode = String(req.code).trim();
    var clash = false;
    for (var c = 1; c < values.length; c++) {
      if (c === rowIndex) continue;
      if (String(values[c][0]) === nextCode || String(values[c][1]) === nextCode) clash = true;
    }
    if (clash) throw new Error("รหัสคนงานนี้ถูกใช้แล้ว");
    rowValues[1] = nextCode;
  }
  if (req.role != null && String(req.role).trim()) rowValues[3] = String(req.role).trim();
  if (req.teamId != null) rowValues[4] = req.teamId;
  if (req.dailyRate != null) rowValues[5] = num_(req.dailyRate);
  if (req.phone != null) rowValues[6] = req.phone;
  if (req.active != null) rowValues[7] = req.active !== false && req.active !== "false";
  if (req.otRule != null) rowValues[8] = req.otRule || "global";
  writeRow_("Workers", rowIndex + 1, rowValues);
  if (req.dailyRate != null || req.otRule != null) recomputeAttendanceWages_([String(values[rowIndex][0] || req.id)]);
  recountTeam_(oldTeam);
  if (req.teamId) recountTeam_(req.teamId);
  touch_("workers", values[rowIndex][0] || req.id);
  if (oldTeam) touch_("teams", oldTeam);
  if (req.teamId) touch_("teams", req.teamId);
  if (_ctx) _ctx.includeNextWorkerSeq = true;
  return { id: req.id, row: rowIndex + 1 };
}

function saveAttendanceBatch_(req) {
  var date = dateOnly_(req.date || today_());
  var values = sheetValues_("Attendance");
  var index = {};
  for (var i = 1; i < values.length; i++) {
    index[dateOnly_(values[i][1]) + "|" + values[i][2]] = i + 1;
  }
  var workers = {};
  readSheet_("Workers").forEach(function (w) { workers[w.id] = mapWorker_(w); });
  var settings = getOtSettings_();
  var inserts = [];
  var savedIds = [];
  (req.records || []).forEach(function (rec) {
    var worker = workers[rec.workerId] || {};
    var status = rec.status || "present";
    var ot = status === "absent" ? 0 : num_(rec.otHours);
    var wage = wageOf_(worker.dailyRate, status, ot, worker, settings);
    var key = date + "|" + rec.workerId;
    var existingId = valuesRowId_(index[key], values);
    var rowId = existingId || uid_("A");
    var row = [rowId, date, rec.workerId, rec.teamId || worker.teamId || "", status, ot, wage, new Date().toISOString()];
    savedIds.push(rowId);
    if (index[key]) writeRow_("Attendance", index[key], row);
    else inserts.push(row);
  });
  if (inserts.length) appendRows_("Attendance", inserts);
  if (req.confirmTeamId) {
    var conf = parseJson_(getMeta_("confirmations"), {});
    conf[date + "|" + req.confirmTeamId] = true;
    setMeta_("confirmations", JSON.stringify(conf));
    if (_ctx) _ctx.includeConfirmations = true;
  }
  savedIds.forEach(function (id) { touch_("attendance", id); });
  syncWageTransactionsForDate_(date);
  return { saved: (req.records || []).length };
}

function addTeamLog_(req) {
  var existingId = String(req.id || "").trim();
  if (existingId && findRowIndexById_("TeamLogs", existingId) >= 0) return { id: existingId, duplicate: true };
  var saved = savePhotos_(req.photos || [], "Progress");
  var id = existingId || uid_("TL");
  appendRows_("TeamLogs", [[id, req.date || today_(), req.teamId, req.output || "", JSON.stringify(saved.urls), JSON.stringify(saved.ids), new Date().toISOString()]]);
  touch_("teamLogs", id);
  return { id: id };
}

function addProgressLog_(req) {
  var existingId = String(req.id || "").trim();
  if (existingId && findRowIndexById_("ProgressLogs", existingId) >= 0) {
    return { id: existingId, photos: [], duplicate: true };
  }
  var saved = savePhotos_(req.photos || [], "Progress");
  var id = existingId || uid_("P");
  appendRows_("ProgressLogs", [[
    id, req.siteId || "", req.teamId || "", req.contractId || "", req.date || today_(),
    num_(req.percent), req.note || "", JSON.stringify(saved.urls), JSON.stringify(saved.ids), new Date().toISOString()
  ]]);
  touch_("progressLogs", id);
  if (req.siteId && req.percent != null) updateSiteField_(req.siteId, "progress", num_(req.percent));
  if (req.siteId && req.phaseName) updateSitePhase_({ siteId: req.siteId, phaseName: req.phaseName, progress: req.phaseProgress });
  if (req.contractId && req.percent != null) updateContractField_(req.contractId, "progress", num_(req.percent));
  if (req.siteId) touch_("sites", req.siteId);
  if (req.contractId) touch_("contracts", req.contractId);
  return { id: id, photos: saved.urls };
}

function updateSitePhase_(req) {
  var site = findSiteRow_(req.siteId);
  var phases = normalizePhases_(site.values[9], site.values[3], site.values[8]);
  var found = false;
  phases.forEach(function (p) {
    if (p.name === req.phaseName) {
      p.progress = Math.max(0, Math.min(100, num_(req.progress)));
      found = true;
    }
  });
  if (!found && req.phaseName) phases.push({ name: req.phaseName, progress: Math.max(0, Math.min(100, num_(req.progress))), custom: true });
  writeSitePhases_(site.row, phases);
  touch_("sites", req.siteId);
  return { siteId: req.siteId, progress: averageProgress_(phases) };
}

function updateSitePhases_(req) {
  var site = findSiteRow_(req.siteId || req.id);
  var phases = req.phases ? normalizePhases_(req.phases, site.values[3], site.values[8]) : normalizePhases_(site.values[9], site.values[3], site.values[8]);
  writeSitePhases_(site.row, phases);
  touch_("sites", req.siteId || req.id);
  return { siteId: req.siteId || req.id, phases: phases };
}

function addSitePhase_(req) {
  var name = String(req.name || "").trim();
  if (!name) throw new Error("กรุณาใส่ชื่อเฟสงาน");
  var site = findSiteRow_(req.siteId);
  var phases = normalizePhases_(site.values[9], site.values[3], site.values[8]);
  var exists = phases.some(function (p) { return p.name === name; });
  if (exists) throw new Error("มีเฟสงานนี้อยู่แล้ว");
  phases.push({ name: name, progress: num_(req.progress), custom: true });
  writeSitePhases_(site.row, phases);
  touch_("sites", req.siteId);
  return { siteId: req.siteId, phase: name, phases: phases };
}

function deleteSitePhase_(req) {
  var name = String(req.phaseName || req.name || "").trim();
  var site = findSiteRow_(req.siteId);
  var phases = normalizePhases_(site.values[9], site.values[3], site.values[8]);
  var target = null;
  phases.forEach(function (p) { if (p.name === name) target = p; });
  if (!target) throw new Error("ไม่พบเฟสงาน");
  if (!target.custom && DEFAULT_PHASE_NAMES.indexOf(target.name) >= 0) throw new Error("ลบเฟสงานเริ่มต้นไม่ได้");
  phases = phases.filter(function (p) { return p.name !== name; });
  writeSitePhases_(site.row, phases);
  touch_("sites", req.siteId);
  return { siteId: req.siteId, phases: phases };
}

function addAdvance_(req) {
  var existingId = String(req.id || "").trim();
  if (existingId && findRowIndexById_("Advances", existingId) >= 0) return { id: existingId, duplicate: true };
  var slip = { url: "", id: "" };
  if (req.slipPhoto) {
    var saved = savePhotos_([req.slipPhoto], "Slips");
    slip.url = saved.urls[0] || "";
    slip.id = saved.ids[0] || "";
  }
  var id = existingId || uid_("ADV");
  var now = new Date().toISOString();
  appendRows_("Advances", [[id, req.workerId, req.type || "wage", num_(req.amount), req.note || "", slip.url, slip.id, "pending", req.overrideNote || "", now, now]]);
  touch_("advances", id);
  upsertAdvanceTransaction_(id);
  return { id: id };
}

function updateAdvanceStatus_(req) {
  var values = sheetValues_("Advances");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Advances.length) rowValues.push("");
      rowValues[7] = req.status;
      rowValues[10] = new Date().toISOString();
      writeRow_("Advances", i + 1, rowValues);
      touch_("advances", req.id);
      upsertAdvanceTransaction_(req.id);
      return { id: req.id, status: req.status };
    }
  }
  throw new Error("ไม่พบรายการเบิก");
}

function batchApproveAdvances_() {
  var values = sheetValues_("Advances");
  var count = 0;
  var now = new Date().toISOString();
  var ids = [];
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][7]) === "pending") {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Advances.length) rowValues.push("");
      rowValues[7] = "approved";
      rowValues[10] = now;
      writeRow_("Advances", i + 1, rowValues);
      ids.push(values[i][0]);
      count++;
    }
  }
  ids.forEach(function (id) {
    touch_("advances", id);
    upsertAdvanceTransaction_(id);
  });
  return { count: count };
}

function toggleMilestone_(req) {
  var values = sheetValues_("Milestones");
  var contractId = "";
  var milestoneId = "";
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var paid = req.status ? req.status === "paid" : String(values[i][5]) !== "paid";
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Milestones.length) rowValues.push("");
      rowValues[5] = paid ? "paid" : "pending";
      rowValues[6] = paid ? today_() : "";
      writeRow_("Milestones", i + 1, rowValues);
      contractId = values[i][1];
      milestoneId = values[i][0];
      break;
    }
  }
  if (!contractId) throw new Error("ไม่พบงวดงาน");
  recalcContractPaid_(contractId);
  upsertMilestoneTransaction_(milestoneId);
  touch_("milestones", milestoneId);
  touch_("contracts", contractId);
  return { id: req.id, contractId: contractId };
}

function addVariation_(req) {
  var existingId = String(req.id || "").trim();
  if (existingId && findRowIndexById_("Variations", existingId) >= 0) return { id: existingId, duplicate: true };
  var id = existingId || uid_("V");
  var amount = num_(req.amount);
  appendRows_("Variations", [[id, req.contractId, req.type || "add", req.title, amount, req.date || today_(), req.note || ""]]);
  var values = sheetValues_("Contracts");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.contractId)) {
      var total = num_(values[i][4]);
      if (req.type === "reduce") total = Math.max(0, total - amount);
      else total += amount;
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Contracts.length) rowValues.push("");
      rowValues[4] = total;
      writeRow_("Contracts", i + 1, rowValues);
      break;
    }
  }
  touch_("variations", id);
  touch_("contracts", req.contractId);
  upsertVariationTransaction_(id);
  return { id: id };
}

function saveTransaction_(req) {
  ensureFinanceSheets_();
  var title = String(req.title || "").trim();
  if (!title) throw new Error("กรุณาใส่ชื่อรายการ");
  var amount = num_(req.amount);
  if (!(amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
  var slip = { url: req.slipUrl || "", id: req.slipId || "" };
  if (req.slipPhoto) {
    var saved = savePhotos_([req.slipPhoto], "Finance_Slips");
    slip.url = saved.urls[0] || "";
    slip.id = saved.ids[0] || "";
  }
  var now = new Date().toISOString();
  var id = req.id || uid_("TX");
  if (findRowIndexById_("Transactions", id) >= 0) return { id: id, slipUrl: req.slipUrl || "", duplicate: true };
  appendRows_("Transactions", [[
    id, req.date || today_(), req.siteId || "", req.type || "expense", req.category || "", title,
    req.counterparty || "", req.accountId || "ACC-01", amount, req.status || "settled", "manual",
    "", "", slip.url, slip.id, req.note || "", now, now
  ]]);
  touch_("transactions", id);
  return { id: id, slipUrl: slip.url };
}

function updateTransaction_(req) {
  ensureFinanceSheets_();
  var title = String(req.title || "").trim();
  if (!title) throw new Error("กรุณาใส่ชื่อรายการ");
  var amount = num_(req.amount);
  if (!(amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
  var values = sheetValues_("Transactions");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      if (String(values[i][10] || "manual") !== "manual") throw new Error("แก้ไขได้เฉพาะรายการที่บันทึกเอง");
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Transactions.length) rowValues.push("");
      var slipUrl = rowValues[13] || "";
      var slipId = rowValues[14] || "";
      if (req.clearSlip) {
        slipUrl = "";
        slipId = "";
      } else if (req.slipPhoto) {
        var saved = savePhotos_([req.slipPhoto], "Finance_Slips");
        slipUrl = saved.urls[0] || "";
        slipId = saved.ids[0] || "";
      }
      rowValues[1] = req.date || rowValues[1] || today_();
      if (req.siteId != null) rowValues[2] = req.siteId;
      rowValues[3] = req.type === "income" ? "income" : "expense";
      if (req.category != null) rowValues[4] = req.category;
      rowValues[5] = title;
      if (req.counterparty != null) rowValues[6] = req.counterparty;
      rowValues[7] = req.accountId || rowValues[7] || "ACC-01";
      rowValues[8] = amount;
      rowValues[9] = req.status === "pending" ? "pending" : "settled";
      rowValues[10] = "manual";
      rowValues[13] = slipUrl;
      rowValues[14] = slipId;
      if (req.note != null) rowValues[15] = req.note;
      rowValues[17] = new Date().toISOString();
      writeRow_("Transactions", i + 1, rowValues);
      touch_("transactions", req.id);
      return { id: req.id, slipUrl: slipUrl };
    }
  }
  throw new Error("ไม่พบรายการ");
}

function updateTransactionStatus_(req) {
  var values = sheetValues_("Transactions");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Transactions.length) rowValues.push("");
      rowValues[9] = req.status || "settled";
      rowValues[17] = new Date().toISOString();
      writeRow_("Transactions", i + 1, rowValues);
      touch_("transactions", req.id);
      return { id: req.id, status: req.status };
    }
  }
  throw new Error("ไม่พบรายการ");
}

function deleteTransaction_(req) {
  var sheet = sheet_("Transactions");
  var values = sheetValues_("Transactions");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      if (String(values[i][10] || "manual") !== "manual") throw new Error("ลบได้เฉพาะรายการที่บันทึกเอง");
      sheet.deleteRow(i + 1);
      invalidateSheet_("Transactions");
      touchRemove_("transactions", req.id);
      return { id: req.id };
    }
  }
  throw new Error("ไม่พบรายการ");
}

function persistFinanceListsMeta_() {
  setMeta_("financeCategories", JSON.stringify(mappedCollection_("categories")));
  setMeta_("financeAccounts", JSON.stringify(mappedCollection_("accounts")));
}

function loadFinanceCategories_() {
  var rows = mappedCollection_("categories");
  if (rows.length) return rows;
  var stored = parseJson_(getMeta_("financeCategories"), []);
  return Array.isArray(stored) ? stored : [];
}

function loadFinanceAccounts_() {
  var rows = mappedCollection_("accounts");
  if (rows.length) return rows;
  var stored = parseJson_(getMeta_("financeAccounts"), []);
  return Array.isArray(stored) ? stored : [];
}

function financeCategoryName_(id, fallback) {
  var name = fallback;
  loadFinanceCategories_().forEach(function (cat) {
    if (String(cat.id) === String(id) && cat.name) name = cat.name;
  });
  return name;
}

function financeAccountId_(preferred) {
  var accounts = loadFinanceAccounts_();
  var i;
  for (i = 0; i < accounts.length; i++) {
    if (String(accounts[i].id) === String(preferred) && String(accounts[i].active) !== "false") return accounts[i].id;
  }
  for (i = 0; i < accounts.length; i++) {
    if (String(accounts[i].active) !== "false") return accounts[i].id;
  }
  return preferred || "ACC-01";
}

function categoryNameInUse_(name) {
  return readSheetSafe_("Transactions").some(function (tx) { return String(tx.category || "") === String(name || ""); });
}

function accountIdInUse_(id) {
  var usedTx = readSheetSafe_("Transactions").some(function (tx) { return String(tx.accountId || "") === String(id); });
  var usedPay = readSheetSafe_("PayrollPayouts").some(function (p) { return String(p.accountId || "") === String(id); });
  return usedTx || usedPay;
}

function renameCategoryOnTransactions_(oldName, newName) {
  if (!oldName || oldName === newName || !sheetExists_("Transactions")) return;
  var values = sheetValues_("Transactions");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][4] || "") !== String(oldName)) continue;
    var rowValues = values[i].slice();
    while (rowValues.length < SHEETS.Transactions.length) rowValues.push("");
    rowValues[4] = newName;
    rowValues[17] = new Date().toISOString();
    writeRow_("Transactions", i + 1, rowValues);
    touch_("transactions", rowValues[0]);
  }
  invalidateSheet_("Transactions");
}

function saveCategory_(req) {
  ensureFinanceSheets_();
  var name = String(req.name || "").trim();
  if (!name) throw new Error("กรุณาใส่ชื่อหมวดหมู่");
  var rows = readSheet_("Categories");
  var requestedCat = String(req.id || "").trim();
  var existingIndex = requestedCat ? findRowIndexById_("Categories", requestedCat) : -1;
  var existing = existingIndex >= 0 ? rows.filter(function (r) { return String(r.id) === requestedCat; })[0] : null;
  var type = req.type === "income" || req.type === "expense" ? req.type : (existing ? existing.type : "expense");
  var clash = rows.some(function (r) {
    return String(r.name) === name && String(r.type) === String(type) && String(r.id) !== requestedCat;
  });
  if (clash) throw new Error("มีหมวดหมู่นี้อยู่แล้ว");
  if (existing) {
    var values = sheetValues_("Categories");
    var rowValues = values[existingIndex].slice();
    while (rowValues.length < SHEETS.Categories.length) rowValues.push("");
    var oldName = String(rowValues[1] || "");
    rowValues[1] = name;
    rowValues[2] = type;
    if (req.active != null) rowValues[4] = req.active;
    writeRow_("Categories", existingIndex + 1, rowValues);
    touch_("categories", requestedCat);
    if (oldName !== name) renameCategoryOnTransactions_(oldName, name);
    persistFinanceListsMeta_();
    return { id: requestedCat, name: name, type: type };
  }
  var id = requestedCat || uid_("CAT");
  appendRows_("Categories", [[id, name, type, false, req.active !== false, rows.filter(function (r) { return r.type === type; }).length + 1, new Date().toISOString()]]);
  touch_("categories", id);
  persistFinanceListsMeta_();
  return { id: id, name: name, type: type };
}

function toggleCategoryActive_(req) {
  var values = sheetValues_("Categories");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var next = req.active != null ? req.active : !(String(values[i][4]) !== "false");
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Categories.length) rowValues.push("");
      rowValues[4] = next;
      writeRow_("Categories", i + 1, rowValues);
      touch_("categories", req.id);
      persistFinanceListsMeta_();
      return { id: req.id, active: next };
    }
  }
  throw new Error("ไม่พบหมวดหมู่");
}

function deleteCategory_(req) {
  ensureFinanceSheets_();
  var values = sheetValues_("Categories");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== String(req.id)) continue;
    if (String(values[i][3]) === "true" || values[i][3] === true) throw new Error("ลบหมวดหมู่เริ่มต้นไม่ได้ แต่เปลี่ยนชื่อได้");
    if (categoryNameInUse_(values[i][1])) throw new Error("ลบได้เฉพาะหมวดหมู่ที่ยังไม่มีรายการ");
    sheet_("Categories").deleteRow(i + 1);
    invalidateSheet_("Categories");
    touchRemove_("categories", req.id);
    persistFinanceListsMeta_();
    return { id: req.id };
  }
  throw new Error("ไม่พบหมวดหมู่");
}

function saveAccount_(req) {
  ensureFinanceSheets_();
  var name = String(req.name || "").trim();
  if (!name) throw new Error("กรุณาใส่ชื่อบัญชี");
  var id = String(req.id || "").trim() || uid_("ACC");
  var values = sheetValues_("Accounts");
  var clash = false;
  for (var c = 1; c < values.length; c++) {
    if (String(values[c][1]) === name && String(values[c][0]) !== id) clash = true;
  }
  if (clash) throw new Error("มีบัญชีนี้อยู่แล้ว");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Accounts.length) rowValues.push("");
      rowValues[1] = name;
      if (req.type) rowValues[2] = req.type;
      if (req.openingBalance != null) rowValues[3] = num_(req.openingBalance);
      if (req.active != null) rowValues[4] = req.active;
      writeRow_("Accounts", i + 1, rowValues);
      touch_("accounts", id);
      persistFinanceListsMeta_();
      return { id: id, name: name };
    }
  }
  appendRows_("Accounts", [[id, name, req.type || "bank", num_(req.openingBalance), req.active !== false, new Date().toISOString()]]);
  touch_("accounts", id);
  persistFinanceListsMeta_();
  return { id: id, name: name };
}

function deleteAccount_(req) {
  ensureFinanceSheets_();
  var values = sheetValues_("Accounts");
  if (values.length <= 2) throw new Error("ต้องเหลือบัญชีอย่างน้อย 1 บัญชี");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== String(req.id)) continue;
    if (accountIdInUse_(req.id)) throw new Error("ลบได้เฉพาะบัญชีที่ยังไม่มีรายการ");
    sheet_("Accounts").deleteRow(i + 1);
    invalidateSheet_("Accounts");
    touchRemove_("accounts", req.id);
    persistFinanceListsMeta_();
    return { id: req.id };
  }
  throw new Error("ไม่พบบัญชี");
}

var DAILY_PLAN_STATUSES = ["planned", "doing", "done", "delayed"];

function ensureDailyPlanSheet_() {
  var ss = ss_();
  var sheet = (_ctx && _ctx.sheets.DailyPlans) || ss.getSheetByName("DailyPlans") || ss.insertSheet("DailyPlans");
  if (_ctx) _ctx.sheets.DailyPlans = sheet;
  ensureHeader_(sheet, SHEETS.DailyPlans);
}

function mapDailyPlan_(r) {
  return {
    id: r.id,
    date: dateOnly_(r.date),
    siteId: r.siteId || "",
    teamId: r.teamId || "",
    phase: r.phase || "",
    shift: r.shift || "08:00–17:00",
    taskTitle: r.taskTitle || "",
    targetNote: r.targetNote || "",
    plannedWorkers: num_(r.plannedWorkers),
    materials: r.materials || "",
    status: r.status || "planned",
    blockerNote: r.blockerNote || "",
    createdAt: r.createdAt || "",
    updatedAt: r.updatedAt || ""
  };
}

function formatDailyPlanId_(seq) {
  var s = String(seq);
  while (s.length < 3) s = "0" + s;
  return "PL-" + s;
}

function nextDailyPlanId_(deferMeta) {
  ensureDailyPlanSheet_();
  var used = {};
  var max = 0;
  readSheetSafe_("DailyPlans").forEach(function (p) {
    var n = workerSeq_(p.id);
    if (n > max) max = n;
    if (p.id) used[String(p.id)] = true;
  });
  if (_ctx && _ctx.pendingPlanIds) {
    _ctx.pendingPlanIds.forEach(function (id) {
      var n = workerSeq_(id);
      if (n > max) max = n;
      used[String(id)] = true;
    });
  }
  var seq = Math.max(max + 1, num_(getMeta_("nextDailyPlanSeq") || 1), 1);
  var id = formatDailyPlanId_(seq);
  while (used[id]) {
    seq += 1;
    id = formatDailyPlanId_(seq);
  }
  if (!deferMeta) setMeta_("nextDailyPlanSeq", String(seq + 1));
  else if (_ctx) {
    _ctx.pendingPlanIds = _ctx.pendingPlanIds || [];
    _ctx.pendingPlanIds.push(id);
    _ctx.nextDailyPlanSeq = seq + 1;
  }
  return id;
}

function dailyPlanRow_(plan) {
  return [
    plan.id, plan.date, plan.siteId, plan.teamId, plan.phase, plan.shift, plan.taskTitle,
    plan.targetNote, plan.plannedWorkers, plan.materials, plan.status, plan.blockerNote,
    plan.createdAt, plan.updatedAt
  ];
}

function findDailyPlanRow_(id) {
  ensureDailyPlanSheet_();
  var sheet = sheet_("DailyPlans");
  var values = sheetValues_("DailyPlans");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) return { row: i + 1, values: values[i], sheet: sheet };
  }
  return null;
}

function normalizeDailyPlanStatus_(status) {
  var value = String(status || "planned");
  if (DAILY_PLAN_STATUSES.indexOf(value) < 0) throw new Error("สถานะแผนงานไม่ถูกต้อง");
  return value;
}

function saveDailyPlan_(req) {
  ensureDailyPlanSheet_();
  var date = dateOnly_(req.date || today_());
  var siteId = String(req.siteId || "").trim();
  var teamId = String(req.teamId || "").trim();
  var taskTitle = String(req.taskTitle || "").trim();
  var plannedWorkers = num_(req.plannedWorkers);
  if (!date) throw new Error("กรุณาเลือกวันที่");
  if (!siteId) throw new Error("กรุณาเลือกไซต์งาน");
  if (!teamId) throw new Error("กรุณาเลือกทีม");
  if (!taskTitle) throw new Error("กรุณาใส่งานที่จะทำวันนี้");
  if (!(plannedWorkers >= 1)) throw new Error("จำนวนคนตามแผนต้องไม่น้อยกว่า 1");
  var now = new Date().toISOString();
  var status = normalizeDailyPlanStatus_(req.status || "planned");
  var existing = req.id ? findDailyPlanRow_(req.id) : null;
  var plan = {
    id: existing ? String(existing.values[0]) : (String(req.id || "").trim() || nextDailyPlanId_()),
    date: date,
    siteId: siteId,
    teamId: teamId,
    phase: String(req.phase || "").trim(),
    shift: String(req.shift || "08:00–17:00").trim() || "08:00–17:00",
    taskTitle: taskTitle,
    targetNote: String(req.targetNote || "").trim(),
    plannedWorkers: plannedWorkers,
    materials: String(req.materials || "").trim(),
    status: status,
    blockerNote: String(req.blockerNote || "").trim(),
    createdAt: existing ? (existing.values[12] || now) : now,
    updatedAt: now
  };
  if (existing) writeRow_("DailyPlans", existing.row, dailyPlanRow_(plan));
  else appendRows_("DailyPlans", [dailyPlanRow_(plan)]);
  touch_("dailyPlans", plan.id);
  return { plan: plan };
}

function updateDailyPlanStatus_(req) {
  var found = findDailyPlanRow_(req.id);
  if (!found) throw new Error("ไม่พบแผนงาน");
  var status = normalizeDailyPlanStatus_(req.status);
  var blocker = req.blockerNote != null ? String(req.blockerNote) : String(found.values[11] || "");
  var rowValues = found.values.slice();
  while (rowValues.length < SHEETS.DailyPlans.length) rowValues.push("");
  rowValues[10] = status;
  rowValues[11] = blocker;
  rowValues[13] = new Date().toISOString();
  writeRow_("DailyPlans", found.row, rowValues);
  touch_("dailyPlans", req.id);
  return { id: req.id, status: status, blockerNote: blocker };
}

function deleteDailyPlan_(req) {
  var found = findDailyPlanRow_(req.id);
  if (!found) throw new Error("ไม่พบแผนงาน");
  found.sheet.deleteRow(found.row);
  invalidateSheet_("DailyPlans");
  touchRemove_("dailyPlans", req.id);
  return { id: req.id };
}

function ensurePayrollSchema_() {
  var ss = ss_();
  var workers = (_ctx && _ctx.sheets.Workers) || ss.getSheetByName("Workers");
  if (workers) {
    if (_ctx) _ctx.sheets.Workers = workers;
    ensureHeader_(workers, SHEETS.Workers);
    invalidateSheet_("Workers");
  }
  var bonuses = (_ctx && _ctx.sheets.Bonuses) || ss.getSheetByName("Bonuses") || ss.insertSheet("Bonuses");
  if (_ctx) _ctx.sheets.Bonuses = bonuses;
  ensureHeader_(bonuses, SHEETS.Bonuses);
  var payouts = (_ctx && _ctx.sheets.PayrollPayouts) || ss.getSheetByName("PayrollPayouts") || ss.insertSheet("PayrollPayouts");
  if (_ctx) _ctx.sheets.PayrollPayouts = payouts;
  ensureHeader_(payouts, SHEETS.PayrollPayouts);
  if (!getMeta_("otSettings")) {
    setMeta_("otSettings", JSON.stringify(DEFAULT_OT_SETTINGS));
  }
  ensureBonusCategory_();
  ensurePayrollCategory_();
}

function ensureBonusCategory_() {
  if (!sheetExists_("Categories")) return;
  var rows = readSheetSafe_("Categories");
  var exists = rows.some(function (c) { return String(c.id) === "CAT-EX-08" || (String(c.name) === "เงินเพิ่มพิเศษ" && String(c.type) === "expense"); });
  if (exists) return;
  appendRows_("Categories", [["CAT-EX-08", "เงินเพิ่มพิเศษ", "expense", true, true, 8, new Date().toISOString()]]);
  touch_("categories", "CAT-EX-08");
}

function ensurePayrollCategory_() {
  if (!sheetExists_("Categories")) return;
  var rows = readSheetSafe_("Categories");
  var exists = rows.some(function (c) { return String(c.id) === "CAT-EX-09" || (String(c.name) === "จ่ายค่าแรง" && String(c.type) === "expense"); });
  if (exists) return;
  appendRows_("Categories", [["CAT-EX-09", "จ่ายค่าแรง", "expense", true, true, 9, new Date().toISOString()]]);
  touch_("categories", "CAT-EX-09");
}

function bonusCategoryLabel_(id) {
  return ({
    travel: "ค่าเดินทาง / น้ำมัน",
    diligence: "เบี้ยขยัน / ปิดงานไว",
    hazard: "ค่างานเสี่ยง / พิเศษ",
    meal: "ค่าอาหาร / ล่วงเวลา",
    other: "โบนัสอื่น"
  })[id] || id || "โบนัสอื่น";
}

function upsertBonusTransaction_(bonusId) {
  if (!sheetExists_("Transactions")) return;
  upsertAutoTransaction_({ refType: "bonus", refId: bonusId, remove: true });
}

function recomputeAttendanceWages_(workerIds) {
  var wanted = null;
  if (workerIds && workerIds.length) {
    wanted = {};
    workerIds.forEach(function (id) { wanted[String(id)] = true; });
  }
  var settings = getOtSettings_();
  var workers = {};
  readSheet_("Workers").forEach(function (w) { workers[String(w.id)] = mapWorker_(w); });
  var values = sheetValues_("Attendance");
  if (!values || values.length < 2) return;
  var dates = {};
  var changed = false;
  var next = values.map(function (row, idx) {
    if (idx === 0) return row;
    var copy = row.slice();
    while (copy.length < SHEETS.Attendance.length) copy.push("");
    var workerId = String(copy[2] || "");
    if (wanted && !wanted[workerId]) return copy;
    var worker = workers[workerId] || {};
    var wage = wageOf_(worker.dailyRate, copy[4], copy[5], worker, settings);
    if (num_(copy[6]) !== wage) {
      copy[6] = wage;
      copy[7] = new Date().toISOString();
      changed = true;
      dates[dateOnly_(copy[1])] = true;
      touch_("attendance", copy[0]);
    }
    return copy;
  });
  if (changed) {
    sheet_("Attendance").getRange(1, 1, next.length, SHEETS.Attendance.length).setValues(next);
    invalidateSheet_("Attendance");
    if (_ctx) _ctx.financeMaps = null;
  }
  Object.keys(dates).forEach(function (date) { syncWageTransactionsForDate_(date); });
}

function saveOtSettings_(req) {
  var incoming = req.otSettings || req;
  var settings = normalizeOtSettings_(incoming);
  setMeta_("otSettings", JSON.stringify(settings));
  if (_ctx) {
    _ctx.otSettings = settings;
    _ctx.includeOtSettings = true;
  }
  recomputeAttendanceWages_();
  if (settings.autoSyncFinance) syncAutoTransactions_();
  return { otSettings: settings };
}

function normalizeWorkTypeLabel_(label) {
  return String(label || "").replace(/\s+/g, " ").trim();
}

function workTypeKey_(label) {
  return normalizeWorkTypeLabel_(label).toLowerCase();
}

function isSystemWorkType_(id) {
  return DEFAULT_WORK_TYPES.some(function (row) { return row.id === id; });
}

function usesConstructionPhases_(type) {
  return type !== "daily" && type !== "contract";
}

function cloneWorkType_(row) {
  return {
    id: String(row.id),
    label: normalizeWorkTypeLabel_(row.label) || String(row.id),
    isSystem: Boolean(row.isSystem) || isSystemWorkType_(row.id),
    createdAt: row.createdAt || ""
  };
}

function getWorkTypes_() {
  if (_ctx && _ctx.workTypes) return _ctx.workTypes;
  var stored = parseJson_(getMeta_("workTypes"), []);
  var list = DEFAULT_WORK_TYPES.map(cloneWorkType_);
  var seenIds = {};
  var seenLabels = {};
  list.forEach(function (row) {
    seenIds[row.id] = true;
    seenLabels[workTypeKey_(row.label)] = true;
  });
  function addCustom(row) {
    if (!row) return;
    var id = String(row.id || "").trim();
    var label = normalizeWorkTypeLabel_(row.label || row.name || id);
    if (!id || !label) return;
    if (seenIds[id] || isSystemWorkType_(id)) return;
    if (seenLabels[workTypeKey_(label)]) return;
    list.push(cloneWorkType_({ id: id, label: label, isSystem: false, createdAt: row.createdAt || "" }));
    seenIds[id] = true;
    seenLabels[workTypeKey_(label)] = true;
  }
  (Array.isArray(stored) ? stored : []).forEach(addCustom);
  try {
    readSheetSafe_("Sites").forEach(function (site) {
      var id = String(site.type || "").trim();
      if (id && !seenIds[id] && !isSystemWorkType_(id)) addCustom({ id: id, label: id });
    });
    readSheetSafe_("Teams").forEach(function (team) {
      var id = String(team.workType || "").trim();
      if (id && !seenIds[id] && !isSystemWorkType_(id)) addCustom({ id: id, label: id });
    });
  } catch (err) {}
  if (_ctx) _ctx.workTypes = list;
  return list;
}

function persistCustomWorkTypes_(list) {
  var custom = (list || []).filter(function (row) { return row && !row.isSystem && !isSystemWorkType_(row.id); }).map(cloneWorkType_);
  setMeta_("workTypes", JSON.stringify(custom));
  if (_ctx) {
    _ctx.workTypes = DEFAULT_WORK_TYPES.map(cloneWorkType_).concat(custom);
    _ctx.includeWorkTypes = true;
  }
}

function findWorkType_(types, idOrLabel) {
  var needle = String(idOrLabel || "").trim();
  if (!needle) return null;
  var i;
  for (i = 0; i < types.length; i++) {
    if (String(types[i].id) === needle) return types[i];
  }
  var key = workTypeKey_(needle);
  for (i = 0; i < types.length; i++) {
    if (workTypeKey_(types[i].label) === key) return types[i];
  }
  return null;
}

function resolveWorkTypeId_(type) {
  var types = getWorkTypes_();
  var found = findWorkType_(types, type);
  if (found) return found.id;
  var label = normalizeWorkTypeLabel_(type);
  if (!label) return "construction";
  var created = {
    id: uid_("WT"),
    label: label,
    isSystem: false,
    createdAt: new Date().toISOString()
  };
  types.push(created);
  persistCustomWorkTypes_(types);
  return created.id;
}

function saveWorkType_(req) {
  var label = normalizeWorkTypeLabel_(req.label || req.name);
  if (!label) throw new Error("กรุณาใส่ชื่อประเภทงาน");
  var types = getWorkTypes_();
  var requestedId = String(req.id || "").trim();
  if (requestedId) {
    var byId = findWorkType_(types, requestedId);
    if (byId && byId.id === requestedId) {
      if (_ctx) _ctx.includeWorkTypes = true;
      return { workType: byId, duplicate: true };
    }
  }
  var sameLabel = findWorkType_(types, label);
  if (sameLabel) {
    if (_ctx) _ctx.includeWorkTypes = true;
    return { workType: sameLabel, duplicate: true };
  }
  var workType = {
    id: requestedId || uid_("WT"),
    label: label,
    isSystem: false,
    createdAt: new Date().toISOString()
  };
  types.push(workType);
  persistCustomWorkTypes_(types);
  return { workType: workType };
}

function ensureWorkTypesMeta_() {
  if (!getMeta_("workTypes")) setMeta_("workTypes", JSON.stringify([]));
}

function saveWorkerRatesBatch_(req) {
  ensurePayrollSchema_();
  var rows = req.workers || req.rates || [];
  if (!rows.length) throw new Error("ยังไม่มีรายการค่าแรงที่ต้องบันทึก");
  var values = sheetValues_("Workers");
  var index = {};
  var i;
  for (i = 1; i < values.length; i++) {
    index[String(values[i][0])] = i;
    if (values[i][1]) index[String(values[i][1])] = i;
  }
  var updatedIds = [];
  var next = values.map(function (row) { return row.slice(); });
  rows.forEach(function (item) {
    if (!item || !item.id) return;
    var rowIndex = index[String(item.id)];
    if (rowIndex == null) throw new Error("ไม่พบคนงาน " + item.id);
    while (next[rowIndex].length < SHEETS.Workers.length) next[rowIndex].push("");
    if (item.dailyRate != null) next[rowIndex][5] = num_(item.dailyRate);
    if (item.otRule != null) next[rowIndex][8] = item.otRule || "global";
    updatedIds.push(String(next[rowIndex][0]));
    touch_("workers", next[rowIndex][0]);
  });
  if (!updatedIds.length) throw new Error("ยังไม่มีรายการค่าแรงที่ต้องบันทึก");
  sheet_("Workers").getRange(1, 1, next.length, SHEETS.Workers.length).setValues(next.map(function (row) {
    var copy = row.slice();
    while (copy.length < SHEETS.Workers.length) copy.push("");
    return copy.slice(0, SHEETS.Workers.length);
  }));
  invalidateSheet_("Workers");
  recomputeAttendanceWages_(updatedIds);
  return { count: updatedIds.length, workerIds: updatedIds };
}

function saveBonusesBatch_(req) {
  ensurePayrollSchema_();
  var date = dateOnly_(req.date || today_());
  var category = req.category || "other";
  var reason = String(req.reason || "").trim();
  var items = req.items || req.bonuses || [];
  var workers = {};
  readSheet_("Workers").forEach(function (w) { workers[String(w.id)] = mapWorker_(w); });
  var teams = {};
  readSheet_("Teams").forEach(function (t) { teams[String(t.id)] = t; });
  var inserts = [];
  var createdIds = [];
  var now = new Date().toISOString();
  items.forEach(function (item) {
    var amount = num_(item && item.amount);
    if (!(amount > 0) || !item.workerId) return;
    var worker = workers[String(item.workerId)];
    if (!worker) throw new Error("ไม่พบคนงาน " + item.workerId);
    var team = teams[String(worker.teamId)] || {};
    var requestedBonus = String(item.id || "").trim();
    if (requestedBonus && findRowIndexById_("Bonuses", requestedBonus) >= 0) {
      createdIds.push(requestedBonus);
      return;
    }
    var id = requestedBonus || uid_("BN");
    inserts.push([
      id,
      date,
      worker.id,
      item.siteId || team.siteId || "",
      item.category || category,
      amount,
      item.reason != null ? String(item.reason) : reason,
      now
    ]);
    createdIds.push(id);
  });
  if (!inserts.length) throw new Error("ยังไม่มียอดเงินเพิ่มที่มากกว่า 0");
  appendRows_("Bonuses", inserts);
  createdIds.forEach(function (id) {
    touch_("bonuses", id);
    upsertBonusTransaction_(id);
  });
  return { count: createdIds.length, ids: createdIds };
}

function deleteBonus_(req) {
  ensurePayrollSchema_();
  var values = sheetValues_("Bonuses");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      sheet_("Bonuses").deleteRow(i + 1);
      invalidateSheet_("Bonuses");
      touchRemove_("bonuses", req.id);
      upsertBonusTransaction_(req.id);
      return { id: req.id };
    }
  }
  throw new Error("ไม่พบรายการเงินเพิ่ม");
}

function payrollPayoutItems_(payout) {
  if (!payout) return [];
  if (Array.isArray(payout.items)) return payout.items;
  var items = parseJson_(payout.itemsJson, []);
  return Array.isArray(items) ? items : [];
}

function isPayrollDateSettled_(workerId, date) {
  if (!workerId || !date) return false;
  var found = false;
  readSheetSafe_("PayrollPayouts").forEach(function (row) {
    if (found) return;
    var payout = mapPayrollPayout_(row);
    if (payout.status === "voided") return;
    if (date < payout.periodStart || date > payout.periodEnd) return;
    payrollPayoutItems_(payout).forEach(function (item) {
      if (String(item.workerId) === String(workerId)) found = true;
    });
  });
  return found;
}

function dateMatchesPayMode_(date, start, end, mode, workerId) {
  if (!date || date < start || date > end) return false;
  if (!mode || mode === "all") return true;
  var settled = isPayrollDateSettled_(workerId, date);
  if (mode === "unpaid") return !settled;
  if (mode === "paid") return settled;
  return true;
}

function workerPeriodPay_(worker, start, end, mode) {
  var settings = getOtSettings_();
  var days = 0;
  var wage = 0;
  readSheet_("Attendance").forEach(function (a) {
    if (String(a.workerId) !== String(worker.id)) return;
    var day = dateOnly_(a.date);
    if (!dateMatchesPayMode_(day, start, end, mode, worker.id)) return;
    var part = wageBreakdown_(worker.dailyRate, a.status, a.otHours, worker, settings);
    if (a.status === "present") days += 1;
    if (a.status === "half") days += 0.5;
    wage += part.total;
  });
  var bonus = 0;
  readSheetSafe_("Bonuses").forEach(function (b) {
    if (String(b.workerId) !== String(worker.id)) return;
    if (!dateMatchesPayMode_(dateOnly_(b.date), start, end, mode, worker.id)) return;
    bonus += num_(b.amount);
  });
  var advanced = 0;
  readSheet_("Advances").forEach(function (a) {
    if (String(a.workerId) !== String(worker.id)) return;
    if (a.status !== "approved" && a.status !== "deducted" && a.status !== "pending") return;
    var day = dateOnly_(a.createdAt);
    if (!dateMatchesPayMode_(day, start, end, mode, worker.id)) return;
    advanced += num_(a.amount);
  });
  return {
    days: days,
    wage: wage,
    bonus: bonus,
    advanced: advanced,
    net: wage + bonus - advanced
  };
}

function payrollPayoutToRow_(p) {
  return [
    p.id,
    p.paidAt,
    p.periodStart,
    p.periodEnd,
    p.accountId || "ACC-02",
    p.note || "",
    p.slipUrl || "",
    p.slipId || "",
    p.status || "paid",
    num_(p.totalAmount),
    num_(p.workerCount),
    JSON.stringify(p.items || []),
    p.createdAt || "",
    p.updatedAt || "",
    p.voidedAt || ""
  ];
}

function savePayrollPayout_(req) {
  ensurePayrollSchema_();
  var periodStart = dateOnly_(req.periodStart);
  var periodEnd = dateOnly_(req.periodEnd);
  var paidAt = dateOnly_(req.paidAt || today_());
  if (!periodStart || !periodEnd) throw new Error("กรุณาเลือกช่วงวันที่ที่ปิดยอด");
  if (periodStart > periodEnd) throw new Error("วันที่เริ่มต้นต้องไม่หลังวันที่สิ้นสุด");
  if (!paidAt) throw new Error("กรุณาเลือกวันที่จ่าย");
  var existingId = String(req.id || "").trim();
  if (existingId && findRowIndexById_("PayrollPayouts", existingId) >= 0) {
    upsertPayrollPayoutTransactions_(existingId);
    return { id: existingId, duplicate: true };
  }
  var workerIds = req.workerIds || [];
  if (!workerIds.length) throw new Error("ยังไม่มีคนงานที่ต้องจ่ายค่าแรง");
  var workers = {};
  readSheet_("Workers").forEach(function (w) { workers[String(w.id)] = mapWorker_(w); });
  var items = [];
  var now = new Date().toISOString();
  workerIds.forEach(function (workerId) {
    var worker = workers[String(workerId)];
    if (!worker) throw new Error("ไม่พบคนงาน " + workerId);
    var unpaid = workerPeriodPay_(worker, periodStart, periodEnd, "unpaid");
    if (!(unpaid.net > 0)) return;
    var advances = [];
    var values = sheetValues_("Advances");
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][1]) !== String(worker.id)) continue;
      var status = String(values[i][7] || "");
      if (status !== "approved") continue;
      var day = dateOnly_(values[i][9]);
      if (!dateMatchesPayMode_(day, periodStart, periodEnd, "unpaid", worker.id)) continue;
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Advances.length) rowValues.push("");
      advances.push({ id: rowValues[0], prevStatus: status });
      rowValues[7] = "deducted";
      rowValues[10] = now;
      writeRow_("Advances", i + 1, rowValues);
      touch_("advances", rowValues[0]);
      upsertAdvanceTransaction_(rowValues[0]);
    }
    items.push({
      workerId: worker.id,
      workerName: worker.name,
      teamId: worker.teamId || "",
      days: unpaid.days,
      wage: unpaid.wage,
      bonus: unpaid.bonus,
      advanced: unpaid.advanced,
      net: unpaid.net,
      advances: advances
    });
  });
  if (!items.length) throw new Error("ไม่มียอดรอจ่ายในช่วงนี้");
  var slip = { url: "", id: "" };
  if (req.slipPhoto) {
    var saved = savePhotos_([req.slipPhoto], "Slips");
    slip.url = saved.urls[0] || "";
    slip.id = saved.ids[0] || "";
  }
  var payout = {
    id: existingId || uid_("PP"),
    paidAt: paidAt,
    periodStart: periodStart,
    periodEnd: periodEnd,
    accountId: req.accountId || "ACC-02",
    note: String(req.note || "").trim(),
    slipUrl: slip.url,
    slipId: slip.id,
    status: "paid",
    totalAmount: items.reduce(function (s, item) { return s + num_(item.net); }, 0),
    workerCount: items.length,
    items: items,
    createdAt: now,
    updatedAt: now,
    voidedAt: ""
  };
  appendRows_("PayrollPayouts", [payrollPayoutToRow_(payout)]);
  touch_("payrollPayouts", payout.id);
  upsertPayrollPayoutTransactions_(payout.id);
  return { id: payout.id, payout: mapPayrollPayout_(payrollPayoutToRowObject_(payout)) };
}

function payrollPayoutToRowObject_(p) {
  return {
    id: p.id,
    paidAt: p.paidAt,
    periodStart: p.periodStart,
    periodEnd: p.periodEnd,
    accountId: p.accountId,
    note: p.note,
    slipUrl: p.slipUrl,
    slipId: p.slipId,
    status: p.status,
    totalAmount: p.totalAmount,
    workerCount: p.workerCount,
    itemsJson: JSON.stringify(p.items || []),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    voidedAt: p.voidedAt
  };
}

function voidPayrollPayout_(req) {
  ensurePayrollSchema_();
  var values = sheetValues_("PayrollPayouts");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== String(req.id)) continue;
    var payout = mapPayrollPayout_(rowsFromValues_([values[0], values[i]])[0]);
    if (payout.status === "voided") return { id: payout.id, payout: payout };
    var now = new Date().toISOString();
    payrollPayoutItems_(payout).forEach(function (item) {
      (item.advances || []).forEach(function (ref) {
        var advValues = sheetValues_("Advances");
        for (var j = 1; j < advValues.length; j++) {
          if (String(advValues[j][0]) !== String(ref.id)) continue;
          if (String(advValues[j][7]) !== "deducted") continue;
          var rowValues = advValues[j].slice();
          while (rowValues.length < SHEETS.Advances.length) rowValues.push("");
          rowValues[7] = ref.prevStatus || "approved";
          rowValues[10] = now;
          writeRow_("Advances", j + 1, rowValues);
          touch_("advances", ref.id);
          upsertAdvanceTransaction_(ref.id);
        }
      });
    });
    var rowValues = values[i].slice();
    while (rowValues.length < SHEETS.PayrollPayouts.length) rowValues.push("");
    rowValues[8] = "voided";
    rowValues[13] = now;
    rowValues[14] = now;
    writeRow_("PayrollPayouts", i + 1, rowValues);
    touch_("payrollPayouts", payout.id);
    payout.status = "voided";
    payout.updatedAt = now;
    payout.voidedAt = now;
    upsertPayrollPayoutTransactions_(payout.id);
    return { id: payout.id, payout: payout };
  }
  throw new Error("ไม่พบรายการจ่ายค่าแรง");
}

function copyDailyPlans_(req) {
  ensureDailyPlanSheet_();
  var targetDate = dateOnly_(req.targetDate || today_());
  if (!targetDate) throw new Error("กรุณาเลือกวันที่ปลายทาง");
  var plans = readSheetSafe_("DailyPlans").map(mapDailyPlan_);
  var sourceDate = dateOnly_(req.sourceDate || "");
  if (!sourceDate) {
    var prev = addDays_(targetDate, -1);
    var hasPrev = plans.some(function (p) { return p.date === prev; });
    if (hasPrev) sourceDate = prev;
    else {
      var earlier = {};
      plans.forEach(function (p) {
        if (p.date && p.date < targetDate) earlier[p.date] = true;
      });
      var keys = Object.keys(earlier).sort();
      sourceDate = keys.length ? keys[keys.length - 1] : "";
    }
  }
  if (!sourceDate) throw new Error("ไม่พบแผนงานวันก่อนให้คัดลอก");
  if (sourceDate === targetDate) throw new Error("วันที่ต้นทางและปลายทางต้องไม่ใช่วันเดียวกัน");
  var existingKeys = {};
  plans.forEach(function (p) {
    if (p.date === targetDate) existingKeys[p.siteId + "|" + p.teamId + "|" + p.taskTitle] = true;
  });
  var copied = 0;
  var skipped = 0;
  var now = new Date().toISOString();
  var inserts = [];
  var copiedIds = [];
  plans.filter(function (p) { return p.date === sourceDate; }).forEach(function (p) {
    var key = p.siteId + "|" + p.teamId + "|" + p.taskTitle;
    if (existingKeys[key]) {
      skipped += 1;
      return;
    }
    existingKeys[key] = true;
    var plan = {
      id: nextDailyPlanId_(true),
      date: targetDate,
      siteId: p.siteId,
      teamId: p.teamId,
      phase: p.phase,
      shift: p.shift || "08:00–17:00",
      taskTitle: p.taskTitle,
      targetNote: p.targetNote,
      plannedWorkers: Math.max(1, num_(p.plannedWorkers) || 1),
      materials: p.materials,
      status: "planned",
      blockerNote: "",
      createdAt: now,
      updatedAt: now
    };
    inserts.push(dailyPlanRow_(plan));
    copiedIds.push(plan.id);
    copied += 1;
  });
  if (inserts.length) appendRows_("DailyPlans", inserts);
  if (_ctx && _ctx.nextDailyPlanSeq) setMeta_("nextDailyPlanSeq", String(_ctx.nextDailyPlanSeq));
  copiedIds.forEach(function (id) { touch_("dailyPlans", id); });
  return { copied: copied, skipped: skipped, sourceDate: sourceDate, targetDate: targetDate };
}

function loadFinanceMaps_() {
  if (_ctx && _ctx.financeMaps) return _ctx.financeMaps;
  var maps = {
    workers: {},
    teams: {},
    contracts: {},
    attendance: readSheetSafe_("Attendance"),
    advances: {},
    milestones: {},
    variations: {}
  };
  readSheetSafe_("Workers").forEach(function (w) { maps.workers[String(w.id)] = w; });
  readSheetSafe_("Teams").forEach(function (t) { maps.teams[String(t.id)] = t; });
  readSheetSafe_("Contracts").forEach(function (c) { maps.contracts[String(c.id)] = c; });
  readSheetSafe_("Advances").forEach(function (a) { maps.advances[String(a.id)] = a; });
  readSheetSafe_("Milestones").forEach(function (m) { maps.milestones[String(m.id)] = m; });
  readSheetSafe_("Variations").forEach(function (v) { maps.variations[String(v.id)] = v; });
  if (_ctx) _ctx.financeMaps = maps;
  return maps;
}

function isLaborAccrualTx_(tx) {
  if (!tx) return false;
  return tx.source === "auto_wage" || tx.source === "auto_bonus" || tx.refType === "wage" || tx.refType === "bonus";
}

function purgeLaborAccrualTransactions_() {
  if (!sheetExists_("Transactions")) return;
  var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
  txRows.forEach(function (tx) {
    if (!isLaborAccrualTx_(tx)) return;
    upsertAutoTransaction_({ refType: tx.refType || (tx.source === "auto_bonus" ? "bonus" : "wage"), refId: tx.refId, remove: true });
  });
}

function payrollFinanceRefId_(payoutId, workerId) {
  return String(payoutId) + ":" + (workerId || "_");
}

function payrollItemSiteId_(maps, item) {
  var worker = maps.workers[String(item && item.workerId)] || null;
  var teamId = (worker && worker.teamId) || (item && item.teamId) || "";
  var team = teamId ? (maps.teams[String(teamId)] || null) : null;
  return team ? (team.siteId || "") : "";
}

function payrollPayoutFinanceSpecs_(payout) {
  var maps = loadFinanceMaps_();
  var specs = [];
  var usedRef = {};
  payrollPayoutItems_(payout).forEach(function (item, index) {
    var amount = num_(item.net);
    if (!(amount > 0)) return;
    var worker = maps.workers[String(item.workerId)] || null;
    var name = item.workerName || (worker ? worker.name : "") || item.workerId || "";
    var siteId = payrollItemSiteId_(maps, item);
    var teamId = (worker && worker.teamId) || item.teamId || "";
    var team = teamId ? (maps.teams[String(teamId)] || null) : null;
    var noteParts = [];
    if (payout.periodStart && payout.periodEnd) noteParts.push("รอบ " + payout.periodStart + " ถึง " + payout.periodEnd);
    if (team && team.name) noteParts.push(team.name);
    if (payout.note) noteParts.push(payout.note);
    var workerKey = String(item.workerId || ("item-" + index));
    if (usedRef[workerKey]) workerKey = workerKey + "-" + index;
    usedRef[workerKey] = true;
    specs.push({
      date: dateOnly_(payout.paidAt) || today_(),
      siteId: siteId || "",
      type: "expense",
      category: financeCategoryName_("CAT-EX-09", "จ่ายค่าแรง"),
      title: "จ่ายค่าแรง " + name,
      counterparty: name,
      amount: amount,
      status: "settled",
      source: "auto_payroll",
      refType: "payroll",
      refId: payrollFinanceRefId_(payout.id, workerKey),
      accountId: financeAccountId_(payout.accountId || "ACC-02"),
      slipUrl: payout.slipUrl || "",
      slipId: payout.slipId || "",
      note: noteParts.join(" · ")
    });
  });
  if (!specs.length && num_(payout.totalAmount) > 0) {
    var fallbackNotes = [];
    if (payout.periodStart && payout.periodEnd) fallbackNotes.push("รอบ " + payout.periodStart + " ถึง " + payout.periodEnd);
    if (payout.note) fallbackNotes.push(payout.note);
    specs.push({
      date: dateOnly_(payout.paidAt) || today_(),
      siteId: "",
      type: "expense",
      category: financeCategoryName_("CAT-EX-09", "จ่ายค่าแรง"),
      title: "จ่ายค่าแรง",
      counterparty: "",
      amount: num_(payout.totalAmount),
      status: "settled",
      source: "auto_payroll",
      refType: "payroll",
      refId: payrollFinanceRefId_(payout.id, "_"),
      accountId: financeAccountId_(payout.accountId || "ACC-02"),
      slipUrl: payout.slipUrl || "",
      slipId: payout.slipId || "",
      note: fallbackNotes.join(" · ")
    });
  }
  return specs;
}

function removePayrollFinanceRows_(payoutId) {
  if (!sheetExists_("Transactions")) return;
  var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
  txRows.forEach(function (tx) {
    if (tx.refType !== "payroll" && tx.source !== "auto_payroll") return;
    var refId = String(tx.refId || "");
    if (refId === String(payoutId) || refId.indexOf(String(payoutId) + ":") === 0) {
      upsertAutoTransaction_({ refType: tx.refType || "payroll", refId: tx.refId, remove: true });
    }
  });
}

function upsertPayrollPayoutTransactions_(payoutId) {
  if (!sheetExists_("Transactions")) return;
  ensurePayrollCategory_();
  var payout = null;
  readSheetSafe_("PayrollPayouts").forEach(function (row) {
    if (String(row.id) === String(payoutId)) payout = mapPayrollPayout_(row);
  });
  if (!payout || payout.status === "voided" || !getOtSettings_().autoSyncFinance) {
    removePayrollFinanceRows_(payoutId);
    return;
  }
  var keep = {};
  payrollPayoutFinanceSpecs_(payout).forEach(function (spec) {
    keep[spec.refId] = true;
    upsertAutoTransaction_(spec);
  });
  var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
  txRows.forEach(function (tx) {
    if (tx.refType !== "payroll") return;
    var refId = String(tx.refId || "");
    var belongs = refId === String(payout.id) || refId.indexOf(String(payout.id) + ":") === 0;
    if (belongs && !keep[refId]) upsertAutoTransaction_({ refType: "payroll", refId: tx.refId, remove: true });
  });
}

function syncPayrollPayoutTransactions_() {
  var keep = {};
  readSheetSafe_("PayrollPayouts").forEach(function (row) {
    var payout = mapPayrollPayout_(row);
    upsertPayrollPayoutTransactions_(payout.id);
    if (payout.status !== "voided" && getOtSettings_().autoSyncFinance) {
      payrollPayoutFinanceSpecs_(payout).forEach(function (spec) { keep[spec.refId] = true; });
    }
  });
  var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
  txRows.forEach(function (tx) {
    if (tx.refType !== "payroll" && tx.source !== "auto_payroll") return;
    if (!keep[tx.refId]) upsertAutoTransaction_({ refType: tx.refType || "payroll", refId: tx.refId, remove: true });
  });
}

function financeCashflowNeedsSync_() {
  if (!sheetExists_("Transactions")) return false;
  var leftover = readSheetSafe_("Transactions").some(function (tx) { return isLaborAccrualTx_(tx); });
  if (leftover) return true;
  if (!getOtSettings_().autoSyncFinance) {
    return readSheetSafe_("Transactions").some(function (tx) { return tx.refType === "payroll" || tx.source === "auto_payroll"; });
  }
  var payoutTx = {};
  readSheetSafe_("Transactions").forEach(function (tx) {
    if (tx.refType === "payroll" || tx.source === "auto_payroll") payoutTx[String(tx.refId)] = true;
  });
  var expected = {};
  var missing = false;
  readSheetSafe_("PayrollPayouts").forEach(function (row) {
    var payout = mapPayrollPayout_(row);
    if (payout.status === "voided") return;
    var specs = payrollPayoutFinanceSpecs_(payout);
    if (!specs.length && num_(payout.totalAmount) > 0) missing = true;
    specs.forEach(function (spec) {
      expected[spec.refId] = true;
      if (!payoutTx[spec.refId]) missing = true;
    });
  });
  if (missing) return true;
  var stale = false;
  Object.keys(payoutTx).forEach(function (refId) {
    if (!expected[refId]) stale = true;
  });
  return stale;
}

function syncAutoTransactions_() {
  ensureFinanceSheets_();
  seedFinanceDefaults_();
  purgeLaborAccrualTransactions_();
  if (!getOtSettings_().autoSyncFinance) {
    var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
    txRows.forEach(function (tx) {
      if (tx.refType === "payroll" || tx.source === "auto_payroll") {
        upsertAutoTransaction_({ refType: tx.refType || "payroll", refId: tx.refId, remove: true });
      }
    });
    flushTransactions_();
    touchReplace_("transactions");
    return { ok: true, skipped: true };
  }
  loadFinanceMaps_();
  var dates = {};
  readSheet_("Attendance").forEach(function (a) { dates[dateOnly_(a.date)] = true; });
  Object.keys(dates).forEach(function (date) { syncWageTransactionsForDate_(date); });
  readSheet_("Advances").forEach(function (adv) { upsertAdvanceTransaction_(adv.id); });
  readSheet_("Milestones").forEach(function (ms) { upsertMilestoneTransaction_(ms.id); });
  readSheet_("Variations").forEach(function (vo) { upsertVariationTransaction_(vo.id); });
  readSheetSafe_("Bonuses").forEach(function (bonus) { upsertBonusTransaction_(bonus.id); });
  syncPayrollPayoutTransactions_();
  flushTransactions_();
  touchReplace_("transactions");
  return { ok: true };
}

function syncWageTransactionsForDate_(date) {
  if (!sheetExists_("Transactions")) return;
  var txRows = (_ctx && _ctx.txState ? _ctx.txState.rows : readSheetSafe_("Transactions")).slice();
  txRows.forEach(function (tx) {
    if ((tx.refType === "wage" || tx.source === "auto_wage") && (!date || String(tx.refId).indexOf(date + ":") === 0 || String(tx.date) === String(date))) {
      upsertAutoTransaction_({ refType: tx.refType || "wage", refId: tx.refId, remove: true });
    }
  });
}

function upsertAdvanceTransaction_(advanceId) {
  if (!sheetExists_("Transactions")) return;
  var maps = loadFinanceMaps_();
  var adv = maps.advances[String(advanceId)] || null;
  if (!adv) {
    readSheet_("Advances").forEach(function (row) { if (String(row.id) === String(advanceId)) adv = row; });
  }
  if (!adv || adv.status === "rejected") {
    upsertAutoTransaction_({ refType: "advance", refId: advanceId, remove: true });
    return;
  }
  var worker = maps.workers[String(adv.workerId)] || null;
  var team = worker ? (maps.teams[String(worker.teamId)] || null) : null;
  var settled = adv.status === "approved" || adv.status === "deducted";
  upsertAutoTransaction_({
    date: dateOnly_(adv.createdAt) || today_(),
    siteId: team ? team.siteId : "",
    type: "expense",
    category: financeCategoryName_("CAT-EX-03", "เงินเบิกรายคน"),
    title: "เบิกเงิน " + (worker ? worker.name : adv.workerId),
    counterparty: worker ? worker.name : "",
    amount: num_(adv.amount),
    status: settled ? "settled" : "pending",
    source: "auto_advance",
    refType: "advance",
    refId: adv.id,
    accountId: financeAccountId_("ACC-03"),
    slipUrl: adv.slipUrl || "",
    slipId: adv.slipId || ""
  });
}

function upsertMilestoneTransaction_(milestoneId) {
  if (!sheetExists_("Transactions")) return;
  var maps = loadFinanceMaps_();
  var ms = maps.milestones[String(milestoneId)] || null;
  if (!ms) {
    readSheet_("Milestones").forEach(function (row) { if (String(row.id) === String(milestoneId)) ms = row; });
  }
  if (!ms || ms.status !== "paid") {
    upsertAutoTransaction_({ refType: "milestone", refId: milestoneId, remove: true });
    return;
  }
  var contract = maps.contracts[String(ms.contractId)] || null;
  upsertAutoTransaction_({
    date: dateOnly_(ms.paidAt) || today_(),
    siteId: contract ? contract.siteId : "",
    type: "expense",
    category: financeCategoryName_("CAT-EX-04", "จ่ายงวดทีมเหมา"),
    title: "จ่าย" + ms.name + (contract ? " · " + contract.title : ""),
    amount: num_(ms.amount),
    status: "settled",
    source: "auto_milestone",
    refType: "milestone",
    refId: ms.id,
    accountId: financeAccountId_("ACC-01")
  });
}

function upsertVariationTransaction_(variationId) {
  if (!sheetExists_("Transactions")) return;
  var maps = loadFinanceMaps_();
  var vo = maps.variations[String(variationId)] || null;
  if (!vo) {
    readSheet_("Variations").forEach(function (row) { if (String(row.id) === String(variationId)) vo = row; });
  }
  if (!vo) {
    upsertAutoTransaction_({ refType: "variation", refId: variationId, remove: true });
    return;
  }
  var contract = maps.contracts[String(vo.contractId)] || null;
  var isReduce = vo.type === "reduce";
  upsertAutoTransaction_({
    date: dateOnly_(vo.date) || today_(),
    siteId: contract ? contract.siteId : "",
    type: isReduce ? "expense" : "income",
    category: isReduce ? financeCategoryName_("CAT-EX-07", "ค่าใช้จ่ายอื่น") : financeCategoryName_("CAT-IN-03", "งานเพิ่ม (VO)"),
    title: (isReduce ? "งานลด · " : "งานเพิ่ม · ") + vo.title,
    amount: num_(vo.amount),
    status: "pending",
    source: "auto_variation",
    refType: "variation",
    refId: vo.id,
    note: vo.note || ""
  });
}

function transactionToRow_(r) {
  return SHEETS.Transactions.map(function (h) { return r[h] != null ? r[h] : ""; });
}

function ensureTxState_() {
  if (!_ctx) return null;
  if (_ctx.txState) return _ctx.txState;
  ensureFinanceSheets_();
  var rows = readSheetSafe_("Transactions").map(cloneRow_);
  var byRef = {};
  var byId = {};
  rows.forEach(function (r) {
    byId[String(r.id)] = r;
    if (r.refType) byRef[String(r.refType) + "|" + String(r.refId)] = r;
  });
  _ctx.txState = {
    rows: rows,
    byRef: byRef,
    byId: byId,
    dirty: false,
    removedIds: {},
    upsertedIds: {}
  };
  return _ctx.txState;
}

function flushTransactions_() {
  if (!_ctx || !_ctx.txState || !_ctx.txState.dirty) return;
  var sheet = sheet_("Transactions");
  var width = SHEETS.Transactions.length;
  var last = sheet.getLastRow();
  if (last > 1) {
    sheet.getRange(2, 1, last - 1, Math.max(width, sheet.getLastColumn() || width)).clearContent();
  }
  var rows = _ctx.txState.rows.map(transactionToRow_);
  if (rows.length) sheet.getRange(2, 1, rows.length, width).setValues(rows);
  var kept = _ctx.txState;
  invalidateSheet_("Transactions");
  _ctx.txState = kept;
  _ctx.txState.dirty = false;
  _ctx.tables.Transactions = kept.rows.map(cloneRow_);
}

function upsertAutoTransactionImmediate_(spec) {
  ensureFinanceSheets_();
  var sheet = sheet_("Transactions");
  var values = sheet.getDataRange().getValues();
  var found = 0;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][11]) === String(spec.refType) && String(values[i][12]) === String(spec.refId)) {
      found = i + 1;
      break;
    }
  }
  if (spec.remove) {
    if (found) sheet.deleteRow(found);
    return null;
  }
  var now = new Date().toISOString();
  var row = [
    found ? values[found - 1][0] : uid_("TX"),
    spec.date || today_(),
    spec.siteId || "",
    spec.type || "expense",
    spec.category || "",
    spec.title || "",
    spec.counterparty || "",
    spec.accountId || "ACC-01",
    num_(spec.amount),
    spec.status || "settled",
    spec.source || "auto",
    spec.refType || "",
    spec.refId || "",
    spec.slipUrl || "",
    spec.slipId || "",
    spec.note || "",
    found ? values[found - 1][16] : now,
    now
  ];
  if (found) sheet.getRange(found, 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
  return { id: row[0] };
}

function upsertAutoTransaction_(spec) {
  if (!_ctx) return upsertAutoTransactionImmediate_(spec);
  if (!sheetExists_("Transactions")) {
    try { ensureFinanceSheets_(); } catch (err) { return null; }
  }
  var state = ensureTxState_();
  var key = String(spec.refType) + "|" + String(spec.refId);
  var existing = state.byRef[key];
  if (spec.remove) {
    if (existing) {
      state.removedIds[String(existing.id)] = true;
      delete state.upsertedIds[String(existing.id)];
      delete state.byRef[key];
      delete state.byId[String(existing.id)];
      state.rows = state.rows.filter(function (r) { return String(r.id) !== String(existing.id); });
      state.dirty = true;
      touchRemove_("transactions", existing.id);
    }
    return null;
  }
  var now = new Date().toISOString();
  var row = {
    id: existing ? existing.id : uid_("TX"),
    date: spec.date || today_(),
    siteId: spec.siteId || "",
    type: spec.type || "expense",
    category: spec.category || "",
    title: spec.title || "",
    counterparty: spec.counterparty || "",
    accountId: spec.accountId || "ACC-01",
    amount: num_(spec.amount),
    status: spec.status || "settled",
    source: spec.source || "auto",
    refType: spec.refType || "",
    refId: spec.refId || "",
    slipUrl: spec.slipUrl || "",
    slipId: spec.slipId || "",
    note: spec.note || "",
    createdAt: existing ? (existing.createdAt || now) : now,
    updatedAt: now
  };
  if (existing) {
    Object.keys(row).forEach(function (k) { existing[k] = row[k]; });
    state.upsertedIds[String(existing.id)] = true;
    touch_("transactions", existing.id);
  } else {
    state.rows.push(row);
    state.byRef[key] = row;
    state.byId[String(row.id)] = row;
    state.upsertedIds[String(row.id)] = true;
    touch_("transactions", row.id);
  }
  state.dirty = true;
  return { id: row.id };
}

function recalcContractPaid_(contractId) {
  var paid = 0;
  var all = 0;
  var done = 0;
  readSheet_("Milestones").forEach(function (m) {
    if (m.contractId !== contractId) return;
    all++;
    if (m.status === "paid") {
      done++;
      paid += num_(m.amount);
    }
  });
  var values = sheetValues_("Contracts");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(contractId)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Contracts.length) rowValues.push("");
      rowValues[6] = paid;
      rowValues[8] = all ? Math.round((done / all) * 100) : 0;
      rowValues[9] = all && done === all ? "completed" : "active";
      writeRow_("Contracts", i + 1, rowValues);
      return;
    }
  }
}

function savePhotos_(photos, subfolder) {
  var urls = [];
  var ids = [];
  (photos || []).forEach(function (photo, idx) {
    if (!photo) return;
    if (String(photo).indexOf("http") === 0) {
      urls.push(photo);
      ids.push("");
      return;
    }
    var raw = String(photo);
    var comma = raw.indexOf(",");
    var b64 = comma >= 0 ? raw.slice(comma + 1) : raw;
    var blob = Utilities.newBlob(Utilities.base64Decode(b64), "image/jpeg", "photo-" + Date.now() + "-" + idx + ".jpg");
    var folders = ensurePhotoFolders_();
    var folder = folders.progress;
    if (subfolder === "Slips") folder = folders.slips;
    if (subfolder === "Finance_Slips") folder = folders.financeSlips;
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    ids.push(file.getId());
    urls.push("https://drive.google.com/uc?export=view&id=" + file.getId());
  });
  return { urls: urls, ids: ids };
}

function ensurePhotoFolders_() {
  var props = PropertiesService.getScriptProperties();
  var rootId = props.getProperty("PHOTO_FOLDER_ID");
  var root = null;
  if (rootId) {
    try { root = DriveApp.getFolderById(rootId); } catch (err) { root = null; }
  }
  if (!root) {
    var found = DriveApp.getFoldersByName(PHOTO_ROOT_NAME);
    root = found.hasNext() ? found.next() : DriveApp.createFolder(PHOTO_ROOT_NAME);
    props.setProperty("PHOTO_FOLDER_ID", root.getId());
  }
  return {
    root: root,
    progress: childFolder_(root, "Progress"),
    slips: childFolder_(root, "Slips"),
    financeSlips: childFolder_(root, "Finance_Slips")
  };
}

function childFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function checkToken_(req) {
  var expected = PropertiesService.getScriptProperties().getProperty("API_TOKEN") || "";
  if (!expected) return;
  if (String(req.token || "") !== String(expected)) throw new Error("รหัส API ไม่ถูกต้อง");
}

function ensureHeader_(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    var current = sheet.getRange(1, 1, 1, Math.max(headers.length, sheet.getLastColumn() || 1)).getValues()[0];
    var missing = headers.some(function (h, i) { return String(current[i] || "") !== h; });
    if (missing && lastRow === 1 && current.join("") === "") {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else if (String(current[0] || "") !== headers[0]) {
      sheet.insertRowBefore(1);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else {
      var existing = sheet.getRange(1, 1, 1, sheet.getLastColumn() || 1).getValues()[0].map(function (h) { return String(h || ""); });
      headers.forEach(function (header) {
        if (existing.indexOf(header) < 0) {
          var nextCol = (sheet.getLastColumn() || existing.length) + 1;
          sheet.getRange(1, nextCol).setValue(header);
          existing.push(header);
        }
      });
    }
  }
  sheet.getRange(1, 1, 1, Math.max(headers.length, sheet.getLastColumn() || headers.length))
    .setFontWeight("bold")
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);
}

function sheet_(name) {
  var ss = ss_();
  var sheet = (_ctx && _ctx.sheets[name]) || ss.getSheetByName(name);
  if (!sheet) throw new Error("ยังไม่ได้สร้างชีต " + name + " กรุณารัน setupDatabase ก่อน");
  if (_ctx) _ctx.sheets[name] = sheet;
  return sheet;
}

function sheetExists_(name) {
  if (_ctx && _ctx.sheets[name]) return true;
  var sheet = ss_().getSheetByName(name);
  if (sheet && _ctx) _ctx.sheets[name] = sheet;
  return Boolean(sheet);
}

function ensureFinanceSheets_() {
  var ss = ss_();
  ["Transactions", "Categories", "Accounts"].forEach(function (name) {
    var sheet = (_ctx && _ctx.sheets[name]) || ss.getSheetByName(name) || ss.insertSheet(name);
    if (_ctx) _ctx.sheets[name] = sheet;
    ensureHeader_(sheet, SHEETS[name]);
  });
}

function sheetValues_(name) {
  if (_ctx && Object.prototype.hasOwnProperty.call(_ctx.raw, name)) return _ctx.raw[name];
  var values = sheet_(name).getDataRange().getValues();
  if (_ctx) _ctx.raw[name] = values;
  return values;
}

function rowsFromValues_(values) {
  if (!values || values.length < 2) return [];
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    if (values[i].join("") === "") continue;
    var obj = {};
    headers.forEach(function (h, idx) { obj[h] = values[i][idx]; });
    rows.push(obj);
  }
  return rows;
}

function readSheet_(name) {
  if (_ctx && _ctx.tables[name]) return _ctx.tables[name];
  var rows = rowsFromValues_(sheetValues_(name));
  if (_ctx) _ctx.tables[name] = rows;
  return rows;
}

function readSheetCached_(name) {
  return readSheet_(name);
}

function readSheetSafe_(name) {
  if (!sheetExists_(name)) return [];
  return readSheet_(name);
}

function writeRow_(name, rowIndex, rowValues) {
  sheet_(name).getRange(rowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  invalidateSheet_(name);
}

function appendRows_(name, rows) {
  if (!rows || !rows.length) return;
  var sheet = sheet_(name);
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  invalidateSheet_(name);
}

function setMeta_(key, value) {
  var values = sheetValues_("Meta");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(key)) {
      sheet_("Meta").getRange(i + 1, 2).setValue(value);
      invalidateSheet_("Meta");
      return;
    }
  }
  sheet_("Meta").appendRow([key, value]);
  invalidateSheet_("Meta");
}

function getMeta_(key) {
  var rows = readSheet_("Meta");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].key) === String(key)) return rows[i].value;
  }
  return "";
}

function workerSeq_(value) {
  var m = String(value || "").match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) || 0 : 0;
}

function formatWorkerCode_(seq) {
  var s = String(seq);
  while (s.length < 3) s = "0" + s;
  return "W-" + s;
}

function nextWorkerCode_(deferMeta) {
  var used = {};
  var max = 0;
  readSheet_("Workers").forEach(function (w) {
    var n = Math.max(workerSeq_(w.code), workerSeq_(w.id));
    if (n > max) max = n;
    if (w.code) used[String(w.code)] = true;
    if (w.id) used[String(w.id)] = true;
  });
  if (_ctx && _ctx.pendingWorkerCodes) {
    _ctx.pendingWorkerCodes.forEach(function (code) {
      var n = workerSeq_(code);
      if (n > max) max = n;
      used[String(code)] = true;
    });
  }
  var seq = max + 1;
  var code = formatWorkerCode_(seq);
  while (used[code]) {
    seq += 1;
    code = formatWorkerCode_(seq);
  }
  if (!deferMeta) setMeta_("nextWorkerSeq", String(seq + 1));
  else if (_ctx) {
    _ctx.pendingWorkerCodes = _ctx.pendingWorkerCodes || [];
    _ctx.pendingWorkerCodes.push(code);
  }
  return code;
}

function recountTeam_(teamId) {
  if (!teamId) return;
  var count = readSheet_("Workers").filter(function (w) {
    return String(w.teamId) === String(teamId) && String(w.active) !== "false";
  }).length;
  var values = sheetValues_("Teams");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(teamId)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Teams.length) rowValues.push("");
      rowValues[5] = count;
      writeRow_("Teams", i + 1, rowValues);
      touch_("teams", teamId);
      return;
    }
  }
}

function findSiteRow_(siteId) {
  var sheet = sheet_("Sites");
  var values = sheetValues_("Sites");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(siteId)) return { row: i + 1, values: values[i], sheet: sheet };
  }
  throw new Error("ไม่พบไซต์");
}

function normalizePhases_(raw, type, progress) {
  var phases = Array.isArray(raw) ? raw : parseJson_(raw, []);
  if (!phases.length && String(type) === "construction") return defaultPhases_(progress);
  return (phases || []).map(function (p) {
    return {
      name: p.name,
      progress: num_(p.progress),
      custom: p.custom === true || DEFAULT_PHASE_NAMES.indexOf(p.name) < 0
    };
  });
}

function averageProgress_(phases) {
  if (!phases || !phases.length) return 0;
  return Math.round(phases.reduce(function (s, p) { return s + num_(p.progress); }, 0) / phases.length);
}

function writeSitePhases_(row, phases) {
  var values = sheetValues_("Sites");
  var rowValues = (values[row - 1] || []).slice();
  while (rowValues.length < SHEETS.Sites.length) rowValues.push("");
  rowValues[8] = averageProgress_(phases);
  rowValues[9] = JSON.stringify(phases || []);
  writeRow_("Sites", row, rowValues);
}

function updateSiteField_(siteId, field, value) {
  var col = { progress: 9 }[field];
  if (!col) return;
  var values = sheetValues_("Sites");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(siteId)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Sites.length) rowValues.push("");
      rowValues[col - 1] = value;
      writeRow_("Sites", i + 1, rowValues);
      return;
    }
  }
}

function updateContractField_(contractId, field, value) {
  var col = { progress: 9 }[field];
  if (!col) return;
  var values = sheetValues_("Contracts");
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(contractId)) {
      var rowValues = values[i].slice();
      while (rowValues.length < SHEETS.Contracts.length) rowValues.push("");
      rowValues[col - 1] = value;
      writeRow_("Contracts", i + 1, rowValues);
      return;
    }
  }
}

function mapLog_(r) {
  return {
    id: r.id,
    siteId: r.siteId,
    teamId: r.teamId,
    contractId: r.contractId,
    date: dateOnly_(r.date),
    percent: num_(r.percent),
    note: r.note,
    photos: parseJson_(r.photoUrls, []),
    photoIds: parseJson_(r.photoIds, []),
    createdAt: r.createdAt
  };
}

function defaultPhases_(base) {
  var n = num_(base);
  return [
    { name: "งานดิน/ฐานราก", progress: Math.min(100, n + 30), custom: false },
    { name: "โครงสร้าง ค.ส.ล.", progress: Math.min(100, n + 10), custom: false },
    { name: "ก่ออิฐ/ฉาบปูน", progress: Math.max(0, n - 5), custom: false },
    { name: "กระเบื้อง/สถาปัตย์", progress: Math.max(0, n - 25), custom: false },
    { name: "ระบบไฟ/ประปา", progress: Math.max(0, n - 15), custom: false }
  ];
}

function boolish_(value, fallback) {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
}

function normalizeOtSettings_(raw) {
  raw = raw && typeof raw === "object" ? raw : {};
  var hours = num_(raw.workHoursPerDay);
  return {
    mode: raw.mode === "fixed" ? "fixed" : "multiplier",
    multiplier: num_(raw.multiplier) > 0 ? num_(raw.multiplier) : DEFAULT_OT_SETTINGS.multiplier,
    workHoursPerDay: hours > 0 ? hours : DEFAULT_OT_SETTINGS.workHoursPerDay,
    fixedRate: raw.fixedRate === "" || raw.fixedRate == null ? DEFAULT_OT_SETTINGS.fixedRate : num_(raw.fixedRate),
    rounding: raw.rounding === "exact" ? "exact" : "round",
    allowWorkerOverride: boolish_(raw.allowWorkerOverride, true),
    autoSyncFinance: boolish_(raw.autoSyncFinance, true)
  };
}

function getOtSettings_() {
  if (_ctx && _ctx.otSettings) return _ctx.otSettings;
  var stored = parseJson_(getMeta_("otSettings"), null);
  var settings = normalizeOtSettings_(stored || DEFAULT_OT_SETTINGS);
  if (_ctx) _ctx.otSettings = settings;
  return settings;
}

function roundMoney_(amount, rounding) {
  var n = num_(amount);
  if (rounding === "exact") return Math.round(n * 100) / 100;
  return Math.round(n);
}

function resolveOtRule_(worker, settings) {
  settings = normalizeOtSettings_(settings || getOtSettings_());
  var requested = worker && worker.otRule ? String(worker.otRule) : "global";
  var useOverride = settings.allowWorkerOverride && requested && requested !== "global";
  if (useOverride && requested === "mult_1") {
    return { id: requested, mode: "multiplier", multiplier: 1, workHoursPerDay: settings.workHoursPerDay, fixedRate: settings.fixedRate, rounding: settings.rounding, label: "ตัวคูณ 1.0x" };
  }
  if (useOverride && requested === "mult_15") {
    return { id: requested, mode: "multiplier", multiplier: 1.5, workHoursPerDay: settings.workHoursPerDay, fixedRate: settings.fixedRate, rounding: settings.rounding, label: "ตัวคูณ 1.5x" };
  }
  if (useOverride && requested === "mult_2") {
    return { id: requested, mode: "multiplier", multiplier: 2, workHoursPerDay: settings.workHoursPerDay, fixedRate: settings.fixedRate, rounding: settings.rounding, label: "ตัวคูณ 2.0x" };
  }
  if (useOverride && requested === "fixed_100") {
    return { id: requested, mode: "fixed", multiplier: settings.multiplier, workHoursPerDay: settings.workHoursPerDay, fixedRate: 100, rounding: settings.rounding, label: "เหมา 100 บาท/ชม." };
  }
  if (useOverride && requested === "fixed_150") {
    return { id: requested, mode: "fixed", multiplier: settings.multiplier, workHoursPerDay: settings.workHoursPerDay, fixedRate: 150, rounding: settings.rounding, label: "เหมา 150 บาท/ชม." };
  }
  return {
    id: "global",
    mode: settings.mode,
    multiplier: settings.multiplier,
    workHoursPerDay: settings.workHoursPerDay,
    fixedRate: settings.fixedRate,
    rounding: settings.rounding,
    label: settings.mode === "fixed"
      ? ("เรทกลาง · เหมา " + settings.fixedRate + " บาท/ชม.")
      : ("เรทกลาง · ตัวคูณ " + settings.multiplier + "x")
  };
}

function otHourlyRate_(dailyRate, worker, settings) {
  var rule = resolveOtRule_(worker, settings);
  if (rule.mode === "fixed") return num_(rule.fixedRate);
  var hours = num_(rule.workHoursPerDay) || 8;
  return num_(dailyRate) / hours * num_(rule.multiplier);
}

function wageBreakdown_(rate, status, ot, worker, settings) {
  settings = normalizeOtSettings_(settings || getOtSettings_());
  rate = num_(rate);
  ot = num_(ot);
  var rule = resolveOtRule_(worker, settings);
  var base = status === "present" ? rate : status === "half" ? rate / 2 : 0;
  var hourly = otHourlyRate_(rate, worker, settings);
  var otPayRaw = status === "absent" ? 0 : ot * hourly;
  var total = roundMoney_(base + otPayRaw, settings.rounding);
  return {
    base: roundMoney_(base, settings.rounding),
    otHours: status === "absent" ? 0 : ot,
    otPay: status === "absent" ? 0 : roundMoney_(total - roundMoney_(base, settings.rounding), settings.rounding),
    hourly: hourly,
    total: total,
    rule: rule,
    ruleLabel: rule.label
  };
}

function wageOf_(rate, status, ot, worker, settings) {
  return wageBreakdown_(rate, status, ot, worker, settings).total;
}

function valuesRowId_(rowNumber, values) {
  if (!rowNumber) return "";
  return values[rowNumber - 1][0];
}

function ensureSitesSchema_() {
  var ss = ss_();
  var sites = (_ctx && _ctx.sheets.Sites) || ss.getSheetByName("Sites");
  if (!sites) return;
  if (_ctx) _ctx.sheets.Sites = sites;
  ensureHeader_(sites, SHEETS.Sites);
  invalidateSheet_("Sites");
}

function deleteRowsWhere_(sheetName, collection, matchFn) {
  if (!sheetExists_(sheetName)) return [];
  var values = sheetValues_(sheetName);
  var removed = [];
  var i;
  for (i = values.length - 1; i >= 1; i--) {
    if (!values[i] || values[i][0] === "" || values[i][0] == null) continue;
    var obj = {};
    (SHEETS[sheetName] || []).forEach(function (header, idx) { obj[header] = values[i][idx]; });
    if (!matchFn(obj, values[i])) continue;
    sheet_(sheetName).deleteRow(i + 1);
    removed.push(String(values[i][0]));
    if (collection) touchRemove_(collection, values[i][0]);
  }
  if (removed.length) invalidateSheet_(sheetName);
  return removed;
}

function writeSheetRowById_(sheetName, id, patchFn) {
  var values = sheetValues_(sheetName);
  var i;
  for (i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== String(id)) continue;
    var rowValues = values[i].slice();
    while (rowValues.length < SHEETS[sheetName].length) rowValues.push("");
    patchFn(rowValues, values[i]);
    writeRow_(sheetName, i + 1, rowValues);
    return rowValues;
  }
  return null;
}

function clearConfirmationsForTeams_(teamIds) {
  var conf = parseJson_(getMeta_("confirmations"), {});
  var changed = false;
  Object.keys(conf || {}).forEach(function (key) {
    var teamId = String(key).split("|")[1];
    if (teamIds.indexOf(teamId) >= 0) {
      delete conf[key];
      changed = true;
    }
  });
  if (changed) {
    setMeta_("confirmations", JSON.stringify(conf));
    if (_ctx) _ctx.includeConfirmations = true;
  }
}

function updateSite_(req) {
  ensureSitesSchema_();
  var siteId = String(req.id || req.siteId || "").trim();
  var found = findSiteRow_(siteId);
  var rowValues = found.values.slice();
  while (rowValues.length < SHEETS.Sites.length) rowValues.push("");
  var name = String(req.name || rowValues[1] || "").trim();
  if (!name) throw new Error("กรุณาใส่ชื่องาน");
  var nextType = req.type != null ? resolveWorkTypeId_(req.type) : rowValues[3];
  rowValues[1] = name;
  if (req.location != null) rowValues[2] = req.location;
  if (req.foreman != null) rowValues[4] = req.foreman;
  if (req.budget != null) rowValues[5] = num_(req.budget);
  if (req.headcount != null) rowValues[6] = num_(req.headcount);
  if (req.dueDate != null) rowValues[7] = req.dueDate;
  rowValues[3] = nextType;
  if (req.status != null) rowValues[11] = req.status === "completed" ? "completed" : "active";
  var phases = normalizePhases_(rowValues[9], nextType, rowValues[8]);
  if (usesConstructionPhases_(nextType) && !phases.length) phases = defaultPhases_(rowValues[8]);
  rowValues[9] = JSON.stringify(phases);
  writeRow_("Sites", found.row, rowValues);
  touch_("sites", siteId);
  var teamId = "";
  readSheet_("Teams").forEach(function (team) {
    if (String(team.siteId) !== siteId) return;
    teamId = team.id;
    writeSheetRowById_("Teams", team.id, function (vals) {
      if (req.teamName) vals[1] = req.teamName;
      vals[3] = nextType;
      if (req.foreman != null) vals[4] = req.foreman;
      if (req.headcount != null) vals[5] = num_(req.headcount);
    });
    touch_("teams", team.id);
  });
  var contractId = "";
  readSheet_("Contracts").forEach(function (contract) {
    if (String(contract.siteId) === siteId) contractId = contract.id;
  });
  if (nextType === "contract" && !contractId) {
    var created = addContract_({
      siteId: siteId,
      title: name,
      teamId: teamId,
      totalValue: req.budget != null ? req.budget : rowValues[5],
      dueDate: req.dueDate != null ? req.dueDate : rowValues[7]
    });
    contractId = created.id;
  } else if (contractId) {
    writeSheetRowById_("Contracts", contractId, function (vals) {
      vals[2] = name;
      if (req.budget != null) vals[4] = num_(req.budget);
      if (req.dueDate != null) vals[7] = req.dueDate;
      if (req.status != null) vals[9] = req.status === "completed" ? "completed" : (vals[9] || "active");
    });
    touch_("contracts", contractId);
  }
  return { id: siteId, siteId: siteId, teamId: teamId, contractId: contractId };
}

function deleteSite_(req) {
  var siteId = String(req.id || req.siteId || "").trim();
  findSiteRow_(siteId);
  var teamIds = [];
  readSheet_("Teams").forEach(function (team) {
    if (String(team.siteId) === siteId) teamIds.push(String(team.id));
  });
  var contractIds = [];
  readSheet_("Contracts").forEach(function (contract) {
    if (String(contract.siteId) === siteId) contractIds.push(String(contract.id));
  });
  readSheet_("Workers").forEach(function (worker) {
    if (teamIds.indexOf(String(worker.teamId)) < 0) return;
    writeSheetRowById_("Workers", worker.id, function (vals) { vals[4] = ""; });
    touch_("workers", worker.id);
  });
  deleteRowsWhere_("Attendance", "attendance", function (row) { return teamIds.indexOf(String(row.teamId)) >= 0; });
  deleteRowsWhere_("TeamLogs", "teamLogs", function (row) { return teamIds.indexOf(String(row.teamId)) >= 0; });
  deleteRowsWhere_("DailyPlans", "dailyPlans", function (row) {
    return String(row.siteId) === siteId || teamIds.indexOf(String(row.teamId)) >= 0;
  });
  deleteRowsWhere_("ProgressLogs", "progressLogs", function (row) {
    return String(row.siteId) === siteId || contractIds.indexOf(String(row.contractId)) >= 0;
  });
  deleteRowsWhere_("Milestones", "milestones", function (row) { return contractIds.indexOf(String(row.contractId)) >= 0; });
  deleteRowsWhere_("Variations", "variations", function (row) { return contractIds.indexOf(String(row.contractId)) >= 0; });
  deleteRowsWhere_("Contracts", "contracts", function (row) { return String(row.siteId) === siteId; });
  deleteRowsWhere_("Teams", "teams", function (row) { return String(row.siteId) === siteId; });
  deleteRowsWhere_("Sites", "sites", function (row) { return String(row.id) === siteId; });
  readSheetSafe_("Transactions").forEach(function (tx) {
    if (String(tx.siteId) !== siteId) return;
    writeSheetRowById_("Transactions", tx.id, function (vals) { vals[2] = ""; });
    touch_("transactions", tx.id);
  });
  clearConfirmationsForTeams_(teamIds);
  syncAutoTransactions_();
  return { id: siteId };
}

function deleteWorker_(req) {
  var workerId = String(req.id || "").trim();
  var worker = null;
  readSheet_("Workers").forEach(function (row) {
    if (String(row.id) === workerId || String(row.code) === workerId) worker = row;
  });
  if (!worker) throw new Error("ไม่พบคนงาน");
  var teamId = worker.teamId;
  deleteRowsWhere_("Attendance", "attendance", function (row) { return String(row.workerId) === String(worker.id); });
  deleteRowsWhere_("Advances", "advances", function (row) { return String(row.workerId) === String(worker.id); });
  deleteRowsWhere_("Bonuses", "bonuses", function (row) { return String(row.workerId) === String(worker.id); });
  deleteRowsWhere_("Workers", "workers", function (row) { return String(row.id) === String(worker.id); });
  if (teamId) recountTeam_(teamId);
  syncAutoTransactions_();
  return { id: worker.id };
}

function updateWorkType_(req) {
  var id = String(req.id || "").trim();
  var label = normalizeWorkTypeLabel_(req.label || req.name);
  if (!id) throw new Error("ไม่พบประเภทงาน");
  if (!label) throw new Error("กรุณาใส่ชื่อประเภทงาน");
  var types = getWorkTypes_();
  var row = findWorkType_(types, id);
  if (!row || row.id !== id) throw new Error("ไม่พบประเภทงาน");
  var clash = findWorkType_(types, label);
  if (clash && clash.id !== id) throw new Error("มีประเภทงานนี้อยู่แล้ว");
  row.label = label;
  persistCustomWorkTypes_(types);
  if (row.isSystem) {
    var stored = parseJson_(getMeta_("workTypeLabels"), {});
    stored[id] = label;
    setMeta_("workTypeLabels", JSON.stringify(stored));
  }
  if (_ctx) _ctx.includeWorkTypes = true;
  return { id: id, workType: row };
}

function deleteWorkType_(req) {
  var id = String(req.id || "").trim();
  var types = getWorkTypes_();
  var row = findWorkType_(types, id);
  if (!row || row.id !== id) throw new Error("ไม่พบประเภทงาน");
  if (row.isSystem || isSystemWorkType_(id)) throw new Error("ลบประเภทงานเริ่มต้นไม่ได้ แต่เปลี่ยนชื่อได้");
  readSheet_("Sites").forEach(function (site) {
    if (String(site.type) !== id) return;
    writeSheetRowById_("Sites", site.id, function (vals) { vals[3] = "construction"; });
    touch_("sites", site.id);
  });
  readSheet_("Teams").forEach(function (team) {
    if (String(team.workType) !== id) return;
    writeSheetRowById_("Teams", team.id, function (vals) { vals[3] = "construction"; });
    touch_("teams", team.id);
  });
  persistCustomWorkTypes_(types.filter(function (item) { return item.id !== id; }));
  return { id: id };
}

function updateTeam_(req) {
  var teamId = String(req.id || "").trim();
  var found = writeSheetRowById_("Teams", teamId, function (vals) {
    var name = String(req.name || vals[1] || "").trim();
    if (!name) throw new Error("กรุณาใส่ชื่อทีม");
    vals[1] = name;
    if (req.siteId != null) vals[2] = req.siteId;
    if (req.workType != null) vals[3] = resolveWorkTypeId_(req.workType);
    if (req.foreman != null) vals[4] = req.foreman;
  });
  if (!found) throw new Error("ไม่พบทีม");
  recountTeam_(teamId);
  touch_("teams", teamId);
  return { id: teamId };
}

function deleteTeam_(req) {
  var teamId = String(req.id || "").trim();
  var exists = false;
  readSheet_("Teams").forEach(function (team) { if (String(team.id) === teamId) exists = true; });
  if (!exists) throw new Error("ไม่พบทีม");
  readSheet_("Workers").forEach(function (worker) {
    if (String(worker.teamId) !== teamId) return;
    writeSheetRowById_("Workers", worker.id, function (vals) { vals[4] = ""; });
    touch_("workers", worker.id);
  });
  readSheet_("Contracts").forEach(function (contract) {
    if (String(contract.teamId) !== teamId) return;
    writeSheetRowById_("Contracts", contract.id, function (vals) { vals[3] = ""; });
    touch_("contracts", contract.id);
  });
  deleteRowsWhere_("Attendance", "attendance", function (row) { return String(row.teamId) === teamId; });
  deleteRowsWhere_("TeamLogs", "teamLogs", function (row) { return String(row.teamId) === teamId; });
  deleteRowsWhere_("DailyPlans", "dailyPlans", function (row) { return String(row.teamId) === teamId; });
  deleteRowsWhere_("Teams", "teams", function (row) { return String(row.id) === teamId; });
  clearConfirmationsForTeams_([teamId]);
  syncAutoTransactions_();
  return { id: teamId };
}

function deleteAttendance_(req) {
  var id = String(req.id || "").trim();
  var removed = deleteRowsWhere_("Attendance", "attendance", function (row) { return String(row.id) === id; });
  if (!removed.length) throw new Error("ไม่พบบันทึกเช็กชื่อ");
  syncAutoTransactions_();
  return { id: id };
}

function updateTeamLog_(req) {
  var found = writeSheetRowById_("TeamLogs", req.id, function (vals) {
    if (req.date) vals[1] = req.date;
    if (req.output != null) vals[3] = req.output;
  });
  if (!found) throw new Error("ไม่พบบันทึกผลงานทีม");
  touch_("teamLogs", req.id);
  return { id: req.id };
}

function deleteTeamLog_(req) {
  var removed = deleteRowsWhere_("TeamLogs", "teamLogs", function (row) { return String(row.id) === String(req.id); });
  if (!removed.length) throw new Error("ไม่พบบันทึกผลงานทีม");
  return { id: req.id };
}

function updateProgressLog_(req) {
  var siteId = "";
  var contractId = "";
  var found = writeSheetRowById_("ProgressLogs", req.id, function (vals) {
    siteId = vals[1];
    contractId = vals[3];
    if (req.date) vals[4] = req.date;
    if (req.percent != null) vals[5] = num_(req.percent);
    if (req.note != null) vals[6] = req.note;
  });
  if (!found) throw new Error("ไม่พบบันทึกความคืบหน้า");
  if (siteId && req.percent != null) updateSiteField_(siteId, "progress", num_(req.percent));
  if (contractId && req.percent != null) updateContractField_(contractId, "progress", num_(req.percent));
  touch_("progressLogs", req.id);
  if (siteId) touch_("sites", siteId);
  if (contractId) touch_("contracts", contractId);
  return { id: req.id, siteId: siteId, contractId: contractId };
}

function deleteProgressLog_(req) {
  var removed = deleteRowsWhere_("ProgressLogs", "progressLogs", function (row) { return String(row.id) === String(req.id); });
  if (!removed.length) throw new Error("ไม่พบบันทึกความคืบหน้า");
  return { id: req.id };
}

function updateContract_(req) {
  var found = writeSheetRowById_("Contracts", req.id, function (vals) {
    if (req.title != null) {
      var title = String(req.title).trim();
      if (!title) throw new Error("กรุณาใส่ชื่อสัญญา");
      vals[2] = title;
    }
    if (req.totalValue != null) vals[4] = num_(req.totalValue);
    if (req.retentionPct != null) vals[5] = num_(req.retentionPct);
    if (req.dueDate != null) vals[7] = req.dueDate;
    if (req.progress != null) vals[8] = num_(req.progress);
    if (req.status != null) vals[9] = req.status === "completed" ? "completed" : "active";
  });
  if (!found) throw new Error("ไม่พบสัญญา");
  touch_("contracts", req.id);
  return { id: req.id };
}

function deleteContract_(req) {
  var contractId = String(req.id || "").trim();
  var exists = false;
  readSheet_("Contracts").forEach(function (row) { if (String(row.id) === contractId) exists = true; });
  if (!exists) throw new Error("ไม่พบสัญญา");
  deleteRowsWhere_("Milestones", "milestones", function (row) { return String(row.contractId) === contractId; });
  deleteRowsWhere_("Variations", "variations", function (row) { return String(row.contractId) === contractId; });
  deleteRowsWhere_("ProgressLogs", "progressLogs", function (row) { return String(row.contractId) === contractId; });
  deleteRowsWhere_("Contracts", "contracts", function (row) { return String(row.id) === contractId; });
  syncAutoTransactions_();
  return { id: contractId };
}

function updateMilestone_(req) {
  var contractId = "";
  var found = writeSheetRowById_("Milestones", req.id, function (vals) {
    contractId = vals[1];
    if (req.name != null) {
      var name = String(req.name).trim();
      if (!name) throw new Error("กรุณาใส่ชื่องวดงาน");
      vals[2] = name;
    }
    if (req.amount != null) vals[3] = num_(req.amount);
    if (req.dueDate != null) vals[4] = req.dueDate;
  });
  if (!found) throw new Error("ไม่พบงวดงาน");
  recalcContractPaid_(contractId);
  upsertMilestoneTransaction_(req.id);
  touch_("milestones", req.id);
  touch_("contracts", contractId);
  return { id: req.id, contractId: contractId };
}

function deleteMilestone_(req) {
  var contractId = "";
  readSheet_("Milestones").forEach(function (row) {
    if (String(row.id) === String(req.id)) contractId = row.contractId;
  });
  var removed = deleteRowsWhere_("Milestones", "milestones", function (row) { return String(row.id) === String(req.id); });
  if (!removed.length) throw new Error("ไม่พบงวดงาน");
  if (contractId) {
    recalcContractPaid_(contractId);
    touch_("contracts", contractId);
  }
  upsertMilestoneTransaction_(req.id);
  return { id: req.id, contractId: contractId };
}

function applyVariationToContract_(contractId, type, amount, reverse) {
  writeSheetRowById_("Contracts", contractId, function (vals) {
    var total = num_(vals[4]);
    var value = num_(amount);
    var sign = reverse ? -1 : 1;
    if (type === "reduce") total = Math.max(0, total - sign * value);
    else total = Math.max(0, total + sign * value);
    vals[4] = total;
  });
  touch_("contracts", contractId);
}

function updateVariation_(req) {
  var current = null;
  readSheet_("Variations").forEach(function (row) {
    if (String(row.id) === String(req.id)) current = row;
  });
  if (!current) throw new Error("ไม่พบงานเพิ่ม-ลด");
  applyVariationToContract_(current.contractId, current.type, current.amount, true);
  writeSheetRowById_("Variations", req.id, function (vals) {
    if (req.type != null) vals[2] = req.type;
    if (req.title != null) {
      var title = String(req.title).trim();
      if (!title) throw new Error("กรุณาใส่ชื่องาน");
      vals[3] = title;
    }
    if (req.amount != null) vals[4] = num_(req.amount);
    if (req.date != null) vals[5] = req.date;
    if (req.note != null) vals[6] = req.note;
  });
  var next = { type: req.type != null ? req.type : current.type, amount: req.amount != null ? req.amount : current.amount };
  applyVariationToContract_(current.contractId, next.type, next.amount, false);
  upsertVariationTransaction_(req.id);
  touch_("variations", req.id);
  return { id: req.id, contractId: current.contractId };
}

function deleteVariation_(req) {
  var current = null;
  readSheet_("Variations").forEach(function (row) {
    if (String(row.id) === String(req.id)) current = row;
  });
  if (!current) throw new Error("ไม่พบงานเพิ่ม-ลด");
  applyVariationToContract_(current.contractId, current.type, current.amount, true);
  deleteRowsWhere_("Variations", "variations", function (row) { return String(row.id) === String(req.id); });
  upsertVariationTransaction_(req.id);
  return { id: req.id, contractId: current.contractId };
}

function updateAdvance_(req) {
  var current = null;
  readSheet_("Advances").forEach(function (row) {
    if (String(row.id) === String(req.id)) current = row;
  });
  if (!current) throw new Error("ไม่พบรายการเบิก");
  writeSheetRowById_("Advances", req.id, function (vals) {
    if (String(current.status) === "deducted") {
      if (req.note != null) vals[4] = req.note;
      vals[10] = new Date().toISOString();
      return;
    }
    if (req.workerId != null) vals[1] = req.workerId;
    if (req.type != null) vals[2] = req.type;
    if (req.amount != null) {
      if (!(num_(req.amount) > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      vals[3] = num_(req.amount);
    }
    if (req.note != null) vals[4] = req.note;
    vals[10] = new Date().toISOString();
  });
  upsertAdvanceTransaction_(req.id);
  touch_("advances", req.id);
  return { id: req.id };
}

function deleteAdvance_(req) {
  var removed = deleteRowsWhere_("Advances", "advances", function (row) { return String(row.id) === String(req.id); });
  if (!removed.length) throw new Error("ไม่พบรายการเบิก");
  upsertAdvanceTransaction_(req.id);
  return { id: req.id };
}

function updateBonus_(req) {
  ensurePayrollSchema_();
  var found = writeSheetRowById_("Bonuses", req.id, function (vals) {
    if (req.date != null) vals[1] = req.date;
    if (req.workerId != null) vals[2] = req.workerId;
    if (req.category != null) vals[4] = req.category;
    if (req.amount != null) {
      if (!(num_(req.amount) > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      vals[5] = num_(req.amount);
    }
    if (req.reason != null) vals[6] = req.reason;
  });
  if (!found) throw new Error("ไม่พบรายการเงินเพิ่ม");
  touch_("bonuses", req.id);
  upsertBonusTransaction_(req.id);
  return { id: req.id };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function parseJson_(value, fallback) {
  if (value == null || value === "") return fallback;
  if (typeof value === "object") return value;
  try { return JSON.parse(value); } catch (err) { return fallback; }
}

function num_(value) {
  var n = Number(value);
  return isNaN(n) ? 0 : n;
}

function uid_(prefix) {
  return prefix + "-" + Utilities.getUuid().slice(0, 8);
}

function today_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd");
}

function addDays_(iso, days) {
  var d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return Utilities.formatDate(d, TZ, "yyyy-MM-dd");
}

function dateOnly_(value) {
  if (!value) return "";
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, TZ, "yyyy-MM-dd");
  }
  var s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  var d = new Date(s);
  if (!isNaN(d.getTime())) return Utilities.formatDate(d, TZ, "yyyy-MM-dd");
  return s;
}
