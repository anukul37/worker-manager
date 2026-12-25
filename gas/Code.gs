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
 * ล็อก API ภายหลัง: Project Settings → Script Properties
 * เพิ่มคีย์ API_TOKEN แล้วใส่ค่าเดียวกันในหน้าตั้งค่าของแอป
 * ถ้ายังไม่ตั้ง API_TOKEN ระบบจะเปิดให้เรียกได้ เพื่อให้ติดตั้งครั้งแรกง่าย
 */

var TZ = "Asia/Bangkok";
var PHOTO_ROOT_NAME = "WorkerManager_Photos";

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
  var folders = ensurePhotoFolders_();
  PropertiesService.getScriptProperties().setProperty("PHOTO_FOLDER_ID", folders.root.getId());
  setMeta_("setupAt", new Date().toISOString());
  SpreadsheetApp.getActiveSpreadsheet().toast("สร้างชีตและโฟลเดอร์รูปเรียบร้อย", "ChangThai Workforce", 6);
  return { ok: true, folderId: folders.root.getId() };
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
    setMeta_("confirmations", JSON.stringify({}));
    SpreadsheetApp.getActiveSpreadsheet().toast("ใส่ข้อมูลตัวอย่างแล้ว", "ChangThai Workforce", 6);
    return { ok: true };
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
  if (action === "addAdvance") return addAdvance_(req);
  if (action === "updateAdvanceStatus") return updateAdvanceStatus_(req);
  if (action === "batchApproveAdvances") return batchApproveAdvances_();
  if (action === "toggleMilestone") return toggleMilestone_(req);
  if (action === "addVariation") return addVariation_(req);
  throw new Error("ไม่รู้จักคำสั่ง " + action);
}

function getAllData_() {
  var sites = readSheet_("Sites").map(function (r) {
    r.budget = num_(r.budget);
    r.headcount = num_(r.headcount);
    r.progress = num_(r.progress);
    r.phases = parseJson_(r.phasesJson, []);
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
    version: 1,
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
  appendRows_("Workers", [[code, code, req.name, req.role || "กรรมกร", req.teamId, num_(req.dailyRate), req.phone || "", true]]);
  recountTeam_(req.teamId);
  return { workerId: code };
}

function bulkAddWorkers_(req) {
  var rows = [];
  (req.workers || []).forEach(function (w) {
    if (!w || !w.name) return;
    var code = nextWorkerCode_();
    rows.push([code, code, w.name, w.role || "กรรมกร", req.teamId, num_(w.dailyRate), w.phone || "", true]);
  });
  if (rows.length) appendRows_("Workers", rows);
  recountTeam_(req.teamId);
  return { count: rows.length };
}

function updateWorker_(req) {
  var sheet = sheet_("Workers");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var oldTeam = values[i][4];
      if (req.name) sheet.getRange(i + 1, 3).setValue(req.name);
      if (req.role) sheet.getRange(i + 1, 4).setValue(req.role);
      if (req.teamId) sheet.getRange(i + 1, 5).setValue(req.teamId);
      if (req.dailyRate != null) sheet.getRange(i + 1, 6).setValue(num_(req.dailyRate));
      if (req.phone != null) sheet.getRange(i + 1, 7).setValue(req.phone);
      recountTeam_(oldTeam);
      if (req.teamId) recountTeam_(req.teamId);
      return { id: req.id };
    }
  }
  throw new Error("ไม่พบคนงาน");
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
  var sheet = sheet_("Sites");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.siteId)) {
      var phases = parseJson_(values[i][9], []);
      phases.forEach(function (p) {
        if (p.name === req.phaseName) p.progress = Math.max(0, Math.min(100, num_(req.progress)));
      });
      var avg = phases.length ? Math.round(phases.reduce(function (s, p) { return s + num_(p.progress); }, 0) / phases.length) : num_(values[i][8]);
      sheet.getRange(i + 1, 9).setValue(avg);
      sheet.getRange(i + 1, 10).setValue(JSON.stringify(phases));
      return { siteId: req.siteId, progress: avg };
    }
  }
  throw new Error("ไม่พบไซต์");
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
  return { id: id };
}

function updateAdvanceStatus_(req) {
  var sheet = sheet_("Advances");
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      sheet.getRange(i + 1, 8).setValue(req.status);
      sheet.getRange(i + 1, 11).setValue(new Date().toISOString());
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
      count++;
    }
  }
  return { count: count };
}

function toggleMilestone_(req) {
  var sheet = sheet_("Milestones");
  var values = sheet.getDataRange().getValues();
  var contractId = "";
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(req.id)) {
      var paid = req.status ? req.status === "paid" : String(values[i][5]) !== "paid";
      sheet.getRange(i + 1, 6).setValue(paid ? "paid" : "pending");
      sheet.getRange(i + 1, 7).setValue(paid ? today_() : "");
      contractId = values[i][1];
      break;
    }
  }
  if (!contractId) throw new Error("ไม่พบงวดงาน");
  recalcContractPaid_(contractId);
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
  return { id: id };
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
    var folder = ensurePhotoFolders_()[subfolder === "Slips" ? "slips" : "progress"];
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
    slips: childFolder_(root, "Slips")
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

function nextWorkerCode_() {
  var max = 0;
  readSheet_("Workers").forEach(function (w) {
    var n = parseInt(String(w.code || "").replace(/\D/g, ""), 10);
    if (n > max) max = n;
  });
  var seq = max + 1;
  setMeta_("nextWorkerSeq", String(seq + 1));
  return "W-" + ("000" + seq).slice(-3);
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
    { name: "งานดิน/ฐานราก", progress: Math.min(100, n + 30) },
    { name: "โครงสร้าง ค.ส.ล.", progress: Math.min(100, n + 10) },
    { name: "ก่ออิฐ/ฉาบปูน", progress: Math.max(0, n - 5) },
    { name: "กระเบื้อง/สถาปัตย์", progress: Math.max(0, n - 25) },
    { name: "ระบบไฟ/ประปา", progress: Math.max(0, n - 15) }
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
