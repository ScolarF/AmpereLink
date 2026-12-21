/* =====================================================================
   AmperLink — Interactive Multi-App Functioning Wireframe Controller
   Covers: Landing, Master Admin, Motor Owner, Collector Phone, Customer
   Zero Unicode emojis — uses AL.icon() 1.5px vector SVGs & studio PNGs.
   ===================================================================== */
window.AL = window.AL || {};

AL.state = AL.loadState();

AL.temp = {
  colSearch: "",
  colNeighborhood: "",
  colChip: "all", // all | not_read | unpaid | paid
  ownerSearch: "",
  subSearch: "",
  subNeighborhood: "",
  billMonth: "2026-12",
  billStatus: "",
  reportMonth: "2026-12",
  colPayMethod: "cash",
  adminPrefillReqId: null,
  ownerEditId: null,
  modalHtml: null,
  modalWide: false,
  loginErrors: { admin: "", owner: "", collector: "", customer: "" }
};

// -------------------- Core Helpers --------------------
function e(v) {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ic(name, size, cls) { return AL.icon(name, size || 16, cls); }
function t(k) { return AL.t(k); }
function money(n) { return "$" + Number(n || 0).toFixed(2); }
function lbpVal(usd, rate) { return Math.round(((Number(usd || 0) * Number(rate || 89500)) / 1000)) * 1000; }
function lbp(usd, rate) { return lbpVal(usd, rate).toLocaleString("en-US") + " LBP"; }
function r2(n) { return Math.round(Number(n || 0) * 100) / 100; }
function nowStr() {
  var d = new Date();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
}
function todayStr() { return nowStr().slice(0, 10); }
function pad2(n) { return (n < 10 ? "0" : "") + n; }

function byId(arr, id) {
  id = Number(id);
  for (var i = 0; i < arr.length; i++) {
    if (Number(arr[i].id) === id) return arr[i];
  }
  return null;
}

function latestSetting(ownerId) {
  var rows = AL.state.monthly_settings.filter(function (s) { return s.owner_id === ownerId; });
  if (!rows.length) return null;
  rows.sort(function (a, b) { return a.bill_month < b.bill_month ? 1 : (a.bill_month > b.bill_month ? -1 : 0); });
  return rows[0];
}

function latestReadingForSub(subId) {
  var rows = AL.state.readings.filter(function (r) { return r.subscriber_id === subId; });
  return rows.length ? rows[rows.length - 1] : null;
}

function readingForSubSetting(subId, settingId) {
  for (var i = AL.state.readings.length - 1; i >= 0; i--) {
    var r = AL.state.readings[i];
    if (r.subscriber_id === subId && r.setting_id === settingId) return r;
  }
  return null;
}

function latestBillForSub(subId) {
  var rows = AL.state.bills.filter(function (b) { return b.subscriber_id === subId; });
  return rows.length ? rows[rows.length - 1] : null;
}

function billForReading(readingId) {
  for (var i = 0; i < AL.state.bills.length; i++) {
    if (AL.state.bills[i].reading_id === readingId) return AL.state.bills[i];
  }
  return null;
}

function ownerIsActive(ownerId) {
  var o = byId(AL.state.owners, ownerId);
  return !!o && o.status === "active";
}

function toast(msg, kind) {
  var box = document.getElementById("toast-container");
  if (!box) return;
  var el = document.createElement("div");
  el.className = "toast " + (kind || "ok");
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(function () {
    el.style.opacity = "0";
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
  }, 3200);
}

function statusBadge(st) {
  return '<span class="badge badge-' + e(st) + '"><span class="badge-dot"></span>' + e(t(st)) + "</span>";
}

function kpiCard(label, value, sub, iconName, tone) {
  return '<div class="kpi-card">' +
    '<div class="kpi-head"><span class="kpi-label">' + e(label) + '</span>' +
      (iconName ? '<span class="kpi-icon ' + e(tone || "") + '">' + ic(iconName, 15) + '</span>' : '') +
    '</div>' +
    '<div class="kpi-value tabular">' + e(value) + '</div>' +
    (sub ? '<div class="kpi-sub">' + e(sub) + '</div>' : '') +
  '</div>';
}

function specNote(tag, text) {
  return '<div class="spec-note"><span class="spec-tag">' + e(tag) + '</span><span>' + e(text) + "</span></div>";
}

function openModal(html, wide) {
  AL.temp.modalHtml = html;
  AL.temp.modalWide = !!wide;
  renderModal();
}

function closeModal() {
  AL.temp.modalHtml = null;
  renderModal();
}

function renderModal() {
  var root = document.getElementById("modal-root");
  if (!root) return;
  if (!AL.temp.modalHtml) {
    root.innerHTML = "";
    return;
  }
  root.innerHTML =
    '<div class="modal-backdrop" onclick="if(event.target===this) AL.closeModal()">' +
    '<div class="modal ' + (AL.temp.modalWide ? "modal-lg" : "") + '">' + AL.temp.modalHtml + "</div></div>";
}

// -------------------- Theme, Language, Wireframe Mode --------------------
function applyHtmlFlags() {
  var ui = AL.state.ui;
  document.documentElement.setAttribute("data-theme", ui.theme);
  document.documentElement.setAttribute("data-wireframe", ui.wireframe);
  document.documentElement.setAttribute("data-notes", ui.showNotes ? "on" : "off");
  document.documentElement.setAttribute("lang", ui.lang);
  document.documentElement.setAttribute("dir", ui.lang === "ar" ? "rtl" : "ltr");
}

function toggleTheme(ev) {
  var ui = AL.state.ui;
  var next = ui.theme === "dark" ? "light" : "dark";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var x = ev && ev.clientX ? ev.clientX : window.innerWidth - 80;
  var y = ev && ev.clientY ? ev.clientY : 28;
  var maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  function swap() {
    ui.theme = next;
    AL.saveState(AL.state);
    applyHtmlFlags();
    render();
  }

  if (document.startViewTransition && !reduce) {
    document.documentElement.setAttribute("data-theme-dir", next === "dark" ? "to-dark" : "to-light");
    var vt = document.startViewTransition(swap);
    vt.ready.then(function () {
      var target = next === "dark" ? "::view-transition-new(root)" : "::view-transition-old(root)";
      var from = next === "dark" ? "circle(0px at " + x + "px " + y + "px)" : "circle(" + maxR + "px at " + x + "px " + y + "px)";
      var to = next === "dark" ? "circle(" + maxR + "px at " + x + "px " + y + "px)" : "circle(0px at " + x + "px " + y + "px)";
      document.documentElement.animate({ clipPath: [from, to] }, {
        duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: target
      });
    }).catch(function () {});
  } else {
    swap();
  }
}

function toggleLang() {
  AL.state.ui.lang = AL.state.ui.lang === "en" ? "ar" : "en";
  AL.saveState(AL.state);
  applyHtmlFlags();
  render();
}

function toggleWireframe() {
  AL.state.ui.wireframe = AL.state.ui.wireframe === "styled" ? "blueprint" : "styled";
  AL.saveState(AL.state);
  applyHtmlFlags();
  render();
}

function toggleNotes() {
  AL.state.ui.showNotes = !AL.state.ui.showNotes;
  AL.saveState(AL.state);
  applyHtmlFlags();
  render();
}

function resetDemo() {
  if (!confirm("Reset all demo data back to the initial seed state?")) return;
  AL.resetState();
  AL.temp.loginErrors = { admin: "", owner: "", collector: "", customer: "" };
  applyHtmlFlags();
  toast("Demo data restored to initial seed.", "ok");
  render();
}

function goApp(app, subPage) {
  AL.state.ui.app = app;
  if (app === "admin" && subPage) AL.state.ui.adminPage = subPage;
  if (app === "owner" && subPage) AL.state.ui.ownerPage = subPage;
  if (app === "collector" && subPage) AL.state.ui.colPage = subPage;
  if (app === "customer" && subPage) AL.state.ui.custPage = subPage;
  AL.saveState(AL.state);
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

// -------------------- Shared Transactional Engine --------------------
function recordMeterReading(subscriberId, currentReadingVal, collectorIdOrNull) {
  var sub = byId(AL.state.subscribers, subscriberId);
  if (!sub) return { ok: false, error: "Subscriber not found." };
  var setting = latestSetting(sub.owner_id);
  if (!setting) return { ok: false, error: "Owner has not configured this month's rate yet." };
  if (readingForSubSetting(sub.id, setting.id)) {
    return { ok: false, error: "A reading is already saved for " + setting.bill_month + ". Only the owner can correct it." };
  }

  var curr = Number(currentReadingVal);
  if (isNaN(curr)) return { ok: false, error: "Enter a valid numeric meter reading." };
  var prevReadObj = latestReadingForSub(sub.id);
  var prev = prevReadObj ? Number(prevReadObj.current_reading) : Number(sub.initial_reading);
  if (curr < prev) {
    return { ok: false, error: "Current reading (" + curr + ") cannot be lower than previous (" + prev + ")." };
  }

  var kwh = r2(curr - prev);

  var isFlagged = 0;
  if (kwh === 0) {
    isFlagged = 1;
  } else {
    var past = AL.state.readings.filter(function (r) { return r.subscriber_id === sub.id; }).slice(-3);
    if (past.length >= 3) {
      var avg3 = past.reduce(function (s, r) { return s + Number(r.kwh_used); }, 0) / 3;
      if (kwh > 2 * avg3 || kwh < 0.3 * avg3) isFlagged = 1;
    }
  }

  var prevBalance = 0;
  for (var i = AL.state.bills.length - 1; i >= 0; i--) {
    var b = AL.state.bills[i];
    if (b.subscriber_id === sub.id) {
      if (b.status === "unpaid" || b.status === "partial") {
        prevBalance = Number(b.remaining);
        b.status = "carried";
      }
      break;
    }
  }

  var plan = byId(AL.state.plans, sub.plan_id);
  var planFee = plan ? Number(plan.monthly_fee) : 18;
  var cons = r2(kwh * Number(setting.kwh_price));
  var totalDue = r2(planFee + cons + prevBalance);

  var readId = AL.state.counters.reading++;
  var reading = {
    id: readId, subscriber_id: sub.id, setting_id: setting.id,
    collector_id: collectorIdOrNull, previous_reading: prev, current_reading: curr,
    kwh_used: kwh, is_flagged: isFlagged, reading_date: nowStr()
  };
  AL.state.readings.push(reading);

  var billId = AL.state.counters.bill++;
  var bill = {
    id: billId, subscriber_id: sub.id, reading_id: readId, setting_id: setting.id,
    plan_fee: planFee, kwh_used: kwh, kwh_price: Number(setting.kwh_price),
    consumption_amount: cons, previous_balance: prevBalance,
    total_due: totalDue, amount_paid: 0, remaining: totalDue,
    status: "unpaid", created_at: nowStr()
  };
  AL.state.bills.push(bill);
  AL.saveState(AL.state);
  return { ok: true, reading: reading, bill: bill };
}

function correctMeterReading(readingId, newCurrentVal) {
  var r = byId(AL.state.readings, readingId);
  if (!r) return { ok: false, error: "Reading not found." };
  var bill = billForReading(r.id);
  if (bill && Number(bill.amount_paid) > 0) {
    return { ok: false, error: "Cannot correct reading: a payment has already been recorded on this bill." };
  }
  var curr = Number(newCurrentVal);
  if (isNaN(curr) || curr < Number(r.previous_reading)) {
    return { ok: false, error: "New reading must be >= previous reading (" + r.previous_reading + ")." };
  }
  r.current_reading = r2(curr);
  r.kwh_used = r2(curr - Number(r.previous_reading));
  r.collector_id = null;

  var past = AL.state.readings.filter(function (x) { return x.subscriber_id === r.subscriber_id && x.id < r.id; }).slice(-3);
  r.is_flagged = 0;
  if (r.kwh_used === 0) r.is_flagged = 1;
  else if (past.length >= 3) {
    var avg3 = past.reduce(function (s, x) { return s + Number(x.kwh_used); }, 0) / 3;
    if (r.kwh_used > 2 * avg3 || r.kwh_used < 0.3 * avg3) r.is_flagged = 1;
  }

  if (bill) {
    bill.kwh_used = r.kwh_used;
    bill.consumption_amount = r2(bill.kwh_used * Number(bill.kwh_price));
    bill.total_due = r2(Number(bill.plan_fee) + bill.consumption_amount + Number(bill.previous_balance));
    bill.remaining = r2(bill.total_due - Number(bill.amount_paid));
  }
  AL.saveState(AL.state);
  return { ok: true, reading: r, bill: bill };
}

function recordPayment(billId, amountUsd, method, collectorIdOrNull) {
  var bill = byId(AL.state.bills, billId);
  if (!bill) return { ok: false, error: "Bill not found." };
  var amt = r2(amountUsd);
  if (isNaN(amt) || amt <= 0) return { ok: false, error: "Enter a valid amount greater than $0." };
  if (amt > Number(bill.remaining) + 0.001) {
    return { ok: false, error: "Amount exceeds remaining balance (" + money(bill.remaining) + ")." };
  }
  if (method !== "cash" && method !== "whish") return { ok: false, error: "Choose Cash or Whish Money." };

  var setting = byId(AL.state.monthly_settings, bill.setting_id);
  var ym = setting ? setting.bill_month.replace("-", "") : "202612";
  var pid = AL.state.counters.payment++;
  var rcNo = "RC-" + ym + "-" + ("00000" + pid).slice(-5);

  var pay = {
    id: pid, bill_id: bill.id, collector_id: collectorIdOrNull,
    receipt_no: rcNo, amount_usd: amt, method: method,
    lbp_rate: setting ? setting.lbp_rate : 89500, paid_at: nowStr()
  };
  AL.state.payments.push(pay);
  bill.amount_paid = r2(Number(bill.amount_paid) + amt);
  bill.remaining = r2(Math.max(0, Number(bill.total_due) - bill.amount_paid));
  bill.status = bill.remaining <= 0.001 ? "paid" : "partial";
  AL.saveState(AL.state);
  return { ok: true, payment: pay, bill: bill };
}

function exportOwnerCsv(type) {
  var oid = AL.state.sessions.owner_id;
  var month = AL.temp.reportMonth || "2026-12";
  var rows = [];
  if (type === "subscribers") {
    rows.push(["Code", "Full Name", "Phone", "Neighborhood", "Plan", "Meter No", "Status"]);
    AL.state.subscribers.filter(function (s) { return s.owner_id === oid; }).forEach(function (s) {
      var nb = byId(AL.state.neighborhoods, s.neighborhood_id);
      var pl = byId(AL.state.plans, s.plan_id);
      rows.push([s.sub_code, s.full_name, s.phone, nb ? nb.name : "", pl ? pl.amperage + "A" : "", s.meter_number, s.status]);
    });
  } else if (type === "bills") {
    rows.push(["Month", "Sub Code", "Subscriber", "kWh", "Plan Fee", "Consumption", "Prev Balance", "Total Due", "Paid", "Remaining", "Status"]);
    AL.state.bills.forEach(function (b) {
      var sub = byId(AL.state.subscribers, b.subscriber_id);
      var st = byId(AL.state.monthly_settings, b.setting_id);
      if (!sub || sub.owner_id !== oid || !st || st.bill_month !== month) return;
      rows.push([st.bill_month, sub.sub_code, sub.full_name, b.kwh_used, b.plan_fee, b.consumption_amount, b.previous_balance, b.total_due, b.amount_paid, b.remaining, b.status]);
    });
  } else if (type === "payments") {
    rows.push(["Receipt No", "Paid At", "Sub Code", "Subscriber", "Amount USD", "Method", "Collector"]);
    AL.state.payments.forEach(function (p) {
      var b = byId(AL.state.bills, p.bill_id);
      var sub = b ? byId(AL.state.subscribers, b.subscriber_id) : null;
      var st = b ? byId(AL.state.monthly_settings, b.setting_id) : null;
      if (!sub || sub.owner_id !== oid || !st || st.bill_month !== month) return;
      var col = p.collector_id ? byId(AL.state.collectors, p.collector_id) : null;
      rows.push([p.receipt_no, p.paid_at, sub.sub_code, sub.full_name, p.amount_usd, p.method, col ? col.full_name : "Office"]);
    });
  } else {
    rows.push(["Sub Code", "Subscriber", "Phone", "Neighborhood", "Bill Month", "Remaining USD", "Status"]);
    AL.state.bills.forEach(function (b) {
      var sub = byId(AL.state.subscribers, b.subscriber_id);
      var st = byId(AL.state.monthly_settings, b.setting_id);
      if (!sub || sub.owner_id !== oid || b.status === "carried" || Number(b.remaining) <= 0) return;
      var nb = byId(AL.state.neighborhoods, sub.neighborhood_id);
      rows.push([sub.sub_code, sub.full_name, sub.phone, nb ? nb.name : "", st ? st.bill_month : "", b.remaining, b.status]);
    });
  }
  var csv = "\uFEFF" + rows.map(function (r) {
    return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(",");
  }).join("\r\n");
  var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "amperlink_" + type + "_" + month + ".csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  toast("CSV exported (UTF-8 BOM): " + a.download, "ok");
}

// -------------------- Top Presenter Bar --------------------
function renderPresenterBar() {
  var ui = AL.state.ui;
  var s = AL.state.sessions;
  var ownerActive = s.owner_id && ownerIsActive(s.owner_id);
  var col = s.collector_id ? byId(AL.state.collectors, s.collector_id) : null;
  var colOk = col && ownerIsActive(col.owner_id);
  var sub = s.subscriber_id ? byId(AL.state.subscribers, s.subscriber_id) : null;
  var subOk = sub && ownerIsActive(sub.owner_id);

  return '' +
    '<div class="presenter-bar no-print">' +
      '<div class="presenter-brand">' +
        '<span class="wf-tag">' + e(t("wf_tag")) + '</span>' +
        '<span class="presenter-sep">/</span>' +
        '<span class="presenter-title">Interactive Prototype</span>' +
      '</div>' +
      '<div class="app-tabs" role="tablist">' +
        '<button class="app-tab ' + (ui.app === "landing" ? "active" : "") + '" onclick="AL.goApp(\'landing\')">' + e(t("tab_landing")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "admin" ? "active" : "") + '" onclick="AL.goApp(\'admin\')"><span class="sess-dot ' + (s.admin_id ? "on" : "") + '"></span>' + e(t("tab_admin")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "owner" ? "active" : "") + '" onclick="AL.goApp(\'owner\')"><span class="sess-dot ' + (ownerActive ? "on" : "") + '"></span>' + e(t("tab_owner")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "collector" ? "active" : "") + '" onclick="AL.goApp(\'collector\')"><span class="sess-dot ' + (colOk ? "on" : "") + '"></span>' + e(t("tab_collector")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "customer" ? "active" : "") + '" onclick="AL.goApp(\'customer\')"><span class="sess-dot ' + (subOk ? "on" : "") + '"></span>' + e(t("tab_customer")) + '</button>' +
      '</div>' +
      '<div class="presenter-controls">' +
        '<button class="ctrl-btn ' + (ui.wireframe === "blueprint" ? "is-on" : "") + '" onclick="AL.toggleWireframe()">' + ic("layers", 13) + '<span>' + e(ui.wireframe === "blueprint" ? t("mode_blueprint") : t("mode_styled")) + '</span></button>' +
        '<button class="ctrl-btn ' + (ui.showNotes ? "is-on" : "") + '" onclick="AL.toggleNotes()">' + ic("code", 13) + '<span>' + e(t("notes_on")) + '</span></button>' +
        '<button class="ctrl-btn" onclick="AL.toggleLang()">' + ic("globe", 13) + '<span>' + (ui.lang === "en" ? "عربي" : "EN") + '</span></button>' +
        '<button class="ctrl-btn" onclick="AL.toggleTheme(event)">' + ic(ui.theme === "dark" ? "sun" : "moon", 13) + '<span>' + (ui.theme === "dark" ? e(t("light")) : e(t("dark"))) + '</span></button>' +
        '<button class="ctrl-btn danger" onclick="AL.resetDemo()">' + ic("rotate", 13) + '<span>' + e(t("reset_demo")) + '</span></button>' +
      '</div>' +
    '</div>';
}

// -------------------- VIEW 1: PUBLIC LANDING PAGE --------------------
function renderLanding() {
  var st = AL.state;
  var activeOwners = st.owners.filter(function (o) { return o.status === "active"; }).length;
  var totalSubs = st.subscribers.length;
  var newReqs = st.owner_requests.filter(function (r) { return r.status === "new"; }).length;

  return '' +
    '<header class="landing-nav">' +
      '<div class="landing-nav-inner">' +
        '<a href="#" class="brand-link" onclick="event.preventDefault();AL.goApp(\'landing\')">' + AL.brandLockup(null, 30) + '</a>' +
        '<nav class="landing-links">' +
          '<a href="#features">' + e(t("nav_features")) + '</a>' +
          '<a href="#how">' + e(t("nav_how")) + '</a>' +
          '<a href="#apps">' + e(t("nav_apps")) + '</a>' +
          '<a href="#request">' + e(t("nav_request")) + '</a>' +
        '</nav>' +
        '<div class="landing-actions">' +
          '<button class="btn btn-sm" onclick="AL.goApp(\'customer\')">' + e(t("cust_role")) + '</button>' +
          '<button class="btn btn-sm btn-primary" onclick="AL.goApp(\'owner\')">' + e(t("login")) + ' ' + ic("arrow-right", 14) + '</button>' +
        '</div>' +
      '</div>' +
    '</header>' +

    '<section class="hero">' +
      '<div class="hero-inner">' +
        '<div class="hero-copy">' +
          '<div class="eyebrow"><span class="eyebrow-pip"></span>' + e(t("hero_eyebrow")) + '</div>' +
          '<h1>' + e(t("hero_title")) + '</h1>' +
          '<p class="hero-lead">' + e(t("hero_sub")) + '</p>' +
          '<div class="hero-ctas">' +
            '<a href="#request" class="btn btn-lg btn-amber">' + e(t("hero_cta_1")) + '</a>' +
            '<a href="#apps" class="btn btn-lg">' + e(t("hero_cta_2")) + '</a>' +
          '</div>' +
          '<div class="hero-ledger">' +
            '<div class="ledger-item"><div class="ledger-val tabular">' + activeOwners + '</div><div class="ledger-lbl">Active Operators</div></div>' +
            '<div class="ledger-item"><div class="ledger-val tabular">' + totalSubs + '</div><div class="ledger-lbl">Metered Households</div></div>' +
            '<div class="ledger-item"><div class="ledger-val tabular">$0.75<span class="ledger-unit">/kWh</span></div><div class="ledger-lbl">Dec 2026 Tariff</div></div>' +
            '<div class="ledger-item"><div class="ledger-val tabular">89,500</div><div class="ledger-lbl">LBP Exchange Lock</div></div>' +
          '</div>' +
        '</div>' +

        '<div class="studio-stage hero-stage">' +
          '<div class="studio-frame">' +
            '<img class="studio-img" src="assets/Deisel%20Generator2.png" alt="400 kVA soundproof diesel generator set on studio turntable" width="800" height="600">' +
          '</div>' +
          '<div class="studio-caption">' +
            '<span class="studio-tag"><span class="dot-amber"></span>400 kVA SOUNDPROOF CANOPY</span>' +
            '<span class="studio-spec mono">IEC 62053 kWh · 58/80MM RECEIPTS</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="landing-section" id="features">' +
      specNote("LANDING: index.php", "Single public entry point with POST Request-an-account form -> inserts into owner_requests table (CSRF verified).") +
      '<div class="section-head">' +
        '<div class="eyebrow"><span class="eyebrow-pip cyan"></span>INFRASTRUCTURE &amp; METERING</div>' +
        '<h2>' + e(t("feat_title")) + '</h2>' +
        '<p>' + e(t("feat_sub")) + '</p>' +
      '</div>' +

      '<div class="hardware-grid">' +
        '<article class="hardware-card">' +
          '<div class="studio-well">' +
            '<img src="assets/Deisel%20Generator.png" alt="Commercial soundproof diesel generator" loading="lazy" width="600" height="450">' +
          '</div>' +
          '<div class="hardware-body">' +
            '<div class="hardware-kicker">01 / GENERATION &amp; FUEL</div>' +
            '<h3>Multi-Operator Isolation &amp; Load Scheduling</h3>' +
            '<p class="muted">Each Motor Owner operates in a strictly scoped tenant workspace with monthly USD/LBP tariff locks and hybrid diesel, rationing, and oil-interval scheduling.</p>' +
          '</div>' +
        '</article>' +

        '<article class="hardware-card">' +
          '<div class="studio-well">' +
            '<img src="assets/power_braker.png" alt="Industrial air circuit breaker" loading="lazy" width="600" height="450">' +
          '</div>' +
          '<div class="hardware-body">' +
            '<div class="hardware-kicker">02 / AMPERAGE PROTECTION</div>' +
            '<h3>Structured Breaker Tiers &amp; Home Load Plans</h3>' +
            '<p class="muted">Fixed monthly 5A, 10A, 15A, and 20A base plans paired with continuous 220V wattage checks so households shift heavy appliances to EDL or solar windows.</p>' +
          '</div>' +
        '</article>' +

        '<article class="hardware-card">' +
          '<div class="studio-well">' +
            '<img src="assets/private_generator_meter.png" alt="Digital private generator kWh sub-meter" loading="lazy" width="600" height="450">' +
          '</div>' +
          '<div class="hardware-body">' +
            '<div class="hardware-kicker">03 / DIGITAL SUB-METERING</div>' +
            '<h3>Validated Readings, Arrears &amp; Thermal Receipts</h3>' +
            '<p class="muted">Collectors log readings at the door with instant anomaly flags, automatic carry-over of unpaid balances, Cash or Whish tender recording, and 58/80mm receipts.</p>' +
          '</div>' +
        '</article>' +
      '</div>' +
    '</section>' +

    '<section class="landing-band" id="how">' +
      '<div class="landing-section">' +
        '<div class="section-head">' +
          '<div class="eyebrow"><span class="eyebrow-pip"></span>MONTHLY BILLING WORKFLOW</div>' +
          '<h2>' + e(t("how_title")) + '</h2>' +
        '</div>' +
        '<div class="steps-grid">' +
          '<div class="step-card">' +
            '<div class="step-index mono">STEP 01</div>' +
            '<h3>Tariff Lock &amp; Meter Walk</h3>' +
            '<p class="muted">Owner publishes the monthly USD/kWh rate and LBP exchange rate. Two to three days before collection, collectors record sub-meter readings by neighborhood.</p>' +
          '</div>' +
          '<div class="step-card">' +
            '<div class="step-index mono">STEP 02</div>' +
            '<h3>Transactional Bill &amp; Anomaly Audit</h3>' +
            '<p class="muted">Bills generate atomically upon reading save, rolling prior unpaid balances into arrears. Flagged spikes can be corrected by the owner before collection begins.</p>' +
          '</div>' +
          '<div class="step-card">' +
            '<div class="step-index mono">STEP 03</div>' +
            '<h3>Doorstep Settlement &amp; 12-Month Ledger</h3>' +
            '<p class="muted">Collectors record full or partial Cash / Whish payments, print 58mm thermal receipts on the spot, and subscribers track 12 months of exact usage online.</p>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="landing-section" id="apps">' +
      '<div class="section-head">' +
        '<div class="eyebrow"><span class="eyebrow-pip cyan"></span>SYSTEM ARCHITECTURE</div>' +
        '<h2>' + e(t("apps_title")) + '</h2>' +
        '<p>' + e(t("apps_sub")) + '</p>' +
      '</div>' +
      '<div class="apps-grid">' +
        '<div class="app-portal-card">' +
          '<div class="portal-head"><span class="portal-icon">' + ic("shield", 18) + '</span><span class="mono muted portal-path">/admin</span></div>' +
          '<h3>Master Admin</h3>' +
          '<p class="muted">Provision Motor Owner tenants, toggle activation without data loss, review onboarding requests (' + newReqs + ' new), and oversee system metrics.</p>' +
          '<button class="btn btn-sm mt-auto" onclick="AL.goApp(\'admin\')">' + e(t("open_app")) + ' ' + ic("arrow-right", 13) + '</button>' +
        '</div>' +
        '<div class="app-portal-card">' +
          '<div class="portal-head"><span class="portal-icon amber">' + ic("sliders", 18) + '</span><span class="mono muted portal-path">/owner</span></div>' +
          '<h3>Motor Owner</h3>' +
          '<p class="muted">Manage monthly rates, amperage plans, neighborhoods, collectors, subscribers, reading corrections, CSV exports, and generator fuel schedules.</p>' +
          '<button class="btn btn-sm btn-primary mt-auto" onclick="AL.goApp(\'owner\')">' + e(t("open_app")) + ' ' + ic("arrow-right", 13) + '</button>' +
        '</div>' +
        '<div class="app-portal-card">' +
          '<div class="portal-head"><span class="portal-icon cyan">' + ic("smartphone", 18) + '</span><span class="mono muted portal-path">/collector</span></div>' +
          '<h3>Collector Field App</h3>' +
          '<p class="muted">Outdoor-readable mobile cards with instant search, neighborhood sorting, doorstep reading capture, Cash/Whish settlement, and Bluetooth thermal print.</p>' +
          '<button class="btn btn-sm mt-auto" onclick="AL.goApp(\'collector\')">' + e(t("open_app")) + ' ' + ic("arrow-right", 13) + '</button>' +
        '</div>' +
        '<div class="app-portal-card">' +
          '<div class="portal-head"><span class="portal-icon">' + ic("home", 18) + '</span><span class="mono muted portal-path">/customer</span></div>' +
          '<h3>Subscriber Portal</h3>' +
          '<p class="muted">Transparent current statement in USD &amp; LBP, 12-month kWh and billing chart, downloadable receipts, and appliance load planning.</p>' +
          '<button class="btn btn-sm mt-auto" onclick="AL.goApp(\'customer\')">' + e(t("open_app")) + ' ' + ic("arrow-right", 13) + '</button>' +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="landing-section" id="request">' +
      '<div class="request-split card">' +
        '<div class="request-aside">' +
          '<div class="eyebrow"><span class="eyebrow-pip"></span>OPERATOR ONBOARDING</div>' +
          '<h2>' + e(t("req_title")) + '</h2>' +
          '<p class="muted">' + e(t("req_sub")) + '</p>' +
          '<ul class="clean-list">' +
            '<li>' + ic("check", 15) + '<span>Dedicated neighborhoods, amperage plans &amp; collector accounts</span></li>' +
            '<li>' + ic("check", 15) + '<span>58mm &amp; 80mm thermal receipt layout + FPDF export</span></li>' +
            '<li>' + ic("check", 15) + '<span>Bilingual English &amp; Arabic (RTL) portals out of the box</span></li>' +
          '</ul>' +
        '</div>' +
        '<form class="request-form" onsubmit="return AL.submitAccountRequest(event)">' +
          '<div class="form-grid">' +
            '<div class="form-group"><label>Full Name *</label><input class="input" name="full_name" required placeholder="Karim Haddad"></div>' +
            '<div class="form-group"><label>Generator Business Name *</label><input class="input" name="business_name" required placeholder="Tripoli Power Grid"></div>' +
            '<div class="form-group"><label>Phone (+961) *</label><input class="input" name="phone" type="tel" required placeholder="70 123 456"></div>' +
            '<div class="form-group"><label>Email *</label><input class="input" type="email" name="email" required placeholder="operator@domain.com"></div>' +
          '</div>' +
          '<div class="form-group"><label>Operating Region / Municipality *</label><input class="input" name="region" required placeholder="Tripoli — El Mina"></div>' +
          '<div class="form-group"><label>Fleet &amp; Subscriber Notes</label><textarea class="textarea" name="message" placeholder="Number of generators (kVA), approximate subscriber count..."></textarea></div>' +
          '<button type="submit" class="btn btn-amber btn-lg">' + e(t("submit_req")) + '</button>' +
        '</form>' +
      '</div>' +
    '</section>' +

    '<footer class="landing-footer">' +
      '<div class="landing-footer-inner">' +
        '<div>' + AL.brandLockup(null, 24) + '</div>' +
        '<div class="muted">Lebanon Private Generator (Ishtirak) Management System · IUL MIS Senior Project · 2026</div>' +
      '</div>' +
    '</footer>';
}

AL.submitAccountRequest = function (ev) {
  ev.preventDefault();
  var f = ev.target;
  var req = {
    id: AL.state.counters.request++,
    full_name: f.full_name.value.trim(),
    business_name: f.business_name.value.trim(),
    phone: f.phone.value.trim(),
    email: f.email.value.trim(),
    region: f.region.value.trim(),
    message: f.message.value.trim(),
    status: "new",
    handled_by: null,
    created_at: nowStr()
  };
  AL.state.owner_requests.unshift(req);
  AL.saveState(AL.state);
  f.reset();
  toast("Request submitted. View it in Master Admin -> Account Requests (" + req.business_name + ").", "ok");
  render();
  return false;
};

// -------------------- VIEW 2: MASTER ADMIN APP (/admin) --------------------
function renderLoginBrandHeader(title, path) {
  return '<div class="login-brand">' +
    '<div class="login-logo-plate"><img src="assets/AmperLink_logo.png" alt="AmperLink" width="76" height="76"></div>' +
    '<div><h2 class="login-title">' + e(title) + '</h2><div class="muted mono login-path">' + e(path) + '</div></div>' +
  '</div>';
}

function renderAdminLogin() {
  var err = AL.temp.loginErrors.admin;
  return '' +
    '<div class="login-shell"><div class="login-card">' +
      renderLoginBrandHeader("Master Admin", "/admin/login.php") +
      (err ? '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(err) + '</span></div>' : '') +
      '<form onsubmit="return AL.loginAdmin(event)">' +
        '<div class="form-group"><label>Email</label><input class="input" name="email" type="email" required value="admin@amperelink.com"></div>' +
        '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Admin@123"></div>' +
        '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
      '</form>' +
      '<div class="demo-creds"><strong>Demo Credentials</strong><br>' +
        'Main: <code>admin@amperelink.com</code> / <code>Admin@123</code><br>' +
        'Secondary: <code>maya@amperelink.com</code> / <code>Admin@123</code></div>' +
      specNote("AUTH GUARD", "admin/auth.php checks $_SESSION['admin_id']; isolated from owner/collector/customer sessions.") +
    '</div></div>';
}

AL.loginAdmin = function (ev) {
  ev.preventDefault();
  var email = ev.target.email.value.trim().toLowerCase();
  var pass = ev.target.password.value;
  var found = AL.state.admins.filter(function (a) { return a.email.toLowerCase() === email && a.password === pass; })[0];
  if (!found) {
    AL.temp.loginErrors.admin = "Invalid admin email or password.";
  } else {
    AL.temp.loginErrors.admin = "";
    AL.state.sessions.admin_id = found.id;
    AL.state.ui.adminPage = "dashboard";
    AL.saveState(AL.state);
    toast("Signed in as " + found.name, "ok");
  }
  render();
  return false;
};

function renderAdmin() {
  var admin = AL.state.sessions.admin_id ? byId(AL.state.admins, AL.state.sessions.admin_id) : null;
  if (!admin) return renderAdminLogin();
  var page = AL.state.ui.adminPage || "dashboard";
  var newReqs = AL.state.owner_requests.filter(function (r) { return r.status === "new"; }).length;

  var nav = '' +
    '<aside class="sidebar">' +
      '<div class="sidebar-brand">' + AL.brandLockup(null, 26) + '</div>' +
      '<div class="sidebar-head"><div class="sidebar-role">' + e(t("admin_role")) + '</div><div class="sidebar-user">' + e(admin.name) + '</div><div class="sidebar-sub">' + (admin.is_main ? "Primary Administrator" : "Administrator") + '</div></div>' +
      adminNavBtn("dashboard", "grid", t("nav_dashboard"), page) +
      adminNavBtn("owners", "building", t("nav_owners"), page, AL.state.owners.length) +
      adminNavBtn("requests", "inbox", t("nav_requests"), page, newReqs > 0 ? newReqs : null) +
      (admin.is_main ? adminNavBtn("admins", "shield", t("nav_admins"), page) : "") +
      adminNavBtn("profile", "user", t("nav_profile"), page) +
      '<div class="sidebar-foot"><button class="nav-item" onclick="AL.logoutRole(\'admin\')"><span class="nav-item-lbl">' + ic("log-out", 16) + '<span>' + e(t("logout")) + '</span></span></button></div>' +
    '</aside>';

  var body = "";
  if (page === "dashboard") body = renderAdminDashboard();
  else if (page === "owners") body = renderAdminOwners();
  else if (page === "requests") body = renderAdminRequests();
  else if (page === "admins") body = admin.is_main ? renderAdminAdmins() : '<div class="alert alert-danger">' + ic("lock", 16) + '<span>Access denied — Primary Administrator only (is_main = 1).</span></div>';
  else body = renderAdminProfile(admin);

  return '<div class="dash-shell">' + nav + '<main class="dash-main">' + body + '</main></div>';
}

function adminNavBtn(id, iconName, label, active, badge) {
  return '<button class="nav-item ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.adminPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' +
    '<span class="nav-item-lbl">' + ic(iconName, 16) + '<span>' + e(label) + '</span></span>' +
    (badge ? '<span class="nav-count tabular">' + badge + '</span>' : '') + '</button>';
}

function renderAdminDashboard() {
  var st = AL.state;
  var actOwners = st.owners.filter(function (o) { return o.status === "active"; }).length;
  var inactOwners = st.owners.length - actOwners;
  var newReqs = st.owner_requests.filter(function (r) { return r.status === "new"; }).length;

  var recentRows = st.owner_requests.slice(0, 5).map(function (r) {
    return '<tr><td><strong>' + e(r.business_name) + '</strong><div class="cell-sub">' + e(r.full_name) + '</div></td>' +
      '<td>' + e(r.region) + '</td><td class="tabular">' + e(r.phone) + '</td><td>' + statusBadge(r.status) + '</td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.state.ui.adminPage=\'requests\';AL.render()">Review</button></td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><div><h1>Platform Overview</h1><div class="muted">Multi-tenant operator governance &amp; onboarding queue</div></div><button class="btn btn-primary" onclick="AL.openOwnerForm(null)">' + ic("plus", 15) + '<span>New Motor Owner</span></button></div>' +
    specNote("ADMIN APP", "admin/dashboard.php — Global platform KPIs across all Motor Owners + recent owner_requests.") +
    '<div class="kpi-grid">' +
      kpiCard("Active Operators", actOwners, "Live tenant workspaces", "building", "green") +
      kpiCard("Suspended Operators", inactOwners, "Records preserved", "lock", "red") +
      kpiCard("Total Subscribers", st.subscribers.length, "Across all operators", "home", "cyan") +
      kpiCard("Field Collectors", st.collectors.length, "Authorized staff", "users", "amber") +
      kpiCard("Pending Requests", newReqs, "Awaiting review", "inbox", "") +
    '</div>' +
    '<div class="card"><div class="card-header"><h3 class="card-title">Recent Operator Requests</h3></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Business</th><th>Region</th><th>Phone</th><th>Status</th><th class="text-end">Action</th></tr></thead><tbody>' + recentRows + '</tbody></table></div></div>';
}

function renderAdminOwners() {
  var q = (AL.temp.ownerSearch || "").toLowerCase();
  var list = AL.state.owners.filter(function (o) {
    return !q || o.business_name.toLowerCase().indexOf(q) >= 0 || o.email.toLowerCase().indexOf(q) >= 0 || o.region.toLowerCase().indexOf(q) >= 0;
  });

  var rows = buildAdminOwnerRows(list);
  return '' +
    '<div class="dash-topbar"><h1>Motor Owners</h1><button class="btn btn-primary" onclick="AL.openOwnerForm(null)">' + ic("plus", 15) + '<span>New Motor Owner</span></button></div>' +
    specNote("DEACTIVATION RULE", "owner_toggle.php (POST + CSRF): setting status='inactive' immediately blocks Owner, Collector & Customer sessions while preserving all historical data.") +
    '<div class="card">' +
      '<div class="toolbar"><input class="input" placeholder="Search business, email, region..." value="' + e(AL.temp.ownerSearch) + '" oninput="AL.temp.ownerSearch=this.value;AL.renderOwnersBody()"></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Business</th><th>Region</th><th>Footprint</th><th>Thermal</th><th>Status</th><th class="text-end">Actions</th></tr></thead><tbody id="admin-owners-tbody">' + rows + '</tbody></table></div>' +
    '</div>';
}

function buildAdminOwnerRows(list) {
  return list.map(function (o) {
    var subs = AL.state.subscribers.filter(function (s) { return s.owner_id === o.id; }).length;
    var cols = AL.state.collectors.filter(function (c) { return c.owner_id === o.id; }).length;
    var toggleLbl = o.status === "active" ? t("deactivate") : t("activate");
    var toggleCls = o.status === "active" ? "btn-outline-danger" : "btn-success";
    return '<tr>' +
      '<td><strong>' + e(o.business_name) + '</strong><div class="cell-sub">' + e(o.full_name) + ' · ' + e(o.email) + '</div></td>' +
      '<td>' + e(o.region) + '</td>' +
      '<td class="tabular">' + subs + ' subs · ' + cols + ' col.</td>' +
      '<td class="tabular">' + e(o.receipt_width) + ' mm</td>' +
      '<td>' + statusBadge(o.status) + (o.deactivated_at ? '<div class="cell-sub tabular">' + e(o.deactivated_at) + '</div>' : '') + '</td>' +
      '<td><div class="row-actions">' +
        '<button class="btn btn-sm" onclick="AL.openOwnerView(' + o.id + ')">' + e(t("view")) + '</button>' +
        '<button class="btn btn-sm" onclick="AL.openOwnerForm(' + o.id + ')">' + e(t("edit")) + '</button>' +
        '<button class="btn btn-sm ' + toggleCls + '" onclick="AL.toggleOwnerStatus(' + o.id + ')">' + e(toggleLbl) + '</button>' +
      '</div></td></tr>';
  }).join("");
}

AL.renderOwnersBody = function () {
  var q = (AL.temp.ownerSearch || "").toLowerCase();
  var list = AL.state.owners.filter(function (o) {
    return !q || o.business_name.toLowerCase().indexOf(q) >= 0 || o.email.toLowerCase().indexOf(q) >= 0 || o.region.toLowerCase().indexOf(q) >= 0;
  });
  var tbody = document.getElementById("admin-owners-tbody");
  if (tbody) tbody.innerHTML = buildAdminOwnerRows(list);
};

AL.toggleOwnerStatus = function (ownerId) {
  var o = byId(AL.state.owners, ownerId);
  if (!o) return;
  var action = o.status === "active" ? "deactivate" : "reactivate";
  if (!confirm("Confirm " + action + " for \"" + o.business_name + "\"? All records remain intact.")) return;
  if (o.status === "active") {
    o.status = "inactive";
    o.deactivated_at = nowStr();
    toast(o.business_name + " deactivated. Linked sessions are now blocked.", "warn");
  } else {
    o.status = "active";
    o.deactivated_at = null;
    toast(o.business_name + " reactivated. Full access restored.", "ok");
  }
  AL.saveState(AL.state);
  render();
};

AL.openOwnerView = function (ownerId) {
  var o = byId(AL.state.owners, ownerId);
  if (!o) return;
  var subs = AL.state.subscribers.filter(function (s) { return s.owner_id === o.id; });
  var cols = AL.state.collectors.filter(function (c) { return c.owner_id === o.id; });
  var nbs = AL.state.neighborhoods.filter(function (n) { return n.owner_id === o.id; });
  var decSet = AL.state.monthly_settings.filter(function (s) { return s.owner_id === o.id && s.bill_month === "2026-12"; })[0];
  var billed = 0, collected = 0;
  if (decSet) {
    AL.state.bills.forEach(function (b) {
      if (b.setting_id === decSet.id && b.status !== "carried") {
        billed += Number(b.total_due);
        collected += Number(b.amount_paid);
      }
    });
  }
  openModal(
    '<div class="flex-between mb-2"><h2 class="modal-title">' + e(o.business_name) + '</h2>' + statusBadge(o.status) + '</div>' +
    '<div class="kpi-grid">' +
      kpiCard("Subscribers", subs.length, null, "home") +
      kpiCard("Collectors", cols.length, null, "users") +
      kpiCard("Neighborhoods", nbs.length, null, "map-pin") +
      kpiCard("Dec Billed / Paid", money(billed) + " / " + money(collected), null, "receipt", "amber") +
    '</div>' +
    '<p class="muted"><strong>Operator:</strong> ' + e(o.full_name) + ' · <strong>Phone:</strong> ' + e(o.phone) + ' · <strong>Email:</strong> ' + e(o.email) + ' · <strong>Paper:</strong> ' + e(o.receipt_width) + ' mm</p>' +
    '<p class="muted"><strong>Notes:</strong> ' + e(o.notes || "-") + '</p>' +
    '<div class="text-end mt-2"><button class="btn" onclick="AL.closeModal()">Close</button></div>'
  );
};

AL.openOwnerForm = function (ownerId, reqPrefillId) {
  var o = ownerId ? byId(AL.state.owners, ownerId) : null;
  var req = reqPrefillId ? byId(AL.state.owner_requests, reqPrefillId) : null;
  openModal(
    '<h2 class="modal-title mb-2">' + (o ? "Edit Motor Owner" : "Provision Motor Owner") + '</h2>' +
    '<form onsubmit="return AL.saveOwnerForm(event, ' + (o ? o.id : "null") + ', ' + (req ? req.id : "null") + ')">' +
      '<div class="form-grid">' +
        '<div class="form-group"><label>Business Name *</label><input class="input" name="business_name" required value="' + e(o ? o.business_name : (req ? req.business_name : "")) + '"></div>' +
        '<div class="form-group"><label>Operator Full Name *</label><input class="input" name="full_name" required value="' + e(o ? o.full_name : (req ? req.full_name : "")) + '"></div>' +
        '<div class="form-group"><label>Email *</label><input class="input" type="email" name="email" required value="' + e(o ? o.email : (req ? req.email : "")) + '"></div>' +
        '<div class="form-group"><label>Phone *</label><input class="input" name="phone" required value="' + e(o ? o.phone : (req ? req.phone : "")) + '"></div>' +
        '<div class="form-group"><label>Region *</label><input class="input" name="region" required value="' + e(o ? o.region : (req ? req.region : "")) + '"></div>' +
        '<div class="form-group"><label>Thermal Receipt Paper</label><select class="select" name="receipt_width"><option value="58" ' + ((!o || o.receipt_width === "58") ? "selected" : "") + '>58 mm</option><option value="80" ' + ((o && o.receipt_width === "80") ? "selected" : "") + '>80 mm</option></select></div>' +
      '</div>' +
      '<div class="form-group"><label>' + (o ? "Reset Password (optional)" : "Initial Password *") + '</label><input class="input" name="password" type="password" ' + (o ? "" : "required value='Owner@123'") + '></div>' +
      '<div class="form-group"><label>Internal Notes</label><textarea class="textarea" name="notes">' + e(o ? (o.notes || "") : (req ? req.message : "")) + '</textarea></div>' +
      '<div class="modal-actions"><button type="button" class="btn" onclick="AL.closeModal()">Cancel</button><button type="submit" class="btn btn-primary">Save Operator</button></div>' +
    '</form>'
  );
};

AL.saveOwnerForm = function (ev, ownerId, reqId) {
  ev.preventDefault();
  var f = ev.target;
  var email = f.email.value.trim().toLowerCase();
  var dup = AL.state.owners.filter(function (x) { return x.email.toLowerCase() === email && x.id !== ownerId; })[0];
  if (dup) { toast("Email already assigned to another operator.", "err"); return false; }
  if (ownerId) {
    var o = byId(AL.state.owners, ownerId);
    o.business_name = f.business_name.value.trim();
    o.full_name = f.full_name.value.trim();
    o.email = email;
    o.phone = f.phone.value.trim();
    o.region = f.region.value.trim();
    o.receipt_width = f.receipt_width.value;
    o.notes = f.notes.value.trim();
    if (f.password.value) o.password = f.password.value;
    toast("Operator updated.", "ok");
  } else {
    var newId = AL.state.counters.owner++;
    AL.state.owners.push({
      id: newId, business_name: f.business_name.value.trim(), full_name: f.full_name.value.trim(),
      email: email, phone: f.phone.value.trim(), password: f.password.value || "Owner@123",
      region: f.region.value.trim(), status: "active", receipt_width: f.receipt_width.value,
      notes: f.notes.value.trim(), created_by: AL.state.sessions.admin_id, deactivated_at: null, created_at: nowStr()
    });
    [5, 10, 15, 20].forEach(function (a, i) {
      AL.state.plans.push({ id: AL.state.counters.plan++, owner_id: newId, amperage: a, monthly_fee: [10, 18, 25, 32][i], is_active: 1 });
    });
    AL.state.monthly_settings.push({ id: AL.state.counters.setting++, owner_id: newId, bill_month: "2026-12", kwh_price: 0.75, lbp_rate: 89500 });
    if (reqId) {
      var req = byId(AL.state.owner_requests, reqId);
      if (req) { req.status = "approved"; req.handled_by = AL.state.sessions.admin_id; }
    }
    toast("Motor Owner tenant provisioned.", "ok");
  }
  AL.saveState(AL.state);
  closeModal();
  render();
  return false;
};

function renderAdminRequests() {
  var rows = AL.state.owner_requests.map(function (r) {
    return '<tr>' +
      '<td><strong>' + e(r.business_name) + '</strong><div class="cell-sub">' + e(r.full_name) + ' · ' + e(r.email) + '</div></td>' +
      '<td>' + e(r.region) + '<div class="cell-sub tabular">' + e(r.phone) + '</div></td>' +
      '<td class="cell-wrap">' + e(r.message) + '</td>' +
      '<td>' + statusBadge(r.status) + '</td>' +
      '<td><div class="row-actions">' +
        '<select class="select select-compact" onchange="AL.setReqStatus(' + r.id + ',this.value)">' +
          ["new", "contacted", "approved", "rejected"].map(function (st) {
            return '<option value="' + st + '" ' + (r.status === st ? "selected" : "") + '>' + e(t(st)) + '</option>';
          }).join("") +
        '</select>' +
        '<button class="btn btn-sm btn-primary" onclick="AL.openOwnerForm(null,' + r.id + ')">Provision</button>' +
      '</div></td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Account Requests</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Business</th><th>Region / Phone</th><th>Notes</th><th>Status</th><th class="text-end">Action</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

AL.setReqStatus = function (id, status) {
  var r = byId(AL.state.owner_requests, id);
  if (r) {
    r.status = status;
    r.handled_by = AL.state.sessions.admin_id;
    AL.saveState(AL.state);
    toast("Request updated to " + status, "ok");
    render();
  }
};

function renderAdminAdmins() {
  var rows = AL.state.admins.map(function (a) {
    return '<tr><td><strong>' + e(a.name) + '</strong></td><td>' + e(a.email) + '</td><td>' + (a.is_main ? '<span class="badge badge-amber"><span class="badge-dot"></span>Primary</span>' : '<span class="badge badge-info"><span class="badge-dot"></span>Admin</span>') + '</td><td class="tabular muted">' + e(a.created_at) + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Administrators</h1></div>' +
    specNote("MAIN ADMIN ONLY", "admin/admins.php restricts access to rows where is_main = 1.") +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderAdminProfile(admin) {
  return '<div class="dash-topbar"><h1>Account Settings</h1></div><div class="card card-narrow">' +
    '<p><strong>' + e(admin.name) + '</strong> <span class="muted">(' + e(admin.email) + ')</span></p>' +
    '<form onsubmit="event.preventDefault();AL.toast(\'Password updated (demo).\',\'ok\')">' +
      '<div class="form-group"><label>New Password</label><input class="input" type="password" required minlength="6"></div>' +
      '<button class="btn btn-primary" type="submit">Update Password</button></form></div>';
}

// -------------------- VIEW 3: MOTOR OWNER APP (/owner) --------------------
function renderOwnerLogin() {
  var err = AL.temp.loginErrors.owner;
  return '' +
    '<div class="login-shell"><div class="login-card">' +
      renderLoginBrandHeader("Motor Owner", "/owner/login.php") +
      (err ? '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(err) + '</span></div>' : '') +
      '<form onsubmit="return AL.loginOwner(event)">' +
        '<div class="form-group"><label>Email</label><input class="input" name="email" type="email" required value="mouawad@amperelink.com"></div>' +
        '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Owner@123"></div>' +
        '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
      '</form>' +
      '<div class="demo-creds"><strong>Switch Demo Operator</strong><div class="flex flex-wrap mt-1">' +
        '<button class="btn btn-sm" onclick="AL.quickOwnerLogin(\'mouawad@amperelink.com\')">Mouawad (Beirut)</button>' +
        '<button class="btn btn-sm" onclick="AL.quickOwnerLogin(\'nour@amperelink.com\')">Nour (Metn)</button>' +
        '<button class="btn btn-sm btn-outline-danger" onclick="AL.quickOwnerLogin(\'dahieh@amperelink.com\')">Dahieh (Suspended)</button>' +
        '</div><div class="muted mt-1">Password: <code>Owner@123</code></div></div>' +
    '</div></div>';
}

AL.quickOwnerLogin = function (email) {
  var o = AL.state.owners.filter(function (x) { return x.email === email; })[0];
  if (!o) return;
  if (o.status !== "active") {
    AL.state.sessions.owner_id = null;
    AL.temp.loginErrors.owner = t("deactivated_msg");
  } else {
    AL.temp.loginErrors.owner = "";
    AL.state.sessions.owner_id = o.id;
    AL.state.ui.ownerPage = "dashboard";
    toast("Signed in as " + o.business_name, "ok");
  }
  AL.saveState(AL.state);
  render();
};

AL.loginOwner = function (ev) {
  ev.preventDefault();
  var email = ev.target.email.value.trim().toLowerCase();
  var pass = ev.target.password.value;
  var o = AL.state.owners.filter(function (x) { return x.email.toLowerCase() === email && x.password === pass; })[0];
  if (!o) {
    AL.temp.loginErrors.owner = "Invalid operator email or password.";
  } else if (o.status !== "active") {
    AL.temp.loginErrors.owner = t("deactivated_msg");
  } else {
    AL.temp.loginErrors.owner = "";
    AL.state.sessions.owner_id = o.id;
    AL.state.ui.ownerPage = "dashboard";
    toast("Signed in to " + o.business_name, "ok");
  }
  AL.saveState(AL.state);
  render();
  return false;
};

function renderOwner() {
  var owner = AL.state.sessions.owner_id ? byId(AL.state.owners, AL.state.sessions.owner_id) : null;
  if (!owner || owner.status !== "active") {
    if (owner && owner.status !== "active") {
      AL.temp.loginErrors.owner = t("deactivated_msg");
      AL.state.sessions.owner_id = null;
    }
    return renderOwnerLogin();
  }
  var page = AL.state.ui.ownerPage || "dashboard";
  var oid = owner.id;
  var curSet = latestSetting(oid);
  var flaggedCnt = 0;
  if (curSet) {
    AL.state.readings.forEach(function (r) {
      var s = byId(AL.state.subscribers, r.subscriber_id);
      if (s && s.owner_id === oid && r.setting_id === curSet.id && r.is_flagged) flaggedCnt++;
    });
  }

  var nav = '' +
    '<aside class="sidebar">' +
      '<div class="sidebar-brand">' + AL.brandLockup(null, 26) + '</div>' +
      '<div class="sidebar-head"><div class="sidebar-role">' + e(t("owner_role")) + '</div><div class="sidebar-user">' + e(owner.business_name) + '</div><div class="sidebar-sub">' + e(owner.region) + ' · ' + e(owner.receipt_width) + ' mm paper</div></div>' +
      ownerNavBtn("dashboard", "grid", t("nav_dashboard"), page) +
      ownerNavBtn("monthly", "calendar", t("nav_monthly"), page) +
      ownerNavBtn("plans", "zap", t("nav_plans"), page) +
      ownerNavBtn("neighborhoods", "map-pin", t("nav_neighborhoods"), page) +
      ownerNavBtn("collectors", "users", t("nav_collectors"), page) +
      ownerNavBtn("subscribers", "home", t("nav_subscribers"), page) +
      ownerNavBtn("readings", "gauge", t("nav_readings"), page, flaggedCnt > 0 ? flaggedCnt : null) +
      ownerNavBtn("bills", "receipt", t("nav_bills"), page) +
      ownerNavBtn("record_pay", "banknote", t("nav_record_pay"), page) +
      ownerNavBtn("payments", "credit-card", t("nav_payments"), page) +
      ownerNavBtn("reports", "bar-chart", t("nav_reports"), page) +
      ownerNavBtn("ai_planner", "cpu", t("nav_ai_planner"), page) +
      ownerNavBtn("profile", "user", t("nav_profile"), page) +
      '<div class="sidebar-foot"><button class="nav-item" onclick="AL.logoutRole(\'owner\')"><span class="nav-item-lbl">' + ic("log-out", 16) + '<span>' + e(t("logout")) + '</span></span></button></div>' +
    '</aside>';

  var body = "";
  if (page === "dashboard") body = renderOwnerDashboard(owner);
  else if (page === "monthly") body = renderOwnerMonthly(owner);
  else if (page === "plans") body = renderOwnerPlans(owner);
  else if (page === "neighborhoods") body = renderOwnerNeighborhoods(owner);
  else if (page === "collectors") body = renderOwnerCollectors(owner);
  else if (page === "subscribers") body = renderOwnerSubscribers(owner);
  else if (page === "readings") body = renderOwnerReadings(owner);
  else if (page === "bills") body = renderOwnerBills(owner);
  else if (page === "record_pay") body = renderOwnerRecordPay(owner);
  else if (page === "payments") body = renderOwnerPayments(owner);
  else if (page === "reports") body = renderOwnerReports(owner);
  else if (page === "ai_planner") body = renderOwnerAiPlanner(owner);
  else body = renderOwnerProfile(owner);

  return '<div class="dash-shell">' + nav + '<main class="dash-main">' + body + '</main></div>';
}

function ownerNavBtn(id, iconName, label, active, badge) {
  return '<button class="nav-item ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.ownerPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' +
    '<span class="nav-item-lbl">' + ic(iconName, 16) + '<span>' + e(label) + '</span></span>' +
    (badge ? '<span class="nav-count tabular">' + badge + '</span>' : '') + '</button>';
}

function getOwnerMonthlySeries(ownerId) {
  var sets = AL.state.monthly_settings.filter(function (s) { return s.owner_id === ownerId; })
    .sort(function (a, b) { return a.bill_month < b.bill_month ? -1 : 1; }).slice(-12);
  return sets.map(function (st) {
    var billed = 0, collected = 0;
    AL.state.bills.forEach(function (b) {
      if (b.setting_id === st.id) {
        if (b.status !== "carried") billed += Number(b.total_due);
        collected += Number(b.amount_paid);
      }
    });
    return { month: st.bill_month, label: st.bill_month.slice(5), billed: r2(billed), collected: r2(collected) };
  });
}

function renderOwnerDashboard(owner) {
  var oid = owner.id;
  var curSet = latestSetting(oid);
  var subs = AL.state.subscribers.filter(function (s) { return s.owner_id === oid && s.status === "active"; });
  var readCnt = 0, kwhSum = 0, billed = 0, collected = 0, outstanding = 0;

  if (curSet) {
    subs.forEach(function (s) {
      var rd = readingForSubSetting(s.id, curSet.id);
      if (rd) { readCnt++; kwhSum += Number(rd.kwh_used); }
    });
    AL.state.bills.forEach(function (b) {
      var sub = byId(AL.state.subscribers, b.subscriber_id);
      if (!sub || sub.owner_id !== oid) return;
      if (b.setting_id === curSet.id) {
        billed += Number(b.total_due);
        collected += Number(b.amount_paid);
      }
      if (b.status !== "carried") outstanding += Number(b.remaining);
    });
  }
  var pct = subs.length ? Math.round((readCnt / subs.length) * 100) : 0;

  var recentPays = AL.state.payments.slice().reverse().filter(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    var sub = b ? byId(AL.state.subscribers, b.subscriber_id) : null;
    return sub && sub.owner_id === oid;
  }).slice(0, 6).map(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    var col = p.collector_id ? byId(AL.state.collectors, p.collector_id) : null;
    return '<tr><td class="mono tabular">' + e(p.receipt_no) + '</td><td>' + e(sub.full_name) + '</td><td class="tabular"><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td>' + statusBadge(p.method === "whish" ? "contacted" : "paid").replace(e(t(p.method === "whish" ? "contacted" : "paid")), e(t(p.method))) + '</td>' +
      '<td>' + e(col ? col.full_name : t("office")) + '</td><td class="muted tabular">' + e(p.paid_at) + '</td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><div><h1>' + e(owner.business_name) + '</h1><div class="muted tabular">Cycle ' + e(curSet ? curSet.bill_month : "None") + ' · ' + (curSet ? money(curSet.kwh_price) + '/kWh' : '-') + ' · ' + (curSet ? Number(curSet.lbp_rate).toLocaleString() + ' LBP/USD' : '-') + '</div></div>' +
      '<button class="btn btn-primary" onclick="AL.state.ui.ownerPage=\'ai_planner\';AL.render()">' + ic("cpu", 15) + '<span>' + e(t("nav_ai_planner")) + '</span></button></div>' +
    specNote("TENANT ISOLATION", "Every query enforces WHERE owner_id = $_SESSION['owner_id']. Switch to Nour Power on the login screen to confirm zero data overlap.") +
    '<div class="kpi-grid">' +
      kpiCard("Active Subscribers", subs.length, "Read " + readCnt + " of " + subs.length + " (" + pct + "%)", "home", "") +
      kpiCard("Cycle Generation", Math.round(kwhSum) + " kWh", curSet ? curSet.bill_month : "-", "gauge", "amber") +
      kpiCard("Billed (USD)", money(billed), curSet ? lbp(billed, curSet.lbp_rate) : "", "receipt", "cyan") +
      kpiCard("Collected (USD)", money(collected), "Cash + Whish Money", "banknote", "green") +
      kpiCard("Open Arrears", money(outstanding), "Active non-carried bills", "alert-triangle", "red") +
    '</div>' +
    '<div class="card mb-3"><div class="flex-between mb-1"><span class="section-label">Meter Reading Progress</span><span class="tabular muted">' + readCnt + ' / ' + subs.length + ' meters (' + pct + '%)</span></div><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>' +
    '<div class="card mb-3"><div class="card-header"><h3 class="card-title">12-Month Billed vs. Collected (USD)</h3><span class="muted mono" style="font-size:11.5px">USD · 12 CYCLES</span></div><div class="chart-box"><canvas id="owner-chart"></canvas><div class="chart-tooltip" id="owner-chart-tip"></div></div></div>' +
    '<div class="card"><div class="card-header"><h3 class="card-title">Recent Settlements</h3></div><div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Subscriber</th><th>Amount</th><th>Method</th><th>Collected By</th><th>Timestamp</th></tr></thead><tbody>' + recentPays + '</tbody></table></div></div>';
}

function renderOwnerMonthly(owner) {
  var rows = AL.state.monthly_settings.filter(function (s) { return s.owner_id === owner.id; })
    .sort(function (a, b) { return a.bill_month < b.bill_month ? 1 : -1; })
    .map(function (s, idx) {
      return '<tr><td class="mono tabular"><strong>' + e(s.bill_month) + '</strong> ' + (idx === 0 ? statusBadge("active") : '') + '</td>' +
        '<td class="tabular">$' + Number(s.kwh_price).toFixed(4) + ' / kWh</td><td class="tabular">' + Number(s.lbp_rate).toLocaleString() + ' LBP</td></tr>';
    }).join("");
  return '<div class="dash-topbar"><h1>Monthly Rates</h1></div>' +
    specNote("BILLING CYCLE", "Latest monthly_settings row = active open cycle. New readings and bills attach directly to its setting_id.") +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Open New Billing Cycle</h3>' +
        '<form onsubmit="return AL.addMonthlySetting(event,' + owner.id + ')">' +
          '<div class="form-group"><label>Cycle Month (YYYY-MM)</label><input class="input mono" name="bill_month" required value="2027-01" pattern="\\d{4}-\\d{2}"></div>' +
          '<div class="form-group"><label>Tariff per kWh (USD)</label><input class="input tabular" name="kwh_price" type="number" step="0.01" inputmode="decimal" required value="0.78"></div>' +
          '<div class="form-group"><label>USD to LBP Exchange Rate</label><input class="input tabular" name="lbp_rate" type="number" step="100" inputmode="numeric" required value="89500"></div>' +
          '<button class="btn btn-primary" type="submit">Publish Cycle Tariff</button></form></div>' +
      '<div class="card"><h3 class="card-title mb-2">Published Tariff Ledger</h3><div class="table-wrap table-scroll"><table><thead><tr><th>Month</th><th>USD / kWh</th><th>LBP Rate</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '</div>';
}

AL.addMonthlySetting = function (ev, ownerId) {
  ev.preventDefault();
  var f = ev.target;
  var bm = f.bill_month.value.trim();
  var exists = AL.state.monthly_settings.filter(function (s) { return s.owner_id === ownerId && s.bill_month === bm; })[0];
  if (exists) { toast("Cycle " + bm + " already exists.", "err"); return false; }
  AL.state.monthly_settings.push({
    id: AL.state.counters.setting++, owner_id: ownerId, bill_month: bm,
    kwh_price: Number(f.kwh_price.value), lbp_rate: parseInt(f.lbp_rate.value, 10)
  });
  AL.saveState(AL.state);
  toast("Opened billing cycle " + bm + ".", "ok");
  render();
  return false;
};

function renderOwnerPlans(owner) {
  var rows = AL.state.plans.filter(function (p) { return p.owner_id === owner.id; }).map(function (p) {
    return '<tr><td class="tabular"><strong>' + p.amperage + ' A</strong></td><td class="tabular">' + money(p.monthly_fee) + ' / month</td><td class="tabular">' + (p.amperage * 220).toLocaleString() + ' W</td><td>' + statusBadge(p.is_active ? "active" : "inactive") + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Amperage Plans</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Breaker Rating</th><th>Monthly Base Fee</th><th>Continuous Load (220V)</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderOwnerNeighborhoods(owner) {
  var rows = AL.state.neighborhoods.filter(function (n) { return n.owner_id === owner.id; }).map(function (n) {
    var cnt = AL.state.subscribers.filter(function (s) { return s.neighborhood_id === n.id; }).length;
    return '<tr><td><strong>' + e(n.name) + '</strong></td><td class="tabular">' + cnt + ' subscribers</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Neighborhood Zones</h1></div>' +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Add Zone</h3><form onsubmit="return AL.addNeighborhood(event,' + owner.id + ')"><div class="form-group"><label>Neighborhood Name</label><input class="input" name="name" required placeholder="Verdun"></div><button class="btn btn-primary" type="submit">' + ic("plus", 15) + '<span>Add Zone</span></button></form></div>' +
      '<div class="card"><div class="table-wrap"><table><thead><tr><th>Neighborhood</th><th>Assigned Meters</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '</div>';
}

AL.addNeighborhood = function (ev, ownerId) {
  ev.preventDefault();
  var name = ev.target.name.value.trim();
  if (!name) return false;
  AL.state.neighborhoods.push({ id: AL.state.counters.neighborhood++, owner_id: ownerId, name: name });
  AL.saveState(AL.state);
  toast("Neighborhood zone added: " + name, "ok");
  render();
  return false;
};

function renderOwnerCollectors(owner) {
  var rows = AL.state.collectors.filter(function (c) { return c.owner_id === owner.id; }).map(function (c) {
    var collected = 0;
    AL.state.payments.forEach(function (p) { if (p.collector_id === c.id) collected += Number(p.amount_usd); });
    return '<tr><td><strong>' + e(c.full_name) + '</strong></td><td class="mono tabular">' + e(c.phone) + '</td><td class="tabular">' + money(collected) + '</td><td>' + statusBadge(c.is_active ? "active" : "inactive") + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Field Collectors</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Full Name</th><th>Login Phone</th><th>Cumulative Collected</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderOwnerSubscribers(owner) {
  var nbs = AL.state.neighborhoods.filter(function (n) { return n.owner_id === owner.id; });
  var q = (AL.temp.subSearch || "").toLowerCase();
  var nbF = AL.temp.subNeighborhood;
  var list = AL.state.subscribers.filter(function (s) {
    if (s.owner_id !== owner.id) return false;
    if (nbF && String(s.neighborhood_id) !== String(nbF)) return false;
    return !q || s.full_name.toLowerCase().indexOf(q) >= 0 || s.sub_code.toLowerCase().indexOf(q) >= 0 || s.phone.indexOf(q) >= 0;
  });

  var rows = list.map(function (s) {
    var nb = byId(AL.state.neighborhoods, s.neighborhood_id);
    var pl = byId(AL.state.plans, s.plan_id);
    var b = latestBillForSub(s.id);
    return '<tr><td class="mono tabular"><strong>' + e(s.sub_code) + '</strong></td><td><strong>' + e(s.full_name) + '</strong><div class="cell-sub tabular">' + e(s.phone) + '</div></td>' +
      '<td>' + e(nb ? nb.name : "-") + '</td><td class="tabular">' + (pl ? pl.amperage + ' A' : '-') + '</td><td class="mono tabular">' + e(s.meter_number) + '</td>' +
      '<td class="tabular">' + (b ? money(b.remaining) + ' ' + statusBadge(b.status) : '-') + '</td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.openSubHistoryModal(' + s.id + ')">12M Ledger</button></td></tr>';
  }).join("");

  return '<div class="dash-topbar"><h1>Subscribers (' + list.length + ')</h1></div>' +
    '<div class="card"><div class="toolbar">' +
      '<input class="input" placeholder="Search name, AL-1001, phone..." value="' + e(AL.temp.subSearch) + '" oninput="AL.temp.subSearch=this.value;AL.render()">' +
      '<select class="select" onchange="AL.temp.subNeighborhood=this.value;AL.render()"><option value="">All Neighborhoods</option>' +
        nbs.map(function (n) { return '<option value="' + n.id + '" ' + (String(nbF) === String(n.id) ? "selected" : "") + '>' + e(n.name) + '</option>'; }).join("") +
      '</select></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Account</th><th>Subscriber</th><th>Neighborhood</th><th>Plan</th><th>Meter Serial</th><th>Balance</th><th class="text-end">History</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

AL.openSubHistoryModal = function (subId) {
  var sub = byId(AL.state.subscribers, subId);
  if (!sub) return;
  var rows = AL.state.bills.filter(function (b) { return b.subscriber_id === sub.id; }).slice(-12).reverse().map(function (b) {
    var st = byId(AL.state.monthly_settings, b.setting_id);
    return '<tr><td class="mono tabular">' + e(st ? st.bill_month : "-") + '</td><td class="tabular">' + b.kwh_used + ' kWh</td><td class="tabular">' + money(b.total_due) + '</td><td class="tabular">' + money(b.amount_paid) + '</td><td>' + statusBadge(b.status) + '</td></tr>';
  }).join("");
  openModal('<div class="flex-between mb-2"><h2 class="modal-title">' + e(sub.sub_code) + ' — ' + e(sub.full_name) + '</h2><button class="btn btn-sm" onclick="AL.closeModal()">Close</button></div>' +
    '<p class="muted">' + e(sub.street) + ', ' + e(sub.building) + ', Floor ' + e(sub.floor) + ' · Meter <code>' + e(sub.meter_number) + '</code></p>' +
    '<div class="table-wrap"><table><thead><tr><th>Cycle</th><th>Usage</th><th>Total Due</th><th>Paid</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>', true);
};

function renderOwnerReadings(owner) {
  var curSet = latestSetting(owner.id);
  if (!curSet) return '<div class="alert alert-warn">' + ic("alert-triangle", 16) + '<span>No monthly settings published yet.</span></div>';
  var rows = AL.state.readings.filter(function (r) {
    var s = byId(AL.state.subscribers, r.subscriber_id);
    return s && s.owner_id === owner.id && r.setting_id === curSet.id;
  }).map(function (r) {
    var sub = byId(AL.state.subscribers, r.subscriber_id);
    var bill = billForReading(r.id);
    var col = r.collector_id ? byId(AL.state.collectors, r.collector_id) : null;
    var hasPay = bill && Number(bill.amount_paid) > 0;
    return '<tr><td class="mono tabular">' + e(sub.sub_code) + '</td><td><strong>' + e(sub.full_name) + '</strong></td><td class="tabular">' + r.previous_reading + '</td><td class="tabular"><strong>' + r.current_reading + '</strong></td>' +
      '<td class="tabular">' + r.kwh_used + ' kWh ' + (r.is_flagged ? statusBadge("flagged") : '') + '</td>' +
      '<td>' + e(col ? col.full_name : "Owner") + '</td>' +
      '<td class="tabular">' + (bill ? money(bill.total_due) + ' ' + statusBadge(bill.status) : '-') + '</td>' +
      '<td class="text-end">' + (hasPay ? '<span class="muted" style="font-size:12px">' + ic("lock", 13) + ' Locked</span>' : '<button class="btn btn-sm" onclick="AL.openCorrectReading(' + r.id + ')">' + ic("edit", 13) + '<span>Correct</span></button>') + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Meter Readings — ' + e(curSet.bill_month) + '</h1></div>' +
    specNote("CORRECTION RULE", "owner/readings.php allows editing a reading ONLY when its linked bill has zero payments.") +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Account</th><th>Subscriber</th><th>Previous</th><th>Current</th><th>Net kWh</th><th>Recorded By</th><th>Bill</th><th class="text-end">Action</th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="muted">No readings logged for this cycle yet.</td></tr>') + '</tbody></table></div></div>';
}

AL.openCorrectReading = function (readingId) {
  var r = byId(AL.state.readings, readingId);
  var sub = byId(AL.state.subscribers, r.subscriber_id);
  openModal('<h2 class="modal-title mb-1">Correct Meter Reading — ' + e(sub.full_name) + '</h2>' +
    '<p class="muted tabular">Previous reading: <strong>' + r.previous_reading + '</strong> · Current saved: <strong>' + r.current_reading + '</strong></p>' +
    '<form onsubmit="return AL.submitCorrectReading(event,' + r.id + ')">' +
      '<div class="form-group"><label>Corrected Current Reading (kWh)</label><input class="input tabular" name="current_reading" type="number" step="0.01" inputmode="decimal" min="' + r.previous_reading + '" required value="' + r.current_reading + '"></div>' +
      '<div class="modal-actions"><button type="button" class="btn" onclick="AL.closeModal()">Cancel</button><button type="submit" class="btn btn-primary">Save &amp; Recalculate Bill</button></div></form>');
};

AL.submitCorrectReading = function (ev, readingId) {
  ev.preventDefault();
  var res = correctMeterReading(readingId, ev.target.current_reading.value);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Reading updated & bill recalculated: " + money(res.bill.total_due), "ok");
  closeModal();
  render();
  return false;
};

function renderOwnerBills(owner) {
  var mList = AL.state.monthly_settings.filter(function (s) { return s.owner_id === owner.id; })
    .sort(function (a, b) { return a.bill_month < b.bill_month ? 1 : -1; });
  var rows = AL.state.bills.filter(function (b) {
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    var st = byId(AL.state.monthly_settings, b.setting_id);
    if (!sub || sub.owner_id !== owner.id) return false;
    if (AL.temp.billMonth && st.bill_month !== AL.temp.billMonth) return false;
    if (AL.temp.billStatus && b.status !== AL.temp.billStatus) return false;
    return true;
  }).map(function (b) {
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    var st = byId(AL.state.monthly_settings, b.setting_id);
    return '<tr><td class="mono tabular">' + e(st.bill_month) + '</td><td><span class="mono">' + e(sub.sub_code) + '</span> · ' + e(sub.full_name) + '</td><td class="tabular">' + b.kwh_used + '</td>' +
      '<td class="tabular">' + money(b.plan_fee) + '</td><td class="tabular">' + money(b.consumption_amount) + '</td><td class="tabular">' + money(b.previous_balance) + '</td>' +
      '<td class="tabular"><strong>' + money(b.total_due) + '</strong></td><td class="tabular">' + money(b.amount_paid) + '</td><td class="tabular">' + money(b.remaining) + '</td><td>' + statusBadge(b.status) + '</td></tr>';
  }).join("");

  return '<div class="dash-topbar"><h1>Bills Ledger</h1></div>' +
    '<div class="card"><div class="toolbar">' +
      '<select class="select" onchange="AL.temp.billMonth=this.value;AL.render()"><option value="">All Cycles</option>' + mList.map(function (m) { return '<option value="' + m.bill_month + '" ' + (AL.temp.billMonth === m.bill_month ? "selected" : "") + '>' + m.bill_month + '</option>'; }).join("") + '</select>' +
      '<select class="select" onchange="AL.temp.billStatus=this.value;AL.render()"><option value="">All Statuses</option>' + ["unpaid", "partial", "paid", "carried"].map(function (s) { return '<option value="' + s + '" ' + (AL.temp.billStatus === s ? "selected" : "") + '>' + e(t(s)) + '</option>'; }).join("") + '</select>' +
    '</div><div class="table-wrap"><table><thead><tr><th>Cycle</th><th>Subscriber</th><th>kWh</th><th>Plan</th><th>Energy</th><th>Arrears</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>' + (rows || '<tr><td colspan="10" class="muted">No matching bills.</td></tr>') + '</tbody></table></div></div>';
}

function renderOwnerRecordPay(owner) {
  var unpaidBills = AL.state.bills.filter(function (b) {
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    return sub && sub.owner_id === owner.id && (b.status === "unpaid" || b.status === "partial");
  });
  return '<div class="dash-topbar"><h1>Record Office Settlement</h1></div>' +
    specNote("OFFICE PAYMENT", "Saves payments.collector_id = NULL so receipts and audit reports record tender as 'Office'.") +
    '<div class="card card-narrow">' +
      '<form onsubmit="return AL.submitOfficePayment(event)">' +
        '<div class="form-group"><label>Open Subscriber Statement</label><select class="select" name="bill_id" required>' +
          unpaidBills.map(function (b) {
            var sub = byId(AL.state.subscribers, b.subscriber_id);
            var st = byId(AL.state.monthly_settings, b.setting_id);
            return '<option value="' + b.id + '">' + e(sub.sub_code) + ' — ' + e(sub.full_name) + ' (' + e(st.bill_month) + ') — Balance ' + money(b.remaining) + '</option>';
          }).join("") +
        '</select></div>' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Amount (USD)</label><input class="input tabular" name="amount" type="number" step="0.01" min="0.01" inputmode="decimal" required placeholder="50.00"></div>' +
          '<div class="form-group"><label>Payment Method</label><select class="select" name="method"><option value="cash">Cash</option><option value="whish">Whish Money</option></select></div>' +
        '</div>' +
        '<button class="btn btn-primary btn-lg" type="submit">' + ic("check", 16) + '<span>Record Office Payment</span></button>' +
      '</form></div>';
}

AL.submitOfficePayment = function (ev) {
  ev.preventDefault();
  var res = recordPayment(Number(ev.target.bill_id.value), ev.target.amount.value, ev.target.method.value, null);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Office payment recorded. Receipt " + res.payment.receipt_no, "ok");
  render();
  return false;
};

function renderOwnerPayments(owner) {
  var rows = AL.state.payments.slice().reverse().filter(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    var sub = b ? byId(AL.state.subscribers, b.subscriber_id) : null;
    return sub && sub.owner_id === owner.id;
  }).slice(0, 40).map(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    var col = p.collector_id ? byId(AL.state.collectors, p.collector_id) : null;
    return '<tr><td class="mono tabular">' + e(p.receipt_no) + '</td><td><span class="mono">' + e(sub.sub_code) + '</span> · ' + e(sub.full_name) + '</td><td class="tabular"><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td class="tabular muted">' + lbp(p.amount_usd, p.lbp_rate) + '</td><td><span class="badge ' + (p.method === "whish" ? "badge-info" : "badge-paid") + '"><span class="badge-dot"></span>' + e(t(p.method)) + '</span></td>' +
      '<td>' + e(col ? col.full_name : t("office")) + '</td><td class="muted tabular">' + e(p.paid_at) + '</td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.openReceiptModal(' + p.id + ')">' + ic("printer", 13) + '<span>Receipt</span></button></td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Payments</h1></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Receipt No</th><th>Subscriber</th><th>USD</th><th>LBP Equivalent</th><th>Method</th><th>Collected By</th><th>Timestamp</th><th class="text-end">Receipt</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderOwnerReports(owner) {
  var m = AL.temp.reportMonth || "2026-12";
  var mList = AL.state.monthly_settings.filter(function (s) { return s.owner_id === owner.id; }).sort(function (a, b) { return a.bill_month < b.bill_month ? 1 : -1; });
  var billed = 0, cash = 0, whish = 0;
  var byCol = {};
  var debtors = [];
  AL.state.bills.forEach(function (b) {
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    var st = byId(AL.state.monthly_settings, b.setting_id);
    if (!sub || sub.owner_id !== owner.id) return;
    if (st.bill_month === m && b.status !== "carried") billed += Number(b.total_due);
    if (b.status !== "carried" && Number(b.remaining) > 0) debtors.push({ sub: sub, bill: b, month: st.bill_month });
  });
  AL.state.payments.forEach(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    var sub = b ? byId(AL.state.subscribers, b.subscriber_id) : null;
    var st = b ? byId(AL.state.monthly_settings, b.setting_id) : null;
    if (!sub || sub.owner_id !== owner.id || st.bill_month !== m) return;
    if (p.method === "cash") cash += Number(p.amount_usd); else whish += Number(p.amount_usd);
    var col = p.collector_id ? byId(AL.state.collectors, p.collector_id) : null;
    var key = col ? col.full_name : "Office";
    byCol[key] = (byCol[key] || 0) + Number(p.amount_usd);
  });

  var colRows = Object.keys(byCol).map(function (k) { return '<tr><td>' + e(k) + '</td><td class="tabular text-end"><strong>' + money(byCol[k]) + '</strong></td></tr>'; }).join("");
  var debtRows = debtors.map(function (d) { return '<tr><td class="mono tabular">' + e(d.sub.sub_code) + '</td><td>' + e(d.sub.full_name) + '</td><td class="mono tabular">' + e(d.month) + '</td><td class="tabular"><strong>' + money(d.bill.remaining) + '</strong></td><td>' + statusBadge(d.bill.status) + '</td></tr>'; }).join("");

  return '<div class="dash-topbar"><h1>Reports &amp; CSV Export</h1>' +
      '<div class="flex flex-wrap no-print">' +
        '<select class="select select-compact" onchange="AL.temp.reportMonth=this.value;AL.render()">' + mList.map(function (x) { return '<option value="' + x.bill_month + '" ' + (m === x.bill_month ? "selected" : "") + '>' + x.bill_month + '</option>'; }).join("") + '</select>' +
        '<button class="btn" onclick="window.print()">' + ic("printer", 14) + '<span>Print Report</span></button>' +
      '</div></div>' +
    '<div class="card mb-3 no-print"><div class="flex-between"><div><h3 class="card-title">Excel-Ready CSV Exports</h3><div class="muted" style="font-size:12.5px">Encoded with UTF-8 BOM for clean Arabic &amp; Latin columns in Microsoft Excel</div></div>' +
      '<div class="flex flex-wrap">' +
        '<button class="btn btn-sm" onclick="AL.exportOwnerCsv(\'subscribers\')">' + ic("download", 13) + '<span>Subscribers</span></button>' +
        '<button class="btn btn-sm" onclick="AL.exportOwnerCsv(\'bills\')">' + ic("download", 13) + '<span>Cycle Bills</span></button>' +
        '<button class="btn btn-sm" onclick="AL.exportOwnerCsv(\'payments\')">' + ic("download", 13) + '<span>Cycle Payments</span></button>' +
        '<button class="btn btn-sm btn-outline-danger" onclick="AL.exportOwnerCsv(\'debtors\')">' + ic("download", 13) + '<span>Arrears Ledger</span></button>' +
      '</div></div></div>' +
    '<div class="kpi-grid">' +
      kpiCard("Billed (" + m + ")", money(billed), null, "receipt", "cyan") +
      kpiCard("Cash Settlements", money(cash), null, "banknote", "green") +
      kpiCard("Whish Settlements", money(whish), null, "wallet", "amber") +
      kpiCard("Total Collected", money(cash + whish), null, "check", "") +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Collections by Staff</h3><div class="table-wrap"><table><thead><tr><th>Collector</th><th class="text-end">Total USD</th></tr></thead><tbody>' + (colRows || '<tr><td colspan="2" class="muted">No settlements recorded.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card"><h3 class="card-title mb-2">Open Arrears (' + debtors.length + ')</h3><div class="table-wrap"><table><thead><tr><th>Account</th><th>Subscriber</th><th>Cycle</th><th>Balance</th><th>Status</th></tr></thead><tbody>' + (debtRows || '<tr><td colspan="5" class="muted">Zero outstanding arrears.</td></tr>') + '</tbody></table></div></div>' +
    '</div>';
}

function renderOwnerProfile(owner) {
  return '<div class="dash-topbar"><h1>Operator Profile &amp; Thermal Paper</h1></div>' +
    '<div class="card card-narrow"><form onsubmit="return AL.saveOwnerProfile(event,' + owner.id + ')">' +
      '<div class="form-group"><label>Business Name</label><input class="input" name="business_name" required value="' + e(owner.business_name) + '"></div>' +
      '<div class="form-group"><label>Receipt Contact Phone</label><input class="input" name="phone" required value="' + e(owner.phone) + '"></div>' +
      '<div class="form-group"><label>Bluetooth Thermal Paper Width</label><select class="select" name="receipt_width">' +
        '<option value="58" ' + (owner.receipt_width === "58" ? "selected" : "") + '>58 mm Portable Belt Printer</option>' +
        '<option value="80" ' + (owner.receipt_width === "80" ? "selected" : "") + '>80 mm Countertop Thermal</option></select></div>' +
      '<button class="btn btn-primary" type="submit">Save Configuration</button></form></div>';
}

AL.saveOwnerProfile = function (ev, ownerId) {
  ev.preventDefault();
  var o = byId(AL.state.owners, ownerId);
  o.business_name = ev.target.business_name.value.trim();
  o.phone = ev.target.phone.value.trim();
  o.receipt_width = ev.target.receipt_width.value;
  AL.saveState(AL.state);
  toast("Configuration saved (" + o.receipt_width + " mm thermal layout).", "ok");
  render();
  return false;
};

// -------------------- OWNER AI PLANNER (Section 13.3) --------------------
function ownerDailyPlanCount(ownerId) {
  var td = todayStr();
  return AL.state.ai_plans.filter(function (p) { return p.plan_type === "owner" && p.owner_id === ownerId && String(p.created_at).slice(0, 10) === td; }).length;
}

function renderTimelineStrip(slots) {
  if (!slots || !slots.length) return "";
  var segs = [];
  for (var i = 0; i < slots.length; ) {
    var src = slots[i];
    var start = i;
    i++;
    while (i < slots.length && slots[i] === src) i++;
    var pct = ((i - start) / slots.length) * 100;
    var lbl = i - start >= 2 ? (src === "generator" ? "GEN" : src.toUpperCase()) : "";
    segs.push('<div class="tl-seg tl-' + e(src) + '" style="width:' + pct + '%" title="' + pad2(start) + ':00-' + pad2(i) + ':00 ' + e(src) + '">' + lbl + '</div>');
  }
  return '<div class="timeline-wrap"><div class="timeline-strip">' + segs.join("") + '</div>' +
    '<div class="tl-ruler"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>' +
    '<div class="tl-legend">' +
      '<span><span class="tl-dot" style="background:var(--src-gen)"></span>' + e(t("tl_generator")) + '</span>' +
      '<span><span class="tl-dot" style="background:var(--src-edl)"></span>' + e(t("tl_edl")) + '</span>' +
      '<span><span class="tl-dot" style="background:var(--src-solar)"></span>' + e(t("tl_solar")) + '</span>' +
      '<span><span class="tl-dot" style="background:var(--src-off)"></span>' + e(t("tl_off")) + '</span>' +
    '</div></div>';
}

function renderOwnerPlanResultCard(plan) {
  var c = plan.calc_json;
  var r = plan.result_json;
  var badge = plan.source === "ai"
    ? '<span class="badge badge-info">' + ic("cpu", 12) + '<span>' + e(t("ai_badge_ai")) + ' · ' + e(plan.model || "gemini-flash-latest") + '</span></span>'
    : '<span class="badge badge-carried"><span>' + e(t("ai_badge_fb")) + '</span></span>';

  var warnHtml = (r.warnings || []).map(function (w) { return '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(w) + '</span></div>'; }).join("");
  var schedRows = (r.schedule || []).map(function (s) {
    return '<tr><td class="mono tabular"><strong>' + e(s.start) + ' – ' + e(s.end) + '</strong></td><td><span class="badge ' + (s.source === "edl" ? "badge-paid" : (s.source === "generator" ? "badge-amber" : "badge-carried")) + '"><span class="badge-dot"></span>' + e(t("tl_" + s.source)) + '</span></td>' +
      '<td>' + e(s.generator || "-") + '</td><td class="tabular">' + (s.source === "generator" ? (s.load_percent + "%") : "-") + '</td><td>' + e(s.note || "") + '</td></tr>';
  }).join("");
  var advHtml = (r.advice || []).map(function (a) { return '<li>' + e(a) + '</li>'; }).join("");

  return '<div class="card mt-3">' +
    '<div class="card-header"><h3 class="card-title">Operating Schedule #' + plan.id + '</h3>' + badge + '</div>' +
    '<div class="kpi-grid">' +
      kpiCard("Generator Runtime", c.gen_hours_total + " h/day", "Day " + c.gen_hours_day + "h · Night " + c.gen_hours_night + "h", "zap", "amber") +
      kpiCard("Diesel Burn", c.fuel_liters_day + " L/day", money(c.fuel_cost_day) + "/day · " + c.fuel_days_left + "d stock", "gauge", "cyan") +
      kpiCard("Oil Maintenance", c.oil_due_in_days + " days", money(c.oil_cost_day) + "/day reserve", "sliders", "") +
      kpiCard("Projected Net", money(c.profit_day) + "/day", money(c.profit_month) + " / month", "bar-chart", "green") +
    '</div>' +
    warnHtml +
    '<p class="plan-summary">' + e(r.summary) + '</p>' +
    renderTimelineStrip(c.slots) +
    '<div class="table-wrap mt-2"><table><thead><tr><th>Window</th><th>Source</th><th>Unit</th><th>Load</th><th>Operational Note</th></tr></thead><tbody>' + schedRows + '</tbody></table></div>' +
    '<h4 class="mt-3 mb-1">Engineering &amp; Dispatch Notes</h4><ul class="advice-list">' + advHtml + '</ul>' +
    '<div class="disclaimer-line">' + ic("info", 14) + '<span>' + e(t("ai_disclaimer")) + '</span></div></div>';
}

function renderOwnerAiPlanner(owner) {
  var saved = AL.state.ai_plans.filter(function (p) { return p.plan_type === "owner" && p.owner_id === owner.id; }).slice().reverse();
  var last = saved[0] || null;
  var inp = last ? last.input_json : {
    fuel_price_per_liter: 1.10, fuel_liters_available: 2000, generators: [150, 80],
    edl_hours_per_day: 4, edl_start_1: "06:00", edl_end_1: "08:00", edl_start_2: "18:00", edl_end_2: "20:00",
    supply_mode: "rationing", target_supply_hours: 20, hours_since_oil_change: 210, oil_interval_hours: 250, oil_change_cost: 95
  };
  var usedToday = ownerDailyPlanCount(owner.id);

  var histRows = saved.map(function (p) {
    return '<tr><td class="muted tabular">' + e(p.created_at) + '</td><td>' + (p.source === "ai" ? '<span class="badge badge-info"><span class="badge-dot"></span>Gemini</span>' : '<span class="badge badge-carried"><span class="badge-dot"></span>Offline</span>') + '</td>' +
      '<td class="tabular">' + p.calc_json.gen_hours_total + ' h · ' + p.calc_json.fuel_liters_day + ' L</td><td class="tabular"><strong>' + money(p.calc_json.profit_day) + '/day</strong></td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.openPlanModal(' + p.id + ')">Open</button></td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><div><h1>Generator Operating Planner</h1><div class="muted tabular">Hybrid PHP fuel/load math + Gemini JSON dispatch · Daily quota ' + usedToday + ' / ' + AL.AI_DAILY_LIMIT + '</div></div>' +
      '<div class="flex"><label class="muted" style="font-size:12px">Engine:</label><select class="select select-compact" onchange="AL.state.ui.aiSimulateMode=this.value;AL.saveState(AL.state)">' +
        '<option value="ai" ' + (AL.state.ui.aiSimulateMode === "ai" ? "selected" : "") + '>Gemini Flash (API)</option>' +
        '<option value="fallback" ' + (AL.state.ui.aiSimulateMode === "fallback" ? "selected" : "") + '>Offline Rule Engine</option></select></div></div>' +
    specNote("HYBRID AI", "PHP computes deterministic liters, kW load %, oil reserve & margin. Zero subscriber PII is transmitted to Gemini.") +
    '<div class="card"><h3 class="card-title mb-2">Fleet, Diesel &amp; Grid Parameters</h3>' +
      '<form onsubmit="return AL.generateOwnerAiPlan(event,' + owner.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Diesel Cost ($ / Liter)</label><input class="input tabular" name="fuel_price" type="number" step="0.01" inputmode="decimal" required value="' + e(inp.fuel_price_per_liter) + '"></div>' +
          '<div class="form-group"><label>Tank Stock (Liters)</label><input class="input tabular" name="fuel_liters" type="number" inputmode="numeric" required value="' + e(inp.fuel_liters_available) + '"></div>' +
          '<div class="form-group"><label>Generator Units (kVA, comma-sep)</label><input class="input mono" name="generators" required value="' + e((inp.generators || [150, 80]).join(", ")) + '"></div>' +
          '<div class="form-group"><label>Supply Policy</label><select class="select" name="supply_mode"><option value="rationing" ' + (inp.supply_mode === "rationing" ? "selected" : "") + '>Rationing (Taqnin)</option><option value="full_24" ' + (inp.supply_mode === "full_24" ? "selected" : "") + '>Continuous 24h Coverage</option></select></div>' +
          '<div class="form-group"><label>Target Supply Hours / Day</label><input class="input tabular" name="target_hours" type="number" min="8" max="24" value="' + e(inp.target_supply_hours || 20) + '"></div>' +
          '<div class="form-group"><label>EDL Window 1</label><div class="flex"><input class="input tabular" name="edl_s1" type="time" value="' + e(inp.edl_start_1) + '"><input class="input tabular" name="edl_e1" type="time" value="' + e(inp.edl_end_1) + '"></div></div>' +
          '<div class="form-group"><label>EDL Window 2</label><div class="flex"><input class="input tabular" name="edl_s2" type="time" value="' + e(inp.edl_start_2) + '"><input class="input tabular" name="edl_e2" type="time" value="' + e(inp.edl_end_2) + '"></div></div>' +
          '<div class="form-group"><label>Hours Since Oil Service</label><input class="input tabular" name="oil_since" type="number" value="' + e(inp.hours_since_oil_change || 0) + '"></div>' +
          '<div class="form-group"><label>Service Interval (Hours)</label><input class="input tabular" name="oil_int" type="number" value="' + e(inp.oil_interval_hours || 250) + '"></div>' +
          '<div class="form-group"><label>Oil Service Cost ($)</label><input class="input tabular" name="oil_cost" type="number" step="1" value="' + e(inp.oil_change_cost || 95) + '"></div>' +
        '</div>' +
        '<button class="btn btn-primary btn-lg" type="submit">' + ic("cpu", 16) + '<span>' + e(t("ai_generate_owner")) + '</span></button>' +
      '</form></div>' +
    (last ? renderOwnerPlanResultCard(last) : '') +
    '<div class="card mt-3"><h3 class="card-title mb-2">' + e(t("ai_history")) + '</h3><div class="table-wrap"><table><thead><tr><th>Timestamp</th><th>Engine</th><th>Runtime / Diesel</th><th>Projected Net</th><th class="text-end">View</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>';
}

AL.generateOwnerAiPlan = function (ev, ownerId) {
  ev.preventDefault();
  if (ownerDailyPlanCount(ownerId) >= AL.AI_DAILY_LIMIT) {
    toast("Daily limit reached (" + AL.AI_DAILY_LIMIT + " plans). Try again tomorrow or click Reset.", "err");
    return false;
  }
  var f = ev.target;
  var gens = f.generators.value.split(",").map(function (x) { return Number(x.trim()); }).filter(function (x) { return x > 0; }).slice(0, 4);
  var inp = {
    fuel_price_per_liter: Number(f.fuel_price.value),
    fuel_liters_available: Number(f.fuel_liters.value),
    generators: gens.length ? gens : [100],
    edl_start_1: f.edl_s1.value, edl_end_1: f.edl_e1.value,
    edl_start_2: f.edl_s2.value, edl_end_2: f.edl_e2.value,
    supply_mode: f.supply_mode.value,
    target_supply_hours: Number(f.target_hours.value),
    hours_since_oil_change: Number(f.oil_since.value),
    oil_interval_hours: Number(f.oil_int.value),
    oil_change_cost: Number(f.oil_cost.value)
  };
  var curSet = latestSetting(ownerId);
  var activeSubs = AL.state.subscribers.filter(function (s) { return s.owner_id === ownerId && s.status === "active"; });
  var fixedFees = activeSubs.reduce(function (sum, s) { var pl = byId(AL.state.plans, s.plan_id); return sum + (pl ? Number(pl.monthly_fee) : 0); }, 0);
  var ctx = { hist_daily_kwh: Math.max(250, activeSubs.length * 75), kwh_price: curSet ? curSet.kwh_price : 0.75, fixed_fees_month: fixedFees };

  var mode = AL.state.ui.aiSimulateMode;
  var calc = AL.ownerPlanCalc(inp, ctx);
  var res = AL.buildOwnerPlanResult(inp, calc, AL.state.ui.lang, mode);
  AL.state.ai_plans.push({
    id: AL.state.counters.ai_plan++, plan_type: "owner", owner_id: ownerId, subscriber_id: null,
    input_json: inp, calc_json: calc, result_json: res,
    source: mode, model: mode === "ai" ? "gemini-flash-latest" : null,
    language: AL.state.ui.lang, created_at: nowStr()
  });
  AL.saveState(AL.state);
  toast(mode === "ai" ? "Operating schedule generated via Gemini." : "Operating schedule generated via offline engine.", "ok");
  render();
  return false;
};

AL.openPlanModal = function (planId) {
  var p = byId(AL.state.ai_plans, planId);
  if (!p) return;
  var html = p.plan_type === "owner" ? renderOwnerPlanResultCard(p) : renderHomePlanResultCard(p);
  openModal('<div class="flex-between mb-1"><strong>Plan #' + p.id + ' · ' + e(p.created_at) + '</strong><button class="btn btn-sm" onclick="AL.closeModal()">Close</button></div>' + html, true);
};

// -------------------- VIEW 4: COLLECTOR MOBILE APP (/collector) --------------------
function renderCollectorLogin() {
  var err = AL.temp.loginErrors.collector;
  return '' +
    '<div class="phone-body phone-login-wrap">' +
      '<div class="card">' +
        renderLoginBrandHeader("Collector Field App", "/collector/login.php") +
        (err ? '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(err) + '</span></div>' : '') +
        '<form onsubmit="return AL.loginCollector(event)">' +
          '<div class="form-group"><label>Phone Number</label><input class="input tabular" name="phone" type="tel" required value="70123456"></div>' +
          '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Collector@123"></div>' +
          '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
        '</form>' +
        '<div class="demo-creds"><strong>Demo Accounts</strong><br>' +
          'Active (Owner 1): <code>70123456</code><br>' +
          'Suspended (Owner 3): <code>81998877</code><br>' +
          'Password: <code>Collector@123</code></div>' +
      '</div></div>';
}

AL.loginCollector = function (ev) {
  ev.preventDefault();
  var ph = ev.target.phone.value.trim();
  var pw = ev.target.password.value;
  var col = AL.state.collectors.filter(function (c) { return c.phone === ph && c.password === pw; })[0];
  if (!col) { AL.temp.loginErrors.collector = "Invalid phone or password."; }
  else if (!ownerIsActive(col.owner_id)) { AL.temp.loginErrors.collector = t("deactivated_msg"); }
  else {
    AL.temp.loginErrors.collector = "";
    AL.state.sessions.collector_id = col.id;
    AL.state.ui.colPage = "list";
    toast("Signed in as " + col.full_name, "ok");
  }
  AL.saveState(AL.state);
  render();
  return false;
};

function renderCollector() {
  var col = AL.state.sessions.collector_id ? byId(AL.state.collectors, AL.state.sessions.collector_id) : null;
  var valid = col && ownerIsActive(col.owner_id);
  if (col && !ownerIsActive(col.owner_id)) {
    AL.temp.loginErrors.collector = t("deactivated_msg");
    AL.state.sessions.collector_id = null;
  }

  var frameCls = AL.state.ui.phoneFrame ? "phone-frame" : "phone-frame full-mode";
  var inner = "";
  if (!valid) {
    inner = renderCollectorLogin();
  } else {
    var owner = byId(AL.state.owners, col.owner_id);
    var p = AL.state.ui.colPage || "list";
    var header = '<div class="phone-app-header">' +
      '<div class="flex">' +
        (p !== "list" ? '<button class="phone-back-btn" aria-label="Back" onclick="AL.state.ui.colPage=\'list\';AL.render()">' + ic("arrow-left", 16) + '</button>' : '<img class="brand-emblem" src="assets/fav_icon.png" alt="" width="22" height="22">') +
        '<div><div class="phone-biz">' + e(owner.business_name) + '</div><div class="phone-staff">' + e(col.full_name) + '</div></div>' +
      '</div>' +
      '<button class="btn btn-sm" onclick="AL.logoutRole(\'collector\')">' + e(t("logout")) + '</button></div>';
    var content = p === "subscriber" ? renderCollectorSub(col, owner)
      : (p === "receipt" ? renderCollectorReceiptView() : renderCollectorList(col, owner));
    inner = header + '<div class="phone-body">' + content + '</div>';
  }

  return '<div class="collector-stage">' +
    '<div class="flex no-print">' +
      '<button class="btn btn-sm ' + (AL.state.ui.phoneFrame ? "btn-primary" : "") + '" onclick="AL.state.ui.phoneFrame=true;AL.saveState(AL.state);AL.render()">' + ic("smartphone", 14) + '<span>' + e(t("phone_frame")) + '</span></button>' +
      '<button class="btn btn-sm ' + (!AL.state.ui.phoneFrame ? "btn-primary" : "") + '" onclick="AL.state.ui.phoneFrame=false;AL.saveState(AL.state);AL.render()">' + ic("maximize", 14) + '<span>' + e(t("full_screen")) + '</span></button>' +
    '</div>' +
    '<div class="' + frameCls + '">' +
      '<div class="phone-statusbar"><span class="tabular">09:41</span><div class="phone-speaker"></div><span class="mono">LTE · 94%</span></div>' +
      inner +
    '</div>' +
    specNote("COLLECTOR APP", "Mobile-first doorstep workflow: instant filter -> enter reading (atomic TX auto-bill) -> select Cash / Whish -> print 58/80mm thermal receipt.") +
  '</div>';
}

function renderCollectorList(col, owner) {
  var curSet = latestSetting(owner.id);
  var allSubs = AL.state.subscribers.filter(function (s) { return s.owner_id === owner.id && s.status === "active"; });
  var nbs = AL.state.neighborhoods.filter(function (n) { return n.owner_id === owner.id; });
  var readCnt = 0, colToday = 0;
  var td = todayStr();
  allSubs.forEach(function (s) { if (curSet && readingForSubSetting(s.id, curSet.id)) readCnt++; });
  AL.state.payments.forEach(function (p) { if (p.collector_id === col.id && p.paid_at.slice(0, 10) === td) colToday += Number(p.amount_usd); });

  var q = (AL.temp.colSearch || "").toLowerCase();
  var nbF = AL.temp.colNeighborhood;
  var chip = AL.temp.colChip;

  var filtered = allSubs.filter(function (s) {
    if (nbF && String(s.neighborhood_id) !== String(nbF)) return false;
    if (q && s.full_name.toLowerCase().indexOf(q) < 0 && s.sub_code.toLowerCase().indexOf(q) < 0 && s.phone.indexOf(q) < 0) return false;
    var rd = curSet ? readingForSubSetting(s.id, curSet.id) : null;
    var bl = rd ? billForReading(rd.id) : null;
    if (chip === "not_read") return !rd;
    if (chip === "unpaid") return bl && (bl.status === "unpaid" || bl.status === "partial");
    if (chip === "paid") return bl && bl.status === "paid";
    return true;
  }).sort(function (a, b) {
    var na = (byId(nbs, a.neighborhood_id) || {}).name || "";
    var nb = (byId(nbs, b.neighborhood_id) || {}).name || "";
    return na !== nb ? na.localeCompare(nb) : a.full_name.localeCompare(b.full_name);
  });

  var cards = filtered.map(function (s) {
    var nb = byId(nbs, s.neighborhood_id);
    var pl = byId(AL.state.plans, s.plan_id);
    var rd = curSet ? readingForSubSetting(s.id, curSet.id) : null;
    var bl = rd ? billForReading(rd.id) : null;
    var right = !rd ? statusBadge("new").replace(e(t("new")), e(t("not_read"))) : statusBadge(bl ? bl.status : "unpaid");
    return '<button class="sub-card" onclick="AL.openCollectorSub(' + s.id + ')">' +
      '<div class="sub-card-top"><span class="sub-card-name">' + e(s.full_name) + '</span>' + right + '</div>' +
      '<div class="sub-card-meta tabular"><span class="mono">' + e(s.sub_code) + '</span> · ' + e(nb ? nb.name : "") + ' · ' + (pl ? pl.amperage + 'A' : '') + ' · ' + e(s.phone) + '</div>' +
      (bl ? '<div class="sub-card-foot tabular"><span>' + bl.kwh_used + ' kWh</span><strong>' + (bl.remaining > 0 ? "Balance " + money(bl.remaining) : "Settled " + money(bl.total_due)) + '</strong></div>' : '') +
    '</button>';
  }).join("");

  return '' +
    '<div class="phone-kpi-strip">' +
      '<div class="phone-kpi"><div class="val tabular">' + e(curSet ? curSet.bill_month : "-") + '</div><div class="lbl">Cycle</div></div>' +
      '<div class="phone-kpi"><div class="val tabular">' + readCnt + ' / ' + allSubs.length + '</div><div class="lbl">Meters Read</div></div>' +
      '<div class="phone-kpi"><div class="val tabular text-paid">' + money(colToday) + '</div><div class="lbl">Collected Today</div></div>' +
    '</div>' +
    '<div class="sticky-filters">' +
      '<div class="search-input-wrap mb-1">' + ic("search", 15) + '<input class="input search-input" placeholder="Search name, AL-1007, phone..." value="' + e(AL.temp.colSearch) + '" oninput="AL.temp.colSearch=this.value;AL.render()"></div>' +
      '<select class="select" onchange="AL.temp.colNeighborhood=this.value;AL.render()"><option value="">' + e(t("all_neighborhoods")) + '</option>' +
        nbs.map(function (n) { return '<option value="' + n.id + '" ' + (String(nbF) === String(n.id) ? "selected" : "") + '>' + e(n.name) + '</option>'; }).join("") +
      '</select>' +
      '<div class="chips-row">' +
        ["all", "not_read", "unpaid", "paid"].map(function (c) {
          return '<button class="chip ' + (chip === c ? "active" : "") + '" onclick="AL.temp.colChip=\'' + c + '\';AL.render()">' + e(t(c)) + '</button>';
        }).join("") +
      '</div>' +
    '</div>' +
    (cards || '<div class="empty-state">No subscribers match the active filter.</div>');
}

AL.openCollectorSub = function (subId) {
  AL.state.ui.colSubId = subId;
  AL.state.ui.colPage = "subscriber";
  AL.saveState(AL.state);
  render();
};

function renderCollectorSub(col, owner) {
  var sub = byId(AL.state.subscribers, AL.state.ui.colSubId);
  if (!sub) return '<div class="muted">Select a subscriber.</div>';
  var nb = byId(AL.state.neighborhoods, sub.neighborhood_id);
  var pl = byId(AL.state.plans, sub.plan_id);
  var curSet = latestSetting(owner.id);
  if (!curSet) return '<div class="alert alert-warn">' + ic("alert-triangle", 16) + '<span>Owner has not published this month\'s rate yet.</span></div>';

  var rd = readingForSubSetting(sub.id, curSet.id);
  var prevObj = latestReadingForSub(sub.id);
  var prevVal = rd ? rd.previous_reading : (prevObj ? prevObj.current_reading : sub.initial_reading);
  var bill = rd ? billForReading(rd.id) : null;
  var pastPays = bill ? AL.state.payments.filter(function (p) { return p.bill_id === bill.id; }) : [];

  var readingHtml = "";
  if (!rd) {
    readingHtml = '<div class="card mb-2"><h4 class="step-heading">01 · ' + e(t("enter_reading")) + '</h4>' +
      '<div class="muted tabular mb-1">Previous kWh: <strong>' + prevVal + '</strong> · Tariff: ' + money(curSet.kwh_price) + '/kWh</div>' +
      '<form onsubmit="return AL.colSaveReading(event,' + sub.id + ',' + col.id + ')">' +
        '<div class="form-group"><label>Current Sub-Meter Reading (kWh)</label><input class="input input-xl tabular" name="curr" type="number" step="0.01" inputmode="decimal" required value="' + (prevVal + 130) + '"></div>' +
        '<button class="btn btn-amber btn-lg btn-block" type="submit">' + ic("gauge", 16) + '<span>' + e(t("save_reading_bill")) + '</span></button></form></div>';
  } else {
    readingHtml = '<div class="card mb-2"><div class="flex-between"><strong>Meter Reading (' + e(curSet.bill_month) + ')</strong>' + (rd.is_flagged ? statusBadge("flagged") : statusBadge("paid").replace(e(t("paid")), "Recorded")) + '</div>' +
      '<div class="muted tabular mt-1">' + rd.previous_reading + ' -> <strong>' + rd.current_reading + '</strong> (' + rd.kwh_used + ' kWh)</div>' +
      '<div class="cell-sub mt-1">Reading locked on device; contact operator for adjustments.</div></div>';
  }

  var billHtml = "";
  if (bill) {
    billHtml = '<div class="card mb-2"><div class="flex-between mb-1"><strong>02 · Statement Breakdown</strong>' + statusBadge(bill.status) + '</div>' +
      '<div class="ledger-rows tabular">' +
        '<div class="flex-between"><span>Base Plan (' + (pl ? pl.amperage : "") + 'A)</span><span>' + money(bill.plan_fee) + '</span></div>' +
        '<div class="flex-between"><span>Energy (' + bill.kwh_used + ' × ' + money(bill.kwh_price) + ')</span><span>' + money(bill.consumption_amount) + '</span></div>' +
        '<div class="flex-between"><span>Carried Arrears</span><span>' + money(bill.previous_balance) + '</span></div>' +
        '<div class="divider-dashed"></div>' +
        '<div class="flex-between"><strong>Total Due</strong><strong>' + money(bill.total_due) + '</strong></div>' +
        '<div class="flex-between muted" style="font-size:12px"><span>LBP Equivalent</span><span>' + lbp(bill.total_due, curSet.lbp_rate) + '</span></div>' +
        '<div class="flex-between mt-1"><span>Paid to Date</span><span>' + money(bill.amount_paid) + '</span></div>' +
        '<div class="flex-between text-unpaid"><strong>Remaining Balance</strong><strong>' + money(bill.remaining) + '</strong></div>' +
      '</div></div>';

    if (Number(bill.remaining) > 0) {
      billHtml += '<div class="card mb-2"><h4 class="step-heading">03 · Doorstep Settlement</h4>' +
        '<form onsubmit="return AL.colSavePayment(event,' + bill.id + ',' + col.id + ')">' +
          '<div class="form-group"><label>Amount Collected (USD)</label><input class="input input-xl tabular" name="amount" type="number" step="0.01" min="0.01" max="' + bill.remaining + '" inputmode="decimal" required value="' + bill.remaining + '"></div>' +
          '<div class="method-grid">' +
            '<button type="button" class="method-card ' + (AL.temp.colPayMethod === "cash" ? "selected" : "") + '" onclick="AL.temp.colPayMethod=\'cash\';AL.render()">' + ic("banknote", 18) + '<span>Cash (USD)</span></button>' +
            '<button type="button" class="method-card ' + (AL.temp.colPayMethod === "whish" ? "selected" : "") + '" onclick="AL.temp.colPayMethod=\'whish\';AL.render()">' + ic("wallet", 18) + '<span>Whish Money</span></button>' +
          '</div>' +
          '<button class="btn btn-primary btn-lg btn-block" type="submit">' + ic("printer", 16) + '<span>' + e(t("record_payment")) + '</span></button></form></div>';
    }
    if (pastPays.length) {
      billHtml += '<div class="card"><strong>Issued Receipts</strong>' + pastPays.map(function (p) {
        return '<div class="flex-between mt-1"><span class="mono tabular" style="font-size:12px">' + e(p.receipt_no) + ' · ' + money(p.amount_usd) + ' (' + e(p.method) + ')</span>' +
          '<button class="btn btn-sm" onclick="AL.state.ui.colReceiptPayId=' + p.id + ';AL.state.ui.colPage=\'receipt\';AL.render()">' + ic("printer", 13) + '<span>Receipt</span></button></div>';
      }).join("") + '</div>';
    }
  }

  return '<div class="sub-header-panel mb-2">' +
      '<div class="flex-between"><strong class="sub-panel-name">' + e(sub.full_name) + '</strong><span class="mono sub-panel-code">' + e(sub.sub_code) + '</span></div>' +
      '<div class="sub-panel-meta">' + e(nb ? nb.name : "") + ' · ' + e(sub.street) + ', ' + e(sub.building) + ', Fl ' + e(sub.floor) + '</div>' +
      '<div class="sub-panel-meta tabular">' + e(sub.phone) + ' · Meter ' + e(sub.meter_number) + ' · ' + (pl ? pl.amperage + 'A Breaker' : '') + '</div></div>' +
    readingHtml + billHtml;
}

AL.colSaveReading = function (ev, subId, colId) {
  ev.preventDefault();
  var res = recordMeterReading(subId, ev.target.curr.value, colId);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Reading saved & statement issued: " + money(res.bill.total_due) + (res.reading.is_flagged ? " (Flagged)" : ""), "ok");
  render();
  return false;
};

AL.colSavePayment = function (ev, billId, colId) {
  ev.preventDefault();
  var res = recordPayment(billId, ev.target.amount.value, AL.temp.colPayMethod, colId);
  if (!res.ok) { toast(res.error, "err"); return false; }
  AL.state.ui.colReceiptPayId = res.payment.id;
  AL.state.ui.colPage = "receipt";
  AL.saveState(AL.state);
  toast("Settlement recorded. Thermal receipt ready.", "ok");
  render();
  return false;
};

function buildReceiptHtml(payId) {
  var p = byId(AL.state.payments, payId);
  if (!p) return '<div class="muted">Receipt not found.</div>';
  var b = byId(AL.state.bills, p.bill_id);
  var sub = byId(AL.state.subscribers, b.subscriber_id);
  var owner = byId(AL.state.owners, sub.owner_id);
  var nb = byId(AL.state.neighborhoods, sub.neighborhood_id);
  var pl = byId(AL.state.plans, sub.plan_id);
  var st = byId(AL.state.monthly_settings, b.setting_id);
  var rd = byId(AL.state.readings, b.reading_id);
  var col = p.collector_id ? byId(AL.state.collectors, p.collector_id) : null;
  var wCls = owner.receipt_width === "80" ? "w-80" : "w-58";

  return '<div id="thermal-receipt" class="' + wCls + '">' +
    '<div class="rc-center"><div class="rc-title">' + e(owner.business_name) + '</div>' +
      '<div>' + e(owner.phone) + ' · ' + e(owner.region) + '</div>' +
      '<div class="rc-bold" style="margin-top:4px">' + e(t("rc_title")) + ' (' + e(owner.receipt_width) + 'MM)</div></div>' +
    '<div class="rc-hr"></div>' +
    '<div class="rc-row"><span>' + e(t("rc_no")) + ':</span><span class="rc-bold">' + e(p.receipt_no) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_date")) + ':</span><span>' + e(p.paid_at) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_sub")) + ':</span><span>' + e(sub.full_name) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_code")) + ':</span><span>' + e(sub.sub_code) + ' (' + (pl ? pl.amperage + "A" : "") + ')</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_area")) + ':</span><span>' + e(nb ? nb.name : "") + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_month")) + ':</span><span>' + e(st ? st.bill_month : "") + '</span></div>' +
    '<div class="rc-hr"></div>' +
    '<div class="rc-row"><span>' + e(t("rc_prev")) + ':</span><span>' + (rd ? rd.previous_reading : 0) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_curr")) + ':</span><span>' + (rd ? rd.current_reading : 0) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_kwh")) + ':</span><span>' + b.kwh_used + ' kWh</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_rate")) + ':</span><span>' + money(b.kwh_price) + '</span></div>' +
    '<div class="rc-hr"></div>' +
    '<div class="rc-row"><span>' + e(t("rc_plan_fee")) + ':</span><span>' + money(b.plan_fee) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_cons")) + ':</span><span>' + money(b.consumption_amount) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_prev_bal")) + ':</span><span>' + money(b.previous_balance) + '</span></div>' +
    '<div class="rc-hr"></div>' +
    '<div class="rc-row rc-total"><span>' + e(t("rc_total")) + ':</span><span>' + money(b.total_due) + '</span></div>' +
    '<div class="rc-row" style="font-size:10.5px"><span>LBP Total:</span><span>' + lbp(b.total_due, p.lbp_rate) + '</span></div>' +
    '<div class="rc-row rc-bold" style="margin-top:4px"><span>' + e(t("rc_paid")) + ':</span><span>' + money(p.amount_usd) + '</span></div>' +
    '<div class="rc-row" style="font-size:10.5px"><span>LBP Paid:</span><span>' + lbp(p.amount_usd, p.lbp_rate) + '</span></div>' +
    '<div class="rc-row"><span>' + e(t("rc_method")) + ':</span><span class="rc-bold">' + (p.method === "whish" ? "Whish Money" : "Cash") + '</span></div>' +
    '<div class="rc-row rc-bold" style="margin-top:4px"><span>' + e(t("rc_rem")) + ':</span><span>' + money(b.remaining) + '</span></div>' +
    '<div class="rc-row" style="font-size:10.5px"><span>LBP Balance:</span><span>' + lbp(b.remaining, p.lbp_rate) + '</span></div>' +
    '<div class="rc-hr"></div>' +
    '<div class="rc-row"><span>' + e(t("rc_collector")) + ':</span><span>' + e(col ? col.full_name : "Office") + '</span></div>' +
    '<div class="rc-thanks">' + e(t("rc_thanks")) + '</div>' +
  '</div>';
}

function renderCollectorReceiptView() {
  var p = byId(AL.state.payments, AL.state.ui.colReceiptPayId);
  var b = p ? byId(AL.state.bills, p.bill_id) : null;
  var sub = b ? byId(AL.state.subscribers, b.subscriber_id) : null;
  var owner = sub ? byId(AL.state.owners, sub.owner_id) : null;
  return '<div class="receipt-stage">' +
    (owner ? '<div class="flex no-print"><button class="btn btn-sm ' + (owner.receipt_width === "58" ? "btn-primary" : "") + '" onclick="AL.setOwnerWidth(' + owner.id + ',\'58\')">58 mm</button><button class="btn btn-sm ' + (owner.receipt_width === "80" ? "btn-primary" : "") + '" onclick="AL.setOwnerWidth(' + owner.id + ',\'80\')">80 mm</button></div>' : '') +
    buildReceiptHtml(AL.state.ui.colReceiptPayId) +
    '<div class="flex flex-wrap no-print" style="justify-content:center">' +
      '<button class="btn btn-amber btn-lg" onclick="AL.printReceipt()">' + ic("printer", 16) + '<span>' + e(t("print")) + '</span></button>' +
      '<button class="btn" onclick="AL.toast(\'FPDF receipt_pdf.php streams this receipt as a downloadable PDF in the PHP build.\',\'info\')">' + ic("file-text", 15) + '<span>' + e(t("download_pdf")) + '</span></button>' +
    '</div></div>';
}

AL.setOwnerWidth = function (ownerId, w) {
  var o = byId(AL.state.owners, ownerId);
  if (o) { o.receipt_width = w; AL.saveState(AL.state); render(); }
};

AL.openReceiptModal = function (payId) {
  openModal('<div class="receipt-stage">' + buildReceiptHtml(payId) +
    '<div class="flex no-print"><button class="btn btn-primary" onclick="AL.printReceipt()">' + ic("printer", 15) + '<span>' + e(t("print")) + '</span></button><button class="btn" onclick="AL.closeModal()">Close</button></div></div>');
};

AL.printReceipt = function () {
  document.body.classList.add("printing-receipt");
  window.print();
  setTimeout(function () { document.body.classList.remove("printing-receipt"); }, 400);
};

// -------------------- VIEW 5: CUSTOMER PORTAL (/customer) --------------------
function renderCustomerLogin() {
  var err = AL.temp.loginErrors.customer;
  return '<div class="login-shell"><div class="login-card">' +
    renderLoginBrandHeader("Subscriber Portal", "/customer/login.php") +
    (err ? '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(err) + '</span></div>' : '') +
    '<form onsubmit="return AL.loginCustomer(event)">' +
      '<div class="form-group"><label>Account Code or Phone</label><input class="input" name="ident" required value="AL-1001"></div>' +
      '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Sub@123"></div>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
    '</form>' +
    '<div class="demo-creds"><strong>Demo Accounts (Password: <code>Sub@123</code>)</strong><br>' +
      'Standard Household: <code>AL-1001</code> or <code>03112233</code><br>' +
      'Solar + Battery Home: <code>AL-1002</code><br>' +
      'Suspended Operator: <code>AL-1017</code></div>' +
  '</div></div>';
}

AL.loginCustomer = function (ev) {
  ev.preventDefault();
  var idt = ev.target.ident.value.trim().toLowerCase();
  var pw = ev.target.password.value;
  var sub = AL.state.subscribers.filter(function (s) {
    return (s.sub_code.toLowerCase() === idt || s.phone === idt) && s.password === pw;
  })[0];
  if (!sub) { AL.temp.loginErrors.customer = "Invalid subscriber code/phone or password."; }
  else if (!ownerIsActive(sub.owner_id)) { AL.temp.loginErrors.customer = t("deactivated_msg"); }
  else {
    AL.temp.loginErrors.customer = "";
    AL.state.sessions.subscriber_id = sub.id;
    AL.state.ui.custPage = "dashboard";
    toast("Signed in as " + sub.full_name, "ok");
  }
  AL.saveState(AL.state);
  render();
  return false;
};

function renderCustomer() {
  var sub = AL.state.sessions.subscriber_id ? byId(AL.state.subscribers, AL.state.sessions.subscriber_id) : null;
  if (!sub || !ownerIsActive(sub.owner_id)) {
    if (sub && !ownerIsActive(sub.owner_id)) {
      AL.temp.loginErrors.customer = t("deactivated_msg");
      AL.state.sessions.subscriber_id = null;
    }
    return renderCustomerLogin();
  }
  var owner = byId(AL.state.owners, sub.owner_id);
  var p = AL.state.ui.custPage || "dashboard";
  var nav = '<header class="cust-nav">' +
    '<div class="cust-nav-brand">' + AL.brandLockup(null, 26) + '<span class="cust-divider"></span><span class="cust-operator">' + e(owner.business_name) + '</span><span class="cust-code-pill">' + e(sub.sub_code) + '</span></div>' +
    '<div class="cust-tabs">' +
      custTab("dashboard", "grid", t("nav_dashboard"), p) +
      custTab("receipts", "receipt", t("nav_receipts"), p) +
      custTab("my_home", "home", t("nav_my_home"), p) +
      custTab("ai_planner", "cpu", t("nav_ai_planner"), p) +
      custTab("profile", "user", t("nav_profile"), p) +
      '<button class="cust-tab" onclick="AL.logoutRole(\'customer\')">' + ic("log-out", 15) + '<span>' + e(t("logout")) + '</span></button>' +
    '</div></header>';

  var body = p === "receipts" ? renderCustReceipts(sub)
    : (p === "my_home" ? renderCustMyHome(sub)
      : (p === "ai_planner" ? renderCustAiPlanner(sub)
        : (p === "profile" ? renderCustProfile(sub) : renderCustDashboard(sub))));

  return nav + '<main class="cust-main">' + body + '</main>';
}

function custTab(id, iconName, label, active) {
  return '<button class="cust-tab ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.custPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' + ic(iconName, 15) + '<span>' + e(label) + '</span></button>';
}

function renderCustDashboard(sub) {
  var nb = byId(AL.state.neighborhoods, sub.neighborhood_id);
  var pl = byId(AL.state.plans, sub.plan_id);
  var b = latestBillForSub(sub.id);
  var st = b ? byId(AL.state.monthly_settings, b.setting_id) : null;

  var hist = AL.state.bills.filter(function (x) { return x.subscriber_id === sub.id; }).slice(-12);
  var rows = hist.slice().reverse().map(function (x) {
    var ms = byId(AL.state.monthly_settings, x.setting_id);
    var rd = byId(AL.state.readings, x.reading_id);
    return '<tr><td class="mono tabular">' + e(ms ? ms.bill_month : "-") + '</td><td class="tabular">' + (rd ? rd.previous_reading : "-") + ' -> ' + (rd ? rd.current_reading : "-") + '</td>' +
      '<td class="tabular"><strong>' + x.kwh_used + ' kWh</strong></td><td class="tabular">' + money(x.kwh_price) + '</td><td class="tabular"><strong>' + money(x.total_due) + '</strong></td><td class="tabular">' + money(x.amount_paid) + '</td><td>' + statusBadge(x.status) + '</td></tr>';
  }).join("");

  return '' +
    '<div class="flex-between mb-3"><div><h1 class="page-h1">' + e(sub.full_name) + '</h1><div class="muted">' + e(nb ? nb.name : "") + ' · ' + e(sub.street) + ', ' + e(sub.building) + ' · Meter <code class="tabular">' + e(sub.meter_number) + '</code></div></div>' +
      '<button class="btn btn-primary" onclick="AL.state.ui.custPage=\'ai_planner\';AL.render()">' + ic("cpu", 15) + '<span>Plan Home Load</span></button></div>' +
    specNote("CUSTOMER PORTAL", "Strictly scoped to $_SESSION['subscriber_id']. Shows exact USD+LBP statement, carried arrears, and 12-month usage history.") +
    '<div class="grid-2 mb-3">' +
      '<div class="card statement-card"><div class="flex-between mb-1"><h3 class="card-title">' + e(t("current_bill")) + ' · ' + e(st ? st.bill_month : "-") + '</h3>' + (b ? statusBadge(b.status) : "") + '</div>' +
        (b ? '<div class="statement-amount tabular">' + money(b.total_due) + '</div><div class="muted tabular mb-2">' + lbp(b.total_due, st.lbp_rate) + '</div>' +
          '<div class="ledger-rows tabular">' +
            '<div class="flex-between"><span>Base Plan (' + (pl ? pl.amperage : "") + 'A)</span><span>' + money(b.plan_fee) + '</span></div>' +
            '<div class="flex-between"><span>Energy (' + b.kwh_used + ' kWh × ' + money(b.kwh_price) + ')</span><span>' + money(b.consumption_amount) + '</span></div>' +
            '<div class="flex-between"><span>Carried Arrears</span><span>' + money(b.previous_balance) + '</span></div>' +
            '<div class="divider-dashed"></div>' +
            '<div class="flex-between"><span>Paid</span><strong class="text-paid">' + money(b.amount_paid) + '</strong></div>' +
            '<div class="flex-between"><span>Remaining Balance</span><strong class="text-unpaid">' + money(b.remaining) + '</strong></div>' +
          '</div>'
        : '<div class="muted">No statement issued yet.</div>') +
      '</div>' +
      '<div class="card"><h3 class="card-title mb-2">Subscription &amp; Sub-Meter</h3>' +
        '<div class="kpi-grid mb-2">' +
          kpiCard("Breaker Rating", pl ? pl.amperage + " A" : "-", "Max " + (pl ? (pl.amperage * 220).toLocaleString() : 0) + " W", "zap", "amber") +
          kpiCard("Monthly Base", money(pl ? pl.monthly_fee : 0), "Fixed subscription", "receipt", "cyan") +
        '</div>' +
        '<div class="sub-meter-inline">' +
          '<img src="assets/private_generator_meter.png" alt="Digital kWh sub-meter" width="64" height="48">' +
          '<div><div class="mono tabular" style="font-weight:600">' + e(sub.meter_number) + ' · ' + e(sub.sub_code) + '</div><div class="muted" style="font-size:12px">Registered phone: ' + e(sub.phone) + '</div></div>' +
        '</div></div>' +
    '</div>' +
    '<div class="card mb-3"><div class="card-header"><h3 class="card-title">' + e(t("history_12m")) + '</h3><span class="muted mono" style="font-size:11.5px">kWh &amp; USD</span></div><div class="chart-box"><canvas id="cust-chart"></canvas><div class="chart-tooltip" id="cust-chart-tip"></div></div></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Cycle</th><th>Meter Readings</th><th>Usage</th><th>Unit Rate</th><th>Statement</th><th>Paid</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderCustReceipts(sub) {
  var pays = AL.state.payments.slice().reverse().filter(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    return b && b.subscriber_id === sub.id;
  });
  var rows = pays.map(function (p) {
    return '<tr><td class="mono tabular">' + e(p.receipt_no) + '</td><td class="tabular muted">' + e(p.paid_at) + '</td><td class="tabular"><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td class="tabular muted">' + lbp(p.amount_usd, p.lbp_rate) + '</td><td>' + e(t(p.method)) + '</td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.openReceiptModal(' + p.id + ')">' + ic("printer", 13) + '<span>Receipt</span></button></td></tr>';
  }).join("");
  return '<h1 class="page-h1 mb-2">' + e(t("nav_receipts")) + '</h1><div class="card"><div class="table-wrap"><table><thead><tr><th>Receipt No</th><th>Issued</th><th>USD</th><th>LBP Equivalent</th><th>Tender</th><th class="text-end">Action</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function getOrCreateHomeProfile(subId) {
  var hp = AL.state.home_profiles.filter(function (x) { return x.subscriber_id === subId; })[0];
  if (!hp) {
    hp = { id: AL.state.counters.home_profile++, subscriber_id: subId, edl_hours_per_day: 4, edl_start_1: "06:00", edl_end_1: "08:00", edl_start_2: "18:00", edl_end_2: "20:00", has_solar: 0, solar_kw: 0, battery_kwh: 0, target_budget: 60 };
    AL.state.home_profiles.push(hp);
  }
  return hp;
}

function renderCustMyHome(sub) {
  var hp = getOrCreateHomeProfile(sub.id);
  var apps = AL.state.home_appliances.filter(function (a) { return a.subscriber_id === sub.id; });
  var appRows = apps.map(function (a) {
    var kwh = r2((a.watts * a.quantity * a.hours_per_day * a.duty_cycle) / 1000);
    return '<tr><td><strong>' + e(AL.presetLabel(a.name)) + '</strong></td><td class="tabular">' + a.watts + ' W</td><td class="tabular">×' + a.quantity + '</td><td class="tabular">' + a.hours_per_day + ' h</td><td class="tabular">' + kwh + ' kWh</td>' +
      '<td>' + (a.is_shiftable ? '<span class="badge badge-paid"><span class="badge-dot"></span>Shiftable</span>' : '<span class="badge badge-carried"><span class="badge-dot"></span>Fixed</span>') + '</td>' +
      '<td class="text-end"><button class="btn btn-sm btn-outline-danger" onclick="AL.deleteAppliance(' + a.id + ')">Remove</button></td></tr>';
  }).join("");

  return '<div class="flex-between mb-3"><h1 class="page-h1">' + e(t("nav_my_home")) + '</h1><button class="btn btn-primary" onclick="AL.state.ui.custPage=\'ai_planner\';AL.render()">' + ic("cpu", 15) + '<span>' + e(t("ai_generate_home")) + '</span></button></div>' +
    specNote("MY HOME DATA", "Stored in home_profiles (1-1 with subscribers) and home_appliances (1-N) to drive deterministic load shifting.") +
    '<div class="card mb-3"><h3 class="card-title mb-2">EDL Grid Windows, Solar &amp; Target Budget</h3>' +
      '<form onsubmit="return AL.saveHomeProfile(event,' + sub.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>EDL Supply (Hours / Day)</label><input class="input tabular" name="edl_hours" type="number" step="0.5" min="0" max="24" value="' + e(hp.edl_hours_per_day) + '"></div>' +
          '<div class="form-group"><label>EDL Window 1</label><div class="flex"><input class="input tabular" name="s1" type="time" value="' + e(hp.edl_start_1) + '"><input class="input tabular" name="e1" type="time" value="' + e(hp.edl_end_1) + '"></div></div>' +
          '<div class="form-group"><label>EDL Window 2</label><div class="flex"><input class="input tabular" name="s2" type="time" value="' + e(hp.edl_start_2) + '"><input class="input tabular" name="e2" type="time" value="' + e(hp.edl_end_2) + '"></div></div>' +
          '<div class="form-group"><label>Household Solar System</label><select class="select" name="has_solar"><option value="0" ' + (!hp.has_solar ? "selected" : "") + '>None</option><option value="1" ' + (hp.has_solar ? "selected" : "") + '>Installed</option></select></div>' +
          '<div class="form-group"><label>Solar Array (kW)</label><input class="input tabular" name="solar_kw" type="number" step="0.5" value="' + e(hp.solar_kw) + '"></div>' +
          '<div class="form-group"><label>Battery Bank (kWh)</label><input class="input tabular" name="battery_kwh" type="number" step="0.5" value="' + e(hp.battery_kwh) + '"></div>' +
          '<div class="form-group"><label>Monthly Target Budget ($)</label><input class="input tabular" name="budget" type="number" step="1" value="' + e(hp.target_budget || "") + '"></div>' +
        '</div>' +
        '<button class="btn btn-primary" type="submit">Save Profile</button></form></div>' +
    '<div class="card mb-3"><h3 class="card-title mb-2">Add Household Appliance</h3>' +
      '<form onsubmit="return AL.addAppliance(event,' + sub.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Appliance Preset</label><select class="select" id="ap-preset" name="preset" onchange="AL.prefillPreset(this.value)">' +
            AL.APPLIANCE_PRESETS.map(function (pr) { return '<option value="' + pr.key + '">' + e(AL.presetLabel(pr.key)) + ' (' + pr.watts + ' W)</option>'; }).join("") +
            '<option value="custom">Custom Appliance...</option></select></div>' +
          '<div class="form-group"><label>Custom Label</label><input class="input" id="ap-custom" name="custom_name" placeholder="Only when Custom selected"></div>' +
          '<div class="form-group"><label>Rated Watts</label><input class="input tabular" id="ap-watts" name="watts" type="number" required value="150"></div>' +
          '<div class="form-group"><label>Units</label><input class="input tabular" name="qty" type="number" min="1" required value="1"></div>' +
          '<div class="form-group"><label>Hours / Day</label><input class="input tabular" name="hours" type="number" step="0.5" min="0.5" max="24" required value="2"></div>' +
          '<div class="form-group"><label>Load Flexibility</label><select class="select" id="ap-shift" name="shift"><option value="0">Fixed Schedule</option><option value="1">Shiftable to EDL / Solar</option></select></div>' +
        '</div>' +
        '<button class="btn" type="submit">' + ic("plus", 14) + '<span>Add Appliance</span></button></form></div>' +
    '<div class="card"><h3 class="card-title mb-2">Registered Appliances (' + apps.length + ')</h3><div class="table-wrap"><table><thead><tr><th>Appliance</th><th>Watts</th><th>Units</th><th>Hours/Day</th><th>Est. Daily</th><th>Flexibility</th><th class="text-end">Action</th></tr></thead><tbody>' + appRows + '</tbody></table></div></div>';
}

AL.prefillPreset = function (key) {
  var pr = AL.findPreset(key);
  if (!pr) return;
  var w = document.getElementById("ap-watts");
  var s = document.getElementById("ap-shift");
  if (w) w.value = pr.watts;
  if (s) s.value = pr.is_shiftable ? "1" : "0";
};

AL.saveHomeProfile = function (ev, subId) {
  ev.preventDefault();
  var hp = getOrCreateHomeProfile(subId);
  var f = ev.target;
  hp.edl_hours_per_day = Number(f.edl_hours.value);
  hp.edl_start_1 = f.s1.value; hp.edl_end_1 = f.e1.value;
  hp.edl_start_2 = f.s2.value; hp.edl_end_2 = f.e2.value;
  hp.has_solar = Number(f.has_solar.value);
  hp.solar_kw = Number(f.solar_kw.value);
  hp.battery_kwh = Number(f.battery_kwh.value);
  hp.target_budget = f.budget.value ? Number(f.budget.value) : null;
  AL.saveState(AL.state);
  toast("Home profile saved.", "ok");
  render();
  return false;
};

AL.addAppliance = function (ev, subId) {
  ev.preventDefault();
  var f = ev.target;
  var key = f.preset.value;
  var pr = AL.findPreset(key);
  var name = key === "custom" ? (f.custom_name.value.trim() || "Custom Load") : key;
  AL.state.home_appliances.push({
    id: AL.state.counters.home_appliance++, subscriber_id: subId, name: name,
    watts: Number(f.watts.value), quantity: Number(f.qty.value),
    hours_per_day: Number(f.hours.value), duty_cycle: pr ? pr.duty_cycle : 1.0,
    is_shiftable: Number(f.shift.value)
  });
  AL.saveState(AL.state);
  toast("Appliance added.", "ok");
  render();
  return false;
};

AL.deleteAppliance = function (id) {
  AL.state.home_appliances = AL.state.home_appliances.filter(function (a) { return a.id !== id; });
  AL.saveState(AL.state);
  render();
};

function homeDailyPlanCount(subId) {
  var td = todayStr();
  return AL.state.ai_plans.filter(function (p) { return p.plan_type === "home" && p.subscriber_id === subId && String(p.created_at).slice(0, 10) === td; }).length;
}

function renderHomePlanResultCard(plan) {
  var c = plan.calc_json;
  var r = plan.result_json;
  var badge = plan.source === "ai"
    ? '<span class="badge badge-info">' + ic("cpu", 12) + '<span>' + e(t("ai_badge_ai")) + ' · ' + e(plan.model || "gemini-flash-latest") + '</span></span>'
    : '<span class="badge badge-carried"><span>' + e(t("ai_badge_fb")) + '</span></span>';

  var warnHtml = (r.warnings || []).map(function (w) { return '<div class="alert alert-danger">' + ic("alert-triangle", 16) + '<span>' + e(w) + '</span></div>'; }).join("");
  var schedRows = (r.schedule || []).map(function (s) {
    var bCls = s.source === "edl" ? "badge-paid" : (s.source === "solar" ? "badge-amber" : (s.source === "any" ? "badge-info" : "badge-unpaid"));
    return '<tr><td><strong>' + e(s.appliance) + '</strong></td><td><span class="badge ' + bCls + '"><span class="badge-dot"></span>' + e(t("tl_" + s.source)) + '</span></td>' +
      '<td class="mono tabular">' + e(s.time_window) + '</td><td class="tabular">' + s.hours + ' h</td><td>' + e(s.tip || "") + '</td></tr>';
  }).join("");
  var tipsHtml = (r.tips || []).map(function (x) { return '<li>' + e(x) + '</li>'; }).join("");

  return '<div class="card mt-3"><div class="card-header"><h3 class="card-title">Household Load Schedule #' + plan.id + '</h3>' + badge + '</div>' +
    '<div class="kpi-grid">' +
      kpiCard("Unplanned Bill", money(c.bill_before), "Baseline monthly", "receipt", "red") +
      kpiCard("Optimized Bill", money(c.bill_after), "Shifted to EDL / Solar", "check", "green") +
      kpiCard("Projected Savings", money(c.savings) + "/mo", "Monthly reduction", "zap", "amber") +
      kpiCard("Solar Generation", c.solar_kwh_day + " kWh/d", "Battery " + c.battery_kwh + " kWh", "sun", "cyan") +
    '</div>' +
    warnHtml +
    '<p class="plan-summary">' + e(r.summary) + '</p>' +
    renderTimelineStrip(c.slots) +
    '<div class="table-wrap mt-2"><table><thead><tr><th>Appliance</th><th>Recommended Source</th><th>Window</th><th>Duration</th><th>Guidance</th></tr></thead><tbody>' + schedRows + '</tbody></table></div>' +
    '<h4 class="mt-3 mb-1">Load Management Guidance</h4><ul class="advice-list">' + tipsHtml + '</ul>' +
    '<div class="disclaimer-line">' + ic("info", 14) + '<span>' + e(t("ai_disclaimer")) + '</span></div></div>';
}

function renderCustAiPlanner(sub) {
  var saved = AL.state.ai_plans.filter(function (p) { return p.plan_type === "home" && p.subscriber_id === sub.id; }).slice().reverse();
  var last = saved[0] || null;
  var used = homeDailyPlanCount(sub.id);
  var histRows = saved.map(function (p) {
    return '<tr><td class="muted tabular">' + e(p.created_at) + '</td><td>' + (p.source === "ai" ? '<span class="badge badge-info"><span class="badge-dot"></span>Gemini</span>' : '<span class="badge badge-carried"><span class="badge-dot"></span>Offline</span>') + '</td>' +
      '<td class="tabular">' + money(p.calc_json.bill_before) + ' -> <strong>' + money(p.calc_json.bill_after) + '</strong></td><td class="tabular text-paid"><strong>' + money(p.calc_json.savings) + '</strong></td>' +
      '<td class="text-end"><button class="btn btn-sm" onclick="AL.openPlanModal(' + p.id + ')">Open</button></td></tr>';
  }).join("");

  return '<div class="flex-between mb-3"><div><h1 class="page-h1">Household Load Planner</h1><div class="muted tabular">Daily quota ' + used + ' / ' + AL.AI_DAILY_LIMIT + ' · Driven by your My Home profile &amp; breaker rating</div></div>' +
    '<div class="flex"><select class="select select-compact" onchange="AL.state.ui.aiSimulateMode=this.value;AL.saveState(AL.state)">' +
      '<option value="ai" ' + (AL.state.ui.aiSimulateMode === "ai" ? "selected" : "") + '>Gemini Flash (API)</option>' +
      '<option value="fallback" ' + (AL.state.ui.aiSimulateMode === "fallback" ? "selected" : "") + '>Offline Rule Engine</option></select>' +
      '<button class="btn btn-primary" onclick="AL.generateHomeAiPlan(' + sub.id + ')">' + ic("cpu", 15) + '<span>' + e(t("ai_generate_home")) + '</span></button></div></div>' +
    (last ? renderHomePlanResultCard(last) : '<div class="alert alert-info">' + ic("info", 16) + '<span>Click Generate to compute your household appliance schedule.</span></div>') +
    '<div class="card mt-3"><h3 class="card-title mb-2">' + e(t("ai_history")) + '</h3><div class="table-wrap"><table><thead><tr><th>Timestamp</th><th>Engine</th><th>Before -> After</th><th>Savings</th><th class="text-end">View</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>';
}

AL.generateHomeAiPlan = function (subId) {
  if (homeDailyPlanCount(subId) >= AL.AI_DAILY_LIMIT) {
    toast("Daily limit reached (" + AL.AI_DAILY_LIMIT + " plans). Try again tomorrow or click Reset.", "err");
    return;
  }
  var sub = byId(AL.state.subscribers, subId);
  var hp = getOrCreateHomeProfile(subId);
  var apps = AL.state.home_appliances.filter(function (a) { return a.subscriber_id === subId; });
  if (!apps.length) { toast("Add at least one appliance in My Home first.", "warn"); return; }
  var pl = byId(AL.state.plans, sub.plan_id);
  var curSet = latestSetting(sub.owner_id);
  var mode = AL.state.ui.aiSimulateMode;
  var calc = AL.homePlanCalc(hp, apps, { plan_fee: pl ? pl.monthly_fee : 18, kwh_price: curSet ? curSet.kwh_price : 0.75, amperage: pl ? pl.amperage : 10 });
  var res = AL.buildHomePlanResult(hp, apps, calc, AL.state.ui.lang, mode);

  AL.state.ai_plans.push({
    id: AL.state.counters.ai_plan++, plan_type: "home", owner_id: sub.owner_id, subscriber_id: sub.id,
    input_json: { profile: hp, appliances: apps }, calc_json: calc, result_json: res,
    source: mode, model: mode === "ai" ? "gemini-flash-latest" : null,
    language: AL.state.ui.lang, created_at: nowStr()
  });
  AL.saveState(AL.state);
  toast(mode === "ai" ? "Household load plan generated." : "Offline household load plan generated.", "ok");
  render();
};

function renderCustProfile(sub) {
  return '<h1 class="page-h1 mb-2">Account Security</h1><div class="card card-narrow">' +
    '<p><strong>' + e(sub.full_name) + '</strong> · Account <code>' + e(sub.sub_code) + '</code></p>' +
    '<form onsubmit="event.preventDefault();AL.toast(\'Password updated (demo).\',\'ok\')">' +
      '<div class="form-group"><label>New Password</label><input class="input" type="password" required minlength="6"></div>' +
      '<button class="btn btn-primary" type="submit">Update Password</button></form></div>';
}

AL.logoutRole = function (role) {
  if (role === "admin") AL.state.sessions.admin_id = null;
  if (role === "owner") AL.state.sessions.owner_id = null;
  if (role === "collector") AL.state.sessions.collector_id = null;
  if (role === "customer") AL.state.sessions.subscriber_id = null;
  AL.temp.loginErrors[role] = "";
  AL.saveState(AL.state);
  render();
};

// -------------------- Main Render Loop --------------------
function render() {
  applyHtmlFlags();
  var root = document.getElementById("app-root");
  if (!root) return;
  var ui = AL.state.ui;
  var view = "";
  if (ui.app === "landing") view = renderLanding();
  else if (ui.app === "admin") view = renderAdmin();
  else if (ui.app === "owner") view = renderOwner();
  else if (ui.app === "collector") view = renderCollector();
  else view = renderCustomer();

  root.innerHTML = renderPresenterBar() + view;
  renderModal();

  var oc = document.getElementById("owner-chart");
  if (oc && AL.state.sessions.owner_id) {
    AL.drawOwnerChart(oc, getOwnerMonthlySeries(AL.state.sessions.owner_id), document.getElementById("owner-chart-tip"));
  }
  var cc = document.getElementById("cust-chart");
  if (cc && AL.state.sessions.subscriber_id) {
    var hist = AL.state.bills.filter(function (x) { return x.subscriber_id === AL.state.sessions.subscriber_id; }).slice(-12).map(function (b) {
      var ms = byId(AL.state.monthly_settings, b.setting_id);
      return { month: ms ? ms.bill_month : "-", label: ms ? ms.bill_month.slice(5) : "-", kwh: Number(b.kwh_used), billed: Number(b.total_due), status: b.status };
    });
    AL.drawCustomerChart(cc, hist, document.getElementById("cust-chart-tip"));
  }
}

AL.render = render;
AL.goApp = goApp;
AL.toggleTheme = toggleTheme;
AL.toggleLang = toggleLang;
AL.toggleWireframe = toggleWireframe;
AL.toggleNotes = toggleNotes;
AL.resetDemo = resetDemo;
AL.closeModal = closeModal;
AL.toast = toast;
AL.exportOwnerCsv = exportOwnerCsv;

window.addEventListener("resize", function () {
  var oc = document.getElementById("owner-chart");
  if (oc && AL.state.sessions.owner_id) {
    AL.drawOwnerChart(oc, getOwnerMonthlySeries(AL.state.sessions.owner_id), document.getElementById("owner-chart-tip"));
  }
  var cc = document.getElementById("cust-chart");
  if (cc && AL.state.sessions.subscriber_id) {
    var hist = AL.state.bills.filter(function (x) { return x.subscriber_id === AL.state.sessions.subscriber_id; }).slice(-12).map(function (b) {
      var ms = byId(AL.state.monthly_settings, b.setting_id);
      return { month: ms ? ms.bill_month : "-", label: ms ? ms.bill_month.slice(5) : "-", kwh: Number(b.kwh_used), billed: Number(b.total_due), status: b.status };
    });
    AL.drawCustomerChart(cc, hist, document.getElementById("cust-chart-tip"));
  }
});

document.addEventListener("DOMContentLoaded", render);
