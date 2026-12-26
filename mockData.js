/**
 * ข้อมูลตัวอย่างภาษาไทยสำหรับโหมดทดลอง
 * สร้างไซต์ ทีม คนงาน 128 คน การเข้างาน งานเหมา และรายการเบิก
 */
(function (global) {
  const FIRST = [
    "สมชาย", "สมหญิง", "วิชัย", "ประเสริฐ", "มานะ", "สุดา", "อนุชา", "กมล",
    "นภา", "ธนา", "ปิยะ", "วราภรณ์", "ศักดิ์ชัย", "อรุณี", "บุญมี", "จินตนา",
    "ไพโรจน์", "มาลี", "สุรชัย", "รัตนา", "เอกชัย", "พรทิพย์", "ชัยวัฒน์", "นงลักษณ์",
    "ธีระ", "วันเพ็ญ", "อำนาจ", "สุภาพร", "เกรียงไกร", "พิมพ์ใจ", "ณรงค์", "ศิริพร",
    "ประยุทธ", "กาญจนา", "สมศักดิ์", "อารีย์", "วิรัตน์", "ดวงใจ", "ชาญชัย", "เบญจวรรณ"
  ];
  const LAST = [
    "ใจดี", "รักงาน", "มั่นคง", "แสงทอง", "บุญมา", "ศรีสุข", "วงศ์ใหญ่", "ทองดี",
    "พูนผล", "ชูเกียรติ", "สายชล", "อินทร์แก้ว", "คำมูล", "เพชรรัตน์", "สุขสวัสดิ์", "นาคทอง",
    "จันทร์เพ็ญ", "บุญเรือง", "ศิริวัฒน์", "แก้วมณี", "พงษ์ไพร", "รุ่งเรือง", "ทิพย์มณี", "สายทอง"
  ];
  const ROLES_DAILY = ["กรรมกร", "ผู้ช่วยช่าง", "ช่างไม้", "ช่างปูน", "ช่างเหล็ก", "ช่างสี"];
  const ROLES_BUILD = ["ช่างไม้", "ช่างปูน", "ช่างเหล็ก", "ช่างก่ออิฐ", "ช่างฉาบ", "ผู้ช่วยช่าง"];
  const ROLES_MEP = ["ช่างไฟ", "ช่างประปา", "ผู้ช่วยช่างไฟ", "ช่างแอร์"];
  const ROLES_LUMP = ["หัวหน้าทีมเหมา", "ช่างโครงสร้าง", "ช่างไม้แบบ", "กรรมกรเหมา"];

  function pad(n, w) {
    return String(n).padStart(w, "0");
  }

  function isoDate(d) {
    const x = d instanceof Date ? d : new Date(d);
    const y = x.getFullYear();
    const m = pad(x.getMonth() + 1, 2);
    const day = pad(x.getDate(), 2);
    return y + "-" + m + "-" + day;
  }

  function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }

  function placeholderPhoto(label, hue) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="hsl(' + hue + ',42%,28%)"/>' +
      '<stop offset="1" stop-color="hsl(' + (hue + 28) + ',48%,42%)"/>' +
      "</linearGradient></defs>" +
      '<rect width="960" height="640" fill="url(#g)"/>' +
      '<rect x="48" y="48" width="864" height="544" rx="24" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="3"/>' +
      '<text x="480" y="300" text-anchor="middle" fill="#fff" font-size="42" font-family="sans-serif">' +
      label +
      "</text>" +
      '<text x="480" y="356" text-anchor="middle" fill="rgba(255,255,255,.78)" font-size="22" font-family="sans-serif">ภาพหน้างานตัวอย่าง</text>' +
      "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  const DEFAULT_OT_SETTINGS = {
    mode: "multiplier",
    multiplier: 1.5,
    workHoursPerDay: 8,
    fixedRate: 120,
    rounding: "round",
    allowWorkerOverride: true,
    autoSyncFinance: true
  };

  const OT_RULE_OPTIONS = [
    { id: "global", label: "ใช้เรทกลาง" },
    { id: "mult_1", label: "ตัวคูณ 1.0x" },
    { id: "mult_15", label: "ตัวคูณ 1.5x" },
    { id: "mult_2", label: "ตัวคูณ 2.0x" },
    { id: "fixed_100", label: "เหมา 100 บาท/ชม." },
    { id: "fixed_150", label: "เหมา 150 บาท/ชม." }
  ];

  const BONUS_CATEGORIES = [
    { id: "travel", label: "ค่าเดินทาง / น้ำมัน" },
    { id: "diligence", label: "เบี้ยขยัน / ปิดงานไว" },
    { id: "hazard", label: "ค่างานเสี่ยง / พิเศษ" },
    { id: "meal", label: "ค่าอาหาร / ล่วงเวลา" },
    { id: "other", label: "โบนัสอื่น" }
  ];

  const DEFAULT_WORK_TYPES = [
    { id: "construction", label: "ก่อสร้าง", isSystem: true },
    { id: "daily", label: "รายวัน", isSystem: true },
    { id: "contract", label: "งานเหมา", isSystem: true }
  ];

  function normalizeWorkTypeLabel(label) {
    return String(label || "").replace(/\s+/g, " ").trim();
  }

  function workTypeKey(label) {
    return normalizeWorkTypeLabel(label).toLowerCase();
  }

  function isSystemWorkType(id) {
    return DEFAULT_WORK_TYPES.some(function (row) { return row.id === id; });
  }

  function usesConstructionPhases(type) {
    return type !== "daily" && type !== "contract";
  }

  function cloneWorkType(row) {
    return {
      id: String(row.id),
      label: normalizeWorkTypeLabel(row.label) || String(row.id),
      isSystem: Boolean(row.isSystem) || isSystemWorkType(row.id),
      createdAt: row.createdAt || ""
    };
  }

  function normalizeWorkTypes(raw, sites, teams) {
    const list = DEFAULT_WORK_TYPES.map(cloneWorkType);
    const seenIds = {};
    const seenLabels = {};
    list.forEach(function (row) {
      seenIds[row.id] = true;
      seenLabels[workTypeKey(row.label)] = true;
    });

    function addCustom(row) {
      if (!row) return;
      const id = String(row.id || "").trim();
      const label = normalizeWorkTypeLabel(row.label || row.name || id);
      if (!id || !label) return;
      if (seenIds[id] || isSystemWorkType(id)) return;
      if (seenLabels[workTypeKey(label)]) return;
      const item = cloneWorkType({ id: id, label: label, isSystem: false, createdAt: row.createdAt || "" });
      list.push(item);
      seenIds[id] = true;
      seenLabels[workTypeKey(label)] = true;
    }

    (Array.isArray(raw) ? raw : []).forEach(addCustom);

    function harvest(type) {
      const id = String(type || "").trim();
      if (!id || seenIds[id] || isSystemWorkType(id)) return;
      addCustom({ id: id, label: id, isSystem: false });
    }
    (sites || []).forEach(function (site) { harvest(site && site.type); });
    (teams || []).forEach(function (team) { harvest(team && team.workType); });
    return list;
  }

  function customWorkTypes(raw, sites, teams) {
    return normalizeWorkTypes(raw, sites, teams).filter(function (row) { return !row.isSystem; });
  }

  function findWorkType(types, idOrLabel) {
    const needle = String(idOrLabel || "").trim();
    if (!needle) return null;
    const list = types || [];
    const byId = list.find(function (row) { return row.id === needle; });
    if (byId) return byId;
    const key = workTypeKey(needle);
    return list.find(function (row) { return workTypeKey(row.label) === key; }) || null;
  }

  function workTypeLabelOf(types, type) {
    const found = findWorkType(types, type);
    if (found) return found.label;
    if (type === "daily") return "รายวัน";
    if (type === "contract") return "งานเหมา";
    if (type === "construction" || !type) return "ก่อสร้าง";
    return String(type);
  }

  function boolish(value, fallback) {
    if (value === true || value === "true" || value === 1 || value === "1") return true;
    if (value === false || value === "false" || value === 0 || value === "0") return false;
    return fallback;
  }

  function normalizeOtSettings(raw) {
    raw = raw && typeof raw === "object" ? raw : {};
    const mode = raw.mode === "fixed" ? "fixed" : "multiplier";
    const rounding = raw.rounding === "exact" ? "exact" : "round";
    const hours = Number(raw.workHoursPerDay);
    return {
      mode: mode,
      multiplier: Number(raw.multiplier) > 0 ? Number(raw.multiplier) : DEFAULT_OT_SETTINGS.multiplier,
      workHoursPerDay: hours > 0 ? hours : DEFAULT_OT_SETTINGS.workHoursPerDay,
      fixedRate: Number(raw.fixedRate) >= 0 && raw.fixedRate !== "" && raw.fixedRate != null
        ? Number(raw.fixedRate)
        : DEFAULT_OT_SETTINGS.fixedRate,
      rounding: rounding,
      allowWorkerOverride: boolish(raw.allowWorkerOverride, true),
      autoSyncFinance: boolish(raw.autoSyncFinance, true)
    };
  }

  function roundMoney(amount, rounding) {
    const n = Number(amount) || 0;
    if (rounding === "exact") return Math.round(n * 100) / 100;
    return Math.round(n);
  }

  function resolveOtRule(worker, settings) {
    settings = normalizeOtSettings(settings);
    const requested = worker && worker.otRule ? String(worker.otRule) : "global";
    const useOverride = settings.allowWorkerOverride && requested && requested !== "global";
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

  function otHourlyRate(dailyRate, worker, settings) {
    const rule = resolveOtRule(worker, settings);
    if (rule.mode === "fixed") return Number(rule.fixedRate) || 0;
    const hours = Number(rule.workHoursPerDay) || 8;
    return (Number(dailyRate) || 0) / hours * (Number(rule.multiplier) || 0);
  }

  function wageBreakdown(rate, status, ot, worker, settings) {
    settings = normalizeOtSettings(settings);
    rate = Number(rate) || 0;
    ot = Number(ot) || 0;
    const rule = resolveOtRule(worker, settings);
    const base = status === "present" ? rate : status === "half" ? rate / 2 : 0;
    const hourly = otHourlyRate(rate, worker, settings);
    const otPayRaw = status === "absent" ? 0 : ot * hourly;
    const total = roundMoney(base + otPayRaw, settings.rounding);
    const baseRounded = roundMoney(base, settings.rounding);
    return {
      base: baseRounded,
      otHours: status === "absent" ? 0 : ot,
      otPay: status === "absent" ? 0 : roundMoney(total - baseRounded, settings.rounding),
      hourly: hourly,
      total: total,
      rule: rule,
      ruleLabel: rule.label
    };
  }

  function wageOf(rate, status, ot, worker, settings) {
    return wageBreakdown(rate, status, ot, worker, settings).total;
  }

  function bonusCategoryLabel(id) {
    const found = BONUS_CATEGORIES.find(function (c) { return c.id === id; });
    return found ? found.label : (id || "โบนัสอื่น");
  }

  function createSeed() {
    const today = isoDate(new Date());
    const yesterday = addDays(today, -1);
    const monthStart = today.slice(0, 8) + "01";

    const sites = [
      {
        id: "S-01",
        name: "บ้านพักอาศัย บางนา",
        location: "บางนา กรุงเทพฯ",
        type: "construction",
        foreman: "สมชาย ใจดี",
        budget: 4800000,
        headcount: 44,
        dueDate: addDays(today, 86),
        progress: 62,
        phases: [
          { name: "งานดิน/ฐานราก", progress: 100 },
          { name: "โครงสร้าง ค.ส.ล.", progress: 92 },
          { name: "ก่ออิฐ/ฉาบปูน", progress: 68 },
          { name: "กระเบื้อง/สถาปัตย์", progress: 34 },
          { name: "ระบบไฟ/ประปา", progress: 41 }
        ]
      },
      {
        id: "S-02",
        name: "รีโนเวทอาคาร ลาดพร้าว",
        location: "ลาดพร้าว กรุงเทพฯ",
        type: "construction",
        foreman: "วิชัย มั่นคง",
        budget: 2200000,
        headcount: 20,
        dueDate: addDays(today, 54),
        progress: 48,
        phases: [
          { name: "งานดิน/ฐานราก", progress: 100 },
          { name: "โครงสร้าง ค.ส.ล.", progress: 70 },
          { name: "ก่ออิฐ/ฉาบปูน", progress: 45 },
          { name: "กระเบื้อง/สถาปัตย์", progress: 18 },
          { name: "ระบบไฟ/ประปา", progress: 22 }
        ]
      },
      {
        id: "S-03",
        name: "โกดังสินค้า สมุทรปราการ",
        location: "บางพลี สมุทรปราการ",
        type: "construction",
        foreman: "ประเสริฐ แสงทอง",
        budget: 6500000,
        headcount: 24,
        dueDate: addDays(today, 120),
        progress: 37,
        phases: [
          { name: "งานดิน/ฐานราก", progress: 100 },
          { name: "โครงสร้าง ค.ส.ล.", progress: 58 },
          { name: "ก่ออิฐ/ฉาบปูน", progress: 20 },
          { name: "กระเบื้อง/สถาปัตย์", progress: 4 },
          { name: "ระบบไฟ/ประปา", progress: 12 }
        ]
      },
      {
        id: "S-04",
        name: "งานรายวัน โครงการบางนา",
        location: "บางนา กรุงเทพฯ",
        type: "daily",
        foreman: "มานะ บุญมา",
        budget: 960000,
        headcount: 22,
        dueDate: addDays(today, 40),
        progress: 55,
        phases: []
      },
      {
        id: "S-05",
        name: "งานเหมาโครงสร้าง ลาดพร้าว",
        location: "ลาดพร้าว กรุงเทพฯ",
        type: "contract",
        foreman: "อนุชา ศรีสุข",
        budget: 1850000,
        headcount: 18,
        dueDate: addDays(today, 33),
        progress: 66,
        phases: []
      }
    ];

    const teams = [
      { id: "T-01", name: "ทีมช่างไม้ บางนา", siteId: "S-01", workType: "construction", foreman: "สมชาย ใจดี", headcount: 22 },
      { id: "T-02", name: "ทีมโครงสร้าง ลาดพร้าว", siteId: "S-02", workType: "construction", foreman: "วิชัย มั่นคง", headcount: 20 },
      { id: "T-03", name: "ทีมก่อสร้าง โกดัง", siteId: "S-03", workType: "construction", foreman: "ประเสริฐ แสงทอง", headcount: 24 },
      { id: "T-04", name: "ทีมรายวัน บางนา", siteId: "S-04", workType: "daily", foreman: "มานะ บุญมา", headcount: 22 },
      { id: "T-05", name: "ทีมเหมาโครงสร้าง", siteId: "S-05", workType: "contract", foreman: "อนุชา ศรีสุข", headcount: 18 },
      { id: "T-06", name: "ทีมระบบไฟ/ประปา", siteId: "S-01", workType: "construction", foreman: "ธนา พูนผล", headcount: 22 }
    ];

    const featured = {
      "T-01": [
        ["สมชาย ใจดี", "โฟร์แมนช่างไม้", 750],
        ["วิชัย รักงาน", "ช่างไม้", 620],
        ["ประเสริฐ มั่นคง", "ช่างไม้", 600],
        ["สุดา แสงทอง", "ผู้ช่วยช่าง", 420],
        ["มานะ บุญมา", "ช่างไม้", 580],
        ["กมล ศรีสุข", "กรรมกร", 400]
      ],
      "T-02": [
        ["อนุชา วงศ์ใหญ่", "โฟร์แมนโครงสร้าง", 780],
        ["นภา ทองดี", "ช่างเหล็ก", 640],
        ["ปิยะ พูนผล", "ช่างปูน", 600],
        ["วราภรณ์ ชูเกียรติ", "ผู้ช่วยช่าง", 430],
        ["ศักดิ์ชัย สายชล", "ช่างเหล็ก", 630]
      ],
      "T-03": [
        ["อรุณี อินทร์แก้ว", "โฟร์แมนก่อสร้าง", 760],
        ["บุญมี คำมูล", "ช่างก่ออิฐ", 560],
        ["จินตนา เพชรรัตน์", "ช่างฉาบ", 540],
        ["ไพโรจน์ สุขสวัสดิ์", "ช่างปูน", 590],
        ["มาลี นาคทอง", "กรรมกร", 400],
        ["สุรชัย จันทร์เพ็ญ", "ช่างก่ออิฐ", 550]
      ],
      "T-04": [
        ["รัตนา บุญเรือง", "โฟร์แมนรายวัน", 700],
        ["เอกชัย ศิริวัฒน์", "กรรมกร", 400],
        ["พรทิพย์ แก้วมณี", "ผู้ช่วยช่าง", 420],
        ["ชัยวัฒน์ พงษ์ไพร", "ช่างสี", 520],
        ["นงลักษณ์ รุ่งเรือง", "กรรมกร", 400]
      ],
      "T-05": [
        ["ธีระ ทิพย์มณี", "หัวหน้าทีมเหมา", 0],
        ["วันเพ็ญ สายทอง", "ช่างโครงสร้าง", 0],
        ["อำนาจ ใจดี", "ช่างไม้แบบ", 0],
        ["สุภาพร รักงาน", "กรรมกรเหมา", 0],
        ["เกรียงไกร มั่นคง", "ช่างโครงสร้าง", 0]
      ],
      "T-06": [
        ["พิมพ์ใจ แสงทอง", "โฟร์แมนระบบ", 740],
        ["ณรงค์ บุญมา", "ช่างไฟ", 650],
        ["ศิริพร ศรีสุข", "ช่างประปา", 620],
        ["ประยุทธ วงศ์ใหญ่", "ผู้ช่วยช่างไฟ", 450],
        ["กาญจนา ทองดี", "ช่างแอร์", 600],
        ["สมศักดิ์ พูนผล", "ช่างไฟ", 640]
      ]
    };

    const workers = [];
    let seq = 1;
    teams.forEach(function (team) {
      const roles =
        team.workType === "daily" ? ROLES_DAILY :
        team.id === "T-06" ? ROLES_MEP :
        team.workType === "contract" ? ROLES_LUMP : ROLES_BUILD;
      const named = featured[team.id] || [];
      named.forEach(function (row) {
        workers.push({
          id: "W-" + pad(seq, 3),
          code: "W-" + pad(seq, 3),
          name: row[0],
          role: row[1],
          teamId: team.id,
          dailyRate: row[2],
          phone: "08" + pad(10000000 + seq * 137, 8).slice(0, 8),
          otRule: seq === 2 ? "mult_2" : "global",
          active: true
        });
        seq += 1;
      });
      while (workers.filter(function (w) { return w.teamId === team.id; }).length < team.headcount) {
        const i = seq;
        const name = FIRST[i % FIRST.length] + " " + LAST[(i * 3) % LAST.length];
        const role = roles[i % roles.length];
        const rate = team.workType === "contract" ? 0 : 400 + ((i * 17) % 9) * 25;
        workers.push({
          id: "W-" + pad(seq, 3),
          code: "W-" + pad(seq, 3),
          name: name,
          role: role,
          teamId: team.id,
          dailyRate: rate,
          phone: "",
          otRule: "global",
          active: true
        });
        seq += 1;
      }
    });

    const attendance = [];
    const statusesCycle = ["present", "present", "present", "present", "half", "present", "absent", "present"];
    workers.forEach(function (w, idx) {
      [yesterday, today].forEach(function (date, di) {
        let status = statusesCycle[(idx + di) % statusesCycle.length];
        if (di === 1 && idx % 11 === 0) status = "absent";
        if (di === 1 && idx % 13 === 0) status = "half";
        const ot = status === "absent" ? 0 : (idx + di) % 9 === 0 ? 2 : (idx + di) % 7 === 0 ? 1 : 0;
        attendance.push({
          id: "A-" + date + "-" + w.id,
          date: date,
          workerId: w.id,
          teamId: w.teamId,
          status: status,
          otHours: ot,
          wage: wageOf(w.dailyRate, status, ot, w, DEFAULT_OT_SETTINGS)
        });
      });
    });

    // Fill a few earlier days this month so credit-limit banners have earned wages.
    for (let d = 2; d <= 6; d++) {
      const date = addDays(today, -d);
      if (date < monthStart) continue;
      workers.forEach(function (w, idx) {
        const status = idx % 10 === 0 ? "half" : "present";
        attendance.push({
          id: "A-" + date + "-" + w.id,
          date: date,
          workerId: w.id,
          teamId: w.teamId,
          status: status,
          otHours: 0,
          wage: wageOf(w.dailyRate, status, 0, w, DEFAULT_OT_SETTINGS)
        });
      });
    }

    const contracts = [
      {
        id: "C-01",
        siteId: "S-05",
        title: "เหมาโครงสร้างอาคาร ลาดพร้าว",
        teamId: "T-05",
        totalValue: 1850000,
        retentionPct: 5,
        paidAmount: 740000,
        dueDate: addDays(today, 33),
        progress: 66,
        status: "active"
      },
      {
        id: "C-02",
        siteId: "S-02",
        title: "เหมางานฉาบและฝ้า ชั้น 2-3",
        teamId: "T-02",
        totalValue: 420000,
        retentionPct: 5,
        paidAmount: 126000,
        dueDate: addDays(today, 21),
        progress: 40,
        status: "active"
      },
      {
        id: "C-03",
        siteId: "S-03",
        title: "เหมาเทพื้นโกดังโซน B",
        teamId: "T-03",
        totalValue: 980000,
        retentionPct: 5,
        paidAmount: 0,
        dueDate: addDays(today, 45),
        progress: 18,
        status: "active"
      }
    ];

    const milestones = [
      { id: "M-01", contractId: "C-01", name: "งวด 1 งานฐานรากและเสา", amount: 555000, dueDate: addDays(today, -20), status: "paid", paidAt: addDays(today, -18) },
      { id: "M-02", contractId: "C-01", name: "งวด 2 คานและพื้นชั้น 1", amount: 647500, dueDate: addDays(today, 8), status: "pending", paidAt: "" },
      { id: "M-03", contractId: "C-01", name: "งวด 3 ส่งมอบโครงสร้าง", amount: 555000, dueDate: addDays(today, 33), status: "pending", paidAt: "" },
      { id: "M-04", contractId: "C-02", name: "งวด 1 เตรียมผิวและฉาบหยาบ", amount: 126000, dueDate: addDays(today, -6), status: "paid", paidAt: addDays(today, -5) },
      { id: "M-05", contractId: "C-02", name: "งวด 2 ฉาบละเอียดและฝ้า", amount: 168000, dueDate: addDays(today, 10), status: "pending", paidAt: "" },
      { id: "M-06", contractId: "C-02", name: "งวด 3 ส่งมอบงาน", amount: 105000, dueDate: addDays(today, 21), status: "pending", paidAt: "" },
      { id: "M-07", contractId: "C-03", name: "งวด 1 เตรียมพื้นที่และแบบ", amount: 294000, dueDate: addDays(today, 12), status: "pending", paidAt: "" },
      { id: "M-08", contractId: "C-03", name: "งวด 2 เทพื้นโซน B", amount: 392000, dueDate: addDays(today, 30), status: "pending", paidAt: "" },
      { id: "M-09", contractId: "C-03", name: "งวด 3 ส่งมอบพื้น", amount: 245000, dueDate: addDays(today, 45), status: "pending", paidAt: "" }
    ];

    const variations = [
      { id: "V-01", contractId: "C-01", type: "add", title: "เพิ่มคานคอดินโซนหลังบ้าน", amount: 48000, date: addDays(today, -9), note: "เจ้าของงานขอเพิ่มตามแบบปรับปรุง" },
      { id: "V-02", contractId: "C-01", type: "fix", title: "แก้ไขระดับพื้นโรงจอดรถ", amount: 12500, date: addDays(today, -3), note: "ปรับระดับให้ตรงแบบสถาปัตย์" },
      { id: "V-03", contractId: "C-02", type: "reduce", title: "ลดงานฝ้าโถงทางเดิน", amount: 18000, date: addDays(today, -2), note: "เปลี่ยนเป็นฝ้าเปลือยตามที่ลูกค้าเลือก" }
    ];

    const progressLogs = [
      {
        id: "P-01",
        siteId: "S-01",
        teamId: "T-01",
        contractId: "",
        date: yesterday,
        percent: 62,
        note: "ติดตั้งโครงหลังคาฝั่งทิศเหนือเสร็จ เริ่มงานเชิงชาย",
        photos: [placeholderPhoto("บางนา · โครงหลังคา", 28), placeholderPhoto("บางนา · เชิงชาย", 36)],
        createdAt: yesterday + "T16:40:00"
      },
      {
        id: "P-02",
        siteId: "S-02",
        teamId: "T-02",
        contractId: "C-02",
        date: yesterday,
        percent: 48,
        note: "ฉาบผนังชั้น 2 ฝั่งลิฟต์แล้ว 70%",
        photos: [placeholderPhoto("ลาดพร้าว · ฉาบผนัง", 210)],
        createdAt: yesterday + "T17:05:00"
      },
      {
        id: "P-03",
        siteId: "S-03",
        teamId: "T-03",
        contractId: "C-03",
        date: today,
        percent: 37,
        note: "เข้าแบบเสาโซน B ครบ 12 ต้น รอเทคอนกรีตพรุ่งนี้",
        photos: [placeholderPhoto("สมุทรปราการ · เสาโซน B", 160)],
        createdAt: today + "T11:20:00"
      },
      {
        id: "P-04",
        siteId: "S-05",
        teamId: "T-05",
        contractId: "C-01",
        date: today,
        percent: 66,
        note: "ผูกเหล็กพื้นชั้น 1 โซนกลาง เหลือเก็บงานขอบคาน",
        photos: [placeholderPhoto("งานเหมา · เหล็กพื้น", 42)],
        createdAt: today + "T14:10:00"
      }
    ];

    const dailyWorker = workers.find(function (w) { return w.teamId === "T-04"; });
    const woodWorker = workers.find(function (w) { return w.name === "วิชัย รักงาน"; });
    const mepWorker = workers.find(function (w) { return w.name === "ณรงค์ บุญมา"; });
    const lumpWorker = workers.find(function (w) { return w.teamId === "T-05" && w.role !== "หัวหน้าทีมเหมา"; });
    const helper = workers.find(function (w) { return w.name === "สุดา แสงทอง"; });

    const advances = [
      {
        id: "ADV-01",
        workerId: woodWorker.id,
        type: "wage",
        amount: 1000,
        note: "เบิกค่าเดินทางกลับบ้านต่างจังหวัด",
        slipPhoto: placeholderPhoto("สลิปโอน 1,000 บาท", 150),
        status: "pending",
        overrideNote: "",
        createdAt: today + "T08:15:00",
        updatedAt: today + "T08:15:00"
      },
      {
        id: "ADV-02",
        workerId: dailyWorker.id,
        type: "emergency",
        amount: 500,
        note: "ค่ายาลูก",
        slipPhoto: "",
        status: "pending",
        overrideNote: "",
        createdAt: today + "T09:02:00",
        updatedAt: today + "T09:02:00"
      },
      {
        id: "ADV-03",
        workerId: mepWorker.id,
        type: "wage",
        amount: 2000,
        note: "เบิกล่วงหน้าค่าแรงรอบนี้",
        slipPhoto: placeholderPhoto("สลิปโอน 2,000 บาท", 190),
        status: "approved",
        overrideNote: "",
        createdAt: yesterday + "T15:40:00",
        updatedAt: yesterday + "T18:10:00"
      },
      {
        id: "ADV-04",
        workerId: lumpWorker.id,
        type: "contract",
        amount: 1500,
        note: "เบิกงวดงานเหมาระหว่างรอตรวจรับ",
        slipPhoto: "",
        status: "deducted",
        overrideNote: "",
        createdAt: addDays(today, -8) + "T10:00:00",
        updatedAt: addDays(today, -4) + "T10:00:00"
      },
      {
        id: "ADV-05",
        workerId: helper.id,
        type: "wage",
        amount: 3000,
        note: "ขอเบิกเกินยอดสะสม",
        slipPhoto: "",
        status: "rejected",
        overrideNote: "",
        createdAt: addDays(today, -2) + "T11:30:00",
        updatedAt: addDays(today, -2) + "T16:00:00"
      },
      {
        id: "ADV-06",
        workerId: workers.find(function (w) { return w.name === "บุญมี คำมูล"; }).id,
        type: "wage",
        amount: 800,
        note: "ค่าเทอมลูก",
        slipPhoto: "",
        status: "pending",
        overrideNote: "",
        createdAt: today + "T10:44:00",
        updatedAt: today + "T10:44:00"
      }
    ];
    const usedAdvanceWorkers = {};
    advances.forEach(function (row) { usedAdvanceWorkers[row.workerId] = true; });
    const extraAdvanceNotes = ["ค่าเดินทาง", "เบิกล่วงหน้าค่าแรง", "ค่าอาหารทำงานเย็น", "ค่ายา", "ค่าเทอมลูก", "ซ่อมรถ"];
    const extraAdvanceStatuses = ["pending", "approved", "deducted", "deducted", "rejected", "approved"];
    const extraAdvanceAmounts = [300, 500, 800, 1000, 1500];
    workers.filter(function (w) { return w.active !== false && !usedAdvanceWorkers[w.id]; }).slice(0, 18).forEach(function (w, i) {
      const day = addDays(today, -(i % 10));
      const stamp = day + "T11:" + String(10 + (i % 40)).padStart(2, "0") + ":00";
      advances.push({
        id: "ADV-" + String(7 + i).padStart(2, "0"),
        workerId: w.id,
        type: i % 5 === 0 ? "emergency" : (i % 7 === 0 ? "contract" : "wage"),
        amount: extraAdvanceAmounts[i % extraAdvanceAmounts.length],
        note: extraAdvanceNotes[i % extraAdvanceNotes.length],
        slipPhoto: "",
        status: extraAdvanceStatuses[i % extraAdvanceStatuses.length],
        overrideNote: "",
        createdAt: stamp,
        updatedAt: stamp
      });
    });

    const confirmations = {};
    confirmations[yesterday + "|T-01"] = true;
    confirmations[yesterday + "|T-04"] = true;

    const teamLogs = [
      {
        id: "TL-01",
        date: yesterday,
        teamId: "T-04",
        output: "ขนอิฐมวลเบา 1,200 ก้อน และเก็บเศษวัสดุโซนจอดรถ",
        photos: [placeholderPhoto("ทีมรายวัน · ขนอิฐ", 18)],
        createdAt: yesterday + "T17:30:00"
      }
    ];

    const bonuses = [
      {
        id: "BN-001",
        date: today,
        workerId: woodWorker.id,
        siteId: "S-01",
        category: "travel",
        amount: 200,
        reason: "ค่าน้ำมันไปไซต์บางนา",
        createdAt: today + "T08:40:00"
      },
      {
        id: "BN-002",
        date: yesterday,
        workerId: helper.id,
        siteId: "S-01",
        category: "meal",
        amount: 80,
        reason: "ค่าอาหารทำงานเย็น",
        createdAt: yesterday + "T18:10:00"
      },
      {
        id: "BN-003",
        date: today,
        workerId: mepWorker.id,
        siteId: "S-01",
        category: "hazard",
        amount: 150,
        reason: "งานบนที่สูงระบบไฟ",
        createdAt: today + "T11:05:00"
      }
    ];

    const finance = createFinanceSeed_(today, yesterday, sites, teams, workers, attendance, advances, milestones, variations, contracts, bonuses);
    const dailyPlans = createDailyPlanSeed_(today);

    return {
      version: 2,
      sites: sites,
      teams: teams,
      workers: workers,
      attendance: attendance,
      contracts: contracts,
      milestones: milestones,
      variations: variations,
      progressLogs: progressLogs,
      advances: advances,
      bonuses: bonuses,
      otSettings: normalizeOtSettings(DEFAULT_OT_SETTINGS),
      confirmations: confirmations,
      teamLogs: teamLogs,
      transactions: finance.transactions,
      categories: finance.categories,
      accounts: finance.accounts,
      dailyPlans: dailyPlans,
      payrollPayouts: [],
      workTypes: DEFAULT_WORK_TYPES.map(cloneWorkType),
      nextWorkerSeq: seq,
      seededAt: new Date().toISOString()
    };
  }

  function createDailyPlanSeed_(today) {
    const now = new Date().toISOString();
    function plan(id, offset, siteId, teamId, phase, taskTitle, targetNote, plannedWorkers, materials, status, blockerNote) {
      const date = addDays(today, offset);
      return {
        id: id,
        date: date,
        siteId: siteId,
        teamId: teamId,
        phase: phase,
        shift: "08:00–17:00",
        taskTitle: taskTitle,
        targetNote: targetNote,
        plannedWorkers: plannedWorkers,
        materials: materials,
        status: status,
        blockerNote: blockerNote || "",
        createdAt: date + "T07:30:00",
        updatedAt: now
      };
    }
    return [
      plan("PL-001", -2, "S-01", "T-01", "โครงสร้าง ค.ส.ล.", "ตั้งนั่งร้านฝั่งทิศตะวันออก", "ตั้งนั่งร้านให้ครบ 2 ช่วงเสา", 6, "นั่งร้าน ข้อต่อ นั่งร้าน", "done", ""),
      plan("PL-002", -2, "S-03", "T-03", "ก่ออิฐ/ฉาบปูน", "ก่ออิฐผนังโซน A", "ก่อผนังโซน A ให้ได้แนวระดับ", 6, "อิฐมวลเบา ปูนก่อ", "done", ""),
      plan("PL-003", -1, "S-01", "T-01", "โครงสร้าง ค.ส.ล.", "ติดตั้งเชิงชายและไม้แปฝั่งทิศเหนือ", "ปิดงานเชิงชายให้ครบแนว", 6, "ไม้แป ตะปู บันได", "done", ""),
      plan("PL-004", -1, "S-02", "T-02", "ก่ออิฐ/ฉาบปูน", "ฉาบผนังชั้น 2 ฝั่งลิฟต์", "ฉาบให้ได้ 80%", 5, "ปูนฉาบ เกรียง", "done", ""),
      plan("PL-005", -1, "S-04", "T-04", "", "ขนอิฐมวลเบาและเก็บเศษวัสดุ", "ขนอิฐ 1,200 ก้อน", 5, "รถเข็น ถุงมือ", "done", ""),
      plan("PL-006", 0, "S-01", "T-01", "โครงสร้าง ค.ส.ล.", "เก็บงานโครงหลังคาและเชิงชาย", "ปิดแนวเชิงชายฝั่งทิศใต้", 6, "ไม้เชิงชาย สกรู", "doing", ""),
      plan("PL-007", 0, "S-01", "T-06", "ระบบไฟ/ประปา", "เดินท่อร้อยสายไฟชั้น 1", "เดินท่อโซนห้องนอนให้ครบ", 6, "ท่อ PVC ข้อต่อ", "planned", ""),
      plan("PL-008", 0, "S-02", "T-02", "ก่ออิฐ/ฉาบปูน", "ฉาบละเอียดผนังชั้น 2", "ฉาบห้องประชุมให้เสร็จ", 5, "ปูนฉาบละเอียด", "delayed", "รอวัสดุปูนฉาบเข้าไซต์ช่วงบ่าย"),
      plan("PL-009", 0, "S-03", "T-03", "ก่ออิฐ/ฉาบปูน", "ก่ออิฐผนังโซน B", "ก่อผนังโซน B ให้ได้ดิ่ง", 6, "อิฐมวลเบา ปูนก่อ", "doing", ""),
      plan("PL-010", 0, "S-04", "T-04", "", "ขนอิฐมวลเบาและเก็บเศษวัสดุ", "ขนให้ครบ 800 ก้อน", 5, "รถเข็น ถุงมือ", "doing", ""),
      plan("PL-011", 0, "S-05", "T-05", "", "ผูกเหล็กพื้นชั้น 1 โซนกลาง", "ผูกเหล็กให้ครบก่อนเทพื้น", 5, "เหล็กเส้น ลวดผูก", "planned", ""),
      plan("PL-012", 1, "S-01", "T-01", "กระเบื้อง/สถาปัตย์", "เตรียมผิวพื้นชั้น 1 ก่อนปูกระเบื้อง", "ปรับระดับพื้นห้องนั่งเล่น", 6, "ปูนทราย ไม้บรรทัดระดับ", "planned", ""),
      plan("PL-013", 1, "S-02", "T-02", "กระเบื้อง/สถาปัตย์", "ติดตั้งฝ้าเพดานชั้น 2", "ติดตั้งโครงฝ้าห้องประชุม", 5, "โครงคร่าว แผ่นฝ้า", "planned", ""),
      plan("PL-014", 1, "S-05", "T-05", "", "เทพื้นชั้น 1 โซนกลาง", "เทพื้นให้ได้ระดับตามแบบ", 5, "คอนกรีตผสมเสร็จ เครื่องจี้", "planned", ""),
      plan("PL-015", 2, "S-01", "T-06", "ระบบไฟ/ประปา", "เดินท่อประปาห้องน้ำชั้น 1", "เดินท่อน้ำดีและน้ำทิ้งให้ครบ", 6, "ท่อ PVC กาวท่อ", "planned", ""),
      plan("PL-016", 2, "S-03", "T-03", "กระเบื้อง/สถาปัตย์", "ฉาบเก็บงานผนังโซน A", "เก็บมุมและรอยต่อผนัง", 6, "ปูนฉาบ เกรียง", "planned", "")
    ].concat(createMonthPlanSeed_(today));
  }

  function createMonthPlanSeed_(today) {
    const now = new Date().toISOString();
    const templates = [
      ["S-01", "T-01", "โครงสร้าง ค.ส.ล.", "ตั้งแบบเสาชั้น 2 ฝั่งทิศตะวันออก", "ตั้งแบบให้ได้ดิ่งครบ 4 ต้น", 6, "ไม้แบบ นั่งร้าน"],
      ["S-02", "T-02", "ก่ออิฐ/ฉาบปูน", "ฉาบหยาบผนังโถงชั้น 1", "ฉาบโถงให้ได้แนวระดับ", 5, "ปูนฉาบ เกรียง"],
      ["S-03", "T-03", "ก่ออิฐ/ฉาบปูน", "ก่ออิฐผนังโซน C", "ก่อผนังโซน C ให้ได้ดิ่ง", 6, "อิฐมวลเบา ปูนก่อ"],
      ["S-04", "T-04", "", "เก็บเศษวัสดุและจัดลานกองของ", "เคลียร์ทางเดินรถให้โล่ง", 4, "รถเข็น ถุงมือ"],
      ["S-05", "T-05", "", "ผูกเหล็กคานชั้น 1", "ผูกเหล็กคานให้ครบก่อนเท", 5, "เหล็กเส้น ลวดผูก"],
      ["S-01", "T-06", "ระบบไฟ/ประปา", "เดินท่อร้อยสายไฟชั้น 2", "เดินท่อห้องนอนใหญ่ให้ครบ", 5, "ท่อ PVC ข้อต่อ"]
    ];
    const rows = [];
    let seq = 17;
    for (let offset = -25; offset <= 5; offset += 1) {
      if (offset >= -2 && offset <= 2) continue;
      const date = addDays(today, offset);
      const dow = new Date(date + "T12:00:00").getDay();
      if (dow === 0) continue;
      const count = offset === -8 ? 4 : (dow === 6 ? 1 : (Math.abs(offset) % 3 === 0 ? 3 : 2));
      for (let i = 0; i < count; i += 1) {
        const tpl = templates[(Math.abs(offset) + i) % templates.length];
        let status = "planned";
        let blocker = "";
        if (offset < 0) status = (offset === -8 && i === 0) ? "delayed" : "done";
        if (offset === -8 && i === 0) blocker = "ฝนตกหนัก เลื่อนงานฉาบไปวันถัดไป";
        if (offset > 0 && i === 0 && offset % 4 === 0) status = "doing";
        const id = "PL-" + String(seq).padStart(3, "0");
        seq += 1;
        rows.push({
          id: id,
          date: date,
          siteId: tpl[0],
          teamId: tpl[1],
          phase: tpl[2],
          shift: "08:00–17:00",
          taskTitle: tpl[3],
          targetNote: tpl[4],
          plannedWorkers: tpl[5],
          materials: tpl[6],
          status: status,
          blockerNote: blocker,
          createdAt: date + "T07:30:00",
          updatedAt: now
        });
      }
    }
    return rows;
  }

  function defaultCategories() {
    const now = new Date().toISOString();
    const rows = [
      ["CAT-IN-01", "รับเงินงวดงาน", "income", true, 1],
      ["CAT-IN-02", "เงินมัดจำโครงการ", "income", false, 2],
      ["CAT-IN-03", "งานเพิ่ม (VO)", "income", true, 3],
      ["CAT-IN-04", "รับคืนเงินเบิก", "income", false, 4],
      ["CAT-IN-05", "รายรับอื่น", "income", false, 5],
      ["CAT-EX-01", "วัสดุก่อสร้าง", "expense", false, 1],
      ["CAT-EX-02", "ค่าแรงรายวัน / OT", "expense", true, 2],
      ["CAT-EX-03", "เงินเบิกรายคน", "expense", true, 3],
      ["CAT-EX-04", "จ่ายงวดทีมเหมา", "expense", true, 4],
      ["CAT-EX-05", "ค่าเครื่องจักร / ขนส่ง", "expense", false, 5],
      ["CAT-EX-06", "ค่าดำเนินการหน้างาน", "expense", false, 6],
      ["CAT-EX-07", "ค่าใช้จ่ายอื่น", "expense", false, 7],
      ["CAT-EX-08", "เงินเพิ่มพิเศษ", "expense", true, 8],
      ["CAT-EX-09", "จ่ายค่าแรง", "expense", true, 9]
    ];
    return rows.map(function (r) {
      return { id: r[0], name: r[1], type: r[2], isSystem: r[3], active: true, sortOrder: r[4], createdAt: now };
    });
  }

  function defaultAccounts() {
    const now = new Date().toISOString();
    return [
      { id: "ACC-01", name: "โอนบัญชีบริษัท", type: "bank", openingBalance: 850000, active: true, createdAt: now },
      { id: "ACC-02", name: "เงินสดย่อยหน้างาน", type: "cash", openingBalance: 45000, active: true, createdAt: now },
      { id: "ACC-03", name: "พร้อมเพย์", type: "promptpay", openingBalance: 28000, active: true, createdAt: now },
      { id: "ACC-04", name: "เช็คธนาคาร", type: "cheque", openingBalance: 0, active: true, createdAt: now }
    ];
  }

  function createFinanceSeed_(today, yesterday, sites, teams, workers, attendance, advances, milestones, variations, contracts, bonuses) {
    const categories = defaultCategories();
    const accounts = defaultAccounts();
    const transactions = [];
    const now = new Date().toISOString();

    function pushTx(row) {
      transactions.push(Object.assign({
        counterparty: "",
        accountId: "ACC-01",
        slipUrl: "",
        slipId: "",
        note: "",
        source: "manual",
        refType: "",
        refId: "",
        createdAt: now,
        updatedAt: now
      }, row));
    }

    pushTx({ id: "TX-1001", date: addDays(today, -18), siteId: "S-05", type: "income", category: "รับเงินงวดงาน", title: "รับเงินงวด 1 งานเหมาโครงสร้าง", counterparty: "เจ้าของโครงการ ลาดพร้าว", accountId: "ACC-01", amount: 555000, status: "settled" });
    pushTx({ id: "TX-1002", date: addDays(today, -12), siteId: "S-01", type: "income", category: "เงินมัดจำโครงการ", title: "รับมัดจำงวดเริ่มงานบ้านบางนา", counterparty: "คุณกิตติ เจ้าของบ้าน", accountId: "ACC-01", amount: 480000, status: "settled" });
    pushTx({ id: "TX-1003", date: addDays(today, -5), siteId: "S-02", type: "income", category: "รับเงินงวดงาน", title: "รับเงินงวดฉาบและฝ้า งวด 1", counterparty: "นิติบุคคลอาคารลาดพร้าว", accountId: "ACC-01", amount: 126000, status: "settled" });
    pushTx({ id: "TX-1004", date: addDays(today, -2), siteId: "S-03", type: "income", category: "เงินมัดจำโครงการ", title: "มัดจำงานโกดังโซน B", counterparty: "บจก. สยามคลังสินค้า", accountId: "ACC-04", amount: 300000, status: "pending" });
    pushTx({ id: "TX-1005", date: yesterday, siteId: "S-01", type: "income", category: "รายรับอื่น", title: "ขายเศษเหล็กหน้างาน", counterparty: "ร้านของเก่าบางนา", accountId: "ACC-02", amount: 8500, status: "settled" });
    pushTx({ id: "TX-1006", date: today, siteId: "S-02", type: "income", category: "รับคืนเงินเบิก", title: "คนงานคืนเงินเบิกเกิน", counterparty: "นภา ทองดี", accountId: "ACC-03", amount: 400, status: "pending" });

    pushTx({ id: "TX-2001", date: addDays(today, -16), siteId: "S-01", type: "expense", category: "วัสดุก่อสร้าง", title: "ซื้อปูนซีเมนต์และทรายหยาบ", counterparty: "ร้านวัสดุก่อสร้างบางนา", accountId: "ACC-01", amount: 86500, status: "settled", slipUrl: placeholderPhoto("สลิปค่าวัสดุ 86,500", 24) });
    pushTx({ id: "TX-2002", date: addDays(today, -14), siteId: "S-03", type: "expense", category: "ค่าเครื่องจักร / ขนส่ง", title: "ค่าเช่ารถเครนลงเสาเข็ม", counterparty: "หจก. เครนสมุทรปราการ", accountId: "ACC-01", amount: 42000, status: "settled" });
    pushTx({ id: "TX-2003", date: addDays(today, -11), siteId: "S-02", type: "expense", category: "วัสดุก่อสร้าง", title: "กระเบื้องและกาวยาแนว ชั้น 2", counterparty: "ไทวัสดุ ลาดพร้าว", accountId: "ACC-01", amount: 53800, status: "settled" });
    pushTx({ id: "TX-2004", date: addDays(today, -8), siteId: "S-01", type: "expense", category: "ค่าดำเนินการหน้างาน", title: "ค่าน้ำค่าไฟและผ้าใบคลุมงาน", counterparty: "โฟร์แมนสมชาย", accountId: "ACC-02", amount: 7600, status: "settled" });
    pushTx({ id: "TX-2005", date: addDays(today, -6), siteId: "S-04", type: "expense", category: "ค่าเครื่องจักร / ขนส่ง", title: "ค่าขนอิฐมวลเบาเข้าไซต์", counterparty: "รถบรรทุกพี่ต้น", accountId: "ACC-03", amount: 3500, status: "settled" });
    pushTx({ id: "TX-2006", date: addDays(today, -4), siteId: "S-03", type: "expense", category: "วัสดุก่อสร้าง", title: "เหล็กเส้นและลวดผูกเหล็ก โซน B", counterparty: "ร้านเหล็กบางพลี", accountId: "ACC-01", amount: 128000, status: "pending" });
    pushTx({ id: "TX-2007", date: addDays(today, -3), siteId: "S-05", type: "expense", category: "ค่าใช้จ่ายอื่น", title: "ค่าแบบหล่อและไม้ค้ำยัน", counterparty: "ร้านไม้แบบมีนบุรี", accountId: "ACC-02", amount: 18400, status: "settled" });
    pushTx({ id: "TX-2008", date: yesterday, siteId: "S-02", type: "expense", category: "ค่าดำเนินการหน้างาน", title: "ค่าอาหารกลางวันทีมฉาบ", counterparty: "ร้านข้าวตามสั่ง", accountId: "ACC-02", amount: 1450, status: "settled" });
    pushTx({ id: "TX-2009", date: today, siteId: "S-01", type: "expense", category: "วัสดุก่อสร้าง", title: "สีรองพื้นและอุปกรณ์ทาสี", counterparty: "ร้านสีบางนา", accountId: "ACC-03", amount: 9200, status: "pending" });

    advances.forEach(function (adv) {
      if (adv.status === "rejected") return;
      const worker = workers.find(function (w) { return w.id === adv.workerId; });
      const team = worker ? teams.find(function (t) { return t.id === worker.teamId; }) : null;
      const settled = adv.status === "approved" || adv.status === "deducted";
      pushTx({
        id: "TX-" + adv.id,
        date: String(adv.createdAt).slice(0, 10),
        siteId: team ? team.siteId : "",
        type: "expense",
        category: "เงินเบิกรายคน",
        title: "เบิกเงิน " + (worker ? worker.name : adv.workerId),
        counterparty: worker ? worker.name : "",
        amount: Number(adv.amount) || 0,
        status: settled ? "settled" : "pending",
        source: "auto_advance",
        refType: "advance",
        refId: adv.id,
        accountId: "ACC-03",
        slipUrl: adv.slipPhoto || ""
      });
    });

    milestones.forEach(function (ms) {
      if (ms.status !== "paid") return;
      const contract = contracts.find(function (c) { return c.id === ms.contractId; });
      pushTx({
        id: "TX-" + ms.id,
        date: ms.paidAt || today,
        siteId: contract ? contract.siteId : "",
        type: "expense",
        category: "จ่ายงวดทีมเหมา",
        title: "จ่าย" + ms.name + (contract ? " · " + contract.title : ""),
        amount: Number(ms.amount) || 0,
        status: "settled",
        source: "auto_milestone",
        refType: "milestone",
        refId: ms.id,
        accountId: "ACC-01"
      });
    });

    variations.forEach(function (vo) {
      const contract = contracts.find(function (c) { return c.id === vo.contractId; });
      const isReduce = vo.type === "reduce";
      pushTx({
        id: "TX-" + vo.id,
        date: vo.date,
        siteId: contract ? contract.siteId : "",
        type: isReduce ? "expense" : "income",
        category: isReduce ? "ค่าใช้จ่ายอื่น" : "งานเพิ่ม (VO)",
        title: (isReduce ? "งานลด · " : "งานเพิ่ม · ") + vo.title,
        amount: Number(vo.amount) || 0,
        status: "pending",
        source: "auto_variation",
        refType: "variation",
        refId: vo.id,
        note: vo.note || ""
      });
    });

    return { transactions: transactions, categories: categories, accounts: accounts };
  }

  global.MockData = {
    createSeed: createSeed,
    isoDate: isoDate,
    addDays: addDays,
    wageOf: wageOf,
    wageBreakdown: wageBreakdown,
    otHourlyRate: otHourlyRate,
    resolveOtRule: resolveOtRule,
    normalizeOtSettings: normalizeOtSettings,
    defaultOtSettings: function () { return normalizeOtSettings(DEFAULT_OT_SETTINGS); },
    otRuleOptions: OT_RULE_OPTIONS,
    bonusCategories: BONUS_CATEGORIES,
    bonusCategoryLabel: bonusCategoryLabel,
    roundMoney: roundMoney,
    placeholderPhoto: placeholderPhoto,
    defaultCategories: defaultCategories,
    defaultAccounts: defaultAccounts,
    defaultWorkTypes: function () { return DEFAULT_WORK_TYPES.map(cloneWorkType); },
    normalizeWorkTypeLabel: normalizeWorkTypeLabel,
    normalizeWorkTypes: normalizeWorkTypes,
    customWorkTypes: customWorkTypes,
    findWorkType: findWorkType,
    workTypeLabelOf: workTypeLabelOf,
    isSystemWorkType: isSystemWorkType,
    usesConstructionPhases: usesConstructionPhases
  };
})(window);
