/**
 * Local-first IndexedDB persistence + FIFO outbox engine.
 * Browser: changthai_offline_db (outbox / photos / snapshot)
 * Node tests: inject createMemoryAdapter()
 */
(function (global) {
  const DB_NAME = "changthai_offline_db";
  const DB_VERSION = 1;
  const SNAPSHOT_ID = "live_state_v1";
  const SEQ_ID = "outbox_seq";
  const BACKOFF_MS = [3000, 10000, 30000, 60000];
  const DEFAULT_MAX_RETRIES = 8;

  const ACTION_LABELS = {
    saveAttendanceBatch: "เช็กชื่อประจำวัน",
    addTeamLog: "บันทึกผลงานทีม",
    addProgressLog: "บันทึกความคืบหน้า",
    addAdvance: "เบิกเงินรายคน",
    updateAdvanceStatus: "อัปเดตสถานะการเบิก",
    batchApproveAdvances: "อนุมัติรายการเบิกทั้งหมด",
    toggleMilestone: "อัปเดตงวดงานเหมา",
    addVariation: "บันทึกงานเพิ่ม-ลด",
    updateSitePhase: "อัปเดตความคืบหน้าเฟส",
    updateSitePhases: "บันทึกเฟสงานไซต์",
    saveSite: "บันทึกไซต์งาน",
    addSitePhase: "เพิ่มเฟสงาน",
    deleteSitePhase: "ลบเฟสงาน",
    saveTransaction: "บันทึกรายรับ–รายจ่าย",
    updateTransaction: "แก้ไขรายการเงิน",
    updateTransactionStatus: "ตัดยอดรายการเงิน",
    deleteTransaction: "ลบรายการเงิน",
    saveCategory: "บันทึกหมวดหมู่",
    toggleCategoryActive: "อัปเดตสถานะหมวดหมู่",
    deleteCategory: "ลบหมวดหมู่",
    saveAccount: "บันทึกบัญชี",
    deleteAccount: "ลบบัญชี",
    syncAutoTransactions: "ดึงยอดจากงานเดิม",
    saveDailyPlan: "บันทึกแผนงานรายวัน",
    updateDailyPlanStatus: "อัปเดตสถานะแผนงาน",
    deleteDailyPlan: "ลบแผนงานรายวัน",
    copyDailyPlans: "คัดลอกแผนงานวันก่อน",
    saveOtSettings: "ตั้งค่าเรท OT กลาง",
    saveWorkerRatesBatch: "บันทึกอัตราค่าแรงรายคน",
    saveBonusesBatch: "เงินเพิ่มพิเศษ",
    deleteBonus: "ลบเงินเพิ่มพิเศษ",
    savePayrollPayout: "จ่ายค่าแรงคนงาน",
    voidPayrollPayout: "ยกเลิกการจ่ายค่าแรง",
    addSite: "เพิ่มงาน / ไซต์",
    saveWorkType: "เพิ่มประเภทงาน",
    addWorker: "เพิ่มคนงาน",
    bulkAddWorkers: "นำเข้าคนงานจำนวนมาก",
    updateWorker: "แก้ไขข้อมูลคนงาน",
    updateSite: "แก้ไขงาน / ไซต์",
    saveSiteDetails: "แก้ไขงาน / ไซต์",
    deleteSite: "ลบงาน / ไซต์",
    deleteWorker: "ลบคนงาน",
    updateWorkType: "แก้ไขประเภทงาน",
    deleteWorkType: "ลบประเภทงาน",
    updateTeam: "แก้ไขทีม",
    deleteTeam: "ลบทีม",
    deleteAttendance: "ลบบันทึกเช็กชื่อ",
    updateTeamLog: "แก้ไขผลงานทีม",
    deleteTeamLog: "ลบบันทึกผลงานทีม",
    updateProgressLog: "แก้ไขความคืบหน้า",
    deleteProgressLog: "ลบบันทึกความคืบหน้า",
    updateContract: "แก้ไขสัญญา",
    deleteContract: "ลบสัญญา",
    updateMilestone: "แก้ไขงวดงาน",
    deleteMilestone: "ลบงวดงาน",
    updateVariation: "แก้ไขงานเพิ่ม-ลด",
    deleteVariation: "ลบงานเพิ่ม-ลด",
    updateAdvance: "แก้ไขรายการเบิก",
    deleteAdvance: "ลบรายการเบิก",
    updateBonus: "แก้ไขเงินเพิ่มพิเศษ"
  };

  function clone(value) {
    if (value == null || typeof value !== "object") return value;
    if (typeof Blob !== "undefined" && value instanceof Blob) return value;
    if (Array.isArray(value)) return value.map(clone);
    const out = {};
    Object.keys(value).forEach(function (key) { out[key] = clone(value[key]); });
    return out;
  }

  function uid(prefix) {
    return (prefix || "id") + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowIso(nowFn) {
    return new Date(nowFn ? nowFn() : Date.now()).toISOString();
  }

  function isDataUrl(value) {
    return typeof value === "string" && value.indexOf("data:") === 0;
  }

  function dataUrlBytes(dataUrl) {
    const comma = String(dataUrl || "").indexOf(",");
    const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : String(dataUrl || "");
    return Math.floor(b64.length * 0.75);
  }

  function photoSize(value) {
    if (!value) return 0;
    if (typeof Blob !== "undefined" && value instanceof Blob) return value.size || 0;
    if (isDataUrl(value)) return dataUrlBytes(value);
    if (typeof value === "string") return value.length;
    return 0;
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(",");
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
    const binary = typeof atob === "function" ? atob(parts[1] || "") : Buffer.from(parts[1] || "", "base64").toString("binary");
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    if (typeof Blob !== "undefined") return new Blob([bytes], { type: mime });
    return dataUrl;
  }

  function blobToDataUrl(blob) {
    if (!blob) return Promise.resolve("");
    if (typeof blob === "string") return Promise.resolve(blob);
    if (typeof FileReader !== "undefined") {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = function () { reject(new Error("อ่านรูปในคิวไม่สำเร็จ")); };
        reader.readAsDataURL(blob);
      });
    }
    if (typeof blob.arrayBuffer === "function") {
      return blob.arrayBuffer().then(function (buf) {
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const b64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
        return "data:" + (blob.type || "application/octet-stream") + ";base64," + b64;
      });
    }
    return Promise.resolve("");
  }

  function persistablePhoto(value) {
    if (!value) return value;
    if (typeof Blob !== "undefined" && value instanceof Blob) return value;
    if (isDataUrl(value)) {
      try { return dataUrlToBlob(value); } catch (err) { return value; }
    }
    return value;
  }

  function mimeFromValue(value) {
    if (value && value.type) return value.type;
    if (isDataUrl(value)) {
      const m = String(value).match(/^data:([^;]+)/);
      return m ? m[1] : "image/jpeg";
    }
    return "image/jpeg";
  }

  function extractPhotos(action, payload) {
    payload = payload || {};
    const photos = [];
    const clean = clone(payload) || {};
    if (Array.isArray(payload.photos)) {
      payload.photos.forEach(function (src, i) {
        if (!src) return;
        photos.push({
          fieldPath: "photos[" + i + "]",
          fileName: (action || "photo") + "-" + (i + 1) + ".jpg",
          mimeType: mimeFromValue(src),
          blobOrDataUrl: persistablePhoto(src),
          sizeBytes: photoSize(src)
        });
      });
      clean.photos = [];
      clean.photoCount = photos.length;
    }
    if (payload.slipPhoto) {
      photos.push({
        fieldPath: "slipPhoto",
        fileName: (action || "slip") + ".jpg",
        mimeType: mimeFromValue(payload.slipPhoto),
        blobOrDataUrl: persistablePhoto(payload.slipPhoto),
        sizeBytes: photoSize(payload.slipPhoto)
      });
      clean.slipPhoto = "";
      clean.hasSlip = true;
    }
    return { payload: clean, photos: photos };
  }

  function payloadHasBlob(value) {
    if (!value) return false;
    if (typeof Blob !== "undefined" && value instanceof Blob) return true;
    if (isDataUrl(value) && value.length > 64) return true;
    if (Array.isArray(value)) return value.some(payloadHasBlob);
    if (typeof value === "object") {
      return Object.keys(value).some(function (key) { return payloadHasBlob(value[key]); });
    }
    return false;
  }

  async function attachPhotos(payload, photoRows) {
    const next = clone(payload) || {};
    const rows = photoRows || [];
    const photoList = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const dataUrl = await blobToDataUrl(row.blobOrDataUrl);
      if (row.fieldPath === "slipPhoto") next.slipPhoto = dataUrl;
      else if (String(row.fieldPath || "").indexOf("photos[") === 0) photoList.push(dataUrl);
    }
    if (photoList.length) next.photos = photoList;
    delete next.photoCount;
    delete next.hasSlip;
    return next;
  }

  function actionLabel(action, payload, photoCount) {
    payload = payload || {};
    if (action === "saveAttendanceBatch") {
      const n = (payload.records || []).length;
      if (payload.confirmTeamId) return "ยืนยันเช็กชื่อทีม";
      if (n > 1) return "เช็กชื่อประจำวัน " + n + " คน";
      return "เช็กชื่อประจำวัน";
    }
    if (action === "addProgressLog") {
      const n = photoCount || payload.photoCount || ((payload.photos || []).length);
      return n ? "บันทึกความคืบหน้า (รูป " + n + " ภาพ)" : "บันทึกความคืบหน้า";
    }
    if (action === "addTeamLog") {
      const n = photoCount || payload.photoCount || ((payload.photos || []).length);
      return n ? "บันทึกผลงานทีม (รูป " + n + " ภาพ)" : "บันทึกผลงานทีม";
    }
    if (action === "saveBonusesBatch") {
      const n = (payload.items || payload.bonuses || []).length;
      return n ? "เงินเพิ่มพิเศษ " + n + " คน" : "เงินเพิ่มพิเศษ";
    }
    if (action === "addAdvance" && (payload.hasSlip || payload.slipPhoto)) return "เบิกเงินรายคน (มีสลิป)";
    if (action === "savePayrollPayout") {
      const n = (payload.workerIds || []).length;
      const slip = payload.hasSlip || payload.slipPhoto ? " (มีสลิป)" : "";
      return (n > 1 ? "จ่ายค่าแรง " + n + " คน" : "จ่ายค่าแรงคนงาน") + slip;
    }
    if (action === "saveTransaction" && (payload.hasSlip || payload.slipPhoto)) return "บันทึกรายรับ–รายจ่าย (มีสลิป)";
    if (action === "updateTransaction" && (payload.hasSlip || payload.slipPhoto)) return "แก้ไขรายการเงิน (มีสลิป)";
    return ACTION_LABELS[action] || action;
  }

  function coalesceKeyFor(action, payload) {
    payload = payload || {};
    if (action === "saveOtSettings") return "saveOtSettings";
    if (action === "saveAttendanceBatch") {
      const records = payload.records || [];
      if (records.length === 1 && !payload.confirmTeamId) {
        return "att:" + (payload.date || "") + ":" + records[0].workerId;
      }
      if (payload.confirmTeamId) return "att-confirm:" + (payload.date || "") + ":" + payload.confirmTeamId;
      if (records.length > 1) return "att-batch:" + (payload.date || "") + ":" + (records[0] && records[0].teamId || "");
      return "";
    }
    if (action === "updateSitePhase") return "phase:" + (payload.siteId || "") + ":" + (payload.phaseName || "");
    if (action === "updateWorker" && payload.id) return "worker:" + payload.id;
    if (action === "updateSite" && (payload.id || payload.siteId)) return "site:" + (payload.id || payload.siteId);
    if (action === "updateTeam" && payload.id) return "team:" + payload.id;
    if (action === "updateContract" && payload.id) return "contract:" + payload.id;
    if (action === "saveWorkerRatesBatch") return "worker-rates";
    if (action === "updateDailyPlanStatus" && payload.id) return "plan-status:" + payload.id;
    if (action === "updateAdvanceStatus" && payload.id) return "adv-status:" + payload.id;
    if (action === "updateTransactionStatus" && payload.id) return "tx-status:" + payload.id;
    if (action === "updateTransaction" && payload.id) return "tx-edit:" + payload.id;
    return "";
  }

  function isTransientError(err) {
    const msg = String(err && err.message ? err.message : err || "").toLowerCase();
    if (!msg) return true;
    if (err && (err.name === "AbortError" || err.name === "TypeError")) return true;
    return /failed to fetch|network|timeout|timed out|offline|เชื่อมต่อไม่สำเร็จ|หมดเวลา|internet|econn|503|502|504|429|cors|temporar|ไม่ใช่ json|abort/.test(msg);
  }

  function isPermanentError(err) {
    if (err && err.permanent) return true;
    if (isTransientError(err)) return false;
    const msg = String(err && err.message ? err.message : err || "");
    return /กรุณา|ไม่พบ|ไม่ถูกต้อง|ไม่รู้จัก|ซ้ำ|เต็ม|ลบได้เฉพาะ|แก้ไขได้เฉพาะ|ล็อกไว้|ต้องไม่|มีหมวดหมู่|ถูกใช้แล้ว|เริ่มต้นไม่ได้|หักรอบจ่าย/.test(msg);
  }

  function remapIds(value, idMap) {
    if (!idMap || !Object.keys(idMap).length) return value;
    if (typeof value === "string") return idMap[value] || value;
    if (Array.isArray(value)) return value.map(function (item) { return remapIds(item, idMap); });
    if (value && typeof value === "object" && !(typeof Blob !== "undefined" && value instanceof Blob)) {
      const out = {};
      Object.keys(value).forEach(function (key) { out[key] = remapIds(value[key], idMap); });
      return out;
    }
    return value;
  }

  function collectIdMap(localResult, serverResult) {
    const map = {};
    function pair(a, b) {
      if (a && b && String(a) !== String(b)) map[String(a)] = String(b);
    }
    localResult = localResult || {};
    serverResult = serverResult || {};
    pair(localResult.id, serverResult.id);
    if (localResult.log && serverResult.id) pair(localResult.log.id, serverResult.id);
    if (localResult.advance && serverResult.id) pair(localResult.advance.id, serverResult.id);
    if (localResult.transaction && serverResult.id) pair(localResult.transaction.id, serverResult.id);
    if (localResult.plan && serverResult.plan) pair(localResult.plan.id, serverResult.plan.id);
    if (localResult.site && serverResult.siteId) pair(localResult.site.id, serverResult.siteId);
    if (localResult.team && serverResult.teamId) pair(localResult.team.id, serverResult.teamId);
    if (localResult.contract && serverResult.contract && serverResult.contract.id) pair(localResult.contract.id, serverResult.contract.id);
    (localResult.milestones || []).forEach(function (m, i) {
      const serverMs = (serverResult.milestoneIds && serverResult.milestoneIds[i]) || (serverResult.milestones && serverResult.milestones[i] && serverResult.milestones[i].id);
      if (serverMs) pair(m.id, serverMs);
    });
    if (localResult.worker && serverResult.workerId) pair(localResult.worker.id, serverResult.workerId);
    if (localResult.variation && serverResult.id) pair(localResult.variation.id, serverResult.id);
    if (localResult.category && serverResult.id) pair(localResult.category.id, serverResult.id);
    if (localResult.account && serverResult.id) pair(localResult.account.id, serverResult.id);
    if (localResult.payout && serverResult.id) pair(localResult.payout.id, serverResult.id);
    if (localResult.payout && serverResult.payout) pair(localResult.payout.id, serverResult.payout.id);
    const localWorkers = localResult.workers || [];
    const serverCodes = serverResult.workerIds || serverResult.codes || [];
    localWorkers.forEach(function (w, i) {
      if (serverCodes[i]) pair(w.id, serverCodes[i]);
    });
    const localBonuses = localResult.bonuses || [];
    const serverBonusIds = serverResult.ids || [];
    localBonuses.forEach(function (b, i) {
      if (serverBonusIds[i]) pair(b.id, serverBonusIds[i]);
    });
    return map;
  }

  function stampClientIds(action, payload, result) {
    payload = clone(payload) || {};
    result = result || {};
    if (result.log) payload.id = result.log.id;
    if (result.advance) payload.id = result.advance.id;
    if (result.transaction && !payload.id) payload.id = result.transaction.id;
    if (result.plan) payload.id = result.plan.id;
    if (result.variation) payload.id = result.variation.id;
    if (result.category) payload.id = result.category.id;
    if (result.account) payload.id = result.account.id;
    if (result.payout) payload.id = result.payout.id;
    if (result.workType) payload.id = result.workType.id;
    if (result.worker) {
      payload.id = result.worker.id;
      payload.code = result.worker.code;
    }
    if (result.site) {
      payload.id = result.site.id;
      payload.siteId = result.site.id;
      if (result.team) payload.teamRecordId = result.team.id;
      if (result.contract) payload.contractId = result.contract.id;
      if (result.milestones) payload.milestoneIds = result.milestones.map(function (m) { return m.id; });
    }
    if (result.workers && payload.workers) {
      payload.workers = (payload.workers || []).map(function (row, i) {
        const created = result.workers[i];
        return Object.assign({}, row, created ? { id: created.id, code: created.code } : {});
      });
    }
    if (result.bonuses) {
      const items = payload.items || payload.bonuses || [];
      payload.items = items.map(function (row, i) {
        const created = result.bonuses[i];
        return Object.assign({}, row, created ? { id: created.id } : {});
      });
    }
    return payload;
  }

  function createMemoryAdapter() {
    const stores = { outbox: {}, photos: {}, snapshot: {} };
    return {
      kind: "memory",
      open: function () { return Promise.resolve(); },
      getAll: function (store) {
        return Promise.resolve(Object.keys(stores[store] || {}).map(function (key) { return clone(stores[store][key]); }));
      },
      get: function (store, id) {
        const row = stores[store] && stores[store][id];
        return Promise.resolve(row ? clone(row) : null);
      },
      put: function (store, row) {
        stores[store][row.id] = clone(row);
        return Promise.resolve(row);
      },
      delete: function (store, id) {
        delete stores[store][id];
        return Promise.resolve();
      },
      clear: function (store) {
        stores[store] = {};
        return Promise.resolve();
      }
    };
  }

  function createIndexedDbAdapter() {
    let dbPromise = null;
    function openDb() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve, reject) {
        if (!global.indexedDB) {
          reject(new Error("IndexedDB unavailable"));
          return;
        }
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (ev) {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains("outbox")) {
            const outbox = db.createObjectStore("outbox", { keyPath: "id" });
            outbox.createIndex("seq", "seq", { unique: false });
            outbox.createIndex("status", "status", { unique: false });
            outbox.createIndex("coalesceKey", "coalesceKey", { unique: false });
          }
          if (!db.objectStoreNames.contains("photos")) {
            const photos = db.createObjectStore("photos", { keyPath: "id" });
            photos.createIndex("outboxId", "outboxId", { unique: false });
          }
          if (!db.objectStoreNames.contains("snapshot")) {
            db.createObjectStore("snapshot", { keyPath: "id" });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error("เปิด IndexedDB ไม่สำเร็จ")); };
      });
      return dbPromise;
    }

    function withStore(store, mode, fn) {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(store, mode);
          const os = tx.objectStore(store);
          let req;
          try { req = fn(os); } catch (err) { reject(err); return; }
          tx.oncomplete = function () {
            resolve(req && typeof req === "object" && "result" in req ? req.result : req);
          };
          tx.onerror = function () { reject(tx.error); };
          tx.onabort = function () { reject(tx.error || new Error("IndexedDB transaction aborted")); };
        });
      });
    }

    return {
      kind: "indexeddb",
      open: openDb,
      getAll: function (store) {
        return withStore(store, "readonly", function (os) { return os.getAll(); }).then(function (rows) { return rows || []; });
      },
      get: function (store, id) {
        return withStore(store, "readonly", function (os) { return os.get(id); }).then(function (row) { return row || null; });
      },
      put: function (store, row) {
        return withStore(store, "readwrite", function (os) { os.put(row); return row; }).then(function () { return row; });
      },
      delete: function (store, id) {
        return withStore(store, "readwrite", function (os) { os.delete(id); });
      },
      clear: function (store) {
        return withStore(store, "readwrite", function (os) { os.clear(); });
      }
    };
  }

  function createStore(adapter) {
    adapter = adapter || (global.indexedDB ? createIndexedDbAdapter() : createMemoryAdapter());
    let readyPromise = null;

    function ready() {
      if (!readyPromise) readyPromise = Promise.resolve(adapter.open());
      return readyPromise;
    }

    async function listOutbox() {
      await ready();
      const rows = await adapter.getAll("outbox");
      return (Array.isArray(rows) ? rows : []).sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
    }

    async function nextSeq() {
      await ready();
      const meta = await adapter.get("snapshot", SEQ_ID);
      const seq = ((meta && meta.value) || 0) + 1;
      await adapter.put("snapshot", { id: SEQ_ID, value: seq, updatedAt: new Date().toISOString() });
      return seq;
    }

    async function savePhotos(outboxId, photos) {
      const saved = [];
      for (let i = 0; i < (photos || []).length; i++) {
        const src = photos[i];
        const row = {
          id: src.id || uid("ph"),
          outboxId: outboxId,
          fieldPath: src.fieldPath,
          fileName: src.fileName || "photo.jpg",
          mimeType: src.mimeType || "image/jpeg",
          blobOrDataUrl: src.blobOrDataUrl,
          sizeBytes: src.sizeBytes || photoSize(src.blobOrDataUrl),
          createdAt: src.createdAt || new Date().toISOString()
        };
        await adapter.put("photos", row);
        saved.push(row);
      }
      return saved;
    }

    async function getPhotos(outboxId) {
      await ready();
      const rows = await adapter.getAll("photos");
      return rows.filter(function (row) { return String(row.outboxId) === String(outboxId); });
    }

    async function deletePhotos(outboxId) {
      const rows = await getPhotos(outboxId);
      for (let i = 0; i < rows.length; i++) await adapter.delete("photos", rows[i].id);
    }

    async function enqueue(item) {
      await ready();
      const extracted = extractPhotos(item.action, item.payload || {});
      if (payloadHasBlob(extracted.payload)) {
        throw new Error("คิวบันทึกต้องไม่เก็บไฟล์รูปใน payload");
      }
      const seq = item.seq || await nextSeq();
      const now = item.createdAt || new Date().toISOString();
      const row = {
        id: item.id || uid("ob"),
        seq: seq,
        action: item.action,
        payload: extracted.payload,
        status: item.status || "pending",
        retries: item.retries || 0,
        maxRetries: item.maxRetries || DEFAULT_MAX_RETRIES,
        lastError: item.lastError || "",
        createdAt: now,
        updatedAt: now,
        label: item.label || actionLabel(item.action, item.payload, extracted.photos.length),
        photoIds: [],
        clientId: item.clientId || uid("cid"),
        coalesceKey: item.coalesceKey || "",
        localResult: item.localResult || null,
        nextRetryAt: item.nextRetryAt || 0
      };
      const photos = await savePhotos(row.id, extracted.photos);
      row.photoIds = photos.map(function (p) { return p.id; });
      await adapter.put("outbox", row);
      return row;
    }

    async function updateOutbox(id, patch) {
      await ready();
      const current = await adapter.get("outbox", id);
      if (!current) return null;
      const next = Object.assign({}, current, patch, { id: current.id, updatedAt: new Date().toISOString() });
      await adapter.put("outbox", next);
      return next;
    }

    async function replaceOutboxPayload(id, payload, photos, extra) {
      await deletePhotos(id);
      const extracted = photos ? { payload: payload, photos: photos } : extractPhotos((extra && extra.action) || "", payload);
      const saved = await savePhotos(id, extracted.photos || []);
      return updateOutbox(id, Object.assign({
        payload: extracted.payload,
        photoIds: saved.map(function (p) { return p.id; })
      }, extra || {}));
    }

    async function removeOutbox(id) {
      await deletePhotos(id);
      await adapter.delete("outbox", id);
    }

    async function saveSnapshot(data) {
      await ready();
      await adapter.put("snapshot", { id: SNAPSHOT_ID, data: data, updatedAt: new Date().toISOString() });
      return data;
    }

    async function loadSnapshot() {
      await ready();
      const row = await adapter.get("snapshot", SNAPSHOT_ID);
      return row && row.data ? row.data : null;
    }

    async function stats() {
      const items = await listOutbox();
      const photos = await adapter.getAll("photos");
      const pending = items.filter(function (i) { return i.status === "pending" || i.status === "syncing"; }).length;
      const failed = items.filter(function (i) { return i.status === "failed"; }).length;
      const photoBytes = photos.reduce(function (sum, p) { return sum + (Number(p.sizeBytes) || 0); }, 0);
      return {
        total: items.length,
        pending: pending,
        failed: failed,
        syncing: items.filter(function (i) { return i.status === "syncing"; }).length,
        photos: photos.length,
        photoBytes: photoBytes,
        items: items
      };
    }

    return {
      adapter: adapter,
      ready: ready,
      listOutbox: listOutbox,
      enqueue: enqueue,
      updateOutbox: updateOutbox,
      replaceOutboxPayload: replaceOutboxPayload,
      removeOutbox: removeOutbox,
      getPhotos: getPhotos,
      deletePhotos: deletePhotos,
      saveSnapshot: saveSnapshot,
      loadSnapshot: loadSnapshot,
      stats: stats,
      nextSeq: nextSeq
    };
  }

  function createOutboxEngine(options) {
    options = options || {};
    const store = options.store || createStore(options.adapter);
    const applyLocal = options.applyLocal;
    const applyDelta = options.applyDelta;
    const send = options.send;
    const nowFn = options.now || function () { return Date.now(); };
    const isOnline = options.isOnline || function () {
      return typeof navigator === "undefined" ? true : navigator.onLine !== false;
    };
    const onChange = options.onChange || function () {};
    const backoff = options.backoffMs || BACKOFF_MS;
    const debounceMs = options.debounceMs == null ? 150 : options.debounceMs;
    const setTimeoutFn = options.setTimeout || setTimeout;
    const clearTimeoutFn = options.clearTimeout || clearTimeout;

    let serverState = options.initialState ? clone(options.initialState) : null;
    let localState = serverState ? clone(serverState) : null;
    let flushing = false;
    let flushTimer = null;
    let retryTimer = null;
    let debounceTimer = null;
    let lastStatus = null;

    function emit(extra) {
      const info = Object.assign({ data: localState, flushing: flushing }, extra || {});
      lastStatus = info;
      try { onChange(info); } catch (err) {}
      return info;
    }

    async function replay(base, items) {
      let data = clone(base || {});
      const list = (items || await store.listOutbox()).slice().sort(function (a, b) { return a.seq - b.seq; });
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        try {
          const photos = await store.getPhotos(item.id);
          const payload = await attachPhotos(item.payload, photos);
          if (typeof applyLocal === "function") applyLocal(data, item.action, payload);
        } catch (err) {
          // Keep later items visible even if one local replay fails.
        }
      }
      return data;
    }

    async function persistLocal() {
      if (localState) await store.saveSnapshot(localState);
    }

    async function setServerState(data) {
      serverState = clone(data || {});
      localState = await replay(serverState);
      await persistLocal();
      emit({ type: "reconcile" });
      return localState;
    }

    async function reconcile(serverData) {
      return setServerState(serverData || serverState || {});
    }

    async function enqueueMutation(action, payload, meta) {
      meta = meta || {};
      payload = payload || {};
      if (!localState) localState = clone(serverState || {});
      const workingPayload = clone(payload) || {};
      let localResult = null;
      if (typeof applyLocal === "function") {
        localResult = applyLocal(localState, action, workingPayload);
      }
      const stamped = stampClientIds(action, workingPayload, localResult);
      stamped.clientId = stamped.clientId || meta.clientId || uid("cid");
      const key = meta.coalesceKey != null ? meta.coalesceKey : coalesceKeyFor(action, stamped);
      if (key) {
        const items = await store.listOutbox();
        const existing = items.find(function (row) {
          return row.coalesceKey === key && row.status === "pending";
        });
        if (existing) {
          const extracted = extractPhotos(action, stamped);
          await store.replaceOutboxPayload(existing.id, extracted.payload, extracted.photos, {
            action: action,
            label: actionLabel(action, stamped, extracted.photos.length),
            localResult: localResult,
            lastError: "",
            retries: 0,
            nextRetryAt: 0
          });
          await persistLocal();
          const stats = await store.stats();
          emit({ type: "enqueue", coalesced: true, stats: stats });
          scheduleFlush();
          return { item: await store.adapter.get("outbox", existing.id), data: clone(localState), result: localResult, coalesced: true, stats: stats };
        }
      }
      const item = await store.enqueue({
        action: action,
        payload: stamped,
        clientId: stamped.clientId,
        coalesceKey: key,
        localResult: localResult,
        label: actionLabel(action, stamped)
      });
      await persistLocal();
      const stats = await store.stats();
      emit({ type: "enqueue", stats: stats });
      scheduleFlush();
      return { item: item, data: clone(localState), result: localResult, coalesced: false, stats: stats };
    }

    function scheduleFlush() {
      if (debounceTimer) clearTimeoutFn(debounceTimer);
      debounceTimer = setTimeoutFn(function () {
        debounceTimer = null;
        flush().catch(function () {});
      }, debounceMs);
    }

    function scheduleRetry(delay) {
      if (retryTimer) clearTimeoutFn(retryTimer);
      retryTimer = setTimeoutFn(function () {
        retryTimer = null;
        flush().catch(function () {});
      }, delay);
    }

    async function remapQueue(idMap) {
      if (!idMap || !Object.keys(idMap).length) return;
      const items = await store.listOutbox();
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const nextPayload = remapIds(item.payload, idMap);
        const nextResult = remapIds(item.localResult, idMap);
        await store.updateOutbox(item.id, { payload: nextPayload, localResult: nextResult });
      }
    }

    async function flush(opts) {
      opts = opts || {};
      if (flushing) return lastStatus;
      if (!opts.force && !isOnline()) {
        emit({ type: "offline" });
        return lastStatus;
      }
      flushing = true;
      emit({ type: "flush-start" });
      try {
        const stale = await store.listOutbox();
        for (let s = 0; s < stale.length; s++) {
          if (stale[s].status === "syncing") {
            await store.updateOutbox(stale[s].id, { status: "pending" });
          }
        }
        const items = await store.listOutbox();
        for (let i = 0; i < items.length; i++) {
          let item = items[i];
          if (item.status === "failed") continue;
          if (item.status === "syncing") continue;
          if (item.nextRetryAt && nowFn() < item.nextRetryAt && !opts.force) {
            scheduleRetry(Math.max(50, item.nextRetryAt - nowFn()));
            break;
          }
          item = await store.updateOutbox(item.id, { status: "syncing", lastError: "" });
          emit({ type: "item-syncing", item: item });
          try {
            const photos = await store.getPhotos(item.id);
            const payload = await attachPhotos(item.payload, photos);
            payload.clientId = item.clientId;
            const json = await send(item.action, payload);
            if (!json || json.ok === false) {
              const err = new Error((json && json.error) || "คำขอไม่สำเร็จ");
              err.permanent = true;
              throw err;
            }
            if (json.patch && typeof applyDelta === "function") {
              serverState = applyDelta(serverState || {}, json.patch);
            } else if (json.data) {
              serverState = clone(json.data);
            }
            const idMap = collectIdMap(item.localResult, json.result || json);
            await store.removeOutbox(item.id);
            if (Object.keys(idMap).length) await remapQueue(idMap);
            localState = await replay(serverState);
            await persistLocal();
            emit({ type: "item-success", item: item, idMap: idMap });
          } catch (err) {
            const retries = (item.retries || 0) + 1;
            const permanent = isPermanentError(err) && !isTransientError(err);
            const exhausted = retries >= (item.maxRetries || DEFAULT_MAX_RETRIES);
            if (permanent || exhausted) {
              await store.updateOutbox(item.id, {
                status: "failed",
                retries: retries,
                lastError: err && err.message ? err.message : String(err),
                nextRetryAt: 0
              });
              emit({ type: "item-failed", error: err });
              continue;
            }
            const delay = backoff[Math.min(retries - 1, backoff.length - 1)];
            await store.updateOutbox(item.id, {
              status: "pending",
              retries: retries,
              lastError: err && err.message ? err.message : String(err),
              nextRetryAt: nowFn() + delay
            });
            emit({ type: "item-retry", error: err, delay: delay });
            scheduleRetry(delay);
            break;
          }
        }
      } finally {
        flushing = false;
        const stats = await store.stats();
        emit({ type: "flush-end", stats: stats });
      }
      return lastStatus;
    }

    async function retryFailed() {
      const items = await store.listOutbox();
      for (let i = 0; i < items.length; i++) {
        if (items[i].status === "failed") {
          await store.updateOutbox(items[i].id, { status: "pending", lastError: "", nextRetryAt: 0 });
        }
      }
      emit({ type: "retry-failed" });
      return flush({ force: true });
    }

    async function discardFailed() {
      const items = await store.listOutbox();
      for (let i = 0; i < items.length; i++) {
        if (items[i].status === "failed") await store.removeOutbox(items[i].id);
      }
      localState = await replay(serverState || localState || {});
      await persistLocal();
      emit({ type: "discard-failed" });
      return localState;
    }

    async function hydrate(fallback) {
      const snap = await store.loadSnapshot();
      if (snap) {
        localState = clone(snap);
        if (!serverState) serverState = clone(snap);
      } else if (fallback) {
        localState = clone(fallback);
        if (!serverState) serverState = clone(fallback);
      }
      return localState;
    }

    function getLocalState() { return localState ? clone(localState) : null; }
    function getServerState() { return serverState ? clone(serverState) : null; }
    function setLocalState(data) { localState = clone(data); }

    return {
      store: store,
      enqueueMutation: enqueueMutation,
      flush: flush,
      scheduleFlush: scheduleFlush,
      reconcile: reconcile,
      setServerState: setServerState,
      retryFailed: retryFailed,
      discardFailed: discardFailed,
      hydrate: hydrate,
      replay: replay,
      getLocalState: getLocalState,
      getServerState: getServerState,
      setLocalState: setLocalState,
      stats: function () { return store.stats(); }
    };
  }

  global.OfflineStore = {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    SNAPSHOT_ID: SNAPSHOT_ID,
    ACTION_LABELS: ACTION_LABELS,
    BACKOFF_MS: BACKOFF_MS,
    createMemoryAdapter: createMemoryAdapter,
    createIndexedDbAdapter: createIndexedDbAdapter,
    createStore: createStore,
    createOutboxEngine: createOutboxEngine,
    extractPhotos: extractPhotos,
    attachPhotos: attachPhotos,
    actionLabel: actionLabel,
    coalesceKeyFor: coalesceKeyFor,
    isTransientError: isTransientError,
    isPermanentError: isPermanentError,
    collectIdMap: collectIdMap,
    remapIds: remapIds,
    stampClientIds: stampClientIds,
    blobToDataUrl: blobToDataUrl,
    dataUrlToBlob: dataUrlToBlob,
    payloadHasBlob: payloadHasBlob,
    photoSize: photoSize
  };
})(typeof window !== "undefined" ? window : globalThis);
