/**
 * Finance ledger edits: local apply, demo persistence, delta merge, and outbox.
 * Run: node tests/financeEdit.test.js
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
      { id: "S-01", name: "บางนา", type: "construction", progress: 10, phases: [{ name: "งานดิน/ฐานราก", progress: 10, custom: false }] },
      { id: "S-02", name: "ลาดพร้าว", type: "construction", progress: 20, phases: [{ name: "งานดิน/ฐานราก", progress: 20, custom: false }] }
    ],
    teams: [{ id: "T-01", name: "ทีมช่างไม้", siteId: "S-01", headcount: 1 }],
    workers: [{ id: "W-001", code: "W-001", name: "สมชาย", teamId: "T-01", dailyRate: 500, active: true, otRule: "global" }],
    attendance: [],
    contracts: [],
    milestones: [],
    variations: [],
    progressLogs: [],
    advances: [],
    bonuses: [],
    teamLogs: [],
    transactions: [
      {
        id: "TX-MANUAL",
        date: "2026-12-25",
        siteId: "S-01",
        type: "income",
        category: "รายรับอื่น",
        title: "เงินมัดจำงาน",
        counterparty: "โอนบัญชีบริษัท",
        accountId: "ACC-01",
        amount: 10000,
        status: "settled",
        source: "manual",
        slipUrl: "https://example.com/old-slip.jpg",
        note: "เดิม"
      },
      {
        id: "TX-AUTO",
        date: "2026-12-25",
        siteId: "S-01",
        type: "expense",
        category: "เงินเบิกรายคน",
        title: "เบิกเงิน เอ็ม",
        amount: 500,
        status: "pending",
        source: "auto_advance",
        refType: "advance",
        refId: "ADV-1"
      }
    ],
    categories: [
      { id: "CAT-1", name: "รายรับอื่น", type: "income", active: true, isSystem: false },
      { id: "CAT-2", name: "วัสดุก่อสร้าง", type: "expense", active: true, isSystem: false }
    ],
    accounts: [
      { id: "ACC-01", name: "โอนบัญชีบริษัท", active: true },
      { id: "ACC-02", name: "เงินสดย่อยหน้างาน", active: true }
    ],
    dailyPlans: [],
    otSettings: { mode: "multiplier", multiplier: 1.5, workHoursPerDay: 8, rounding: "round" },
    confirmations: {},
    nextWorkerSeq: 2
  });
}

function ledgerTotals(rows) {
  const inn = rows.filter(function (t) { return t.type === "income"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
  const out = rows.filter(function (t) { return t.type === "expense"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
  return { inn: inn, out: out, net: inn - out };
}

function makeEngine(sendImpl) {
  const memory = OfflineStore.createStore(OfflineStore.createMemoryAdapter());
  const calls = [];
  const engine = OfflineStore.createOutboxEngine({
    store: memory,
    debounceMs: 0,
    backoffMs: [5, 10, 15, 20],
    applyLocal: function (data, action, payload) { return API.applyLocal(data, action, payload); },
    applyDelta: API.applyDelta,
    send: async function (action, payload) {
      calls.push({ action: action, payload: payload });
      if (sendImpl) return sendImpl(action, payload, calls);
      return { ok: true, mode: "delta", result: { id: payload.id || "SRV-1" }, patch: {} };
    },
    isOnline: function () { return context.navigator.onLine !== false; },
    setTimeout: function (fn) { return setTimeout(fn, 0); },
    clearTimeout: clearTimeout
  });
  engine._calls = calls;
  engine._store = memory;
  return engine;
}

(async function () {
  const data = sample();
  const before = ledgerTotals(data.transactions);
  assert(before.inn === 10000 && before.out === 500 && before.net === 9500, "seed ledger totals should match sample rows");

  const updated = API.applyLocal(data, "updateTransaction", {
    id: "TX-MANUAL",
    date: "2026-12-24",
    siteId: "S-02",
    type: "expense",
    category: "วัสดุก่อสร้าง",
    title: "ซื้อปูนซีเมนต์",
    counterparty: "ร้านวัสดุบางนา",
    accountId: "ACC-02",
    amount: 2300,
    status: "pending",
    note: "แก้ยอดแล้ว",
    slipPhoto: "data:image/jpeg;base64,abc"
  });
  const manual = data.transactions.find(function (t) { return t.id === "TX-MANUAL"; });
  assert(updated.transaction.id === "TX-MANUAL", "update should keep the original id");
  assert(manual.title === "ซื้อปูนซีเมนต์", "manual title should update");
  assert(manual.date === "2026-12-24" && manual.siteId === "S-02", "date and site should update");
  assert(manual.type === "expense" && manual.category === "วัสดุก่อสร้าง", "type and category should update");
  assert(manual.counterparty === "ร้านวัสดุบางนา" && manual.accountId === "ACC-02", "counterparty and account should update");
  assert(manual.amount === 2300 && manual.status === "pending", "amount and status should update");
  assert(manual.note === "แก้ยอดแล้ว", "note should update");
  assert(manual.slipUrl.indexOf("data:image/jpeg") === 0, "new slip photo should replace the old slip");
  assert(manual.source === "manual", "manual source must stay manual");
  const after = ledgerTotals(data.transactions);
  assert(after.inn === 0 && after.out === 2800 && after.net === -2800, "ledger totals should follow the edited amount and type");

  API.applyLocal(data, "updateTransaction", {
    id: "TX-MANUAL",
    title: "ซื้อปูนซีเมนต์",
    amount: 2300,
    type: "expense",
    clearSlip: true
  });
  assert(manual.slipUrl === "" && manual.slipId === "", "clearSlip should remove the attached slip");

  let autoEditError = "";
  try {
    API.applyLocal(data, "updateTransaction", { id: "TX-AUTO", title: "แก้เบิก", amount: 1 });
  } catch (err) {
    autoEditError = err.message;
  }
  assert(autoEditError === "แก้ไขได้เฉพาะรายการที่บันทึกเอง", "auto-linked rows must stay source-locked");
  assert(data.transactions.find(function (t) { return t.id === "TX-AUTO"; }).amount === 500, "rejected auto edit must not change the derived amount");

  let missingError = "";
  try {
    API.applyLocal(data, "updateTransaction", { id: "TX-MISSING", title: "ไม่มี", amount: 10 });
  } catch (err) {
    missingError = err.message;
  }
  assert(missingError === "ไม่พบรายการ", "missing rows should fail");

  let titleError = "";
  try {
    API.applyLocal(sample(), "updateTransaction", { id: "TX-MANUAL", title: "  ", amount: 10 });
  } catch (err) {
    titleError = err.message;
  }
  assert(titleError === "กรุณาใส่ชื่อรายการ", "blank titles should be rejected");

  const idempotent = sample();
  API.applyLocal(idempotent, "saveTransaction", { id: "TX-MANUAL", title: "ไม่ควรทับ", amount: 1, type: "income" });
  assert(idempotent.transactions.find(function (t) { return t.id === "TX-MANUAL"; }).title === "เงินมัดจำงาน", "saveTransaction with an existing id must stay idempotent and not edit");

  API.resetDemo();
  const created = await API.mutate("saveTransaction", {
    date: "2026-12-25",
    siteId: "S-01",
    type: "expense",
    category: "วัสดุก่อสร้าง",
    title: "ค่าทราย",
    amount: 800,
    status: "settled",
    note: "รอบแรก"
  });
  const createdId = created.result.transaction.id;
  const edited = await API.mutate("updateTransaction", {
    id: createdId,
    date: "2026-12-25",
    siteId: "S-01",
    type: "expense",
    category: "วัสดุก่อสร้าง",
    title: "ค่าทรายหยาบ",
    amount: 950,
    status: "pending",
    note: "แก้ในโหมดทดลอง"
  });
  const demoRow = edited.data.transactions.find(function (t) { return t.id === createdId; });
  assert(demoRow && demoRow.title === "ค่าทรายหยาบ" && demoRow.amount === 950 && demoRow.status === "pending", "demo mutate should persist edited finance rows");
  const reloaded = API.loadDemo();
  const persisted = reloaded.transactions.find(function (t) { return t.id === createdId; });
  assert(persisted && persisted.note === "แก้ในโหมดทดลอง", "demo localStorage should keep the edited note after reload");

  const merged = API.applyDelta(sample(), {
    upsert: {
      transactions: [{
        id: "TX-MANUAL",
        title: "จากเซิร์ฟเวอร์",
        amount: 12000,
        type: "income",
        status: "settled",
        source: "manual"
      }]
    }
  });
  const mergedRow = merged.transactions.find(function (t) { return t.id === "TX-MANUAL"; });
  assert(mergedRow.title === "จากเซิร์ฟเวอร์" && mergedRow.amount === 12000, "delta upsert should replace the edited transaction in place");
  assert(merged.transactions.filter(function (t) { return t.id === "TX-MANUAL"; }).length === 1, "delta upsert must not duplicate the edited row");

  const engine = makeEngine(async function (action, payload) {
    return {
      ok: true,
      result: { id: payload.id, slipUrl: payload.slipUrl || "" },
      patch: {
        upsert: {
          transactions: [{
            id: payload.id,
            title: payload.title,
            amount: payload.amount,
            type: payload.type,
            status: payload.status,
            source: "manual",
            note: payload.note
          }]
        }
      }
    };
  });
  await engine.setServerState(sample());
  context.navigator.onLine = false;
  await engine.enqueueMutation("updateTransaction", {
    id: "TX-MANUAL",
    title: "แก้ครั้งแรก",
    amount: 11000,
    type: "income",
    status: "settled",
    note: "คิว 1"
  });
  await engine.enqueueMutation("updateTransaction", {
    id: "TX-MANUAL",
    title: "แก้ครั้งล่าสุด",
    amount: 12500,
    type: "income",
    status: "pending",
    note: "คิว 2"
  });
  const queued = await engine._store.listOutbox();
  assert(queued.length === 1, "rapid edits of the same row should coalesce");
  assert(queued[0].payload.title === "แก้ครั้งล่าสุด" && Number(queued[0].payload.amount) === 12500, "coalesced edit should keep the latest payload");
  const localAfterQueue = engine.getLocalState();
  const localManual = localAfterQueue.transactions.find(function (t) { return t.id === "TX-MANUAL"; });
  assert(localManual.title === "แก้ครั้งล่าสุด" && localManual.amount === 12500, "offline snapshot should show the latest local edit immediately");
  const localTotals = ledgerTotals(localAfterQueue.transactions);
  assert(localTotals.inn === 12500, "offline ledger income total should update before sync");

  context.navigator.onLine = true;
  await engine.flush({ force: true });
  assert(engine._calls.length === 1 && engine._calls[0].action === "updateTransaction", "flush should send the coalesced updateTransaction action");
  const synced = engine.getLocalState().transactions.find(function (t) { return t.id === "TX-MANUAL"; });
  assert(synced.title === "แก้ครั้งล่าสุด" && synced.amount === 12500, "server delta should keep the edited values after flush");

  assert(OfflineStore.actionLabel("updateTransaction", {}) === "แก้ไขรายการเงิน", "outbox label for edits should be Thai");
  assert(OfflineStore.coalesceKeyFor("updateTransaction", { id: "TX-MANUAL" }) === "tx-edit:TX-MANUAL", "edits of one row should share a coalesce key");
  assert(OfflineStore.isPermanentError(new Error("แก้ไขได้เฉพาะรายการที่บันทึกเอง")), "source-lock errors should quarantine instead of retrying forever");

  const gas = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
  assert(gas.indexOf('if (action === "updateTransaction") return updateTransaction_(req);') >= 0, "Apps Script should dispatch updateTransaction");
  assert(gas.indexOf("function updateTransaction_(req)") >= 0, "Apps Script should implement updateTransaction_");
  assert(gas.indexOf("แก้ไขได้เฉพาะรายการที่บันทึกเอง") >= 0, "Apps Script should keep auto-linked rows locked");

  const confirmCopy = API.financeDeleteConfirm({
    title: "เงินมัดจำงาน",
    amount: 10000,
    type: "income",
    date: "2026-12-25"
  });
  assert(confirmCopy.title === "ยืนยันการลบรายการ", "delete confirmation title should be Thai");
  assert(confirmCopy.body.indexOf("เงินมัดจำงาน") >= 0, "delete confirmation should name the entry");
  assert(confirmCopy.body.indexOf("10,000") >= 0 || confirmCopy.body.indexOf("10000") >= 0, "delete confirmation should include the amount");
  assert(confirmCopy.confirmLabel === "ยืนยันลบ" && confirmCopy.cancelLabel === "ยกเลิก", "delete confirmation should offer cancel and confirm");

  const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert(htmlSrc.indexOf('id="financeDeleteModal"') >= 0, "finance delete should use a confirmation modal");
  assert(htmlSrc.indexOf("ยืนยันลบ") >= 0 && htmlSrc.indexOf("ยกเลิก") >= 0, "delete modal should show cancel and confirm buttons");
  assert(appSrc.indexOf("openFinanceDelete(btn.getAttribute(\"data-del-tx\"))") >= 0, "ledger delete button should open confirmation instead of deleting immediately");
  assert(appSrc.indexOf('API.mutate("deleteTransaction"') >= 0, "confirmed delete should still call deleteTransaction");
  const delHandler = appSrc.slice(appSrc.indexOf('[data-del-tx]'), appSrc.indexOf('[data-del-tx]') + 280);
  assert(delHandler.indexOf("openFinanceDelete") >= 0, "delete click handler should ask for confirmation first");
  assert(delHandler.indexOf("API.mutate(\"deleteTransaction\"") < 0, "delete click handler must not mutate until the user confirms");

  API.resetDemo();
  const doomed = await API.mutate("saveTransaction", {
    date: "2026-12-25",
    type: "expense",
    category: "วัสดุก่อสร้าง",
    title: "รายการที่จะลบ",
    amount: 450,
    status: "settled"
  });
  const doomedId = doomed.result.transaction.id;
  const beforeDelete = ledgerTotals(doomed.data.transactions);
  const afterCancel = API.loadDemo();
  assert(afterCancel.transactions.some(function (t) { return t.id === doomedId; }), "opening confirmation without confirming must leave the entry in place");
  const deleted = await API.mutate("deleteTransaction", { id: doomedId });
  assert(!deleted.data.transactions.some(function (t) { return t.id === doomedId; }), "confirmed delete should remove the manual entry");
  const afterDelete = ledgerTotals(deleted.data.transactions);
  assert(afterDelete.out === beforeDelete.out - 450, "confirmed delete should update ledger expense totals");

  console.log("finance edit tests passed:", passed);
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
