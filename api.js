/**
 * ชั้นเชื่อมต่อข้อมูล
 * - ไม่มี URL ของ Apps Script = โหมดทดลอง บันทึกลง localStorage
 * - มี URL = เรียก Google Apps Script ด้วย POST text/plain เพื่อเลี่ยง CORS preflight
 */
(function (global) {
  const cfg = function () {
    return global.APP_CONFIG || {};
  };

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

  function getGasUrl() {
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
    storageSet(cfg().URL_KEY || "changthai_gas_url", (url || "").trim());
    storageSet(cfg().TOKEN_KEY || "changthai_api_token", (token || "").trim());
  }

  function clearConnection() {
    localStorage.removeItem(cfg().URL_KEY || "changthai_gas_url");
    localStorage.removeItem(cfg().TOKEN_KEY || "changthai_api_token");
  }

  function demoKey() {
    return cfg().STORAGE_KEY || "changthai_workforce_v1";
  }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(demoKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.workers && parsed.workers.length) return parsed;
      }
    } catch (err) {
      console.warn("demo load failed", err);
    }
    const seed = global.MockData.createSeed();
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

  function wageOf(rate, status, ot) {
    return global.MockData.wageOf(rate, status, ot);
  }

  function nextWorkerCode(data) {
    let max = 0;
    (data.workers || []).forEach(function (w) {
      const n = parseInt(String(w.code || "").replace(/\D/g, ""), 10);
      if (n > max) max = n;
    });
    const seq = Math.max(max + 1, data.nextWorkerSeq || 1);
    data.nextWorkerSeq = seq + 1;
    return "W-" + String(seq).padStart(3, "0");
  }

  function applyLocal(data, action, payload) {
    const now = new Date().toISOString();
    payload = payload || {};

    if (action === "addSite") {
      const site = {
        id: uid("S"),
        name: payload.name,
        location: payload.location || "",
        type: payload.type || "construction",
        foreman: payload.foreman || "",
        budget: Number(payload.budget) || 0,
        headcount: Number(payload.headcount) || 0,
        dueDate: payload.dueDate || "",
        progress: 0,
        phases:
          payload.type === "construction"
            ? [
                { name: "งานดิน/ฐานราก", progress: 0 },
                { name: "โครงสร้าง ค.ส.ล.", progress: 0 },
                { name: "ก่ออิฐ/ฉาบปูน", progress: 0 },
                { name: "กระเบื้อง/สถาปัตย์", progress: 0 },
                { name: "ระบบไฟ/ประปา", progress: 0 }
              ]
            : []
      };
      data.sites.push(site);
      const team = {
        id: uid("T"),
        name: payload.teamName || ("ทีม" + payload.name),
        siteId: site.id,
        workType: payload.type || "construction",
        foreman: payload.foreman || "",
        headcount: Number(payload.headcount) || 0
      };
      data.teams.push(team);
      let contract = null;
      if (payload.type === "contract") {
        contract = {
          id: uid("C"),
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
            id: uid("M"),
            contractId: contract.id,
            name: name,
            amount: Math.round(total * parts[i]),
            dueDate: payload.dueDate || "",
            status: "pending",
            paidAt: ""
          });
        });
      }
      return { site: site, team: team, contract: contract };
    }

    if (action === "addWorker") {
      const code = nextWorkerCode(data);
      const worker = {
        id: code,
        code: code,
        name: payload.name,
        role: payload.role || "กรรมกร",
        teamId: payload.teamId,
        dailyRate: Number(payload.dailyRate) || 0,
        phone: payload.phone || "",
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
        const code = nextWorkerCode(data);
        const worker = {
          id: code,
          code: code,
          name: row.name,
          role: row.role || "กรรมกร",
          teamId: payload.teamId,
          dailyRate: Number(row.dailyRate) || 0,
          phone: row.phone || "",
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
      const worker = data.workers.find(function (w) { return w.id === payload.id; });
      if (!worker) throw new Error("ไม่พบคนงาน");
      if (payload.dailyRate != null) worker.dailyRate = Number(payload.dailyRate) || 0;
      if (payload.teamId) worker.teamId = payload.teamId;
      if (payload.role) worker.role = payload.role;
      if (payload.phone != null) worker.phone = payload.phone;
      if (payload.name) worker.name = payload.name;
      data.teams.forEach(function (team) {
        team.headcount = data.workers.filter(function (w) { return w.teamId === team.id && w.active !== false; }).length;
      });
      return { worker: worker };
    }

    if (action === "saveAttendanceBatch") {
      const date = payload.date || todayIso();
      (payload.records || []).forEach(function (rec) {
        const worker = data.workers.find(function (w) { return w.id === rec.workerId; });
        const rate = worker ? Number(worker.dailyRate) || 0 : 0;
        const status = rec.status || "present";
        const ot = Number(rec.otHours) || 0;
        const existing = data.attendance.find(function (a) {
          return a.date === date && a.workerId === rec.workerId;
        });
        const row = {
          id: existing ? existing.id : uid("A"),
          date: date,
          workerId: rec.workerId,
          teamId: rec.teamId || (worker && worker.teamId) || "",
          status: status,
          otHours: ot,
          wage: wageOf(rate, status, ot)
        };
        if (existing) Object.assign(existing, row);
        else data.attendance.push(row);
      });
      if (payload.confirmTeamId) {
        data.confirmations = data.confirmations || {};
        data.confirmations[date + "|" + payload.confirmTeamId] = true;
      }
      return { saved: (payload.records || []).length };
    }

    if (action === "addTeamLog") {
      const log = {
        id: uid("TL"),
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
      const log = {
        id: uid("P"),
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
        const site = data.sites.find(function (s) { return s.id === payload.siteId; });
        if (site && payload.percent != null) site.progress = Number(payload.percent) || site.progress;
        if (site && payload.phaseName) {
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
      const adv = {
        id: uid("ADV"),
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
      return { advance: adv };
    }

    if (action === "updateAdvanceStatus") {
      const adv = data.advances.find(function (a) { return a.id === payload.id; });
      if (!adv) throw new Error("ไม่พบรายการเบิก");
      adv.status = payload.status;
      adv.updatedAt = now;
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
      return { milestone: ms, contract: contract };
    }

    if (action === "addVariation") {
      const vo = {
        id: uid("V"),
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
      return { variation: vo, contract: contract };
    }

    if (action === "updateSitePhase") {
      const site = data.sites.find(function (s) { return s.id === payload.siteId; });
      if (!site) throw new Error("ไม่พบไซต์");
      const phase = (site.phases || []).find(function (p) { return p.name === payload.phaseName; });
      if (phase) phase.progress = Math.max(0, Math.min(100, Number(payload.progress) || 0));
      if (site.phases && site.phases.length) {
        site.progress = Math.round(
          site.phases.reduce(function (s, p) { return s + (Number(p.progress) || 0); }, 0) / site.phases.length
        );
      }
      return { site: site };
    }

    throw new Error("ไม่รู้จักคำสั่ง " + action);
  }

  async function gasRequest(action, payload) {
    const url = getGasUrl();
    if (!url) throw new Error("ยังไม่ได้ตั้งค่า URL ของ Apps Script");
    const body = Object.assign({ action: action, token: getToken() }, payload || {});
    const res = await fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error("เชื่อมต่อไม่สำเร็จ (" + res.status + ")");
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (err) {
      throw new Error("เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON — ตรวจว่า Deploy เป็น Web App และสิทธิ์เป็น Anyone");
    }
    if (!json || json.ok === false) {
      throw new Error((json && json.error) || "คำขอไม่สำเร็จ");
    }
    return json;
  }

  async function ping() {
    if (!isLive()) return { ok: true, mode: "demo", message: "โหมดทดลอง" };
    const json = await gasRequest("ping", {});
    return json;
  }

  async function loadAll() {
    if (!isLive()) return loadDemo();
    const json = await gasRequest("getAllData", {});
    return json.data;
  }

  async function mutate(action, payload) {
    if (!isLive()) {
      const data = loadDemo();
      const result = applyLocal(data, action, payload);
      const ok = saveDemo(data);
      if (!ok) throw new Error("บันทึกในเครื่องไม่สำเร็จ พื้นที่จัดเก็บเต็ม ลองลดจำนวนรูป");
      return { ok: true, data: data, result: result };
    }
    const json = await gasRequest(action, payload);
    const fresh = json.data || (await loadAll());
    return { ok: true, data: fresh, result: json.result || json };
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
    wageOf: wageOf,
    todayIso: todayIso
  };
})(window);
