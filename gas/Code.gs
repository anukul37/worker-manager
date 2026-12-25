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
 */

var TZ = "Asia/Bangkok";
var PHOTO_ROOT_NAME = "WorkerManager_Photos";
var DEFAULT_PHASE_NAMES = ["งานดิน/ฐานราก", "โครงสร้าง ค.ส.ล.", "ก่ออิฐ/ฉาบปูน", "กระเบื้อง/สถาปัตย์", "ระบบไฟ/ประปา"];

var SHEETS = {
  Sites: ["id", "name", "location", "type", "foreman", "budget", "headcount", "dueDate", "progress", "phasesJson", "createdAt"],
  Teams: ["id", "name", "siteId", "workType", "foreman", "headcount"],
  Workers: ["id", "code", "name", "role", "teamId", "dailyRate", "phone", "active"],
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
  Meta: ["key", "value"]
};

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
  var folders = ensurePhotoFolders_();
  PropertiesService.getScriptProperties().setProperty("PHOTO_FOLDER_ID", folders.root.getId());
  setMeta_("setupAt", new Date().toISOString());
  SpreadsheetApp.getActiveSpreadsheet().toast("สร้างชีตและโฟลเดอร์รูปเรียบร้อย", "ChangThai Workforce", 6);
  return { ok: true, folderId: folders.root.getId() };
}

function seedFinanceDefaults_() {
  var now = new Date().toISOString();
  if (!readSheetSafe_("Categories").length) {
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
      ["CAT-EX-07", "ค่าใช้จ่ายอื่น", "expense", false, true, 7, now]
    ]);
  }
  if (!readSheetSafe_("Accounts").length) {
    appendRows_("Accounts", [
      ["ACC-01", "โอนบัญชีบริษัท", "bank", 0, true, now],
      ["ACC-02", "เงินสดย่อยหน้างาน", "cash", 0, true, now],
      ["ACC-03", "พร้อมเพย์", "promptpay", 0, true, now],
      ["ACC-04", "เช็คธนาคาร", "cheque", 0, true, now]
    ]);
  }
}

function seedSampleData() {
  setupDatabase();
  var workers = readSheet_("Workers");
  if (workers.length) {
    SpreadsheetApp.getActiveSpreadsheet().toast("มีข้อมูลคนงานอยู่แล้ว จึงไม่เขียนทับ", "ChangThai Workforce", 6);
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
      ["W-001", "W-001", "สมชาย ใจดี", "โฟร์แมนช่างไม้", "T-01", 750, "0810000001", true],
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
    appendRows_("Workers", people);
    var att = [];
    people.forEach(function (p, idx) {
      [yesterday, today].forEach(function (date, di) {
        var status = (idx + di) % 11 === 0 ? "absent" : (idx + di) % 7 === 0 ? "half" : "present";
        var ot = status === "absent" ? 0 : (idx % 5 === 0 ? 1 : 0);
        att.push(["A-" + date + "-" + p[0], date, p[0], p[4], status, ot, wageOf_(p[5], status, ot), new Date().toISOString()]);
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
    if (action === "getAllData") {
      return json_({ ok: true, data: getAllData_() });
    }
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var result = dispatchWrite_(action, req);
      return json_({ ok: true, result: result, data: getAllData_() });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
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
  if (action === "updateTransactionStatus") return updateTransactionStatus_(req);
  if (action === "deleteTransaction") return deleteTransaction_(req);
  if (action === "saveCategory") return saveCategory_(req);
  if (action === "toggleCategoryActive") return toggleCategoryActive_(req);
  if (action === "saveAccount") return saveAccount_(req);
  if (action === "syncAutoTransactions") return syncAutoTransactions_();
  if (action === "saveDailyPlan") return saveDailyPlan_(req);
  if (action === "updateDailyPlanStatus") return updateDailyPlanStatus_(req);
  if (action === "deleteDailyPlan") return deleteDailyPlan_(req);
  if (action === "copyDailyPlans") return copyDailyPlans_(req);
  throw new Error("ไม่รู้จักคำสั่ง " + action);
}

function getAllData_() {
  var sites = readSheet_("Sites").map(function (r) {
    r.budget = num_(r.budget);
    r.headcount = num_(r.headcount);
    r.progress = num_(r.progress);
    r.phases = normalizePhases_(r.phasesJson, r.type, r.progress);
    delete r.phasesJson;
    return r;
  });
  var logs = readSheet_("ProgressLogs").map(mapLog_);
  var teamLogs = readSheet_("TeamLogs").map(function (r) {
    return {
      id: r.id,
      date: r.date,
      teamId: r.teamId,
      output: r.output,
      photos: parseJson_(r.photoUrls, []),
      photoIds: parseJson_(r.photoIds, []),
      createdAt: r.createdAt
    };
  });
  var advances = readSheet_("Advances").map(function (r) {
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
  });
  return {
    version: 2,
    sites: sites,
    teams: readSheet_("Teams").map(function (r) { r.headcount = num_(r.headcount); return r; }),
    workers: readSheet_("Workers").map(function (r) {
      r.dailyRate = num_(r.dailyRate);
      r.active = String(r.active) !== "false";
      return r;
    }),
    attendance: readSheet_("Attendance").map(function (r) {
      r.otHours = num_(r.otHours);
      r.wage = num_(r.wage);
      r.date = dateOnly_(r.date);
      return r;
    }),
    contracts: readSheet_("Contracts").map(function (r) {
      r.totalValue = num_(r.totalValue);
      r.retentionPct = num_(r.retentionPct);
      r.paidAmount = num_(r.paidAmount);
      r.progress = num_(r.progress);
      r.dueDate = dateOnly_(r.dueDate);
      return r;
    }),
    milestones: readSheet_("Milestones").map(function (r) {
      r.amount = num_(r.amount);
      r.dueDate = dateOnly_(r.dueDate);
      r.paidAt = dateOnly_(r.paidAt);
      return r;
    }),
    variations: readSheet_("Variations").map(function (r) {
      r.amount = num_(r.amount);
      r.date = dateOnly_(r.date);
      return r;
    }),
    progressLogs: logs,
    advances: advances,
    teamLogs: teamLogs,
    transactions: readSheetSafe_("Transactions").map(function (r) {
      r.amount = num_(r.amount);
      r.date = dateOnly_(r.date);
      return r;
    }),
    categories: readSheetSafe_("Categories").map(function (r) {
      r.isSystem = String(r.isSystem) === "true" || r.isSystem === true;
      r.active = String(r.active) !== "false";
      r.sortOrder = num_(r.sortOrder);
      return r;
    }),
    accounts: readSheetSafe_("Accounts").map(function (r) {
      r.openingBalance = num_(r.openingBalance);
      r.active = String(r.active) !== "false";
      return r;
    }),
    dailyPlans: readSheetSafe_("DailyPlans").map(mapDailyPlan_),
    confirmations: parseJson_(getMeta_("confirmations"), {}),
    nextWorkerSeq: num_(getMeta_("nextWorkerSeq") || 1)
  };
}

function addSite_(req) {
  var siteId = uid_("S");
  var teamId = uid_("T");
  var type = req.type || "construction";
  var phases = type === "construction" ? defaultPhases_(0) : [];
  appendRows_("Sites", [[
    siteId, req.name, req.location || "", type, req.foreman || "", num_(req.budget), num_(req.headcount),
    req.dueDate || "", 0, JSON.stringify(phases), new Date().toISOString()
  ]]);
  appendRows_("Teams", [[teamId, req.teamName || ("ทีม" + req.name), siteId, type, req.foreman || "", num_(req.headcount)]]);
  var contract = null;
  if (type === "contract") {
    contract = addContract_({
      siteId: siteId,
      title: req.name,
      teamId: teamId,
      totalValue: req.budget,
      dueDate: req.dueDate
    });
  }
  return { siteId: siteId, teamId: teamId, contract: contract };
}

function addContract_(req) {
  var id = uid_("C");
  var total = num_(req.totalValue);
  appendRows_("Contracts", [[id, req.siteId, req.title, req.teamId, total, 5, 0, req.dueDate || "", 0, "active"]]);
  var parts = [0.3, 0.4, 0.3];
  var names = ["งวด 1 เริ่มงาน", "งวด 2 งานกลางทาง", "งวด 3 ส่งมอบ"];
  appendRows_("Milestones", names.map(function (name, i) {
    return [uid_("M"), id, name, Math.round(total * parts[i]), req.dueDate || "", "pending", ""];
  }));
  return { id: id };
}

function addWorker_(req) {
  var code = nextWorkerCode_();
  appendRows_("Workers", [[code, code, req.name, req.role || "กรรมกร", req.teamId || "", num_(req.dailyRate), req.phone || "", true]]);
  recountTeam_(req.teamId);
  return { workerId: code };
}

function bulkAddWorkers_(req) {
  var rows = [];
  (req.workers || []).forEach(function (w) {
    if (!w || !w.name) return;
    var code = nextWorkerCode_();
    rows.push([code, code, w.name, w.role || "กรรมกร", req.teamId || "", num_(w.dailyRate), w.phone || "", true]);
  });
  if (rows.length) appendRows_("Workers", rows);
  recountTeam_(req.teamId);
  return { count: rows.length };
}

function updateWorker_(req) {
  var sheet = sheet_("Workers");
  var values = sheet.getDataRange().getValues();
  var matches = [];
  var i;
  for (i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id) || String(values[i][1]) === String(req.id)) matches.push(i);
  }
  if (!matches.length) throw new Error("ไม่พบคนงาน");
  var rowIndex = matches[0];
  if (matches.length > 1) {
    var named = matches.filter(function (idx) { return req.name && String(values[idx][2]) === String(req.name); });
    if (named.length === 1) rowIndex = named[0];
    else throw new Error("พบรหัสคนงานซ้ำ กรุณารัน repairDuplicateWorkerIds ก่อนบันทึก");
  }
  var oldTeam = values[rowIndex][4];
  if (req.rename && req.name) sheet.getRange(rowIndex + 1, 3).setValue(req.name);
  if (req.role) sheet.getRange(rowIndex + 1, 4).setValue(req.role);
  if (req.teamId != null) sheet.getRange(rowIndex + 1, 5).setValue(req.teamId);
  if (req.dailyRate != null) sheet.getRange(rowIndex + 1, 6).setValue(num_(req.dailyRate));
  if (req.phone != null) sheet.getRange(rowIndex + 1, 7).setValue(req.phone);
  recountTeam_(oldTeam);
  if (req.teamId) recountTeam_(req.teamId);
  return { id: req.id, row: rowIndex + 1 };
}

function saveAttendanceBatch_(req) {
  var date = dateOnly_(req.date || today_());
  var sheet = sheet_("Attendance");
  var values = sheet.getDataRange().getValues();
  var index = {};
  for (var i = 1; i < values.length; i++) {
    index[dateOnly_(values[i][1]) + "|" + values[i][2]] = i + 1;
  }
  var workers = {};
  readSheet_("Workers").forEach(function (w) { workers[w.id] = w; });
  (req.records || []).forEach(function (rec) {
    var worker = workers[rec.workerId] || {};
    var status = rec.status || "present";
    var ot = status === "absent" ? 0 : num_(rec.otHours);
    var wage = wageOf_(worker.dailyRate, status, ot);
    var key = date + "|" + rec.workerId;
    var row = [valuesRowId_(index[key], values) || uid_("A"), date, rec.workerId, rec.teamId || worker.teamId || "", status, ot, wage, new Date().toISOString()];
    if (index[key]) sheet.getRange(index[key], 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
  });
  if (req.confirmTeamId) {
    var conf = parseJson_(getMeta_("confirmations"), {});
    conf[date + "|" + req.confirmTeamId] = true;
    setMeta_("confirmations", JSON.stringify(conf));
  }
  syncWageTransactionsForDate_(date);
  return { saved: (req.records || []).length };
}

function addTeamLog_(req) {
  var saved = savePhotos_(req.photos || [], "Progress");
  var id = uid_("TL");
  appendRows_("TeamLogs", [[id, req.date || today_(), req.teamId, req.output || "", JSON.stringify(saved.urls), JSON.stringify(saved.ids), new Date().toISOString()]]);
  return { id: id };
}

function addProgressLog_(req) {
  var saved = savePhotos_(req.photos || [], "Progress");
  var id = uid_("P");
  appendRows_("ProgressLogs", [[
    id, req.siteId || "", req.teamId || "", req.contractId || "", req.date || today_(),
    num_(req.percent), req.note || "", JSON.stringify(saved.urls), JSON.stringify(saved.ids), new Date().toISOString()
  ]]);
  if (req.siteId && req.percent != null) updateSiteField_(req.siteId, "progress", num_(req.percent));
  if (req.siteId && req.phaseName) updateSitePhase_({ siteId: req.siteId, phaseName: req.phaseName, progress: req.phaseProgress });
  if (req.contractId && req.percent != null) updateContractField_(req.contractId, "progress", num_(req.percent));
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
  return { siteId: req.siteId, progress: averageProgress_(phases) };
}

function updateSitePhases_(req) {
  var site = findSiteRow_(req.siteId || req.id);
  var phases = req.phases ? normalizePhases_(req.phases, site.values[3], site.values[8]) : normalizePhases_(site.values[9], site.values[3], site.values[8]);
  writeSitePhases_(site.row, phases);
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
  return { siteId: req.siteId, phases: phases };
}

function addAdvance_(req) {
  var slip = { url: "", id: "" };
  if (req.slipPhoto) {
    var saved = savePhotos_([req.slipPhoto], "Slips");
    slip.url = saved.urls[0] || "";
    slip.id = saved.ids[0] || "";
  }
  var id = uid_("ADV");
  var now = new Date().toISOString();
  appendRows_("Advances", [[id, req.workerId, req.type || "wage", num_(req.amount), req.note || "", slip.url, slip.id, "pending", req.overrideNote || "", now, now]]);
  upsertAdvanceTransaction_(id);
  return { id: id };
}

function updateAdvanceStatus_(req) {
  var sheet = sheet_("Advances");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      sheet.getRange(i + 1, 8).setValue(req.status);
      sheet.getRange(i + 1, 11).setValue(new Date().toISOString());
      upsertAdvanceTransaction_(req.id);
      return { id: req.id, status: req.status };
    }
  }
  throw new Error("ไม่พบรายการเบิก");
}

function batchApproveAdvances_() {
  var sheet = sheet_("Advances");
  var values = sheet.getDataRange().getValues();
  var count = 0;
  var now = new Date().toISOString();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][7]) === "pending") {
      sheet.getRange(i + 1, 8).setValue("approved");
      sheet.getRange(i + 1, 11).setValue(now);
      upsertAdvanceTransaction_(values[i][0]);
      count++;
    }
  }
  return { count: count };
}

function toggleMilestone_(req) {
  var sheet = sheet_("Milestones");
  var values = sheet.getDataRange().getValues();
  var contractId = "";
  var milestoneId = "";
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var paid = req.status ? req.status === "paid" : String(values[i][5]) !== "paid";
      sheet.getRange(i + 1, 6).setValue(paid ? "paid" : "pending");
      sheet.getRange(i + 1, 7).setValue(paid ? today_() : "");
      contractId = values[i][1];
      milestoneId = values[i][0];
      break;
    }
  }
  if (!contractId) throw new Error("ไม่พบงวดงาน");
  recalcContractPaid_(contractId);
  upsertMilestoneTransaction_(milestoneId);
  return { id: req.id, contractId: contractId };
}

function addVariation_(req) {
  var id = uid_("V");
  var amount = num_(req.amount);
  appendRows_("Variations", [[id, req.contractId, req.type || "add", req.title, amount, req.date || today_(), req.note || ""]]);
  var sheet = sheet_("Contracts");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.contractId)) {
      var total = num_(values[i][4]);
      if (req.type === "reduce") total = Math.max(0, total - amount);
      else total += amount;
      sheet.getRange(i + 1, 5).setValue(total);
      break;
    }
  }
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
  appendRows_("Transactions", [[
    id, req.date || today_(), req.siteId || "", req.type || "expense", req.category || "", title,
    req.counterparty || "", req.accountId || "ACC-01", amount, req.status || "settled", "manual",
    "", "", slip.url, slip.id, req.note || "", now, now
  ]]);
  return { id: id, slipUrl: slip.url };
}

function updateTransactionStatus_(req) {
  var sheet = sheet_("Transactions");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      sheet.getRange(i + 1, 10).setValue(req.status || "settled");
      sheet.getRange(i + 1, 18).setValue(new Date().toISOString());
      return { id: req.id, status: req.status };
    }
  }
  throw new Error("ไม่พบรายการ");
}

function deleteTransaction_(req) {
  var sheet = sheet_("Transactions");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      if (String(values[i][10] || "manual") !== "manual") throw new Error("ลบได้เฉพาะรายการที่บันทึกเอง");
      sheet.deleteRow(i + 1);
      return { id: req.id };
    }
  }
  throw new Error("ไม่พบรายการ");
}

function saveCategory_(req) {
  ensureFinanceSheets_();
  var name = String(req.name || "").trim();
  if (!name) throw new Error("กรุณาใส่ชื่อหมวดหมู่");
  var type = req.type === "income" ? "income" : "expense";
  var rows = readSheet_("Categories");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].name) === name && String(rows[i].type) === type) throw new Error("มีหมวดหมู่นี้อยู่แล้ว");
  }
  var id = uid_("CAT");
  appendRows_("Categories", [[id, name, type, false, true, rows.filter(function (r) { return r.type === type; }).length + 1, new Date().toISOString()]]);
  return { id: id, name: name, type: type };
}

function toggleCategoryActive_(req) {
  var sheet = sheet_("Categories");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      if (String(values[i][3]) === "true" || values[i][3] === true) throw new Error("หมวดหมู่อัตโนมัติถูกล็อกไว้");
      var next = req.active != null ? req.active : !(String(values[i][4]) !== "false");
      sheet.getRange(i + 1, 5).setValue(next);
      return { id: req.id, active: next };
    }
  }
  throw new Error("ไม่พบหมวดหมู่");
}

function saveAccount_(req) {
  ensureFinanceSheets_();
  var id = req.id || uid_("ACC");
  var sheet = sheet_("Accounts");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) {
      sheet.getRange(i + 1, 2).setValue(req.name || values[i][1]);
      if (req.type) sheet.getRange(i + 1, 3).setValue(req.type);
      if (req.openingBalance != null) sheet.getRange(i + 1, 4).setValue(num_(req.openingBalance));
      if (req.active != null) sheet.getRange(i + 1, 5).setValue(req.active);
      return { id: id };
    }
  }
  appendRows_("Accounts", [[id, req.name || "", req.type || "bank", num_(req.openingBalance), req.active !== false, new Date().toISOString()]]);
  return { id: id };
}

var DAILY_PLAN_STATUSES = ["planned", "doing", "done", "delayed"];

function ensureDailyPlanSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("DailyPlans") || ss.insertSheet("DailyPlans");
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

function nextDailyPlanId_() {
  ensureDailyPlanSheet_();
  var used = {};
  var max = 0;
  readSheetSafe_("DailyPlans").forEach(function (p) {
    var n = workerSeq_(p.id);
    if (n > max) max = n;
    if (p.id) used[String(p.id)] = true;
  });
  var seq = Math.max(max + 1, num_(getMeta_("nextDailyPlanSeq") || 1), 1);
  var id = formatDailyPlanId_(seq);
  while (used[id]) {
    seq += 1;
    id = formatDailyPlanId_(seq);
  }
  setMeta_("nextDailyPlanSeq", String(seq + 1));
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
  var values = sheet.getDataRange().getValues();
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
    id: existing ? String(existing.values[0]) : nextDailyPlanId_(),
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
  if (existing) existing.sheet.getRange(existing.row, 1, 1, 14).setValues([dailyPlanRow_(plan)]);
  else appendRows_("DailyPlans", [dailyPlanRow_(plan)]);
  return { plan: plan };
}

function updateDailyPlanStatus_(req) {
  var found = findDailyPlanRow_(req.id);
  if (!found) throw new Error("ไม่พบแผนงาน");
  var status = normalizeDailyPlanStatus_(req.status);
  var blocker = req.blockerNote != null ? String(req.blockerNote) : String(found.values[11] || "");
  found.sheet.getRange(found.row, 11).setValue(status);
  found.sheet.getRange(found.row, 12).setValue(blocker);
  found.sheet.getRange(found.row, 14).setValue(new Date().toISOString());
  return { id: req.id, status: status, blockerNote: blocker };
}

function deleteDailyPlan_(req) {
  var found = findDailyPlanRow_(req.id);
  if (!found) throw new Error("ไม่พบแผนงาน");
  found.sheet.deleteRow(found.row);
  return { id: req.id };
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
  plans.filter(function (p) { return p.date === sourceDate; }).forEach(function (p) {
    var key = p.siteId + "|" + p.teamId + "|" + p.taskTitle;
    if (existingKeys[key]) {
      skipped += 1;
      return;
    }
    existingKeys[key] = true;
    var plan = {
      id: nextDailyPlanId_(),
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
    appendRows_("DailyPlans", [dailyPlanRow_(plan)]);
    copied += 1;
  });
  return { copied: copied, skipped: skipped, sourceDate: sourceDate, targetDate: targetDate };
}

function syncAutoTransactions_() {
  ensureFinanceSheets_();
  seedFinanceDefaults_();
  var dates = {};
  readSheet_("Attendance").forEach(function (a) { dates[dateOnly_(a.date)] = true; });
  Object.keys(dates).forEach(function (date) { syncWageTransactionsForDate_(date); });
  readSheet_("Advances").forEach(function (adv) { upsertAdvanceTransaction_(adv.id); });
  readSheet_("Milestones").forEach(function (ms) { upsertMilestoneTransaction_(ms.id); });
  readSheet_("Variations").forEach(function (vo) { upsertVariationTransaction_(vo.id); });
  return { ok: true };
}

function syncWageTransactionsForDate_(date) {
  if (!sheetExists_("Transactions")) return;
  var totals = {};
  readSheet_("Attendance").forEach(function (a) {
    if (dateOnly_(a.date) !== date) return;
    var key = date + ":" + a.teamId;
    totals[key] = (totals[key] || 0) + num_(a.wage);
  });
  var teams = {};
  readSheet_("Teams").forEach(function (t) { teams[t.id] = t; });
  var seen = {};
  Object.keys(totals).forEach(function (key) {
    seen[key] = true;
    var teamId = key.split(":")[1];
    var team = teams[teamId] || {};
    if (!totals[key]) {
      upsertAutoTransaction_({ refType: "wage", refId: key, remove: true });
      return;
    }
    upsertAutoTransaction_({
      date: date,
      siteId: team.siteId || "",
      type: "expense",
      category: "ค่าแรงรายวัน / OT",
      title: "ค่าแรงทีม " + (team.name || teamId) + " วันที่ " + date,
      amount: totals[key],
      status: "settled",
      source: "auto_wage",
      refType: "wage",
      refId: key,
      accountId: "ACC-02"
    });
  });
  readSheetSafe_("Transactions").forEach(function (tx) {
    if (tx.refType === "wage" && String(tx.refId).indexOf(date + ":") === 0 && !seen[tx.refId]) {
      upsertAutoTransaction_({ refType: "wage", refId: tx.refId, remove: true });
    }
  });
}

function upsertAdvanceTransaction_(advanceId) {
  if (!sheetExists_("Transactions")) return;
  var adv = null;
  readSheet_("Advances").forEach(function (row) { if (String(row.id) === String(advanceId)) adv = row; });
  if (!adv || adv.status === "rejected") {
    upsertAutoTransaction_({ refType: "advance", refId: advanceId, remove: true });
    return;
  }
  var worker = null;
  readSheet_("Workers").forEach(function (w) { if (String(w.id) === String(adv.workerId)) worker = w; });
  var team = null;
  if (worker) readSheet_("Teams").forEach(function (t) { if (String(t.id) === String(worker.teamId)) team = t; });
  var settled = adv.status === "approved" || adv.status === "deducted";
  upsertAutoTransaction_({
    date: dateOnly_(adv.createdAt) || today_(),
    siteId: team ? team.siteId : "",
    type: "expense",
    category: "เงินเบิกรายคน",
    title: "เบิกเงิน " + (worker ? worker.name : adv.workerId),
    counterparty: worker ? worker.name : "",
    amount: num_(adv.amount),
    status: settled ? "settled" : "pending",
    source: "auto_advance",
    refType: "advance",
    refId: adv.id,
    accountId: "ACC-03",
    slipUrl: adv.slipUrl || "",
    slipId: adv.slipId || ""
  });
}

function upsertMilestoneTransaction_(milestoneId) {
  if (!sheetExists_("Transactions")) return;
  var ms = null;
  readSheet_("Milestones").forEach(function (row) { if (String(row.id) === String(milestoneId)) ms = row; });
  if (!ms || ms.status !== "paid") {
    upsertAutoTransaction_({ refType: "milestone", refId: milestoneId, remove: true });
    return;
  }
  var contract = null;
  readSheet_("Contracts").forEach(function (c) { if (String(c.id) === String(ms.contractId)) contract = c; });
  upsertAutoTransaction_({
    date: dateOnly_(ms.paidAt) || today_(),
    siteId: contract ? contract.siteId : "",
    type: "expense",
    category: "จ่ายงวดทีมเหมา",
    title: "จ่าย" + ms.name + (contract ? " · " + contract.title : ""),
    amount: num_(ms.amount),
    status: "settled",
    source: "auto_milestone",
    refType: "milestone",
    refId: ms.id,
    accountId: "ACC-01"
  });
}

function upsertVariationTransaction_(variationId) {
  if (!sheetExists_("Transactions")) return;
  var vo = null;
  readSheet_("Variations").forEach(function (row) { if (String(row.id) === String(variationId)) vo = row; });
  if (!vo) {
    upsertAutoTransaction_({ refType: "variation", refId: variationId, remove: true });
    return;
  }
  var contract = null;
  readSheet_("Contracts").forEach(function (c) { if (String(c.id) === String(vo.contractId)) contract = c; });
  var isReduce = vo.type === "reduce";
  upsertAutoTransaction_({
    date: dateOnly_(vo.date) || today_(),
    siteId: contract ? contract.siteId : "",
    type: isReduce ? "expense" : "income",
    category: isReduce ? "ค่าใช้จ่ายอื่น" : "งานเพิ่ม (VO)",
    title: (isReduce ? "งานลด · " : "งานเพิ่ม · ") + vo.title,
    amount: num_(vo.amount),
    status: "pending",
    source: "auto_variation",
    refType: "variation",
    refId: vo.id,
    note: vo.note || ""
  });
}

function upsertAutoTransaction_(spec) {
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
  var sheet = sheet_("Contracts");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(contractId)) {
      sheet.getRange(i + 1, 7).setValue(paid);
      sheet.getRange(i + 1, 9).setValue(all ? Math.round((done / all) * 100) : 0);
      sheet.getRange(i + 1, 10).setValue(all && done === all ? "completed" : "active");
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
    }
  }
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight("bold")
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);
}

function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error("ยังไม่ได้สร้างชีต " + name + " กรุณารัน setupDatabase ก่อน");
  return sheet;
}

function sheetExists_(name) {
  return Boolean(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name));
}

function ensureFinanceSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ["Transactions", "Categories", "Accounts"].forEach(function (name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    ensureHeader_(sheet, SHEETS[name]);
  });
}

function readSheet_(name) {
  var sheet = sheet_(name);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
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

function readSheetSafe_(name) {
  if (!sheetExists_(name)) return [];
  return readSheet_(name);
}

function appendRows_(name, rows) {
  if (!rows || !rows.length) return;
  var sheet = sheet_(name);
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function setMeta_(key, value) {
  var sheet = sheet_("Meta");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(key)) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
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

function nextWorkerCode_() {
  var used = {};
  var max = 0;
  readSheet_("Workers").forEach(function (w) {
    var n = Math.max(workerSeq_(w.code), workerSeq_(w.id));
    if (n > max) max = n;
    if (w.code) used[String(w.code)] = true;
    if (w.id) used[String(w.id)] = true;
  });
  var seq = max + 1;
  var code = formatWorkerCode_(seq);
  while (used[code]) {
    seq += 1;
    code = formatWorkerCode_(seq);
  }
  setMeta_("nextWorkerSeq", String(seq + 1));
  return code;
}

function recountTeam_(teamId) {
  if (!teamId) return;
  var count = readSheet_("Workers").filter(function (w) {
    return String(w.teamId) === String(teamId) && String(w.active) !== "false";
  }).length;
  var sheet = sheet_("Teams");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(teamId)) {
      sheet.getRange(i + 1, 6).setValue(count);
      return;
    }
  }
}

function findSiteRow_(siteId) {
  var sheet = sheet_("Sites");
  var values = sheet.getDataRange().getValues();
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
  var sheet = sheet_("Sites");
  sheet.getRange(row, 9).setValue(averageProgress_(phases));
  sheet.getRange(row, 10).setValue(JSON.stringify(phases || []));
}

function updateSiteField_(siteId, field, value) {
  var col = { progress: 9 }[field];
  if (!col) return;
  var sheet = sheet_("Sites");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(siteId)) {
      sheet.getRange(i + 1, col).setValue(value);
      return;
    }
  }
}

function updateContractField_(contractId, field, value) {
  var col = { progress: 9 }[field];
  if (!col) return;
  var sheet = sheet_("Contracts");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(contractId)) {
      sheet.getRange(i + 1, col).setValue(value);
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

function wageOf_(rate, status, ot) {
  rate = num_(rate);
  var base = status === "present" ? rate : status === "half" ? rate / 2 : 0;
  var otPay = status === "absent" ? 0 : num_(ot) * (rate / 8) * 1.5;
  return Math.round(base + otPay);
}

function valuesRowId_(rowNumber, values) {
  if (!rowNumber) return "";
  return values[rowNumber - 1][0];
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
