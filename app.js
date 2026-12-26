/**
 * ChangThai Workforce — หน้าจอหลัก
 * ทุกการบันทึกผ่าน API.mutate เพื่อให้โหมดทดลองและ Google Sheets ใช้ทางเดียวกัน
 */
(function () {
  const NAV = [
    { id: "overview", label: "ภาพรวม", sub: "สรุปกำลังคน ค่าแรง และงานที่รออนุมัติ", icon: "home", group: "งานประจำวัน" },
    { id: "attendance", label: "เช็กชื่อประจำวัน", sub: "ติ๊กมา ครึ่งวัน ขาด และ OT ได้ในคลิกเดียว", icon: "check", group: "งานประจำวัน" },
    { id: "plans", label: "แผนงานรายวัน", sub: "วางแผนทีม ติดตามสถานะ และเทียบคนมาจริงกับแผน", icon: "plan", group: "งานประจำวัน" },
    { id: "construction", label: "งานก่อสร้าง", sub: "ความคืบหน้ารายเฟส งบค่าแรง และรูปหน้างาน", icon: "build", group: "ไซต์และสัญญา" },
    { id: "contracts", label: "งานเหมา", sub: "ทะเบียนสัญญา งวดงาน ประกันผลงาน และ VO", icon: "file", group: "ไซต์และสัญญา" },
    { id: "advances", label: "ค่าแรงคนงาน", sub: "สรุปจ่ายค่าแรง เบิกเงินรายคน และเงินเพิ่มพิเศษ", icon: "cash", group: "การเงิน" },
    { id: "finance", label: "รายรับ–รายจ่าย", sub: "เงินเข้า เงินออก หมวดหมู่ และกระแสเงินสดรายไซต์", icon: "ledger", group: "การเงิน" },
    { id: "setup", label: "ฐานข้อมูล", sub: "ไซต์ คนงาน เรท OT บัญชี และหมวดหมู่รายรับ–รายจ่าย", icon: "users", group: "ระบบ" }
  ];

  const TOP_ACTIONS = {
    overview: { label: "+ เพิ่มงานใหม่", view: "setup", focus: "jobForm" },
    attendance: { label: "สรุป & พิมพ์รายงาน", view: "attendance", attTab: "summary" },
    plans: { label: "+ วางแผนงาน", view: "plans", planTab: "form" },
    construction: { label: "+ เพิ่มงานใหม่", view: "setup", focus: "jobForm" },
    contracts: { label: "+ เพิ่มงานใหม่", view: "setup", focus: "jobForm" },
    advances: { label: "เบิกเงินรายคน", view: "advances", payTab: "advances" },
    finance: { label: "+ บันทึกใหม่", view: "finance", finTab: "new" },
    setup: { label: "+ เพิ่มคนงาน", view: "setup", focus: "workerForm" }
  };

  const ICONS = {
    home: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/></svg>',
    check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11.5 11 14l4.5-5"/><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
    plan: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h8"/></svg>',
    build: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5"/></svg>',
    file: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    cash: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    ledger: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5h16v14H4z"/><path d="M8 9h8M8 13h5M8 17h8"/></svg>',
    users: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M16 19a4.5 4.5 0 0 1 4.5-4"/></svg>'
  };

  const KPI_ICONS = {
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18.5c.4-3 2.6-4.7 5.5-4.7s5.1 1.7 5.5 4.7"/><circle cx="9.5" cy="8" r="3"/><path d="M16.2 7.2c1.5.3 2.6 1.5 2.8 3.1"/><path d="M15.2 4.8h5.2l-.6 2.4h-4z"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2.2"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.1"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 8v4.4"/><circle cx="12" cy="16.2" r="0.7" fill="currentColor"/></svg>',
    trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16.5 9.2 11l3.4 3.2L20 7.5"/><path d="M14.5 7.5H20V13"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3.5v3M16 3.5v3M4 10h16"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 8v4.2l2.6 1.6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    sum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 6h10L11 12l6 6H7"/></svg>',
    in: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 7h12M8 12h12M8 17h12"/><circle cx="4.5" cy="7" r="0.8" fill="currentColor"/><circle cx="4.5" cy="12" r="0.8" fill="currentColor"/><circle cx="4.5" cy="17" r="0.8" fill="currentColor"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 9.2 17 19 7.5"/></svg>'
  };

  const META_ICONS = {
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3"/><path d="M5.5 19a6.5 6.5 0 0 1 13 0"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3.5v3M16 3.5v3M4 10h16"/></svg>'
  };

  const DEFAULT_PHASES = ["งานดิน/ฐานราก", "โครงสร้าง ค.ส.ล.", "ก่ออิฐ/ฉาบปูน", "กระเบื้อง/สถาปัตย์", "ระบบไฟ/ประปา"];

  const state = {
    data: null,
    view: "overview",
    loading: true,
    error: "",
    attendanceTeamId: "",
    attendanceDate: "",
    attendanceSearch: "",
    attendanceTab: "daily",
    attSummaryPeriod: "",
    attSummaryStart: "",
    attSummaryEnd: "",
    attSummarySiteId: "",
    attSummaryTeamId: "",
    attSummaryWorkerId: "",
    attSummaryView: "people",
    hideNormal: false,
    siteId: "",
    overviewJobFilter: "active",
    progPhaseName: "",
    newPhaseName: "",
    contractSiteId: "",
    contractId: "",
    advanceFilter: "all",
    advanceWorkerQuery: "",
    advanceListQuery: "",
    advanceWorkerId: "",
    advanceTeamId: "",
    advanceType: "wage",
    advanceAmount: 500,
    advanceNote: "",
    advanceOverride: "",
    advanceSlip: "",
    payrollTab: "summary",
    payTeamId: "",
    payPeriod: "",
    payStart: "",
    payEnd: "",
    payWorkerIds: [],
    payPaidAt: "",
    payAccountId: "",
    payNote: "",
    paySlip: "",
    payVoidId: "",
    bonusTeamId: "",
    bonusQuery: "",
    bonusCategory: "travel",
    bonusReason: "",
    bonusDate: "",
    bonusDrafts: {},
    rateQuery: "",
    rateTeamId: "",
    rateDrafts: {},
    otDraft: null,
    setupTab: "registry",
    dirQuery: "",
    dirTeam: "",
    dirType: "",
    jobType: "construction",
    jobName: "",
    jobLocation: "",
    jobForeman: "",
    jobBudget: "0",
    jobHeadcount: "0",
    jobDue: "",
    jobTeam: "",
    newWorkTypeName: "",
    bulkText: "",
    bulkTeamId: "",
    financeTab: "overview",
    finSite: "",
    finMonth: "",
    finIncludeAuto: true,
    finType: "all",
    finCategory: "",
    finQuery: "",
    finCatOpen: {},
    finFormType: "expense",
    finFormStatus: "settled",
    finSlip: "",
    finEditId: "",
    finEditDraft: null,
    finDeleteId: "",
    catName: "",
    catType: "expense",
    finManageTab: "accounts",
    finManageEdit: null,
    finManageDelete: null,
    entityEdit: null,
    entityDelete: null,
    quickCatName: "",
    planTab: "calendar",
    planDate: "",
    planMonth: "",
    planFormModal: false,
    planReturnTab: "",
    planDateAll: false,
    planSite: "",
    planType: "",
    planDelayedOnly: false,
    planWeekSpan: "week",
    planEditId: "",
    planFormDate: "",
    planFormSite: "",
    planFormTeam: "",
    planFormPhase: "",
    planNewPhase: "",
    planDraft: null,
    progTeamId: "",
    charts: [],
    syncing: false,
    saving: false,
    preserveScroll: false,
    attDrafts: {},
    syncStatus: null
  };

  const $ = function (id) { return document.getElementById(id); };

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function baht(n) {
    return "฿" + Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 0 });
  }

  function money(n) {
    const rounding = state.data && state.data.otSettings && state.data.otSettings.rounding;
    const digits = rounding === "exact" ? 2 : 0;
    return "฿" + Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: digits, minimumFractionDigits: digits });
  }

  function moneyPreview(n, settings) {
    const digits = settings && settings.rounding === "exact" ? 2 : 2;
    return "฿" + Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }

  function otSettings() {
    return MockData.normalizeOtSettings(state.data && state.data.otSettings);
  }

  function workerWage(worker, status, otHours) {
    return API.wageBreakdown(worker ? worker.dailyRate : 0, status, otHours, worker, otSettings());
  }

  function today() { return API.todayIso(); }
  function yesterday() { return MockData.addDays(today(), -1); }
  function todayBangkok() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    } catch (err) {
      return today();
    }
  }

  function toast(message, isErr, persist) {
    const stack = $("toastStack");
    if (!stack) {
      window.alert(message);
      return;
    }
    const el = document.createElement("div");
    el.className = "toast " + (isErr ? "err" : "ok");
    el.setAttribute("role", "status");
    el.textContent = message;
    if (isErr || persist) {
      const close = document.createElement("button");
      close.className = "toast-close";
      close.type = "button";
      close.textContent = "ปิด";
      close.addEventListener("click", function () { el.remove(); });
      el.appendChild(close);
    }
    stack.appendChild(el);
    if (!isErr) setTimeout(function () { el.remove(); }, persist ? 4500 : 3200);
  }

  function flashSaved(button, row) {
    if (button) {
      button.classList.remove("is-saving");
      button.classList.add("is-saved");
      button.disabled = true;
      button.textContent = "✓ บันทึกแล้ว";
    }
    if (row) row.classList.add("row-saved");
    setTimeout(function () {
      if (button) {
        button.classList.remove("is-saved");
        button.disabled = false;
      }
      if (row) row.classList.remove("row-saved");
    }, 1800);
  }

  function snapshotData() {
    return JSON.parse(JSON.stringify(state.data || {}));
  }

  function setSaving(on) {
    state.saving = Boolean(on);
    renderNav();
  }

  function queuedToast(result, fallback) {
    if (result && result.queued) {
      const n = Number(result.pending) || 0;
      if (n > 1) return "✓ บันทึกแล้ว (รอส่ง " + n + " รายการ)";
      return "✓ บันทึกแล้วในเครื่อง (กำลังส่ง...)";
    }
    return fallback || "บันทึกสำเร็จ ✓";
  }

  function userIsTyping() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  async function runSave(button, work, successText, after, options) {
    const btn = typeof button === "string" ? $(button) : button;
    const original = btn ? btn.textContent : "";
    const btnId = btn && btn.id;
    const row = btn ? (btn.closest("tr") || btn.closest(".card") || btn.closest(".advance-card")) : null;
    const live = API.isLive();
    const skipFlash = Boolean(options && options.skipFlash);
    if (btn && !live) {
      btn.disabled = true;
      btn.classList.add("is-saving");
      btn.textContent = "กำลังบันทึก...";
    }
    if (!live) setSaving(true);
    try {
      const result = await work();
      toast(queuedToast(result, successText || "บันทึกสำเร็จ ✓"));
      if (typeof after === "function") after(result);
      else if (result && result.data) {
        state.data = result.data;
        state.preserveScroll = true;
        render();
      }
      const liveBtn = (btnId && $(btnId)) || (btn && document.body.contains(btn) ? btn : null);
      if (liveBtn && !skipFlash) flashSaved(liveBtn, liveBtn.closest("tr") || row);
      return result;
    } catch (err) {
      toast("บันทึกไม่สำเร็จ: " + (err && err.message ? err.message : String(err)), true, true);
      if (btn) {
        btn.disabled = false;
        btn.classList.remove("is-saving");
        btn.textContent = original;
      }
      throw err;
    } finally {
      if (!live) setSaving(false);
    }
  }

  async function runOptimistic(button, applyLocal, work, successText) {
    if (!API.isLive()) return runSave(button, work, successText.indexOf("บันทึกสำเร็จ") >= 0 ? successText : "บันทึกสำเร็จ ✓");
    try {
      applyLocal();
      state.preserveScroll = true;
      render();
      const result = await work();
      if (result && result.data) state.data = result.data;
      toast(queuedToast(result, successText || "✓ บันทึกแล้ว"));
      state.preserveScroll = true;
      render();
      return result;
    } catch (err) {
      toast("บันทึกไม่สำเร็จ: " + (err && err.message ? err.message : String(err)), true, true);
      throw err;
    }
  }

  function workTypes() {
    if (MockData.normalizeWorkTypes) {
      return MockData.normalizeWorkTypes(state.data && state.data.workTypes, state.data && state.data.sites, state.data && state.data.teams);
    }
    return (state.data && state.data.workTypes) || [];
  }

  function workTypeLabel(type) {
    if (MockData.workTypeLabelOf) return MockData.workTypeLabelOf(workTypes(), type);
    if (type === "daily") return "รายวัน";
    if (type === "contract") return "งานเหมา";
    if (type === "construction" || !type) return "ก่อสร้าง";
    return String(type);
  }

  function workTypeOptionsHtml(selected, includeAll, allLabel) {
    const html = includeAll ? '<option value="">' + esc(allLabel || "ทุกประเภทงาน") + "</option>" : "";
    return html + workTypes().map(function (row) {
      return '<option value="' + esc(row.id) + '"' + (row.id === selected ? " selected" : "") + ">" + esc(row.label) + "</option>";
    }).join("");
  }

  function usesConstructionPhases(type) {
    return MockData.usesConstructionPhases ? MockData.usesConstructionPhases(type) : (type !== "daily" && type !== "contract");
  }

  function statusLabel(status) {
    return ({
      present: "มา",
      half: "ครึ่งวัน",
      absent: "ขาด",
      pending: "รออนุมัติ",
      approved: "อนุมัติแล้ว",
      deducted: "หักรอบจ่ายแล้ว",
      rejected: "ไม่อนุมัติ",
      paid: "จ่ายแล้ว",
      active: "กำลังทำ",
      completed: "เสร็จแล้ว"
    })[status] || status;
  }

  function advanceTypeLabel(type) {
    return ({ wage: "เบิกล่วงหน้าค่าแรง", contract: "เบิกงวดงานเหมา", emergency: "เบิกฉุกเฉิน" })[type] || type;
  }

  function advanceDateLabel(advance) {
    return String((advance && (advance.createdAt || advance.updatedAt)) || "").slice(0, 10);
  }

  function advanceListHaystack(advance) {
    const worker = workerById(advance.workerId);
    return [
      worker ? worker.name : "",
      worker ? worker.code : "",
      advance.workerId || "",
      advance.note || "",
      advanceTypeLabel(advance.type),
      statusLabel(advance.status)
    ].join(" ").toLowerCase();
  }

  function voTypeLabel(type) {
    return ({ add: "งานเพิ่ม", reduce: "งานลด", fix: "งานแก้ไข" })[type] || type;
  }

  function siteById(id) {
    return (state.data.sites || []).find(function (s) { return s.id === id; });
  }
  function teamById(id) {
    return (state.data.teams || []).find(function (t) { return t.id === id; });
  }
  function workerById(id) {
    return (state.data.workers || []).find(function (w) { return w.id === id; });
  }
  function workersOf(teamId) {
    return (state.data.workers || []).filter(function (w) {
      return w.teamId === teamId && w.active !== false;
    });
  }
  function attOf(date, workerId) {
    return (state.data.attendance || []).find(function (a) {
      return a.date === date && a.workerId === workerId;
    });
  }
  function sitePhases(site) {
    if (!site) return [];
    if (site.phases && site.phases.length) return site.phases;
    if (usesConstructionPhases(site.type)) {
      return DEFAULT_PHASES.map(function (name) { return { name: name, progress: 0, custom: false }; });
    }
    return [];
  }
  function isCustomPhase(phase) {
    return Boolean(phase && (phase.custom || DEFAULT_PHASES.indexOf(phase.name) < 0));
  }

  function weekRange() {
    const now = new Date();
    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const start = MockData.addDays(today(), mondayOffset);
    return { start: start, end: today() };
  }

  function inRange(date, start, end) {
    return date >= start && date <= end;
  }

  function destroyCharts() {
    state.charts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    state.charts = [];
  }

  function openLightbox(src, title) {
    $("lightboxImg").src = src;
    $("lightboxTitle").textContent = title || "รูปภาพ";
    $("lightboxModal").classList.add("open");
  }

  function closeLightbox() {
    $("lightboxModal").classList.remove("open");
    $("lightboxImg").src = "";
  }

  function thumbsHtml(photos, title) {
    if (!photos || !photos.length) return "";
    return '<div class="thumbs">' + photos.map(function (src, i) {
      return '<button type="button" data-lightbox="' + esc(src) + '" data-title="' + esc(title || "รูปภาพ") + '"><img src="' + esc(src) + '" alt="' + esc(title || "รูป") + " " + (i + 1) + '"></button>';
    }).join("") + "</div>";
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error("อ่านไฟล์รูปไม่สำเร็จ")); };
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const max = 1280;
          let w = img.width;
          let h = img.height;
          if (w > max || h > max) {
            const scale = Math.min(max / w, max / h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        };
        img.onerror = function () { reject(new Error("ไฟล์นี้ไม่ใช่รูปภาพ")); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function readPhotos(input) {
    const files = Array.prototype.slice.call(input.files || [], 0, 4);
    const out = [];
    for (let i = 0; i < files.length; i++) out.push(await compressImage(files[i]));
    return out;
  }

  function renderNav() {
    let lastGroup = "";
    const html = NAV.map(function (item) {
      let prefix = "";
      if (item.group && item.group !== lastGroup) {
        prefix = '<div class="nav-group-label">' + item.group + "</div>";
        lastGroup = item.group;
      }
      return prefix + '<button type="button" data-view="' + item.id + '" class="' + (state.view === item.id ? "active" : "") + '">' +
        ICONS[item.icon] + "<span>" + item.label + "</span></button>";
    }).join("");
    $("sideNav").innerHTML = html;
    $("bottomNav").innerHTML = NAV.map(function (item) {
      const short = { overview: "ภาพรวม", attendance: "เช็กชื่อ", plans: "แผนงาน", construction: "ก่อสร้าง", contracts: "งานเหมา", advances: "ค่าแรง", finance: "การเงิน", setup: "ฐานข้อมูล" }[item.id];
      return '<button type="button" data-view="' + item.id + '" class="' + (state.view === item.id ? "active" : "") + '">' +
        ICONS[item.icon] + "<span>" + short + "</span></button>";
    }).join("");
    const current = NAV.find(function (n) { return n.id === state.view; }) || NAV[0];
    $("pageTitle").textContent = current.label;
    $("pageSub").textContent = current.sub;
    const live = API.isLive();
    const pill = $("modePill");
    const sync = state.syncStatus || {};
    const pending = Number(sync.pending) || 0;
    const failed = Number(sync.failed) || 0;
    const online = sync.online !== false && (typeof navigator === "undefined" || navigator.onLine !== false);
    let label = live ? "เชื่อมต่อแล้ว · ซิงค์ครบ" : "โหมดทดลอง";
    let short = live ? "ซิงค์ครบ" : "โหมดทดลอง";
    let cls = live ? "live" : "demo";
    if (live && failed) {
      label = "ส่งไม่ผ่าน " + failed;
      short = label;
      cls = "fail";
    } else if (live && !online) {
      label = "ออฟไลน์ · รอ " + pending;
      short = label;
      cls = "offline";
    } else if (live && (pending || sync.flushing || state.syncing)) {
      label = pending ? "กำลังส่ง (" + pending + ")" : "กำลังซิงค์...";
      short = pending ? "รอส่ง " + pending : "ซิงค์...";
      cls = "sync";
    } else if (state.saving && !live) {
      label = "กำลังบันทึก...";
      short = "บันทึก...";
      cls = "demo";
    }
    pill.className = "pill " + cls;
    pill.innerHTML = '<span class="dot"></span><span class="pill-label-full">' + label + '</span><span class="pill-label-short">' + short + "</span>";
    pill.title = live ? "คิวซิงค์ข้อมูล" : label;
    const topAction = $("topActionBtn");
    const action = TOP_ACTIONS[state.view] || TOP_ACTIONS.overview;
    if (topAction) {
      topAction.hidden = false;
      topAction.textContent = action.label;
    }
  }

  function runTopAction() {
    const action = TOP_ACTIONS[state.view] || TOP_ACTIONS.overview;
    if (action.view) state.view = action.view;
    if (action.attTab) state.attendanceTab = action.attTab;
    if (action.planTab) state.planTab = action.planTab;
    if (action.payTab) state.payrollTab = action.payTab;
    if (action.finTab) state.financeTab = action.finTab;
    if (action.focus === "jobForm" || action.focus === "workerForm") state.setupTab = "registry";
    location.hash = state.view;
    render();
    if (action.focus && $(action.focus)) $(action.focus).scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function kpiIcon(name) {
    return KPI_ICONS[name] || KPI_ICONS.trend;
  }

  function kpiCard(label, value, hint, tone, icon, pill) {
    return '<article class="card kpi"><div class="kpi-top"><div><div class="label">' + label +
      '</div><div class="value num">' + value + '</div></div><div class="badge-ico ' + tone + '">' + kpiIcon(icon) +
      '</div></div><div class="kpi-foot">' +
      (pill ? '<span class="kpi-pill ' + esc(pill.tone || tone) + '">' + pill.text + "</span>" : "") +
      '<span class="hint">' + hint + "</span></div></article>";
  }

  function siteCustomerLabel(site) {
    if (!site) return "";
    const contract = (state.data.contracts || []).find(function (c) { return c.siteId === site.id; });
    if (contract && contract.title) return contract.title;
    const income = (state.data.transactions || []).find(function (t) {
      return t.siteId === site.id && t.type === "income" && t.counterparty;
    });
    return income ? income.counterparty : (site.location || "");
  }

  function latestSiteProgressNote(site) {
    if (!site) return "";
    const logs = (state.data.progressLogs || []).filter(function (l) { return l.siteId === site.id; });
    logs.sort(function (a, b) {
      return String(b.date || b.createdAt || "").localeCompare(String(a.date || a.createdAt || ""));
    });
    if (logs[0] && logs[0].note) return logs[0].note;
    const contract = (state.data.contracts || []).find(function (c) { return c.siteId === site.id; });
    if (contract) {
      const milestones = (state.data.milestones || []).filter(function (m) { return m.contractId === contract.id; });
      const pending = milestones.find(function (m) { return m.status !== "paid"; }) || milestones[milestones.length - 1];
      if (pending) return pending.name + (pending.dueDate ? " · ครบกำหนด " + pending.dueDate : "");
    }
    const phases = sitePhases(site);
    const current = phases.filter(function (p) { return Number(p.progress) < 100; })[0] || phases[phases.length - 1];
    if (current) return current.name + " · " + (current.progress || 0) + "%";
    return site.dueDate ? "กำหนดส่งมอบ " + site.dueDate : "";
  }

  function siteProgressStatus(site) {
    const progress = Number(site && site.progress) || 0;
    if (site && site.status === "completed") return { key: "completed", label: "ส่งมอบแล้ว" };
    if (progress >= 100) return { key: "completed", label: "เสร็จแล้ว" };
    if (site && site.dueDate && site.dueDate < today() && progress < 100) return { key: "rejected", label: "เลยกำหนด" };
    return { key: "active", label: "กำลังทำ" };
  }

  function openJobProgress(siteId) {
    const site = siteById(siteId);
    if (!site) return;
    if (site.type === "contract") {
      state.view = "contracts";
      state.contractSiteId = site.id;
      const contract = (state.data.contracts || []).find(function (c) { return c.siteId === site.id; });
      if (contract) state.contractId = contract.id;
    } else if (usesConstructionPhases(site.type)) {
      state.view = "construction";
      state.siteId = site.id;
      state.progPhaseName = "";
    } else {
      state.view = "plans";
      state.planSite = site.id;
    }
    location.hash = state.view;
    render();
  }

  function overviewJobsHtml() {
    const filter = state.overviewJobFilter || "active";
    const sites = (state.data.sites || []).slice().sort(function (a, b) {
      return (Number(b.progress) || 0) - (Number(a.progress) || 0);
    });
    const visible = sites.filter(function (site) {
      if (filter === "all") return true;
      return site.status !== "completed";
    });
    const activeCount = sites.filter(function (site) { return site.status !== "completed"; }).length;
    const avg = visible.length
      ? Math.round(visible.reduce(function (s, site) { return s + (Number(site.progress) || 0); }, 0) / visible.length)
      : 0;
    const rows = visible.map(function (site) {
      const progress = Math.max(0, Math.min(100, Number(site.progress) || 0));
      const status = siteProgressStatus(site);
      const customer = siteCustomerLabel(site);
      const note = latestSiteProgressNote(site);
      const fill = progress >= 75 ? "high" : (progress >= 40 ? "mid" : "low");
      return '<button class="job-progress-row" data-open-job="' + esc(site.id) + '" type="button">' +
        '<div class="job-progress-top"><div class="job-progress-who"><strong>' + esc(site.name) + "</strong>" +
        (customer ? '<span class="note">' + esc(customer) + "</span>" : "") +
        '</div><div class="job-progress-side"><span class="status ' + esc(status.key) + '"><i></i>' + esc(status.label) +
        '</span><span class="job-progress-chevron" aria-hidden="true">›</span></div></div>' +
        '<div class="job-progress-bar"><div class="progress job-fill ' + fill + '"><span style="width:' + progress + '%"></span></div>' +
        '<b class="num">' + progress + "%</b></div>" +
        '<div class="job-progress-meta"><span class="job-type-badge">' + esc(workTypeLabel(site.type)) + "</span>" +
        (site.foreman ? '<span class="job-meta-item">' + META_ICONS.user + esc(site.foreman) + "</span>" : "") +
        (site.dueDate ? '<span class="job-meta-item">' + META_ICONS.calendar + esc(site.dueDate) + "</span>" : "") +
        "</div>" +
        (note ? '<div class="job-progress-note">' + esc(note) + "</div>" : "") +
      "</button>";
    }).join("");
    return (
      '<section class="job-progress-card"><div class="card-head job-progress-head"><h2>ความคืบหน้าของงาน</h2>' +
        '<span class="note num">' + visible.length + " งาน · เฉลี่ย " + avg + "%</span></div>" +
        '<div class="filter-pills job-progress-filters">' +
          '<button class="chip filter-pill' + (filter === "active" ? " on" : "") + '" data-job-filter="active" type="button">กำลังทำ (' + activeCount + ")</button>" +
          '<button class="chip filter-pill' + (filter === "all" ? " on" : "") + '" data-job-filter="all" type="button">ทั้งหมด (' + sites.length + ")</button>" +
        "</div>" +
        '<div class="job-progress-list">' + (rows || '<div class="card empty">ยังไม่มีงานตามตัวกรองนี้</div>') + "</div></section>"
    );
  }

  function overviewHtml() {
    const data = state.data;
    const workers = data.workers.filter(function (w) { return w.active !== false; });
    const todayRows = data.attendance.filter(function (a) { return a.date === today(); });
    const present = todayRows.filter(function (a) { return a.status === "present" || a.status === "half"; }).length;
    const teamsToday = {};
    todayRows.forEach(function (a) { teamsToday[a.teamId] = true; });
    const week = weekRange();
    const weekWage = data.attendance
      .filter(function (a) { return inRange(a.date, week.start, week.end); })
      .reduce(function (s, a) { return s + (Number(a.wage) || 0); }, 0);
    const pending = data.advances.filter(function (a) { return a.status === "pending"; });
    const pendingSum = pending.reduce(function (s, a) { return s + (Number(a.amount) || 0); }, 0);
    const avgProgress = data.sites.length
      ? Math.round(data.sites.reduce(function (s, x) { return s + (Number(x.progress) || 0); }, 0) / data.sites.length)
      : 0;

    const teamRows = data.teams.map(function (team) {
      const members = workersOf(team.id);
      const rows = members.map(function (w) { return attOf(today(), w.id); }).filter(Boolean);
      const p = rows.filter(function (a) { return a.status === "present"; }).length;
      const h = rows.filter(function (a) { return a.status === "half"; }).length;
      const ab = rows.filter(function (a) { return a.status === "absent"; }).length;
      const ot = rows.reduce(function (s, a) { return s + (Number(a.otHours) || 0); }, 0);
      const site = siteById(team.siteId);
      const confirmed = data.confirmations && data.confirmations[today() + "|" + team.id];
      const pct = members.length ? Math.round(((p + h) / members.length) * 100) : 0;
      return "<tr><td><strong>" + esc(team.name) + "</strong><div class='note'>" + esc(workTypeLabel(team.workType)) +
        "</div></td><td>" + esc(site ? site.name : "-") + "</td><td>" + esc(team.foreman) +
        "</td><td class='num'>" + (p + h) + " / " + members.length +
        '<div class="progress" style="margin-top:6px"><span style="width:' + pct + '%"></span></div></td>' +
        "<td class='num'>" + ab + "</td><td class='num'>" + h + "</td><td class='num'>" + ot +
        "</td><td>" + (confirmed ? '<span class="status approved">ยืนยันแล้ว</span>' : '<span class="status pending">ยังไม่ยืนยัน</span>') +
        "</td></tr>";
    }).join("");

    return (
      '<section class="grid kpi-grid">' +
        kpiCard("มาทำงานวันนี้", present + " / " + workers.length + " คน", Object.keys(teamsToday).length + " ทีมมีบันทึกวันนี้", "emerald", "users", { tone: "emerald", text: (workers.length ? Math.round((present / workers.length) * 100) : 0) + "% มาทำงาน" }) +
        kpiCard("ค่าแรงรายวันสัปดาห์นี้", baht(weekWage), "นับตั้งแต่วันจันทร์ถึงวันนี้", "amber", "wallet") +
        kpiCard("งานเบิกรายคนรออนุมัติ", baht(pendingSum), "รายการที่ยังไม่ได้อนุมัติ", "rose", "alert", { tone: "rose", text: pending.length + " รายการรอ" }) +
        kpiCard("ความคืบหน้าเฉลี่ยของไซต์", avgProgress + "%", data.sites.length + " ไซต์ในระบบ", "navy", "trend") +
      "</section>" +
      overviewJobsHtml() +
      '<section class="card"><div class="card-head"><h2>ทางลัดหน้างาน</h2></div><div class="actions">' +
        '<button class="btn primary" data-go="setup" data-focus="jobForm" type="button">+ เพิ่มงานใหม่</button>' +
        '<button class="btn" data-go="setup" data-focus="workerForm" type="button">+ เพิ่มคนงาน</button>' +
        '<button class="btn amber" data-go="attendance" type="button">เช็กชื่อประจำวัน</button>' +
        '<button class="btn" data-go="advances" type="button">บันทึกเบิกเงิน</button>' +
        '<button class="btn" data-go="finance" type="button">รายรับ–รายจ่าย</button>' +
      "</div></section>" +
      '<section class="grid two-col">' +
        '<article class="card"><div class="card-head"><h2>สถานะทีมวันนี้</h2><span class="note">' + esc(today()) + "</span></div>" +
          '<div class="table-wrap"><table><thead><tr><th>ทีม</th><th>ไซต์</th><th>โฟร์แมน</th><th class="num">มา/ทั้งหมด</th><th class="num">ขาด</th><th class="num">ครึ่งวัน</th><th class="num">OT</th><th>สถานะ</th></tr></thead><tbody>' +
          teamRows + "</tbody></table></div></article>" +
        '<article class="card"><div class="card-head"><h2>สัดส่วนต้นทุนแรงงาน</h2></div><div class="chart-box"><canvas id="costDonut"></canvas></div></article>' +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>ค่าแรงรายวัน vs งวดงานเหมา ต่อไซต์</h2></div><div class="chart-box"><canvas id="siteBars"></canvas></div></section>'
    );
  }

  function laborByType() {
    const map = {};
    workTypes().forEach(function (row) { map[row.id] = 0; });
    state.data.attendance.forEach(function (a) {
      const team = teamById(a.teamId);
      const key = team ? team.workType : "daily";
      map[key] = (map[key] || 0) + (Number(a.wage) || 0);
    });
    state.data.contracts.forEach(function (c) {
      map.contract = (map.contract || 0) + (Number(c.paidAmount) || 0);
    });
    return map;
  }

  function costBySite() {
    return state.data.sites.map(function (site) {
      const teamIds = state.data.teams.filter(function (t) { return t.siteId === site.id; }).map(function (t) { return t.id; });
      const daily = state.data.attendance
        .filter(function (a) { return teamIds.indexOf(a.teamId) >= 0; })
        .reduce(function (s, a) { return s + (Number(a.wage) || 0); }, 0);
      const contract = state.data.contracts
        .filter(function (c) { return c.siteId === site.id; })
        .reduce(function (s, c) { return s + (Number(c.paidAmount) || 0); }, 0);
      return { name: site.name, daily: daily, contract: contract };
    });
  }

  function drawOverviewCharts() {
    if (!window.Chart) return;
    const labor = laborByType();
    const donut = $("costDonut");
    const bars = $("siteBars");
    if (donut) {
      const laborRows = workTypes().map(function (row) {
        return { label: row.label, value: labor[row.id] || 0 };
      });
      Object.keys(labor).forEach(function (key) {
        if (!laborRows.some(function (row) { return row.label === workTypeLabel(key); })) {
          laborRows.push({ label: workTypeLabel(key), value: labor[key] || 0 });
        }
      });
      const donutColors = ["#1A73E8", "#0EA5E9", "#059669", "#F59E0B", "#E11D48", "#6366F1", "#0F766E"];
      state.charts.push(new Chart(donut, {
        type: "doughnut",
        data: {
          labels: laborRows.map(function (row) { return row.label; }),
          datasets: [{ data: laborRows.map(function (row) { return row.value; }), backgroundColor: laborRows.map(function (_, i) { return donutColors[i % donutColors.length]; }), borderWidth: 0 }]
        },
        options: { plugins: { legend: { position: "bottom", labels: { font: { family: "IBM Plex Sans Thai" } } } }, cutout: "62%", maintainAspectRatio: false }
      }));
    }
    if (bars) {
      const rows = costBySite();
      state.charts.push(new Chart(bars, {
        type: "bar",
        data: {
          labels: rows.map(function (r) { return r.name; }),
          datasets: [
            { label: "ค่าแรงรายวัน", data: rows.map(function (r) { return r.daily; }), backgroundColor: "#1A73E8", borderRadius: 6 },
            { label: "งวดงานเหมา", data: rows.map(function (r) { return r.contract; }), backgroundColor: "#94A3B8", borderRadius: 6 }
          ]
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { position: "bottom", labels: { font: { family: "IBM Plex Sans Thai" } } } },
          scales: { x: { ticks: { font: { family: "IBM Plex Sans Thai" } } }, y: { ticks: { callback: function (v) { return "฿" + Number(v).toLocaleString("th-TH"); } } } }
        }
      }));
    }
  }

  function attendanceConfirmKey(date, teamId) {
    return String(date || "") + "|" + String(teamId || "");
  }

  function isTeamAttendanceConfirmed(date, teamId) {
    const confirmations = state.data && state.data.confirmations;
    return Boolean(confirmations && confirmations[attendanceConfirmKey(date, teamId)]);
  }

  function hasAttendanceDrafts() {
    return Object.keys(state.attDrafts || {}).length > 0;
  }

  function clearAttendanceDrafts() {
    state.attDrafts = {};
  }

  function attViewOf(date, workerId) {
    if (date === state.attendanceDate && state.attDrafts && state.attDrafts[workerId]) {
      return state.attDrafts[workerId];
    }
    return attOf(date, workerId);
  }

  function setAttendanceDraft(workerId, patch) {
    const saved = attOf(state.attendanceDate, workerId) || { status: "present", otHours: 0 };
    const current = (state.attDrafts && state.attDrafts[workerId]) || {
      status: saved.status || "present",
      otHours: Number(saved.otHours) || 0
    };
    const next = {
      status: patch.status || current.status || "present",
      otHours: patch.otHours != null ? Number(patch.otHours) || 0 : (Number(current.otHours) || 0)
    };
    if (next.status === "absent") next.otHours = 0;
    if (!state.attDrafts) state.attDrafts = {};
    if (saved.status && next.status === saved.status && Number(next.otHours) === (Number(saved.otHours) || 0)) {
      delete state.attDrafts[workerId];
    } else {
      state.attDrafts[workerId] = next;
    }
  }

  function attendanceRollup(teamId, date) {
    const members = workersOf(teamId);
    let present = 0, half = 0, absent = 0, ot = 0, wage = 0, marked = 0;
    members.forEach(function (w) {
      const a = attViewOf(date, w.id);
      if (!a) return;
      marked += 1;
      if (a.status === "present") present += 1;
      if (a.status === "half") half += 1;
      if (a.status === "absent") absent += 1;
      ot += Number(a.otHours) || 0;
      wage += workerWage(w, a.status, a.otHours).total;
    });
    return { total: members.length, present: present, half: half, absent: absent, ot: ot, wage: wage, marked: marked };
  }

  function attendanceHtml() {
    if (!state.attendanceTab) state.attendanceTab = "daily";
    const tabs = '<section class="card att-no-print"><div class="subtabs">' +
      [["daily", "เช็กชื่อรายวัน"], ["summary", "สรุป & พิมพ์รายงาน"]].map(function (tab) {
        return '<button class="btn sm' + (state.attendanceTab === tab[0] ? " on" : "") + '" data-att-tab="' + tab[0] + '" type="button">' + tab[1] + "</button>";
      }).join("") +
      "</div></section>";
    return tabs + (state.attendanceTab === "summary" ? attendanceSummaryHtml() : attendanceDailyHtml());
  }

  function attendanceSummaryRange() {
    const ym = today().slice(0, 7);
    const key = state.attSummaryPeriod || (Number(today().slice(8, 10)) <= 15 ? "r1" : "r2");
    if (key === "r1") return { key: key, start: ym + "-01", end: ym + "-15", label: "รอบ 1–15" };
    if (key === "r2") return { key: key, start: ym + "-16", end: monthEndIso(ym), label: "รอบ 16–สิ้นเดือน" };
    if (key === "month") return { key: key, start: ym + "-01", end: monthEndIso(ym), label: "เดือนนี้" };
    const start = state.attSummaryStart || (ym + "-01");
    const end = state.attSummaryEnd || today();
    return { key: "custom", start: start, end: end, label: "กำหนดเอง " + start + " ถึง " + end };
  }

  function attendanceSummaryWorkers() {
    return (state.data.workers || []).filter(function (worker) {
      if (worker.active === false) return false;
      if (state.attSummaryTeamId && worker.teamId !== state.attSummaryTeamId) return false;
      if (state.attSummarySiteId) {
        const team = teamById(worker.teamId);
        if (!team || team.siteId !== state.attSummarySiteId) return false;
      }
      return true;
    });
  }

  function attendanceSummaryHtml() {
    const range = attendanceSummaryRange();
    const summary = API.attendancePeriodSummary(state.data, {
      start: range.start,
      end: range.end,
      teamId: state.attSummaryTeamId,
      siteId: state.attSummarySiteId,
      workerId: state.attSummaryWorkerId
    });
    const totals = summary.totals;
    const team = state.attSummaryTeamId ? teamById(state.attSummaryTeamId) : null;
    const site = state.attSummarySiteId ? siteById(state.attSummarySiteId) : (team ? siteById(team.siteId) : null);
    const worker = state.attSummaryWorkerId ? workerById(state.attSummaryWorkerId) : null;
    const scopeLabel = [
      site ? site.name : "ทุกไซต์งาน",
      team ? team.name : "ทุกทีม",
      worker ? worker.name : "ทุกคนงาน"
    ].join(" · ");
    const printDate = today();
    const peopleRows = summary.people.map(function (row) {
      return "<tr><td><strong>" + esc(row.worker.name) + "</strong><div class='note'>" + esc(row.worker.code || "") + "</div></td><td>" +
        esc(row.worker.role || "-") + "</td><td class='num'>" + row.present + " / " + row.half + " / " + row.absent +
        "</td><td class='num'>" + row.otHours + "</td><td class='num'>" + money(row.wage) +
        "</td><td class='num'>" + money(row.bonus) + "</td><td class='num'>" + money(row.advanced) +
        "</td><td class='num'><strong>" + money(row.net) + "</strong></td><td><span class='status " +
        (row.status === "ค้างจ่าย" ? "pending" : (row.status === "จ่ายแล้ว" ? "approved" : "pending")) + "'>" + esc(row.status) +
        "</span></td></tr>";
    }).join("");
    const historyRows = summary.history.map(function (row) {
      return "<tr><td>" + esc(row.date) + "</td><td>" + esc(row.teamName) + "<div class='note'>" + esc(row.siteName) +
        "</div></td><td class='num'>" + row.present + " / " + row.half + " / " + row.absent +
        "</td><td class='num'>" + row.otHours + "</td><td class='num'>" + money(row.wage) +
        "</td><td class='att-no-print'><button class='btn sm' data-att-edit-day='" + esc(row.date) + "' data-att-edit-team='" +
        esc(row.teamId) + "' type='button'>เข้าไปแก้ไข</button></td></tr>";
    }).join("");
    const workerOptions = attendanceSummaryWorkers().map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === state.attSummaryWorkerId ? " selected" : "") + ">" + esc(item.name) + "</option>";
    }).join("");

    return (
      '<div class="att-print-root">' +
        '<section class="att-print-header">' +
          "<h2>รายงานสรุปการทำงานและจ่ายค่าแรงคนงาน</h2>" +
          '<div class="att-print-meta">' +
            "<div><span>โครงการ/ทีม</span><b>" + esc(scopeLabel) + "</b></div>" +
            "<div><span>ช่วงวันที่</span><b>" + esc(range.start) + " ถึง " + esc(range.end) + "</b></div>" +
            "<div><span>วันที่พิมพ์</span><b>" + esc(printDate) + "</b></div>" +
            "<div><span>จำนวนคน</span><b>" + summary.people.length + " คน</b></div>" +
          "</div>" +
        "</section>" +
        '<section class="card att-no-print"><div class="toolbar att-summary-filters">' +
          '<div class="seg" id="attSummaryPeriodSeg">' +
            [["r1", "รอบ 1–15"], ["r2", "รอบ 16–สิ้นเดือน"], ["month", "เดือนนี้"], ["custom", "กำหนดเอง"]].map(function (item) {
              return '<button type="button" data-att-period="' + item[0] + '" class="' + (range.key === item[0] ? "on" : "") + '">' + item[1] + "</button>";
            }).join("") +
          "</div>" +
          '<div class="field"><label>จากวันที่</label><input id="attSummaryStart" type="date" value="' + esc(range.start) + '"></div>' +
          '<div class="field"><label>ถึงวันที่</label><input id="attSummaryEnd" type="date" value="' + esc(range.end) + '"></div>' +
          '<div class="field"><label>ไซต์งาน</label><select id="attSummarySite"><option value="">ทุกไซต์งาน</option>' +
            (state.data.sites || []).map(function (item) {
              return '<option value="' + esc(item.id) + '"' + (item.id === state.attSummarySiteId ? " selected" : "") + ">" + esc(item.name) + "</option>";
            }).join("") +
          "</select></div>" +
          '<div class="field"><label>ทีม</label><select id="attSummaryTeam"><option value="">ทุกทีม</option>' +
            (state.data.teams || []).filter(function (item) {
              return !state.attSummarySiteId || item.siteId === state.attSummarySiteId;
            }).map(function (item) {
              return '<option value="' + esc(item.id) + '"' + (item.id === state.attSummaryTeamId ? " selected" : "") + ">" + esc(item.name) + "</option>";
            }).join("") +
          "</select></div>" +
          '<div class="field"><label>คนงาน</label><select id="attSummaryWorker"><option value="">ทุกคนงาน</option>' + workerOptions + "</select></div>" +
          '<button class="btn primary" id="printAttSummary" type="button">พิมพ์ / บันทึก PDF</button>' +
        "</div>" +
        '<p class="note" style="margin:10px 0 0">' + esc(range.label) + " · " + esc(range.start) + " ถึง " + esc(range.end) + " · " + esc(scopeLabel) + "</p></section>" +
        '<section class="grid kpi-grid">' +
          kpiCard("วันทำงานรวม", (totals.present + totals.half) + " วัน", "มา " + totals.present + " · ครึ่งวัน " + totals.half + " · ขาด " + totals.absent, "navy", "calendar") +
          kpiCard("ชั่วโมง OT รวม", totals.otHours + " ชม.", "รวมทุกคนตามตัวกรอง", "amber", "clock") +
          kpiCard("ค่าแรง + OT + เงินเพิ่มรวม", money(totals.wage + totals.bonus), "ค่าแรง " + money(totals.wage) + " · เงินเพิ่ม " + money(totals.bonus), "emerald", "wallet") +
          kpiCard("หักเบิก / ยอดสุทธิ", money(totals.net), "หักเบิก " + money(totals.advanced) + " · ค้างจ่าย " + money(totals.remain), "rose", "sum") +
        "</section>" +
        '<section class="card att-no-print"><div class="subtabs">' +
          [["people", "สรุปรายคน"], ["history", "ประวัติเช็กชื่อรายวัน"]].map(function (item) {
            return '<button class="btn sm' + (state.attSummaryView === item[0] ? " on" : "") + '" data-att-summary-view="' + item[0] + '" type="button">' + item[1] + "</button>";
          }).join("") +
        "</div></section>" +
        '<section class="card att-summary-people' + (state.attSummaryView === "history" ? " att-screen-hide" : "") + '"><div class="card-head"><h2>สรุปรายคน (สำหรับพิมพ์จ่ายค่าแรง)</h2><span class="note num">' + summary.people.length + " คน</span></div>" +
          '<div class="table-wrap"><table class="compact att-print-table"><thead><tr><th>ชื่อ</th><th>ตำแหน่ง</th><th class="num">มา / ครึ่งวัน / ขาด</th><th class="num">OT (ชม.)</th><th class="num">ค่าแรงรวม</th><th class="num">เงินเพิ่ม</th><th class="num">หักเบิก</th><th class="num">ยอดสุทธิ</th><th>สถานะ</th></tr></thead><tbody>' +
            (peopleRows || '<tr><td colspan="9" class="empty">ไม่พบคนงานตามตัวกรอง</td></tr>') +
          '</tbody><tfoot><tr><th>รวมทั้งหมด</th><th></th><th class="num">' + totals.present + " / " + totals.half + " / " + totals.absent +
            '</th><th class="num">' + totals.otHours + '</th><th class="num">' + money(totals.wage) +
            '</th><th class="num">' + money(totals.bonus) + '</th><th class="num">' + money(totals.advanced) +
            '</th><th class="num">' + money(totals.net) + "</th><th></th></tr></tfoot></table></div></section>" +
        '<section class="card att-summary-history' + (state.attSummaryView === "people" ? " att-screen-hide" : "") + '"><div class="card-head"><h2>ประวัติเช็กชื่อรายวัน (ย้อนหลัง)</h2><span class="note">เรียงจากวันล่าสุด</span></div>' +
          '<div class="table-wrap"><table class="compact"><thead><tr><th>วันที่</th><th>ทีม / ไซต์</th><th>มา / ครึ่งวัน / ขาด</th><th>OT รวม</th><th>ค่าแรงรวมวันนั้น</th><th class="att-no-print"></th></tr></thead><tbody>' +
            (historyRows || '<tr><td colspan="6" class="empty">ยังไม่มีประวัติเช็กชื่อในช่วงนี้</td></tr>') +
          "</tbody></table></div></section>" +
        '<section class="att-print-sign">' +
          "<div><b>ผู้จัดทำ</b><p>ลงชื่อ ................................</p><p>( ................................ )</p><p>วันที่ ....../....../..........</p></div>" +
          "<div><b>ผู้รับเงิน</b><p>ลงชื่อ ................................</p><p>( ................................ )</p><p>วันที่ ....../....../..........</p></div>" +
          "<div><b>ผู้อนุมัติ</b><p>ลงชื่อ ................................</p><p>( ................................ )</p><p>วันที่ ....../....../..........</p></div>" +
        "</section>" +
      "</div>"
    );
  }

  function attendanceDailyHtml() {
    const teams = state.data.teams;
    if (!state.attendanceTeamId && teams[0]) state.attendanceTeamId = teams[0].id;
    if (!state.attendanceDate) state.attendanceDate = today();
    const team = teamById(state.attendanceTeamId);
    const members = workersOf(state.attendanceTeamId);
    const q = state.attendanceSearch.trim().toLowerCase();
    const visible = members.filter(function (w) {
      const a = attViewOf(state.attendanceDate, w.id);
      if (state.hideNormal && a && a.status === "present" && !(Number(a.otHours) > 0)) return false;
      if (!q) return true;
      return (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) >= 0;
    });
    const roll = attendanceRollup(state.attendanceTeamId, state.attendanceDate);
    const confirmed = isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId);
    const dirty = hasAttendanceDrafts();
    const totalWorkers = state.data.workers.filter(function (w) { return w.active !== false; }).length;
    const logs = (state.data.teamLogs || []).filter(function (l) { return l.teamId === state.attendanceTeamId; }).slice(0, 5);
    const confirmBtn = confirmed && !dirty
      ? '<button class="btn confirmed" id="confirmTeam" type="button" disabled>✓ ยืนยันเช็กชื่อแล้ว</button>'
      : confirmed && dirty
        ? '<button class="btn amber" id="confirmTeam" type="button">บันทึกการแก้ไขเช็กชื่อ</button>'
        : '<button class="btn primary" id="confirmTeam" type="button">ยืนยันเช็กชื่อทีมนี้</button>';
    const confirmStatus = confirmed && !dirty
      ? '<div class="banner ok att-confirm-status"><span class="status approved">✓ ยืนยันเช็กชื่อทีมนี้แล้ว (' + roll.marked + " / " + roll.total + " คน)</span></div>"
      : confirmed && dirty
        ? '<div class="banner info att-confirm-status">มีการแก้ไขเช็กชื่อที่ยังไม่ได้บันทึก</div>'
        : "";

    const rows = visible.map(function (w) {
      const a = attViewOf(state.attendanceDate, w.id) || { status: "", otHours: 0, wage: 0 };
      const y = attOf(yesterday(), w.id);
      const wage = a.status ? workerWage(w, a.status, a.otHours).total : 0;
      const otHours = Number(a.otHours || 0);
      const yesterdayText = y ? statusLabel(y.status) + (y.otHours ? " · OT " + y.otHours + " ชม." : "") : "";
      const yesterdayHtml = y
        ? '<span class="yesterday has-note">เมื่อวาน: ' + yesterdayText + "</span>"
        : '<span class="yesterday is-empty">เมื่อวาน: ยังไม่มีบันทึก</span>';
      const rateLabel = w.dailyRate ? baht(w.dailyRate) : "งานเหมา";
      return '<article class="worker-row" data-worker="' + esc(w.id) + '">' +
        '<div class="worker-meta"><strong>' + esc(w.name) + "</strong>" +
        '<small class="worker-meta-full">' + esc(w.code) + " · " + esc(w.role) + " · " + rateLabel + "</small>" +
        '<small class="worker-meta-compact">' + esc(w.code) + " · " + rateLabel +
          (w.role ? '<span class="worker-role-mobile"> · ' + esc(w.role) + "</span>" : "") +
          (y ? ' · เมื่อวาน ' + statusLabel(y.status) : "") + "</small>" +
        yesterdayHtml + "</div>" +
        '<div class="worker-controls">' +
        '<div class="pills att-pills">' +
          '<button class="att-btn present' + (a.status === "present" ? " on" : "") + '" data-att="present" type="button"><span class="att-label-full">มา</span><span class="att-label-short">มา</span></button>' +
          '<button class="att-btn half' + (a.status === "half" ? " on" : "") + '" data-att="half" type="button"><span class="att-label-full">ครึ่งวัน</span><span class="att-label-short">ครึ่ง</span></button>' +
          '<button class="att-btn absent' + (a.status === "absent" ? " on" : "") + '" data-att="absent" type="button"><span class="att-label-full">ขาด</span><span class="att-label-short">ขาด</span></button>' +
        "</div>" +
        '<div class="pills ot-pills">' + [0, 1, 2, 3, 4].map(function (h) {
          return '<button class="ot-btn' + (a.status && otHours === h ? " on" : "") + '" data-ot="' + h + '" type="button">' + h + "</button>";
        }).join("") + '<span class="note">ชม.</span></div>' +
        '<label class="ot-mobile"><span class="sr-only">OT</span><select class="ot-select' + (a.status && otHours > 0 ? " on" : "") + '" data-ot-select aria-label="OT ของ ' + esc(w.name) + '">' +
          [0, 1, 2, 3, 4].map(function (h) {
            return '<option value="' + h + '"' + (otHours === h ? " selected" : "") + ">OT " + h + " ชม.</option>";
          }).join("") +
        "</select></label>" +
        (a.id ? '<button class="btn sm rose att-del" data-del-att="' + esc(a.id) + '" data-att-name="' + esc(w.name) + '" type="button" aria-label="ลบบันทึก">ลบ</button>' : "") +
        "</div>" +
        '<div class="wage-preview num">' + (w.dailyRate ? money(wage) : "งานเหมา") + "</div>" +
      "</article>";
    }).join("");

    return (
      '<section class="card"><div class="toolbar">' +
        '<div class="field"><label>ทีม</label><select id="attTeam">' +
          teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.attendanceTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label>วันที่</label><input id="attDate" type="date" value="' + esc(state.attendanceDate) + '"></div>' +
        '<div class="field" style="flex:1"><label>ค้นหาเพื่อติ๊กขาด / OT</label><input class="search" id="attSearch" placeholder="พิมพ์ชื่อหรือรหัสเพื่อติ๊กขาด / OT" value="' + esc(state.attendanceSearch) + '"></div>' +
      "</div>" +
      '<div class="actions" style="margin-top:12px">' +
        '<button class="btn emerald" id="markAllPresent" type="button">มาครบทั้งทีม (1 คลิก)</button>' +
        '<button class="btn" id="copyYesterday" type="button">คัดลอกจากเมื่อวาน</button>' +
        confirmBtn +
        '<label class="toggle"><input id="hideNormal" type="checkbox"' + (state.hideNormal ? " checked" : "") + "> ซ่อนคนมาปกติ (ดูเฉพาะคนยกเว้น)</label>" +
      "</div>" +
      '<p class="note" style="margin:10px 0 0">แสดงคนงานทั้งหมดในทีม ' + members.length + " คน จากกำลังคนทั้งโครงการ " + totalWorkers +
        " คน · ตัวเลือกซ่อนคนมาปกติปิดไว้เป็นค่าเริ่มต้น เพื่อให้เห็นทุกคนตอนติ๊กขาด</p></section>" +
      confirmStatus +
      '<section class="banner live-roll">' +
        '<div class="metric"><span>มา</span><b class="num">' + roll.present + "</b></div>" +
        '<div class="metric"><span>ขาด</span><b class="num">' + roll.absent + "</b></div>" +
        '<div class="metric"><span>ครึ่งวัน</span><b class="num">' + roll.half + "</b></div>" +
        '<div class="metric"><span>OT</span><b class="num">' + roll.ot + " ชม.</b></div>" +
        '<div class="metric"><span>ยอดค่าแรงวันนี้</span><b class="num">' + money(roll.wage) + "</b></div>" +
        '<div class="metric"><span>บันทึกแล้ว</span><b class="num">' + roll.marked + " / " + roll.total + "</b></div>" +
      "</section>" +
      '<section class="worker-list">' + (rows || '<div class="card empty">' + (members.length ? "ไม่พบคนงานตามคำค้น หรือถูกซ่อนด้วยตัวกรอง" : "ทีมนี้ยังไม่มีคนงาน เพิ่มคนงานได้ที่เมนูฐานข้อมูล") + "</div>") + "</section>" +
      '<section class="card"><div class="card-head"><h2>บันทึกผลงานรายวันของทีม</h2><span class="note">' + esc(team ? team.name : "") + "</span></div>" +
        '<div class="form-grid"><div class="field span-2"><label>สรุปผลงานวันนี้</label><textarea id="teamOutput" placeholder="เช่น เทพื้นชั้น 2 โซน A เสร็จ 80%"></textarea></div>' +
        '<div class="field span-2"><label>แนบรูปหน้างาน (สูงสุด 4 รูป)</label><input id="teamPhotos" type="file" accept="image/*" multiple></div></div>' +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveTeamLog" type="button">บันทึกผลงานทีม</button></div>' +
        '<div class="feed" style="margin-top:14px">' + (logs.length ? logs.map(function (l) {
          return '<div class="feed-item"><strong>' + esc(l.date) + "</strong><div>" + esc(l.output) + "</div>" + thumbsHtml(l.photos, "ผลงานทีม") +
            '<div class="row-actions"><button class="btn sm" data-edit-teamlog="' + esc(l.id) + '" type="button">แก้ไข</button>' +
            '<button class="btn sm rose" data-del-teamlog="' + esc(l.id) + '" type="button">ลบ</button></div></div>';
        }).join("") : '<div class="empty">ยังไม่มีบันทึกผลงานของทีมนี้</div>') + "</div></section>"
    );
  }

  function phaseAddHtml(siteId) {
    return '<div class="phase-add"><input id="newPhaseName" placeholder="เช่น งานกำแพงกันดิน" value="' + esc(state.newPhaseName) + '">' +
      '<button class="btn sm amber" id="addPhaseBtn" data-site="' + esc(siteId) + '" type="button">+ เพิ่มเฟสงานใหม่</button></div>';
  }

  function constructionHtml() {
    const sites = state.data.sites.filter(function (s) { return usesConstructionPhases(s.type); });
    if (!state.siteId && sites[0]) state.siteId = sites[0].id;
    const site = siteById(state.siteId) || sites[0];
    if (!site) return '<div class="card empty">ยังไม่มีไซต์ก่อสร้าง กดเพิ่มงานใหม่ได้ที่เมนูฐานข้อมูล</div>';
    const teams = state.data.teams.filter(function (t) { return t.siteId === site.id; });
    const phases = sitePhases(site);
    if (!state.progPhaseName || !phases.some(function (p) { return p.name === state.progPhaseName; })) {
      state.progPhaseName = phases[0] ? phases[0].name : "";
    }
    const selectedPhase = phases.find(function (p) { return p.name === state.progPhaseName; }) || phases[0] || { progress: 0 };
    const spent = state.data.attendance
      .filter(function (a) { return teams.some(function (t) { return t.id === a.teamId; }); })
      .reduce(function (s, a) { return s + (Number(a.wage) || 0); }, 0);
    const over = spent > site.budget;
    const logs = state.data.progressLogs.filter(function (l) { return l.siteId === site.id; });

    return (
      '<section class="site-cards">' + sites.map(function (s) {
        return '<button class="site-card' + (s.id === site.id ? " active" : "") + '" data-site="' + s.id + '" type="button"><strong>' +
          esc(s.name) + "</strong><small>" + esc(s.location) + " · " + (s.progress || 0) + "%</small></button>";
      }).join("") + "</section>" +
      '<div class="site-manage"><button class="btn sm" data-edit-site="' + esc(site.id) + '" type="button">แก้ไขงานนี้</button>' +
        '<button class="btn sm rose" data-del-site="' + esc(site.id) + '" type="button">ลบงานนี้</button></div>' +
      '<section class="grid two-col"><article class="card"><div class="card-head"><h2>ความคืบหน้ารายเฟส</h2><span class="status active">' + (site.progress || 0) + "%</span></div>" +
        phases.map(function (p) {
          return '<div class="phase"><span>' + esc(p.name) + '</span><div class="progress' + (p.progress >= 100 ? " ok" : "") + '"><span style="width:' + p.progress + '%"></span></div><span class="num">' + p.progress + "%</span>" +
            (isCustomPhase(p) ? '<button class="btn sm ghost" data-del-phase="' + esc(p.name) + '" type="button">ลบ</button>' : "<span></span>") +
            "</div>";
        }).join("") +
        phaseAddHtml(site.id) +
      '</article><article class="card"><div class="card-head"><h2>งบค่าแรงเทียบใช้จริง</h2></div>' +
        '<div class="table-wrap"><table><thead><tr><th>รายการ</th><th>จำนวน</th></tr></thead><tbody>' +
        "<tr><td>งบค่าแรง</td><td class='num'>" + baht(site.budget) + "</td></tr>" +
        "<tr><td>ใช้จริงสะสม</td><td class='num" + (over ? " over" : "") + "'>" + baht(spent) + (over ? " · เกินงบ" : "") + "</td></tr>" +
        "<tr><td>คงเหลือ</td><td class='num'>" + baht(site.budget - spent) + "</td></tr>" +
        "<tr><td>โฟร์แมน</td><td>" + esc(site.foreman) + "</td></tr>" +
        "<tr><td>กำหนดส่งมอบ</td><td>" + esc(site.dueDate || "-") + "</td></tr>" +
        "</tbody></table></div></article></section>" +
      '<section class="card"><div class="card-head"><h2>อัปเดตความคืบหน้ารายทีม</h2></div><div class="form-grid">' +
        '<div class="field"><label>ทีม</label><select id="progTeam">' + teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.progTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>เฟสงาน</label><select id="progPhase">' + phases.map(function (p) { return '<option value="' + esc(p.name) + '" data-progress="' + p.progress + '"' + (p.name === state.progPhaseName ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select>" +
          phaseAddHtml(site.id).replace('id="newPhaseName"', 'id="newPhaseNameInline"').replace('id="addPhaseBtn"', 'id="addPhaseBtnInline"') +
        "</div>" +
        '<div class="field"><label>ความคืบหน้าไซต์ (%)</label><input id="progPercent" type="range" min="0" max="100" value="' + (site.progress || 0) + '"><div class="num" id="progPercentLabel">' + (site.progress || 0) + "%</div></div>" +
        '<div class="field"><label>ความคืบหน้าเฟส (%)</label><input id="progPhasePercent" type="number" min="0" max="100" value="' + (selectedPhase.progress || 0) + '"></div>' +
        '<div class="field span-2"><label>สรุปงาน</label><textarea id="progNote" placeholder="สรุปสิ่งที่ทำวันนี้"></textarea></div>' +
        '<div class="field span-2"><label>รูปหน้างาน</label><input id="progPhotos" type="file" accept="image/*" multiple></div>' +
      '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveProgress" type="button">บันทึกความคืบหน้า</button></div></section>' +
      '<section class="card"><div class="card-head"><h2>บันทึกความคืบหน้าตามลำดับเวลา</h2></div><div class="feed">' +
        (logs.length ? logs.map(function (l) {
          const team = teamById(l.teamId);
          return '<div class="feed-item"><strong>' + esc(l.date) + " · " + esc(team ? team.name : "ทีม") + " · " + l.percent + "%</strong><div>" +
            esc(l.note) + "</div>" + thumbsHtml(l.photos, site.name) +
            '<div class="row-actions"><button class="btn sm" data-edit-progress="' + esc(l.id) + '" type="button">แก้ไข</button>' +
            '<button class="btn sm rose" data-del-progress="' + esc(l.id) + '" type="button">ลบ</button></div></div>';
        }).join("") : '<div class="empty">ยังไม่มีบันทึกความคืบหน้าของไซต์นี้</div>') +
      "</div></section>"
    );
  }

  function contractsHtml() {
    const sites = state.data.sites;
    const contracts = state.data.contracts.filter(function (c) {
      return !state.contractSiteId || c.siteId === state.contractSiteId;
    });
    if (!state.contractId && contracts[0]) state.contractId = contracts[0].id;
    const current = state.data.contracts.find(function (c) { return c.id === state.contractId; }) || contracts[0];
    const rows = contracts.map(function (c) {
      const team = teamById(c.teamId);
      const site = siteById(c.siteId);
      const retention = Math.round((Number(c.totalValue) || 0) * ((Number(c.retentionPct) || 5) / 100));
      const remain = (Number(c.totalValue) || 0) - (Number(c.paidAmount) || 0);
      return "<tr data-contract='" + c.id + "' style='cursor:pointer'><td><strong>" + esc(c.title) + "</strong><div class='note'>" +
        esc(site ? site.name : "") + "</div></td><td>" + esc(team ? team.name : "-") + "</td><td class='num'>" + baht(c.totalValue) +
        "</td><td class='num'>" + baht(retention) + "</td><td class='num'>" + baht(c.paidAmount) + "</td><td class='num'>" + baht(remain) +
        "</td><td>" + esc(c.dueDate || "-") + "</td><td><div class='progress'><span style='width:" + (c.progress || 0) + "%'></span></div><div class='note num'>" +
        (c.progress || 0) + "%</div></td><td><span class='status " + esc(c.status) + "'>" + statusLabel(c.status) +
        "</span></td><td><div class='row-actions'><button class='btn sm' data-edit-contract='" + esc(c.id) + "' type='button'>แก้ไข</button>" +
        "<button class='btn sm rose' data-del-contract='" + esc(c.id) + "' type='button'>ลบ</button></div></td></tr>";
    }).join("");

    let detail = '<div class="card empty">เลือกสัญญาจากตารางเพื่อดูงวดงาน</div>';
    if (current) {
      const milestones = state.data.milestones.filter(function (m) { return m.contractId === current.id; });
      const vos = state.data.variations.filter(function (v) { return v.contractId === current.id; });
      const logs = state.data.progressLogs.filter(function (l) { return l.contractId === current.id; });
      detail =
        '<section class="grid two-col"><article class="card"><div class="card-head"><h2>งวดงาน · ' + esc(current.title) + "</h2></div>" +
          milestones.map(function (m) {
            return '<div class="banner" style="margin-bottom:8px"><div style="flex:1"><strong>' + esc(m.name) + "</strong><div class='note num'>" +
              baht(m.amount) + " · ครบกำหนด " + esc(m.dueDate || "-") + "</div></div><span class='status " + esc(m.status) + "'>" +
              statusLabel(m.status) + '</span><div class="row-actions"><button class="btn sm" data-edit-ms="' + m.id + '" type="button">แก้ไข</button>' +
              '<button class="btn sm" data-toggle-ms="' + m.id + '" type="button">' +
              (m.status === "paid" ? "ยกเลิกการจ่าย" : "ทำเครื่องหมายว่าจ่ายแล้ว") + "</button>" +
              '<button class="btn sm rose" data-del-ms="' + m.id + '" type="button">ลบ</button></div></div>';
          }).join("") +
        '</article><article class="card"><div class="card-head"><h2>เพิ่มงาน Variation Order</h2></div><div class="form-grid">' +
          '<div class="field"><label>ประเภท</label><select id="voType"><option value="add">งานเพิ่ม</option><option value="reduce">งานลด</option><option value="fix">งานแก้ไข</option></select></div>' +
          '<div class="field"><label>จำนวนเงิน</label><input id="voAmount" type="number" min="0" value="0"></div>' +
          '<div class="field span-2"><label>ชื่องาน</label><input id="voTitle" placeholder="เช่น เพิ่มคานคอดิน"></div>' +
          '<div class="field span-2"><label>หมายเหตุ</label><input id="voNote" placeholder="เหตุผลหรือเลขที่แบบ"></div>' +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveVo" type="button">บันทึก VO</button></div>' +
        '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>วันที่</th><th>ประเภท</th><th>รายการ</th><th>จำนวน</th><th></th></tr></thead><tbody>' +
          (vos.length ? vos.map(function (v) {
            return "<tr><td>" + esc(v.date) + "</td><td>" + voTypeLabel(v.type) + "</td><td>" + esc(v.title) + "</td><td class='num'>" + baht(v.amount) +
              "</td><td><div class='row-actions'><button class='btn sm' data-edit-vo='" + esc(v.id) + "' type='button'>แก้ไข</button>" +
              "<button class='btn sm rose' data-del-vo='" + esc(v.id) + "' type='button'>ลบ</button></div></td></tr>";
          }).join("") : '<tr><td colspan="5" class="empty">ยังไม่มี VO</td></tr>') +
        "</tbody></table></div></article></section>" +
        '<section class="card"><div class="card-head"><h2>อัปเดตความคืบหน้างานเหมา</h2></div><div class="form-grid">' +
          '<div class="field"><label>ความคืบหน้า (%)</label><input id="cProg" type="number" min="0" max="100" value="' + (current.progress || 0) + '"></div>' +
          '<div class="field"><label>วันที่</label><input id="cDate" type="date" value="' + today() + '"></div>' +
          '<div class="field span-2"><label>สรุปงาน</label><textarea id="cNote"></textarea></div>' +
          '<div class="field span-2"><label>รูปหน้างาน</label><input id="cPhotos" type="file" accept="image/*" multiple></div>' +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveContractProgress" type="button">บันทึกความคืบหน้างานเหมา</button></div>' +
        '<div class="feed" style="margin-top:14px">' + (logs.length ? logs.map(function (l) {
          return '<div class="feed-item"><strong>' + esc(l.date) + " · " + l.percent + "%</strong><div>" + esc(l.note) + "</div>" + thumbsHtml(l.photos, current.title) +
            '<div class="row-actions"><button class="btn sm" data-edit-progress="' + esc(l.id) + '" type="button">แก้ไข</button>' +
            '<button class="btn sm rose" data-del-progress="' + esc(l.id) + '" type="button">ลบ</button></div></div>';
        }).join("") : '<div class="empty">ยังไม่มีบันทึกความคืบหน้าของสัญญานี้</div>') + "</div></section>";
    }

    return (
      '<section class="card"><div class="toolbar"><div class="field"><label>กรองตามไซต์</label><select id="contractSite"><option value="">ทุกไซต์</option>' +
        sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.contractSiteId ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") +
      '</select></div></div><div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>สัญญา</th><th>ทีมผู้รับเหมา</th><th>มูลค่า</th><th>ประกันผลงาน 5%</th><th>จ่ายแล้ว</th><th>คงเหลือ</th><th>กำหนดส่ง</th><th>ความคืบหน้า</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="10" class="empty">ไม่พบสัญญา</td></tr>') +
      "</tbody></table></div></section>" + detail
    );
  }

  function monthEndIso(ym) {
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(5, 7));
    const last = new Date(y, m, 0).getDate();
    return ym + "-" + String(last).padStart(2, "0");
  }

  function currentPayPeriodKey() {
    if (state.payPeriod) return state.payPeriod;
    return Number(today().slice(8, 10)) <= 15 ? "r1" : "r2";
  }

  function payPeriodRange() {
    const ym = today().slice(0, 7);
    const key = currentPayPeriodKey();
    if (key === "r1") return { start: ym + "-01", end: ym + "-15", label: "รอบ 1 (วันที่ 1–15)" };
    if (key === "r2") return { start: ym + "-16", end: monthEndIso(ym), label: "รอบ 2 (วันที่ 16–สิ้นเดือน)" };
    if (key === "month") return { start: ym + "-01", end: monthEndIso(ym), label: "ทั้งเดือน" };
    const start = state.payStart || (ym + "-01");
    const end = state.payEnd || today();
    return { start: start, end: end, label: "กำหนดเอง " + start + " ถึง " + end };
  }

  function bonusesInRange(workerId, start, end) {
    return (state.data.bonuses || []).filter(function (b) {
      return (!workerId || b.workerId === workerId) && b.date >= start && b.date <= end;
    });
  }

  function bonusSum(workerId, start, end) {
    return bonusesInRange(workerId, start, end).reduce(function (s, b) { return s + (Number(b.amount) || 0); }, 0);
  }

  function advancesInRange(workerId, start, end) {
    return (state.data.advances || []).filter(function (a) {
      const day = String(a.createdAt || "").slice(0, 10);
      return a.workerId === workerId && (a.status === "approved" || a.status === "deducted" || a.status === "pending") && day >= start && day <= end;
    }).reduce(function (s, a) { return s + (Number(a.amount) || 0); }, 0);
  }

  function workerPeriodPay(worker, start, end) {
    return API.workerPayrollView(state.data, worker, start, end);
  }

  function earnedThisPeriod(workerId) {
    const worker = workerById(workerId);
    if (!worker) return 0;
    const range = payPeriodRange();
    const pay = workerPeriodPay(worker, range.start, range.end);
    return (pay.unpaid && pay.unpaid.wage + pay.unpaid.bonus) || 0;
  }

  function advancedThisPeriod(workerId) {
    const worker = workerById(workerId);
    if (!worker) return 0;
    const range = payPeriodRange();
    const pay = workerPeriodPay(worker, range.start, range.end);
    return (pay.unpaid && pay.unpaid.advanced) || 0;
  }

  function payrollToolbar() {
    return '<section class="card"><div class="subtabs">' +
      [["summary", "สรุปจ่ายค่าแรง"], ["advances", "เบิกเงินรายคน"], ["bonuses", "เงินเพิ่มพิเศษ"], ["history", "ประวัติจ่ายค่าแรง"]].map(function (t) {
        return '<button class="btn sm' + (state.payrollTab === t[0] ? " on" : "") + '" data-pay-tab="' + t[0] + '" type="button">' + t[1] + "</button>";
      }).join("") +
      "</div></section>";
  }

  function payablePayrollRows() {
    const range = payPeriodRange();
    return (state.data.workers || []).filter(function (w) {
      if (w.active === false) return false;
      if (state.payTeamId && w.teamId !== state.payTeamId) return false;
      return true;
    }).map(function (w) {
      return { worker: w, team: teamById(w.teamId), pay: workerPeriodPay(w, range.start, range.end) };
    }).filter(function (row) { return row.pay.remain > 0; });
  }

  function accountName(id) {
    const acc = (state.data.accounts || []).find(function (a) { return a.id === id; });
    return acc ? acc.name : (id || "—");
  }

  function payrollSummaryHtml() {
    const range = payPeriodRange();
    const workers = (state.data.workers || []).filter(function (w) {
      if (w.active === false) return false;
      if (state.payTeamId && w.teamId !== state.payTeamId) return false;
      return true;
    });
    const rows = workers.map(function (w) {
      return { worker: w, team: teamById(w.teamId), pay: workerPeriodPay(w, range.start, range.end) };
    });
    const totals = rows.reduce(function (acc, row) {
      acc.base += row.pay.base;
      acc.otHours += row.pay.otHours;
      acc.otPay += row.pay.otPay;
      acc.bonus += row.pay.bonus;
      acc.advanced += row.pay.advanced;
      acc.net += row.pay.net;
      acc.paidNet += row.pay.paidNet;
      acc.remain += row.pay.remain;
      if (row.pay.remain > 0) acc.payableRemain += row.pay.remain;
      return acc;
    }, { base: 0, otHours: 0, otPay: 0, bonus: 0, advanced: 0, net: 0, paidNet: 0, remain: 0, payableRemain: 0 });
    const payable = rows.filter(function (r) { return r.pay.remain > 0; });
    const maxBar = Math.max.apply(null, rows.map(function (r) { return r.pay.base + r.pay.otPay + r.pay.bonus; }).concat([1]));
    const bars = rows.filter(function (r) { return r.pay.base + r.pay.otPay + r.pay.bonus > 0; }).slice(0, 24).map(function (r) {
      const total = r.pay.base + r.pay.otPay + r.pay.bonus;
      const scale = Math.round((total / maxBar) * 100);
      const b = total ? Math.round((r.pay.base / total) * 100) : 0;
      const o = total ? Math.round((r.pay.otPay / total) * 100) : 0;
      const n = Math.max(0, 100 - b - o);
      return '<div class="pay-bar-row"><span>' + esc(r.worker.name) + '</span><div class="pay-stack" style="width:' + scale + '%">' +
        '<i class="pay-base" style="width:' + b + '%"></i><i class="pay-ot" style="width:' + o + '%"></i><i class="pay-bonus" style="width:' + n + '%"></i>' +
        "</div><b class='num'>" + money(total) + "</b></div>";
    }).join("");

    return (
      '<section class="card"><div class="toolbar payroll-filters">' +
        '<div class="field"><label>ทีม</label><select id="payTeam"><option value="">ทุกทีม</option>' +
          state.data.teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.payTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label>รอบจ่าย</label><select id="payPeriod">' +
          [["r1", "รอบ 1 · วันที่ 1–15"], ["r2", "รอบ 2 · วันที่ 16–สิ้นเดือน"], ["month", "ทั้งเดือน"], ["custom", "กำหนดช่วงเอง"]].map(function (p) {
            return '<option value="' + p[0] + '"' + (currentPayPeriodKey() === p[0] ? " selected" : "") + ">" + p[1] + "</option>";
          }).join("") +
        "</select></div>" +
        (currentPayPeriodKey() === "custom"
          ? '<div class="field"><label>จากวันที่</label><input id="payStart" type="date" value="' + esc(range.start) + '"></div>' +
            '<div class="field"><label>ถึงวันที่</label><input id="payEnd" type="date" value="' + esc(range.end) + '"></div>'
          : "") +
        '<button class="btn sm" data-go="setup" data-setup-tab="wages" data-focus="otSettingsCard" type="button">แก้เรทในหน้าฐานข้อมูล</button>' +
      '</div><p class="note" style="margin:10px 0 0">' + esc(range.label) + " · " + esc(range.start) + " ถึง " + esc(range.end) + "</p></section>" +
      '<section class="grid kpi-grid">' +
        kpiCard("ค่าแรงปกติ + OT", money(totals.base + totals.otPay), "OT " + totals.otHours + " ชม. · " + money(totals.otPay), "amber", "wallet") +
        kpiCard("เงินเพิ่มพิเศษรวม", money(totals.bonus), rows.filter(function (r) { return r.pay.bonus > 0; }).length + " คนได้รับเงินเพิ่ม", "emerald", "plus") +
        kpiCard("หักเงินเบิกรายคน", money(totals.advanced), "รวมรายการรออนุมัติ อนุมัติแล้ว และหักแล้ว", "rose", "minus") +
        kpiCard("ยอดสุทธิต้องจ่าย", money(totals.payableRemain), "คงเหลือที่ต้องจ่ายจริง · จ่ายแล้ว " + money(totals.paidNet), "navy", "sum") +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>จ่ายค่าแรง / ปิดยอด</h2><span class="note">ใช้ได้แม้ยังไม่ถึงรอบบิล เช่น งานเสร็จก่อนกำหนด</span></div>' +
        '<p class="note">ยอดที่กดจ่ายที่นี่คือเงินคงเหลือหลังหักเบิก และจะถูกบันทึกเป็นรายจ่ายในหน้ารายรับ–รายจ่าย คู่กับรายการเบิกรายคนที่จ่ายไปแล้ว</p>' +
        '<div class="payroll-actions" style="margin-top:10px">' +
          '<button class="btn finance-new-btn" id="payAllPayroll" type="button"' + (payable.length ? "" : " disabled") + ">จ่ายทั้งหมด / ปิดยอดทั้งหมด (" + payable.length + " คน · " + money(payable.reduce(function (s, r) { return s + r.pay.remain; }, 0)) + ")</button>" +
          '<button class="btn sm" data-pay-tab="history" type="button">ดูประวัติจ่ายค่าแรง</button>' +
        "</div></section>" +
      '<section class="card"><div class="card-head"><h2>สัดส่วนค่าแรงปกติ · OT · เงินเพิ่ม</h2><span class="note">แท่งสีตามคนงาน</span></div>' +
        '<div class="pay-legend"><span><i class="pay-base"></i>ค่าแรงปกติ</span><span><i class="pay-ot"></i>OT</span><span><i class="pay-bonus"></i>เงินเพิ่ม</span></div>' +
        '<div class="pay-bars">' + (bars || '<div class="empty">ยังไม่มียอดค่าแรงในช่วงนี้</div>') + "</div></section>" +
      '<section class="card"><div class="card-head"><h2>สรุปรายคน</h2><span class="note num">' + rows.length + " คน</span></div>" +
        '<div class="table-wrap payroll-table-desktop"><table class="compact payroll-table"><thead><tr><th>คนงาน</th><th>ทีม</th><th class="num">วันมา</th><th class="num">ค่าแรงปกติ</th><th class="num">OT (ชม.)</th><th>สูตร OT ที่ใช้</th><th class="num">ค่า OT</th><th class="num">เงินเพิ่ม</th><th class="num">หักเบิก</th><th class="num">จ่ายสุทธิ</th><th class="num">จ่ายแล้ว</th><th class="num">คงเหลือ</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
          (rows.length ? rows.map(function (r) {
            return "<tr><td><strong>" + esc(r.worker.name) + "</strong><div class='note'>" + esc(r.worker.code) + "</div></td><td>" +
              esc(r.team ? r.team.name : "—") + "</td><td class='num'>" + r.pay.days + "</td><td class='num'>" + money(r.pay.base) +
              "</td><td class='num'>" + r.pay.otHours + "</td><td>" + esc(r.pay.ruleLabel) + "</td><td class='num'>" + money(r.pay.otPay) +
              "</td><td class='num'>" + money(r.pay.bonus) + "</td><td class='num'>" + money(r.pay.advanced) +
              "</td><td class='num'><strong>" + money(r.pay.net) + "</strong></td><td class='num'>" + money(r.pay.paidNet) +
              "</td><td class='num'><strong>" + money(r.pay.remain) + "</strong></td><td><span class='status " + (r.pay.remain > 0 ? "pending" : "approved") + "'>" +
              esc(r.pay.status) + "</span></td><td>" +
              (r.pay.remain > 0 ? '<button class="btn sm emerald" data-pay-worker="' + esc(r.worker.id) + '" type="button">จ่ายค่าแรง</button>' : "—") +
              "</td></tr>";
          }).join("") : '<tr><td colspan="14" class="empty">ไม่พบคนงานตามตัวกรอง</td></tr>') +
        "</tbody></table></div>" +
        '<div class="payroll-people-mobile">' +
          (rows.length ? rows.map(function (r) {
            return '<article class="advance-card payroll-person-row"><div class="advance-card-top"><div class="advance-who"><strong>' +
              esc(r.worker.name) + '</strong><span class="note">' + esc(r.worker.code) + " · " + esc(r.team ? r.team.name : "—") +
              " · มา " + r.pay.days + " วัน</span></div><span class='status " + (r.pay.remain > 0 ? "pending" : "approved") + "'>" +
              esc(r.pay.status) + "</span></div><div class='advance-card-bottom'><b class='num'>" + money(r.pay.remain) +
              "</b><div class='actions'>" +
              (r.pay.remain > 0 ? '<button class="btn sm emerald" data-pay-worker="' + esc(r.worker.id) + '" type="button">จ่ายค่าแรง</button>' : "") +
              "</div></div></article>";
          }).join("") : '<div class="empty">ไม่พบคนงานตามตัวกรอง</div>') +
        "</div></section>"
    );
  }

  function advancesHtml() {
    const q = state.advanceWorkerQuery.trim().toLowerCase();
    const picks = state.data.workers.filter(function (w) {
      if (w.active === false) return false;
      if (state.advanceTeamId && w.teamId !== state.advanceTeamId) return false;
      if (!q) return true;
      return (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) >= 0;
    });
    const recentIds = [];
    (state.data.advances || []).forEach(function (a) {
      if (recentIds.indexOf(a.workerId) < 0) recentIds.push(a.workerId);
    });
    const recent = recentIds.slice(0, 8).map(workerById).filter(Boolean);
    const selected = workerById(state.advanceWorkerId);
    const earned = selected ? earnedThisPeriod(selected.id) : 0;
    const advanced = selected ? advancedThisPeriod(selected.id) : 0;
    const remain = earned - advanced;
    const over = selected && state.advanceAmount > remain;
    const listQ = String(state.advanceListQuery || "").trim().toLowerCase();
    const filtered = state.data.advances.filter(function (a) {
      if (state.advanceFilter !== "all" && a.status !== state.advanceFilter) return false;
      if (state.advanceTeamId) {
        const w = workerById(a.workerId);
        if (!(w && w.teamId === state.advanceTeamId)) return false;
      }
      if (!listQ) return true;
      return advanceListHaystack(a).indexOf(listQ) >= 0;
    });

    return (
      '<section class="grid advances-layout"><article class="card"><div class="card-head"><h2>บันทึกเบิกเงินรายคน</h2></div>' +
        '<div class="toolbar">' +
          '<div class="field"><label>ทีม</label><select id="advTeam"><option value="">ทุกทีม</option>' +
            state.data.teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.advanceTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field" style="flex:1"><label>ค้นหาคนงานจากชื่อ รหัส หรือตำแหน่ง</label><input id="advSearch" class="search" placeholder="เช่น วิชัย หรือ W-002" value="' + esc(state.advanceWorkerQuery) + '"></div>' +
        "</div>" +
        (recent.length ? '<div class="quick-amounts" style="margin-top:10px">' + recent.map(function (w) {
          return '<button class="chip' + (w.id === state.advanceWorkerId ? " on" : "") + '" data-pick-worker="' + w.id + '" type="button">' + esc(w.name) + "</button>";
        }).join("") + "</div>" : "") +
        '<div class="worker-pick" style="margin-top:8px">' + (picks.length ? picks.map(function (w) {
          return '<button type="button" data-pick-worker="' + w.id + '" class="' + (w.id === state.advanceWorkerId ? "on" : "") + '"><strong>' +
            esc(w.name) + "</strong> · " + esc(w.code) + " · " + esc(w.role) + "</button>";
        }).join("") : '<div class="empty">ไม่พบคนงานตามตัวกรอง</div>') + "</div>" +
        (selected ? '<div class="banner ' + (over ? "warn" : "ok") + '" style="margin-top:12px"><div><strong>' + esc(selected.name) +
          "</strong><div>รายได้รอบนี้ (ค่าแรงปกติ + OT + เงินเพิ่ม) " + money(earned) + " − เบิกไปแล้ว " + money(advanced) + " = คงเหลือเบิกได้สูงสุด <b class='num'>" + money(remain) +
          "</b></div></div>" + (over ? '<span class="status rejected">เกินวงเงิน</span>' : '<span class="status approved">อยู่ในวงเงิน</span>') + "</div>"
          : '<div class="banner info" style="margin-top:12px">เลือกคนงานก่อน จึงจะตรวจวงเงินเบิกได้</div>') +
        (over ? '<div class="banner warn" style="margin-top:8px">ยอดที่กรอกเกินวงเงินคงเหลือ กรุณาลดจำนวนหรือใส่หมายเหตุอนุมัติเกินวงเงิน</div>' : "") +
        '<div class="form-grid" style="margin-top:12px">' +
          '<div class="field"><label>ประเภทการเบิก</label><select id="advType"><option value="wage"' + (state.advanceType === "wage" ? " selected" : "") +
            '>เบิกล่วงหน้าค่าแรง</option><option value="contract"' + (state.advanceType === "contract" ? " selected" : "") +
            '>เบิกงวดงานเหมา</option><option value="emergency"' + (state.advanceType === "emergency" ? " selected" : "") + ">เบิกฉุกเฉิน</option></select></div>" +
          '<div class="field"><label>จำนวนเงิน</label><input id="advAmount" type="number" min="0" value="' + esc(state.advanceAmount) + '"></div>' +
          '<div class="field span-2"><label>จำนวนด่วน</label><div class="quick-amounts">' +
            [300, 500, 1000, 2000].map(function (n) {
              return '<button class="chip' + (Number(state.advanceAmount) === n ? " on" : "") + '" data-amount="' + n + '" type="button">฿' + n.toLocaleString("th-TH") + "</button>";
            }).join("") +
          "</div></div>" +
          '<div class="field span-2"><label>หมายเหตุ</label><input id="advNote" value="' + esc(state.advanceNote) + '" placeholder="เหตุผลการเบิก"></div>' +
          (over ? '<div class="field span-2"><label>หมายเหตุอนุมัติเกินวงเงิน</label><input id="advOverride" value="' + esc(state.advanceOverride) + '" placeholder="เจ้าของงานอนุมัติให้เบิกเกินได้เมื่อมีเหตุผล"></div>' : "") +
          '<div class="field span-2"><label>แนบสลิป / ใบเสร็จ</label><input id="advSlip" type="file" accept="image/*"></div>' +
        "</div>" +
        (state.advanceSlip ? '<div class="thumbs"><button type="button" data-lightbox="' + esc(state.advanceSlip) + '" data-title="สลิป"><img src="' + esc(state.advanceSlip) + '" alt="สลิป"></button></div>' : "") +
        '<div class="save-bar"><button class="btn finance-new-btn" id="saveAdvance" type="button">ส่งคำขอเบิก</button></div>' +
      '</article><article class="card advance-queue-card"><div class="card-head"><h2>รายการเบิกล่าสุด / คิวอนุมัติ</h2><button class="btn emerald sm" id="approveAll" type="button">อนุมัติทั้งหมดที่รอ</button></div>' +
        '<div class="filter-pills">' +
          [["all", "ทั้งหมด"], ["pending", "รออนุมัติ"], ["approved", "อนุมัติแล้ว"], ["deducted", "หักรอบจ่ายแล้ว"], ["rejected", "ไม่อนุมัติ"]].map(function (f) {
            return '<button class="chip filter-pill' + (state.advanceFilter === f[0] ? " on" : "") + '" data-filter="' + f[0] + '" type="button">' + f[1] + "</button>";
          }).join("") +
        "</div>" +
        '<input id="advListSearch" class="search advance-list-search" placeholder="ค้นหาชื่อ/รหัสคนงาน..." value="' + esc(state.advanceListQuery || "") + '">' +
        '<div class="advance-list">' +
          (filtered.length ? filtered.map(function (a) {
            const w = workerById(a.workerId);
            const meta = [w ? w.code : "", advanceDateLabel(a), advanceTypeLabel(a.type), a.note || ""].filter(Boolean).join(" · ");
            return '<article class="advance-card"><div class="advance-card-top"><div class="advance-who"><strong>' + esc(w ? w.name : a.workerId) +
              '</strong><span class="note">' + esc(meta) +
              "</span></div><span class='status " + esc(a.status) + "'>" + statusLabel(a.status) +
              "</span></div><div class='advance-card-bottom'><b class='num'>" + baht(a.amount) + "</b><div class='actions'>" +
              (a.slipPhoto ? '<button class="btn sm" data-lightbox="' + esc(a.slipPhoto) + '" data-title="สลิป" type="button">ดูสลิป</button>' : "") +
              (a.status === "pending" ? '<button class="btn sm emerald" data-adv="' + a.id + '" data-status="approved" type="button">อนุมัติ</button><button class="btn sm rose" data-adv="' + a.id + '" data-status="rejected" type="button">ไม่อนุมัติ</button>' : "") +
              (a.status === "approved" ? '<button class="btn sm" data-adv="' + a.id + '" data-status="deducted" type="button">หักรอบจ่ายแล้ว</button>' : "") +
              '<button class="btn sm" data-edit-adv="' + esc(a.id) + '" type="button">แก้ไข</button>' +
              '<button class="btn sm rose" data-del-adv="' + esc(a.id) + '" type="button">ลบ</button>' +
              "</div></div></article>";
          }).join("") : '<div class="empty">ไม่มีรายการในตัวกรองนี้</div>') +
        "</div></article></section>"
    );
  }

  function bonusDraftStats(visible) {
    let filled = 0;
    let sum = 0;
    Object.keys(state.bonusDrafts || {}).forEach(function (id) {
      const amount = Number(state.bonusDrafts[id]);
      if (amount > 0) {
        filled += 1;
        sum += amount;
      }
    });
    return { shown: visible.length, filled: filled, sum: sum };
  }

  function bonusesHtml() {
    if (!state.bonusDate) state.bonusDate = today();
    const range = payPeriodRange();
    const q = state.bonusQuery.trim().toLowerCase();
    const visible = (state.data.workers || []).filter(function (w) {
      if (w.active === false) return false;
      if (state.bonusTeamId && w.teamId !== state.bonusTeamId) return false;
      if (q && (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    const stats = bonusDraftStats(visible);
    const periodBonuses = bonusesInRange("", range.start, range.end);
    const byCat = {};
    MockData.bonusCategories.forEach(function (c) { byCat[c.id] = 0; });
    periodBonuses.forEach(function (b) { byCat[b.category] = (byCat[b.category] || 0) + (Number(b.amount) || 0); });
    const catTotal = Object.keys(byCat).reduce(function (s, k) { return s + byCat[k]; }, 0) || 1;
    const catBars = MockData.bonusCategories.map(function (c) {
      const pct = Math.round((byCat[c.id] / catTotal) * 100);
      return '<div class="pay-bar-row"><span>' + esc(c.label) + '</span><div class="pay-stack"><i class="pay-bonus" style="width:' + pct + '%"></i></div><b class="num">' + money(byCat[c.id]) + "</b></div>";
    }).join("");

    return (
      '<section class="card"><div class="bonus-toolbar">' +
        '<div class="field"><label>กรองตามทีม</label><select id="bonusTeam"><option value="">ทุกทีม</option>' +
          state.data.teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.bonusTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label>ค้นหาชื่อ / รหัส</label><input id="bonusQuery" class="search" placeholder="ชื่อหรือรหัสคนงาน" value="' + esc(state.bonusQuery) + '"></div>' +
        '<div class="field"><label>ประเภทเงินเพิ่ม</label><select id="bonusCategory">' +
          MockData.bonusCategories.map(function (c) { return '<option value="' + c.id + '"' + (c.id === state.bonusCategory ? " selected" : "") + ">" + esc(c.label) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label>เหตุผล / งานที่ทำ (ใช้ร่วมกัน)</label><input id="bonusReason" value="' + esc(state.bonusReason) + '" placeholder="เช่น ปิดงานโซน A ก่อนกำหนด"></div>' +
        '<div class="field"><label>วันที่</label><input id="bonusDate" type="date" value="' + esc(state.bonusDate) + '"></div>' +
      "</div></section>" +
      '<section class="card"><div class="card-head"><h2>กรอกเงินเพิ่มรายคน</h2><span class="note">เว้นว่างเพื่อข้ามคนนั้น</span></div>' +
        '<div class="bonus-summary" id="bonusSummary">แสดง ' + stats.shown + " คน · กรอกยอดแล้ว " + stats.filled + " คน (รวม " + money(stats.sum) + ")</div>" +
        '<div class="save-bar bonus-save-bar">' +
          '<button class="btn" id="clearBonusDrafts" type="button">ล้างยอดที่กรอก</button>' +
          '<button class="btn finance-new-btn" id="saveBonuses" type="button">บันทึกเงินเพิ่ม (' + stats.filled + " คน · " + money(stats.sum) + ")</button>" +
        "</div>" +
        '<div class="bonus-list" style="margin-top:12px">' + (visible.length ? visible.map(function (w) {
          const team = teamById(w.teamId);
          const existing = bonusSum(w.id, range.start, range.end);
          const draft = state.bonusDrafts[w.id] != null ? state.bonusDrafts[w.id] : "";
          return '<div class="bonus-row"><div class="bonus-who"><strong>' + esc(w.name) + "</strong><small>" + esc(w.code) + " · " + esc(team ? team.name : "—") +
            '</small></div><input class="control bonus-amount" data-bonus-worker="' + esc(w.id) + '" type="number" min="0" inputmode="decimal" placeholder="บาท" value="' + esc(draft) + '">' +
            '<span class="note bonus-old">เดิม ' + money(existing) + "</span></div>";
        }).join("") : '<div class="empty">ไม่พบคนงานตามตัวกรอง</div>') + "</div>" +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>สัดส่วนเงินเพิ่มตามประเภท</h2></div><div class="pay-bars">' + catBars + "</div></section>" +
      '<section class="card"><div class="card-head"><h2>รายการเงินเพิ่มพิเศษรอบนี้</h2><span class="note num">' + periodBonuses.length + " รายการ</span></div>" +
        '<div class="table-wrap bonus-period-desktop"><table class="compact"><thead><tr><th>วันที่</th><th>คนงาน</th><th>ประเภท</th><th>เหตุผล</th><th>จำนวน</th><th></th></tr></thead><tbody>' +
          (periodBonuses.length ? periodBonuses.map(function (b) {
            const w = workerById(b.workerId);
            return "<tr><td>" + esc(b.date) + "</td><td>" + esc(w ? w.name : b.workerId) + "</td><td>" + esc(MockData.bonusCategoryLabel(b.category)) +
              "</td><td>" + esc(b.reason || "—") + "</td><td class='num'>" + money(b.amount) +
              "</td><td><div class='row-actions'><button class='btn sm' data-edit-bonus='" + esc(b.id) + "' type='button'>แก้ไข</button>" +
              "<button class='btn sm rose' data-del-bonus='" + esc(b.id) + "' type='button'>ลบ</button></div></td></tr>";
          }).join("") : '<tr><td colspan="6" class="empty">ยังไม่มีเงินเพิ่มในรอบนี้</td></tr>') +
        "</tbody></table></div>" +
        '<div class="bonus-period-mobile">' +
          (periodBonuses.length ? periodBonuses.map(function (b) {
            const w = workerById(b.workerId);
            return '<article class="advance-card"><div class="advance-card-top"><div class="advance-who"><strong>' +
              esc(w ? w.name : b.workerId) + '</strong><span class="note">' + esc(w ? w.code : "") + " · " + esc(b.date) +
              " · " + esc(MockData.bonusCategoryLabel(b.category)) + (b.reason ? " · " + esc(b.reason) : "") +
              "</span></div></div><div class='advance-card-bottom'><b class='num'>" + money(b.amount) +
              "</b><div class='actions'><button class='btn sm' data-edit-bonus='" + esc(b.id) + "' type='button'>แก้ไข</button>" +
              "<button class='btn sm rose' data-del-bonus='" + esc(b.id) + "' type='button'>ลบ</button></div></div></article>";
          }).join("") : '<div class="empty">ยังไม่มีเงินเพิ่มในรอบนี้</div>') +
        "</div></section>"
    );
  }

  function payrollHistoryHtml() {
    const rows = (state.data.payrollPayouts || []).slice();
    return (
      '<section class="card"><div class="card-head"><h2>ประวัติจ่ายค่าแรง</h2><span class="note num">' + rows.length + " รายการ</span></div>" +
        '<p class="note">รายการที่ยกเลิกจะไม่ถูกนับเป็นยอดจ่ายแล้ว และยอดรอจ่ายของคนงานจะกลับมาในช่วงวันที่เดิม</p>' +
        '<div class="advance-list" style="margin-top:12px">' +
          (rows.length ? rows.map(function (p) {
            const people = (p.items || []).map(function (item) { return item.workerName || item.workerId; }).join(", ");
            return '<article class="advance-card payroll-history-card"><div class="advance-card-top"><div class="advance-who"><strong>' +
              esc(p.paidAt) + "</strong><span class='note'>" +
              esc(p.periodStart) + " ถึง " + esc(p.periodEnd) + " · " + esc(accountName(p.accountId)) +
              " · " + (p.workerCount || (p.items || []).length) + " คน · " + esc(people || "—") +
              (p.note ? " · " + esc(p.note) : "") +
              "</span></div><span class='status " + (p.status === "voided" ? "rejected" : "approved") + "'>" +
              (p.status === "voided" ? "ยกเลิกแล้ว" : "จ่ายแล้ว") +
              "</span></div><div class='advance-card-bottom'><b class='num'>" + money(p.totalAmount) +
              "</b><div class='actions'>" +
              (p.slipPhoto ? '<button class="btn sm" data-lightbox="' + esc(p.slipPhoto) + '" data-title="สลิปจ่ายค่าแรง" type="button">ดูสลิป</button>' : "") +
              (p.status !== "voided" ? '<button class="btn sm rose" data-void-payout="' + esc(p.id) + '" type="button">ยกเลิกการจ่าย</button>' : "") +
              "</div></div></article>";
          }).join("") : '<div class="empty">ยังไม่มีประวัติจ่ายค่าแรง</div>') +
        "</div></section>"
    );
  }

  function payrollHtml() {
    if (!state.payrollTab) state.payrollTab = "summary";
    let body = payrollSummaryHtml();
    if (state.payrollTab === "advances") body = advancesHtml();
    if (state.payrollTab === "bonuses") body = bonusesHtml();
    if (state.payrollTab === "history") body = payrollHistoryHtml();
    return payrollToolbar() + body;
  }

  function financeRows() {
    return (state.data.transactions || []).filter(function (t) {
      if (t.source === "auto_wage" || t.source === "auto_bonus" || t.refType === "wage" || t.refType === "bonus") return false;
      if (!state.finIncludeAuto && t.source && t.source !== "manual") return false;
      if (state.finSite && t.siteId !== state.finSite) return false;
      if (state.finMonth && String(t.date || "").slice(0, 7) !== state.finMonth) return false;
      return true;
    });
  }

  function txStatusLabel(tx) {
    if (tx.status === "pending") return tx.type === "income" ? "รอรับเงิน" : "รอจ่าย";
    return tx.type === "income" ? "รับเงินแล้ว" : "จ่ายแล้ว";
  }

  function txSourceLabel(source) {
    return ({
      manual: "บันทึกเอง",
      auto_wage: "ดึงจากเช็กชื่อ",
      auto_advance: "ดึงจากเบิกรายคน",
      auto_bonus: "ดึงจากเงินเพิ่มพิเศษ",
      auto_payroll: "ดึงจากจ่ายค่าแรง",
      auto_milestone: "ดึงจากงวดงานเหมา",
      auto_variation: "ดึงจากงานเพิ่ม/ลด"
    })[source] || source || "บันทึกเอง";
  }

  function isManualTx(tx) {
    return !tx || !tx.source || tx.source === "manual";
  }

  function txById(id) {
    return (state.data.transactions || []).find(function (t) { return t.id === id; });
  }

  function categoryNameOptions(type, selected, includeHidden) {
    return (state.data.categories || [])
      .filter(function (c) { return (!type || c.type === type) && (includeHidden || c.active !== false); })
      .map(function (c) {
        return '<option value="' + esc(c.name) + '"' + (c.name === selected ? " selected" : "") + ">" + esc(c.name) + "</option>";
      }).join("");
  }

  function accountTypeLabel(type) {
    return ({ bank: "โอนบัญชี", cash: "เงินสด", promptpay: "พร้อมเพย์", cheque: "เช็ค" })[type] || type || "-";
  }

  function financeAccountOptions(selected) {
    return (state.data.accounts || [])
      .filter(function (a) { return a.active !== false || a.id === selected; })
      .map(function (a) {
        return '<option value="' + esc(a.id) + '"' + (a.id === selected ? " selected" : "") + ">" + esc(a.name) + "</option>";
      }).join("");
  }

  function monthOptions() {
    const months = {};
    (state.data.transactions || []).forEach(function (t) {
      if (t.date) months[String(t.date).slice(0, 7)] = true;
    });
    return Object.keys(months).sort().reverse();
  }

  function financeToolbar() {
    return '<section class="card"><div class="subtabs finance-tabs">' +
      '<div class="finance-tab-actions">' +
        [["overview", "ภาพรวม"], ["ledger", "รายการทั้งหมด"], ["categories", "หมวดหมู่"]].map(function (t) {
          return '<button class="btn sm' + (state.financeTab === t[0] ? " on" : "") + '" data-fin-tab="' + t[0] + '" type="button">' + t[1] + "</button>";
        }).join("") +
        '<button class="btn sm" id="exportFinanceCsv" type="button">ส่งออก CSV</button>' +
        '<button class="btn sm" id="syncAutoTx" type="button">ดึงยอดซ้ำจากงานเดิม</button>' +
      "</div>" +
      '<button class="btn finance-new-btn' + (state.financeTab === "new" ? " on" : "") + '" data-fin-tab="new" type="button">+ บันทึกใหม่</button>' +
      "</div></section>";
  }

  function financeShareLabel(share) {
    const pct = Math.round((Number(share) || 0) * 1000) / 10;
    return pct.toLocaleString("th-TH", { maximumFractionDigits: 1 }) + "%";
  }

  function financeShareBar(share, tone) {
    const pct = Math.max(0, Math.min(100, (Number(share) || 0) * 100));
    return '<div class="fin-share"><div class="progress' + (tone === "income" ? " ok" : "") + '"><span style="width:' + pct + '%"></span></div><span class="num">' + financeShareLabel(share) + "</span></div>";
  }

  function financeCategoryKey(type, name) {
    return String(type || "") + ":" + String(name || "");
  }

  function financeCategoryTableHtml(breakdown, tone) {
    const amountClass = tone === "income" ? "amount-in" : "amount-out";
    if (!breakdown.categories.length) {
      return '<div class="empty">ยังไม่มี' + (tone === "income" ? "รายรับ" : "รายจ่าย") + "ตามหมวดในช่วงนี้</div>";
    }
    return '<div class="fin-cat-list"><div class="fin-cat-line fin-cat-head"><span>หมวดหมู่</span><span>จำนวนรายการ</span><span>ยอดรวม</span><span>สัดส่วน</span><span></span></div>' +
      breakdown.categories.map(function (cat) {
        const key = financeCategoryKey(tone, cat.name);
        const open = Boolean(state.finCatOpen && state.finCatOpen[key]);
        const items = open ? cat.items.map(function (t) {
          return '<div class="fin-cat-item"><span>' + esc(t.date || "") + " · " + esc(t.title || t.category || "") +
            (t.counterparty ? " · " + esc(t.counterparty) : "") + '</span><b class="num ' + amountClass + '">' +
            (tone === "income" ? "+" : "-") + baht(t.amount) + "</b></div>";
        }).join("") : "";
        return '<div class="fin-cat-line fin-cat-row' + (open ? " open" : "") + '">' +
          '<button class="fin-cat-name" type="button" data-fin-cat-toggle="' + esc(tone) + '" data-fin-cat-name="' + esc(cat.name) + '">' +
            esc(cat.name) + "</button>" +
          '<span class="num fin-cat-count">' + cat.count + " รายการ</span>" +
          '<b class="num ' + amountClass + '">' + baht(cat.amount) + "</b>" +
          financeShareBar(cat.share, tone) +
          '<button class="btn sm" type="button" data-fin-cat-open="' + esc(tone) + '" data-fin-cat-name="' + esc(cat.name) + '">ดูรายการ</button>' +
          "</div>" +
          (open ? '<div class="fin-cat-detail">' + (items || '<div class="note">ไม่มีรายการในหมวดนี้</div>') + "</div>" : "");
      }).join("") +
      '<div class="fin-cat-line fin-cat-total"><span>รวม' + (tone === "income" ? "รายรับ" : "รายจ่าย") + '</span><span class="num fin-cat-count">' +
        breakdown.count + ' รายการ</span><b class="num ' + amountClass + '">' + baht(breakdown.total) + '</b><span class="num">100%</span><span></span></div></div>';
  }

  function financeCategoryBreakdownHtml(rows) {
    const income = API.financeCategoryBreakdown(rows, "income");
    const expense = API.financeCategoryBreakdown(rows, "expense");
    return (
      '<section class="card" id="finCategoryBreakdown"><div class="card-head"><h2>สรุปรายรับ-รายจ่ายตามหมวดหมู่</h2>' +
        '<span class="note">กดชื่อหมวดเพื่อดูรายการ หรือกดดูรายการเพื่อกรองในแท็บรายการทั้งหมด</span></div>' +
        '<div class="fin-cat-grid">' +
          '<article class="fin-cat-panel"><h3>รายรับตามหมวดหมู่</h3>' + financeCategoryTableHtml(income, "income") + "</article>" +
          '<article class="fin-cat-panel"><h3>รายจ่ายตามหมวดหมู่</h3>' + financeCategoryTableHtml(expense, "expense") + "</article>" +
        "</div>" +
        '<div class="subtotal-bar fin-cat-net"><span>รายรับรวม <b class="amount-in num">' + baht(income.total) + "</b></span>" +
          '<span>รายจ่ายรวม <b class="amount-out num">' + baht(expense.total) + "</b></span>" +
          '<span>สุทธิ <b class="num">' + baht(income.total - expense.total) + "</b></span></div>" +
      "</section>"
    );
  }

  function financeExpenseLegendHtml(breakdown) {
    if (!breakdown.categories.length) return '<div class="empty">ยังไม่มีรายจ่ายตามหมวด</div>';
    return '<div class="fin-donut-legend">' + breakdown.categories.map(function (cat, index) {
      return '<button class="fin-donut-legend-row" type="button" data-fin-cat-open="expense" data-fin-cat-name="' + esc(cat.name) + '">' +
        '<i style="background:' + financeDonutColor(index) + '"></i>' +
        '<span class="fin-donut-legend-name">' + esc(cat.name) + "</span>" +
        '<span class="num amount-out">' + baht(cat.amount) + "</span>" +
        '<span class="num note">' + financeShareLabel(cat.share) + "</span></button>";
    }).join("") + "</div>";
  }

  function financeDonutColor(index) {
    const colors = ["#E11D48", "#1A73E8", "#0F766E", "#F59E0B", "#0369A1", "#BE123C", "#6366F1", "#4D7C0F"];
    return colors[index % colors.length];
  }

  function financeOverviewHtml() {
    const rows = financeRows();
    const income = rows.filter(function (t) { return t.type === "income" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    const expense = rows.filter(function (t) { return t.type === "expense" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    const pending = rows.filter(function (t) { return t.status === "pending"; });
    const pendingSum = pending.reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    const expenseBreakdown = API.financeCategoryBreakdown(rows, "expense");
    const accounts = state.data.accounts || [];
    const accountRows = accounts.map(function (acc) {
      const inn = rows.filter(function (t) { return t.accountId === acc.id && t.type === "income" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
      const out = rows.filter(function (t) { return t.accountId === acc.id && t.type === "expense" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
      return "<tr><td>" + esc(acc.name) + "</td><td class='num amount-in'>" + baht(inn) + "</td><td class='num amount-out'>" + baht(out) +
        "</td><td class='num'>" + baht((Number(acc.openingBalance) || 0) + inn - out) + "</td></tr>";
    }).join("");

    return (
      '<section class="card"><div class="finance-toolbar">' +
        '<select class="control" id="finSite"><option value="">ไซต์งานทั้งหมด</option>' +
          state.data.sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.finSite ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") +
        "</select>" +
        '<select class="control" id="finMonth"><option value="">ช่วงเดือนทั้งหมด</option>' +
          monthOptions().map(function (m) { return '<option value="' + m + '"' + (m === state.finMonth ? " selected" : "") + ">" + m + "</option>"; }).join("") +
        "</select>" +
        '<label class="toggle"><input id="finIncludeAuto" type="checkbox"' + (state.finIncludeAuto ? " checked" : "") + "> รวมรายการที่ดึงอัตโนมัติ (จ่ายค่าแรง/เบิก/งวดงาน)</label>" +
        '<button class="btn sm" id="resetFinFilter" type="button">รีเซ็ตตัวกรอง</button>' +
        '<button class="btn sm" id="exportFinanceCsv2" type="button">ส่งออก CSV</button>' +
      "</div></section>" +
      '<section class="grid kpi-grid">' +
        kpiCard("รายรับจริง (รับเงินแล้ว)", baht(income), rows.filter(function (t) { return t.type === "income" && t.status !== "pending"; }).length + " รายการ", "emerald", "in") +
        kpiCard("รายจ่ายจริง (จ่ายแล้ว)", baht(expense), rows.filter(function (t) { return t.type === "expense" && t.status !== "pending"; }).length + " รายการ", "amber", "out") +
        kpiCard("คงเหลือสุทธิ (กำไรเงินสด)", baht(income - expense), "รายรับจริง − รายจ่ายจริง", "navy", "wallet") +
        kpiCard("รายการรอดำเนินการ (รอรับ / รอจ่าย)", pending.length + " · " + baht(pendingSum), "ยังไม่ตัดยอดเงินสด", "rose", "alert") +
      "</section>" +
      '<section class="card"><p class="note">รายจ่ายค่าแรงนับเฉพาะเงินที่จ่ายออกจริง คือเงินเบิกรายคน และยอดจ่ายค่าแรงสุทธิหลังหักเบิก ค่าแรงจากเช็กชื่อและเงินเพิ่มพิเศษยังไม่ถูกนับจนกว่าจะกดจ่ายค่าแรง</p></section>' +
      financeCategoryBreakdownHtml(rows) +
      '<section class="grid two-col">' +
        '<article class="card"><div class="card-head"><h2>รายรับ vs รายจ่าย รายเดือน</h2></div><div class="chart-box"><canvas id="finMonthBars"></canvas></div></article>' +
        '<article class="card"><div class="card-head"><h2>สัดส่วนรายจ่ายตามหมวด</h2></div><div class="fin-donut-layout"><div class="chart-box sm"><canvas id="finExpenseDonut"></canvas></div>' +
          financeExpenseLegendHtml(expenseBreakdown) + "</div></article>" +
      "</section>" +
      '<section class="grid two-col">' +
        '<article class="card"><div class="card-head"><h2>กระแสเงินสดสุทธิรายไซต์</h2></div><div class="chart-box"><canvas id="finSiteBars"></canvas></div></article>' +
        '<article class="card"><div class="card-head"><h2>สรุปยอดบัญชี</h2><button class="btn sm" data-go="setup" data-setup-tab="financeLists" data-focus="financeListsCard" type="button">จัดการในฐานข้อมูล</button></div><div class="table-wrap"><table class="compact"><thead><tr><th>บัญชี</th><th class="num">เงินเข้า</th><th class="num">เงินออก</th><th class="num">คงเหลือ</th></tr></thead><tbody>' +
          (accountRows || '<tr><td colspan="4" class="empty">ยังไม่มีบัญชี</td></tr>') +
        "</tbody></table></div></article>" +
      "</section>"
    );
  }

  function financeLedgerHtml() {
    const cats = {};
    (state.data.categories || []).forEach(function (c) { cats[c.name] = true; });
    (state.data.transactions || []).forEach(function (t) { if (t.category) cats[t.category] = true; });
    const rows = API.sortFinanceLedgerRows(financeRows().filter(function (t) {
      if (state.finType !== "all" && t.type !== state.finType) return false;
      if (state.finCategory && t.category !== state.finCategory) return false;
      const q = state.finQuery.trim().toLowerCase();
      if (q && (t.title + " " + t.counterparty + " " + t.category + " " + t.note).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }), state.data.transactions);
    const inn = rows.filter(function (t) { return t.type === "income"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    const out = rows.filter(function (t) { return t.type === "expense"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
    return (
      '<section class="card"><div class="ledger-filters">' +
        '<div class="seg" id="finTypeSeg">' +
          [["all", "ทั้งหมด"], ["income", "รายรับ"], ["expense", "รายจ่าย"]].map(function (t) {
            return '<button type="button" data-fin-type="' + t[0] + '" class="' + (state.finType === t[0] ? "on" : "") + '">' + t[1] + "</button>";
          }).join("") +
        "</div>" +
        '<select class="control" id="finCategory"><option value="">ทุกหมวดหมู่</option>' +
          Object.keys(cats).map(function (name) { return '<option value="' + esc(name) + '"' + (name === state.finCategory ? " selected" : "") + ">" + esc(name) + "</option>"; }).join("") +
        "</select>" +
        '<input class="control" id="finQuery" placeholder="ค้นหารายการ คู่ค้า หรือหมายเหตุ" value="' + esc(state.finQuery) + '">' +
      "</div>" +
      '<div class="subtotal-bar"><span>รายรับ <b class="amount-in num">' + baht(inn) + "</b></span><span>รายจ่าย <b class='amount-out num'>" + baht(out) +
        "</b></span><span>สุทธิ <b class='num'>" + baht(inn - out) + "</b></span></div>" +
      '<p class="note finance-edit-note">รายการที่บันทึกเองแก้ไขและลบได้ ส่วนรายการที่ดึงอัตโนมัติให้แก้ที่งานต้นทาง เช่น จ่ายค่าแรง เบิกรายคน หรืองวดงาน</p>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="compact"><thead><tr><th>วันที่</th><th>ไซต์งาน</th><th>รายการ / คู่ค้า</th><th>หมวดหมู่</th><th>ที่มา</th><th>บัญชี</th><th>สลิป</th><th>สถานะ</th><th class="num">จำนวนเงิน</th><th></th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (t) {
          const site = siteById(t.siteId);
          const acc = (state.data.accounts || []).find(function (a) { return a.id === t.accountId; });
          return "<tr><td>" + esc(t.date) + "</td><td>" + esc(site ? site.name : "-") + "</td><td><strong>" + esc(t.title) + "</strong><div class='note'>" +
            esc(t.counterparty || t.note || "") + "</div></td><td>" + esc(t.category) + "</td><td>" + esc(txSourceLabel(t.source)) +
            "</td><td>" + esc(acc ? acc.name : "-") + "</td><td>" +
            (t.slipUrl ? '<button class="btn sm" data-lightbox="' + esc(t.slipUrl) + '" data-title="สลิป" type="button">ดูสลิป</button>' : "-") +
            "</td><td><span class='status " + (t.status === "pending" ? (t.type === "income" ? "pending-in" : "pending-out") : (t.type === "income" ? "received" : "paid-out")) + "'>" +
            txStatusLabel(t) + "</span></td><td class='num " + (t.type === "income" ? "amount-in" : "amount-out") + "'>" +
            (t.type === "income" ? "+" : "-") + baht(t.amount) + "</td><td><div class='actions'>" +
            (t.status === "pending" ? '<button class="btn sm emerald" data-settle-tx="' + t.id + '" type="button">ตัดยอดแล้ว</button>' : "") +
            (isManualTx(t) ? '<button class="btn sm" data-edit-tx="' + t.id + '" type="button">แก้ไข</button>' : '<span class="ledger-source-lock" title="รายการนี้ดึงจากงานต้นทาง">ผูกต้นทาง</span>') +
            (isManualTx(t) ? '<button class="btn sm rose" data-del-tx="' + t.id + '" type="button">ลบ</button>' : "") +
            "</div></td></tr>";
        }).join("") : '<tr><td colspan="10" class="empty">ไม่พบรายการตามตัวกรอง</td></tr>') +
      "</tbody></table></div></section>"
    );
  }

  function financeFormHtml() {
    const type = state.finFormType;
    return (
      '<section class="card"><div class="card-head"><h2>บันทึกรายรับ–รายจ่ายใหม่</h2></div>' +
        '<div class="actions" style="margin-bottom:12px">' +
          '<div class="seg"><button type="button" data-form-type="expense" class="' + (type === "expense" ? "on" : "") + '">รายจ่าย (-)</button>' +
          '<button type="button" data-form-type="income" class="' + (type === "income" ? "on" : "") + '">รายรับ (+)</button></div>' +
          '<div class="seg"><button type="button" data-form-status="settled" class="' + (state.finFormStatus === "settled" ? "on" : "") + '">' +
            (type === "income" ? "รับเงินแล้ว" : "จ่ายเงินแล้ว") + "</button>" +
          '<button type="button" data-form-status="pending" class="' + (state.finFormStatus === "pending" ? "on" : "") + '">ตั้งเบิก/วางบิล</button></div>' +
        "</div>" +
        '<div class="form-grid">' +
          '<div class="field"><label>ไซต์งาน</label><select id="txSite"><option value="">ไม่ระบุไซต์</option>' +
            state.data.sites.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + "</option>"; }).join("") + "</select></div>" +
          '<div class="field"><label>หมวดหมู่</label><select id="txCategory">' + categoryNameOptions(type, "", false) + "</select>" +
            '<div class="quick-cat" style="margin-top:8px"><input id="quickCatName" placeholder="ชื่อหมวดใหม่" value="' + esc(state.quickCatName) + '">' +
            '<button class="btn sm" id="quickAddCat" type="button">+ เพิ่มหมวดด่วน</button></div></div>' +
          '<div class="field"><label>บัญชี / ช่องทางจ่าย</label><select id="txAccount">' +
            financeAccountOptions("") + "</select></div>" +
          '<div class="field"><label>ชื่อรายการ *</label><input id="txTitle" placeholder="เช่น ซื้อปูนซีเมนต์"></div>' +
          '<div class="field"><label>จำนวนเงิน (บาท) *</label><input id="txAmount" type="number" min="0" value="0"></div>' +
          '<div class="field"><label>วันที่รายการ</label><input id="txDate" type="date" value="' + today() + '"></div>' +
          '<div class="field"><label>ลูกค้า/ร้านค้า</label><input id="txParty" placeholder="ชื่อลูกค้าหรือร้านค้า"></div>' +
          '<div class="field"><label>หมายเหตุ / เลขที่บิล</label><input id="txNote"></div>' +
          '<div class="field span-2"><label>สลิป / ใบเสร็จ</label><input id="txSlip" type="file" accept="image/*"></div>' +
        "</div>" +
        (state.finSlip ? '<div class="thumbs"><button type="button" data-lightbox="' + esc(state.finSlip) + '" data-title="สลิป"><img src="' + esc(state.finSlip) + '" alt="สลิป"></button></div>' : "") +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveTx" type="button">บันทึกรายการ</button></div>' +
      "</section>"
    );
  }

  function financeEditHtml() {
    const draft = state.finEditDraft;
    if (!draft) return "";
    const type = draft.type === "income" ? "income" : "expense";
    const slipSrc = draft.clearSlip ? "" : (draft.slipPhoto || draft.slipUrl || "");
    return (
      '<div class="actions" style="margin-bottom:12px">' +
        '<div class="seg"><button type="button" data-edit-type="expense" class="' + (type === "expense" ? "on" : "") + '">รายจ่าย (-)</button>' +
        '<button type="button" data-edit-type="income" class="' + (type === "income" ? "on" : "") + '">รายรับ (+)</button></div>' +
        '<div class="seg"><button type="button" data-edit-status="settled" class="' + (draft.status !== "pending" ? "on" : "") + '">' +
          (type === "income" ? "รับเงินแล้ว" : "จ่ายเงินแล้ว") + "</button>" +
        '<button type="button" data-edit-status="pending" class="' + (draft.status === "pending" ? "on" : "") + '">ตั้งเบิก/วางบิล</button></div>' +
      "</div>" +
      '<div class="form-grid">' +
        '<div class="field"><label>ไซต์งาน</label><select id="editTxSite"><option value="">ไม่ระบุไซต์</option>' +
          state.data.sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === draft.siteId ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>หมวดหมู่</label><select id="editTxCategory">' + categoryNameOptions(type, draft.category, true) + "</select></div>" +
        '<div class="field"><label>บัญชี / ช่องทางจ่าย</label><select id="editTxAccount">' +
          financeAccountOptions(draft.accountId) + "</select></div>" +
        '<div class="field"><label>ชื่อรายการ *</label><input id="editTxTitle" value="' + esc(draft.title || "") + '" placeholder="เช่น ซื้อปูนซีเมนต์"></div>' +
        '<div class="field"><label>จำนวนเงิน (บาท) *</label><input id="editTxAmount" type="number" min="0" value="' + esc(draft.amount) + '"></div>' +
        '<div class="field"><label>วันที่รายการ</label><input id="editTxDate" type="date" value="' + esc(draft.date || today()) + '"></div>' +
        '<div class="field"><label>ลูกค้า/ร้านค้า</label><input id="editTxParty" value="' + esc(draft.counterparty || "") + '" placeholder="ชื่อลูกค้าหรือร้านค้า"></div>' +
        '<div class="field"><label>หมายเหตุ / เลขที่บิล</label><input id="editTxNote" value="' + esc(draft.note || "") + '"></div>' +
        '<div class="field span-2"><label>สลิป / ใบเสร็จ</label><input id="editTxSlip" type="file" accept="image/*"></div>' +
      "</div>" +
      (slipSrc ? '<div class="thumbs"><button type="button" data-lightbox="' + esc(slipSrc) + '" data-title="สลิป"><img src="' + esc(slipSrc) + '" alt="สลิป"></button></div>' +
        '<div class="actions" style="margin-top:8px"><button class="btn sm" id="clearEditTxSlip" type="button">ลบสลิป</button></div>' : "") +
      '<div class="actions" style="margin-top:12px">' +
        '<button class="btn primary" id="saveEditTx" type="button">บันทึกการแก้ไข</button>' +
        '<button class="btn" id="cancelEditTx" type="button">ยกเลิก</button>' +
      "</div>"
    );
  }

  function readFinanceEditForm() {
    const draft = state.finEditDraft || {};
    return {
      id: state.finEditId,
      date: ($("editTxDate") && $("editTxDate").value) || draft.date || today(),
      siteId: $("editTxSite") ? $("editTxSite").value : (draft.siteId || ""),
      type: draft.type === "income" ? "income" : "expense",
      category: $("editTxCategory") ? $("editTxCategory").value : (draft.category || ""),
      title: $("editTxTitle") ? $("editTxTitle").value.trim() : String(draft.title || "").trim(),
      counterparty: $("editTxParty") ? $("editTxParty").value.trim() : String(draft.counterparty || "").trim(),
      accountId: $("editTxAccount") ? $("editTxAccount").value : (draft.accountId || "ACC-01"),
      amount: $("editTxAmount") ? Number($("editTxAmount").value) || 0 : Number(draft.amount) || 0,
      status: draft.status === "pending" ? "pending" : "settled",
      note: $("editTxNote") ? $("editTxNote").value.trim() : String(draft.note || "").trim(),
      slipUrl: draft.clearSlip ? "" : (draft.slipUrl || ""),
      slipPhoto: draft.slipPhoto || "",
      clearSlip: Boolean(draft.clearSlip)
    };
  }

  function syncFinanceEditDraftFromForm() {
    if (!state.finEditDraft || !$("editTxTitle")) return;
    const next = readFinanceEditForm();
    state.finEditDraft = Object.assign({}, state.finEditDraft, next);
  }

  function renderFinanceEditModal() {
    const body = $("financeEditBody");
    if (!body) return;
    body.innerHTML = financeEditHtml();
    bindFinanceEditForm();
  }

  function openFinanceEdit(id) {
    const tx = txById(id);
    if (!tx) return toast("ไม่พบรายการ", true, true);
    if (!isManualTx(tx)) return toast("แก้ไขได้เฉพาะรายการที่บันทึกเอง", true, true);
    state.finEditId = tx.id;
    state.finEditDraft = {
      id: tx.id,
      date: tx.date || today(),
      siteId: tx.siteId || "",
      type: tx.type === "income" ? "income" : "expense",
      category: tx.category || "",
      title: tx.title || "",
      counterparty: tx.counterparty || "",
      accountId: tx.accountId || "ACC-01",
      amount: Number(tx.amount) || 0,
      status: tx.status === "pending" ? "pending" : "settled",
      note: tx.note || "",
      slipUrl: tx.slipUrl || "",
      slipPhoto: "",
      clearSlip: false
    };
    renderFinanceEditModal();
    $("financeEditModal").classList.add("open");
  }

  function closeFinanceEdit() {
    if ($("financeEditModal")) $("financeEditModal").classList.remove("open");
    state.finEditId = "";
    state.finEditDraft = null;
    if ($("financeEditBody")) $("financeEditBody").innerHTML = "";
  }

  function openFinanceDelete(id) {
    const tx = txById(id);
    if (!tx) return toast("ไม่พบรายการ", true, true);
    if (!isManualTx(tx)) return toast("ลบได้เฉพาะรายการที่บันทึกเอง", true, true);
    const copy = API.financeDeleteConfirm ? API.financeDeleteConfirm(tx) : {
      title: "ยืนยันการลบรายการ",
      body: "ต้องการลบ \"" + (tx.title || "รายการนี้") + "\" หรือไม่",
      confirmLabel: "ยืนยันลบ",
      cancelLabel: "ยกเลิก"
    };
    state.finDeleteId = tx.id;
    if ($("financeDeleteTitle")) $("financeDeleteTitle").textContent = copy.title;
    if ($("financeDeleteBody")) $("financeDeleteBody").textContent = copy.body;
    if ($("confirmFinanceDeleteBtn")) $("confirmFinanceDeleteBtn").textContent = copy.confirmLabel;
    if ($("cancelFinanceDeleteBtn")) $("cancelFinanceDeleteBtn").textContent = copy.cancelLabel;
    $("financeDeleteModal").classList.add("open");
  }

  function closeFinanceDelete() {
    if ($("financeDeleteModal")) $("financeDeleteModal").classList.remove("open");
    state.finDeleteId = "";
  }

  function confirmFinanceDelete() {
    const id = state.finDeleteId;
    const tx = txById(id);
    if (!id || !tx) {
      closeFinanceDelete();
      return toast("ไม่พบรายการ", true, true);
    }
    const btn = $("confirmFinanceDeleteBtn");
    runSave(btn, function () {
      return API.mutate("deleteTransaction", { id: id });
    }, "บันทึกสำเร็จ ✓ ลบ " + (tx.title || "รายการ") + " แล้ว", function (result) {
      state.data = result.data;
      closeFinanceDelete();
      state.preserveScroll = true;
      render();
    }).catch(function () {});
  }

  function bindFinanceEditForm() {
    const body = $("financeEditBody");
    if (!body) return;
    body.querySelectorAll("[data-edit-type]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        syncFinanceEditDraftFromForm();
        const nextType = btn.getAttribute("data-edit-type") === "income" ? "income" : "expense";
        state.finEditDraft.type = nextType;
        const cats = (state.data.categories || []).filter(function (c) { return c.type === nextType; });
        if (!cats.some(function (c) { return c.name === state.finEditDraft.category; })) {
          state.finEditDraft.category = cats[0] ? cats[0].name : "";
        }
        renderFinanceEditModal();
      });
    });
    body.querySelectorAll("[data-edit-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        syncFinanceEditDraftFromForm();
        state.finEditDraft.status = btn.getAttribute("data-edit-status") === "pending" ? "pending" : "settled";
        renderFinanceEditModal();
      });
    });
    body.querySelectorAll("[data-lightbox]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        openLightbox(btn.getAttribute("data-lightbox"), btn.getAttribute("data-title"));
      });
    });
    if ($("editTxSlip")) $("editTxSlip").addEventListener("change", async function () {
      try {
        syncFinanceEditDraftFromForm();
        const photos = await readPhotos(this);
        state.finEditDraft.slipPhoto = photos[0] || "";
        state.finEditDraft.clearSlip = false;
        renderFinanceEditModal();
      } catch (err) { toast("บันทึกไม่สำเร็จ: " + err.message, true, true); }
    });
    if ($("clearEditTxSlip")) $("clearEditTxSlip").addEventListener("click", function () {
      syncFinanceEditDraftFromForm();
      state.finEditDraft.slipPhoto = "";
      state.finEditDraft.slipUrl = "";
      state.finEditDraft.clearSlip = true;
      renderFinanceEditModal();
    });
    if ($("cancelEditTx")) $("cancelEditTx").addEventListener("click", closeFinanceEdit);
    if ($("saveEditTx")) $("saveEditTx").addEventListener("click", function () {
      const payload = readFinanceEditForm();
      if (!payload.title) return toast("กรุณาใส่ชื่อรายการ", true, true);
      if (!(payload.amount > 0)) return toast("กรุณาใส่จำนวนเงิน", true, true);
      const mutatePayload = {
        id: payload.id,
        date: payload.date,
        siteId: payload.siteId,
        type: payload.type,
        category: payload.category,
        title: payload.title,
        counterparty: payload.counterparty,
        accountId: payload.accountId,
        amount: payload.amount,
        status: payload.status,
        note: payload.note
      };
      if (payload.clearSlip) mutatePayload.clearSlip = true;
      else if (payload.slipPhoto) mutatePayload.slipPhoto = payload.slipPhoto;
      else mutatePayload.slipUrl = payload.slipUrl;
      runSave(this, function () {
        return API.mutate("updateTransaction", mutatePayload);
      }, "บันทึกสำเร็จ ✓ แก้ไข " + payload.title + " " + baht(payload.amount), function (result) {
        state.data = result.data;
        closeFinanceEdit();
        state.financeTab = "ledger";
        state.preserveScroll = true;
        render();
      }).catch(function () {});
    });
  }

  function financeCategoriesHtml() {
    const rows = (state.data.categories || []).slice().sort(function (a, b) {
      if (a.type !== b.type) return a.type === "expense" ? -1 : 1;
      return (a.sortOrder || 0) - (b.sortOrder || 0);
    });
    return (
      '<section class="card"><div class="card-head"><h2>หมวดหมู่รายรับ–รายจ่าย</h2>' +
        '<button class="btn sm" data-go="setup" data-setup-tab="financeLists" data-focus="financeListsCard" type="button">จัดการในฐานข้อมูล</button></div>' +
        '<p class="note">เพิ่ม แก้ไขชื่อ หรือลบบัญชีและหมวดหมู่ได้ที่หน้าฐานข้อมูล แท็บ บัญชีและหมวดหมู่</p></section>' +
      '<section class="card"><div class="card-head"><h2>รายการหมวดหมู่</h2></div><div class="table-wrap"><table class="compact"><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ประเภท</th><th>ใช้แล้ว</th><th>ชนิด</th><th>สถานะ</th></tr></thead><tbody>' +
        rows.map(function (c) {
          const used = (state.data.transactions || []).filter(function (t) { return t.category === c.name; }).length;
          return "<tr><td>" + esc(c.id) + "</td><td>" + esc(c.name) + "</td><td>" + (c.type === "income" ? "รายรับ" : "รายจ่าย") +
            "</td><td class='num'>" + used + "</td><td>" + (c.isSystem ? "เริ่มต้น" : "กำหนดเอง") +
            "</td><td>" + (c.active === false ? "ซ่อนไว้" : "เปิดใช้") + "</td></tr>";
        }).join("") +
      "</tbody></table></div></section>"
    );
  }

  function setupFinanceListsHtml() {
    const edit = state.finManageEdit || null;
    const accounts = (state.data.accounts || []).slice();
    const categories = (state.data.categories || []).slice().sort(function (a, b) {
      if (a.type !== b.type) return a.type === "expense" ? -1 : 1;
      return (a.sortOrder || 0) - (b.sortOrder || 0);
    });
    return (
      '<section class="card" id="financeListsCard"><div class="card-head"><h2>บัญชี</h2><span class="note">ใช้ในรายรับ–รายจ่ายและหน้าจ่ายค่าแรง</span></div>' +
        '<div class="form-grid">' +
          '<div class="field span-2"><label>ชื่อบัญชี</label><input id="manageAccName" value="' + esc(edit && edit.kind === "account" ? edit.name : "") + '" placeholder="เช่น บัญชีกรุงเทพ"></div>' +
          '<div class="field"><label>ประเภท</label><select id="manageAccType">' +
            [["bank", "โอนบัญชี"], ["cash", "เงินสด"], ["promptpay", "พร้อมเพย์"], ["cheque", "เช็ค"]].map(function (opt) {
              const selected = edit && edit.kind === "account" ? edit.type === opt[0] : opt[0] === "bank";
              return '<option value="' + opt[0] + '"' + (selected ? " selected" : "") + ">" + opt[1] + "</option>";
            }).join("") +
          "</select></div>" +
          '<div class="field"><label>ยอดยกมา</label><input id="manageAccOpen" type="number" value="' + esc(edit && edit.kind === "account" ? edit.openingBalance : 0) + '"></div>' +
        "</div>" +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveManageAccount" type="button">' +
          (edit && edit.kind === "account" ? "บันทึกการแก้ไขบัญชี" : "+ เพิ่มบัญชี") + "</button>" +
          (edit && edit.kind === "account" ? '<button class="btn" id="cancelManageEdit" type="button">ยกเลิกแก้ไข</button>' : "") +
        "</div>" +
        '<div class="table-wrap setup-list-wrap" style="margin-top:14px"><table class="compact setup-list-table"><thead><tr><th>บัญชี</th><th>ประเภท</th><th>ยอดยกมา</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
        (accounts.length ? accounts.map(function (a) {
          return "<tr><td>" + esc(a.name) + "</td><td>" + esc(accountTypeLabel(a.type)) + "</td><td class='num'>" + baht(a.openingBalance) + "</td><td>" + (a.active === false ? "ซ่อนไว้" : "เปิดใช้") +
            "</td><td><div class='actions'><button class='btn sm' data-edit-acc='" + esc(a.id) + "' type='button'>แก้ไข</button>" +
            "<button class='btn sm rose' data-del-acc='" + esc(a.id) + "' type='button'>ลบ</button></div></td></tr>";
        }).join("") : '<tr><td colspan="5" class="empty">ยังไม่มีบัญชี</td></tr>') +
        "</tbody></table></div></section>" +
      '<section class="card" id="financeCategoriesCard"><div class="card-head"><h2>หมวดหมู่รายรับ–รายจ่าย</h2><span class="note">เปลี่ยนชื่อแล้วรายการเก่ายังตามชื่อใหม่</span></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>ฝั่ง</label><select id="manageCatType"><option value="expense"' + (!(edit && edit.kind === "category") || edit.type !== "income" ? " selected" : "") +
            '>ฝั่งรายจ่าย</option><option value="income"' + (edit && edit.kind === "category" && edit.type === "income" ? " selected" : "") + ">ฝั่งรายรับ</option></select></div>" +
          '<div class="field"><label>ชื่อหมวดหมู่</label><input id="manageCatName" value="' + esc(edit && edit.kind === "category" ? edit.name : "") + '" placeholder="เช่น ค่าน้ำมันเครื่องจักร"></div>' +
        "</div>" +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveManageCategory" type="button">' +
          (edit && edit.kind === "category" ? "บันทึกการแก้ไขหมวดหมู่" : "+ เพิ่มหมวดหมู่") + "</button>" +
          (edit && edit.kind === "category" ? '<button class="btn" id="cancelManageEdit" type="button">ยกเลิกแก้ไข</button>' : "") +
        "</div>" +
        '<div class="table-wrap setup-list-wrap" style="margin-top:14px"><table class="compact setup-list-table"><thead><tr><th>หมวดหมู่</th><th>ฝั่ง</th><th>ใช้แล้ว</th><th>ชนิด</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
        (categories.length ? categories.map(function (c) {
          const used = (state.data.transactions || []).filter(function (t) { return t.category === c.name; }).length;
          return "<tr><td>" + esc(c.name) + "</td><td>" + (c.type === "income" ? "รายรับ" : "รายจ่าย") + "</td><td class='num'>" + used +
            "</td><td>" + (c.isSystem ? "เริ่มต้น" : "กำหนดเอง") + "</td><td>" + (c.active === false ? "ซ่อนไว้" : "เปิดใช้") +
            "</td><td><div class='actions'><button class='btn sm' data-edit-cat='" + esc(c.id) + "' type='button'>แก้ไข</button>" +
            '<button class="btn sm" data-toggle-cat="' + esc(c.id) + '" type="button">' + (c.active === false ? "เปิดใช้" : "ซ่อน") + "</button>" +
            (!c.isSystem ? "<button class='btn sm rose' data-del-cat='" + esc(c.id) + "' type='button'>ลบ</button>" : "") +
            "</div></td></tr>";
        }).join("") : '<tr><td colspan="6" class="empty">ยังไม่มีหมวดหมู่</td></tr>') +
        "</tbody></table></div></section>"
    );
  }

  function openFinanceManageDelete(kind, id) {
    const row = kind === "account"
      ? (state.data.accounts || []).find(function (a) { return a.id === id; })
      : (state.data.categories || []).find(function (c) { return c.id === id; });
    if (!row) return toast(kind === "account" ? "ไม่พบบัญชี" : "ไม่พบหมวดหมู่", true, true);
    state.finManageDelete = { kind: kind, id: id, name: row.name };
    if ($("financeManageDeleteTitle")) $("financeManageDeleteTitle").textContent = kind === "account" ? "ยืนยันการลบบัญชี" : "ยืนยันการลบหมวดหมู่";
    if ($("financeManageDeleteBody")) $("financeManageDeleteBody").textContent = "ต้องการลบ \"" + row.name + "\" หรือไม่ การลบนี้ย้อนกลับไม่ได้";
    $("financeManageDeleteModal").classList.add("open");
  }

  function closeFinanceManageDelete() {
    if ($("financeManageDeleteModal")) $("financeManageDeleteModal").classList.remove("open");
    state.finManageDelete = null;
  }

  function confirmFinanceManageDelete() {
    const pending = state.finManageDelete;
    if (!pending) return closeFinanceManageDelete();
    const btn = $("confirmFinanceManageDeleteBtn");
    runSave(btn, function () {
      return API.mutate(pending.kind === "account" ? "deleteAccount" : "deleteCategory", { id: pending.id });
    }, "บันทึกสำเร็จ ✓ ลบแล้ว", function (result) {
      state.data = result.data;
      closeFinanceManageDelete();
      render();
    }).catch(function () {});
  }

  function bindFinanceManageForm() {
    const body = $("view");
    if (!body) return;
    if ($("cancelManageEdit")) $("cancelManageEdit").addEventListener("click", function () {
      state.finManageEdit = null;
      render();
    });
    if ($("saveManageAccount")) $("saveManageAccount").addEventListener("click", function () {
      const name = ($("manageAccName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อบัญชี", true, true);
      const edit = state.finManageEdit && state.finManageEdit.kind === "account" ? state.finManageEdit : null;
      runSave(this, function () {
        return API.mutate("saveAccount", {
          id: edit ? edit.id : undefined,
          name: name,
          type: $("manageAccType").value,
          openingBalance: Number($("manageAccOpen").value) || 0,
          active: edit ? edit.active !== false : true
        });
      }, "บันทึกสำเร็จ ✓ บัญชี " + name, function (result) {
        state.data = result.data;
        state.finManageEdit = null;
        render();
      }).catch(function () {});
    });
    if ($("saveManageCategory")) $("saveManageCategory").addEventListener("click", function () {
      const name = ($("manageCatName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อหมวดหมู่", true, true);
      const edit = state.finManageEdit && state.finManageEdit.kind === "category" ? state.finManageEdit : null;
      runSave(this, function () {
        return API.mutate("saveCategory", {
          id: edit ? edit.id : undefined,
          name: name,
          type: $("manageCatType").value,
          active: edit ? edit.active !== false : true
        });
      }, "บันทึกสำเร็จ ✓ หมวดหมู่ " + name, function (result) {
        state.data = result.data;
        if (edit && state.finCategory === edit.name) state.finCategory = name;
        state.finManageEdit = null;
        render();
      }).catch(function () {});
    });
    body.querySelectorAll("[data-edit-acc]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const acc = (state.data.accounts || []).find(function (a) { return a.id === btn.getAttribute("data-edit-acc"); });
        if (!acc) return;
        state.finManageEdit = { kind: "account", id: acc.id, name: acc.name, type: acc.type, openingBalance: acc.openingBalance, active: acc.active };
        render();
      });
    });
    body.querySelectorAll("[data-edit-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const cat = (state.data.categories || []).find(function (c) { return c.id === btn.getAttribute("data-edit-cat"); });
        if (!cat) return;
        state.finManageEdit = { kind: "category", id: cat.id, name: cat.name, type: cat.type, active: cat.active };
        render();
      });
    });
    body.querySelectorAll("[data-del-acc]").forEach(function (btn) {
      btn.addEventListener("click", function () { openFinanceManageDelete("account", btn.getAttribute("data-del-acc")); });
    });
    body.querySelectorAll("[data-del-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () { openFinanceManageDelete("category", btn.getAttribute("data-del-cat")); });
    });
    body.querySelectorAll("[data-toggle-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const catId = btn.getAttribute("data-toggle-cat");
        runSave(btn, function () {
          return API.mutate("toggleCategoryActive", { id: catId });
        }, "บันทึกสำเร็จ ✓ อัปเดตสถานะหมวดหมู่", function (result) {
          state.data = result.data;
          render();
        }).catch(function () {});
      });
    });
  }

  function financeHtml() {
    let body = financeOverviewHtml();
    if (state.financeTab === "ledger") body = financeLedgerHtml();
    if (state.financeTab === "new") body = financeFormHtml();
    if (state.financeTab === "categories") body = financeCategoriesHtml();
    return financeToolbar() + body;
  }

  function drawFinanceCharts() {
    if (!window.Chart || state.financeTab !== "overview") return;
    const rows = financeRows();
    const months = {};
    rows.forEach(function (t) {
      const m = String(t.date || "").slice(0, 7);
      if (!m) return;
      months[m] = months[m] || { income: 0, expense: 0 };
      if (t.status === "pending") return;
      months[m][t.type === "income" ? "income" : "expense"] += Number(t.amount) || 0;
    });
    const labels = Object.keys(months).sort();
    const monthCanvas = $("finMonthBars");
    if (monthCanvas) {
      state.charts.push(new Chart(monthCanvas, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            { label: "รายรับ", data: labels.map(function (m) { return months[m].income; }), backgroundColor: "#1A73E8", borderRadius: 6 },
            { label: "รายจ่าย", data: labels.map(function (m) { return months[m].expense; }), backgroundColor: "#F43F5E", borderRadius: 6 }
          ]
        },
        options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom", labels: { font: { family: "IBM Plex Sans Thai" } } } } }
      }));
    }
    const expenseBreakdown = API.financeCategoryBreakdown(rows, "expense");
    const donut = $("finExpenseDonut");
    if (donut) {
      state.charts.push(new Chart(donut, {
        type: "doughnut",
        data: {
          labels: expenseBreakdown.categories.map(function (r) { return r.name; }),
          datasets: [{
            data: expenseBreakdown.categories.map(function (r) { return r.amount; }),
            backgroundColor: expenseBreakdown.categories.map(function (_, index) { return financeDonutColor(index); }),
            borderWidth: 0
          }]
        },
        options: {
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function (ctx) {
                  const cat = expenseBreakdown.categories[ctx.dataIndex];
                  if (!cat) return "";
                  return cat.name + " · " + baht(cat.amount) + " · " + financeShareLabel(cat.share);
                }
              }
            }
          },
          cutout: "62%",
          maintainAspectRatio: false
        }
      }));
    }
    const siteCanvas = $("finSiteBars");
    if (siteCanvas) {
      const siteRows = state.data.sites.map(function (site) {
        const inn = rows.filter(function (t) { return t.siteId === site.id && t.type === "income" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
        const out = rows.filter(function (t) { return t.siteId === site.id && t.type === "expense" && t.status !== "pending"; }).reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
        return { name: site.name, net: inn - out };
      });
      state.charts.push(new Chart(siteCanvas, {
        type: "bar",
        data: {
          labels: siteRows.map(function (r) { return r.name; }),
          datasets: [{ label: "คงเหลือสุทธิ", data: siteRows.map(function (r) { return r.net; }), backgroundColor: "#1A73E8", borderRadius: 6 }]
        },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } } }
      }));
    }
  }

  function exportFinanceCsv() {
    const rows = financeRows();
    const header = ["วันที่", "ไซต์งาน", "ประเภท", "หมวดหมู่", "รายการ", "คู่ค้า", "บัญชี", "สถานะ", "ที่มา", "จำนวนเงิน", "หมายเหตุ"];
    const lines = [header.join(",")].concat(rows.map(function (t) {
      const site = siteById(t.siteId);
      const acc = (state.data.accounts || []).find(function (a) { return a.id === t.accountId; });
      return [t.date, site ? site.name : "", t.type === "income" ? "รายรับ" : "รายจ่าย", t.category, t.title, t.counterparty, acc ? acc.name : "", txStatusLabel(t), txSourceLabel(t.source), t.amount, t.note]
        .map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(",");
    }));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "รายรับรายจ่าย-" + today() + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("ส่งออก CSV แล้ว ✓");
  }

  function parseBulk(text) {
    return String(text || "").split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean).map(function (line) {
      const parts = line.split(/[\t,]/).map(function (p) { return p.trim(); });
      return { name: parts[0] || "", role: parts[1] || "กรรมกร", dailyRate: Number(String(parts[2] || "0").replace(/[^\d.]/g, "")) || 0, raw: line, ok: Boolean(parts[0]) };
    });
  }

  function setupHtml() {
    const teams = state.data.teams;
    const bulk = parseBulk(state.bulkText);
    const validBulk = bulk.filter(function (r) { return r.ok; });
    const dir = state.data.workers.filter(function (w) {
      const team = teamById(w.teamId);
      if (state.dirTeam && w.teamId !== state.dirTeam) return false;
      if (state.dirType && (!team || team.workType !== state.dirType)) return false;
      const q = state.dirQuery.trim().toLowerCase();
      if (q && (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    const settings = state.otDraft || otSettings();
    const previewRates = [450, 600, 750];
    const overrideOn = settings.allowWorkerOverride !== false;
    const rateWorkers = (state.data.workers || []).filter(function (w) {
      if (w.active === false) return false;
      if (state.rateTeamId && w.teamId !== state.rateTeamId) return false;
      const q = state.rateQuery.trim().toLowerCase();
      if (q && (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    if (!state.setupTab) state.setupTab = "registry";
    if (state.setupTab === "ot" || state.setupTab === "rates") state.setupTab = "wages";
    const toolbar = '<section class="card"><div class="subtabs">' +
      [["registry", "เพิ่มงาน / คนงาน & ทะเบียน"], ["wages", "ค่าแรงและเรท OT"], ["financeLists", "บัญชีและหมวดหมู่"]].map(function (t) {
        return '<button class="btn sm' + (state.setupTab === t[0] ? " on" : "") + '" data-setup-tab="' + t[0] + '" type="button">' + t[1] + "</button>";
      }).join("") +
      "</div></section>";

    const otHtml =
      '<section class="card" id="otSettingsCard"><div class="card-head"><h2>ตั้งค่าเรท OT กลาง</h2><span class="note">ใช้สูตรเดียวกันทั้งเช็กชื่อ วงเงินเบิก และสรุปจ่ายค่าแรง</span></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>วิธีคิด OT</label><select id="otMode"><option value="multiplier"' + (settings.mode !== "fixed" ? " selected" : "") + '>ตัวคูณจากค่าแรงรายวัน ÷ ชม./วัน</option><option value="fixed"' + (settings.mode === "fixed" ? " selected" : "") + ">เหมาจ่ายบาท/ชม.</option></select></div>" +
          '<div class="field"><label>ตัวคูณ</label><input id="otMultiplier" type="number" min="0" step="0.1" value="' + esc(settings.multiplier) + '"></div>' +
          '<div class="field"><label>ชั่วโมงทำงานต่อวัน</label><input id="otHoursDay" type="number" min="1" step="0.5" value="' + esc(settings.workHoursPerDay) + '"></div>' +
          '<div class="field"><label>เรทเหมาบาท/ชม.</label><input id="otFixedRate" type="number" min="0" value="' + esc(settings.fixedRate) + '"></div>' +
          '<div class="field"><label>การปัดเศษ</label><select id="otRounding"><option value="round"' + (settings.rounding !== "exact" ? " selected" : "") + '>ปัดเป็นบาทเต็ม</option><option value="exact"' + (settings.rounding === "exact" ? " selected" : "") + ">ทศนิยม 2 ตำแหน่ง</option></select></div>" +
        "</div>" +
        '<div class="ot-toggles">' +
          '<label class="toggle"><input id="otAllowOverride" type="checkbox"' + (settings.allowWorkerOverride ? " checked" : "") + "> อนุญาตให้กำหนดเรท OT เฉพาะคน</label>" +
          '<label class="toggle"><input id="otAutoFinance" type="checkbox"' + (settings.autoSyncFinance ? " checked" : "") + "> ส่งยอดจ่ายค่าแรงเข้ารายรับ–รายจ่ายอัตโนมัติ</label>" +
        "</div>" +
        '<div class="ot-preview" id="otPreview">' + previewRates.map(function (rate) {
          const hourly = MockData.otHourlyRate(rate, { otRule: "global" }, settings);
          const twoPay = MockData.roundMoney(2 * hourly, settings.rounding);
          return "<div><strong>" + baht(rate) + "/วัน</strong><div class='note'>OT/ชม. " + moneyPreview(hourly, settings) + " · OT 2 ชม. " + moneyPreview(twoPay, settings) + "</div></div>";
        }).join("") + "</div>" +
        '<div class="save-bar"><button class="btn finance-new-btn" id="saveOtSettings" type="button">บันทึกเรท OT กลาง</button></div></section>';

    const ratesHtml =
      '<section class="card" id="workerRatesCard"><div class="card-head"><h2>อัตราค่าแรงและเรท OT รายคน</h2><span class="note num">' + rateWorkers.length + " คน</span></div>" +
        '<div class="dir-filters"><input class="search" id="rateQuery" placeholder="ค้นหาชื่อ รหัส หรือตำแหน่ง" value="' + esc(state.rateQuery) + '">' +
        '<select class="control" id="rateTeam"><option value="">ทุกทีม</option>' + teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.rateTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="save-bar"><button class="btn finance-new-btn" id="saveWorkerRates" type="button">บันทึกค่าแรงและเรท OT รายคน</button></div>' +
        '<div class="table-wrap rate-scroll" style="margin-top:12px"><table class="compact rate-table"><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ทีม</th><th>ค่าแรง/วัน</th><th>สูตร OT ที่ใช้</th><th>เรท OT/ชม.</th><th>OT 3 ชม.</th><th></th></tr></thead><tbody>' +
          rateWorkers.map(function (w) {
            const team = teamById(w.teamId);
            const draft = state.rateDrafts[w.id] || {};
            const dailyRate = draft.dailyRate != null ? draft.dailyRate : w.dailyRate;
            const otRule = draft.otRule != null ? draft.otRule : (w.otRule || "global");
            const previewWorker = { otRule: overrideOn ? otRule : "global" };
            const hourly = MockData.otHourlyRate(dailyRate, previewWorker, settings);
            const ot3 = MockData.roundMoney(3 * hourly, settings.rounding);
            return "<tr><td>" + esc(w.code) + "</td><td>" + esc(w.name) + "</td><td>" + esc(team ? team.name : "—") +
              "</td><td><input class='control rate-input' data-rate-draft='" + esc(w.id) + "' type='number' min='0' value='" + esc(dailyRate) + "'></td>" +
              "<td><select class='control' data-ot-rule='" + esc(w.id) + "'" + (overrideOn ? "" : " disabled") + ">" +
              MockData.otRuleOptions.map(function (opt) { return '<option value="' + opt.id + '"' + (otRule === opt.id ? " selected" : "") + ">" + esc(opt.label) + "</option>"; }).join("") +
              "</select></td><td class='num'>" + moneyPreview(hourly, settings) + "</td><td class='num'>" + moneyPreview(ot3, settings) +
              "</td><td><div class='row-actions'><button class='btn sm' data-edit-worker='" + esc(w.id) + "' type='button'>แก้ไข</button>" +
              "<button class='btn sm rose' data-del-worker='" + esc(w.id) + "' type='button'>ลบ</button></div></td></tr>";
          }).join("") +
        "</tbody></table></div></section>";

    const registryHtml =
      '<section class="grid two-col"><article class="card" id="jobForm"><div class="card-head"><h2>เพิ่มงาน / ไซต์ / สัญญาใหม่</h2></div><div class="form-grid">' +
        '<div class="field"><label>ประเภทงาน</label><select id="jobType">' + workTypeOptionsHtml(state.jobType || "construction") + "</select>" +
          '<div class="work-type-add"><input id="newWorkTypeName" placeholder="เช่น งานซ่อม งานรีโนเวท" value="' + esc(state.newWorkTypeName) + '">' +
          '<button class="btn sm" id="addWorkType" type="button">+ เพิ่มประเภท</button></div></div>' +
        '<div class="field"><label>ชื่องาน</label><input id="jobName" placeholder="เช่น บ้านพักอาศัย บางนา" value="' + esc(state.jobName) + '"></div>' +
        '<div class="field"><label>สถานที่</label><input id="jobLocation" placeholder="เขต / จังหวัด" value="' + esc(state.jobLocation) + '"></div>' +
        '<div class="field"><label>โฟร์แมน / ผู้รับเหมา</label><input id="jobForeman" value="' + esc(state.jobForeman) + '"></div>' +
        '<div class="field"><label>งบประมาณ / มูลค่าสัญญา</label><input id="jobBudget" type="number" min="0" value="' + esc(state.jobBudget || "0") + '"></div>' +
        '<div class="field"><label>จำนวนคน</label><input id="jobHeadcount" type="number" min="0" value="' + esc(state.jobHeadcount || "0") + '"></div>' +
        '<div class="field"><label>กำหนดส่งมอบ</label><input id="jobDue" type="date" value="' + esc(state.jobDue) + '"></div>' +
        '<div class="field"><label>ชื่อทีม</label><input id="jobTeam" placeholder="เว้นว่างได้ ระบบจะตั้งชื่อให้อัตโนมัติ" value="' + esc(state.jobTeam) + '"></div>' +
      '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveJob" type="button">บันทึกงานใหม่</button></div></article>' +
      '<article class="card" id="workerForm"><div class="card-head"><h2>เพิ่มคนงานทีละคน</h2></div><div class="form-grid">' +
        '<div class="field"><label>รหัส</label><input value="สร้างอัตโนมัติเมื่อบันทึก" disabled></div>' +
        '<div class="field"><label>ชื่อ-นามสกุล</label><input id="wkName"></div>' +
        '<div class="field"><label>ตำแหน่ง / ทักษะ</label><input id="wkRole" placeholder="ช่างไม้"></div>' +
        '<div class="field"><label>ทีม</label><select id="wkTeam"><option value="">— ไม่ระบุทีม —</option>' + teams.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>ค่าแรงต่อวัน (0 สำหรับงานเหมา)</label><input id="wkRate" type="number" min="0" value="450"></div>' +
        '<div class="field"><label>เบอร์โทร (ไม่บังคับ)</label><input id="wkPhone"></div>' +
      '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveWorker" type="button">บันทึกคนงาน</button></div></article></section>' +
      '<section class="card"><div class="card-head"><h2>นำเข้าคนงานจำนวนมาก</h2><span class="note">วางจาก Excel หรือ LINE ได้ บรรทัดละคน</span></div>' +
        '<div class="form-grid"><div class="field"><label>ทีมปลายทาง</label><select id="bulkTeam">' +
          teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.bulkTeamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
        '</select></div><div class="field span-2"><label>รายชื่อ รูปแบบ ชื่อ, ตำแหน่ง, ค่าแรงต่อวัน</label><textarea id="bulkText" placeholder="สมชาย ใจดี, ช่างไม้, 550&#10;สมหญิง รักงาน, ผู้ช่วย, 400">' +
          esc(state.bulkText) + "</textarea></div></div>" +
        '<div class="preview-lines" style="margin-top:10px">พบ ' + validBulk.length + " รายการที่นำเข้าได้" +
          (bulk.length ? "<br>" + bulk.slice(0, 8).map(function (r) { return esc(r.name + " · " + r.role + " · " + baht(r.dailyRate)); }).join("<br>") : "") +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveBulk" type="button">นำเข้า ' + validBulk.length + " คน</button></div></section>" +
      '<section class="card"><div class="card-head"><h2>ทะเบียนคนงาน</h2><span class="note num">' + dir.length + " คน</span></div>" +
        '<div class="dir-filters"><input class="search" id="dirQuery" placeholder="ค้นหาชื่อ รหัส หรือตำแหน่ง" value="' + esc(state.dirQuery) + '">' +
        '<select class="control" id="dirTeam"><option value="">ทุกทีม</option>' + teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.dirTeam ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select>" +
        '<select class="control" id="dirType">' + workTypeOptionsHtml(state.dirType, true, "ทุกประเภทงาน") + "</select></div>" +
        '<div class="table-wrap" style="margin-top:12px"><table class="compact"><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ตำแหน่ง</th><th>ทีม</th><th>ค่าแรง</th><th>สถานะ</th><th>ย้ายทีม / แก้ค่าแรง</th><th></th></tr></thead><tbody>' +
          dir.slice(0, 80).map(function (w) {
            const team = teamById(w.teamId);
            return "<tr data-worker-row='" + esc(w.id) + "'><td>" + esc(w.code) + "</td><td>" + esc(w.name) + "</td><td>" + esc(w.role) + "</td><td>" + esc(team ? team.name : "— ไม่ระบุทีม —") +
              "</td><td class='num'>" + baht(w.dailyRate) + "</td><td>" + (w.active === false ? "พักงาน" : "ทำงาน") +
              "</td><td><div class='worker-edit'><input class='control' data-rate='" + esc(w.id) + "' type='number' value='" + w.dailyRate + "'>" +
              "<select class='control' data-move='" + esc(w.id) + "'><option value=''" + (!w.teamId ? " selected" : "") + ">— ไม่ระบุทีม —</option>" +
              teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === w.teamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
              "</select><button class='btn sm' data-save-worker='" + esc(w.id) + "' data-worker-name='" + esc(w.name) + "' type='button'>บันทึก</button></div></td>" +
              "<td><div class='row-actions'><button class='btn sm' data-edit-worker='" + esc(w.id) + "' type='button'>แก้ไข</button>" +
              "<button class='btn sm rose' data-del-worker='" + esc(w.id) + "' type='button'>ลบ</button></div></td></tr>";
          }).join("") +
        "</tbody></table></div>" +
        (dir.length > 80 ? '<p class="note">แสดง 80 คนแรกจาก ' + dir.length + " คน ใช้ช่องค้นหาเพื่อเจาะจง</p>" : "") +
      "</section>" +
      setupRegistryListsHtml();

    let body = registryHtml;
    if (state.setupTab === "wages") body = otHtml + ratesHtml;
    if (state.setupTab === "financeLists") body = setupFinanceListsHtml();
    return toolbar + body;
  }

  function setupRegistryListsHtml() {
    const sites = state.data.sites || [];
    const teams = state.data.teams || [];
    const types = workTypes();
    return (
      '<section class="card" id="jobRegistry"><div class="card-head"><h2>ทะเบียนงาน / ไซต์ / สัญญา</h2><span class="note num">' + sites.length + " งาน</span></div>" +
        '<div class="table-wrap setup-list-wrap"><table class="compact setup-list-table"><thead><tr><th>ชื่องาน</th><th>ประเภท</th><th>สถานที่</th><th>โฟร์แมน</th><th>งบ / มูลค่า</th><th>กำหนดส่ง</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
        (sites.length ? sites.map(function (s) {
          return "<tr><td><strong>" + esc(s.name) + "</strong></td><td>" + esc(workTypeLabel(s.type)) + "</td><td>" + esc(s.location || "—") +
            "</td><td>" + esc(s.foreman || "—") + "</td><td class='num'>" + baht(s.budget) + "</td><td>" + esc(s.dueDate || "—") +
            "</td><td>" + (s.status === "completed" ? "ส่งมอบแล้ว" : "กำลังทำ") +
            "</td><td><div class='row-actions'><button class='btn sm' data-edit-site='" + esc(s.id) + "' type='button'>แก้ไข</button>" +
            "<button class='btn sm rose' data-del-site='" + esc(s.id) + "' type='button'>ลบ</button></div></td></tr>";
        }).join("") : '<tr><td colspan="8" class="empty">ยังไม่มีงานในระบบ</td></tr>') +
        "</tbody></table></div></section>" +
      '<section class="card" id="teamRegistry"><div class="card-head"><h2>ทะเบียนทีม</h2><span class="note num">' + teams.length + " ทีม</span></div>" +
        '<div class="table-wrap setup-list-wrap"><table class="compact setup-list-table"><thead><tr><th>ทีม</th><th>ไซต์</th><th>ประเภท</th><th>โฟร์แมน</th><th>คน</th><th></th></tr></thead><tbody>' +
        (teams.length ? teams.map(function (t) {
          const site = siteById(t.siteId);
          return "<tr><td>" + esc(t.name) + "</td><td>" + esc(site ? site.name : "—") + "</td><td>" + esc(workTypeLabel(t.workType)) +
            "</td><td>" + esc(t.foreman || "—") + "</td><td class='num'>" + (t.headcount || 0) +
            "</td><td><div class='row-actions'><button class='btn sm' data-edit-team='" + esc(t.id) + "' type='button'>แก้ไข</button>" +
            "<button class='btn sm rose' data-del-team='" + esc(t.id) + "' type='button'>ลบ</button></div></td></tr>";
        }).join("") : '<tr><td colspan="6" class="empty">ยังไม่มีทีม</td></tr>') +
        "</tbody></table></div></section>" +
      '<section class="card" id="workTypeRegistry"><div class="card-head"><h2>ประเภทงาน</h2><span class="note">ประเภทเริ่มต้นลบไม่ได้ แต่ประเภทที่เพิ่มเองแก้ไขและลบได้</span></div>' +
        '<div class="table-wrap setup-list-wrap"><table class="compact setup-list-table"><thead><tr><th>ประเภทงาน</th><th>ชนิด</th><th></th></tr></thead><tbody>' +
        types.map(function (row) {
          return "<tr><td>" + esc(row.label) + "</td><td>" + (row.isSystem ? "เริ่มต้น" : "กำหนดเอง") +
            "</td><td><div class='row-actions'>" +
            (row.isSystem ? '<span class="note">ล็อก</span>' : '<button class="btn sm" data-edit-worktype="' + esc(row.id) + '" type="button">แก้ไข</button>' +
              '<button class="btn sm rose" data-del-worktype="' + esc(row.id) + '" type="button">ลบ</button>') +
            "</div></td></tr>";
        }).join("") +
        "</tbody></table></div></section>"
    );
  }

  const PLAN_STATUSES = [
    ["planned", "รอเริ่มงาน"],
    ["doing", "กำลังทำ"],
    ["done", "เสร็จตามแผน"],
    ["delayed", "ติดปัญหา / เลื่อน"]
  ];

  function planStatusLabel(status) {
    const found = PLAN_STATUSES.find(function (row) { return row[0] === status; });
    return found ? found[1] : status;
  }

  function selectedPlanDate() {
    return state.planDate || todayBangkok();
  }

  function plansOfDate(date) {
    return (state.data.dailyPlans || []).filter(function (p) { return !date || p.date === date; });
  }

  function planMatchesFilters(p) {
    if (state.planSite && p.siteId !== state.planSite) return false;
    const team = teamById(p.teamId);
    if (state.planType && (!team || team.workType !== state.planType)) return false;
    if (state.planDelayedOnly && p.status !== "delayed") return false;
    return true;
  }

  function sortPlans(rows) {
    return rows.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.shift || "").localeCompare(String(b.shift || ""));
    });
  }

  function filteredPlans() {
    return sortPlans((state.data.dailyPlans || []).filter(function (p) {
      if (!state.planDateAll && p.date !== selectedPlanDate()) return false;
      return planMatchesFilters(p);
    }));
  }

  function calendarFilteredPlans() {
    return sortPlans((state.data.dailyPlans || []).filter(planMatchesFilters));
  }

  function selectedPlanMonth() {
    if (state.planMonth) return state.planMonth;
    return selectedPlanDate().slice(0, 7);
  }

  function thaiMonthTitle(ym) {
    const names = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    const year = Number(String(ym).slice(0, 4));
    const month = Number(String(ym).slice(5, 7));
    return names[month - 1] + " " + year;
  }

  function shiftPlanMonth(ym, delta) {
    const year = Number(String(ym).slice(0, 4));
    const month = Number(String(ym).slice(5, 7));
    const d = new Date(year, month - 1 + delta, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function calendarGridDates(ym) {
    const first = ym + "-01";
    const startPad = new Date(first + "T12:00:00").getDay();
    const start = MockData.addDays(first, -startPad);
    const dates = [];
    for (let i = 0; i < 42; i += 1) dates.push(MockData.addDays(start, i));
    return dates;
  }

  function planChipLabel(plan) {
    const task = String((plan && (plan.taskTitle || plan.targetNote)) || "").trim();
    if (task) return task;
    const site = siteById(plan && plan.siteId);
    return (site && site.name) || (plan && plan.siteId) || "แผนงาน";
  }

  function planChipTitle(plan) {
    const site = siteById(plan && plan.siteId);
    const task = String((plan && plan.taskTitle) || "").trim();
    const target = String((plan && plan.targetNote) || "").trim();
    const bits = [];
    if (task) bits.push(task);
    if (target && target !== task) bits.push(target);
    if (site && site.name) bits.push(site.name);
    return bits.join(" · ") || planChipLabel(plan);
  }

  function actualWorkersOn(date, teamId) {
    return (state.data.attendance || []).filter(function (a) {
      return a.date === date && a.teamId === teamId && a.status !== "absent";
    }).length;
  }

  function hasAttendanceOn(date) {
    return (state.data.attendance || []).some(function (a) { return a.date === date; });
  }

  function weekdayLabel(iso) {
    const names = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
    const d = new Date(iso + "T12:00:00");
    return names[d.getDay()] + " " + iso.slice(8, 10);
  }

  function planWeekDates() {
    const anchor = selectedPlanDate();
    if (state.planWeekSpan === "around") {
      return [-2, -1, 0, 1, 2].map(function (n) { return MockData.addDays(anchor, n); });
    }
    const d = new Date(anchor + "T12:00:00");
    const day = d.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const start = MockData.addDays(anchor, mondayOffset);
    return [0, 1, 2, 3, 4, 5, 6].map(function (n) { return MockData.addDays(start, n); });
  }

  function emptyPlanDraft() {
    const siteId = state.planFormSite || (state.data.sites[0] && state.data.sites[0].id) || "";
    const teams = state.data.teams.filter(function (t) { return !siteId || t.siteId === siteId; });
    const teamId = state.planFormTeam || (teams[0] && teams[0].id) || "";
    const site = siteById(siteId);
    const phases = sitePhases(site);
    return {
      id: "",
      date: state.planFormDate || selectedPlanDate(),
      siteId: siteId,
      teamId: teamId,
      phase: state.planFormPhase || (phases[0] ? phases[0].name : ""),
      shift: "08:00–17:00",
      taskTitle: "",
      targetNote: "",
      plannedWorkers: 1,
      materials: "",
      status: "planned",
      blockerNote: ""
    };
  }

  function currentPlanDraft() {
    if (state.planDraft) return state.planDraft;
    if (state.planEditId) {
      const found = (state.data.dailyPlans || []).find(function (p) { return p.id === state.planEditId; });
      if (found) return Object.assign({}, found);
    }
    return emptyPlanDraft();
  }

  function plansToolbar() {
    return '<section class="card"><div class="subtabs">' +
      [["calendar", "ปฏิทิน"], ["today", "ตารางวันนี้"], ["week", "ภาพรวมสัปดาห์"], ["form", "+ วางแผนงาน"]].map(function (t) {
        return '<button class="btn sm' + (state.planTab === t[0] ? " on" : "") + '" data-plan-tab="' + t[0] + '" type="button">' + t[1] + "</button>";
      }).join("") +
      (state.planTab === "today" || state.planTab === "calendar" ? '<button class="btn sm amber" id="copyPrevPlans" type="button">คัดลอกแผนจากวันก่อน</button>' : "") +
      "</div></section>";
  }

  function planFilterControlsHtml(includeDates) {
    const date = selectedPlanDate();
    return '<div class="plan-filters">' +
      (includeDates
        ? ('<button class="btn sm" id="planPrevDay" type="button">วันก่อน</button>' +
          '<input class="control" id="planDate" type="date" value="' + esc(date) + '"' + (state.planDateAll ? " disabled" : "") + ">" +
          '<button class="btn sm" id="planNextDay" type="button">วันถัดไป</button>' +
          '<button class="btn sm' + (state.planDateAll ? " on" : "") + '" id="planAllDates" type="button">ทุกวัน</button>')
        : "") +
      '<select class="control" id="planSite"><option value="">ไซต์งานทั้งหมด</option>' +
        state.data.sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.planSite ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") +
      "</select>" +
      '<select class="control" id="planType">' + workTypeOptionsHtml(state.planType, true, "ทุกประเภท") + "</select>" +
      '<label class="toggle"><input id="planDelayedOnly" type="checkbox"' + (state.planDelayedOnly ? " checked" : "") + "> เฉพาะติดปัญหา / เลื่อน</label>" +
    "</div>";
  }

  function planCardsHtml(rows) {
    return rows.map(function (p) {
      const site = siteById(p.siteId);
      const team = teamById(p.teamId);
      const actualCount = hasAttendanceOn(p.date) ? actualWorkersOn(p.date, p.teamId) : null;
      const people = (actualCount == null ? "—" : actualCount) + " / " + (p.plannedWorkers || 0);
      return '<article class="plan-card" data-plan-card="' + esc(p.id) + '">' +
        '<div class="plan-card-top"><strong>' + esc(p.taskTitle) + '</strong><span class="status plan-' + esc(p.status) + '">' + esc(planStatusLabel(p.status)) + "</span></div>" +
        '<div class="note">' + esc(p.shift || "08:00–17:00") + " · " + esc(site ? site.name : p.siteId) + " · " + esc(team ? team.name : p.teamId) + "</div>" +
        '<div class="note">' + esc(workTypeLabel(team ? team.workType : "")) + " · " + esc(p.phase || "ไม่ระบุเฟส") + " · คน " + people + "</div>" +
        (p.targetNote ? '<div class="note">เป้าหมาย: ' + esc(p.targetNote) + "</div>" : "") +
        (p.materials ? '<div class="note">วัสดุ: ' + esc(p.materials) + "</div>" : "") +
        (p.status === "delayed" && p.blockerNote ? '<div class="note plan-blocker">' + esc(p.blockerNote) + "</div>" : "") +
        planActionsHtml(p) +
      "</article>";
    }).join("");
  }

  function selectedDayPlans() {
    const date = selectedPlanDate();
    return calendarFilteredPlans().filter(function (p) { return p.date === date; });
  }

  function planCalendarCardsHtml(rows) {
    return rows.map(function (p) {
      const site = siteById(p.siteId);
      const team = teamById(p.teamId);
      return '<article class="plan-card plan-cal-item" data-plan-card="' + esc(p.id) + '">' +
        '<div class="plan-card-top"><strong>' + esc(p.taskTitle) + '</strong><span class="status plan-' + esc(p.status) + '">' + esc(planStatusLabel(p.status)) + "</span></div>" +
        '<div class="note">' + esc(p.shift || "08:00–17:00") + " · " + esc(site ? site.name : p.siteId) + "</div>" +
        '<div class="note">' + esc(team ? team.name : p.teamId) + " · " + (p.plannedWorkers || 0) + " คน" + (p.phase ? " · " + esc(p.phase) : "") + "</div>" +
        (p.status === "delayed" && p.blockerNote ? '<div class="note plan-blocker">' + esc(p.blockerNote) + "</div>" : "") +
        "<div class='plan-actions plan-cal-actions'>" +
          "<select class='control' data-plan-status='" + esc(p.id) + "'>" +
            PLAN_STATUSES.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === p.status ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") +
          "</select>" +
          '<button class="btn sm" data-plan-edit="' + esc(p.id) + '" type="button">แก้ไข</button>' +
          '<button class="btn sm rose" data-plan-del="' + esc(p.id) + '" type="button">ลบ</button>' +
        "</div>" +
      "</article>";
    }).join("");
  }

  function planCalendarSideHtml() {
    const date = selectedPlanDate();
    const rows = selectedDayPlans();
    const weekday = weekdayLabel(date);
    return '<section class="card plan-cal-side" id="planCalSide">' +
      '<div class="card-head"><div><h2>แผนวันที่ ' + esc(date) + '</h2><span class="note">' + esc(weekday) + " · " + rows.length + " รายการ</span></div>" +
        '<button class="btn sm primary" id="planAddToday" type="button">+ เพิ่มแผนวันนี้</button></div>' +
      (rows.length ? '<div class="plan-cards">' + planCalendarCardsHtml(rows) + "</div>" : '<div class="plan-cal-empty">ยังไม่มีแผนงานในวันนี้ตามตัวกรอง กด + เพื่อวางแผนงาน</div>') +
    "</section>";
  }

  function plansCalendarHtml() {
    const ym = selectedPlanMonth();
    const today = todayBangkok();
    const selected = selectedPlanDate();
    const byDate = {};
    calendarFilteredPlans().forEach(function (p) {
      byDate[p.date] = byDate[p.date] || [];
      byDate[p.date].push(p);
    });
    const weekdays = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
    const cells = calendarGridDates(ym).map(function (date) {
      const items = byDate[date] || [];
      const inMonth = date.slice(0, 7) === ym;
      const visible = items.slice(0, 3);
      const extra = items.length - visible.length;
      const pills = visible.map(function (p) {
        return '<div class="plan-pill ' + esc(p.status) + '" title="' + esc(planChipTitle(p)) + '">' +
          '<i class="plan-dot ' + esc(p.status) + '"></i>' +
          '<span class="plan-pill-label">' + esc(planChipLabel(p)) + "</span></div>";
      }).join("");
      const dots = items.slice(0, 4).map(function (p) {
        return '<i class="plan-dot ' + esc(p.status) + '"></i>';
      }).join("") + (items.length ? '<span class="plan-cal-count num">' + items.length + "</span>" : "");
      return '<div class="plan-cal-cell' +
        (inMonth ? "" : " is-out") +
        (date === today ? " is-today" : "") +
        (date === selected ? " is-selected" : "") +
        '" data-plan-cal-day="' + date + '" role="button" tabindex="0">' +
        '<div class="plan-cal-cell-top"><span class="plan-cal-daynum num">' + Number(date.slice(8, 10)) + "</span>" +
          '<button class="plan-cal-add" data-plan-cal-add="' + date + '" type="button" aria-label="วางแผนงานวันที่ ' + date + '">+</button></div>' +
        '<div class="plan-cal-pills">' + pills + (extra > 0 ? '<div class="plan-cal-more">+' + extra + " เพิ่มเติม</div>" : "") + "</div>" +
        '<div class="plan-cal-mobile-meta">' + dots + "</div>" +
      "</div>";
    }).join("");
    const year = Number(ym.slice(0, 4));
    return (
      '<section class="card">' + planFilterControlsHtml(false) + "</section>" +
      '<div class="plan-cal-layout">' +
        '<section class="card plan-cal-card">' +
          '<div class="plan-cal-head">' +
            '<h2 class="plan-cal-title">' + esc(thaiMonthTitle(ym)) + "<small>พ.ศ. " + (year + 543) + "</small></h2>" +
            '<div class="plan-cal-nav">' +
              '<button class="btn sm" id="planPrevMonth" type="button">&lt; เดือนก่อน</button>' +
              '<button class="btn sm" id="planCalToday" type="button">วันนี้</button>' +
              '<button class="btn sm" id="planNextMonth" type="button">เดือนถัดไป &gt;</button>' +
            "</div>" +
            '<div class="plan-cal-legend">' +
              '<span><i class="plan-dot planned"></i>รอดำเนินการ</span>' +
              '<span><i class="plan-dot doing"></i>กำลังทำ</span>' +
              '<span><i class="plan-dot done"></i>เสร็จแล้ว</span>' +
              '<span><i class="plan-dot delayed"></i>ติดปัญหา</span>' +
            "</div>" +
          "</div>" +
          '<div class="plan-cal-weekdays">' + weekdays.map(function (d) { return "<span>" + d + "</span>"; }).join("") + "</div>" +
          '<div class="plan-cal-grid">' + cells + "</div>" +
        "</section>" +
        planCalendarSideHtml() +
      "</div>"
    );
  }

  function planActionsHtml(p) {
    return "<div class='plan-actions'>" +
      "<select class='control' data-plan-status='" + esc(p.id) + "'>" +
        PLAN_STATUSES.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === p.status ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") +
      "</select>" +
      (p.status === "delayed" ? "<input class='control plan-blocker-input' data-plan-blocker='" + esc(p.id) + "' value='" + esc(p.blockerNote || "") + "' placeholder='หมายเหตุติดปัญหา'>" : "") +
      '<button class="btn sm" data-plan-progress="' + esc(p.id) + '" type="button">บันทึกความคืบหน้า</button>' +
      '<button class="btn sm" data-plan-edit="' + esc(p.id) + '" type="button">แก้ไข</button>' +
      '<button class="btn sm rose" data-plan-del="' + esc(p.id) + '" type="button">ลบ</button>' +
    "</div>";
  }

  function plansTodayHtml() {
    const rows = filteredPlans();
    const date = selectedPlanDate();
    const done = rows.filter(function (p) { return p.status === "done"; }).length;
    const delayed = rows.filter(function (p) { return p.status === "delayed"; }).length;
    const plannedWorkers = rows.reduce(function (s, p) { return s + (Number(p.plannedWorkers) || 0); }, 0);
    const uniqueTeams = {};
    rows.forEach(function (p) { uniqueTeams[p.date + "|" + p.teamId] = p; });
    let actual = 0;
    let missingAtt = false;
    Object.keys(uniqueTeams).forEach(function (key) {
      const plan = uniqueTeams[key];
      if (!hasAttendanceOn(plan.date)) missingAtt = true;
      else actual += actualWorkersOn(plan.date, plan.teamId);
    });
    const attHint = missingAtt
      ? (state.planDateAll ? "บางวันยังไม่มีข้อมูลเช็กชื่อ" : "ยังไม่มีข้อมูลเช็กชื่อของวันนี้")
      : ("ส่วนต่าง " + (actual - plannedWorkers) + " คน");
    const donePct = rows.length ? Math.round((done / rows.length) * 100) : 0;

    const tableRows = rows.map(function (p) {
      const site = siteById(p.siteId);
      const team = teamById(p.teamId);
      const actualCount = hasAttendanceOn(p.date) ? actualWorkersOn(p.date, p.teamId) : null;
      const people = (actualCount == null ? "—" : actualCount) + " / " + (p.plannedWorkers || 0);
      const gap = actualCount != null && actualCount < (Number(p.plannedWorkers) || 0);
      return "<tr data-plan-row='" + esc(p.id) + "'>" +
        "<td>" + esc(p.shift || "08:00–17:00") + (state.planDateAll ? "<div class='note'>" + esc(p.date) + "</div>" : "") + "</td>" +
        "<td>" + esc(site ? site.name : p.siteId) + "</td>" +
        "<td>" + esc(team ? team.name : p.teamId) + "<div class='note'>" + esc(team ? team.foreman : "") + "</div></td>" +
        "<td>" + esc(workTypeLabel(team ? team.workType : "")) + "</td>" +
        "<td>" + esc(p.phase || "—") + "</td>" +
        "<td><strong>" + esc(p.taskTitle) + "</strong>" +
          (p.targetNote ? "<div class='note'>" + esc(p.targetNote) + "</div>" : "") +
          (p.status === "delayed" && p.blockerNote ? "<div class='note plan-blocker'>" + esc(p.blockerNote) + "</div>" : "") +
        "</td>" +
        "<td class='num" + (gap ? " over" : "") + "'>" + people + "</td>" +
        "<td>" + esc(p.materials || "—") + "</td>" +
        "<td><span class='status plan-" + esc(p.status) + "'>" + esc(planStatusLabel(p.status)) + "</span></td>" +
        "<td>" + planActionsHtml(p) + "</td></tr>";
    }).join("");
    const cardRows = planCardsHtml(rows);

    return (
      '<section class="card">' + planFilterControlsHtml(true) + "</section>" +
      '<section class="grid kpi-grid">' +
        kpiCard("รายการแผนงาน", String(rows.length), "เสร็จแล้ว " + done + " รายการ", "navy", "list") +
        kpiCard("คนมาจริง / คนตามแผน", (missingAtt && !state.planDateAll ? "—" : actual) + " / " + plannedWorkers, missingAtt ? attHint : ("นับคนมาจริงทั้งทีมจากเช็กชื่อ · " + attHint), missingAtt ? "amber" : "emerald", "users") +
        kpiCard("ปิดงานเรียบร้อย", done + " · " + donePct + "%", "จากแผนที่แสดงอยู่", "emerald", "check") +
        kpiCard("ติดปัญหา / เลื่อน", String(delayed), delayed ? "ต้องตามงานที่เลื่อน" : "ยังไม่มีรายการติดปัญหา", delayed ? "rose" : "navy", "alert") +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>ตารางแผนงาน' + (state.planDateAll ? "ทุกวัน" : "วันที่ " + date) + '</h2><span class="note num">' + rows.length + " รายการ</span></div>" +
        '<p class="note plan-scroll-hint">เลื่อนตารางไปทางขวาเพื่อดูสถานะและปุ่มจัดการ</p>' +
        '<div class="table-wrap plan-table-desktop"><table class="compact plan-table"><thead><tr><th>เวลา/กะ</th><th>ไซต์งาน</th><th>ทีม/โฟร์แมน</th><th>ประเภท</th><th>เฟสงาน</th><th>เป้าหมายวันนี้</th><th>คน (จริง/แผน)</th><th>วัสดุ/เครื่องจักร</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>' +
          (tableRows || '<tr><td colspan="10" class="empty">ยังไม่มีแผนงานตามตัวกรองนี้ กด + วางแผนงาน เพื่อเพิ่มรายการ</td></tr>') +
        "</tbody></table></div>" +
        '<div class="plan-cards">' + (cardRows || '<div class="empty">ยังไม่มีแผนงานตามตัวกรองนี้ กด + วางแผนงาน เพื่อเพิ่มรายการ</div>') + "</div></section>" +
      '<section class="card"><div class="card-head"><h2>ภาระงานตามไซต์</h2><span class="note">คนตามแผน และคนมาจริงของวันที่เลือก</span></div><div class="chart-box"><canvas id="planSiteBars"></canvas></div></section>'
    );
  }

  function plansWeekHtml() {
    const dates = planWeekDates();
    const teams = state.data.teams;
    const head = dates.map(function (d) {
      return "<th class='" + (d === selectedPlanDate() ? "plan-day-on" : "") + "'>" + esc(weekdayLabel(d)) + "</th>";
    }).join("");
    const body = teams.map(function (team) {
      const cells = dates.map(function (d) {
        const items = (state.data.dailyPlans || []).filter(function (p) { return p.teamId === team.id && p.date === d; });
        if (!items.length) {
          return '<td><button class="plan-cell empty-cell" data-plan-cell-add="' + esc(team.id) + '" data-plan-cell-date="' + d + '" type="button">—</button></td>';
        }
        const planned = items.reduce(function (s, p) { return s + (Number(p.plannedWorkers) || 0); }, 0);
        const marks = items.map(function (p) {
          if (p.status === "done") return "✓";
          if (p.status === "delayed") return "!";
          return "·";
        }).join("");
        const phase = items[0].phase || items[0].taskTitle;
        return '<td><button class="plan-cell" data-plan-cell-date="' + d + '" data-plan-cell-team="' + esc(team.id) + '" type="button">' +
          "<b>" + marks + "</b><span>" + esc(phase) + "</span><small class='num'>" + planned + " คน</small></button></td>";
      }).join("");
      return "<tr><th>" + esc(team.name) + "<div class='note'>" + esc(team.foreman || "") + "</div></th>" + cells + "</tr>";
    }).join("");

    return (
      '<section class="card"><div class="plan-filters">' +
        '<button class="btn sm" id="planPrevWeek" type="button">ช่วงก่อน</button>' +
        '<input class="control" id="planDate" type="date" value="' + esc(selectedPlanDate()) + '">' +
        '<button class="btn sm" id="planNextWeek" type="button">ช่วงถัดไป</button>' +
        '<button class="btn sm' + (state.planWeekSpan === "week" ? " on" : "") + '" data-plan-span="week" type="button">ทั้งสัปดาห์</button>' +
        '<button class="btn sm' + (state.planWeekSpan === "around" ? " on" : "") + '" data-plan-span="around" type="button">5 วันรอบวันที่เลือก</button>' +
      "</div>" +
      '<p class="note" style="margin:10px 0 0">กดช่องที่มีแผนเพื่อเปิดตารางวันนั้น หรือกดช่องว่างเพื่อวางแผนให้ทีมในวันนั้น · ✓ เสร็จตามแผน · ! ติดปัญหา / เลื่อน</p>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="compact plan-matrix"><thead><tr><th>ทีม / โฟร์แมน</th>' + head + "</tr></thead><tbody>" +
        (body || '<tr><td class="empty">ยังไม่มีทีม</td></tr>') +
      "</tbody></table></div></section>"
    );
  }

  function plansFormFieldsHtml() {
    const draft = currentPlanDraft();
    const site = siteById(draft.siteId) || state.data.sites[0];
    const teams = state.data.teams.filter(function (t) { return !draft.siteId || t.siteId === draft.siteId; });
    const team = teamById(draft.teamId) || teams[0];
    const phases = sitePhases(site);
    const editing = Boolean(draft.id);
    return (
        '<div class="form-grid">' +
          '<div class="field"><label>วันที่</label><input id="planFormDate" type="date" value="' + esc(draft.date || selectedPlanDate()) + '"></div>' +
          '<div class="field"><label>ไซต์งาน</label><select id="planFormSite">' +
            state.data.sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === draft.siteId ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field"><label>ทีม</label><select id="planFormTeam">' +
            teams.map(function (t) { return '<option value="' + t.id + '"' + (team && t.id === team.id ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field"><label>ประเภทงาน</label><input id="planFormType" value="' + esc(workTypeLabel(team ? team.workType : "")) + '" disabled></div>' +
          '<div class="field span-2"><label>เฟสงาน</label><select id="planFormPhase"><option value="">ไม่ระบุเฟส</option>' +
            phases.map(function (p) { return '<option value="' + esc(p.name) + '"' + (p.name === draft.phase ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") +
          "</select>" +
            '<div class="phase-add"><input id="planNewPhase" placeholder="เช่น งานกำแพงกันดิน" value="' + esc(state.planNewPhase) + '">' +
            '<button class="btn sm amber" id="planAddPhase" type="button">เพิ่มเฟส</button></div></div>' +
          '<div class="field"><label>กะ / เวลา</label><input id="planFormShift" value="' + esc(draft.shift || "08:00–17:00") + '"></div>' +
          '<div class="field"><label>จำนวนคนตามแผน</label><input id="planFormWorkers" type="number" min="1" value="' + (draft.plannedWorkers || 1) + '"></div>' +
          '<div class="field span-2"><label>งานที่จะทำวันนี้ *</label><input id="planFormTitle" value="' + esc(draft.taskTitle || "") + '" placeholder="เช่น ติดตั้งเชิงชายฝั่งทิศใต้"></div>' +
          '<div class="field span-2"><label>เป้าหมายให้เสร็จ</label><input id="planFormTarget" value="' + esc(draft.targetNote || "") + '" placeholder="เช่น ปิดแนวเชิงชายให้ครบ"></div>' +
          '<div class="field span-2"><label>วัสดุ / เครื่องจักรที่ต้องเตรียม</label><input id="planFormMaterials" value="' + esc(draft.materials || "") + '" placeholder="เช่น ไม้เชิงชาย สกรู บันได"></div>' +
          (editing || draft.status === "delayed" ? '<div class="field span-2"><label>หมายเหตุติดปัญหา / เลื่อน</label><input id="planFormBlocker" value="' + esc(draft.blockerNote || "") + '" placeholder="ใส่ได้เมื่อมีปัญหาหรือเลื่อนงาน"></div>' : "") +
        "</div>" +
        '<div class="actions" style="margin-top:12px">' +
          '<button class="btn primary" id="saveDailyPlan" type="button">' + (editing ? "บันทึกการแก้ไข" : "บันทึกแผนงาน") + "</button>" +
          (editing ? '<button class="btn" id="cancelPlanEdit" type="button">ยกเลิกการแก้ไข</button>' : "") +
        "</div>"
    );
  }

  function plansFormHtml() {
    const editing = Boolean(currentPlanDraft().id);
    return (
      '<section class="card"><div class="card-head"><h2>' + (editing ? "แก้ไขแผนงาน" : "วางแผนงานทีม") + '</h2><span class="note">ออกแบบให้กรอกได้เร็วในระดับทีม</span></div>' +
        plansFormFieldsHtml() +
      "</section>"
    );
  }

  function plansHtml() {
    if (!state.planDate) state.planDate = todayBangkok();
    if (!state.planMonth) state.planMonth = selectedPlanDate().slice(0, 7);
    if (!state.planTab) state.planTab = "calendar";
    let body = plansCalendarHtml();
    if (state.planTab === "today") body = plansTodayHtml();
    if (state.planTab === "week") body = plansWeekHtml();
    if (state.planTab === "form") body = plansFormHtml();
    return plansToolbar() + body;
  }

  function drawPlanCharts() {
    if (!window.Chart || state.planTab !== "today") return;
    const canvas = $("planSiteBars");
    if (!canvas) return;
    const rows = filteredPlans();
    const bySite = {};
    rows.forEach(function (p) {
      bySite[p.siteId] = bySite[p.siteId] || { planned: 0, actual: 0, count: 0, teams: {} };
      bySite[p.siteId].planned += Number(p.plannedWorkers) || 0;
      bySite[p.siteId].count += 1;
      bySite[p.siteId].teams[p.date + "|" + p.teamId] = p;
    });
    Object.keys(bySite).forEach(function (siteId) {
      Object.keys(bySite[siteId].teams).forEach(function (key) {
        const plan = bySite[siteId].teams[key];
        if (hasAttendanceOn(plan.date)) bySite[siteId].actual += actualWorkersOn(plan.date, plan.teamId);
      });
    });
    const labels = state.data.sites.filter(function (s) { return bySite[s.id]; }).map(function (s) { return s.name; });
    const planned = state.data.sites.filter(function (s) { return bySite[s.id]; }).map(function (s) { return bySite[s.id].planned; });
    const actual = state.data.sites.filter(function (s) { return bySite[s.id]; }).map(function (s) { return bySite[s.id].actual; });
    state.charts.push(new Chart(canvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          { label: "คนตามแผน", data: planned, backgroundColor: "#94A3B8", borderRadius: 6 },
          { label: "คนมาจริง", data: actual, backgroundColor: "#1A73E8", borderRadius: 6 }
        ]
      },
      options: {
        indexAxis: "y",
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { font: { family: "IBM Plex Sans Thai" } } },
          tooltip: {
            callbacks: {
              afterBody: function (items) {
                const site = state.data.sites.find(function (s) { return s.name === items[0].label; });
                if (!site || !bySite[site.id]) return "";
                return "แผน " + bySite[site.id].count + " รายการ";
              }
            }
          }
        }
      }
    }));
  }

  function readPlanForm() {
    return {
      id: state.planEditId || "",
      date: $("planFormDate").value || selectedPlanDate(),
      siteId: $("planFormSite").value,
      teamId: $("planFormTeam").value,
      phase: $("planFormPhase").value,
      shift: $("planFormShift").value.trim() || "08:00–17:00",
      taskTitle: $("planFormTitle").value.trim(),
      targetNote: $("planFormTarget").value.trim(),
      plannedWorkers: Number($("planFormWorkers").value) || 0,
      materials: $("planFormMaterials").value.trim(),
      status: (currentPlanDraft().status || "planned"),
      blockerNote: $("planFormBlocker") ? $("planFormBlocker").value.trim() : (currentPlanDraft().blockerNote || "")
    };
  }

  function jumpToProgress(plan) {
    const site = siteById(plan.siteId);
    state.siteId = plan.siteId;
    state.progPhaseName = plan.phase || "";
    state.progTeamId = plan.teamId || "";
    if (site && site.type === "contract") {
      const contract = (state.data.contracts || []).find(function (c) { return c.siteId === site.id; });
      state.contractSiteId = site.id;
      state.contractId = contract ? contract.id : "";
      state.view = "contracts";
    } else if (site && site.type === "daily") {
      state.attendanceTeamId = plan.teamId || state.attendanceTeamId;
      state.attendanceDate = plan.date || state.attendanceDate;
      state.view = "attendance";
    } else {
      state.view = "construction";
    }
    location.hash = state.view;
    render();
    const focus = state.view === "construction" ? "saveProgress" : state.view === "contracts" ? "saveContractProgress" : "saveTeamLog";
    if ($(focus)) $(focus).scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function planFormIsModal() {
    return Boolean(state.planFormModal && $("planFormModal") && $("planFormModal").classList.contains("open"));
  }

  function closePlanFormModal() {
    state.planFormModal = false;
    state.planEditId = "";
    state.planDraft = null;
    if ($("planFormModal")) $("planFormModal").classList.remove("open");
    if ($("planFormModalBody")) $("planFormModalBody").innerHTML = "";
  }

  function renderPlanFormModal() {
    if (!$("planFormModalBody")) return;
    const editing = Boolean(currentPlanDraft().id);
    if ($("planFormModalTitle")) $("planFormModalTitle").textContent = editing ? "แก้ไขแผนงาน" : "วางแผนงานทีม";
    $("planFormModalBody").innerHTML = plansFormFieldsHtml();
    bindPlanForm();
  }

  function openPlanFormModal(date, plan) {
    state.planReturnTab = state.planTab === "form" ? (state.planReturnTab || "calendar") : state.planTab;
    state.planDate = date || selectedPlanDate();
    state.planMonth = state.planDate.slice(0, 7);
    state.planDateAll = false;
    state.planFormDate = state.planDate;
    if (plan) {
      state.planEditId = plan.id;
      state.planDraft = Object.assign({}, plan);
    } else {
      state.planEditId = "";
      state.planDraft = emptyPlanDraft();
      state.planDraft.date = state.planDate;
    }
    state.planFormModal = true;
    renderPlanFormModal();
    if ($("planFormModal")) $("planFormModal").classList.add("open");
  }

  function refreshPlanFormSurface() {
    if (planFormIsModal()) renderPlanFormModal();
    else {
      state.preserveScroll = true;
      render();
    }
  }

  function bindPlanRowActions(root) {
    const scope = root || $("view");
    if (!scope) return;
    scope.querySelectorAll("[data-plan-status]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        const id = sel.getAttribute("data-plan-status");
        const status = sel.value;
        let blockerNote;
        if (status === "delayed") {
          const current = (state.data.dailyPlans || []).find(function (p) { return p.id === id; });
          blockerNote = window.prompt("หมายเหตุติดปัญหา / เลื่อน (ไม่บังคับ)", current && current.blockerNote ? current.blockerNote : "") ;
          if (blockerNote == null) {
            render();
            return;
          }
        }
        runOptimistic(null, function () {
          const plan = (state.data.dailyPlans || []).find(function (p) { return p.id === id; });
          if (!plan) return;
          plan.status = status;
          if (blockerNote != null) plan.blockerNote = blockerNote;
          plan.updatedAt = new Date().toISOString();
        }, function () {
          const payload = { id: id, status: status };
          if (blockerNote != null) payload.blockerNote = blockerNote;
          return API.mutate("updateDailyPlanStatus", payload);
        }, "✓ บันทึกแล้ว · อัปเดตสถานะแผนงาน").catch(function () {});
      });
    });
    scope.querySelectorAll("[data-plan-blocker]").forEach(function (input) {
      input.addEventListener("change", function () {
        const id = input.getAttribute("data-plan-blocker");
        runOptimistic(null, function () {
          const plan = (state.data.dailyPlans || []).find(function (p) { return p.id === id; });
          if (!plan) return;
          plan.status = "delayed";
          plan.blockerNote = input.value.trim();
          plan.updatedAt = new Date().toISOString();
        }, function () {
          return API.mutate("updateDailyPlanStatus", { id: id, status: "delayed", blockerNote: input.value.trim() });
        }, "✓ บันทึกแล้ว · หมายเหตุติดปัญหา").catch(function () {});
      });
    });
    scope.querySelectorAll("[data-plan-progress]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const plan = (state.data.dailyPlans || []).find(function (p) { return p.id === btn.getAttribute("data-plan-progress"); });
        if (plan) jumpToProgress(plan);
      });
    });
    scope.querySelectorAll("[data-plan-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const plan = (state.data.dailyPlans || []).find(function (p) { return p.id === btn.getAttribute("data-plan-edit"); });
        if (!plan) return;
        if (state.planTab === "calendar") {
          openPlanFormModal(plan.date, plan);
          return;
        }
        state.planEditId = plan.id;
        state.planDraft = Object.assign({}, plan);
        state.planReturnTab = state.planTab;
        state.planTab = "form";
        render();
      });
    });
    scope.querySelectorAll("[data-plan-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const plan = (state.data.dailyPlans || []).find(function (p) { return p.id === btn.getAttribute("data-plan-del"); });
        openEntityDelete("plan", plan);
      });
    });
    if (scope.querySelector("#planAddToday")) {
      scope.querySelector("#planAddToday").addEventListener("click", function () {
        openPlanFormModal(selectedPlanDate());
      });
    }
  }

  function refreshCalendarSide() {
    const side = $("planCalSide");
    if (!side) return;
    side.outerHTML = planCalendarSideHtml();
    bindPlanRowActions($("planCalSide"));
  }

  function selectCalendarDay(date, fullRender) {
    state.planDate = date;
    state.planDateAll = false;
    if (date.slice(0, 7) !== selectedPlanMonth()) {
      state.planMonth = date.slice(0, 7);
      state.preserveScroll = true;
      render();
      return;
    }
    if (fullRender) {
      state.preserveScroll = true;
      render();
      return;
    }
    $("view").querySelectorAll("[data-plan-cal-day]").forEach(function (cell) {
      cell.classList.toggle("is-selected", cell.getAttribute("data-plan-cal-day") === date);
    });
    refreshCalendarSide();
  }

  function bindPlanForm() {
    function syncPlanDraftFromForm() {
      if (!$("planFormDate")) return;
      state.planDraft = readPlanForm();
      state.planFormDate = state.planDraft.date;
      state.planFormSite = state.planDraft.siteId;
      state.planFormTeam = state.planDraft.teamId;
      state.planFormPhase = state.planDraft.phase;
    }
    if ($("planFormSite")) $("planFormSite").addEventListener("change", function () {
      syncPlanDraftFromForm();
      const teams = state.data.teams.filter(function (t) { return t.siteId === state.planDraft.siteId; });
      state.planDraft.teamId = teams[0] ? teams[0].id : "";
      const site = siteById(state.planDraft.siteId);
      const phases = sitePhases(site);
      state.planDraft.phase = phases[0] ? phases[0].name : "";
      refreshPlanFormSurface();
    });
    if ($("planFormTeam")) $("planFormTeam").addEventListener("change", function () {
      syncPlanDraftFromForm();
      refreshPlanFormSurface();
    });
    if ($("planNewPhase")) $("planNewPhase").addEventListener("input", function () { state.planNewPhase = this.value; });
    if ($("planAddPhase")) $("planAddPhase").addEventListener("click", function () {
      syncPlanDraftFromForm();
      const name = ($("planNewPhase").value || "").trim();
      const siteId = $("planFormSite").value;
      if (!name) return toast("กรุณาใส่ชื่อเฟสงาน", true, true);
      if (!siteId) return toast("กรุณาเลือกไซต์งาน", true, true);
      runSave(this, function () {
        return API.mutate("addSitePhase", { siteId: siteId, name: name });
      }, 'เพิ่มเฟสงาน "' + name + '" แล้ว ✓', function (result) {
        state.data = result.data;
        state.planNewPhase = "";
        if (state.planDraft) state.planDraft.phase = name;
        state.planFormPhase = name;
        refreshPlanFormSurface();
      }).catch(function () {});
    });
    if ($("cancelPlanEdit")) $("cancelPlanEdit").addEventListener("click", function () {
      if (planFormIsModal()) {
        closePlanFormModal();
        return;
      }
      state.planEditId = "";
      state.planDraft = null;
      state.planTab = state.planReturnTab || "today";
      state.planReturnTab = "";
      render();
    });
    if ($("saveDailyPlan")) $("saveDailyPlan").addEventListener("click", function () {
      const payload = readPlanForm();
      if (!payload.taskTitle) return toast("กรุณาใส่งานที่จะทำวันนี้", true, true);
      if (!(payload.plannedWorkers >= 1)) return toast("จำนวนคนตามแผนต้องไม่น้อยกว่า 1", true, true);
      const fromModal = planFormIsModal();
      runSave(this, function () {
        return API.mutate("saveDailyPlan", payload);
      }, "บันทึกสำเร็จ ✓ " + payload.taskTitle, function (result) {
        state.data = result.data;
        state.planEditId = "";
        state.planDraft = null;
        state.planDate = payload.date;
        state.planMonth = payload.date.slice(0, 7);
        state.planDateAll = false;
        if (fromModal) {
          closePlanFormModal();
          state.planTab = state.planReturnTab || "calendar";
        } else {
          state.planTab = state.planReturnTab || "today";
        }
        state.planReturnTab = "";
        render();
      }).catch(function () {});
    });
  }

  function bindPlans() {
    $("view").querySelectorAll("[data-plan-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.planTab = btn.getAttribute("data-plan-tab");
        if (state.planTab !== "form") {
          state.planEditId = "";
          state.planDraft = null;
        } else if (!state.planEditId) {
          state.planFormDate = selectedPlanDate();
          state.planDraft = emptyPlanDraft();
        }
        render();
      });
    });
    if ($("planDate")) $("planDate").addEventListener("change", function () {
      state.planDate = this.value || todayBangkok();
      state.planMonth = state.planDate.slice(0, 7);
      state.planDateAll = false;
      render();
    });
    if ($("planPrevDay")) $("planPrevDay").addEventListener("click", function () {
      state.planDate = MockData.addDays(selectedPlanDate(), -1);
      state.planMonth = state.planDate.slice(0, 7);
      state.planDateAll = false;
      render();
    });
    if ($("planNextDay")) $("planNextDay").addEventListener("click", function () {
      state.planDate = MockData.addDays(selectedPlanDate(), 1);
      state.planMonth = state.planDate.slice(0, 7);
      state.planDateAll = false;
      render();
    });
    if ($("planAllDates")) $("planAllDates").addEventListener("click", function () {
      state.planDateAll = !state.planDateAll;
      render();
    });
    if ($("planSite")) $("planSite").addEventListener("change", function () { state.planSite = this.value; render(); });
    if ($("planType")) $("planType").addEventListener("change", function () { state.planType = this.value; render(); });
    if ($("planDelayedOnly")) $("planDelayedOnly").addEventListener("change", function () { state.planDelayedOnly = this.checked; render(); });
    if ($("copyPrevPlans")) $("copyPrevPlans").addEventListener("click", function () {
      const targetDate = state.planDateAll ? todayBangkok() : selectedPlanDate();
      runSave(this, function () {
        return API.mutate("copyDailyPlans", { targetDate: targetDate });
      }, "บันทึกสำเร็จ ✓ คัดลอกแผนจากวันก่อน", function (result) {
        state.data = result.data;
        state.planDate = targetDate;
        state.planMonth = targetDate.slice(0, 7);
        state.planDateAll = false;
        const copied = result.result && result.result.copied;
        render();
        if (copied === 0) toast("ไม่มีรายการใหม่ให้คัดลอก เพราะมีแผนซ้ำอยู่แล้ว");
      }).catch(function () {});
    });
    bindPlanRowActions($("view"));
    if ($("planPrevMonth")) $("planPrevMonth").addEventListener("click", function () {
      state.planMonth = shiftPlanMonth(selectedPlanMonth(), -1);
      if (selectedPlanDate().slice(0, 7) !== state.planMonth) state.planDate = state.planMonth + "-01";
      render();
    });
    if ($("planNextMonth")) $("planNextMonth").addEventListener("click", function () {
      state.planMonth = shiftPlanMonth(selectedPlanMonth(), 1);
      if (selectedPlanDate().slice(0, 7) !== state.planMonth) state.planDate = state.planMonth + "-01";
      render();
    });
    if ($("planCalToday")) $("planCalToday").addEventListener("click", function () {
      state.planDate = todayBangkok();
      state.planMonth = state.planDate.slice(0, 7);
      state.planDateAll = false;
      render();
    });
    $("view").querySelectorAll("[data-plan-cal-day]").forEach(function (cell) {
      const date = cell.getAttribute("data-plan-cal-day");
      cell.addEventListener("click", function (ev) {
        if (ev.target.closest("[data-plan-cal-add]")) return;
        selectCalendarDay(date, false);
      });
      cell.addEventListener("mouseenter", function () {
        if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          if (selectedPlanDate() !== date) selectCalendarDay(date, false);
        }
      });
      cell.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          selectCalendarDay(date, false);
        }
      });
    });
    $("view").querySelectorAll("[data-plan-cal-add]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        openPlanFormModal(btn.getAttribute("data-plan-cal-add"));
      });
    });
    if ($("planPrevWeek")) $("planPrevWeek").addEventListener("click", function () {
      state.planDate = MockData.addDays(selectedPlanDate(), state.planWeekSpan === "around" ? -5 : -7);
      render();
    });
    if ($("planNextWeek")) $("planNextWeek").addEventListener("click", function () {
      state.planDate = MockData.addDays(selectedPlanDate(), state.planWeekSpan === "around" ? 5 : 7);
      render();
    });
    $("view").querySelectorAll("[data-plan-span]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.planWeekSpan = btn.getAttribute("data-plan-span"); render(); });
    });
    $("view").querySelectorAll("[data-plan-cell-date]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const date = btn.getAttribute("data-plan-cell-date");
        const addTeam = btn.getAttribute("data-plan-cell-add");
        state.planDate = date;
        state.planDateAll = false;
        if (addTeam) {
          const team = teamById(addTeam);
          state.planEditId = "";
          state.planFormDate = date;
          state.planFormSite = team ? team.siteId : "";
          state.planFormTeam = addTeam;
          state.planDraft = emptyPlanDraft();
          state.planDraft.date = date;
          state.planDraft.teamId = addTeam;
          state.planDraft.siteId = team ? team.siteId : state.planDraft.siteId;
          state.planTab = "form";
        } else {
          state.planTab = "today";
        }
        render();
      });
    });
    if (state.planTab === "form") bindPlanForm();
  }

  function fieldHtml(id, label, control) {
    return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + "</div>";
  }

  function entityEditHtml() {
    const edit = state.entityEdit;
    if (!edit) return "";
    const row = edit.row || {};
    if (edit.kind === "site") {
      const team = (state.data.teams || []).find(function (t) { return t.siteId === row.id; });
      return '<div class="form-grid">' +
        fieldHtml("entType", "ประเภทงาน", '<select id="entType">' + workTypeOptionsHtml(row.type || "construction") + "</select>") +
        fieldHtml("entName", "ชื่องาน", '<input id="entName" value="' + esc(row.name || "") + '">') +
        fieldHtml("entLocation", "สถานที่", '<input id="entLocation" value="' + esc(row.location || "") + '">') +
        fieldHtml("entForeman", "โฟร์แมน / ผู้รับเหมา", '<input id="entForeman" value="' + esc(row.foreman || "") + '">') +
        fieldHtml("entBudget", "งบประมาณ / มูลค่าสัญญา", '<input id="entBudget" type="number" min="0" value="' + esc(row.budget || 0) + '">') +
        fieldHtml("entHeadcount", "จำนวนคน", '<input id="entHeadcount" type="number" min="0" value="' + esc(row.headcount || 0) + '">') +
        fieldHtml("entDue", "กำหนดส่งมอบ", '<input id="entDue" type="date" value="' + esc(row.dueDate || "") + '">') +
        fieldHtml("entTeam", "ชื่อทีม", '<input id="entTeam" value="' + esc(team ? team.name : "") + '">') +
        fieldHtml("entStatus", "สถานะ", '<select id="entStatus"><option value="active"' + (row.status !== "completed" ? " selected" : "") + '>กำลังทำ</option><option value="completed"' + (row.status === "completed" ? " selected" : "") + ">ส่งมอบแล้ว</option></select>") +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "worker") {
      return '<div class="form-grid">' +
        fieldHtml("entCode", "รหัส", '<input id="entCode" value="' + esc(row.code || row.id || "") + '">') +
        fieldHtml("entName", "ชื่อ-นามสกุล", '<input id="entName" value="' + esc(row.name || "") + '">') +
        fieldHtml("entRole", "ตำแหน่ง / ทักษะ", '<input id="entRole" value="' + esc(row.role || "") + '">') +
        fieldHtml("entTeam", "ทีม", '<select id="entTeam"><option value="">— ไม่ระบุทีม —</option>' + (state.data.teams || []).map(function (t) { return '<option value="' + t.id + '"' + (t.id === row.teamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select>") +
        fieldHtml("entRate", "ค่าแรงต่อวัน", '<input id="entRate" type="number" min="0" value="' + esc(row.dailyRate || 0) + '">') +
        fieldHtml("entPhone", "เบอร์โทร", '<input id="entPhone" value="' + esc(row.phone || "") + '">') +
        fieldHtml("entOt", "สูตร OT", '<select id="entOt">' + MockData.otRuleOptions.map(function (opt) { return '<option value="' + opt.id + '"' + ((row.otRule || "global") === opt.id ? " selected" : "") + ">" + esc(opt.label) + "</option>"; }).join("") + "</select>") +
        fieldHtml("entActive", "สถานะ", '<select id="entActive"><option value="true"' + (row.active !== false ? " selected" : "") + '>ทำงาน</option><option value="false"' + (row.active === false ? " selected" : "") + ">พักงาน</option></select>") +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "team") {
      return '<div class="form-grid">' +
        fieldHtml("entName", "ชื่อทีม", '<input id="entName" value="' + esc(row.name || "") + '">') +
        fieldHtml("entSite", "ไซต์", '<select id="entSite">' + (state.data.sites || []).map(function (s) { return '<option value="' + s.id + '"' + (s.id === row.siteId ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") + "</select>") +
        fieldHtml("entType", "ประเภทงาน", '<select id="entType">' + workTypeOptionsHtml(row.workType || "construction") + "</select>") +
        fieldHtml("entForeman", "โฟร์แมน", '<input id="entForeman" value="' + esc(row.foreman || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "workType") {
      return '<div class="form-grid">' + fieldHtml("entName", "ชื่อประเภทงาน", '<input id="entName" value="' + esc(row.label || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "teamLog") {
      return '<div class="form-grid">' +
        fieldHtml("entDate", "วันที่", '<input id="entDate" type="date" value="' + esc(row.date || today()) + '">') +
        '<div class="field span-2"><label for="entNote">สรุปผลงาน</label><textarea id="entNote">' + esc(row.output || "") + "</textarea></div>" +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "progressLog") {
      return '<div class="form-grid">' +
        fieldHtml("entDate", "วันที่", '<input id="entDate" type="date" value="' + esc(row.date || today()) + '">') +
        fieldHtml("entPercent", "ความคืบหน้า (%)", '<input id="entPercent" type="number" min="0" max="100" value="' + esc(row.percent || 0) + '">') +
        '<div class="field span-2"><label for="entNote">สรุปงาน</label><textarea id="entNote">' + esc(row.note || "") + "</textarea></div>" +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "contract") {
      return '<div class="form-grid">' +
        fieldHtml("entName", "ชื่อสัญญา", '<input id="entName" value="' + esc(row.title || "") + '">') +
        fieldHtml("entBudget", "มูลค่าสัญญา", '<input id="entBudget" type="number" min="0" value="' + esc(row.totalValue || 0) + '">') +
        fieldHtml("entDue", "กำหนดส่ง", '<input id="entDue" type="date" value="' + esc(row.dueDate || "") + '">') +
        fieldHtml("entPercent", "ความคืบหน้า (%)", '<input id="entPercent" type="number" min="0" max="100" value="' + esc(row.progress || 0) + '">') +
        fieldHtml("entStatus", "สถานะ", '<select id="entStatus"><option value="active"' + (row.status !== "completed" ? " selected" : "") + '>กำลังทำ</option><option value="completed"' + (row.status === "completed" ? " selected" : "") + ">เสร็จแล้ว</option></select>") +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "milestone") {
      return '<div class="form-grid">' +
        fieldHtml("entName", "ชื่องวดงาน", '<input id="entName" value="' + esc(row.name || "") + '">') +
        fieldHtml("entAmount", "จำนวนเงิน", '<input id="entAmount" type="number" min="0" value="' + esc(row.amount || 0) + '">') +
        fieldHtml("entDue", "ครบกำหนด", '<input id="entDue" type="date" value="' + esc(row.dueDate || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "variation") {
      return '<div class="form-grid">' +
        fieldHtml("entType", "ประเภท", '<select id="entType"><option value="add"' + (row.type === "add" ? " selected" : "") + '>งานเพิ่ม</option><option value="reduce"' + (row.type === "reduce" ? " selected" : "") + '>งานลด</option><option value="fix"' + (row.type === "fix" ? " selected" : "") + ">งานแก้ไข</option></select>") +
        fieldHtml("entName", "ชื่องาน", '<input id="entName" value="' + esc(row.title || "") + '">') +
        fieldHtml("entAmount", "จำนวนเงิน", '<input id="entAmount" type="number" min="0" value="' + esc(row.amount || 0) + '">') +
        fieldHtml("entDate", "วันที่", '<input id="entDate" type="date" value="' + esc(row.date || today()) + '">') +
        fieldHtml("entNote", "หมายเหตุ", '<input id="entNote" value="' + esc(row.note || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "advance") {
      const locked = row.status === "deducted";
      return (locked ? '<p class="note">รายการนี้หักรอบจ่ายแล้ว จึงแก้ได้เฉพาะหมายเหตุ</p>' : "") +
        '<div class="form-grid">' +
        fieldHtml("entType", "ประเภทการเบิก", '<select id="entType"' + (locked ? " disabled" : "") + '><option value="wage"' + (row.type === "wage" ? " selected" : "") + '>เบิกล่วงหน้าค่าแรง</option><option value="contract"' + (row.type === "contract" ? " selected" : "") + '>เบิกงวดงานเหมา</option><option value="emergency"' + (row.type === "emergency" ? " selected" : "") + ">เบิกฉุกเฉิน</option></select>") +
        fieldHtml("entAmount", "จำนวนเงิน", '<input id="entAmount" type="number" min="0" value="' + esc(row.amount || 0) + '"' + (locked ? " disabled" : "") + ">") +
        fieldHtml("entNote", "หมายเหตุ", '<input id="entNote" value="' + esc(row.note || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    if (edit.kind === "bonus") {
      return '<div class="form-grid">' +
        fieldHtml("entDate", "วันที่", '<input id="entDate" type="date" value="' + esc(row.date || today()) + '">') +
        fieldHtml("entType", "ประเภทเงินเพิ่ม", '<select id="entType">' + MockData.bonusCategories.map(function (c) { return '<option value="' + c.id + '"' + (c.id === row.category ? " selected" : "") + ">" + esc(c.label) + "</option>"; }).join("") + "</select>") +
        fieldHtml("entAmount", "จำนวนเงิน", '<input id="entAmount" type="number" min="0" value="' + esc(row.amount || 0) + '">') +
        fieldHtml("entNote", "เหตุผล", '<input id="entNote" value="' + esc(row.reason || "") + '">') +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveEntityEdit" type="button">บันทึกการแก้ไข</button><button class="btn" id="cancelEntityEdit" type="button">ยกเลิก</button></div>';
    }
    return "";
  }

  function openEntityEdit(kind, row, title) {
    if (!row) return toast("ไม่พบรายการ", true, true);
    state.entityEdit = { kind: kind, row: Object.assign({}, row) };
    if ($("entityEditTitle")) $("entityEditTitle").textContent = title || "แก้ไขรายการ";
    if ($("entityEditBody")) $("entityEditBody").innerHTML = entityEditHtml();
    bindEntityEditForm();
    $("entityEditModal").classList.add("open");
  }

  function closeEntityEdit() {
    if ($("entityEditModal")) $("entityEditModal").classList.remove("open");
    state.entityEdit = null;
    if ($("entityEditBody")) $("entityEditBody").innerHTML = "";
  }

  function bindEntityEditForm() {
    if ($("cancelEntityEdit")) $("cancelEntityEdit").addEventListener("click", closeEntityEdit);
    if ($("saveEntityEdit")) $("saveEntityEdit").addEventListener("click", saveEntityEdit);
  }

  function saveEntityEdit() {
    const edit = state.entityEdit;
    if (!edit) return;
    const row = edit.row || {};
    let action = "";
    let payload = { id: row.id };
    let okText = "บันทึกการแก้ไขแล้ว";
    if (edit.kind === "site") {
      const name = ($("entName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่องาน", true, true);
      action = "updateSite";
      payload = {
        id: row.id,
        type: $("entType").value,
        name: name,
        location: $("entLocation").value.trim(),
        foreman: $("entForeman").value.trim(),
        budget: Number($("entBudget").value) || 0,
        headcount: Number($("entHeadcount").value) || 0,
        dueDate: $("entDue").value,
        teamName: $("entTeam").value.trim(),
        status: $("entStatus").value
      };
      okText = "บันทึกสำเร็จ ✓ แก้ไขงาน " + name;
    } else if (edit.kind === "worker") {
      const name = ($("entName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อคนงาน", true, true);
      action = "updateWorker";
      payload = {
        id: row.id,
        currentName: row.name,
        name: name,
        rename: true,
        fullEdit: true,
        code: $("entCode").value.trim(),
        role: $("entRole").value.trim() || "กรรมกร",
        teamId: $("entTeam").value,
        dailyRate: Number($("entRate").value) || 0,
        phone: $("entPhone").value.trim(),
        otRule: $("entOt").value,
        active: $("entActive").value !== "false"
      };
      okText = "บันทึกสำเร็จ ✓ แก้ไขคนงาน " + name;
    } else if (edit.kind === "team") {
      const name = ($("entName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อทีม", true, true);
      action = "updateTeam";
      payload = { id: row.id, name: name, siteId: $("entSite").value, workType: $("entType").value, foreman: $("entForeman").value.trim() };
      okText = "บันทึกสำเร็จ ✓ แก้ไขทีม " + name;
    } else if (edit.kind === "workType") {
      const label = ($("entName").value || "").trim();
      if (!label) return toast("กรุณาใส่ชื่อประเภทงาน", true, true);
      action = "updateWorkType";
      payload = { id: row.id, label: label };
      okText = "บันทึกสำเร็จ ✓ แก้ไขประเภทงาน " + label;
    } else if (edit.kind === "teamLog") {
      action = "updateTeamLog";
      payload = { id: row.id, date: $("entDate").value, output: $("entNote").value.trim() };
    } else if (edit.kind === "progressLog") {
      action = "updateProgressLog";
      payload = { id: row.id, date: $("entDate").value, percent: Number($("entPercent").value) || 0, note: $("entNote").value.trim() };
    } else if (edit.kind === "contract") {
      action = "updateContract";
      payload = { id: row.id, title: $("entName").value.trim(), totalValue: Number($("entBudget").value) || 0, dueDate: $("entDue").value, progress: Number($("entPercent").value) || 0, status: $("entStatus").value };
    } else if (edit.kind === "milestone") {
      action = "updateMilestone";
      payload = { id: row.id, name: $("entName").value.trim(), amount: Number($("entAmount").value) || 0, dueDate: $("entDue").value };
    } else if (edit.kind === "variation") {
      action = "updateVariation";
      payload = { id: row.id, type: $("entType").value, title: $("entName").value.trim(), amount: Number($("entAmount").value) || 0, date: $("entDate").value, note: $("entNote").value.trim() };
    } else if (edit.kind === "advance") {
      action = "updateAdvance";
      payload = { id: row.id, note: $("entNote").value.trim() };
      if (row.status !== "deducted") {
        payload.type = $("entType").value;
        payload.amount = Number($("entAmount").value) || 0;
      }
    } else if (edit.kind === "bonus") {
      action = "updateBonus";
      payload = { id: row.id, date: $("entDate").value, category: $("entType").value, amount: Number($("entAmount").value) || 0, reason: $("entNote").value.trim() };
    }
    if (!action) return;
    runSave($("saveEntityEdit"), function () {
      return API.mutate(action, payload);
    }, okText, function (result) {
      state.data = result.data;
      closeEntityEdit();
      state.preserveScroll = true;
      render();
    }).catch(function () {});
  }

  function openEntityDelete(kind, row, extra) {
    if (!row) return toast("ไม่พบรายการ", true, true);
    const copy = API.entityDeleteConfirm ? API.entityDeleteConfirm(kind, row, extra) : {
      title: "ยืนยันการลบ",
      body: "ต้องการลบรายการนี้หรือไม่ การลบนี้ย้อนกลับไม่ได้",
      confirmLabel: "ยืนยันลบ",
      cancelLabel: "ยกเลิก"
    };
    state.entityDelete = { kind: kind, row: row, extra: extra || {} };
    if ($("entityDeleteTitle")) $("entityDeleteTitle").textContent = copy.title;
    if ($("entityDeleteBody")) $("entityDeleteBody").textContent = copy.body;
    if ($("confirmEntityDeleteBtn")) $("confirmEntityDeleteBtn").textContent = copy.confirmLabel;
    if ($("cancelEntityDeleteBtn")) $("cancelEntityDeleteBtn").textContent = copy.cancelLabel;
    $("entityDeleteModal").classList.add("open");
  }

  function closeEntityDelete() {
    if ($("entityDeleteModal")) $("entityDeleteModal").classList.remove("open");
    state.entityDelete = null;
  }

  function confirmEntityDelete() {
    const pending = state.entityDelete;
    if (!pending) return closeEntityDelete();
    const row = pending.row || {};
    const kind = pending.kind;
    const actions = {
      site: "deleteSite",
      worker: "deleteWorker",
      workType: "deleteWorkType",
      team: "deleteTeam",
      attendance: "deleteAttendance",
      teamLog: "deleteTeamLog",
      progressLog: "deleteProgressLog",
      contract: "deleteContract",
      milestone: "deleteMilestone",
      variation: "deleteVariation",
      advance: "deleteAdvance",
      bonus: "deleteBonus",
      plan: "deleteDailyPlan",
      phase: "deleteSitePhase",
      outbox: ""
    };
    const btn = $("confirmEntityDeleteBtn");
    if (kind === "outbox") {
      runSave(btn, async function () {
        const data = await API.discardFailedOutbox();
        return { data: data || state.data };
      }, "ลบรายการที่พังแล้ว", function (result) {
        if (result && result.data) state.data = result.data;
        closeEntityDelete();
        refreshSyncStatus();
        render();
      }).catch(function () {});
      return;
    }
    const action = actions[kind];
    if (!action) return closeEntityDelete();
    const payload = kind === "phase"
      ? { siteId: pending.extra.siteId || state.siteId, phaseName: row.name }
      : { id: row.id };
    runSave(btn, function () {
      return API.mutate(action, payload);
    }, "บันทึกสำเร็จ ✓ ลบแล้ว", function (result) {
      state.data = result.data;
      if (kind === "site" && state.siteId === row.id) state.siteId = "";
      if (kind === "contract" && state.contractId === row.id) state.contractId = "";
      if (kind === "attendance") clearAttendanceDrafts();
      closeEntityDelete();
      state.preserveScroll = true;
      render();
    }).catch(function () {});
  }

  function siteDeleteWarning(site) {
    const summary = API.siteLinkSummary ? API.siteLinkSummary(state.data, site.id) : {};
    const bits = [];
    if (summary.workers) bits.push(summary.workers + " คนงานจะถูกย้ายออกจากทีม");
    if (summary.contracts) bits.push(summary.contracts + " สัญญา");
    if (summary.plans) bits.push(summary.plans + " แผนงาน");
    if (summary.attendance) bits.push(summary.attendance + " บันทึกเช็กชื่อ");
    return bits.length ? "รายการที่ผูกอยู่จะถูกลบหรือยกเลิกการผูก: " + bits.join(", ") + "." : "";
  }

  function bindEntityCrud() {
    const view = $("view");
    if (!view) return;
    view.querySelectorAll("[data-edit-site]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const site = siteById(btn.getAttribute("data-edit-site"));
        openEntityEdit("site", site, "แก้ไขงาน / ไซต์");
      });
    });
    view.querySelectorAll("[data-del-site]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const site = siteById(btn.getAttribute("data-del-site"));
        openEntityDelete("site", site, { warning: site ? siteDeleteWarning(site) : "" });
      });
    });
    view.querySelectorAll("[data-edit-worker]").forEach(function (btn) {
      btn.addEventListener("click", function () { openEntityEdit("worker", workerById(btn.getAttribute("data-edit-worker")), "แก้ไขคนงาน"); });
    });
    view.querySelectorAll("[data-del-worker]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const worker = workerById(btn.getAttribute("data-del-worker"));
        openEntityDelete("worker", worker, { warning: "บันทึกเช็กชื่อ รายการเบิก และเงินเพิ่มของคนนี้จะถูกลบด้วย" });
      });
    });
    view.querySelectorAll("[data-edit-team]").forEach(function (btn) {
      btn.addEventListener("click", function () { openEntityEdit("team", teamById(btn.getAttribute("data-edit-team")), "แก้ไขทีม"); });
    });
    view.querySelectorAll("[data-del-team]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const team = teamById(btn.getAttribute("data-del-team"));
        openEntityDelete("team", team, { warning: "คนงานในทีมจะถูกย้ายเป็นไม่ระบุทีม และแผนงานกับเช็กชื่อของทีมนี้จะถูกลบ" });
      });
    });
    view.querySelectorAll("[data-edit-worktype]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = workTypes().find(function (item) { return item.id === btn.getAttribute("data-edit-worktype"); });
        openEntityEdit("workType", row, "แก้ไขประเภทงาน");
      });
    });
    view.querySelectorAll("[data-del-worktype]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = workTypes().find(function (item) { return item.id === btn.getAttribute("data-del-worktype"); });
        openEntityDelete("workType", row, { warning: "งานและทีมที่ใช้ประเภทนี้อยู่จะถูกเปลี่ยนเป็นก่อสร้าง" });
      });
    });
    view.querySelectorAll("[data-del-att]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-del-att");
        openEntityDelete("attendance", { id: id, name: (btn.getAttribute("data-att-name") || "คนงาน") + " · " + state.attendanceDate });
      });
    });
    view.querySelectorAll("[data-edit-teamlog]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.teamLogs || []).find(function (l) { return l.id === btn.getAttribute("data-edit-teamlog"); });
        openEntityEdit("teamLog", row, "แก้ไขผลงานทีม");
      });
    });
    view.querySelectorAll("[data-del-teamlog]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.teamLogs || []).find(function (l) { return l.id === btn.getAttribute("data-del-teamlog"); });
        openEntityDelete("teamLog", row ? { id: row.id, name: row.output || row.date } : null);
      });
    });
    view.querySelectorAll("[data-edit-progress]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.progressLogs || []).find(function (l) { return l.id === btn.getAttribute("data-edit-progress"); });
        openEntityEdit("progressLog", row, "แก้ไขบันทึกความคืบหน้า");
      });
    });
    view.querySelectorAll("[data-del-progress]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.progressLogs || []).find(function (l) { return l.id === btn.getAttribute("data-del-progress"); });
        openEntityDelete("progressLog", row ? { id: row.id, name: (row.note || "ความคืบหน้า") + " · " + row.date } : null);
      });
    });
    view.querySelectorAll("[data-edit-contract]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const row = (state.data.contracts || []).find(function (c) { return c.id === btn.getAttribute("data-edit-contract"); });
        openEntityEdit("contract", row, "แก้ไขสัญญา");
      });
    });
    view.querySelectorAll("[data-del-contract]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const row = (state.data.contracts || []).find(function (c) { return c.id === btn.getAttribute("data-del-contract"); });
        openEntityDelete("contract", row, { warning: "งวดงาน งานเพิ่ม-ลด และบันทึกความคืบหน้าของสัญญานี้จะถูกลบด้วย" });
      });
    });
    view.querySelectorAll("[data-edit-ms]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.milestones || []).find(function (m) { return m.id === btn.getAttribute("data-edit-ms"); });
        openEntityEdit("milestone", row, "แก้ไขงวดงาน");
      });
    });
    view.querySelectorAll("[data-del-ms]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.milestones || []).find(function (m) { return m.id === btn.getAttribute("data-del-ms"); });
        openEntityDelete("milestone", row);
      });
    });
    view.querySelectorAll("[data-edit-vo]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.variations || []).find(function (v) { return v.id === btn.getAttribute("data-edit-vo"); });
        openEntityEdit("variation", row, "แก้ไขงานเพิ่ม-ลด");
      });
    });
    view.querySelectorAll("[data-del-vo]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.variations || []).find(function (v) { return v.id === btn.getAttribute("data-del-vo"); });
        openEntityDelete("variation", row);
      });
    });
    view.querySelectorAll("[data-edit-adv]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.advances || []).find(function (a) { return a.id === btn.getAttribute("data-edit-adv"); });
        const worker = row ? workerById(row.workerId) : null;
        openEntityEdit("advance", row, "แก้ไขรายการเบิก" + (worker ? " · " + worker.name : ""));
      });
    });
    view.querySelectorAll("[data-del-adv]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.advances || []).find(function (a) { return a.id === btn.getAttribute("data-del-adv"); });
        const worker = row ? workerById(row.workerId) : null;
        openEntityDelete("advance", row ? { id: row.id, name: (worker ? worker.name : row.workerId) + " · " + baht(row.amount) } : null, {
          warning: row && row.status === "deducted" ? "รายการนี้หักรอบจ่ายแล้ว การลบจะเอายอดเบิกนี้ออกจากประวัติ" : ""
        });
      });
    });
    view.querySelectorAll("[data-edit-bonus]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = (state.data.bonuses || []).find(function (b) { return b.id === btn.getAttribute("data-edit-bonus"); });
        openEntityEdit("bonus", row, "แก้ไขเงินเพิ่มพิเศษ");
      });
    });
  }

  function render() {
    const y = window.scrollY;
    destroyCharts();
    renderNav();
    const view = $("view");
    if (state.loading) {
      view.innerHTML = '<div class="card empty">กำลังโหลดข้อมูล...</div>';
      return;
    }
    if (state.error) {
      view.innerHTML = '<div class="card empty">' + esc(state.error) + "</div>";
      return;
    }
    if (state.view === "overview") view.innerHTML = overviewHtml();
    else if (state.view === "attendance") view.innerHTML = attendanceHtml();
    else if (state.view === "plans") view.innerHTML = plansHtml();
    else if (state.view === "construction") view.innerHTML = constructionHtml();
    else if (state.view === "contracts") view.innerHTML = contractsHtml();
    else if (state.view === "advances") view.innerHTML = payrollHtml();
    else if (state.view === "finance") view.innerHTML = financeHtml();
    else view.innerHTML = setupHtml();
    if (state.view === "overview") drawOverviewCharts();
    if (state.view === "finance") drawFinanceCharts();
    if (state.view === "plans") drawPlanCharts();
    if (state.planFormModal) renderPlanFormModal();
    bindView();
    if (state.preserveScroll) {
      window.scrollTo(0, y);
      state.preserveScroll = false;
    }
  }

  async function saveAttendance(workerId, patch) {
    const worker = workerById(workerId);
    const current = attOf(state.attendanceDate, workerId) || { status: "present", otHours: 0 };
    const status = patch.status || current.status || "present";
    const otHours = patch.otHours != null ? patch.otHours : (current.otHours || 0);
    try {
      const result = await API.mutate("saveAttendanceBatch", {
        date: state.attendanceDate,
        records: [{ workerId: workerId, teamId: worker.teamId, status: status, otHours: status === "absent" ? 0 : otHours }]
      });
      state.data = result.data;
      toast(queuedToast(result, "บันทึกสำเร็จ ✓ เช็กชื่อ " + (worker ? worker.name : workerId)));
      state.preserveScroll = true;
      render();
    } catch (err) {
      toast("บันทึกไม่สำเร็จ: " + err.message, true, true);
    }
  }

  function bindView() {
    const view = $("view");

    view.querySelectorAll("[data-go]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.getAttribute("data-go");
        const setupTab = btn.getAttribute("data-setup-tab");
        const focus = btn.getAttribute("data-focus");
        if (state.view === "setup") {
          if (setupTab) state.setupTab = setupTab;
          else if (focus === "otSettingsCard") state.setupTab = "wages";
          else if (focus === "jobForm" || focus === "workerForm") state.setupTab = "registry";
        }
        location.hash = state.view;
        render();
        if (focus && $(focus)) $(focus).scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    view.querySelectorAll("[data-lightbox]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        openLightbox(btn.getAttribute("data-lightbox"), btn.getAttribute("data-title"));
      });
    });

    if (state.view === "overview") bindOverview();
    if (state.view === "attendance") bindAttendance();
    if (state.view === "plans") bindPlans();
    if (state.view === "construction") bindConstruction();
    if (state.view === "contracts") bindContracts();
    if (state.view === "advances") bindPayroll();
    if (state.view === "finance") bindFinance();
    if (state.view === "setup") bindSetup();
    bindEntityCrud();
  }

  function bindOverview() {
    const view = $("view");
    view.querySelectorAll("[data-job-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.overviewJobFilter = btn.getAttribute("data-job-filter") || "active";
        state.preserveScroll = true;
        render();
      });
    });
    view.querySelectorAll("[data-open-job]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openJobProgress(btn.getAttribute("data-open-job"));
      });
    });
  }

  function bindAttendance() {
    $("view").querySelectorAll("[data-att-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.attendanceTab = btn.getAttribute("data-att-tab");
        render();
      });
    });
    if (state.attendanceTab === "summary") {
      bindAttendanceSummary();
      return;
    }
    $("attTeam").addEventListener("change", function () { state.attendanceTeamId = this.value; clearAttendanceDrafts(); render(); });
    $("attDate").addEventListener("change", function () { state.attendanceDate = this.value; clearAttendanceDrafts(); render(); });
    $("attSearch").addEventListener("input", function () {
      state.attendanceSearch = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("attSearch");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("hideNormal").addEventListener("change", function () { state.hideNormal = this.checked; render(); });
    $("markAllPresent").addEventListener("click", function () {
      if (isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId)) {
        workersOf(state.attendanceTeamId).forEach(function (w) {
          setAttendanceDraft(w.id, { status: "present", otHours: 0 });
        });
        state.preserveScroll = true;
        render();
        return;
      }
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        return { workerId: w.id, teamId: w.teamId, status: "present", otHours: 0 };
      });
      runSave(this, function () {
        return API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records });
      }, "บันทึกสำเร็จ ✓ มาครบทั้งทีม").catch(function () {});
    });
    $("copyYesterday").addEventListener("click", function () {
      const y = MockData.addDays(state.attendanceDate, -1);
      if (isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId)) {
        workersOf(state.attendanceTeamId).forEach(function (w) {
          const prev = attOf(y, w.id);
          setAttendanceDraft(w.id, { status: prev ? prev.status : "present", otHours: prev ? prev.otHours : 0 });
        });
        state.preserveScroll = true;
        render();
        return;
      }
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        const prev = attOf(y, w.id);
        return { workerId: w.id, teamId: w.teamId, status: prev ? prev.status : "present", otHours: prev ? prev.otHours : 0 };
      });
      runSave(this, function () {
        return API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records });
      }, "บันทึกสำเร็จ ✓ คัดลอกจากเมื่อวาน").catch(function () {});
    });
    $("confirmTeam").addEventListener("click", function () {
      if (this.disabled) return;
      const dirty = hasAttendanceDrafts();
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        const a = attViewOf(state.attendanceDate, w.id);
        return { workerId: w.id, teamId: w.teamId, status: a ? a.status : "present", otHours: a ? a.otHours : 0 };
      });
      runSave(this, function () {
        return API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records, confirmTeamId: state.attendanceTeamId });
      }, dirty ? "บันทึกสำเร็จ ✓ บันทึกการแก้ไขเช็กชื่อแล้ว" : "บันทึกสำเร็จ ✓ ยืนยันเช็กชื่อทีมแล้ว", function (result) {
        if (result && result.data) state.data = result.data;
        clearAttendanceDrafts();
        state.preserveScroll = true;
        render();
      }, { skipFlash: true }).catch(function () {});
    });
    $("view").querySelectorAll(".worker-row").forEach(function (row) {
      const id = row.getAttribute("data-worker");
      row.querySelectorAll("[data-att]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId)) {
            setAttendanceDraft(id, { status: btn.getAttribute("data-att") });
            state.preserveScroll = true;
            render();
            return;
          }
          saveAttendance(id, { status: btn.getAttribute("data-att") });
        });
      });
      row.querySelectorAll("[data-ot]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId)) {
            setAttendanceDraft(id, { otHours: Number(btn.getAttribute("data-ot")) });
            state.preserveScroll = true;
            render();
            return;
          }
          saveAttendance(id, { otHours: Number(btn.getAttribute("data-ot")) });
        });
      });
      const otSelect = row.querySelector("[data-ot-select]");
      if (otSelect) {
        otSelect.addEventListener("change", function () {
          if (isTeamAttendanceConfirmed(state.attendanceDate, state.attendanceTeamId)) {
            setAttendanceDraft(id, { otHours: Number(otSelect.value) });
            state.preserveScroll = true;
            render();
            return;
          }
          saveAttendance(id, { otHours: Number(otSelect.value) });
        });
      }
    });
    $("saveTeamLog").addEventListener("click", function () {
      const btn = this;
      runSave(btn, async function () {
        const photos = await readPhotos($("teamPhotos"));
        return API.mutate("addTeamLog", {
          date: state.attendanceDate,
          teamId: state.attendanceTeamId,
          output: $("teamOutput").value.trim(),
          photos: photos
        });
      }, "บันทึกสำเร็จ ✓ ผลงานทีม").catch(function () {});
    });
  }

  function bindAttendanceSummary() {
    $("view").querySelectorAll("[data-att-period]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.attSummaryPeriod = btn.getAttribute("data-att-period");
        if (state.attSummaryPeriod !== "custom") {
          state.attSummaryStart = "";
          state.attSummaryEnd = "";
        }
        render();
      });
    });
    if ($("attSummaryStart")) $("attSummaryStart").addEventListener("change", function () {
      state.attSummaryPeriod = "custom";
      state.attSummaryStart = this.value;
      render();
    });
    if ($("attSummaryEnd")) $("attSummaryEnd").addEventListener("change", function () {
      state.attSummaryPeriod = "custom";
      state.attSummaryEnd = this.value;
      render();
    });
    if ($("attSummarySite")) $("attSummarySite").addEventListener("change", function () {
      state.attSummarySiteId = this.value;
      state.attSummaryTeamId = "";
      state.attSummaryWorkerId = "";
      render();
    });
    if ($("attSummaryTeam")) $("attSummaryTeam").addEventListener("change", function () {
      state.attSummaryTeamId = this.value;
      state.attSummaryWorkerId = "";
      render();
    });
    if ($("attSummaryWorker")) $("attSummaryWorker").addEventListener("change", function () {
      state.attSummaryWorkerId = this.value;
      render();
    });
    $("view").querySelectorAll("[data-att-summary-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.attSummaryView = btn.getAttribute("data-att-summary-view");
        render();
      });
    });
    $("view").querySelectorAll("[data-att-edit-day]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.attendanceDate = btn.getAttribute("data-att-edit-day");
        state.attendanceTeamId = btn.getAttribute("data-att-edit-team") || state.attendanceTeamId;
        state.attendanceTab = "daily";
        clearAttendanceDrafts();
        render();
      });
    });
    if ($("printAttSummary")) $("printAttSummary").addEventListener("click", function () {
      window.print();
    });
  }

  async function addPhaseFromInput(inputId, button) {
    const name = ($(inputId) && $(inputId).value.trim()) || "";
    if (!name) return toast("กรุณาใส่ชื่อเฟสงาน", true, true);
    await runSave(button, function () {
      return API.mutate("addSitePhase", { siteId: state.siteId, name: name });
    }, 'เพิ่มเฟสงาน "' + name + '" แล้ว ✓', function (result) {
      state.data = result.data;
      state.progPhaseName = name;
      state.newPhaseName = "";
      render();
    });
  }

  function bindConstruction() {
    $("view").querySelectorAll("[data-site]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.siteId = btn.getAttribute("data-site"); state.progPhaseName = ""; render(); });
    });
    const slider = $("progPercent");
    if (slider) slider.addEventListener("input", function () { $("progPercentLabel").textContent = slider.value + "%"; });
    const phaseSelect = $("progPhase");
    if (phaseSelect) phaseSelect.addEventListener("change", function () {
      state.progPhaseName = phaseSelect.value;
      const opt = phaseSelect.options[phaseSelect.selectedIndex];
      $("progPhasePercent").value = opt ? (opt.getAttribute("data-progress") || "0") : "0";
    });
    ["newPhaseName", "newPhaseNameInline"].forEach(function (id) {
      if ($(id)) $(id).addEventListener("input", function () { state.newPhaseName = this.value; });
    });
    if ($("addPhaseBtn")) $("addPhaseBtn").addEventListener("click", function () { addPhaseFromInput("newPhaseName", this).catch(function () {}); });
    if ($("addPhaseBtnInline")) $("addPhaseBtnInline").addEventListener("click", function () { addPhaseFromInput("newPhaseNameInline", this).catch(function () {}); });
    $("view").querySelectorAll("[data-del-phase]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const name = btn.getAttribute("data-del-phase");
        openEntityDelete("phase", { id: name, name: name }, { siteId: state.siteId });
      });
    });
    const save = $("saveProgress");
    if (save) save.addEventListener("click", function () {
      runSave(save, async function () {
        const photos = await readPhotos($("progPhotos"));
        const phaseName = $("progPhase") ? $("progPhase").value : "";
        const phaseProgress = $("progPhasePercent") ? Number($("progPhasePercent").value) || 0 : 0;
        const result = await API.mutate("addProgressLog", {
          siteId: state.siteId,
          teamId: $("progTeam").value,
          percent: Number($("progPercent").value) || 0,
          phaseName: phaseName,
          phaseProgress: phaseProgress,
          note: $("progNote").value.trim(),
          photos: photos,
          date: today()
        });
        if (phaseName) {
          return API.mutate("updateSitePhase", {
            siteId: state.siteId,
            phaseName: phaseName,
            progress: phaseProgress
          });
        }
        return result;
      }, "บันทึกสำเร็จ ✓ ความคืบหน้าไซต์").catch(function () {});
    });
  }

  function bindContracts() {
    $("contractSite").addEventListener("change", function () {
      state.contractSiteId = this.value;
      state.contractId = "";
      render();
    });
    $("view").querySelectorAll("[data-contract]").forEach(function (row) {
      row.addEventListener("click", function () { state.contractId = row.getAttribute("data-contract"); render(); });
    });
    $("view").querySelectorAll("[data-toggle-ms]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const msId = btn.getAttribute("data-toggle-ms");
        runOptimistic(btn, function () {
          const ms = (state.data.milestones || []).find(function (m) { return m.id === msId; });
          if (!ms) return;
          const paid = ms.status !== "paid";
          ms.status = paid ? "paid" : "pending";
          ms.paidAt = paid ? today() : "";
          const contract = (state.data.contracts || []).find(function (c) { return c.id === ms.contractId; });
          if (contract) {
            const all = (state.data.milestones || []).filter(function (m) { return m.contractId === contract.id; });
            const done = all.filter(function (m) { return m.status === "paid"; });
            contract.paidAmount = done.reduce(function (s, m) { return s + (Number(m.amount) || 0); }, 0);
            contract.progress = all.length ? Math.round((done.length / all.length) * 100) : contract.progress;
            contract.status = all.length && done.length === all.length ? "completed" : "active";
          }
        }, function () {
          return API.mutate("toggleMilestone", { id: msId });
        }, "✓ บันทึกแล้ว · อัปเดตงวดงาน").catch(function () {});
      });
    });
    const saveVo = $("saveVo");
    if (saveVo) saveVo.addEventListener("click", function () {
      const title = $("voTitle").value.trim();
      if (!title) return toast("กรุณาใส่ชื่องาน", true, true);
      runSave(saveVo, function () {
        return API.mutate("addVariation", {
          contractId: state.contractId,
          type: $("voType").value,
          title: title,
          amount: Number($("voAmount").value) || 0,
          note: $("voNote").value.trim(),
          date: today()
        });
      }, "บันทึกสำเร็จ ✓ VO " + title).catch(function () {});
    });
    const saveProg = $("saveContractProgress");
    if (saveProg) saveProg.addEventListener("click", function () {
      runSave(saveProg, async function () {
        const contract = state.data.contracts.find(function (c) { return c.id === state.contractId; });
        const photos = await readPhotos($("cPhotos"));
        return API.mutate("addProgressLog", {
          siteId: contract ? contract.siteId : "",
          teamId: contract ? contract.teamId : "",
          contractId: state.contractId,
          percent: Number($("cProg").value) || 0,
          note: $("cNote").value.trim(),
          photos: photos,
          date: $("cDate").value || today()
        });
      }, "บันทึกสำเร็จ ✓ ความคืบหน้างานเหมา").catch(function () {});
    });
  }

  function readOtDraftFromForm() {
    return MockData.normalizeOtSettings({
      mode: $("otMode") ? $("otMode").value : "multiplier",
      multiplier: $("otMultiplier") ? $("otMultiplier").value : 1.5,
      workHoursPerDay: $("otHoursDay") ? $("otHoursDay").value : 8,
      fixedRate: $("otFixedRate") ? $("otFixedRate").value : 120,
      rounding: $("otRounding") ? $("otRounding").value : "round",
      allowWorkerOverride: $("otAllowOverride") ? $("otAllowOverride").checked : true,
      autoSyncFinance: $("otAutoFinance") ? $("otAutoFinance").checked : true
    });
  }

  function refreshBonusSummary() {
    const visibleCount = $("view").querySelectorAll(".bonus-row").length;
    const stats = bonusDraftStats({ length: visibleCount });
    stats.shown = visibleCount;
    if ($("bonusSummary")) $("bonusSummary").textContent = "แสดง " + stats.shown + " คน · กรอกยอดแล้ว " + stats.filled + " คน (รวม " + money(stats.sum) + ")";
    if ($("saveBonuses")) $("saveBonuses").textContent = "บันทึกเงินเพิ่ม (" + stats.filled + " คน · " + money(stats.sum) + ")";
  }

  function bindPayroll() {
    $("view").querySelectorAll("[data-pay-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.payrollTab = btn.getAttribute("data-pay-tab");
        render();
      });
    });
    if (state.payrollTab === "summary") {
      if ($("payTeam")) $("payTeam").addEventListener("change", function () { state.payTeamId = this.value; render(); });
      if ($("payPeriod")) $("payPeriod").addEventListener("change", function () { state.payPeriod = this.value; render(); });
      if ($("payStart")) $("payStart").addEventListener("change", function () { state.payStart = this.value; render(); });
      if ($("payEnd")) $("payEnd").addEventListener("change", function () { state.payEnd = this.value; render(); });
      if ($("payAllPayroll")) $("payAllPayroll").addEventListener("click", function () {
        openPayrollPayModal(payablePayrollRows().map(function (row) { return row.worker.id; }));
      });
      $("view").querySelectorAll("[data-pay-worker]").forEach(function (btn) {
        btn.addEventListener("click", function () { openPayrollPayModal([btn.getAttribute("data-pay-worker")]); });
      });
    }
    if (state.payrollTab === "advances") bindAdvances();
    if (state.payrollTab === "bonuses") bindBonuses();
    if (state.payrollTab === "history") {
      $("view").querySelectorAll("[data-void-payout]").forEach(function (btn) {
        btn.addEventListener("click", function () { openPayrollVoidModal(btn.getAttribute("data-void-payout")); });
      });
    }
  }

  function payrollPaySelection() {
    const range = payPeriodRange();
    return (state.payWorkerIds || []).map(function (id) {
      const worker = workerById(id);
      if (!worker) return null;
      return { worker: worker, pay: workerPeriodPay(worker, range.start, range.end) };
    }).filter(function (row) { return row && row.pay.remain > 0; });
  }

  function renderPayrollPayModal() {
    const range = payPeriodRange();
    const rows = payrollPaySelection();
    const total = rows.reduce(function (s, row) { return s + row.pay.remain; }, 0);
    if ($("payrollPayRange")) {
      $("payrollPayRange").textContent = "ปิดยอดช่วง " + range.start + " ถึง " + range.end + " · " + range.label;
    }
    if ($("payrollPaySummary")) {
      $("payrollPaySummary").innerHTML = "จ่าย <b>" + rows.length + " คน</b> · รวม <b class='num'>" + money(total) + "</b>";
    }
    if ($("payrollPayPeople")) {
      $("payrollPayPeople").innerHTML = rows.length ? rows.map(function (row) {
        return "<div>" + esc(row.worker.name) + " · คงเหลือ " + money(row.pay.remain) + "</div>";
      }).join("") : "<div>ไม่มียอดรอจ่ายในช่วงนี้</div>";
    }
    if ($("payrollAccount")) {
      const accounts = (state.data.accounts || []).filter(function (a) { return a.active !== false; });
      if (!state.payAccountId || !accounts.some(function (a) { return a.id === state.payAccountId; })) {
        state.payAccountId = (accounts[0] && accounts[0].id) || "ACC-02";
      }
      $("payrollAccount").innerHTML = financeAccountOptions(state.payAccountId);
    }
    if ($("payrollPaidAt") && !$("payrollPaidAt").value) $("payrollPaidAt").value = state.payPaidAt || today();
    if ($("payrollSlipPreview")) {
      $("payrollSlipPreview").innerHTML = state.paySlip
        ? '<button type="button" data-lightbox="' + esc(state.paySlip) + '" data-title="สลิปจ่ายค่าแรง"><img src="' + esc(state.paySlip) + '" alt="สลิป"></button>'
        : "";
      $("payrollSlipPreview").querySelectorAll("[data-lightbox]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          openLightbox(btn.getAttribute("data-lightbox"), btn.getAttribute("data-title"));
        });
      });
    }
  }

  function openPayrollPayModal(workerIds) {
    const ids = (workerIds || []).filter(Boolean);
    if (!ids.length) return toast("ไม่มียอดรอจ่ายในช่วงนี้", true, true);
    state.payWorkerIds = ids;
    state.payPaidAt = today();
    state.payNote = "";
    state.paySlip = "";
    if ($("payrollPaidAt")) $("payrollPaidAt").value = state.payPaidAt;
    if ($("payrollNote")) $("payrollNote").value = "";
    if ($("payrollSlip")) $("payrollSlip").value = "";
    if ($("confirmPayrollPayBtn")) {
      $("confirmPayrollPayBtn").textContent = "ยืนยันจ่ายค่าแรง";
      $("confirmPayrollPayBtn").disabled = false;
      $("confirmPayrollPayBtn").classList.remove("is-saved", "is-saving");
    }
    renderPayrollPayModal();
    $("payrollPayModal").classList.add("open");
  }

  function closePayrollPayModal() {
    $("payrollPayModal").classList.remove("open");
  }

  function openPayrollVoidModal(id) {
    const payout = (state.data.payrollPayouts || []).find(function (p) { return p.id === id; });
    if (!payout) return toast("ไม่พบรายการจ่ายค่าแรง", true, true);
    state.payVoidId = id;
    $("payrollVoidBody").textContent = "ต้องการยกเลิกการจ่ายวันที่ " + payout.paidAt + " ยอด " + money(payout.totalAmount) +
      " ของ " + (payout.workerCount || (payout.items || []).length) + " คน หรือไม่ ยอดรอจ่ายจะกลับมา และรายการเบิกที่หักไปจะคืนสถานะเดิม";
    if ($("confirmPayrollVoidBtn")) {
      $("confirmPayrollVoidBtn").textContent = "ยืนยันยกเลิกการจ่าย";
      $("confirmPayrollVoidBtn").disabled = false;
      $("confirmPayrollVoidBtn").classList.remove("is-saved", "is-saving");
    }
    $("payrollVoidModal").classList.add("open");
  }

  function closePayrollVoidModal() {
    $("payrollVoidModal").classList.remove("open");
    state.payVoidId = "";
  }

  function bindBonuses() {
    if ($("bonusTeam")) $("bonusTeam").addEventListener("change", function () { state.bonusTeamId = this.value; render(); });
    if ($("bonusQuery")) $("bonusQuery").addEventListener("input", function () {
      state.bonusQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("bonusQuery");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    if ($("bonusCategory")) $("bonusCategory").addEventListener("change", function () { state.bonusCategory = this.value; });
    if ($("bonusReason")) $("bonusReason").addEventListener("input", function () { state.bonusReason = this.value; });
    if ($("bonusDate")) $("bonusDate").addEventListener("change", function () { state.bonusDate = this.value; });
    $("view").querySelectorAll("[data-bonus-worker]").forEach(function (input) {
      input.addEventListener("input", function () {
        const id = input.getAttribute("data-bonus-worker");
        if (input.value === "") delete state.bonusDrafts[id];
        else state.bonusDrafts[id] = input.value;
        refreshBonusSummary();
      });
    });
    if ($("clearBonusDrafts")) $("clearBonusDrafts").addEventListener("click", function () {
      state.bonusDrafts = {};
      render();
    });
    if ($("saveBonuses")) $("saveBonuses").addEventListener("click", function () {
      const items = Object.keys(state.bonusDrafts).map(function (id) {
        return { workerId: id, amount: Number(state.bonusDrafts[id]) || 0 };
      }).filter(function (row) { return row.amount > 0; });
      if (!items.length) return toast("ยังไม่มียอดเงินเพิ่มที่มากกว่า 0", true, true);
      runSave(this, function () {
        return API.mutate("saveBonusesBatch", {
          date: state.bonusDate || today(),
          category: state.bonusCategory,
          reason: state.bonusReason,
          items: items
        });
      }, "บันทึกสำเร็จ ✓ เงินเพิ่ม " + items.length + " คน", function (result) {
        state.data = result.data;
        state.bonusDrafts = {};
        render();
      }).catch(function () {});
    });
    $("view").querySelectorAll("[data-del-bonus]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const bonus = (state.data.bonuses || []).find(function (b) { return b.id === btn.getAttribute("data-del-bonus"); });
        const worker = bonus ? workerById(bonus.workerId) : null;
        openEntityDelete("bonus", bonus ? { id: bonus.id, name: (worker ? worker.name : bonus.workerId) + " · " + money(bonus.amount) } : null);
      });
    });
  }

  function keepAdvanceListInView() {
    const anchor = $("advListSearch");
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const minTop = 56;
    const maxTop = Math.round(window.innerHeight * 0.42);
    if (rect.top < minTop || rect.top > maxTop) {
      window.scrollTo(0, Math.max(0, rect.top + window.scrollY - minTop));
    }
  }

  function bindAdvances() {
    if ($("advTeam")) $("advTeam").addEventListener("change", function () {
      state.advanceTeamId = this.value;
      state.preserveScroll = true;
      render();
      keepAdvanceListInView();
    });
    $("advSearch").addEventListener("input", function () {
      state.advanceWorkerQuery = this.value;
      const pos = this.selectionStart;
      state.preserveScroll = true;
      render();
      const el = $("advSearch");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    if ($("advListSearch")) $("advListSearch").addEventListener("input", function () {
      state.advanceListQuery = this.value;
      const pos = this.selectionStart;
      state.preserveScroll = true;
      render();
      keepAdvanceListInView();
      const el = $("advListSearch");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("view").querySelectorAll("[data-pick-worker]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.advanceWorkerId = btn.getAttribute("data-pick-worker"); render(); });
    });
    $("advType").addEventListener("change", function () { state.advanceType = this.value; });
    $("advAmount").addEventListener("input", function () { state.advanceAmount = Number(this.value) || 0; });
    $("advAmount").addEventListener("change", function () { state.advanceAmount = Number(this.value) || 0; render(); });
    $("advNote").addEventListener("input", function () { state.advanceNote = this.value; });
    const override = $("advOverride");
    if (override) override.addEventListener("input", function () { state.advanceOverride = this.value; });
    $("view").querySelectorAll("[data-amount]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.advanceAmount = Number(btn.getAttribute("data-amount")); render(); });
    });
    $("advSlip").addEventListener("change", async function () {
      try {
        const photos = await readPhotos(this);
        state.advanceSlip = photos[0] || "";
        render();
      } catch (err) { toast(err.message, true, true); }
    });
    $("saveAdvance").addEventListener("click", function () {
      if (!state.advanceWorkerId) return toast("กรุณาเลือกคนงาน", true, true);
      if (!(state.advanceAmount > 0)) return toast("กรุณาใส่จำนวนเงิน", true, true);
      const remain = earnedThisPeriod(state.advanceWorkerId) - advancedThisPeriod(state.advanceWorkerId);
      if (state.advanceAmount > remain && !state.advanceOverride.trim()) {
        return toast("ยอดเกินวงเงิน กรุณาใส่หมายเหตุอนุมัติเกินวงเงิน", true, true);
      }
      const worker = workerById(state.advanceWorkerId);
      runSave(this, function () {
        return API.mutate("addAdvance", {
          workerId: state.advanceWorkerId,
          type: state.advanceType,
          amount: state.advanceAmount,
          note: state.advanceNote,
          overrideNote: state.advanceOverride,
          slipPhoto: state.advanceSlip
        });
      }, "บันทึกสำเร็จ ✓ ส่งคำขอเบิกของ " + (worker ? worker.name : ""), function (result) {
        state.data = result.data;
        state.advanceNote = "";
        state.advanceOverride = "";
        state.advanceSlip = "";
        render();
      }).catch(function () {});
    });
    $("view").querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.advanceFilter = btn.getAttribute("data-filter");
        state.preserveScroll = true;
        render();
        keepAdvanceListInView();
      });
    });
    $("approveAll").addEventListener("click", function () {
      runSave(this, function () { return API.mutate("batchApproveAdvances", {}); }, "บันทึกสำเร็จ ✓ อนุมัติรายการที่รอทั้งหมดแล้ว").catch(function () {});
    });
    $("view").querySelectorAll("[data-adv]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runSave(btn, function () {
          return API.mutate("updateAdvanceStatus", { id: btn.getAttribute("data-adv"), status: btn.getAttribute("data-status") });
        }, "บันทึกสำเร็จ ✓ อัปเดตสถานะการเบิกแล้ว").catch(function () {});
      });
    });
  }

  function bindFinance() {
    $("view").querySelectorAll("[data-fin-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.financeTab = btn.getAttribute("data-fin-tab"); render(); });
    });
    const exportBtn = $("exportFinanceCsv");
    const exportBtn2 = $("exportFinanceCsv2");
    if (exportBtn) exportBtn.addEventListener("click", exportFinanceCsv);
    if (exportBtn2) exportBtn2.addEventListener("click", exportFinanceCsv);
    if ($("syncAutoTx")) $("syncAutoTx").addEventListener("click", function () {
      runSave(this, function () { return API.mutate("syncAutoTransactions", {}); }, "บันทึกสำเร็จ ✓ ดึงยอดจากงานเดิมแล้ว").catch(function () {});
    });
    if ($("finSite")) $("finSite").addEventListener("change", function () { state.finSite = this.value; render(); });
    if ($("finMonth")) $("finMonth").addEventListener("change", function () { state.finMonth = this.value; render(); });
    if ($("finIncludeAuto")) $("finIncludeAuto").addEventListener("change", function () { state.finIncludeAuto = this.checked; render(); });
    if ($("resetFinFilter")) $("resetFinFilter").addEventListener("click", function () {
      state.finSite = ""; state.finMonth = ""; state.finIncludeAuto = true; render();
    });
    $("view").querySelectorAll("[data-fin-cat-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = financeCategoryKey(btn.getAttribute("data-fin-cat-toggle"), btn.getAttribute("data-fin-cat-name"));
        state.finCatOpen = state.finCatOpen || {};
        state.finCatOpen[key] = !state.finCatOpen[key];
        render();
      });
    });
    $("view").querySelectorAll("[data-fin-cat-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.financeTab = "ledger";
        state.finType = btn.getAttribute("data-fin-cat-open") || "all";
        state.finCategory = btn.getAttribute("data-fin-cat-name") || "";
        state.finQuery = "";
        render();
      });
    });
    $("view").querySelectorAll("[data-fin-type]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.finType = btn.getAttribute("data-fin-type"); render(); });
    });
    if ($("finCategory")) $("finCategory").addEventListener("change", function () { state.finCategory = this.value; render(); });
    if ($("finQuery")) $("finQuery").addEventListener("input", function () {
      state.finQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("finQuery");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("view").querySelectorAll("[data-settle-tx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const txId = btn.getAttribute("data-settle-tx");
        runOptimistic(btn, function () {
          const tx = (state.data.transactions || []).find(function (t) { return t.id === txId; });
          if (!tx) return;
          tx.status = "settled";
          tx.updatedAt = new Date().toISOString();
        }, function () {
          return API.mutate("updateTransactionStatus", { id: txId, status: "settled" });
        }, "✓ บันทึกแล้ว · ตัดยอดรายการ").catch(function () {});
      });
    });
    $("view").querySelectorAll("[data-edit-tx]").forEach(function (btn) {
      btn.addEventListener("click", function () { openFinanceEdit(btn.getAttribute("data-edit-tx")); });
    });
    $("view").querySelectorAll("[data-del-tx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openFinanceDelete(btn.getAttribute("data-del-tx"));
      });
    });
    $("view").querySelectorAll("[data-form-type]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.finFormType = btn.getAttribute("data-form-type"); render(); });
    });
    $("view").querySelectorAll("[data-form-status]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.finFormStatus = btn.getAttribute("data-form-status"); render(); });
    });
    if ($("quickCatName")) $("quickCatName").addEventListener("input", function () { state.quickCatName = this.value; });
    if ($("quickAddCat")) $("quickAddCat").addEventListener("click", function () {
      const name = ($("quickCatName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อหมวดหมู่", true, true);
      runSave(this, function () {
        return API.mutate("saveCategory", { name: name, type: state.finFormType });
      }, 'บันทึกสำเร็จ ✓ เพิ่มหมวด "' + name + '"', function (result) {
        state.data = result.data;
        state.quickCatName = "";
        render();
      }).catch(function () {});
    });
    if ($("txSlip")) $("txSlip").addEventListener("change", async function () {
      try {
        const photos = await readPhotos(this);
        state.finSlip = photos[0] || "";
        render();
      } catch (err) { toast("บันทึกไม่สำเร็จ: " + err.message, true, true); }
    });
    if ($("saveTx")) $("saveTx").addEventListener("click", function () {
      const title = $("txTitle").value.trim();
      const amount = Number($("txAmount").value) || 0;
      if (!title) return toast("กรุณาใส่ชื่อรายการ", true, true);
      if (!(amount > 0)) return toast("กรุณาใส่จำนวนเงิน", true, true);
      runSave(this, function () {
        return API.mutate("saveTransaction", {
          date: $("txDate").value || today(),
          siteId: $("txSite").value,
          type: state.finFormType,
          category: $("txCategory").value,
          title: title,
          counterparty: $("txParty").value.trim(),
          accountId: $("txAccount").value,
          amount: amount,
          status: state.finFormStatus,
          note: $("txNote").value.trim(),
          slipPhoto: state.finSlip
        });
      }, "บันทึกสำเร็จ ✓ " + title + " " + baht(amount), function (result) {
        state.data = result.data;
        state.finSlip = "";
        state.financeTab = "ledger";
        render();
      }).catch(function () {});
    });
    if ($("catType")) $("catType").addEventListener("change", function () { state.catType = this.value; });
    if ($("catName")) $("catName").addEventListener("input", function () { state.catName = this.value; });
    if ($("saveCat")) $("saveCat").addEventListener("click", function () {
      const name = ($("catName").value || "").trim();
      if (!name) return toast("กรุณาใส่ชื่อหมวดหมู่", true, true);
      runSave(this, function () {
        return API.mutate("saveCategory", { name: name, type: $("catType").value });
      }, 'บันทึกสำเร็จ ✓ เพิ่มหมวด "' + name + '"', function (result) {
        state.data = result.data;
        state.catName = "";
        render();
      }).catch(function () {});
    });
    $("view").querySelectorAll("[data-toggle-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const catId = btn.getAttribute("data-toggle-cat");
        runOptimistic(btn, function () {
          const cat = (state.data.categories || []).find(function (c) { return c.id === catId; });
          if (!cat) return;
          cat.active = cat.active === false;
        }, function () {
          return API.mutate("toggleCategoryActive", { id: catId });
        }, "✓ บันทึกแล้ว · อัปเดตสถานะหมวดหมู่").catch(function () {});
      });
    });
  }

  function captureJobDraft() {
    if ($("jobType")) state.jobType = $("jobType").value || "construction";
    if ($("jobName")) state.jobName = $("jobName").value;
    if ($("jobLocation")) state.jobLocation = $("jobLocation").value;
    if ($("jobForeman")) state.jobForeman = $("jobForeman").value;
    if ($("jobBudget")) state.jobBudget = $("jobBudget").value;
    if ($("jobHeadcount")) state.jobHeadcount = $("jobHeadcount").value;
    if ($("jobDue")) state.jobDue = $("jobDue").value;
    if ($("jobTeam")) state.jobTeam = $("jobTeam").value;
    if ($("newWorkTypeName")) state.newWorkTypeName = $("newWorkTypeName").value;
  }

  function clearJobDraft() {
    state.jobType = "construction";
    state.jobName = "";
    state.jobLocation = "";
    state.jobForeman = "";
    state.jobBudget = "0";
    state.jobHeadcount = "0";
    state.jobDue = "";
    state.jobTeam = "";
    state.newWorkTypeName = "";
  }

  function captureSetupDrafts() {
    captureJobDraft();
    if ($("otMode")) state.otDraft = readOtDraftFromForm();
    $("view").querySelectorAll("[data-rate-draft]").forEach(function (input) {
      const id = input.getAttribute("data-rate-draft");
      state.rateDrafts[id] = state.rateDrafts[id] || {};
      state.rateDrafts[id].dailyRate = input.value;
    });
    $("view").querySelectorAll("[data-ot-rule]").forEach(function (sel) {
      const id = sel.getAttribute("data-ot-rule");
      state.rateDrafts[id] = state.rateDrafts[id] || {};
      state.rateDrafts[id].otRule = sel.value;
    });
  }

  function bindSetup() {
    $("view").querySelectorAll("[data-setup-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        captureSetupDrafts();
        state.setupTab = btn.getAttribute("data-setup-tab");
        render();
      });
    });
    ["otMode", "otMultiplier", "otHoursDay", "otFixedRate", "otRounding"].forEach(function (id) {
      if ($(id)) $(id).addEventListener("input", function () {
        captureSetupDrafts();
        state.otDraft = readOtDraftFromForm();
        render();
      });
      if ($(id) && $(id).tagName === "SELECT") $(id).addEventListener("change", function () {
        captureSetupDrafts();
        state.otDraft = readOtDraftFromForm();
        render();
      });
    });
    if ($("otAllowOverride")) $("otAllowOverride").addEventListener("change", function () {
      state.otDraft = readOtDraftFromForm();
      render();
    });
    if ($("otAutoFinance")) $("otAutoFinance").addEventListener("change", function () {
      state.otDraft = readOtDraftFromForm();
    });
    if ($("saveOtSettings")) $("saveOtSettings").addEventListener("click", function () {
      const payload = readOtDraftFromForm();
      runOptimistic(this, function () {
        state.data.otSettings = payload;
        state.otDraft = null;
      }, function () {
        return API.mutate("saveOtSettings", { otSettings: payload });
      }, "✓ บันทึกแล้ว · เรท OT กลาง").catch(function () {});
    });
    if ($("rateQuery")) $("rateQuery").addEventListener("input", function () {
      state.rateQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("rateQuery");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    if ($("rateTeam")) $("rateTeam").addEventListener("change", function () { state.rateTeamId = this.value; render(); });
    $("view").querySelectorAll("[data-rate-draft]").forEach(function (input) {
      input.addEventListener("input", function () {
        const id = input.getAttribute("data-rate-draft");
        state.rateDrafts[id] = state.rateDrafts[id] || {};
        state.rateDrafts[id].dailyRate = input.value;
      });
      input.addEventListener("change", function () {
        const id = input.getAttribute("data-rate-draft");
        state.rateDrafts[id] = state.rateDrafts[id] || {};
        state.rateDrafts[id].dailyRate = input.value;
        render();
      });
    });
    $("view").querySelectorAll("[data-ot-rule]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        const id = sel.getAttribute("data-ot-rule");
        state.rateDrafts[id] = state.rateDrafts[id] || {};
        state.rateDrafts[id].otRule = sel.value;
        render();
      });
    });
    if ($("saveWorkerRates")) $("saveWorkerRates").addEventListener("click", function () {
      const rows = Object.keys(state.rateDrafts).map(function (id) {
        const worker = workerById(id);
        const draft = state.rateDrafts[id] || {};
        return {
          id: id,
          dailyRate: draft.dailyRate != null ? Number(draft.dailyRate) || 0 : (worker ? worker.dailyRate : 0),
          otRule: draft.otRule != null ? draft.otRule : (worker && worker.otRule) || "global"
        };
      });
      if (!rows.length) return toast("ยังไม่มีการแก้ไขค่าแรงหรือเรท OT", true, true);
      runSave(this, function () {
        return API.mutate("saveWorkerRatesBatch", { workers: rows });
      }, "บันทึกสำเร็จ ✓ อัปเดตค่าแรง " + rows.length + " คน", function (result) {
        state.data = result.data;
        state.rateDrafts = {};
        render();
      }).catch(function () {});
    });
    ["jobType", "jobName", "jobLocation", "jobForeman", "jobBudget", "jobHeadcount", "jobDue", "jobTeam", "newWorkTypeName"].forEach(function (id) {
      if (!$(id)) return;
      $(id).addEventListener("input", captureJobDraft);
      $(id).addEventListener("change", captureJobDraft);
    });
    if ($("newWorkTypeName")) $("newWorkTypeName").addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        if ($("addWorkType")) $("addWorkType").click();
      }
    });
    if ($("addWorkType")) $("addWorkType").addEventListener("click", function () {
      captureJobDraft();
      const label = MockData.normalizeWorkTypeLabel
        ? MockData.normalizeWorkTypeLabel(state.newWorkTypeName)
        : String(state.newWorkTypeName || "").trim();
      if (!label) return toast("กรุณาใส่ชื่อประเภทงาน", true, true);
      const existing = MockData.findWorkType ? MockData.findWorkType(workTypes(), label) : null;
      if (existing) {
        state.jobType = existing.id;
        state.newWorkTypeName = "";
        toast("มีประเภทงานนี้อยู่แล้ว · เลือก \"" + existing.label + "\" ให้แล้ว");
        state.preserveScroll = true;
        render();
        return;
      }
      runSave(this, function () {
        return API.mutate("saveWorkType", { label: label });
      }, "บันทึกสำเร็จ ✓ เพิ่มประเภทงาน " + label, function (result) {
        state.data = result.data;
        const created = result.result && result.result.workType;
        if (created && created.id) state.jobType = created.id;
        state.newWorkTypeName = "";
        state.preserveScroll = true;
        render();
      }).catch(function () {});
    });
    if ($("saveJob")) $("saveJob").addEventListener("click", function () {
      captureJobDraft();
      const name = $("jobName").value.trim();
      if (!name) return toast("กรุณาใส่ชื่องาน", true, true);
      runSave(this, function () {
        return API.mutate("addSite", {
          type: $("jobType").value,
          name: name,
          location: $("jobLocation").value.trim(),
          foreman: $("jobForeman").value.trim(),
          budget: Number($("jobBudget").value) || 0,
          headcount: Number($("jobHeadcount").value) || 0,
          dueDate: $("jobDue").value,
          teamName: $("jobTeam").value.trim()
        });
      }, "บันทึกสำเร็จ ✓ เพิ่มงาน " + name, function (result) {
        state.data = result.data;
        clearJobDraft();
        state.preserveScroll = true;
        render();
      }).catch(function () {});
    });
    if ($("saveWorker")) $("saveWorker").addEventListener("click", function () {
      const name = $("wkName").value.trim();
      if (!name) return toast("กรุณาใส่ชื่อคนงาน", true, true);
      runSave(this, function () {
        return API.mutate("addWorker", {
          name: name,
          role: $("wkRole").value.trim() || "กรรมกร",
          teamId: $("wkTeam").value,
          dailyRate: Number($("wkRate").value) || 0,
          phone: $("wkPhone").value.trim()
        });
      }, "บันทึกสำเร็จ ✓ เพิ่มคนงาน " + name).catch(function () {});
    });
    if ($("bulkTeam")) $("bulkTeam").addEventListener("change", function () { state.bulkTeamId = this.value; });
    if ($("bulkText")) $("bulkText").addEventListener("input", function () {
      state.bulkText = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("bulkText");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    if ($("saveBulk")) $("saveBulk").addEventListener("click", function () {
      const rows = parseBulk(state.bulkText).filter(function (r) { return r.ok; });
      if (!rows.length) return toast("ยังไม่มีรายชื่อที่นำเข้าได้", true, true);
      runSave(this, function () {
        return API.mutate("bulkAddWorkers", { teamId: $("bulkTeam").value, workers: rows });
      }, "บันทึกสำเร็จ ✓ นำเข้าคนงาน " + rows.length + " คน", function (result) {
        state.data = result.data;
        state.bulkText = "";
        render();
      }).catch(function () {});
    });
    if ($("dirQuery")) $("dirQuery").addEventListener("input", function () {
      state.dirQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("dirQuery");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    if ($("dirTeam")) $("dirTeam").addEventListener("change", function () { state.dirTeam = this.value; render(); });
    if ($("dirType")) $("dirType").addEventListener("change", function () { state.dirType = this.value; render(); });
    $("view").querySelectorAll("[data-save-worker]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const row = btn.closest("tr");
        const id = btn.getAttribute("data-save-worker");
        const name = btn.getAttribute("data-worker-name") || "";
        const rate = row.querySelector("[data-rate]").value;
        const teamId = row.querySelector("[data-move]").value;
        const team = teamById(teamId);
        runOptimistic(btn, function () {
          const worker = workerById(id);
          if (!worker) return;
          worker.dailyRate = Number(rate) || 0;
          worker.teamId = teamId;
          (state.data.teams || []).forEach(function (t) {
            t.headcount = (state.data.workers || []).filter(function (w) { return w.teamId === t.id && w.active !== false; }).length;
          });
        }, function () {
          return API.mutate("updateWorker", { id: id, name: name, dailyRate: Number(rate) || 0, teamId: teamId });
        }, "✓ บันทึกแล้ว · " + name + " · " + baht(rate) + " · " + (team ? team.name : "ไม่ระบุทีม")).catch(function () {});
      });
    });
    if (state.setupTab === "financeLists") bindFinanceManageForm();
  }

  function openSettings() {
    $("gasUrlInput").value = API.isLive() ? API.getGasUrl() : "";
    $("gasTokenInput").value = API.getToken();
    $("connHint").textContent = API.isLive()
      ? "กำลังใช้ Google Sheets ผ่าน Web App ที่บันทึกไว้"
      : "ยังไม่ได้เชื่อม Google Sheets — แอปใช้ข้อมูลตัวอย่างในเครื่อง และทุกปุ่มใช้งานได้ทันที";
    $("settingsModal").classList.add("open");
  }

  function closeSettings() { $("settingsModal").classList.remove("open"); }

  async function refreshSyncStatus() {
    if (!API.getSyncStatus) return;
    try {
      state.syncStatus = await API.getSyncStatus();
      renderNav();
      if ($("syncQueueModal") && $("syncQueueModal").classList.contains("open")) renderSyncQueue();
    } catch (err) {}
  }

  function formatBytes(n) {
    n = Number(n) || 0;
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " MB";
    return Math.max(1, Math.round(n / 1024)) + " KB";
  }

  function statusBadge(status) {
    const label = status === "failed" ? "ส่งไม่ผ่าน" : status === "syncing" ? "กำลังส่ง" : "รอส่ง";
    return '<span class="sync-badge ' + esc(status) + '">' + label + "</span>";
  }

  async function renderSyncQueue() {
    const summary = $("syncQueueSummary");
    const list = $("syncQueueList");
    if (!summary || !list) return;
    const sync = API.getSyncStatus ? await API.getSyncStatus() : { items: [] };
    state.syncStatus = sync;
    const onlineText = sync.online === false ? "ออฟไลน์" : "ออนไลน์";
    summary.textContent = onlineText + " · รอส่ง " + (sync.pending || 0) + " · ส่งไม่ผ่าน " + (sync.failed || 0) +
      " · รูปในคิว " + (sync.photos || 0) + " ไฟล์ (" + formatBytes(sync.photoBytes || 0) + ")";
    const items = sync.items || [];
    if (!items.length) {
      list.innerHTML = '<div class="card empty">ไม่มีรายการค้างในคิวซิงค์</div>';
      return;
    }
    list.innerHTML = items.map(function (item) {
      const when = item.createdAt ? new Date(item.createdAt).toLocaleString("th-TH") : "";
      return '<article class="sync-queue-item"><strong>' + esc(item.label || item.action) + "</strong>" +
        '<div class="sync-queue-meta">' + statusBadge(item.status) + " · " + esc(when) +
        (item.retries ? " · ลองแล้ว " + item.retries + " ครั้ง" : "") + "</div>" +
        (item.lastError ? '<div class="sync-queue-error">' + esc(item.lastError) + "</div>" : "") +
        "</article>";
    }).join("");
  }

  async function openSyncQueue() {
    if (!API.isLive()) {
      toast("คิวซิงค์ใช้เมื่อเชื่อม Google Sheets");
      return;
    }
    $("syncQueueModal").classList.add("open");
    await renderSyncQueue();
  }

  function closeSyncQueue() {
    $("syncQueueModal").classList.remove("open");
  }

  async function reloadData(message) {
    state.loading = true;
    render();
    try {
      state.data = await API.loadAll();
      state.error = "";
      if (API.isLive() && API.flushOutbox) API.flushOutbox(true).catch(function () {});
      await refreshSyncStatus();
      if (message) toast(message);
    } catch (err) {
      state.error = err.message;
      toast(err.message, true, true);
    }
    state.loading = false;
    render();
  }

  function bindChrome() {
    document.body.addEventListener("click", function (ev) {
      const navBtn = ev.target.closest("[data-view]");
      if (navBtn && (navBtn.closest("#sideNav") || navBtn.closest("#bottomNav"))) {
        const nextView = navBtn.getAttribute("data-view");
        if (nextView === "setup" && state.view !== "setup") state.setupTab = "registry";
        state.view = nextView;
        location.hash = state.view;
        $("sidebar").classList.remove("open");
        $("drawerBack").classList.remove("open");
        render();
      }
    });
    $("menuBtn").addEventListener("click", function () {
      $("sidebar").classList.add("open");
      $("drawerBack").classList.add("open");
    });
    $("drawerBack").addEventListener("click", function () {
      $("sidebar").classList.remove("open");
      $("drawerBack").classList.remove("open");
    });
    $("settingsBtn").addEventListener("click", openSettings);
    if ($("topActionBtn")) $("topActionBtn").addEventListener("click", runTopAction);
    $("modePill").addEventListener("click", function () { openSyncQueue().catch(function () {}); });
    if ($("closeSyncQueueBtn")) $("closeSyncQueueBtn").addEventListener("click", closeSyncQueue);
    if ($("syncQueueModal")) $("syncQueueModal").addEventListener("click", function (ev) { if (ev.target === $("syncQueueModal")) closeSyncQueue(); });
    if ($("syncNowBtn")) $("syncNowBtn").addEventListener("click", async function () {
      try {
        await API.flushOutbox(true);
        if (API.loadAll) state.data = await API.loadAll();
        await refreshSyncStatus();
        state.preserveScroll = true;
        render();
        toast("ซิงค์ตอนนี้แล้ว");
      } catch (err) {
        toast(err.message, true, true);
      }
    });
    if ($("retryFailedBtn")) $("retryFailedBtn").addEventListener("click", async function () {
      try {
        await API.retryFailedOutbox();
        await refreshSyncStatus();
        toast("กำลังลองส่งรายการที่พังใหม่");
      } catch (err) {
        toast(err.message, true, true);
      }
    });
    if ($("discardFailedBtn")) $("discardFailedBtn").addEventListener("click", async function () {
      openEntityDelete("outbox", { id: "outbox", name: "รายการที่ส่งไม่ผ่าน" }, { warning: "รายการเหล่านี้จะถูกนำออกจากคิวซิงค์" });
    });
    $("closeSettingsBtn").addEventListener("click", closeSettings);
    $("settingsModal").addEventListener("click", function (ev) { if (ev.target === $("settingsModal")) closeSettings(); });
    $("closeLightboxBtn").addEventListener("click", closeLightbox);
    $("lightboxModal").addEventListener("click", function (ev) { if (ev.target === $("lightboxModal")) closeLightbox(); });
    if ($("closeFinanceEditBtn")) $("closeFinanceEditBtn").addEventListener("click", closeFinanceEdit);
    if ($("financeEditModal")) $("financeEditModal").addEventListener("click", function (ev) { if (ev.target === $("financeEditModal")) closeFinanceEdit(); });
    if ($("closePlanFormBtn")) $("closePlanFormBtn").addEventListener("click", closePlanFormModal);
    if ($("planFormModal")) $("planFormModal").addEventListener("click", function (ev) { if (ev.target === $("planFormModal")) closePlanFormModal(); });
    if ($("cancelFinanceDeleteBtn")) $("cancelFinanceDeleteBtn").addEventListener("click", closeFinanceDelete);
    if ($("confirmFinanceDeleteBtn")) $("confirmFinanceDeleteBtn").addEventListener("click", confirmFinanceDelete);
    if ($("financeDeleteModal")) $("financeDeleteModal").addEventListener("click", function (ev) { if (ev.target === $("financeDeleteModal")) closeFinanceDelete(); });
    if ($("cancelFinanceManageDeleteBtn")) $("cancelFinanceManageDeleteBtn").addEventListener("click", closeFinanceManageDelete);
    if ($("confirmFinanceManageDeleteBtn")) $("confirmFinanceManageDeleteBtn").addEventListener("click", confirmFinanceManageDelete);
    if ($("financeManageDeleteModal")) $("financeManageDeleteModal").addEventListener("click", function (ev) { if (ev.target === $("financeManageDeleteModal")) closeFinanceManageDelete(); });
    if ($("closeEntityEditBtn")) $("closeEntityEditBtn").addEventListener("click", closeEntityEdit);
    if ($("entityEditModal")) $("entityEditModal").addEventListener("click", function (ev) { if (ev.target === $("entityEditModal")) closeEntityEdit(); });
    if ($("cancelEntityDeleteBtn")) $("cancelEntityDeleteBtn").addEventListener("click", closeEntityDelete);
    if ($("confirmEntityDeleteBtn")) $("confirmEntityDeleteBtn").addEventListener("click", confirmEntityDelete);
    if ($("entityDeleteModal")) $("entityDeleteModal").addEventListener("click", function (ev) { if (ev.target === $("entityDeleteModal")) closeEntityDelete(); });
    if ($("closePayrollPayBtn")) $("closePayrollPayBtn").addEventListener("click", closePayrollPayModal);
    if ($("cancelPayrollPayBtn")) $("cancelPayrollPayBtn").addEventListener("click", closePayrollPayModal);
    if ($("payrollPayModal")) $("payrollPayModal").addEventListener("click", function (ev) { if (ev.target === $("payrollPayModal")) closePayrollPayModal(); });
    if ($("payrollAccount")) $("payrollAccount").addEventListener("change", function () { state.payAccountId = this.value; });
    if ($("payrollPaidAt")) $("payrollPaidAt").addEventListener("change", function () { state.payPaidAt = this.value; });
    if ($("payrollNote")) $("payrollNote").addEventListener("input", function () { state.payNote = this.value; });
    if ($("payrollSlip")) $("payrollSlip").addEventListener("change", async function () {
      try {
        const photos = await readPhotos(this);
        state.paySlip = photos[0] || "";
        renderPayrollPayModal();
      } catch (err) { toast(err.message, true, true); }
    });
    if ($("confirmPayrollPayBtn")) $("confirmPayrollPayBtn").addEventListener("click", function () {
      const rows = payrollPaySelection();
      if (!rows.length) return toast("ไม่มียอดรอจ่ายในช่วงนี้", true, true);
      const range = payPeriodRange();
      const paidAt = ($("payrollPaidAt") && $("payrollPaidAt").value) || today();
      const accountId = ($("payrollAccount") && $("payrollAccount").value) || state.payAccountId || "ACC-02";
      const note = ($("payrollNote") && $("payrollNote").value.trim()) || "";
      const btn = this;
      runSave(btn, function () {
        return API.mutate("savePayrollPayout", {
          paidAt: paidAt,
          periodStart: range.start,
          periodEnd: range.end,
          accountId: accountId,
          note: note,
          slipPhoto: state.paySlip,
          workerIds: rows.map(function (row) { return row.worker.id; })
        });
      }, "บันทึกสำเร็จ ✓ จ่ายค่าแรง " + rows.length + " คน", function (result) {
        state.data = result.data;
        state.paySlip = "";
        state.payNote = "";
        state.payWorkerIds = [];
        closePayrollPayModal();
        render();
      }).catch(function () {});
    });
    if ($("cancelPayrollVoidBtn")) $("cancelPayrollVoidBtn").addEventListener("click", closePayrollVoidModal);
    if ($("payrollVoidModal")) $("payrollVoidModal").addEventListener("click", function (ev) { if (ev.target === $("payrollVoidModal")) closePayrollVoidModal(); });
    if ($("confirmPayrollVoidBtn")) $("confirmPayrollVoidBtn").addEventListener("click", function () {
      const id = state.payVoidId;
      if (!id) return closePayrollVoidModal();
      const btn = this;
      runSave(btn, function () {
        return API.mutate("voidPayrollPayout", { id: id });
      }, "บันทึกสำเร็จ ✓ ยกเลิกการจ่ายค่าแรงแล้ว", function (result) {
        state.data = result.data;
        closePayrollVoidModal();
        render();
      }).catch(function () {});
    });
    $("saveConnBtn").addEventListener("click", async function () {
      API.saveConnection($("gasUrlInput").value, $("gasTokenInput").value);
      closeSettings();
      await reloadData(API.isLive() ? "บันทึกการเชื่อมต่อแล้ว" : "กลับสู่โหมดทดลองแล้ว");
    });
    $("testConnBtn").addEventListener("click", async function () {
      API.saveConnection($("gasUrlInput").value, $("gasTokenInput").value);
      try {
        const res = await API.ping();
        $("connHint").textContent = res.message || "เชื่อมต่อสำเร็จ";
        toast("ทดสอบการเชื่อมต่อสำเร็จ");
        renderNav();
      } catch (err) {
        $("connHint").textContent = err.message;
        toast(err.message, true, true);
      }
    });
    $("syncBtn").addEventListener("click", async function () {
      closeSettings();
      await reloadData("ซิงก์ข้อมูลล่าสุดแล้ว");
    });
    $("useDemoBtn").addEventListener("click", async function () {
      API.clearConnection();
      $("gasUrlInput").value = "";
      closeSettings();
      await reloadData("กลับโหมดทดลองแล้ว");
    });
    $("resetDemoBtn").addEventListener("click", async function () {
      if (API.isLive()) return toast("รีเซ็ตได้เฉพาะโหมดทดลอง", true, true);
      state.data = API.resetDemo();
      toast("รีเซ็ตข้อมูลทดลองแล้ว");
      render();
    });
    $("downloadGsBtn").addEventListener("click", async function () {
      try {
        const res = await fetch("gas/Code.gs");
        const text = await res.text();
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Code.gs";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("ดาวน์โหลด Code.gs แล้ว นำไปวางใน Apps Script ได้เลย");
      } catch (err) {
        toast("ดาวน์โหลดไม่สำเร็จ เปิดไฟล์ gas/Code.gs จากโปรเจกต์แทน", true, true);
      }
    });
    window.addEventListener("hashchange", function () {
      const id = (location.hash || "#overview").slice(1);
      if (NAV.some(function (n) { return n.id === id; })) {
        if (id === "setup" && state.view !== "setup") state.setupTab = "registry";
        state.view = id;
        render();
      }
    });
  }

  async function boot() {
    bindChrome();
    const hash = (location.hash || "").slice(1);
    if (NAV.some(function (n) { return n.id === hash; })) state.view = hash;
    state.attendanceDate = today();
    state.planDate = todayBangkok();
    if (API.onSyncChange) {
      API.onSyncChange(function (info) {
        state.syncStatus = info;
        if (info && info.data) state.data = info.data;
        renderNav();
        if ($("syncQueueModal") && $("syncQueueModal").classList.contains("open")) renderSyncQueue();
        if (info && info.type === "item-success" && !userIsTyping()) {
          state.preserveScroll = true;
          render();
        }
      });
    }
    window.addEventListener("online", function () {
      refreshSyncStatus();
      if (API.isLive() && API.flushOutbox) API.flushOutbox(true).catch(function () {});
    });
    window.addEventListener("offline", function () { refreshSyncStatus(); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && API.isLive() && API.flushOutbox) {
        API.flushOutbox().catch(function () {});
      }
    });
    if (API.isLive()) {
      const cached = API.loadCachedState ? await API.loadCachedState() : API.loadLiveCache();
      if (cached && cached.workers) {
        state.data = cached;
        state.loading = false;
        state.syncing = true;
        state.error = "";
        render();
        try {
          state.data = await API.loadAll();
          state.error = "";
          if (API.flushOutbox) await API.flushOutbox();
        } catch (err) {
          toast(err.message, true, true);
        }
        state.syncing = false;
        await refreshSyncStatus();
        render();
        return;
      }
    }
    await reloadData();
    await refreshSyncStatus();
  }

  boot();
})();
