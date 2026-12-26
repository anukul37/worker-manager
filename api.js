/**
 * ชั้นเชื่อมต่อข้อมูล
 * - ไม่มี URL ของ Apps Script = โหมดทดลอง บันทึกลง localStorage
 * - มี URL = เรียก Google Apps Script ด้วย POST text/plain เพื่อเลี่ยง CORS preflight
 */
(function (global) {
  const cfg = function () {
    return global.APP_CONFIG || {};
  };

  const DEMO_FLAG = "changthai_force_demo";
  const LIVE_CACHE_KEY = "changthai_live_cache_v1";
  const DEFAULT_PHASES = ["งานดิน/ฐานราก", "โครงสร้าง ค.ส.ล.", "ก่ออิฐ/ฉาบปูน", "กระเบื้อง/สถาปัตย์", "ระบบไฟ/ประปา"];
  const COLLECTION_KEYS = [
    "sites", "teams", "workers", "attendance", "contracts", "milestones", "variations",
    "progressLogs", "advances", "bonuses", "teamLogs", "transactions", "categories", "accounts", "dailyPlans",
    "payrollPayouts"
  ];
  const PREPEND_KEYS = {
    transactions: true,
    advances: true,
    bonuses: true,
    payrollPayouts: true,
    progressLogs: true,
    teamLogs: true,
    dailyPlans: true,
    variations: true
  };
  let liveMemory = null;

  function storageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : raw;
    } catch (err) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    localStorage.setItem(key, value);
  }

  function cloneData(data) {
    return JSON.parse(JSON.stringify(data || {}));
  }

  function stripHeavyPhotos(data) {
    const copy = cloneData(data || {});
    function stripValue(value) {
      if (typeof value === "string" && value.indexOf("data:") === 0) return "";
      if (Array.isArray(value)) return value.map(stripValue);
      return value;
    }
    (copy.progressLogs || []).forEach(function (row) { row.photos = stripValue(row.photos || []); });
    (copy.teamLogs || []).forEach(function (row) { row.photos = stripValue(row.photos || []); });
    (copy.advances || []).forEach(function (row) { row.slipPhoto = stripValue(row.slipPhoto || ""); });
    (copy.payrollPayouts || []).forEach(function (row) {
      row.slipPhoto = stripValue(row.slipPhoto || "");
      if (row.slipUrl && String(row.slipUrl).indexOf("data:") === 0) row.slipUrl = "";
    });
    (copy.transactions || []).forEach(function (row) {
      if (row.slipUrl && String(row.slipUrl).indexOf("data:") === 0) row.slipUrl = "";
    });
    return copy;
  }

  function saveLiveCache(data) {
    try {
      localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(stripHeavyPhotos(data)));
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadLiveCache() {
    try {
      const raw = localStorage.getItem(LIVE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      const data = normalizeLive(parsed);
      syncAutoTransactionsLocal(data);
      return data;
    } catch (err) {
      return null;
    }
  }

  function rememberLive(data) {
    liveMemory = normalizeLive(cloneData(data));
    saveLiveCache(liveMemory);
    return liveMemory;
  }

  function forceDemo() {
    return storageGet(DEMO_FLAG, "") === "1";
  }

  function getGasUrl() {
    if (forceDemo()) return "";
    const override = storageGet(cfg().URL_KEY || "changthai_gas_url", "");
    if (override && override.trim()) return override.trim();
    return (cfg().GAS_WEB_APP_URL || "").trim();
  }

  function getToken() {
    const override = storageGet(cfg().TOKEN_KEY || "changthai_api_token", "");
    if (override && override.trim()) return override.trim();
    return (cfg().API_TOKEN || "").trim();
  }

  function isLive() {
    return Boolean(getGasUrl());
  }

  function saveConnection(url, token) {
    localStorage.removeItem(DEMO_FLAG);
    storageSet(cfg().URL_KEY || "changthai_gas_url", (url || "").trim());
    storageSet(cfg().TOKEN_KEY || "changthai_api_token", (token || "").trim());
  }

  function clearConnection() {
    localStorage.setItem(DEMO_FLAG, "1");
    localStorage.removeItem(cfg().URL_KEY || "changthai_gas_url");
    localStorage.removeItem(cfg().TOKEN_KEY || "changthai_api_token");
  }

  function demoKey() {
    return cfg().STORAGE_KEY || "changthai_workforce_v1";
  }

  function defaultPhases(progress) {
    const n = Number(progress) || 0;
    return DEFAULT_PHASES.map(function (name, i) {
      const bump = [30, 10, -5, -25, -15][i];
      return { name: name, progress: Math.max(0, Math.min(100, n + bump)), custom: false };
    });
  }

  function workTypesOf(data) {
    if (global.MockData && global.MockData.normalizeWorkTypes) {
      return global.MockData.normalizeWorkTypes(data && data.workTypes, data && data.sites, data && data.teams);
    }
    return (data && data.workTypes) || [];
  }

  function usesConstructionPhases(type) {
    if (global.MockData && global.MockData.usesConstructionPhases) return global.MockData.usesConstructionPhases(type);
    return type !== "daily" && type !== "contract";
  }

  function resolveWorkTypeId(data, type) {
    const types = workTypesOf(data);
    const found = global.MockData && global.MockData.findWorkType
      ? global.MockData.findWorkType(types, type)
      : types.find(function (row) { return row.id === type; });
    if (found) return found.id;
    const label = global.MockData && global.MockData.normalizeWorkTypeLabel
      ? global.MockData.normalizeWorkTypeLabel(type)
      : String(type || "").trim();
    if (!label) return "construction";
    const created = {
      id: uid("WT"),
      label: label,
      isSystem: false,
      createdAt: new Date().toISOString()
    };
    data.workTypes = types.concat([created]);
    return created.id;
  }

  function normalizeSite(site) {
    if (!site) return site;
    if (!Array.isArray(site.phases) || !site.phases.length) {
      site.phases = usesConstructionPhases(site.type) ? defaultPhases(site.progress) : [];
    } else {
      site.phases = site.phases.map(function (p) {
        return {
          name: p.name,
          progress: Number(p.progress) || 0,
          custom: p.custom === true || DEFAULT_PHASES.indexOf(p.name) < 0
        };
      });
    }
    if (!site.status) site.status = "active";
    return site;
  }

  function ensureShape(data) {
    data = data || {};
    data.sites = (data.sites || []).map(normalizeSite);
    data.teams = data.teams || [];
    data.workers = data.workers || [];
    data.attendance = data.attendance || [];
    data.contracts = data.contracts || [];
    data.milestones = data.milestones || [];
    data.variations = data.variations || [];
    data.progressLogs = data.progressLogs || [];
    data.advances = data.advances || [];
    data.bonuses = data.bonuses || [];
    data.otSettings = global.MockData.normalizeOtSettings
      ? global.MockData.normalizeOtSettings(data.otSettings)
      : (data.otSettings || {});
    data.workers = (data.workers || []).map(function (w) {
      if (!w.otRule) w.otRule = "global";
      return w;
    });
    data.teamLogs = data.teamLogs || [];
    data.confirmations = data.confirmations || {};
    data.transactions = data.transactions || [];
    data.categories = data.categories && data.categories.length ? data.categories : (global.MockData.defaultCategories ? global.MockData.defaultCategories() : []);
    ensureSystemCategories(data);
    data.accounts = data.accounts && data.accounts.length ? data.accounts : (global.MockData.defaultAccounts ? global.MockData.defaultAccounts() : []);
    data.dailyPlans = data.dailyPlans || [];
    data.payrollPayouts = (data.payrollPayouts || []).map(normalizePayrollPayout);
    data.workTypes = workTypesOf(data);
    return data;
  }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(demoKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.workers && parsed.workers.length) {
          const shaped = ensureShape(parsed);
          if (!parsed.transactions || !parsed.categories || !parsed.accounts || !parsed.dailyPlans || !parsed.bonuses || !parsed.otSettings || !parsed.workTypes || !parsed.payrollPayouts) {
            const seed = global.MockData.createSeed();
            if (!parsed.transactions) shaped.transactions = seed.transactions || [];
            if (!parsed.categories) shaped.categories = seed.categories || [];
            if (!parsed.accounts) shaped.accounts = seed.accounts || [];
            if (!parsed.dailyPlans) shaped.dailyPlans = seed.dailyPlans || [];
            if (!parsed.bonuses) shaped.bonuses = seed.bonuses || [];
            if (!parsed.otSettings) shaped.otSettings = seed.otSettings || global.MockData.defaultOtSettings();
            if (!parsed.workTypes) shaped.workTypes = workTypesOf(shaped);
            if (!parsed.payrollPayouts) shaped.payrollPayouts = seed.payrollPayouts || [];
          }
          if (shaped.dailyPlans && shaped.dailyPlans.length && shaped.dailyPlans.length < 20) {
            const seedPlans = (global.MockData.createSeed().dailyPlans || []);
            const have = {};
            shaped.dailyPlans.forEach(function (p) { have[p.id] = true; });
            seedPlans.forEach(function (p) {
              if (!have[p.id]) shaped.dailyPlans.push(p);
            });
          }
          syncAutoTransactionsLocal(shaped);
          saveDemo(shaped);
          return shaped;
        }
      }
    } catch (err) {
      console.warn("demo load failed", err);
    }
    const seed = ensureShape(global.MockData.createSeed());
    syncAutoTransactionsLocal(seed);
    saveDemo(seed);
    return seed;
  }

  function saveDemo(data) {
    try {
      localStorage.setItem(demoKey(), JSON.stringify(data));
      return true;
    } catch (err) {
      console.warn("demo save failed", err);
      return false;
    }
  }

  function resetDemo() {
    localStorage.removeItem(demoKey());
    return loadDemo();
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function todayIso() {
    return global.MockData.isoDate(new Date());
  }

  function otSettingsOf(data) {
    return global.MockData.normalizeOtSettings
      ? global.MockData.normalizeOtSettings(data && data.otSettings)
      : ((data && data.otSettings) || {});
  }

  function wageOf(rate, status, ot, worker, settings) {
    return global.MockData.wageOf(rate, status, ot, worker, settings);
  }

  function wageBreakdown(rate, status, ot, worker, settings) {
    if (global.MockData.wageBreakdown) return global.MockData.wageBreakdown(rate, status, ot, worker, settings);
    return { base: 0, otHours: Number(ot) || 0, otPay: 0, hourly: 0, total: wageOf(rate, status, ot, worker, settings), ruleLabel: "" };
  }

  function payoutItemsOf(payout) {
    if (!payout) return [];
    if (Array.isArray(payout.items)) return payout.items;
    if (typeof payout.itemsJson === "string" && payout.itemsJson) {
      try { return JSON.parse(payout.itemsJson); } catch (err) { return []; }
    }
    return [];
  }

  function normalizePayrollPayout(row) {
    row = Object.assign({}, row || {});
    row.paidAt = String(row.paidAt || row.date || "").slice(0, 10);
    row.periodStart = String(row.periodStart || "").slice(0, 10);
    row.periodEnd = String(row.periodEnd || "").slice(0, 10);
    row.accountId = row.accountId || "ACC-02";
    row.note = row.note || "";
    row.slipPhoto = row.slipPhoto || row.slipUrl || "";
    row.slipId = row.slipId || "";
    row.status = row.status === "voided" ? "voided" : "paid";
    row.items = payoutItemsOf(row).map(function (item) {
      return {
        workerId: item.workerId,
        workerName: item.workerName || "",
        teamId: item.teamId || "",
        days: Number(item.days) || 0,
        wage: Number(item.wage) || 0,
        bonus: Number(item.bonus) || 0,
        advanced: Number(item.advanced) || 0,
        net: Number(item.net) || 0,
        advances: Array.isArray(item.advances) ? item.advances : []
      };
    });
    row.totalAmount = Number(row.totalAmount) || row.items.reduce(function (s, item) { return s + (Number(item.net) || 0); }, 0);
    row.workerCount = Number(row.workerCount) || row.items.length;
    row.createdAt = row.createdAt || "";
    row.updatedAt = row.updatedAt || "";
    row.voidedAt = row.voidedAt || "";
    return row;
  }

  function activePayrollPayouts(data) {
    return (data.payrollPayouts || []).filter(function (p) { return p && p.status !== "voided"; });
  }

  function isPayrollDateSettled(data, workerId, date) {
    if (!workerId || !date) return false;
    return activePayrollPayouts(data).some(function (payout) {
      if (date < payout.periodStart || date > payout.periodEnd) return false;
      return payoutItemsOf(payout).some(function (item) { return String(item.workerId) === String(workerId); });
    });
  }

  function dateMatchesPayMode(date, start, end, mode, data, workerId) {
    if (!date || date < start || date > end) return false;
    if (!mode || mode === "all") return true;
    const settled = isPayrollDateSettled(data, workerId, date);
    if (mode === "unpaid") return !settled;
    if (mode === "paid") return settled;
    return true;
  }

  function workerPeriodPay(data, worker, start, end, mode) {
    const settings = otSettingsOf(data);
    let days = 0;
    let base = 0;
    let otHours = 0;
    let otPay = 0;
    let wage = 0;
    let ruleLabel = global.MockData.resolveOtRule
      ? global.MockData.resolveOtRule(worker, settings).label
      : "";
    (data.attendance || []).forEach(function (a) {
      if (a.workerId !== worker.id) return;
      if (!dateMatchesPayMode(a.date, start, end, mode, data, worker.id)) return;
      const part = wageBreakdown(worker.dailyRate, a.status, a.otHours, worker, settings);
      if (a.status === "present") days += 1;
      if (a.status === "half") days += 0.5;
      base += part.base;
      otHours += part.otHours;
      otPay += part.otPay;
      wage += part.total;
      ruleLabel = part.ruleLabel || ruleLabel;
    });
    const bonus = (data.bonuses || []).filter(function (b) {
      return b.workerId === worker.id && dateMatchesPayMode(b.date, start, end, mode, data, worker.id);
    }).reduce(function (s, b) { return s + (Number(b.amount) || 0); }, 0);
    const advanced = (data.advances || []).filter(function (a) {
      const day = String(a.createdAt || "").slice(0, 10);
      return a.workerId === worker.id &&
        (a.status === "approved" || a.status === "deducted" || a.status === "pending") &&
        dateMatchesPayMode(day, start, end, mode, data, worker.id);
    }).reduce(function (s, a) { return s + (Number(a.amount) || 0); }, 0);
    return {
      days: days,
      base: base,
      otHours: otHours,
      otPay: otPay,
      wage: wage,
      bonus: bonus,
      advanced: advanced,
      net: wage + bonus - advanced,
      ruleLabel: ruleLabel
    };
  }

  function workerPayrollView(data, worker, start, end) {
    const full = workerPeriodPay(data, worker, start, end, "all");
    const unpaid = workerPeriodPay(data, worker, start, end, "unpaid");
    const paid = workerPeriodPay(data, worker, start, end, "paid");
    let status = "ไม่มีรายได้";
    if (unpaid.net > 0) status = "รอจ่าย";
    else if (paid.net > 0 || paid.wage || paid.bonus || paid.advanced) status = "จ่ายแล้ว";
    else if (full.wage || full.bonus || full.advanced) status = "หักครบ / ไม่มียอด";
    return Object.assign({}, full, {
      unpaid: unpaid,
      paid: paid,
      remain: unpaid.net,
      paidNet: paid.net,
      status: status
    });
  }

  function attendancePeriodSummary(data, options) {
    const opts = options || {};
    const start = String(opts.start || "");
    const end = String(opts.end || "");
    const teamId = String(opts.teamId || "");
    const siteId = String(opts.siteId || "");
    const workerId = String(opts.workerId || "");
    const teams = data.teams || [];
    const sites = data.sites || [];
    const teamMap = {};
    const siteMap = {};
    teams.forEach(function (team) { teamMap[team.id] = team; });
    sites.forEach(function (site) { siteMap[site.id] = site; });

    const workers = (data.workers || []).filter(function (worker) {
      if (!worker || worker.active === false) return false;
      if (workerId && worker.id !== workerId) return false;
      if (teamId && worker.teamId !== teamId) return false;
      if (siteId) {
        const team = teamMap[worker.teamId];
        if (!team || team.siteId !== siteId) return false;
      }
      return true;
    });
    const workerMap = {};
    workers.forEach(function (worker) { workerMap[worker.id] = worker; });

    const people = workers.map(function (worker) {
      let present = 0;
      let half = 0;
      let absent = 0;
      (data.attendance || []).forEach(function (row) {
        if (row.workerId !== worker.id) return;
        if (start && row.date < start) return;
        if (end && row.date > end) return;
        if (row.status === "present") present += 1;
        else if (row.status === "half") half += 1;
        else if (row.status === "absent") absent += 1;
      });
      const pay = workerPayrollView(data, worker, start, end);
      const hasPay = Boolean(pay.wage || pay.bonus || pay.advanced);
      const status = pay.remain > 0 ? "ค้างจ่าย" : (hasPay ? "จ่ายแล้ว" : "ยังไม่มีรายการ");
      return {
        worker: worker,
        team: teamMap[worker.teamId] || null,
        present: present,
        half: half,
        absent: absent,
        otHours: pay.otHours,
        wage: pay.wage,
        bonus: pay.bonus,
        advanced: pay.advanced,
        net: pay.net,
        remain: pay.remain,
        status: status
      };
    });

    const totals = people.reduce(function (acc, row) {
      acc.present += row.present;
      acc.half += row.half;
      acc.absent += row.absent;
      acc.otHours += row.otHours;
      acc.wage += row.wage;
      acc.bonus += row.bonus;
      acc.advanced += row.advanced;
      acc.net += row.net;
      acc.remain += row.remain;
      return acc;
    }, { present: 0, half: 0, absent: 0, otHours: 0, wage: 0, bonus: 0, advanced: 0, net: 0, remain: 0 });

    const historyMap = {};
    (data.attendance || []).forEach(function (row) {
      if (!workerMap[row.workerId]) return;
      if (start && row.date < start) return;
      if (end && row.date > end) return;
      const team = teamMap[row.teamId] || teamMap[(workerMap[row.workerId] || {}).teamId] || null;
      const key = String(row.date || "") + "|" + String((team && team.id) || row.teamId || "");
      if (!historyMap[key]) {
        historyMap[key] = {
          date: row.date,
          teamId: (team && team.id) || row.teamId || "",
          teamName: team ? team.name : "ไม่ระบุทีม",
          siteName: team && siteMap[team.siteId] ? siteMap[team.siteId].name : "-",
          present: 0,
          half: 0,
          absent: 0,
          otHours: 0,
          wage: 0
        };
      }
      const item = historyMap[key];
      if (row.status === "present") item.present += 1;
      else if (row.status === "half") item.half += 1;
      else if (row.status === "absent") item.absent += 1;
      item.otHours += Number(row.otHours) || 0;
      item.wage += Number(row.wage) || 0;
    });
    const history = Object.keys(historyMap).map(function (key) { return historyMap[key]; }).sort(function (a, b) {
      const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (dateCmp) return dateCmp;
      return String(a.teamName || "").localeCompare(String(b.teamName || ""), "th");
    });

    return { people: people, totals: totals, history: history };
  }

  function unsettledAdvancesForWorker(data, workerId, start, end) {
    return (data.advances || []).filter(function (adv) {
      const day = String(adv.createdAt || "").slice(0, 10);
      if (adv.workerId !== workerId) return false;
      if (adv.status !== "approved") return false;
      return dateMatchesPayMode(day, start, end, "unpaid", data, workerId);
    });
  }

  function isLaborAccrualTx(tx) {
    if (!tx) return false;
    return tx.source === "auto_wage" || tx.source === "auto_bonus" || tx.refType === "wage" || tx.refType === "bonus";
  }

  function financeExpenseTotal(data) {
    return (data.transactions || []).filter(function (t) {
      return t.type === "expense" && t.status !== "pending" && !isLaborAccrualTx(t);
    }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
  }

  function sortFinanceLedgerRows(rows, source) {
    const order = {};
    (source || rows || []).forEach(function (tx, index) {
      if (tx && tx.id != null && order[tx.id] == null) order[tx.id] = index;
    });
    return (rows || []).slice().sort(function (a, b) {
      const dateCmp = String((b && b.date) || "").localeCompare(String((a && a.date) || ""));
      if (dateCmp) return dateCmp;
      const createdCmp = String((b && b.createdAt) || "").localeCompare(String((a && a.createdAt) || ""));
      if (createdCmp) return createdCmp;
      return (order[b && b.id] || 0) - (order[a && a.id] || 0);
    });
  }

  function financeCategoryBreakdown(transactions, type) {
    const rows = (transactions || []).filter(function (t) {
      if (!t || t.status === "pending") return false;
      if (isLaborAccrualTx(t)) return false;
      if (type && t.type !== type) return false;
      return true;
    });
    const groups = {};
    rows.forEach(function (t) {
      const name = String(t.category || "หมวดอื่นๆ").trim() || "หมวดอื่นๆ";
      if (!groups[name]) groups[name] = { name: name, type: t.type === "income" ? "income" : "expense", count: 0, amount: 0, items: [] };
      groups[name].count += 1;
      groups[name].amount += Number(t.amount) || 0;
      groups[name].items.push(t);
    });
    const total = rows.reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    const categories = Object.keys(groups).map(function (name) {
      const group = groups[name];
      group.items.sort(function (a, b) {
        const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (dateCmp) return dateCmp;
        return String(a.title || "").localeCompare(String(b.title || ""), "th");
      });
      group.share = total > 0 ? group.amount / total : 0;
      return group;
    }).sort(function (a, b) {
      if (b.amount !== a.amount) return b.amount - a.amount;
      return String(a.name).localeCompare(String(b.name), "th");
    });
    return {
      type: type || "",
      count: rows.length,
      total: total,
      categories: categories
    };
  }

  function ensureSystemCategories(data) {
    data.categories = data.categories || [];
    const defaults = global.MockData.defaultCategories ? global.MockData.defaultCategories() : [];
    if (!data.categories.length) {
      data.categories = defaults.slice();
      return;
    }
    defaults.filter(function (cat) { return cat.id === "CAT-EX-08" || cat.id === "CAT-EX-09"; }).forEach(function (cat) {
      const exists = data.categories.some(function (row) {
        return String(row.id) === String(cat.id) || (String(row.name) === String(cat.name) && String(row.type) === String(cat.type));
      });
      if (!exists) data.categories.push(cat);
    });
  }

  function categoryNameById(data, id, fallback) {
    const cat = (data.categories || []).find(function (row) { return String(row.id) === String(id); });
    return (cat && cat.name) || fallback;
  }

  function financeAccountId(data, preferred) {
    const accounts = data.accounts || [];
    const wanted = accounts.find(function (row) { return String(row.id) === String(preferred) && row.active !== false; });
    if (wanted) return wanted.id;
    const active = accounts.find(function (row) { return row.active !== false; });
    return (active && active.id) || preferred || "ACC-01";
  }

  function categoryInUse(data, name) {
    return (data.transactions || []).some(function (tx) { return String(tx.category || "") === String(name || ""); });
  }

  function accountInUse(data, id) {
    const usedTx = (data.transactions || []).some(function (tx) { return String(tx.accountId || "") === String(id); });
    const usedPay = (data.payrollPayouts || []).some(function (p) { return String(p.accountId || "") === String(id); });
    return usedTx || usedPay;
  }

  function payrollFinanceRefId(payoutId, workerId) {
    return String(payoutId) + ":" + (workerId || "_");
  }

  function payrollItemSiteId(data, item) {
    const worker = workerById(data, item && item.workerId);
    const teamId = (worker && worker.teamId) || (item && item.teamId) || "";
    const team = teamId ? teamById(data, teamId) : null;
    return team ? (team.siteId || "") : "";
  }

  function payrollPayoutFinanceSpecs(data, payout) {
    const specs = [];
    const usedRef = {};
    payoutItemsOf(payout).forEach(function (item, index) {
      const amount = Number(item.net) || 0;
      if (!(amount > 0)) return;
      const worker = workerById(data, item.workerId);
      const name = item.workerName || (worker ? worker.name : "") || item.workerId || "";
      const siteId = payrollItemSiteId(data, item);
      const team = worker ? teamById(data, worker.teamId) : (item.teamId ? teamById(data, item.teamId) : null);
      const noteParts = [];
      if (payout.periodStart && payout.periodEnd) noteParts.push("รอบ " + payout.periodStart + " ถึง " + payout.periodEnd);
      if (team && team.name) noteParts.push(team.name);
      if (payout.note) noteParts.push(payout.note);
      let workerKey = String(item.workerId || ("item-" + index));
      if (usedRef[workerKey]) workerKey = workerKey + "-" + index;
      usedRef[workerKey] = true;
      specs.push({
        date: payout.paidAt || todayIso(),
        siteId: siteId || "",
        type: "expense",
        category: categoryNameById(data, "CAT-EX-09", "จ่ายค่าแรง"),
        title: "จ่ายค่าแรง " + name,
        counterparty: name,
        amount: amount,
        status: "settled",
        source: "auto_payroll",
        refType: "payroll",
        refId: payrollFinanceRefId(payout.id, workerKey),
        accountId: financeAccountId(data, payout.accountId || "ACC-02"),
        slipUrl: payout.slipPhoto || payout.slipUrl || "",
        slipId: payout.slipId || "",
        note: noteParts.join(" · ")
      });
    });
    if (!specs.length && Number(payout.totalAmount) > 0) {
      const noteParts = [];
      if (payout.periodStart && payout.periodEnd) noteParts.push("รอบ " + payout.periodStart + " ถึง " + payout.periodEnd);
      if (payout.note) noteParts.push(payout.note);
      specs.push({
        date: payout.paidAt || todayIso(),
        siteId: "",
        type: "expense",
        category: categoryNameById(data, "CAT-EX-09", "จ่ายค่าแรง"),
        title: "จ่ายค่าแรง",
        counterparty: "",
        amount: Number(payout.totalAmount) || 0,
        status: "settled",
        source: "auto_payroll",
        refType: "payroll",
        refId: payrollFinanceRefId(payout.id, "_"),
        accountId: financeAccountId(data, payout.accountId || "ACC-02"),
        slipUrl: payout.slipPhoto || payout.slipUrl || "",
        slipId: payout.slipId || "",
        note: noteParts.join(" · ")
      });
    }
    return specs;
  }

  function removePayrollFinanceRows(data, payoutId) {
    (data.transactions || []).slice().forEach(function (tx) {
      if (tx.refType !== "payroll") return;
      const refId = String(tx.refId || "");
      if (refId === String(payoutId) || refId.indexOf(String(payoutId) + ":") === 0) {
        upsertAutoTx(data, { refType: "payroll", refId: tx.refId, remove: true });
      }
    });
  }

  function syncPayrollPayoutTransactions(data) {
    const keep = {};
    (data.payrollPayouts || []).forEach(function (raw) {
      const payout = normalizePayrollPayout(raw);
      if (payout.status === "voided") {
        removePayrollFinanceRows(data, payout.id);
        return;
      }
      const specs = payrollPayoutFinanceSpecs(data, payout);
      specs.forEach(function (spec) {
        keep[spec.refId] = true;
        upsertAutoTx(data, spec);
      });
      (data.transactions || []).slice().forEach(function (tx) {
        if (tx.refType !== "payroll") return;
        const refId = String(tx.refId || "");
        const belongs = refId === String(payout.id) || refId.indexOf(String(payout.id) + ":") === 0;
        if (belongs && !keep[refId]) upsertAutoTx(data, { refType: "payroll", refId: tx.refId, remove: true });
      });
    });
    (data.transactions || []).slice().forEach(function (tx) {
      if (tx.refType !== "payroll" && tx.source !== "auto_payroll") return;
      const payoutId = String(tx.refId || "").split(":")[0];
      const payout = (data.payrollPayouts || []).find(function (row) { return String(row.id) === payoutId; });
      if (!payout || payout.status === "voided" || !keep[tx.refId]) {
        upsertAutoTx(data, { refType: tx.refType || "payroll", refId: tx.refId, remove: true });
      }
    });
  }

  function purgeLaborAccrualTransactions(data) {
    data.transactions = (data.transactions || []).filter(function (tx) {
      return !isLaborAccrualTx(tx);
    });
  }

  function recomputeAttendanceWages(data, workerIds) {
    const settings = otSettingsOf(data);
    const wanted = workerIds && workerIds.length ? workerIds.reduce(function (map, id) { map[String(id)] = true; return map; }, {}) : null;
    (data.attendance || []).forEach(function (a) {
      if (wanted && !wanted[String(a.workerId)]) return;
      const worker = workerById(data, a.workerId);
      const rate = worker ? Number(worker.dailyRate) || 0 : 0;
      a.wage = wageOf(rate, a.status, a.otHours, worker, settings);
    });
  }

  function workerSeq(value) {
    const m = String(value || "").match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) || 0 : 0;
  }

  function nextDailyPlanId(data) {
    let max = 0;
    const used = {};
    (data.dailyPlans || []).forEach(function (p) {
      const n = workerSeq(p.id);
      if (n > max) max = n;
      if (p.id) used[String(p.id)] = true;
    });
    let seq = max + 1;
    let id = "PL-" + String(seq).padStart(3, "0");
    while (used[id]) {
      seq += 1;
      id = "PL-" + String(seq).padStart(3, "0");
    }
    return id;
  }

  function nextWorkerCode(data) {
    const used = {};
    let max = 0;
    (data.workers || []).forEach(function (w) {
      const n = Math.max(workerSeq(w.code), workerSeq(w.id));
      if (n > max) max = n;
      if (w.code) used[String(w.code)] = true;
      if (w.id) used[String(w.id)] = true;
    });
    let seq = Math.max(max + 1, 1);
    let code = "W-" + String(seq).padStart(3, "0");
    while (used[code]) {
      seq += 1;
      code = "W-" + String(seq).padStart(3, "0");
    }
    data.nextWorkerSeq = seq + 1;
    return code;
  }

  function siteById(data, id) {
    return (data.sites || []).find(function (s) { return s.id === id; });
  }

  function teamById(data, id) {
    return (data.teams || []).find(function (t) { return t.id === id; });
  }

  function workerById(data, id, name) {
    const matches = (data.workers || []).filter(function (w) { return w.id === id; });
    if (matches.length > 1 && name) {
      return matches.find(function (w) { return w.name === name; }) || matches[0];
    }
    return matches[0];
  }

  function recalcSiteProgress(site) {
    if (site.phases && site.phases.length) {
      site.progress = Math.round(
        site.phases.reduce(function (s, p) { return s + (Number(p.progress) || 0); }, 0) / site.phases.length
      );
    }
  }

  function upsertAutoTx(data, spec) {
    data.transactions = data.transactions || [];
    const idx = data.transactions.findIndex(function (t) {
      return t.refType === spec.refType && String(t.refId) === String(spec.refId);
    });
    if (spec.remove) {
      if (idx >= 0) data.transactions.splice(idx, 1);
      return null;
    }
    const now = new Date().toISOString();
    if (idx >= 0) {
      const row = data.transactions[idx];
      Object.assign(row, spec, { id: row.id, createdAt: row.createdAt || now, updatedAt: now, source: spec.source || row.source });
      return row;
    }
    const row = Object.assign({
      id: uid("TX"),
      counterparty: "",
      accountId: "ACC-01",
      slipUrl: "",
      slipId: "",
      note: "",
      createdAt: now,
      updatedAt: now
    }, spec);
    data.transactions.unshift(row);
    return row;
  }

  function syncAutoTransactionsLocal(data) {
    const settings = otSettingsOf(data);
    ensureSystemCategories(data);
    purgeLaborAccrualTransactions(data);
    if (settings.autoSyncFinance === false) {
      (data.transactions || []).slice().forEach(function (tx) {
        if (tx.refType === "payroll" || tx.source === "auto_payroll") {
          upsertAutoTx(data, { refType: tx.refType || "payroll", refId: tx.refId, remove: true });
        }
      });
      return { synced: false, skipped: true };
    }

    (data.advances || []).forEach(function (adv) {
      if (adv.status === "rejected") {
        upsertAutoTx(data, { refType: "advance", refId: adv.id, remove: true });
        return;
      }
      const worker = workerById(data, adv.workerId);
      const team = worker ? teamById(data, worker.teamId) : null;
      const settled = adv.status === "approved" || adv.status === "deducted";
      upsertAutoTx(data, {
        date: String(adv.createdAt || todayIso()).slice(0, 10),
        siteId: team ? team.siteId : "",
        type: "expense",
        category: categoryNameById(data, "CAT-EX-03", "เงินเบิกรายคน"),
        title: "เบิกเงิน " + (worker ? worker.name : adv.workerId),
        counterparty: worker ? worker.name : "",
        amount: Number(adv.amount) || 0,
        status: settled ? "settled" : "pending",
        source: "auto_advance",
        refType: "advance",
        refId: adv.id,
        accountId: financeAccountId(data, "ACC-03"),
        slipUrl: adv.slipPhoto || ""
      });
    });

    (data.milestones || []).forEach(function (ms) {
      if (ms.status !== "paid") {
        upsertAutoTx(data, { refType: "milestone", refId: ms.id, remove: true });
        return;
      }
      const contract = (data.contracts || []).find(function (c) { return c.id === ms.contractId; });
      upsertAutoTx(data, {
        date: ms.paidAt || todayIso(),
        siteId: contract ? contract.siteId : "",
        type: "expense",
        category: categoryNameById(data, "CAT-EX-04", "จ่ายงวดทีมเหมา"),
        title: "จ่าย" + ms.name + (contract ? " · " + contract.title : ""),
        amount: Number(ms.amount) || 0,
        status: "settled",
        source: "auto_milestone",
        refType: "milestone",
        refId: ms.id,
        accountId: financeAccountId(data, "ACC-01")
      });
    });

    (data.variations || []).forEach(function (vo) {
      const contract = (data.contracts || []).find(function (c) { return c.id === vo.contractId; });
      const isReduce = vo.type === "reduce";
      upsertAutoTx(data, {
        date: vo.date || todayIso(),
        siteId: contract ? contract.siteId : "",
        type: isReduce ? "expense" : "income",
        category: isReduce ? categoryNameById(data, "CAT-EX-07", "ค่าใช้จ่ายอื่น") : categoryNameById(data, "CAT-IN-03", "งานเพิ่ม (VO)"),
        title: (isReduce ? "งานลด · " : "งานเพิ่ม · ") + vo.title,
        amount: Number(vo.amount) || 0,
        status: "pending",
        source: "auto_variation",
        refType: "variation",
        refId: vo.id,
        note: vo.note || ""
      });
    });

    syncPayrollPayoutTransactions(data);
    return { synced: true };
  }

  function recountTeams(data) {
    (data.teams || []).forEach(function (team) {
      team.headcount = (data.workers || []).filter(function (w) {
        return w.teamId === team.id && w.active !== false;
      }).length;
    });
  }

  function recalcContractFromMilestones(data, contractId) {
    const contract = (data.contracts || []).find(function (c) { return c.id === contractId; });
    if (!contract) return null;
    const all = (data.milestones || []).filter(function (m) { return m.contractId === contractId; });
    const done = all.filter(function (m) { return m.status === "paid"; });
    contract.paidAmount = done.reduce(function (s, m) { return s + (Number(m.amount) || 0); }, 0);
    contract.progress = all.length ? Math.round((done.length / all.length) * 100) : contract.progress;
    contract.status = all.length && done.length === all.length ? "completed" : (contract.status === "completed" ? "active" : (contract.status || "active"));
    return contract;
  }

  function applyVariationDelta(contract, type, amount, reverse) {
    if (!contract) return;
    const value = Number(amount) || 0;
    const sign = reverse ? -1 : 1;
    if (type === "reduce") contract.totalValue = Math.max(0, (Number(contract.totalValue) || 0) - sign * value);
    else contract.totalValue = Math.max(0, (Number(contract.totalValue) || 0) + sign * value);
  }

  function siteLinkSummary(data, siteId) {
    const teams = (data.teams || []).filter(function (t) { return t.siteId === siteId; });
    const teamIds = teams.map(function (t) { return t.id; });
    const contracts = (data.contracts || []).filter(function (c) { return c.siteId === siteId; });
    const contractIds = contracts.map(function (c) { return c.id; });
    return {
      teams: teams.length,
      workers: (data.workers || []).filter(function (w) { return teamIds.indexOf(w.teamId) >= 0; }).length,
      attendance: (data.attendance || []).filter(function (a) { return teamIds.indexOf(a.teamId) >= 0; }).length,
      contracts: contracts.length,
      milestones: (data.milestones || []).filter(function (m) { return contractIds.indexOf(m.contractId) >= 0; }).length,
      variations: (data.variations || []).filter(function (v) { return contractIds.indexOf(v.contractId) >= 0; }).length,
      plans: (data.dailyPlans || []).filter(function (p) { return p.siteId === siteId; }).length,
      logs: (data.progressLogs || []).filter(function (l) { return l.siteId === siteId; }).length
    };
  }

  function updateSiteLocal(data, payload) {
    const site = siteById(data, payload.id || payload.siteId);
    if (!site) throw new Error("ไม่พบไซต์");
    const name = String(payload.name || site.name || "").trim();
    if (!name) throw new Error("กรุณาใส่ชื่องาน");
    const nextType = payload.type != null ? resolveWorkTypeId(data, payload.type) : site.type;
    site.name = name;
    if (payload.location != null) site.location = String(payload.location);
    if (payload.foreman != null) site.foreman = String(payload.foreman);
    if (payload.budget != null) site.budget = Number(payload.budget) || 0;
    if (payload.headcount != null) site.headcount = Number(payload.headcount) || 0;
    if (payload.dueDate != null) site.dueDate = payload.dueDate;
    if (payload.status != null) site.status = payload.status === "completed" ? "completed" : "active";
    const typeChanged = nextType !== site.type;
    site.type = nextType;
    if (typeChanged) {
      normalizeSite(site);
      if (usesConstructionPhases(nextType) && !(site.phases && site.phases.length)) {
        site.phases = defaultPhases(site.progress || 0);
      }
      if (!usesConstructionPhases(nextType)) site.phases = site.phases || [];
    }
    const team = (data.teams || []).find(function (t) { return t.siteId === site.id; });
    if (team) {
      if (payload.teamName) team.name = String(payload.teamName).trim();
      team.workType = nextType;
      if (payload.foreman != null) team.foreman = site.foreman;
      if (payload.headcount != null) team.headcount = site.headcount;
    }
    let contract = (data.contracts || []).find(function (c) { return c.siteId === site.id; }) || null;
    if (nextType === "contract" && !contract) {
      contract = {
        id: payload.contractId || uid("C"),
        siteId: site.id,
        title: site.name,
        teamId: team ? team.id : "",
        totalValue: Number(site.budget) || 0,
        retentionPct: 5,
        paidAmount: 0,
        dueDate: site.dueDate || "",
        progress: 0,
        status: "active"
      };
      data.contracts.push(contract);
      const total = contract.totalValue;
      const parts = [0.3, 0.4, 0.3];
      ["งวด 1 เริ่มงาน", "งวด 2 งานกลางทาง", "งวด 3 ส่งมอบ"].forEach(function (msName, i) {
        data.milestones.push({
          id: uid("M"),
          contractId: contract.id,
          name: msName,
          amount: Math.round(total * parts[i]),
          dueDate: site.dueDate || "",
          status: "pending",
          paidAt: ""
        });
      });
    } else if (contract) {
      contract.title = site.name;
      if (payload.budget != null) contract.totalValue = Number(payload.budget) || 0;
      if (payload.dueDate != null) contract.dueDate = site.dueDate;
      if (payload.status != null) contract.status = site.status === "completed" ? "completed" : (contract.status || "active");
    }
    syncAutoTransactionsLocal(data);
    return { site: site, team: team || null, contract: contract };
  }

  function deleteSiteLocal(data, siteId) {
    const site = siteById(data, siteId);
    if (!site) throw new Error("ไม่พบไซต์");
    const teamIds = (data.teams || []).filter(function (t) { return t.siteId === site.id; }).map(function (t) { return t.id; });
    const contractIds = (data.contracts || []).filter(function (c) { return c.siteId === site.id; }).map(function (c) { return c.id; });
    (data.workers || []).forEach(function (w) {
      if (teamIds.indexOf(w.teamId) >= 0) w.teamId = "";
    });
    data.sites = data.sites.filter(function (s) { return s.id !== site.id; });
    data.teams = data.teams.filter(function (t) { return t.siteId !== site.id; });
    data.contracts = data.contracts.filter(function (c) { return c.siteId !== site.id; });
    data.milestones = data.milestones.filter(function (m) { return contractIds.indexOf(m.contractId) < 0; });
    data.variations = data.variations.filter(function (v) { return contractIds.indexOf(v.contractId) < 0; });
    data.progressLogs = data.progressLogs.filter(function (l) { return l.siteId !== site.id && contractIds.indexOf(l.contractId) < 0; });
    data.teamLogs = data.teamLogs.filter(function (l) { return teamIds.indexOf(l.teamId) < 0; });
    data.dailyPlans = data.dailyPlans.filter(function (p) { return p.siteId !== site.id && teamIds.indexOf(p.teamId) < 0; });
    data.attendance = data.attendance.filter(function (a) { return teamIds.indexOf(a.teamId) < 0; });
    (data.transactions || []).forEach(function (tx) {
      if (tx.siteId === site.id) tx.siteId = "";
    });
    if (data.confirmations) {
      Object.keys(data.confirmations).forEach(function (key) {
        const teamId = String(key).split("|")[1];
        if (teamIds.indexOf(teamId) >= 0) delete data.confirmations[key];
      });
    }
    recountTeams(data);
    syncAutoTransactionsLocal(data);
    return { id: site.id, unlinkedWorkers: true };
  }

  function deleteWorkerLocal(data, workerId) {
    const worker = workerById(data, workerId);
    if (!worker) throw new Error("ไม่พบคนงาน");
    data.workers = data.workers.filter(function (w) { return String(w.id) !== String(worker.id); });
    data.attendance = data.attendance.filter(function (a) { return String(a.workerId) !== String(worker.id); });
    data.advances = data.advances.filter(function (a) { return String(a.workerId) !== String(worker.id); });
    data.bonuses = data.bonuses.filter(function (b) { return String(b.workerId) !== String(worker.id); });
    recountTeams(data);
    syncAutoTransactionsLocal(data);
    return { id: worker.id };
  }

  function updateWorkTypeLocal(data, payload) {
    const id = String(payload.id || "").trim();
    const label = global.MockData.normalizeWorkTypeLabel
      ? global.MockData.normalizeWorkTypeLabel(payload.label || payload.name)
      : String(payload.label || payload.name || "").trim();
    if (!id) throw new Error("ไม่พบประเภทงาน");
    if (!label) throw new Error("กรุณาใส่ชื่อประเภทงาน");
    data.workTypes = workTypesOf(data);
    const row = data.workTypes.find(function (item) { return item.id === id; });
    if (!row) throw new Error("ไม่พบประเภทงาน");
    const clash = data.workTypes.find(function (item) {
      return item.id !== id && String(item.label) === label;
    });
    if (clash) throw new Error("มีประเภทงานนี้อยู่แล้ว");
    row.label = label;
    return { workType: row, id: row.id };
  }

  function deleteWorkTypeLocal(data, id) {
    data.workTypes = workTypesOf(data);
    const row = data.workTypes.find(function (item) { return String(item.id) === String(id); });
    if (!row) throw new Error("ไม่พบประเภทงาน");
    if (row.isSystem) throw new Error("ลบประเภทงานเริ่มต้นไม่ได้ แต่เปลี่ยนชื่อได้");
    (data.sites || []).forEach(function (site) {
      if (site.type === row.id) site.type = "construction";
    });
    (data.teams || []).forEach(function (team) {
      if (team.workType === row.id) team.workType = "construction";
    });
    data.workTypes = data.workTypes.filter(function (item) { return item.id !== row.id; });
    return { id: row.id };
  }

  function updateTeamLocal(data, payload) {
    const team = teamById(data, payload.id);
    if (!team) throw new Error("ไม่พบทีม");
    const name = String(payload.name || team.name || "").trim();
    if (!name) throw new Error("กรุณาใส่ชื่อทีม");
    team.name = name;
    if (payload.foreman != null) team.foreman = String(payload.foreman);
    if (payload.siteId != null) team.siteId = payload.siteId;
    if (payload.workType != null) team.workType = resolveWorkTypeId(data, payload.workType);
    recountTeams(data);
    return { team: team, id: team.id };
  }

  function deleteTeamLocal(data, teamId) {
    const team = teamById(data, teamId);
    if (!team) throw new Error("ไม่พบทีม");
    (data.workers || []).forEach(function (w) {
      if (w.teamId === team.id) w.teamId = "";
    });
    data.teams = data.teams.filter(function (t) { return t.id !== team.id; });
    data.teamLogs = data.teamLogs.filter(function (l) { return l.teamId !== team.id; });
    data.dailyPlans = data.dailyPlans.filter(function (p) { return p.teamId !== team.id; });
    data.attendance = data.attendance.filter(function (a) { return a.teamId !== team.id; });
    (data.contracts || []).forEach(function (c) {
      if (c.teamId === team.id) c.teamId = "";
    });
    if (data.confirmations) {
      Object.keys(data.confirmations).forEach(function (key) {
        if (String(key).split("|")[1] === team.id) delete data.confirmations[key];
      });
    }
    syncAutoTransactionsLocal(data);
    return { id: team.id };
  }

  function updateContractLocal(data, payload) {
    const contract = (data.contracts || []).find(function (c) { return String(c.id) === String(payload.id); });
    if (!contract) throw new Error("ไม่พบสัญญา");
    if (payload.title != null) {
      const title = String(payload.title).trim();
      if (!title) throw new Error("กรุณาใส่ชื่อสัญญา");
      contract.title = title;
    }
    if (payload.totalValue != null) contract.totalValue = Number(payload.totalValue) || 0;
    if (payload.dueDate != null) contract.dueDate = payload.dueDate;
    if (payload.retentionPct != null) contract.retentionPct = Number(payload.retentionPct) || 0;
    if (payload.status != null) contract.status = payload.status === "completed" ? "completed" : "active";
    if (payload.progress != null) contract.progress = Math.max(0, Math.min(100, Number(payload.progress) || 0));
    const site = siteById(data, contract.siteId);
    if (site && payload.title != null) site.name = contract.title;
    if (site && payload.totalValue != null) site.budget = contract.totalValue;
    if (site && payload.dueDate != null) site.dueDate = contract.dueDate;
    syncAutoTransactionsLocal(data);
    return { contract: contract, id: contract.id };
  }

  function deleteContractLocal(data, contractId) {
    const contract = (data.contracts || []).find(function (c) { return String(c.id) === String(contractId); });
    if (!contract) throw new Error("ไม่พบสัญญา");
    data.contracts = data.contracts.filter(function (c) { return c.id !== contract.id; });
    data.milestones = data.milestones.filter(function (m) { return m.contractId !== contract.id; });
    data.variations = data.variations.filter(function (v) { return v.contractId !== contract.id; });
    data.progressLogs = data.progressLogs.filter(function (l) { return l.contractId !== contract.id; });
    syncAutoTransactionsLocal(data);
    return { id: contract.id };
  }

  function updateMilestoneLocal(data, payload) {
    const ms = (data.milestones || []).find(function (m) { return String(m.id) === String(payload.id); });
    if (!ms) throw new Error("ไม่พบงวดงาน");
    if (payload.name != null) {
      const name = String(payload.name).trim();
      if (!name) throw new Error("กรุณาใส่ชื่องวดงาน");
      ms.name = name;
    }
    if (payload.amount != null) ms.amount = Number(payload.amount) || 0;
    if (payload.dueDate != null) ms.dueDate = payload.dueDate;
    const contract = recalcContractFromMilestones(data, ms.contractId);
    syncAutoTransactionsLocal(data);
    return { milestone: ms, contract: contract, id: ms.id };
  }

  function deleteMilestoneLocal(data, id) {
    const ms = (data.milestones || []).find(function (m) { return String(m.id) === String(id); });
    if (!ms) throw new Error("ไม่พบงวดงาน");
    data.milestones = data.milestones.filter(function (m) { return m.id !== ms.id; });
    const contract = recalcContractFromMilestones(data, ms.contractId);
    syncAutoTransactionsLocal(data);
    return { id: ms.id, contract: contract };
  }

  function updateVariationLocal(data, payload) {
    const vo = (data.variations || []).find(function (v) { return String(v.id) === String(payload.id); });
    if (!vo) throw new Error("ไม่พบงานเพิ่ม-ลด");
    const contract = (data.contracts || []).find(function (c) { return c.id === vo.contractId; });
    applyVariationDelta(contract, vo.type, vo.amount, true);
    if (payload.title != null) {
      const title = String(payload.title).trim();
      if (!title) throw new Error("กรุณาใส่ชื่องาน");
      vo.title = title;
    }
    if (payload.type != null) vo.type = payload.type;
    if (payload.amount != null) vo.amount = Number(payload.amount) || 0;
    if (payload.date != null) vo.date = payload.date;
    if (payload.note != null) vo.note = String(payload.note);
    applyVariationDelta(contract, vo.type, vo.amount, false);
    syncAutoTransactionsLocal(data);
    return { variation: vo, contract: contract, id: vo.id };
  }

  function deleteVariationLocal(data, id) {
    const vo = (data.variations || []).find(function (v) { return String(v.id) === String(id); });
    if (!vo) throw new Error("ไม่พบงานเพิ่ม-ลด");
    const contract = (data.contracts || []).find(function (c) { return c.id === vo.contractId; });
    applyVariationDelta(contract, vo.type, vo.amount, true);
    data.variations = data.variations.filter(function (v) { return v.id !== vo.id; });
    syncAutoTransactionsLocal(data);
    return { id: vo.id, contract: contract };
  }

  function updateAdvanceLocal(data, payload) {
    const adv = (data.advances || []).find(function (a) { return String(a.id) === String(payload.id); });
    if (!adv) throw new Error("ไม่พบรายการเบิก");
    if (adv.status === "deducted") {
      if (payload.note != null) adv.note = String(payload.note);
      adv.updatedAt = new Date().toISOString();
      return { advance: adv, id: adv.id };
    }
    if (payload.amount != null) {
      const amount = Number(payload.amount) || 0;
      if (!(amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      adv.amount = amount;
    }
    if (payload.type != null) adv.type = payload.type;
    if (payload.note != null) adv.note = String(payload.note);
    if (payload.workerId != null) adv.workerId = payload.workerId;
    adv.updatedAt = new Date().toISOString();
    syncAutoTransactionsLocal(data);
    return { advance: adv, id: adv.id };
  }

  function updateBonusLocal(data, payload) {
    const bonus = (data.bonuses || []).find(function (b) { return String(b.id) === String(payload.id); });
    if (!bonus) throw new Error("ไม่พบรายการเงินเพิ่ม");
    if (payload.amount != null) {
      const amount = Number(payload.amount) || 0;
      if (!(amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      bonus.amount = amount;
    }
    if (payload.date != null) bonus.date = payload.date;
    if (payload.category != null) bonus.category = payload.category;
    if (payload.reason != null) bonus.reason = String(payload.reason);
    if (payload.workerId != null) bonus.workerId = payload.workerId;
    syncAutoTransactionsLocal(data);
    return { bonus: bonus, id: bonus.id };
  }

  function entityDeleteConfirm(kind, row, extra) {
    row = row || {};
    extra = extra || {};
    const name = String(row.name || row.title || row.taskTitle || row.label || row.output || row.note || "รายการนี้").trim() || "รายการนี้";
    const labels = {
      site: "งาน / ไซต์",
      worker: "คนงาน",
      workType: "ประเภทงาน",
      team: "ทีม",
      attendance: "บันทึกเช็กชื่อ",
      teamLog: "บันทึกผลงานทีม",
      progressLog: "บันทึกความคืบหน้า",
      contract: "สัญญา",
      milestone: "งวดงาน",
      variation: "งานเพิ่ม-ลด",
      advance: "รายการเบิก",
      bonus: "เงินเพิ่ม",
      plan: "แผนงาน",
      phase: "เฟสงาน"
    };
    let body = "ต้องการลบ" + (labels[kind] || "รายการ") + " \"" + name + "\" หรือไม่ การลบนี้ย้อนกลับไม่ได้";
    if (extra.warning) body += " " + extra.warning;
    return {
      title: "ยืนยันการลบ",
      body: body,
      confirmLabel: "ยืนยันลบ",
      cancelLabel: "ยกเลิก"
    };
  }

  function applyLocal(data, action, payload) {
    const now = new Date().toISOString();
    payload = payload || {};
    ensureShape(data);

    if (action === "addSite") {
      const existingSiteId = payload.id || payload.siteId;
      if (existingSiteId && siteById(data, existingSiteId)) {
        const site = siteById(data, existingSiteId);
        const team = (data.teams || []).find(function (t) { return t.siteId === site.id; }) || null;
        const contract = (data.contracts || []).find(function (c) { return c.siteId === site.id; }) || null;
        return { site: site, team: team, contract: contract };
      }
      const type = resolveWorkTypeId(data, payload.type || "construction");
      const site = {
        id: payload.id || payload.siteId || uid("S"),
        name: payload.name,
        location: payload.location || "",
        type: type,
        foreman: payload.foreman || "",
        budget: Number(payload.budget) || 0,
        headcount: Number(payload.headcount) || 0,
        dueDate: payload.dueDate || "",
        progress: 0,
        status: payload.status || "active",
        phases: usesConstructionPhases(type) ? defaultPhases(0).map(function (p) { p.progress = 0; return p; }) : []
      };
      data.sites.push(site);
      const team = {
        id: payload.teamRecordId || payload.teamIdNew || uid("T"),
        name: payload.teamName || ("ทีม" + payload.name),
        siteId: site.id,
        workType: type,
        foreman: payload.foreman || "",
        headcount: Number(payload.headcount) || 0
      };
      data.teams.push(team);
      let contract = null;
      if (type === "contract") {
        contract = {
          id: payload.contractId || uid("C"),
          siteId: site.id,
          title: payload.name,
          teamId: team.id,
          totalValue: Number(payload.budget) || 0,
          retentionPct: 5,
          paidAmount: 0,
          dueDate: payload.dueDate || "",
          progress: 0,
          status: "active"
        };
        data.contracts.push(contract);
        const total = contract.totalValue;
        const parts = [0.3, 0.4, 0.3];
        ["งวด 1 เริ่มงาน", "งวด 2 งานกลางทาง", "งวด 3 ส่งมอบ"].forEach(function (name, i) {
          data.milestones.push({
            id: (payload.milestoneIds && payload.milestoneIds[i]) || uid("M"),
            contractId: contract.id,
            name: name,
            amount: Math.round(total * parts[i]),
            dueDate: payload.dueDate || "",
            status: "pending",
            paidAt: ""
          });
        });
      }
      const milestones = contract
        ? (data.milestones || []).filter(function (m) { return m.contractId === contract.id; })
        : [];
      return { site: site, team: team, contract: contract, milestones: milestones };
    }

    if (action === "addWorker") {
      if ((payload.id || payload.code) && workerById(data, payload.id || payload.code)) {
        return { worker: workerById(data, payload.id || payload.code) };
      }
      const code = payload.id || payload.code || nextWorkerCode(data);
      const worker = {
        id: code,
        code: code,
        name: payload.name,
        role: payload.role || "กรรมกร",
        teamId: payload.teamId,
        dailyRate: Number(payload.dailyRate) || 0,
        phone: payload.phone || "",
        otRule: payload.otRule || "global",
        active: true
      };
      data.workers.push(worker);
      const team = data.teams.find(function (t) { return t.id === worker.teamId; });
      if (team) team.headcount = data.workers.filter(function (w) { return w.teamId === team.id && w.active !== false; }).length;
      return { worker: worker };
    }

    if (action === "bulkAddWorkers") {
      const created = [];
      (payload.workers || []).forEach(function (row) {
        if (row && (row.id || row.code) && workerById(data, row.id || row.code)) {
          created.push(workerById(data, row.id || row.code));
          return;
        }
        const code = (row && (row.id || row.code)) || nextWorkerCode(data);
        const worker = {
          id: code,
          code: code,
          name: row.name,
          role: row.role || "กรรมกร",
          teamId: payload.teamId,
          dailyRate: Number(row.dailyRate) || 0,
          phone: row.phone || "",
          otRule: row.otRule || "global",
          active: true
        };
        data.workers.push(worker);
        created.push(worker);
      });
      const team = data.teams.find(function (t) { return t.id === payload.teamId; });
      if (team) team.headcount = data.workers.filter(function (w) { return w.teamId === team.id && w.active !== false; }).length;
      return { workers: created, count: created.length };
    }

    if (action === "updateWorker") {
      const worker = workerById(data, payload.id, payload.currentName || payload.name);
      if (!worker) throw new Error("ไม่พบคนงาน");
      if (payload.dailyRate != null) worker.dailyRate = Number(payload.dailyRate) || 0;
      if (payload.otRule != null) worker.otRule = payload.otRule || "global";
      if (payload.teamId != null) worker.teamId = payload.teamId;
      if (payload.role != null && String(payload.role).trim()) worker.role = String(payload.role).trim();
      if (payload.phone != null) worker.phone = payload.phone;
      if (payload.name && (payload.rename || payload.fullEdit)) worker.name = String(payload.name).trim();
      if (payload.code != null && String(payload.code).trim()) {
        const nextCode = String(payload.code).trim();
        const clash = (data.workers || []).find(function (w) {
          return String(w.id) !== String(worker.id) && (String(w.code) === nextCode || String(w.id) === nextCode);
        });
        if (clash) throw new Error("รหัสคนงานนี้ถูกใช้แล้ว");
        worker.code = nextCode;
      }
      if (payload.active != null) worker.active = payload.active !== false && payload.active !== "false";
      if (payload.dailyRate != null || payload.otRule != null) recomputeAttendanceWages(data, [worker.id]);
      data.teams.forEach(function (team) {
        team.headcount = data.workers.filter(function (w) { return w.teamId === team.id && w.active !== false; }).length;
      });
      syncAutoTransactionsLocal(data);
      return { worker: worker };
    }

    if (action === "saveAttendanceBatch") {
      const date = payload.date || todayIso();
      (payload.records || []).forEach(function (rec) {
        const worker = workerById(data, rec.workerId);
        const rate = worker ? Number(worker.dailyRate) || 0 : 0;
        const status = rec.status || "present";
        const ot = Number(rec.otHours) || 0;
        const existing = data.attendance.find(function (a) {
          return a.date === date && a.workerId === rec.workerId;
        });
        const row = {
          id: existing ? existing.id : (rec.id || uid("A")),
          date: date,
          workerId: rec.workerId,
          teamId: rec.teamId || (worker && worker.teamId) || "",
          status: status,
          otHours: ot,
          wage: wageOf(rate, status, ot, worker, otSettingsOf(data))
        };
        if (existing) Object.assign(existing, row);
        else data.attendance.push(row);
      });
      if (payload.confirmTeamId) {
        data.confirmations = data.confirmations || {};
        data.confirmations[date + "|" + payload.confirmTeamId] = true;
      }
      syncAutoTransactionsLocal(data);
      return { saved: (payload.records || []).length };
    }

    if (action === "addTeamLog") {
      if (payload.id && (data.teamLogs || []).some(function (l) { return l.id === payload.id; })) {
        return { log: data.teamLogs.find(function (l) { return l.id === payload.id; }) };
      }
      const log = {
        id: payload.id || uid("TL"),
        date: payload.date || todayIso(),
        teamId: payload.teamId,
        output: payload.output || "",
        photos: payload.photos || [],
        createdAt: now
      };
      data.teamLogs = data.teamLogs || [];
      data.teamLogs.unshift(log);
      return { log: log };
    }

    if (action === "addProgressLog") {
      if (payload.id && (data.progressLogs || []).some(function (l) { return l.id === payload.id; })) {
        return { log: data.progressLogs.find(function (l) { return l.id === payload.id; }) };
      }
      const log = {
        id: payload.id || uid("P"),
        siteId: payload.siteId || "",
        teamId: payload.teamId || "",
        contractId: payload.contractId || "",
        date: payload.date || todayIso(),
        percent: Number(payload.percent) || 0,
        note: payload.note || "",
        photos: payload.photos || [],
        createdAt: now
      };
      data.progressLogs.unshift(log);
      if (payload.siteId) {
        const site = siteById(data, payload.siteId);
        if (site && payload.percent != null) site.progress = Number(payload.percent) || site.progress;
        if (site && payload.phaseName) {
          normalizeSite(site);
          const phase = (site.phases || []).find(function (p) { return p.name === payload.phaseName; });
          if (phase && payload.phaseProgress != null) phase.progress = Number(payload.phaseProgress) || 0;
        }
      }
      if (payload.contractId && payload.percent != null) {
        const c = data.contracts.find(function (x) { return x.id === payload.contractId; });
        if (c) c.progress = Number(payload.percent) || c.progress;
      }
      return { log: log };
    }

    if (action === "addAdvance") {
      if (payload.id && (data.advances || []).some(function (a) { return a.id === payload.id; })) {
        return { advance: data.advances.find(function (a) { return a.id === payload.id; }) };
      }
      const adv = {
        id: payload.id || uid("ADV"),
        workerId: payload.workerId,
        type: payload.type || "wage",
        amount: Number(payload.amount) || 0,
        note: payload.note || "",
        slipPhoto: payload.slipPhoto || "",
        status: "pending",
        overrideNote: payload.overrideNote || "",
        createdAt: now,
        updatedAt: now
      };
      data.advances.unshift(adv);
      syncAutoTransactionsLocal(data);
      return { advance: adv };
    }

    if (action === "updateAdvanceStatus") {
      const adv = data.advances.find(function (a) { return a.id === payload.id; });
      if (!adv) throw new Error("ไม่พบรายการเบิก");
      adv.status = payload.status;
      adv.updatedAt = now;
      syncAutoTransactionsLocal(data);
      return { advance: adv };
    }

    if (action === "batchApproveAdvances") {
      let count = 0;
      data.advances.forEach(function (a) {
        if (a.status === "pending") {
          a.status = "approved";
          a.updatedAt = now;
          count += 1;
        }
      });
      syncAutoTransactionsLocal(data);
      return { count: count };
    }

    if (action === "toggleMilestone") {
      const ms = data.milestones.find(function (m) { return m.id === payload.id; });
      if (!ms) throw new Error("ไม่พบงวดงาน");
      const paid = payload.status ? payload.status === "paid" : ms.status !== "paid";
      ms.status = paid ? "paid" : "pending";
      ms.paidAt = paid ? todayIso() : "";
      const contract = data.contracts.find(function (c) { return c.id === ms.contractId; });
      if (contract) {
        const paidSum = data.milestones
          .filter(function (m) { return m.contractId === contract.id && m.status === "paid"; })
          .reduce(function (s, m) { return s + (Number(m.amount) || 0); }, 0);
        contract.paidAmount = paidSum;
        const all = data.milestones.filter(function (m) { return m.contractId === contract.id; });
        const done = all.filter(function (m) { return m.status === "paid"; }).length;
        contract.progress = all.length ? Math.round((done / all.length) * 100) : contract.progress;
        contract.status = done === all.length && all.length ? "completed" : "active";
      }
      syncAutoTransactionsLocal(data);
      return { milestone: ms, contract: contract };
    }

    if (action === "addVariation") {
      if (payload.id && (data.variations || []).some(function (v) { return v.id === payload.id; })) {
        return { variation: data.variations.find(function (v) { return v.id === payload.id; }) };
      }
      const vo = {
        id: payload.id || uid("V"),
        contractId: payload.contractId,
        type: payload.type || "add",
        title: payload.title,
        amount: Number(payload.amount) || 0,
        date: payload.date || todayIso(),
        note: payload.note || ""
      };
      data.variations.unshift(vo);
      const contract = data.contracts.find(function (c) { return c.id === vo.contractId; });
      if (contract) {
        if (vo.type === "add" || vo.type === "fix") contract.totalValue += vo.amount;
        if (vo.type === "reduce") contract.totalValue = Math.max(0, contract.totalValue - vo.amount);
      }
      syncAutoTransactionsLocal(data);
      return { variation: vo, contract: contract };
    }

    if (action === "updateSitePhase") {
      const site = siteById(data, payload.siteId);
      if (!site) throw new Error("ไม่พบไซต์");
      normalizeSite(site);
      const phase = (site.phases || []).find(function (p) { return p.name === payload.phaseName; });
      if (phase) phase.progress = Math.max(0, Math.min(100, Number(payload.progress) || 0));
      recalcSiteProgress(site);
      return { site: site };
    }

    if (action === "updateSitePhases" || action === "saveSite") {
      const site = siteById(data, payload.siteId || payload.id);
      if (!site) throw new Error("ไม่พบไซต์");
      if (payload.phases) site.phases = payload.phases;
      if (payload.name) site.name = payload.name;
      normalizeSite(site);
      recalcSiteProgress(site);
      return { site: site };
    }

    if (action === "addSitePhase") {
      const site = siteById(data, payload.siteId);
      if (!site) throw new Error("ไม่พบไซต์");
      normalizeSite(site);
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("กรุณาใส่ชื่อเฟสงาน");
      if ((site.phases || []).some(function (p) { return p.name === name; })) throw new Error("มีเฟสงานนี้อยู่แล้ว");
      site.phases.push({ name: name, progress: Number(payload.progress) || 0, custom: true });
      recalcSiteProgress(site);
      return { site: site, phase: name };
    }

    if (action === "deleteSitePhase") {
      const site = siteById(data, payload.siteId);
      if (!site) throw new Error("ไม่พบไซต์");
      normalizeSite(site);
      const name = String(payload.phaseName || payload.name || "").trim();
      const phase = (site.phases || []).find(function (p) { return p.name === name; });
      if (!phase) throw new Error("ไม่พบเฟสงาน");
      if (!phase.custom && DEFAULT_PHASES.indexOf(phase.name) >= 0) throw new Error("ลบเฟสงานเริ่มต้นไม่ได้");
      site.phases = site.phases.filter(function (p) { return p.name !== name; });
      recalcSiteProgress(site);
      return { site: site };
    }

    if (action === "saveTransaction") {
      const row = {
        id: payload.id || uid("TX"),
        date: payload.date || todayIso(),
        siteId: payload.siteId || "",
        type: payload.type || "expense",
        category: payload.category || "",
        title: payload.title || "",
        counterparty: payload.counterparty || "",
        accountId: payload.accountId || "ACC-01",
        amount: Number(payload.amount) || 0,
        status: payload.status || "settled",
        source: "manual",
        refType: "",
        refId: "",
        slipUrl: payload.slipPhoto || payload.slipUrl || "",
        slipId: "",
        note: payload.note || "",
        createdAt: now,
        updatedAt: now
      };
      if (!row.title) throw new Error("กรุณาใส่ชื่อรายการ");
      if (!(row.amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      if (payload.id && data.transactions.some(function (t) { return t.id === payload.id; })) {
        return { transaction: data.transactions.find(function (t) { return t.id === payload.id; }) };
      }
      data.transactions.unshift(row);
      return { transaction: row };
    }

    if (action === "updateTransactionStatus") {
      const tx = data.transactions.find(function (t) { return t.id === payload.id; });
      if (!tx) throw new Error("ไม่พบรายการ");
      tx.status = payload.status || "settled";
      tx.updatedAt = now;
      return { transaction: tx };
    }

    if (action === "updateTransaction") {
      const tx = data.transactions.find(function (t) { return t.id === payload.id; });
      if (!tx) throw new Error("ไม่พบรายการ");
      if (tx.source && tx.source !== "manual") throw new Error("แก้ไขได้เฉพาะรายการที่บันทึกเอง");
      const title = String(payload.title || "").trim();
      const amount = Number(payload.amount) || 0;
      if (!title) throw new Error("กรุณาใส่ชื่อรายการ");
      if (!(amount > 0)) throw new Error("กรุณาใส่จำนวนเงิน");
      tx.date = payload.date || tx.date || todayIso();
      if (payload.siteId != null) tx.siteId = payload.siteId;
      tx.type = payload.type === "income" ? "income" : "expense";
      if (payload.category != null) tx.category = payload.category;
      tx.title = title;
      if (payload.counterparty != null) tx.counterparty = payload.counterparty;
      tx.accountId = payload.accountId || tx.accountId || "ACC-01";
      tx.amount = amount;
      tx.status = payload.status === "pending" ? "pending" : "settled";
      if (payload.note != null) tx.note = payload.note;
      if (payload.clearSlip) {
        tx.slipUrl = "";
        tx.slipId = "";
      } else if (payload.slipPhoto) {
        tx.slipUrl = payload.slipPhoto;
        tx.slipId = "";
      } else if (payload.slipUrl) {
        tx.slipUrl = payload.slipUrl;
      }
      tx.source = tx.source || "manual";
      tx.updatedAt = now;
      return { transaction: tx };
    }

    if (action === "deleteTransaction") {
      const tx = data.transactions.find(function (t) { return t.id === payload.id; });
      if (!tx) throw new Error("ไม่พบรายการ");
      if (tx.source && tx.source !== "manual") throw new Error("ลบได้เฉพาะรายการที่บันทึกเอง");
      data.transactions = data.transactions.filter(function (t) { return t.id !== payload.id; });
      return { id: payload.id };
    }

    if (action === "saveCategory") {
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("กรุณาใส่ชื่อหมวดหมู่");
      data.categories = data.categories || [];
      const existing = payload.id ? data.categories.find(function (c) { return String(c.id) === String(payload.id); }) : null;
      const type = payload.type === "income" || payload.type === "expense"
        ? payload.type
        : (existing ? existing.type : "expense");
      const clash = data.categories.find(function (c) {
        return String(c.name) === name && String(c.type) === String(type) && (!existing || String(c.id) !== String(existing.id));
      });
      if (clash) throw new Error("มีหมวดหมู่นี้อยู่แล้ว");
      if (existing) {
        const oldName = existing.name;
        existing.name = name;
        if (payload.type === "income" || payload.type === "expense") existing.type = type;
        if (payload.active != null) existing.active = Boolean(payload.active);
        if (oldName !== name) {
          (data.transactions || []).forEach(function (tx) {
            if (String(tx.category || "") === String(oldName)) tx.category = name;
          });
        }
        return { category: existing, id: existing.id };
      }
      const cat = {
        id: payload.id || uid("CAT"),
        name: name,
        type: type,
        isSystem: false,
        active: payload.active !== false,
        sortOrder: data.categories.filter(function (c) { return c.type === type; }).length + 1,
        createdAt: now
      };
      data.categories.push(cat);
      return { category: cat, id: cat.id };
    }

    if (action === "toggleCategoryActive") {
      const cat = data.categories.find(function (c) { return c.id === payload.id; });
      if (!cat) throw new Error("ไม่พบหมวดหมู่");
      cat.active = payload.active != null ? Boolean(payload.active) : !cat.active;
      return { category: cat, id: cat.id };
    }

    if (action === "deleteCategory") {
      const cat = (data.categories || []).find(function (c) { return String(c.id) === String(payload.id); });
      if (!cat) throw new Error("ไม่พบหมวดหมู่");
      if (cat.isSystem) throw new Error("ลบหมวดหมู่เริ่มต้นไม่ได้ แต่เปลี่ยนชื่อได้");
      if (categoryInUse(data, cat.name)) throw new Error("ลบได้เฉพาะหมวดหมู่ที่ยังไม่มีรายการ");
      data.categories = data.categories.filter(function (c) { return String(c.id) !== String(cat.id); });
      return { id: cat.id };
    }

    if (action === "saveAccount") {
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("กรุณาใส่ชื่อบัญชี");
      data.accounts = data.accounts || [];
      const existing = payload.id ? data.accounts.find(function (a) { return String(a.id) === String(payload.id); }) : null;
      const clash = data.accounts.find(function (a) {
        return String(a.name) === name && (!existing || String(a.id) !== String(existing.id));
      });
      if (clash) throw new Error("มีบัญชีนี้อยู่แล้ว");
      if (existing) {
        existing.name = name;
        if (payload.type) existing.type = payload.type;
        if (payload.openingBalance != null) existing.openingBalance = Number(payload.openingBalance) || 0;
        if (payload.active != null) existing.active = Boolean(payload.active);
        return { account: existing, id: existing.id };
      }
      const acc = {
        id: payload.id || uid("ACC"),
        name: name,
        type: payload.type || "bank",
        openingBalance: Number(payload.openingBalance) || 0,
        active: payload.active !== false,
        createdAt: now
      };
      data.accounts.push(acc);
      return { account: acc, id: acc.id };
    }

    if (action === "deleteAccount") {
      const acc = (data.accounts || []).find(function (a) { return String(a.id) === String(payload.id); });
      if (!acc) throw new Error("ไม่พบบัญชี");
      if ((data.accounts || []).length <= 1) throw new Error("ต้องเหลือบัญชีอย่างน้อย 1 บัญชี");
      if (accountInUse(data, acc.id)) throw new Error("ลบได้เฉพาะบัญชีที่ยังไม่มีรายการ");
      data.accounts = data.accounts.filter(function (a) { return String(a.id) !== String(acc.id); });
      return { id: acc.id };
    }

    if (action === "syncAutoTransactions") {
      return syncAutoTransactionsLocal(data);
    }

    if (action === "saveDailyPlan") {
      const date = payload.date || todayIso();
      const siteId = String(payload.siteId || "").trim();
      const teamId = String(payload.teamId || "").trim();
      const taskTitle = String(payload.taskTitle || "").trim();
      const plannedWorkers = Number(payload.plannedWorkers) || 0;
      if (!date) throw new Error("กรุณาเลือกวันที่");
      if (!siteId) throw new Error("กรุณาเลือกไซต์งาน");
      if (!teamId) throw new Error("กรุณาเลือกทีม");
      if (!taskTitle) throw new Error("กรุณาใส่งานที่จะทำวันนี้");
      if (!(plannedWorkers >= 1)) throw new Error("จำนวนคนตามแผนต้องไม่น้อยกว่า 1");
      const status = payload.status || "planned";
      if (["planned", "doing", "done", "delayed"].indexOf(status) < 0) throw new Error("สถานะแผนงานไม่ถูกต้อง");
      data.dailyPlans = data.dailyPlans || [];
      const existing = payload.id ? data.dailyPlans.find(function (p) { return p.id === payload.id; }) : null;
      const plan = {
        id: existing ? existing.id : (payload.id || nextDailyPlanId(data)),
        date: date,
        siteId: siteId,
        teamId: teamId,
        phase: String(payload.phase || "").trim(),
        shift: String(payload.shift || "08:00–17:00").trim() || "08:00–17:00",
        taskTitle: taskTitle,
        targetNote: String(payload.targetNote || "").trim(),
        plannedWorkers: plannedWorkers,
        materials: String(payload.materials || "").trim(),
        status: status,
        blockerNote: String(payload.blockerNote || "").trim(),
        createdAt: existing ? (existing.createdAt || now) : now,
        updatedAt: now
      };
      if (existing) Object.assign(existing, plan);
      else data.dailyPlans.unshift(plan);
      return { plan: existing || plan };
    }

    if (action === "updateDailyPlanStatus") {
      const plan = (data.dailyPlans || []).find(function (p) { return p.id === payload.id; });
      if (!plan) throw new Error("ไม่พบแผนงาน");
      const status = payload.status || plan.status;
      if (["planned", "doing", "done", "delayed"].indexOf(status) < 0) throw new Error("สถานะแผนงานไม่ถูกต้อง");
      plan.status = status;
      if (payload.blockerNote != null) plan.blockerNote = String(payload.blockerNote);
      plan.updatedAt = now;
      return { plan: plan };
    }

    if (action === "deleteDailyPlan") {
      const plan = (data.dailyPlans || []).find(function (p) { return p.id === payload.id; });
      if (!plan) throw new Error("ไม่พบแผนงาน");
      data.dailyPlans = data.dailyPlans.filter(function (p) { return p.id !== payload.id; });
      return { id: payload.id };
    }

    if (action === "saveOtSettings") {
      data.otSettings = global.MockData.normalizeOtSettings(payload.otSettings || payload);
      recomputeAttendanceWages(data);
      syncAutoTransactionsLocal(data);
      return { otSettings: data.otSettings };
    }

    if (action === "saveWorkType") {
      const label = global.MockData.normalizeWorkTypeLabel
        ? global.MockData.normalizeWorkTypeLabel(payload.label || payload.name)
        : String(payload.label || payload.name || "").trim();
      if (!label) throw new Error("กรุณาใส่ชื่อประเภทงาน");
      data.workTypes = workTypesOf(data);
      const requestedId = String(payload.id || "").trim();
      if (requestedId) {
        const byId = data.workTypes.find(function (row) { return row.id === requestedId; });
        if (byId) return { workType: byId, duplicate: true };
      }
      const sameLabel = global.MockData.findWorkType
        ? global.MockData.findWorkType(data.workTypes, label)
        : data.workTypes.find(function (row) { return row.label === label; });
      if (sameLabel) return { workType: sameLabel, duplicate: true };
      const workType = {
        id: requestedId || uid("WT"),
        label: label,
        isSystem: false,
        createdAt: now
      };
      data.workTypes.push(workType);
      return { workType: workType };
    }

    if (action === "saveWorkerRatesBatch") {
      const updated = [];
      (payload.workers || payload.rates || []).forEach(function (row) {
        if (!row || !row.id) return;
        const worker = workerById(data, row.id, row.name);
        if (!worker) throw new Error("ไม่พบคนงาน " + row.id);
        if (row.dailyRate != null) worker.dailyRate = Number(row.dailyRate) || 0;
        if (row.otRule != null) worker.otRule = row.otRule || "global";
        updated.push(worker);
      });
      recomputeAttendanceWages(data, updated.map(function (w) { return w.id; }));
      syncAutoTransactionsLocal(data);
      return { workers: updated, count: updated.length };
    }

    if (action === "saveBonusesBatch") {
      const date = payload.date || todayIso();
      const category = payload.category || "other";
      const reason = String(payload.reason || "").trim();
      const created = [];
      (payload.items || payload.bonuses || []).forEach(function (item) {
        const amount = Number(item && item.amount) || 0;
        if (!(amount > 0) || !item.workerId) return;
        if (item.id && (data.bonuses || []).some(function (b) { return b.id === item.id; })) {
          created.push(data.bonuses.find(function (b) { return b.id === item.id; }));
          return;
        }
        const worker = workerById(data, item.workerId);
        if (!worker) throw new Error("ไม่พบคนงาน " + item.workerId);
        const team = teamById(data, worker.teamId);
        const bonus = {
          id: item.id || uid("BN"),
          date: date,
          workerId: worker.id,
          siteId: item.siteId || (team ? team.siteId : ""),
          category: item.category || category,
          amount: amount,
          reason: item.reason != null ? String(item.reason) : reason,
          createdAt: now
        };
        data.bonuses.unshift(bonus);
        created.push(bonus);
      });
      if (!created.length) throw new Error("ยังไม่มียอดเงินเพิ่มที่มากกว่า 0");
      syncAutoTransactionsLocal(data);
      return { bonuses: created, count: created.length };
    }

    if (action === "deleteBonus") {
      const bonus = (data.bonuses || []).find(function (b) { return b.id === payload.id; });
      if (!bonus) throw new Error("ไม่พบรายการเงินเพิ่ม");
      data.bonuses = data.bonuses.filter(function (b) { return b.id !== payload.id; });
      syncAutoTransactionsLocal(data);
      return { id: payload.id };
    }

    if (action === "savePayrollPayout") {
      const periodStart = String(payload.periodStart || "").slice(0, 10);
      const periodEnd = String(payload.periodEnd || "").slice(0, 10);
      const paidAt = String(payload.paidAt || todayIso()).slice(0, 10);
      if (!periodStart || !periodEnd) throw new Error("กรุณาเลือกช่วงวันที่ที่ปิดยอด");
      if (periodStart > periodEnd) throw new Error("วันที่เริ่มต้นต้องไม่หลังวันที่สิ้นสุด");
      if (!paidAt) throw new Error("กรุณาเลือกวันที่จ่าย");
      data.payrollPayouts = data.payrollPayouts || [];
      if (payload.id && data.payrollPayouts.some(function (p) { return p.id === payload.id; })) {
        syncAutoTransactionsLocal(data);
        return { payout: data.payrollPayouts.find(function (p) { return p.id === payload.id; }), id: payload.id };
      }
      const workerIds = (payload.workerIds || []).map(String).filter(Boolean);
      if (!workerIds.length) throw new Error("ยังไม่มีคนงานที่ต้องจ่ายค่าแรง");
      const items = [];
      workerIds.forEach(function (workerId) {
        const worker = workerById(data, workerId);
        if (!worker) throw new Error("ไม่พบคนงาน " + workerId);
        const unpaid = workerPeriodPay(data, worker, periodStart, periodEnd, "unpaid");
        if (!(unpaid.net > 0)) return;
        const advances = unsettledAdvancesForWorker(data, worker.id, periodStart, periodEnd).map(function (adv) {
          const prevStatus = adv.status;
          adv.status = "deducted";
          adv.updatedAt = now;
          return { id: adv.id, prevStatus: prevStatus };
        });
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
      const payout = normalizePayrollPayout({
        id: payload.id || uid("PP"),
        paidAt: paidAt,
        periodStart: periodStart,
        periodEnd: periodEnd,
        accountId: payload.accountId || "ACC-02",
        note: String(payload.note || "").trim(),
        slipPhoto: payload.slipPhoto || "",
        slipId: "",
        status: "paid",
        items: items,
        createdAt: now,
        updatedAt: now,
        voidedAt: ""
      });
      data.payrollPayouts.unshift(payout);
      syncAutoTransactionsLocal(data);
      return { payout: payout, id: payout.id };
    }

    if (action === "voidPayrollPayout") {
      const payout = (data.payrollPayouts || []).find(function (p) { return p.id === payload.id; });
      if (!payout) throw new Error("ไม่พบรายการจ่ายค่าแรง");
      if (payout.status === "voided") {
        syncAutoTransactionsLocal(data);
        return { payout: payout, id: payout.id };
      }
      payoutItemsOf(payout).forEach(function (item) {
        (item.advances || []).forEach(function (ref) {
          const adv = (data.advances || []).find(function (a) { return a.id === ref.id; });
          if (!adv || adv.status !== "deducted") return;
          adv.status = ref.prevStatus || "approved";
          adv.updatedAt = now;
        });
      });
      payout.status = "voided";
      payout.voidedAt = now;
      payout.updatedAt = now;
      syncAutoTransactionsLocal(data);
      return { payout: payout, id: payout.id };
    }

    if (action === "copyDailyPlans") {
      const targetDate = payload.targetDate || todayIso();
      data.dailyPlans = data.dailyPlans || [];
      let sourceDate = payload.sourceDate || "";
      if (!sourceDate) {
        const prev = global.MockData.addDays(targetDate, -1);
        if (data.dailyPlans.some(function (p) { return p.date === prev; })) sourceDate = prev;
        else {
          const earlier = data.dailyPlans.map(function (p) { return p.date; }).filter(function (d) { return d && d < targetDate; }).sort();
          sourceDate = earlier.length ? earlier[earlier.length - 1] : "";
        }
      }
      if (!sourceDate) throw new Error("ไม่พบแผนงานวันก่อนให้คัดลอก");
      if (sourceDate === targetDate) throw new Error("วันที่ต้นทางและปลายทางต้องไม่ใช่วันเดียวกัน");
      const existingKeys = {};
      data.dailyPlans.forEach(function (p) {
        if (p.date === targetDate) existingKeys[p.siteId + "|" + p.teamId + "|" + p.taskTitle] = true;
      });
      let copied = 0;
      let skipped = 0;
      data.dailyPlans.filter(function (p) { return p.date === sourceDate; }).forEach(function (p) {
        const key = p.siteId + "|" + p.teamId + "|" + p.taskTitle;
        if (existingKeys[key]) {
          skipped += 1;
          return;
        }
        existingKeys[key] = true;
        data.dailyPlans.unshift({
          id: nextDailyPlanId(data),
          date: targetDate,
          siteId: p.siteId,
          teamId: p.teamId,
          phase: p.phase || "",
          shift: p.shift || "08:00–17:00",
          taskTitle: p.taskTitle,
          targetNote: p.targetNote || "",
          plannedWorkers: Math.max(1, Number(p.plannedWorkers) || 1),
          materials: p.materials || "",
          status: "planned",
          blockerNote: "",
          createdAt: now,
          updatedAt: now
        });
        copied += 1;
      });
      return { copied: copied, skipped: skipped, sourceDate: sourceDate, targetDate: targetDate };
    }

    if (action === "updateSite" || action === "saveSiteDetails") {
      return updateSiteLocal(data, payload);
    }

    if (action === "deleteSite") {
      return deleteSiteLocal(data, payload.id || payload.siteId);
    }

    if (action === "deleteWorker") {
      return deleteWorkerLocal(data, payload.id);
    }

    if (action === "updateWorkType") {
      return updateWorkTypeLocal(data, payload);
    }

    if (action === "deleteWorkType") {
      return deleteWorkTypeLocal(data, payload.id);
    }

    if (action === "updateTeam") {
      return updateTeamLocal(data, payload);
    }

    if (action === "deleteTeam") {
      return deleteTeamLocal(data, payload.id);
    }

    if (action === "deleteAttendance") {
      const row = (data.attendance || []).find(function (a) { return String(a.id) === String(payload.id); });
      if (!row) throw new Error("ไม่พบบันทึกเช็กชื่อ");
      data.attendance = data.attendance.filter(function (a) { return String(a.id) !== String(payload.id); });
      if (payload.date && payload.teamId && data.confirmations) {
        delete data.confirmations[payload.date + "|" + payload.teamId];
      } else if (row.date && row.teamId && data.confirmations) {
        delete data.confirmations[row.date + "|" + row.teamId];
      }
      syncAutoTransactionsLocal(data);
      return { id: payload.id };
    }

    if (action === "updateTeamLog") {
      const log = (data.teamLogs || []).find(function (l) { return String(l.id) === String(payload.id); });
      if (!log) throw new Error("ไม่พบบันทึกผลงานทีม");
      if (payload.date) log.date = payload.date;
      if (payload.output != null) log.output = String(payload.output);
      if (payload.photos) log.photos = payload.photos;
      return { log: log, id: log.id };
    }

    if (action === "deleteTeamLog") {
      const log = (data.teamLogs || []).find(function (l) { return String(l.id) === String(payload.id); });
      if (!log) throw new Error("ไม่พบบันทึกผลงานทีม");
      data.teamLogs = data.teamLogs.filter(function (l) { return String(l.id) !== String(payload.id); });
      return { id: payload.id };
    }

    if (action === "updateProgressLog") {
      const log = (data.progressLogs || []).find(function (l) { return String(l.id) === String(payload.id); });
      if (!log) throw new Error("ไม่พบบันทึกความคืบหน้า");
      if (payload.date) log.date = payload.date;
      if (payload.percent != null) log.percent = Number(payload.percent) || 0;
      if (payload.note != null) log.note = String(payload.note);
      if (payload.photos) log.photos = payload.photos;
      if (log.siteId && payload.percent != null) {
        const site = siteById(data, log.siteId);
        if (site) site.progress = Number(payload.percent) || site.progress;
      }
      if (log.contractId && payload.percent != null) {
        const contract = (data.contracts || []).find(function (c) { return c.id === log.contractId; });
        if (contract) contract.progress = Number(payload.percent) || contract.progress;
      }
      return { log: log, id: log.id };
    }

    if (action === "deleteProgressLog") {
      const log = (data.progressLogs || []).find(function (l) { return String(l.id) === String(payload.id); });
      if (!log) throw new Error("ไม่พบบันทึกความคืบหน้า");
      data.progressLogs = data.progressLogs.filter(function (l) { return String(l.id) !== String(payload.id); });
      return { id: payload.id };
    }

    if (action === "updateContract") {
      return updateContractLocal(data, payload);
    }

    if (action === "deleteContract") {
      return deleteContractLocal(data, payload.id);
    }

    if (action === "updateMilestone") {
      return updateMilestoneLocal(data, payload);
    }

    if (action === "deleteMilestone") {
      return deleteMilestoneLocal(data, payload.id);
    }

    if (action === "updateVariation") {
      return updateVariationLocal(data, payload);
    }

    if (action === "deleteVariation") {
      return deleteVariationLocal(data, payload.id);
    }

    if (action === "updateAdvance") {
      return updateAdvanceLocal(data, payload);
    }

    if (action === "deleteAdvance") {
      const adv = (data.advances || []).find(function (a) { return String(a.id) === String(payload.id); });
      if (!adv) throw new Error("ไม่พบรายการเบิก");
      data.advances = data.advances.filter(function (a) { return String(a.id) !== String(payload.id); });
      syncAutoTransactionsLocal(data);
      return { id: payload.id };
    }

    if (action === "updateBonus") {
      return updateBonusLocal(data, payload);
    }

    throw new Error("ไม่รู้จักคำสั่ง " + action);
  }

  let activeAbort = null;

  async function gasRequest(action, payload) {
    const url = getGasUrl();
    if (!url) throw new Error("ยังไม่ได้ตั้งค่า URL ของ Apps Script");
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("เชื่อมต่อไม่สำเร็จ");
    }
    const body = Object.assign({ action: action, token: getToken() }, payload || {});
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    activeAbort = controller;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 45000) : null;
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (activeAbort === controller) activeAbort = null;
      if (err && err.name === "AbortError") {
        if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("เชื่อมต่อไม่สำเร็จ");
        throw new Error("หมดเวลารอเซิร์ฟเวอร์");
      }
      throw new Error("เชื่อมต่อไม่สำเร็จ");
    }
    if (timer) clearTimeout(timer);
    if (activeAbort === controller) activeAbort = null;
    if (!res.ok) throw new Error("เชื่อมต่อไม่สำเร็จ (" + res.status + ")");
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (err) {
      throw new Error("เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON — ตรวจว่า Deploy เป็น Web App และสิทธิ์เป็น Anyone");
    }
    if (!json || json.ok === false) {
      const fail = new Error((json && json.error) || "คำขอไม่สำเร็จ");
      fail.permanent = true;
      throw fail;
    }
    return json;
  }

  async function ping() {
    if (!isLive()) return { ok: true, mode: "demo", message: "โหมดทดลอง" };
    const json = await gasRequest("ping", {});
    return json;
  }

  function normalizeLive(data) {
    data = data || {};
    data.transactions = data.transactions || [];
    data.categories = data.categories || [];
    ensureSystemCategories(data);
    data.accounts = data.accounts || [];
    data.sites = (data.sites || []).map(normalizeSite);
    data.workers = data.workers || [];
    data.teams = data.teams || [];
    data.attendance = data.attendance || [];
    data.contracts = data.contracts || [];
    data.milestones = data.milestones || [];
    data.variations = data.variations || [];
    data.progressLogs = data.progressLogs || [];
    data.advances = data.advances || [];
    data.bonuses = (data.bonuses || []).map(function (b) {
      b.date = String(b.date || "").slice(0, 10);
      b.amount = Number(b.amount) || 0;
      b.category = b.category || "other";
      b.reason = b.reason || "";
      return b;
    });
    data.otSettings = global.MockData.normalizeOtSettings
      ? global.MockData.normalizeOtSettings(data.otSettings)
      : (data.otSettings || {});
    data.workers = (data.workers || []).map(function (w) {
      if (!w.otRule) w.otRule = "global";
      w.dailyRate = Number(w.dailyRate) || 0;
      return w;
    });
    data.teamLogs = data.teamLogs || [];
    data.confirmations = data.confirmations || {};
    data.dailyPlans = (data.dailyPlans || []).map(function (p) {
      p.date = String(p.date || "").slice(0, 10);
      p.plannedWorkers = Number(p.plannedWorkers) || 0;
      p.status = p.status || "planned";
      p.shift = p.shift || "08:00–17:00";
      p.blockerNote = p.blockerNote || "";
      return p;
    });
    data.payrollPayouts = (data.payrollPayouts || []).map(normalizePayrollPayout);
    data.workTypes = workTypesOf(data);
    return data;
  }

  function upsertRows(list, rows, prepend) {
    list = list || [];
    (rows || []).forEach(function (row) {
      if (!row || row.id == null || row.id === "") return;
      const idx = list.findIndex(function (item) { return String(item.id) === String(row.id); });
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], row);
      else if (prepend) list.unshift(row);
      else list.push(row);
    });
    return list;
  }

  function financeDeleteConfirm(tx) {
    tx = tx || {};
    const title = String(tx.title || "รายการนี้").trim() || "รายการนี้";
    const amount = Number(tx.amount) || 0;
    const kind = tx.type === "income" ? "รายรับ" : "รายจ่าย";
    const date = tx.date ? String(tx.date) : "";
    return {
      title: "ยืนยันการลบรายการ",
      body: "ต้องการลบ" + kind + " \"" + title + "\" จำนวน " + amount.toLocaleString("th-TH") + " บาท" +
        (date ? " วันที่ " + date : "") + " หรือไม่ การลบนี้ย้อนกลับไม่ได้",
      confirmLabel: "ยืนยันลบ",
      cancelLabel: "ยกเลิก"
    };
  }

  function applyDelta(data, patch) {
    data = normalizeLive(cloneData(data || {}));
    patch = patch || {};
    const replace = patch.replace || {};
    const upsert = patch.upsert || {};
    const remove = patch.remove || {};
    COLLECTION_KEYS.forEach(function (key) {
      if (Array.isArray(replace[key])) {
        data[key] = replace[key].slice();
      } else if (Array.isArray(upsert[key])) {
        data[key] = upsertRows(data[key] || [], upsert[key], Boolean(PREPEND_KEYS[key]));
      }
      if (Array.isArray(remove[key]) && remove[key].length) {
        const gone = {};
        remove[key].forEach(function (id) { gone[String(id)] = true; });
        data[key] = (data[key] || []).filter(function (row) { return !gone[String(row.id)]; });
      }
    });
    if (patch.nextWorkerSeq != null) data.nextWorkerSeq = Number(patch.nextWorkerSeq) || data.nextWorkerSeq;
    if (patch.confirmations && typeof patch.confirmations === "object") data.confirmations = patch.confirmations;
    if (patch.otSettings) {
      data.otSettings = global.MockData.normalizeOtSettings
        ? global.MockData.normalizeOtSettings(patch.otSettings)
        : patch.otSettings;
    }
    if (patch.workTypes) data.workTypes = patch.workTypes;
    data.sites = (data.sites || []).map(normalizeSite);
    return normalizeLive(data);
  }

  function mergeWriteResponse(currentData, json) {
    json = json || {};
    if (json.data) return normalizeLive(json.data);
    if (json.patch) return applyDelta(currentData || liveMemory || loadLiveCache() || {}, json.patch);
    return null;
  }

  const syncListeners = [];
  let outboxEngine = null;
  let outboxReady = null;
  let lastSyncInfo = { online: true, pending: 0, failed: 0, photos: 0, photoBytes: 0, flushing: false };

  function emitSync(info) {
    lastSyncInfo = Object.assign({}, lastSyncInfo, info || {});
    if (info && info.data) rememberLive(info.data);
    syncListeners.forEach(function (fn) {
      try { fn(lastSyncInfo); } catch (err) {}
    });
  }

  function ensureOutbox() {
    if (outboxEngine) return Promise.resolve(outboxEngine);
    if (outboxReady) return outboxReady;
    outboxReady = Promise.resolve().then(function () {
      const OS = global.OfflineStore;
      if (!OS) return null;
      const adapter = (typeof indexedDB !== "undefined") ? OS.createIndexedDbAdapter() : OS.createMemoryAdapter();
      const store = OS.createStore(adapter);
      outboxEngine = OS.createOutboxEngine({
        store: store,
        applyLocal: function (data, action, payload) { return applyLocal(data, action, payload); },
        applyDelta: applyDelta,
        send: function (action, payload) { return gasRequest(action, payload); },
        isOnline: function () { return typeof navigator === "undefined" ? true : navigator.onLine !== false; },
        onChange: function (info) {
          store.stats().then(function (stats) {
            emitSync({
              data: info.data || (outboxEngine && outboxEngine.getLocalState()),
              pending: stats.pending,
              failed: stats.failed,
              photos: stats.photos,
              photoBytes: stats.photoBytes,
              items: stats.items,
              flushing: Boolean(info.flushing),
              online: typeof navigator === "undefined" ? true : navigator.onLine !== false,
              type: info.type
            });
          }).catch(function () {});
        }
      });
      if (typeof window !== "undefined") {
        window.addEventListener("offline", function () {
          if (activeAbort) {
            try { activeAbort.abort(); } catch (err) {}
          }
        });
      }
      return store.ready().then(function () { return outboxEngine; });
    }).catch(function (err) {
      console.warn("offline store unavailable", err);
      outboxEngine = null;
      return null;
    });
    return outboxReady;
  }

  async function loadCachedState() {
    const engine = await ensureOutbox();
    if (engine) {
      const snap = await engine.store.loadSnapshot();
      if (snap && snap.workers) {
        const data = normalizeLive(snap);
        syncAutoTransactionsLocal(data);
        return data;
      }
    }
    return loadLiveCache();
  }

  async function getSyncStatus() {
    const engine = await ensureOutbox();
    const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
    if (!engine) {
      return { online: online, pending: 0, failed: 0, photos: 0, photoBytes: 0, items: [], flushing: false, live: isLive() };
    }
    const stats = await engine.stats();
    lastSyncInfo = {
      online: online,
      pending: stats.pending,
      failed: stats.failed,
      photos: stats.photos,
      photoBytes: stats.photoBytes,
      items: stats.items,
      flushing: Boolean(lastSyncInfo.flushing),
      live: isLive(),
      data: engine.getLocalState()
    };
    return lastSyncInfo;
  }

  function onSyncChange(fn) {
    if (typeof fn === "function") syncListeners.push(fn);
  }

  async function flushOutbox(force) {
    if (!isLive()) return getSyncStatus();
    const engine = await ensureOutbox();
    if (!engine) return getSyncStatus();
    await engine.flush({ force: Boolean(force) });
    return getSyncStatus();
  }

  async function retryFailedOutbox() {
    const engine = await ensureOutbox();
    if (!engine) return getSyncStatus();
    await engine.retryFailed();
    return getSyncStatus();
  }

  async function discardFailedOutbox() {
    const engine = await ensureOutbox();
    if (!engine) return null;
    const data = await engine.discardFailed();
    if (data) rememberLive(data);
    return data;
  }

  async function loadAll() {
    if (!isLive()) return loadDemo();
    const engine = await ensureOutbox();
    if (engine) await engine.hydrate(liveMemory || loadLiveCache());
    try {
      const json = await gasRequest("getAllData", {});
      const server = normalizeLive(json.data);
      syncAutoTransactionsLocal(server);
      if (engine) {
        const local = await engine.reconcile(server);
        return rememberLive(local);
      }
      return rememberLive(server);
    } catch (err) {
      const cached = (engine && engine.getLocalState()) || liveMemory || loadLiveCache();
      if (cached) {
        syncAutoTransactionsLocal(cached);
        return rememberLive(cached);
      }
      throw err;
    }
  }

  async function mutate(action, payload) {
    if (!isLive()) {
      const data = loadDemo();
      const result = applyLocal(data, action, payload);
      const ok = saveDemo(data);
      if (!ok) throw new Error("บันทึกในเครื่องไม่สำเร็จ พื้นที่จัดเก็บเต็ม ลองลดจำนวนรูป");
      return { ok: true, data: ensureShape(data), result: result };
    }
    const engine = await ensureOutbox();
    if (!engine) {
      const json = await gasRequest(action, payload);
      let fresh = mergeWriteResponse(liveMemory || loadLiveCache() || {}, json);
      if (!fresh) fresh = await loadAll();
      else rememberLive(fresh);
      return { ok: true, data: cloneData(fresh), result: json.result || json, patch: json.patch || null, mode: json.mode || (json.data ? "full" : "delta") };
    }
    if (!engine.getLocalState()) {
      engine.setLocalState(liveMemory || loadLiveCache() || {});
      await engine.reconcile(engine.getLocalState() || {});
    }
    const queued = await engine.enqueueMutation(action, payload || {});
    rememberLive(queued.data);
    return {
      ok: true,
      queued: true,
      data: cloneData(queued.data),
      result: queued.result,
      pending: queued.stats.pending,
      failed: queued.stats.failed,
      coalesced: queued.coalesced
    };
  }

  global.API = {
    getGasUrl: getGasUrl,
    getToken: getToken,
    isLive: isLive,
    saveConnection: saveConnection,
    clearConnection: clearConnection,
    ping: ping,
    loadAll: loadAll,
    mutate: mutate,
    loadDemo: loadDemo,
    resetDemo: resetDemo,
    loadLiveCache: loadLiveCache,
    saveLiveCache: saveLiveCache,
    loadCachedState: loadCachedState,
    applyDelta: applyDelta,
    applyLocal: applyLocal,
    financeDeleteConfirm: financeDeleteConfirm,
    entityDeleteConfirm: entityDeleteConfirm,
    siteLinkSummary: siteLinkSummary,
    mergeWriteResponse: mergeWriteResponse,
    normalizeLive: normalizeLive,
    wageOf: wageOf,
    wageBreakdown: wageBreakdown,
    workerPeriodPay: workerPeriodPay,
    workerPayrollView: workerPayrollView,
    attendancePeriodSummary: attendancePeriodSummary,
    isPayrollDateSettled: isPayrollDateSettled,
    financeExpenseTotal: financeExpenseTotal,
    financeCategoryBreakdown: financeCategoryBreakdown,
    sortFinanceLedgerRows: sortFinanceLedgerRows,
    categoryNameById: categoryNameById,
    isLaborAccrualTx: isLaborAccrualTx,
    todayIso: todayIso,
    defaultPhases: defaultPhases,
    workTypesOf: workTypesOf,
    ensureOutbox: ensureOutbox,
    getSyncStatus: getSyncStatus,
    onSyncChange: onSyncChange,
    flushOutbox: flushOutbox,
    retryFailedOutbox: retryFailedOutbox,
    discardFailedOutbox: discardFailedOutbox
  };
})(typeof window !== "undefined" ? window : globalThis);
