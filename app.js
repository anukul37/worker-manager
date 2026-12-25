/**
 * ChangThai Workforce — หน้าจอหลัก
 * ทุกการบันทึกผ่าน API.mutate เพื่อให้โหมดทดลองและ Google Sheets ใช้ทางเดียวกัน
 */
(function () {
  const NAV = [
    { id: "overview", label: "ภาพรวม", sub: "สรุปกำลังคน ค่าแรง และงานที่รออนุมัติ", icon: "home" },
    { id: "attendance", label: "เช็กชื่อประจำวัน", sub: "ติ๊กมา ครึ่งวัน ขาด และ OT ได้ในคลิกเดียว", icon: "check" },
    { id: "construction", label: "งานก่อสร้าง", sub: "ความคืบหน้ารายเฟส งบค่าแรง และรูปหน้างาน", icon: "build" },
    { id: "contracts", label: "งานเหมา", sub: "ทะเบียนสัญญา งวดงาน ประกันผลงาน และ VO", icon: "file" },
    { id: "advances", label: "งานเบิกรายคน", sub: "เบิกเงินรายคน ตรวจวงเงิน และคิวอนุมัติ", icon: "cash" },
    { id: "setup", label: "เพิ่มงาน / คนงาน", sub: "เพิ่มไซต์ คนงาน นำเข้าจำนวนมาก และทะเบียน", icon: "users" }
  ];

  const ICONS = {
    home: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/></svg>',
    check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11.5 11 14l4.5-5"/><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
    build: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5"/></svg>',
    file: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    cash: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    users: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M16 19a4.5 4.5 0 0 1 4.5-4"/></svg>'
  };

  const state = {
    data: null,
    view: "overview",
    loading: true,
    error: "",
    attendanceTeamId: "",
    attendanceDate: "",
    attendanceSearch: "",
    hideNormal: false,
    siteId: "",
    contractSiteId: "",
    contractId: "",
    advanceFilter: "all",
    advanceWorkerQuery: "",
    advanceWorkerId: "",
    advanceType: "wage",
    advanceAmount: 500,
    advanceNote: "",
    advanceOverride: "",
    advanceSlip: "",
    dirQuery: "",
    dirTeam: "",
    dirType: "",
    bulkText: "",
    bulkTeamId: "",
    charts: []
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

  function today() { return API.todayIso(); }
  function yesterday() { return MockData.addDays(today(), -1); }

  function toast(message, isErr) {
    const el = document.createElement("div");
    el.className = "toast" + (isErr ? " err" : "");
    el.textContent = message;
    $("toastStack").appendChild(el);
    setTimeout(function () { el.remove(); }, 2800);
  }

  function workTypeLabel(type) {
    if (type === "daily") return "รายวัน";
    if (type === "contract") return "งานเหมา";
    return "ก่อสร้าง";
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
    const html = NAV.map(function (item) {
      return '<button type="button" data-view="' + item.id + '" class="' + (state.view === item.id ? "active" : "") + '">' +
        ICONS[item.icon] + "<span>" + item.label + "</span></button>";
    }).join("");
    $("sideNav").innerHTML = html;
    $("bottomNav").innerHTML = NAV.map(function (item) {
      const short = { overview: "ภาพรวม", attendance: "เช็กชื่อ", construction: "ก่อสร้าง", contracts: "งานเหมา", advances: "เบิกเงิน", setup: "จัดการ" }[item.id];
      return '<button type="button" data-view="' + item.id + '" class="' + (state.view === item.id ? "active" : "") + '">' +
        ICONS[item.icon] + "<span>" + short + "</span></button>";
    }).join("");
    const current = NAV.find(function (n) { return n.id === state.view; }) || NAV[0];
    $("pageTitle").textContent = current.label;
    $("pageSub").textContent = current.sub;
    const live = API.isLive();
    const pill = $("modePill");
    pill.className = "pill " + (live ? "live" : "demo");
    pill.innerHTML = '<span class="dot"></span>' + (live ? "เชื่อมต่อ Google Sheets แล้ว" : "โหมดทดลอง");
  }

  function kpiCard(label, value, hint, tone, icon) {
    return '<article class="card kpi"><div class="kpi-top"><div><div class="label">' + label +
      '</div><div class="value num">' + value + '</div></div><div class="badge-ico ' + tone + '">' + icon +
      '</div></div><div class="hint">' + hint + "</div></article>";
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
        kpiCard("มาทำงานวันนี้", present + " / " + workers.length + " คน", Object.keys(teamsToday).length + " ทีมมีบันทึกวันนี้", "emerald", "👷") +
        kpiCard("ค่าแรงรายวันสัปดาห์นี้", baht(weekWage), "นับตั้งแต่วันจันทร์ถึงวันนี้", "amber", "฿") +
        kpiCard("งานเบิกรายคนรออนุมัติ", '<span class="count-badge">' + pending.length + "</span> " + baht(pendingSum), "รายการที่ยังไม่ได้อนุมัติ", "rose", "!") +
        kpiCard("ความคืบหน้าเฉลี่ยของไซต์", avgProgress + "%", data.sites.length + " ไซต์ในระบบ", "navy", "%") +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>ทางลัดหน้างาน</h2></div><div class="actions">' +
        '<button class="btn primary" data-go="setup" data-focus="jobForm" type="button">+ เพิ่มงานใหม่</button>' +
        '<button class="btn" data-go="setup" data-focus="workerForm" type="button">+ เพิ่มคนงาน</button>' +
        '<button class="btn amber" data-go="attendance" type="button">เช็กชื่อประจำวัน</button>' +
        '<button class="btn" data-go="advances" type="button">บันทึกเบิกเงิน</button>' +
      "</div></section>" +
      '<section class="grid two-col">' +
        '<article class="card"><div class="card-head"><h2>สถานะทีมวันนี้</h2><span class="note">' + esc(today()) + "</span></div>" +
          '<div class="table-wrap"><table><thead><tr><th>ทีม</th><th>ไซต์</th><th>โฟร์แมน</th><th>มา/ทั้งหมด</th><th>ขาด</th><th>ครึ่งวัน</th><th>OT</th><th>สถานะ</th></tr></thead><tbody>' +
          teamRows + "</tbody></table></div></article>" +
        '<article class="card"><div class="card-head"><h2>สัดส่วนต้นทุนแรงงาน</h2></div><div class="chart-box"><canvas id="costDonut"></canvas></div></article>' +
      "</section>" +
      '<section class="card"><div class="card-head"><h2>ค่าแรงรายวัน vs งวดงานเหมา ต่อไซต์</h2></div><div class="chart-box"><canvas id="siteBars"></canvas></div></section>'
    );
  }

  function laborByType() {
    const map = { construction: 0, daily: 0, contract: 0 };
    state.data.attendance.forEach(function (a) {
      const team = teamById(a.teamId);
      const key = team ? team.workType : "daily";
      map[key] = (map[key] || 0) + (Number(a.wage) || 0);
    });
    state.data.contracts.forEach(function (c) {
      map.contract += Number(c.paidAmount) || 0;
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
      state.charts.push(new Chart(donut, {
        type: "doughnut",
        data: {
          labels: ["งานเหมา", "ก่อสร้าง", "รายวัน"],
          datasets: [{ data: [labor.contract, labor.construction, labor.daily], backgroundColor: ["#0F172A", "#D97706", "#059669"], borderWidth: 0 }]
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
            { label: "ค่าแรงรายวัน", data: rows.map(function (r) { return r.daily; }), backgroundColor: "#D97706", borderRadius: 8 },
            { label: "งวดงานเหมา", data: rows.map(function (r) { return r.contract; }), backgroundColor: "#0F172A", borderRadius: 8 }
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

  function attendanceRollup(teamId, date) {
    const members = workersOf(teamId);
    let present = 0, half = 0, absent = 0, ot = 0, wage = 0, marked = 0;
    members.forEach(function (w) {
      const a = attOf(date, w.id);
      if (!a) return;
      marked += 1;
      if (a.status === "present") present += 1;
      if (a.status === "half") half += 1;
      if (a.status === "absent") absent += 1;
      ot += Number(a.otHours) || 0;
      wage += Number(a.wage) || 0;
    });
    return { total: members.length, present: present, half: half, absent: absent, ot: ot, wage: wage, marked: marked };
  }

  function attendanceHtml() {
    const teams = state.data.teams;
    if (!state.attendanceTeamId && teams[0]) state.attendanceTeamId = teams[0].id;
    if (!state.attendanceDate) state.attendanceDate = today();
    const team = teamById(state.attendanceTeamId);
    const members = workersOf(state.attendanceTeamId);
    const q = state.attendanceSearch.trim().toLowerCase();
    const visible = members.filter(function (w) {
      const a = attOf(state.attendanceDate, w.id);
      if (state.hideNormal && a && a.status === "present" && !(Number(a.otHours) > 0)) return false;
      if (!q) return true;
      return (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) >= 0;
    });
    const roll = attendanceRollup(state.attendanceTeamId, state.attendanceDate);
    const totalWorkers = state.data.workers.filter(function (w) { return w.active !== false; }).length;
    const logs = (state.data.teamLogs || []).filter(function (l) { return l.teamId === state.attendanceTeamId; }).slice(0, 5);

    const rows = visible.map(function (w) {
      const a = attOf(state.attendanceDate, w.id) || { status: "", otHours: 0, wage: 0 };
      const y = attOf(yesterday(), w.id);
      const wage = a.status ? API.wageOf(w.dailyRate, a.status, a.otHours) : 0;
      return '<article class="worker-row" data-worker="' + esc(w.id) + '">' +
        '<div class="worker-meta"><strong>' + esc(w.name) + "</strong><small>" + esc(w.code) + " · " + esc(w.role) +
        " · ค่าแรง " + baht(w.dailyRate) + '</small><div class="yesterday">เมื่อวาน: ' +
        (y ? statusLabel(y.status) + (y.otHours ? " · OT " + y.otHours + " ชม." : "") : "ยังไม่มีบันทึก") + "</div></div>" +
        '<div class="pills">' +
          '<button class="att-btn present' + (a.status === "present" ? " on" : "") + '" data-att="present" type="button">มา</button>' +
          '<button class="att-btn half' + (a.status === "half" ? " on" : "") + '" data-att="half" type="button">ครึ่งวัน</button>' +
          '<button class="att-btn absent' + (a.status === "absent" ? " on" : "") + '" data-att="absent" type="button">ขาด</button>' +
        "</div>" +
        '<div class="pills">' + [0, 1, 2, 3, 4].map(function (h) {
          return '<button class="ot-btn' + (a.status && Number(a.otHours || 0) === h ? " on" : "") + '" data-ot="' + h + '" type="button">' + h + "</button>";
        }).join("") + '<span class="note">ชม.</span></div>' +
        '<div class="wage-preview num">' + (w.dailyRate ? baht(wage) : "งานเหมา") + "</div>" +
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
        '<button class="btn primary" id="confirmTeam" type="button">ยืนยันเช็กชื่อทีมนี้</button>' +
        '<label class="toggle"><input id="hideNormal" type="checkbox"' + (state.hideNormal ? " checked" : "") + "> ซ่อนคนมาปกติ (ดูเฉพาะคนยกเว้น)</label>" +
      "</div>" +
      '<p class="note" style="margin:10px 0 0">แสดงคนงานทั้งหมดในทีม ' + members.length + " คน จากกำลังคนทั้งโครงการ " + totalWorkers +
        " คน · ตัวเลือกซ่อนคนมาปกติปิดไว้เป็นค่าเริ่มต้น เพื่อให้เห็นทุกคนตอนติ๊กขาด</p></section>" +
      '<section class="banner live-roll">' +
        '<div class="metric"><span>มา</span><b class="num">' + roll.present + "</b></div>" +
        '<div class="metric"><span>ขาด</span><b class="num">' + roll.absent + "</b></div>" +
        '<div class="metric"><span>ครึ่งวัน</span><b class="num">' + roll.half + "</b></div>" +
        '<div class="metric"><span>OT</span><b class="num">' + roll.ot + " ชม.</b></div>" +
        '<div class="metric"><span>ยอดค่าแรงวันนี้</span><b class="num">' + baht(roll.wage) + "</b></div>" +
        '<div class="metric"><span>บันทึกแล้ว</span><b class="num">' + roll.marked + " / " + roll.total + "</b></div>" +
      "</section>" +
      '<section class="worker-list">' + (rows || '<div class="card empty">' + (members.length ? "ไม่พบคนงานตามคำค้น หรือถูกซ่อนด้วยตัวกรอง" : "ทีมนี้ยังไม่มีคนงาน เพิ่มคนงานได้ที่เมนูเพิ่มงาน / คนงาน") + "</div>") + "</section>" +
      '<section class="card"><div class="card-head"><h2>บันทึกผลงานรายวันของทีม</h2><span class="note">' + esc(team ? team.name : "") + "</span></div>" +
        '<div class="form-grid"><div class="field span-2"><label>สรุปผลงานวันนี้</label><textarea id="teamOutput" placeholder="เช่น เทพื้นชั้น 2 โซน A เสร็จ 80%"></textarea></div>' +
        '<div class="field span-2"><label>แนบรูปหน้างาน (สูงสุด 4 รูป)</label><input id="teamPhotos" type="file" accept="image/*" multiple></div></div>' +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveTeamLog" type="button">บันทึกผลงานทีม</button></div>' +
        '<div class="feed" style="margin-top:14px">' + (logs.length ? logs.map(function (l) {
          return '<div class="feed-item"><strong>' + esc(l.date) + "</strong><div>" + esc(l.output) + "</div>" + thumbsHtml(l.photos, "ผลงานทีม") + "</div>";
        }).join("") : '<div class="empty">ยังไม่มีบันทึกผลงานของทีมนี้</div>') + "</div></section>"
    );
  }

  function constructionHtml() {
    const sites = state.data.sites.filter(function (s) { return s.type === "construction"; });
    if (!state.siteId && sites[0]) state.siteId = sites[0].id;
    const site = siteById(state.siteId) || sites[0];
    if (!site) return '<div class="card empty">ยังไม่มีไซต์ก่อสร้าง กดเพิ่มงานใหม่ได้ที่เมนูเพิ่มงาน / คนงาน</div>';
    const teams = state.data.teams.filter(function (t) { return t.siteId === site.id; });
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
      '<section class="grid two-col"><article class="card"><div class="card-head"><h2>ความคืบหน้ารายเฟส</h2><span class="status active">' + (site.progress || 0) + "%</span></div>" +
        (site.phases || []).map(function (p) {
          return '<div class="phase"><span>' + esc(p.name) + '</span><div class="progress' + (p.progress >= 100 ? " ok" : "") + '"><span style="width:' + p.progress + '%"></span></div><span class="num">' + p.progress + "%</span></div>";
        }).join("") +
      '</article><article class="card"><div class="card-head"><h2>งบค่าแรงเทียบใช้จริง</h2></div>' +
        '<div class="table-wrap"><table><thead><tr><th>รายการ</th><th>จำนวน</th></tr></thead><tbody>' +
        "<tr><td>งบค่าแรง</td><td class='num'>" + baht(site.budget) + "</td></tr>" +
        "<tr><td>ใช้จริงสะสม</td><td class='num" + (over ? " over" : "") + "'>" + baht(spent) + (over ? " · เกินงบ" : "") + "</td></tr>" +
        "<tr><td>คงเหลือ</td><td class='num'>" + baht(site.budget - spent) + "</td></tr>" +
        "<tr><td>โฟร์แมน</td><td>" + esc(site.foreman) + "</td></tr>" +
        "<tr><td>กำหนดส่งมอบ</td><td>" + esc(site.dueDate || "-") + "</td></tr>" +
        "</tbody></table></div></article></section>" +
      '<section class="card"><div class="card-head"><h2>อัปเดตความคืบหน้ารายทีม</h2></div><div class="form-grid">' +
        '<div class="field"><label>ทีม</label><select id="progTeam">' + teams.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>เฟสงาน</label><select id="progPhase">' + (site.phases || []).map(function (p) { return '<option value="' + esc(p.name) + '" data-progress="' + p.progress + '">' + esc(p.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>ความคืบหน้าไซต์ (%)</label><input id="progPercent" type="range" min="0" max="100" value="' + (site.progress || 0) + '"><div class="num" id="progPercentLabel">' + (site.progress || 0) + "%</div></div>" +
        '<div class="field"><label>ความคืบหน้าเฟส (%)</label><input id="progPhasePercent" type="number" min="0" max="100" value="' + (((site.phases || [])[0] || {}).progress || 0) + '"></div>' +
        '<div class="field span-2"><label>สรุปงาน</label><textarea id="progNote" placeholder="สรุปสิ่งที่ทำวันนี้"></textarea></div>' +
        '<div class="field span-2"><label>รูปหน้างาน</label><input id="progPhotos" type="file" accept="image/*" multiple></div>' +
      '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveProgress" type="button">บันทึกความคืบหน้า</button></div></section>' +
      '<section class="card"><div class="card-head"><h2>บันทึกความคืบหน้าตามลำดับเวลา</h2></div><div class="feed">' +
        (logs.length ? logs.map(function (l) {
          const team = teamById(l.teamId);
          return '<div class="feed-item"><strong>' + esc(l.date) + " · " + esc(team ? team.name : "ทีม") + " · " + l.percent + "%</strong><div>" +
            esc(l.note) + "</div>" + thumbsHtml(l.photos, site.name) + "</div>";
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
        (c.progress || 0) + "%</div></td><td><span class='status " + esc(c.status) + "'>" + statusLabel(c.status) + "</span></td></tr>";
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
              statusLabel(m.status) + '</span><button class="btn sm" data-toggle-ms="' + m.id + '" type="button">' +
              (m.status === "paid" ? "ยกเลิกการจ่าย" : "ทำเครื่องหมายว่าจ่ายแล้ว") + "</button></div>";
          }).join("") +
        '</article><article class="card"><div class="card-head"><h2>เพิ่มงาน Variation Order</h2></div><div class="form-grid">' +
          '<div class="field"><label>ประเภท</label><select id="voType"><option value="add">งานเพิ่ม</option><option value="reduce">งานลด</option><option value="fix">งานแก้ไข</option></select></div>' +
          '<div class="field"><label>จำนวนเงิน</label><input id="voAmount" type="number" min="0" value="0"></div>' +
          '<div class="field span-2"><label>ชื่องาน</label><input id="voTitle" placeholder="เช่น เพิ่มคานคอดิน"></div>' +
          '<div class="field span-2"><label>หมายเหตุ</label><input id="voNote" placeholder="เหตุผลหรือเลขที่แบบ"></div>' +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveVo" type="button">บันทึก VO</button></div>' +
        '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>วันที่</th><th>ประเภท</th><th>รายการ</th><th>จำนวน</th></tr></thead><tbody>' +
          (vos.length ? vos.map(function (v) {
            return "<tr><td>" + esc(v.date) + "</td><td>" + voTypeLabel(v.type) + "</td><td>" + esc(v.title) + "</td><td class='num'>" + baht(v.amount) + "</td></tr>";
          }).join("") : '<tr><td colspan="4" class="empty">ยังไม่มี VO</td></tr>') +
        "</tbody></table></div></article></section>" +
        '<section class="card"><div class="card-head"><h2>อัปเดตความคืบหน้างานเหมา</h2></div><div class="form-grid">' +
          '<div class="field"><label>ความคืบหน้า (%)</label><input id="cProg" type="number" min="0" max="100" value="' + (current.progress || 0) + '"></div>' +
          '<div class="field"><label>วันที่</label><input id="cDate" type="date" value="' + today() + '"></div>' +
          '<div class="field span-2"><label>สรุปงาน</label><textarea id="cNote"></textarea></div>' +
          '<div class="field span-2"><label>รูปหน้างาน</label><input id="cPhotos" type="file" accept="image/*" multiple></div>' +
        '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveContractProgress" type="button">บันทึกความคืบหน้างานเหมา</button></div>' +
        '<div class="feed" style="margin-top:14px">' + (logs.length ? logs.map(function (l) {
          return '<div class="feed-item"><strong>' + esc(l.date) + " · " + l.percent + "%</strong><div>" + esc(l.note) + "</div>" + thumbsHtml(l.photos, current.title) + "</div>";
        }).join("") : '<div class="empty">ยังไม่มีบันทึกความคืบหน้าของสัญญานี้</div>') + "</div></section>";
    }

    return (
      '<section class="card"><div class="toolbar"><div class="field"><label>กรองตามไซต์</label><select id="contractSite"><option value="">ทุกไซต์</option>' +
        sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.contractSiteId ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") +
      '</select></div></div><div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>สัญญา</th><th>ทีมผู้รับเหมา</th><th>มูลค่า</th><th>ประกันผลงาน 5%</th><th>จ่ายแล้ว</th><th>คงเหลือ</th><th>กำหนดส่ง</th><th>ความคืบหน้า</th><th>สถานะ</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="9" class="empty">ไม่พบสัญญา</td></tr>') +
      "</tbody></table></div></section>" + detail
    );
  }

  function earnedThisMonth(workerId) {
    const start = today().slice(0, 8) + "01";
    return state.data.attendance
      .filter(function (a) { return a.workerId === workerId && a.date >= start && a.date <= today(); })
      .reduce(function (s, a) { return s + (Number(a.wage) || 0); }, 0);
  }

  function advancedThisMonth(workerId) {
    const start = today().slice(0, 8) + "01";
    return state.data.advances
      .filter(function (a) {
        return a.workerId === workerId && (a.status === "approved" || a.status === "deducted" || a.status === "pending") && String(a.createdAt).slice(0, 10) >= start;
      })
      .reduce(function (s, a) { return s + (Number(a.amount) || 0); }, 0);
  }

  function advancesHtml() {
    const q = state.advanceWorkerQuery.trim().toLowerCase();
    const picks = state.data.workers.filter(function (w) {
      if (w.active === false) return false;
      if (!q) return true;
      return (w.name + " " + w.code + " " + w.role).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 12);
    const selected = workerById(state.advanceWorkerId);
    const earned = selected ? earnedThisMonth(selected.id) : 0;
    const advanced = selected ? advancedThisMonth(selected.id) : 0;
    const remain = earned - advanced;
    const over = selected && state.advanceAmount > remain;
    const filtered = state.data.advances.filter(function (a) {
      return state.advanceFilter === "all" || a.status === state.advanceFilter;
    });

    return (
      '<section class="grid advances-layout"><article class="card"><div class="card-head"><h2>บันทึกเบิกเงินรายคน</h2></div>' +
        '<div class="field"><label>ค้นหาคนงานจากชื่อ รหัส หรือตำแหน่ง</label><input id="advSearch" class="search" placeholder="เช่น วิชัย หรือ W-002" value="' + esc(state.advanceWorkerQuery) + '"></div>' +
        '<div class="worker-pick" style="margin-top:8px">' + picks.map(function (w) {
          return '<button type="button" data-pick-worker="' + w.id + '" class="' + (w.id === state.advanceWorkerId ? "on" : "") + '"><strong>' +
            esc(w.name) + "</strong> · " + esc(w.code) + " · " + esc(w.role) + "</button>";
        }).join("") + "</div>" +
        (selected ? '<div class="banner ' + (over ? "warn" : "ok") + '" style="margin-top:12px"><div><strong>' + esc(selected.name) +
          "</strong><div>ยอดสะสมรอบนี้ " + baht(earned) + " − เบิกไปแล้ว " + baht(advanced) + " = คงเหลือเบิกได้สูงสุด <b class='num'>" + baht(remain) +
          "</b></div></div>" + (over ? '<span class="status rejected">เกินวงเงิน</span>' : '<span class="status approved">อยู่ในวงเงิน</span>') + "</div>"
          : '<div class="banner info" style="margin-top:12px">เลือกคนงานก่อน จึงจะตรวจวงเงินเบิกได้</div>') +
        '<div class="form-grid" style="margin-top:12px">' +
          '<div class="field"><label>ประเภทการเบิก</label><select id="advType"><option value="wage"' + (state.advanceType === "wage" ? " selected" : "") +
            '>เบิกล่วงหน้าค่าแรง</option><option value="contract"' + (state.advanceType === "contract" ? " selected" : "") +
            '>เบิกงวดงานเหมา</option><option value="emergency"' + (state.advanceType === "emergency" ? " selected" : "") + ">เบิกฉุกเฉิน</option></select></div>" +
          '<div class="field"><label>จำนวนเงิน</label><input id="advAmount" type="number" min="0" value="' + esc(state.advanceAmount) + '"></div>' +
          '<div class="field span-2"><label>จำนวนด่วน</label><div class="quick-amounts">' +
            [300, 500, 1000, 2000].map(function (n) {
              return '<button class="chip' + (Number(state.advanceAmount) === n ? " on" : "") + '" data-amount="' + n + '" type="button">' + n.toLocaleString("th-TH") + " ฿</button>";
            }).join("") +
          "</div></div>" +
          '<div class="field span-2"><label>หมายเหตุ</label><input id="advNote" value="' + esc(state.advanceNote) + '" placeholder="เหตุผลการเบิก"></div>' +
          (over ? '<div class="field span-2"><label>หมายเหตุอนุมัติเกินวงเงิน</label><input id="advOverride" value="' + esc(state.advanceOverride) + '" placeholder="เจ้าของงานอนุมัติให้เบิกเกินได้เมื่อมีเหตุผล"></div>' : "") +
          '<div class="field span-2"><label>แนบสลิป / ใบเสร็จ</label><input id="advSlip" type="file" accept="image/*"></div>' +
        "</div>" +
        (state.advanceSlip ? '<div class="thumbs"><button type="button" data-lightbox="' + esc(state.advanceSlip) + '" data-title="สลิป"><img src="' + esc(state.advanceSlip) + '" alt="สลิป"></button></div>' : "") +
        '<div class="actions" style="margin-top:12px"><button class="btn primary" id="saveAdvance" type="button">ส่งคำขอเบิก</button></div>' +
      '</article><article class="card"><div class="card-head"><h2>คิวอนุมัติ</h2><button class="btn emerald sm" id="approveAll" type="button">อนุมัติทั้งหมดที่รอ</button></div>' +
        '<div class="filter-pills">' +
          [["all", "ทั้งหมด"], ["pending", "รออนุมัติ"], ["approved", "อนุมัติแล้ว"], ["deducted", "หักรอบจ่ายแล้ว"], ["rejected", "ไม่อนุมัติ"]].map(function (f) {
            return '<button class="chip filter-pill' + (state.advanceFilter === f[0] ? " on" : "") + '" data-filter="' + f[0] + '" type="button">' + f[1] + "</button>";
          }).join("") +
        "</div>" +
        '<div style="margin-top:12px">' +
          (filtered.length ? filtered.map(function (a) {
            const w = workerById(a.workerId);
            return '<article class="advance-card"><div class="advance-card-top"><div><strong>' + esc(w ? w.name : a.workerId) +
              "</strong><div class='note'>" + esc(w ? w.code : "") + " · " + advanceTypeLabel(a.type) +
              (a.note ? " · " + esc(a.note) : "") + "</div></div><span class='status " + esc(a.status) + "'>" + statusLabel(a.status) +
              "</span></div><div class='advance-card-top'><b class='num'>" + baht(a.amount) + "</b><div class='actions'>" +
              (a.slipPhoto ? '<button class="btn sm" data-lightbox="' + esc(a.slipPhoto) + '" data-title="สลิป" type="button">ดูสลิป</button>' : "") +
              (a.status === "pending" ? '<button class="btn sm emerald" data-adv="' + a.id + '" data-status="approved" type="button">อนุมัติ</button><button class="btn sm rose" data-adv="' + a.id + '" data-status="rejected" type="button">ปฏิเสธ</button>' : "") +
              (a.status === "approved" ? '<button class="btn sm" data-adv="' + a.id + '" data-status="deducted" type="button">หักรอบจ่ายแล้ว</button>' : "") +
              "</div></div></article>";
          }).join("") : '<div class="empty">ไม่มีรายการในตัวกรองนี้</div>') +
        "</div></article></section>"
    );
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

    return (
      '<section class="grid two-col"><article class="card" id="jobForm"><div class="card-head"><h2>เพิ่มงาน / ไซต์ / สัญญาใหม่</h2></div><div class="form-grid">' +
        '<div class="field"><label>ประเภทงาน</label><select id="jobType"><option value="construction">ก่อสร้าง</option><option value="daily">รายวัน</option><option value="contract">งานเหมา</option></select></div>' +
        '<div class="field"><label>ชื่องาน</label><input id="jobName" placeholder="เช่น บ้านพักอาศัย บางนา"></div>' +
        '<div class="field"><label>สถานที่</label><input id="jobLocation" placeholder="เขต / จังหวัด"></div>' +
        '<div class="field"><label>โฟร์แมน / ผู้รับเหมา</label><input id="jobForeman"></div>' +
        '<div class="field"><label>งบประมาณ / มูลค่าสัญญา</label><input id="jobBudget" type="number" min="0" value="0"></div>' +
        '<div class="field"><label>จำนวนคน</label><input id="jobHeadcount" type="number" min="0" value="0"></div>' +
        '<div class="field"><label>กำหนดส่งมอบ</label><input id="jobDue" type="date"></div>' +
        '<div class="field"><label>ชื่อทีม</label><input id="jobTeam" placeholder="เว้นว่างได้ ระบบจะตั้งชื่อให้อัตโนมัติ"></div>' +
      '</div><div class="actions" style="margin-top:12px"><button class="btn primary" id="saveJob" type="button">บันทึกงานใหม่</button></div></article>' +
      '<article class="card" id="workerForm"><div class="card-head"><h2>เพิ่มคนงานทีละคน</h2></div><div class="form-grid">' +
        '<div class="field"><label>รหัส</label><input value="สร้างอัตโนมัติเมื่อบันทึก" disabled></div>' +
        '<div class="field"><label>ชื่อ-นามสกุล</label><input id="wkName"></div>' +
        '<div class="field"><label>ตำแหน่ง / ทักษะ</label><input id="wkRole" placeholder="ช่างไม้"></div>' +
        '<div class="field"><label>ทีม</label><select id="wkTeam">' + teams.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + "</option>"; }).join("") + "</select></div>" +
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
        '<div class="toolbar"><input class="search" id="dirQuery" placeholder="ค้นหาชื่อ รหัส หรือตำแหน่ง" value="' + esc(state.dirQuery) + '">' +
        '<select class="control" id="dirTeam"><option value="">ทุกทีม</option>' + teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === state.dirTeam ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select>" +
        '<select class="control" id="dirType"><option value="">ทุกประเภทงาน</option><option value="construction"' + (state.dirType === "construction" ? " selected" : "") + '>ก่อสร้าง</option><option value="daily"' + (state.dirType === "daily" ? " selected" : "") + '>รายวัน</option><option value="contract"' + (state.dirType === "contract" ? " selected" : "") + ">งานเหมา</option></select></div>" +
        '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ตำแหน่ง</th><th>ทีม</th><th>ค่าแรง</th><th>ย้ายทีม / แก้ค่าแรง</th></tr></thead><tbody>' +
          dir.slice(0, 80).map(function (w) {
            const team = teamById(w.teamId);
            return "<tr><td>" + esc(w.code) + "</td><td>" + esc(w.name) + "</td><td>" + esc(w.role) + "</td><td>" + esc(team ? team.name : "-") +
              "</td><td class='num'>" + baht(w.dailyRate) + "</td><td><div class='actions'><input class='control' style='width:90px' data-rate='" + w.id + "' type='number' value='" + w.dailyRate + "'>" +
              "<select class='control' data-move='" + w.id + "'>" + teams.map(function (t) { return '<option value="' + t.id + '"' + (t.id === w.teamId ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") +
              "</select><button class='btn sm' data-save-worker='" + w.id + "' type='button'>บันทึก</button></div></td></tr>";
          }).join("") +
        "</tbody></table></div>" +
        (dir.length > 80 ? '<p class="note">แสดง 80 คนแรกจาก ' + dir.length + " คน ใช้ช่องค้นหาเพื่อเจาะจง</p>" : "") +
      "</section>"
    );
  }

  function render() {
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
    else if (state.view === "construction") view.innerHTML = constructionHtml();
    else if (state.view === "contracts") view.innerHTML = contractsHtml();
    else if (state.view === "advances") view.innerHTML = advancesHtml();
    else view.innerHTML = setupHtml();
    if (state.view === "overview") drawOverviewCharts();
    bindView();
  }

  async function refreshFrom(result) {
    state.data = result.data;
    render();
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
      render();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function bindView() {
    const view = $("view");

    view.querySelectorAll("[data-go]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.getAttribute("data-go");
        location.hash = state.view;
        render();
        const focus = btn.getAttribute("data-focus");
        if (focus && $(focus)) $(focus).scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    view.querySelectorAll("[data-lightbox]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        openLightbox(btn.getAttribute("data-lightbox"), btn.getAttribute("data-title"));
      });
    });

    if (state.view === "attendance") bindAttendance();
    if (state.view === "construction") bindConstruction();
    if (state.view === "contracts") bindContracts();
    if (state.view === "advances") bindAdvances();
    if (state.view === "setup") bindSetup();
  }

  function bindAttendance() {
    $("attTeam").addEventListener("change", function () { state.attendanceTeamId = this.value; render(); });
    $("attDate").addEventListener("change", function () { state.attendanceDate = this.value; render(); });
    $("attSearch").addEventListener("input", function () {
      state.attendanceSearch = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("attSearch");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("hideNormal").addEventListener("change", function () { state.hideNormal = this.checked; render(); });
    $("markAllPresent").addEventListener("click", async function () {
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        return { workerId: w.id, teamId: w.teamId, status: "present", otHours: 0 };
      });
      try {
        const result = await API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records });
        state.data = result.data;
        toast("บันทึกมาครบทั้งทีมแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("copyYesterday").addEventListener("click", async function () {
      const y = MockData.addDays(state.attendanceDate, -1);
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        const prev = attOf(y, w.id);
        return { workerId: w.id, teamId: w.teamId, status: prev ? prev.status : "present", otHours: prev ? prev.otHours : 0 };
      });
      try {
        const result = await API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records });
        state.data = result.data;
        toast("คัดลอกสถานะจากเมื่อวานแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("confirmTeam").addEventListener("click", async function () {
      const records = workersOf(state.attendanceTeamId).map(function (w) {
        const a = attOf(state.attendanceDate, w.id);
        return { workerId: w.id, teamId: w.teamId, status: a ? a.status : "present", otHours: a ? a.otHours : 0 };
      });
      try {
        const result = await API.mutate("saveAttendanceBatch", { date: state.attendanceDate, records: records, confirmTeamId: state.attendanceTeamId });
        state.data = result.data;
        toast("ยืนยันเช็กชื่อทีมแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("view").querySelectorAll(".worker-row").forEach(function (row) {
      const id = row.getAttribute("data-worker");
      row.querySelectorAll("[data-att]").forEach(function (btn) {
        btn.addEventListener("click", function () { saveAttendance(id, { status: btn.getAttribute("data-att") }); });
      });
      row.querySelectorAll("[data-ot]").forEach(function (btn) {
        btn.addEventListener("click", function () { saveAttendance(id, { otHours: Number(btn.getAttribute("data-ot")) }); });
      });
    });
    $("saveTeamLog").addEventListener("click", async function () {
      try {
        const photos = await readPhotos($("teamPhotos"));
        const result = await API.mutate("addTeamLog", {
          date: state.attendanceDate,
          teamId: state.attendanceTeamId,
          output: $("teamOutput").value.trim(),
          photos: photos
        });
        state.data = result.data;
        toast("บันทึกผลงานทีมแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
  }

  function bindConstruction() {
    $("view").querySelectorAll("[data-site]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.siteId = btn.getAttribute("data-site"); render(); });
    });
    const slider = $("progPercent");
    if (slider) slider.addEventListener("input", function () { $("progPercentLabel").textContent = slider.value + "%"; });
    const phaseSelect = $("progPhase");
    if (phaseSelect) phaseSelect.addEventListener("change", function () {
      const opt = phaseSelect.options[phaseSelect.selectedIndex];
      $("progPhasePercent").value = opt ? (opt.getAttribute("data-progress") || "0") : "0";
    });
    const save = $("saveProgress");
    if (save) save.addEventListener("click", async function () {
      try {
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
        state.data = result.data;
        if (phaseName) {
          const phaseResult = await API.mutate("updateSitePhase", {
            siteId: state.siteId,
            phaseName: phaseName,
            progress: phaseProgress
          });
          state.data = phaseResult.data;
        }
        toast("บันทึกความคืบหน้าแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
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
      btn.addEventListener("click", async function () {
        try {
          const result = await API.mutate("toggleMilestone", { id: btn.getAttribute("data-toggle-ms") });
          state.data = result.data;
          toast("อัปเดตงวดงานแล้ว");
          render();
        } catch (err) { toast(err.message, true); }
      });
    });
    const saveVo = $("saveVo");
    if (saveVo) saveVo.addEventListener("click", async function () {
      const title = $("voTitle").value.trim();
      if (!title) return toast("กรุณาใส่ชื่องาน", true);
      try {
        const result = await API.mutate("addVariation", {
          contractId: state.contractId,
          type: $("voType").value,
          title: title,
          amount: Number($("voAmount").value) || 0,
          note: $("voNote").value.trim(),
          date: today()
        });
        state.data = result.data;
        toast("บันทึก VO แล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    const saveProg = $("saveContractProgress");
    if (saveProg) saveProg.addEventListener("click", async function () {
      try {
        const contract = state.data.contracts.find(function (c) { return c.id === state.contractId; });
        const photos = await readPhotos($("cPhotos"));
        const result = await API.mutate("addProgressLog", {
          siteId: contract ? contract.siteId : "",
          teamId: contract ? contract.teamId : "",
          contractId: state.contractId,
          percent: Number($("cProg").value) || 0,
          note: $("cNote").value.trim(),
          photos: photos,
          date: $("cDate").value || today()
        });
        state.data = result.data;
        toast("บันทึกความคืบหน้างานเหมาแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
  }

  function bindAdvances() {
    $("advSearch").addEventListener("input", function () {
      state.advanceWorkerQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("advSearch");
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
      } catch (err) { toast(err.message, true); }
    });
    $("saveAdvance").addEventListener("click", async function () {
      if (!state.advanceWorkerId) return toast("กรุณาเลือกคนงาน", true);
      if (!(state.advanceAmount > 0)) return toast("กรุณาใส่จำนวนเงิน", true);
      const remain = earnedThisMonth(state.advanceWorkerId) - advancedThisMonth(state.advanceWorkerId);
      if (state.advanceAmount > remain && !state.advanceOverride.trim()) {
        return toast("ยอดเกินวงเงิน กรุณาใส่หมายเหตุอนุมัติเกินวงเงิน", true);
      }
      try {
        const result = await API.mutate("addAdvance", {
          workerId: state.advanceWorkerId,
          type: state.advanceType,
          amount: state.advanceAmount,
          note: state.advanceNote,
          overrideNote: state.advanceOverride,
          slipPhoto: state.advanceSlip
        });
        state.data = result.data;
        state.advanceNote = "";
        state.advanceOverride = "";
        state.advanceSlip = "";
        toast("ส่งคำขอเบิกแล้ว รออนุมัติ");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("view").querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.advanceFilter = btn.getAttribute("data-filter"); render(); });
    });
    $("approveAll").addEventListener("click", async function () {
      try {
        const result = await API.mutate("batchApproveAdvances", {});
        state.data = result.data;
        toast("อนุมัติรายการที่รอทั้งหมดแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("view").querySelectorAll("[data-adv]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        try {
          const result = await API.mutate("updateAdvanceStatus", { id: btn.getAttribute("data-adv"), status: btn.getAttribute("data-status") });
          state.data = result.data;
          toast("อัปเดตสถานะการเบิกแล้ว");
          render();
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function bindSetup() {
    $("saveJob").addEventListener("click", async function () {
      const name = $("jobName").value.trim();
      if (!name) return toast("กรุณาใส่ชื่องาน", true);
      try {
        const result = await API.mutate("addSite", {
          type: $("jobType").value,
          name: name,
          location: $("jobLocation").value.trim(),
          foreman: $("jobForeman").value.trim(),
          budget: Number($("jobBudget").value) || 0,
          headcount: Number($("jobHeadcount").value) || 0,
          dueDate: $("jobDue").value,
          teamName: $("jobTeam").value.trim()
        });
        state.data = result.data;
        toast("เพิ่มงานใหม่แล้ว ไซต์และทีมพร้อมใช้ในทุกหน้า");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("saveWorker").addEventListener("click", async function () {
      const name = $("wkName").value.trim();
      if (!name) return toast("กรุณาใส่ชื่อคนงาน", true);
      try {
        const result = await API.mutate("addWorker", {
          name: name,
          role: $("wkRole").value.trim() || "กรรมกร",
          teamId: $("wkTeam").value,
          dailyRate: Number($("wkRate").value) || 0,
          phone: $("wkPhone").value.trim()
        });
        state.data = result.data;
        toast("เพิ่มคนงานแล้ว พร้อมใช้ในหน้าเช็กชื่อและเบิกเงิน");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("bulkTeam").addEventListener("change", function () { state.bulkTeamId = this.value; });
    $("bulkText").addEventListener("input", function () {
      state.bulkText = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("bulkText");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("saveBulk").addEventListener("click", async function () {
      const rows = parseBulk(state.bulkText).filter(function (r) { return r.ok; });
      if (!rows.length) return toast("ยังไม่มีรายชื่อที่นำเข้าได้", true);
      try {
        const result = await API.mutate("bulkAddWorkers", { teamId: $("bulkTeam").value, workers: rows });
        state.data = result.data;
        state.bulkText = "";
        toast("นำเข้าคนงาน " + rows.length + " คนแล้ว");
        render();
      } catch (err) { toast(err.message, true); }
    });
    $("dirQuery").addEventListener("input", function () {
      state.dirQuery = this.value;
      const pos = this.selectionStart;
      render();
      const el = $("dirQuery");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    $("dirTeam").addEventListener("change", function () { state.dirTeam = this.value; render(); });
    $("dirType").addEventListener("change", function () { state.dirType = this.value; render(); });
    $("view").querySelectorAll("[data-save-worker]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const id = btn.getAttribute("data-save-worker");
        const rate = $("view").querySelector('[data-rate="' + id + '"]').value;
        const teamId = $("view").querySelector('[data-move="' + id + '"]').value;
        try {
          const result = await API.mutate("updateWorker", { id: id, dailyRate: Number(rate) || 0, teamId: teamId });
          state.data = result.data;
          toast("อัปเดตคนงานแล้ว");
          render();
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function openSettings() {
    $("gasUrlInput").value = API.getGasUrl();
    $("gasTokenInput").value = API.getToken();
    $("connHint").textContent = API.isLive()
      ? "กำลังใช้ Google Sheets ผ่าน Web App ที่บันทึกไว้"
      : "ยังไม่ได้เชื่อม Google Sheets — แอปใช้ข้อมูลตัวอย่างในเครื่อง และทุกปุ่มใช้งานได้ทันที";
    $("settingsModal").classList.add("open");
  }

  function closeSettings() { $("settingsModal").classList.remove("open"); }

  async function reloadData(message) {
    state.loading = true;
    render();
    try {
      state.data = await API.loadAll();
      state.error = "";
      if (message) toast(message);
    } catch (err) {
      state.error = err.message;
      toast(err.message, true);
    }
    state.loading = false;
    render();
  }

  function bindChrome() {
    document.body.addEventListener("click", function (ev) {
      const navBtn = ev.target.closest("[data-view]");
      if (navBtn && (navBtn.closest("#sideNav") || navBtn.closest("#bottomNav"))) {
        state.view = navBtn.getAttribute("data-view");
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
    $("closeSettingsBtn").addEventListener("click", closeSettings);
    $("settingsModal").addEventListener("click", function (ev) { if (ev.target === $("settingsModal")) closeSettings(); });
    $("closeLightboxBtn").addEventListener("click", closeLightbox);
    $("lightboxModal").addEventListener("click", function (ev) { if (ev.target === $("lightboxModal")) closeLightbox(); });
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
        toast(err.message, true);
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
      if (API.isLive()) return toast("รีเซ็ตได้เฉพาะโหมดทดลอง", true);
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
        toast("ดาวน์โหลดไม่สำเร็จ เปิดไฟล์ gas/Code.gs จากโปรเจกต์แทน", true);
      }
    });
    window.addEventListener("hashchange", function () {
      const id = (location.hash || "#overview").slice(1);
      if (NAV.some(function (n) { return n.id === id; })) {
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
    await reloadData();
  }

  boot();
})();
