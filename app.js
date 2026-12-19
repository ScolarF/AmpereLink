/* =====================================================================
   AmpereLink — Interactive Multi-App Functioning Wireframe Controller
   Covers: Landing, Master Admin, Motor Owner, Collector Phone, Customer
   Pure vanilla JS (zero CDN, zero ES modules) so file:// works offline.
   ===================================================================== */
window.AL = window.AL || {};

AL.state = AL.loadState();

// Transient UI state (search filters, modal, login errors)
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
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
  }, 3200);
}

function statusBadge(st) {
  return '<span class="badge badge-' + e(st) + '">' + e(t(st)) + "</span>";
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
        duration: 480, easing: "ease-in-out", pseudoElement: target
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
  toast("Demo data reset to initial seed.", "ok");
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
  if (!setting) return { ok: false, error: "Owner has not set this month's price yet." };
  if (readingForSubSetting(sub.id, setting.id)) {
    return { ok: false, error: "A reading is already saved for " + setting.bill_month + ". Only the owner can correct it." };
  }

  var curr = Number(currentReadingVal);
  if (isNaN(curr)) return { ok: false, error: "Enter a valid numeric meter reading." };
  var prevReadObj = latestReadingForSub(sub.id);
  var prev = prevReadObj ? Number(prevReadObj.current_reading) : Number(sub.initial_reading);
  if (curr < prev) {
    return { ok: false, error: "Current reading (" + curr + ") cannot be less than previous (" + prev + ")." };
  }

  var kwh = r2(curr - prev);

  // Anomaly check (MASTER_PROMPT Section 6)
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

  // Carry over prior unpaid/partial bill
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
  r.collector_id = null; // corrected by owner

  // Re-evaluate anomaly flag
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
  a.download = "amperelink_" + type + "_" + month + ".csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  toast("CSV exported (UTF-8 BOM ready for Excel): " + a.download, "ok");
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
        '<span class="brand-bolt">⚡</span> <span>' + e(t("brand")) + '</span>' +
        '<span class="wf-tag">' + e(t("wf_tag")) + '</span>' +
      '</div>' +
      '<div class="app-tabs">' +
        '<button class="app-tab ' + (ui.app === "landing" ? "active" : "") + '" onclick="AL.goApp(\'landing\')">' + e(t("tab_landing")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "admin" ? "active" : "") + '" onclick="AL.goApp(\'admin\')"><span class="sess-dot ' + (s.admin_id ? "on" : "") + '"></span>' + e(t("tab_admin")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "owner" ? "active" : "") + '" onclick="AL.goApp(\'owner\')"><span class="sess-dot ' + (ownerActive ? "on" : "") + '"></span>' + e(t("tab_owner")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "collector" ? "active" : "") + '" onclick="AL.goApp(\'collector\')"><span class="sess-dot ' + (colOk ? "on" : "") + '"></span>' + e(t("tab_collector")) + '</button>' +
        '<button class="app-tab ' + (ui.app === "customer" ? "active" : "") + '" onclick="AL.goApp(\'customer\')"><span class="sess-dot ' + (subOk ? "on" : "") + '"></span>' + e(t("tab_customer")) + '</button>' +
      '</div>' +
      '<div class="presenter-controls">' +
        '<button class="ctrl-btn ' + (ui.wireframe === "blueprint" ? "is-on" : "") + '" onclick="AL.toggleWireframe()">📐 ' + e(ui.wireframe === "blueprint" ? t("mode_blueprint") : t("mode_styled")) + '</button>' +
        '<button class="ctrl-btn ' + (ui.showNotes ? "is-on" : "") + '" onclick="AL.toggleNotes()">📝 ' + e(t("notes_on")) + '</button>' +
        '<button class="ctrl-btn" onclick="AL.toggleLang()">🌐 ' + (ui.lang === "en" ? "عربي" : "EN") + '</button>' +
        '<button class="ctrl-btn" onclick="AL.toggleTheme(event)">' + (ui.theme === "dark" ? "☀️ " + e(t("light")) : "🌙 " + e(t("dark"))) + '</button>' +
        '<button class="ctrl-btn danger" onclick="AL.resetDemo()">↺ ' + e(t("reset_demo")) + '</button>' +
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
    '<nav class="landing-nav">' +
      '<div class="brand-logo"><span class="brand-bolt">⚡</span> AmpereLink</div>' +
      '<div class="landing-links">' +
        '<a href="#features">' + e(t("nav_features")) + '</a>' +
        '<a href="#how">' + e(t("nav_how")) + '</a>' +
        '<a href="#apps">' + e(t("nav_apps")) + '</a>' +
        '<a href="#request">' + e(t("nav_request")) + '</a>' +
      '</div>' +
      '<div class="flex">' +
        '<button class="btn btn-sm btn-amber" onclick="AL.goApp(\'owner\')">' + e(t("login")) + '</button>' +
      '</div>' +
    '</nav>' +
    '<section class="hero">' +
      '<div class="hero-inner">' +
        '<div>' +
          '<div class="hero-badges">' +
            '<span class="hero-pill">🇱🇧 ' + e(t("hero_badge_1")) + '</span>' +
            '<span class="hero-pill">🔗 ' + e(t("hero_badge_2")) + '</span>' +
            '<span class="hero-pill">🌐 ' + e(t("hero_badge_3")) + '</span>' +
            '<span class="hero-pill">✨ ' + e(t("hero_badge_4")) + '</span>' +
          '</div>' +
          '<h1>' + e(t("hero_title")) + '</h1>' +
          '<p>' + e(t("hero_sub")) + '</p>' +
          '<div class="flex flex-wrap">' +
            '<a href="#request" class="btn btn-lg btn-amber">' + e(t("hero_cta_1")) + '</a>' +
            '<a href="#apps" class="btn btn-lg" style="background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.3)">' + e(t("hero_cta_2")) + '</a>' +
          '</div>' +
        '</div>' +
        '<div class="hero-panel">' +
          '<div style="font-size:12px;color:#FDE68A;font-weight:700;margin-bottom:10px">LIVE PLATFORM SNAPSHOT (DEMO DB)</div>' +
          '<div class="hero-stat-grid">' +
            '<div class="hero-stat"><div class="num">' + activeOwners + '</div><div class="lbl">Active Motor Owners</div></div>' +
            '<div class="hero-stat"><div class="num">' + totalSubs + '</div><div class="lbl">Subscribers Tracked</div></div>' +
            '<div class="hero-stat"><div class="num">$0.75</div><div class="lbl">Dec 2026 kWh Rate</div></div>' +
            '<div class="hero-stat"><div class="num">' + newReqs + '</div><div class="lbl">New Owner Requests</div></div>' +
          '</div>' +
          '<div style="margin-top:12px;font-size:11.5px;color:#CBD5E1">14 MariaDB InnoDB Tables · XAMPP PHP 8.2 · FPDF Thermal Receipts · Gemini AI</div>' +
        '</div>' +
      '</div>' +
    '</section>' +
    '<div class="landing-section" id="features">' +
      specNote("LANDING: index.php", "Single public entry point with POST Request-an-account form -> inserts into owner_requests table (CSRF verified).") +
      '<div class="section-head"><h2>' + e(t("feat_title")) + '</h2><p>' + e(t("feat_sub")) + '</p></div>' +
      '<div class="feature-grid">' +
        '<div class="feature-card"><div class="feature-icon">🏢</div><h3>Multi-Owner Isolation</h3><p class="muted">Every query is strictly scoped by <code>owner_id</code>. Deactivating an owner blocks their collectors &amp; subscribers while keeping all data.</p></div>' +
        '<div class="feature-card"><div class="feature-icon">🧮</div><h3>Exact Billing &amp; Carry-Over</h3><p class="muted">Fixed amperage plan fee + <code>kWh × rate</code> + automatic carried-over unpaid debt (old bill marked <code>carried</code>).</p></div>' +
        '<div class="feature-card"><div class="feature-icon">🧾</div><h3>58mm / 80mm Thermal Receipts</h3><p class="muted">Doorstep Bluetooth print layout via phone print service + local FPDF downloadable PDF receipt (Cash or Whish Money).</p></div>' +
        '<div class="feature-card"><div class="feature-icon">✨</div><h3>Hybrid Gemini AI Planner</h3><p class="muted">PHP calculates real fuel/cost/bill numbers; Gemini returns JSON schedules in EN or AR with automatic offline fallback.</p></div>' +
      '</div>' +
    '</div>' +
    '<div class="landing-section" id="how">' +
      '<div class="section-head"><h2>' + e(t("how_title")) + '</h2></div>' +
      '<div class="steps-grid">' +
        '<div class="step-card"><div class="step-num">1</div><h3>Monthly Setup &amp; Reading</h3><p class="muted">Owner sets monthly kWh price &amp; USD→LBP rate. Collector walks neighborhoods 2–3 days before payday and logs readings.</p></div>' +
        '<div class="step-card"><div class="step-num">2</div><h3>Auto-Bill &amp; Review</h3><p class="muted">Bill generates inside the same DB transaction. Anomalies are flagged so the owner can correct mistakes before collection day.</p></div>' +
        '<div class="step-card"><div class="step-num">3</div><h3>Collect, Print &amp; Track</h3><p class="muted">On the 1st, collector accepts Cash or Whish (full/partial), prints a thermal receipt, and subscribers track 12-month history.</p></div>' +
      '</div>' +
    '</div>' +
    '<div class="landing-section" id="apps">' +
      '<div class="section-head"><h2>' + e(t("apps_title")) + '</h2><p>' + e(t("apps_sub")) + '</p></div>' +
      '<div class="apps-grid">' +
        '<div class="app-portal-card"><h3>🛡️ Master Admin</h3><div class="mono muted" style="font-size:12px">/admin/login.php</div><p class="muted">Manage Motor Owners, activate/deactivate accounts, handle requests, oversee platform KPIs.</p><button class="btn btn-primary mt-1" onclick="AL.goApp(\'admin\')">' + e(t("open_app")) + '</button></div>' +
        '<div class="app-portal-card amber-top"><h3>⚙️ Motor Owner</h3><div class="mono muted" style="font-size:12px">/owner/login.php</div><p class="muted">Monthly rates, plans, neighborhoods, collectors, subscribers, readings, CSV reports &amp; AI Planner.</p><button class="btn btn-amber mt-1" onclick="AL.goApp(\'owner\')">' + e(t("open_app")) + '</button></div>' +
        '<div class="app-portal-card green-top"><h3>📱 Collector App</h3><div class="mono muted" style="font-size:12px">/collector/login.php</div><p class="muted">Mobile-first doorstep cards, instant search, reading entry, Cash/Whish tick &amp; thermal receipt.</p><button class="btn btn-success mt-1" onclick="AL.goApp(\'collector\')">' + e(t("open_app")) + '</button></div>' +
        '<div class="app-portal-card blue-top"><h3>🏠 Customer Portal</h3><div class="mono muted" style="font-size:12px">/customer/login.php</div><p class="muted">Current bill USD+LBP, 12-month kWh &amp; USD chart, PDF receipts, My Home &amp; AI Usage Plan.</p><button class="btn btn-primary mt-1" onclick="AL.goApp(\'customer\')">' + e(t("open_app")) + '</button></div>' +
      '</div>' +
    '</div>' +
    '<div class="landing-section" id="request">' +
      '<div class="card">' +
        '<div class="card-header"><div><h2 class="card-title">' + e(t("req_title")) + '</h2><p class="muted" style="margin:4px 0 0;font-size:13px">' + e(t("req_sub")) + '</p></div><span class="badge badge-info">INSERT owner_requests</span></div>' +
        '<form onsubmit="return AL.submitAccountRequest(event)">' +
          '<div class="form-grid">' +
            '<div class="form-group"><label>Full Name *</label><input class="input" name="full_name" required placeholder="e.g., Karim Haddad"></div>' +
            '<div class="form-group"><label>Generator Business Name *</label><input class="input" name="business_name" required placeholder="e.g., Tripoli Power"></div>' +
            '<div class="form-group"><label>Phone (+961) *</label><input class="input" name="phone" required placeholder="70 123 456"></div>' +
            '<div class="form-group"><label>Email *</label><input class="input" type="email" name="email" required placeholder="owner@domain.com"></div>' +
            '<div class="form-group"><label>Region / Area *</label><input class="input" name="region" required placeholder="e.g., Tripoli - Mina"></div>' +
          '</div>' +
          '<div class="form-group"><label>Message</label><textarea class="textarea" name="message" placeholder="Number of generators, approximate subscribers, notes..."></textarea></div>' +
          '<button type="submit" class="btn btn-amber btn-lg">' + e(t("submit_req")) + '</button>' +
        '</form>' +
      '</div>' +
    '</div>' +
    '<footer class="landing-footer"><strong>⚡ AmpereLink</strong> — University Senior Project (IUL · MIS Degree) · Interactive Offline Wireframe Prototype · 2026</footer>';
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
  toast("Request submitted! Check Master Admin → Account Requests (" + req.business_name + ").", "ok");
  render();
  return false;
};

// -------------------- VIEW 2: MASTER ADMIN APP (/admin) --------------------
function renderAdminLogin() {
  var err = AL.temp.loginErrors.admin;
  return '' +
    '<div class="login-shell"><div class="login-card">' +
      '<div class="login-brand"><span class="brand-bolt">⚡</span><div><h2 style="margin:0">Master Admin</h2><div class="muted mono" style="font-size:12px">/admin/login.php</div></div></div>' +
      (err ? '<div class="alert alert-danger">⚠️ ' + e(err) + '</div>' : '') +
      '<form onsubmit="return AL.loginAdmin(event)">' +
        '<div class="form-group"><label>Email</label><input class="input" name="email" type="email" required value="admin@amperelink.com"></div>' +
        '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Admin@123"></div>' +
        '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
      '</form>' +
      '<div class="demo-creds"><strong>Demo Credentials:</strong><br>' +
        'Main: <code>admin@amperelink.com</code> / <code>Admin@123</code><br>' +
        'Secondary: <code>maya@amperelink.com</code> / <code>Admin@123</code></div>' +
      specNote("AUTH GUARD", "admin/auth.php checks $_SESSION['admin_id']; separate key from owner/collector/customer.") +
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
      '<div class="sidebar-head"><div class="sidebar-role">🛡️ ' + e(t("admin_role")) + '</div><div class="sidebar-user">' + e(admin.name) + '</div><div class="sidebar-sub">' + (admin.is_main ? "Main Admin (is_main=1)" : "Secondary Admin") + '</div></div>' +
      adminNavBtn("dashboard", "📊 " + t("nav_dashboard"), page) +
      adminNavBtn("owners", "🏢 " + t("nav_owners"), page, AL.state.owners.length) +
      adminNavBtn("requests", "📥 " + t("nav_requests"), page, newReqs > 0 ? newReqs : null) +
      (admin.is_main ? adminNavBtn("admins", "🔑 " + t("nav_admins"), page) : "") +
      adminNavBtn("profile", "👤 " + t("nav_profile"), page) +
      '<div class="sidebar-foot"><button class="nav-item" onclick="AL.logoutRole(\'admin\')">🚪 ' + e(t("logout")) + '</button></div>' +
    '</aside>';

  var body = "";
  if (page === "dashboard") body = renderAdminDashboard();
  else if (page === "owners") body = renderAdminOwners();
  else if (page === "requests") body = renderAdminRequests();
  else if (page === "admins") body = admin.is_main ? renderAdminAdmins() : '<div class="alert alert-danger">Access denied — Main Admin only (is_main = 1).</div>';
  else body = renderAdminProfile(admin);

  return '<div class="dash-shell">' + nav + '<main class="dash-main">' + body + '</main></div>';
}

function adminNavBtn(id, label, active, badge) {
  return '<button class="nav-item ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.adminPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' +
    '<span>' + e(label) + '</span>' + (badge ? '<span class="nav-count">' + badge + '</span>' : '') + '</button>';
}

function renderAdminDashboard() {
  var st = AL.state;
  var actOwners = st.owners.filter(function (o) { return o.status === "active"; }).length;
  var inactOwners = st.owners.length - actOwners;
  var newReqs = st.owner_requests.filter(function (r) { return r.status === "new"; }).length;

  var recentRows = st.owner_requests.slice(0, 5).map(function (r) {
    return '<tr><td><strong>' + e(r.business_name) + '</strong><br><span class="muted" style="font-size:11.5px">' + e(r.full_name) + '</span></td>' +
      '<td>' + e(r.region) + '</td><td>' + e(r.phone) + '</td><td>' + statusBadge(r.status) + '</td>' +
      '<td><button class="btn btn-sm" onclick="AL.state.ui.adminPage=\'requests\';AL.render()">Manage</button></td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><h1>Master Admin Dashboard</h1><button class="btn btn-amber" onclick="AL.openOwnerForm(null)">+ Add Motor Owner</button></div>' +
    specNote("ADMIN APP", "admin/dashboard.php — Global platform KPIs across all Motor Owners + recent owner_requests.") +
    '<div class="kpi-grid">' +
      '<div class="kpi-card green"><div class="kpi-label">Active Owners</div><div class="kpi-value">' + actOwners + '</div><div class="kpi-sub">Serving live subscribers</div></div>' +
      '<div class="kpi-card red"><div class="kpi-label">Deactivated Owners</div><div class="kpi-value">' + inactOwners + '</div><div class="kpi-sub">Data preserved safely</div></div>' +
      '<div class="kpi-card blue"><div class="kpi-label">Total Subscribers</div><div class="kpi-value">' + st.subscribers.length + '</div><div class="kpi-sub">Across all owners</div></div>' +
      '<div class="kpi-card amber"><div class="kpi-label">Collectors</div><div class="kpi-value">' + st.collectors.length + '</div><div class="kpi-sub">Active doorstep staff</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">New Requests</div><div class="kpi-value">' + newReqs + '</div><div class="kpi-sub">From landing page form</div></div>' +
    '</div>' +
    '<div class="card"><div class="card-header"><h3 class="card-title">Recent Account Requests</h3></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Business</th><th>Region</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead><tbody>' + recentRows + '</tbody></table></div></div>';
}

function renderAdminOwners() {
  var q = (AL.temp.ownerSearch || "").toLowerCase();
  var list = AL.state.owners.filter(function (o) {
    return !q || o.business_name.toLowerCase().indexOf(q) >= 0 || o.email.toLowerCase().indexOf(q) >= 0 || o.region.toLowerCase().indexOf(q) >= 0;
  });

  var rows = list.map(function (o) {
    var subs = AL.state.subscribers.filter(function (s) { return s.owner_id === o.id; }).length;
    var cols = AL.state.collectors.filter(function (c) { return c.owner_id === o.id; }).length;
    var toggleLbl = o.status === "active" ? t("deactivate") : t("activate");
    var toggleCls = o.status === "active" ? "btn-outline-danger" : "btn-success";
    return '<tr>' +
      '<td><strong>' + e(o.business_name) + '</strong><br><span class="muted" style="font-size:11.5px">' + e(o.full_name) + ' · ' + e(o.email) + '</span></td>' +
      '<td>' + e(o.region) + '</td>' +
      '<td>' + subs + ' subs / ' + cols + ' col.</td>' +
      '<td>' + e(o.receipt_width) + 'mm</td>' +
      '<td>' + statusBadge(o.status) + (o.deactivated_at ? '<div class="muted" style="font-size:10.5px">' + e(o.deactivated_at) + '</div>' : '') + '</td>' +
      '<td class="flex flex-wrap">' +
        '<button class="btn btn-sm" onclick="AL.openOwnerView(' + o.id + ')">' + e(t("view")) + '</button>' +
        '<button class="btn btn-sm" onclick="AL.openOwnerForm(' + o.id + ')">' + e(t("edit")) + '</button>' +
        '<button class="btn btn-sm ' + toggleCls + '" onclick="AL.toggleOwnerStatus(' + o.id + ')">' + e(toggleLbl) + '</button>' +
      '</td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><h1>Motor Owners</h1><button class="btn btn-amber" onclick="AL.openOwnerForm(null)">+ Add Motor Owner</button></div>' +
    specNote("DEACTIVATION RULE", "owner_toggle.php (POST + CSRF): setting status='inactive' immediately blocks Owner, Collector & Customer logins and active sessions. All data stays intact.") +
    '<div class="card">' +
      '<div class="toolbar"><input class="input" placeholder="Search business, email, region..." value="' + e(AL.temp.ownerSearch) + '" oninput="AL.temp.ownerSearch=this.value;AL.renderOwnersBody()"></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Business</th><th>Region</th><th>Counts</th><th>Paper</th><th>Status</th><th>Actions</th></tr></thead><tbody id="admin-owners-tbody">' + rows + '</tbody></table></div>' +
    '</div>';
}

AL.renderOwnersBody = function () {
  var q = (AL.temp.ownerSearch || "").toLowerCase();
  var list = AL.state.owners.filter(function (o) {
    return !q || o.business_name.toLowerCase().indexOf(q) >= 0 || o.email.toLowerCase().indexOf(q) >= 0 || o.region.toLowerCase().indexOf(q) >= 0;
  });
  var tbody = document.getElementById("admin-owners-tbody");
  if (!tbody) return;
  tbody.innerHTML = list.map(function (o) {
    var subs = AL.state.subscribers.filter(function (s) { return s.owner_id === o.id; }).length;
    var cols = AL.state.collectors.filter(function (c) { return c.owner_id === o.id; }).length;
    var toggleLbl = o.status === "active" ? t("deactivate") : t("activate");
    var toggleCls = o.status === "active" ? "btn-outline-danger" : "btn-success";
    return '<tr><td><strong>' + e(o.business_name) + '</strong><br><span class="muted" style="font-size:11.5px">' + e(o.full_name) + ' · ' + e(o.email) + '</span></td>' +
      '<td>' + e(o.region) + '</td><td>' + subs + ' subs / ' + cols + ' col.</td><td>' + e(o.receipt_width) + 'mm</td>' +
      '<td>' + statusBadge(o.status) + '</td>' +
      '<td class="flex flex-wrap"><button class="btn btn-sm" onclick="AL.openOwnerView(' + o.id + ')">View</button>' +
      '<button class="btn btn-sm" onclick="AL.openOwnerForm(' + o.id + ')">Edit</button>' +
      '<button class="btn btn-sm ' + toggleCls + '" onclick="AL.toggleOwnerStatus(' + o.id + ')">' + e(toggleLbl) + '</button></td></tr>';
  }).join("");
};

AL.toggleOwnerStatus = function (ownerId) {
  var o = byId(AL.state.owners, ownerId);
  if (!o) return;
  var action = o.status === "active" ? "deactivate" : "reactivate";
  if (!confirm("Are you sure you want to " + action + " \"" + o.business_name + "\"? All data will be preserved.")) return;
  if (o.status === "active") {
    o.status = "inactive";
    o.deactivated_at = nowStr();
    toast(o.business_name + " deactivated! Linked Owner/Collector/Customer sessions are now blocked.", "warn");
  } else {
    o.status = "active";
    o.deactivated_at = null;
    toast(o.business_name + " reactivated! Access restored with all data intact.", "ok");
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
    '<div class="flex-between mb-2"><h2 style="margin:0">' + e(o.business_name) + '</h2>' + statusBadge(o.status) + '</div>' +
    '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-label">Subscribers</div><div class="kpi-value">' + subs.length + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Collectors</div><div class="kpi-value">' + cols.length + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Neighborhoods</div><div class="kpi-value">' + nbs.length + '</div></div>' +
      '<div class="kpi-card amber"><div class="kpi-label">Dec Billed / Paid</div><div class="kpi-value" style="font-size:17px">' + money(billed) + ' / ' + money(collected) + '</div></div>' +
    '</div>' +
    '<p class="muted"><strong>Owner:</strong> ' + e(o.full_name) + ' · <strong>Phone:</strong> ' + e(o.phone) + ' · <strong>Email:</strong> ' + e(o.email) + ' · <strong>Receipt:</strong> ' + e(o.receipt_width) + 'mm</p>' +
    '<p class="muted"><strong>Notes:</strong> ' + e(o.notes || "-") + '</p>' +
    '<div class="text-end mt-2"><button class="btn" onclick="AL.closeModal()">Close</button></div>'
  );
};

AL.openOwnerForm = function (ownerId, reqPrefillId) {
  var o = ownerId ? byId(AL.state.owners, ownerId) : null;
  var req = reqPrefillId ? byId(AL.state.owner_requests, reqPrefillId) : null;
  openModal(
    '<h2 style="margin-top:0">' + (o ? "Edit Motor Owner" : "Add Motor Owner") + '</h2>' +
    '<form onsubmit="return AL.saveOwnerForm(event, ' + (o ? o.id : "null") + ', ' + (req ? req.id : "null") + ')">' +
      '<div class="form-grid">' +
        '<div class="form-group"><label>Business Name *</label><input class="input" name="business_name" required value="' + e(o ? o.business_name : (req ? req.business_name : "")) + '"></div>' +
        '<div class="form-group"><label>Owner Full Name *</label><input class="input" name="full_name" required value="' + e(o ? o.full_name : (req ? req.full_name : "")) + '"></div>' +
        '<div class="form-group"><label>Email *</label><input class="input" type="email" name="email" required value="' + e(o ? o.email : (req ? req.email : "")) + '"></div>' +
        '<div class="form-group"><label>Phone *</label><input class="input" name="phone" required value="' + e(o ? o.phone : (req ? req.phone : "")) + '"></div>' +
        '<div class="form-group"><label>Region *</label><input class="input" name="region" required value="' + e(o ? o.region : (req ? req.region : "")) + '"></div>' +
        '<div class="form-group"><label>Thermal Receipt Width</label><select class="select" name="receipt_width"><option value="58" ' + ((!o || o.receipt_width === "58") ? "selected" : "") + '>58mm</option><option value="80" ' + ((o && o.receipt_width === "80") ? "selected" : "") + '>80mm</option></select></div>' +
      '</div>' +
      '<div class="form-group"><label>' + (o ? "Reset Password (leave blank to keep)" : "Initial Password *") + '</label><input class="input" name="password" type="password" ' + (o ? "" : "required value='Owner@123'") + '></div>' +
      '<div class="form-group"><label>Notes</label><textarea class="textarea" name="notes">' + e(o ? (o.notes || "") : (req ? req.message : "")) + '</textarea></div>' +
      '<div class="flex" style="justify-content:flex-end"><button type="button" class="btn" onclick="AL.closeModal()">Cancel</button><button type="submit" class="btn btn-amber">Save Owner</button></div>' +
    '</form>'
  );
};

AL.saveOwnerForm = function (ev, ownerId, reqId) {
  ev.preventDefault();
  var f = ev.target;
  var email = f.email.value.trim().toLowerCase();
  var dup = AL.state.owners.filter(function (x) { return x.email.toLowerCase() === email && x.id !== ownerId; })[0];
  if (dup) { toast("Email already exists for another owner.", "err"); return false; }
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
    toast("Owner updated.", "ok");
  } else {
    var newId = AL.state.counters.owner++;
    AL.state.owners.push({
      id: newId, business_name: f.business_name.value.trim(), full_name: f.full_name.value.trim(),
      email: email, phone: f.phone.value.trim(), password: f.password.value || "Owner@123",
      region: f.region.value.trim(), status: "active", receipt_width: f.receipt_width.value,
      notes: f.notes.value.trim(), created_by: AL.state.sessions.admin_id, deactivated_at: null, created_at: nowStr()
    });
    // Default plans & month settings so new owner works immediately
    [5, 10, 15, 20].forEach(function (a, i) {
      AL.state.plans.push({ id: AL.state.counters.plan++, owner_id: newId, amperage: a, monthly_fee: [10, 18, 25, 32][i], is_active: 1 });
    });
    AL.state.monthly_settings.push({ id: AL.state.counters.setting++, owner_id: newId, bill_month: "2026-12", kwh_price: 0.75, lbp_rate: 89500 });
    if (reqId) {
      var req = byId(AL.state.owner_requests, reqId);
      if (req) { req.status = "approved"; req.handled_by = AL.state.sessions.admin_id; }
    }
    toast("Motor Owner account created!", "ok");
  }
  AL.saveState(AL.state);
  closeModal();
  render();
  return false;
};

function renderAdminRequests() {
  var rows = AL.state.owner_requests.map(function (r) {
    return '<tr>' +
      '<td><strong>' + e(r.business_name) + '</strong><br><span class="muted" style="font-size:11.5px">' + e(r.full_name) + ' · ' + e(r.email) + '</span></td>' +
      '<td>' + e(r.region) + '<br><span class="muted" style="font-size:11.5px">' + e(r.phone) + '</span></td>' +
      '<td style="max-width:220px">' + e(r.message) + '</td>' +
      '<td>' + statusBadge(r.status) + '</td>' +
      '<td class="flex flex-wrap">' +
        '<select class="select" style="width:auto;padding:4px 8px;font-size:12px" onchange="AL.setReqStatus(' + r.id + ',this.value)">' +
          ["new", "contacted", "approved", "rejected"].map(function (st) {
            return '<option value="' + st + '" ' + (r.status === st ? "selected" : "") + '>' + e(t(st)) + '</option>';
          }).join("") +
        '</select>' +
        '<button class="btn btn-sm btn-amber" onclick="AL.openOwnerForm(null,' + r.id + ')">Create Owner</button>' +
      '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Account Requests</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Business</th><th>Region / Phone</th><th>Message</th><th>Status</th><th>Action</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

AL.setReqStatus = function (id, status) {
  var r = byId(AL.state.owner_requests, id);
  if (r) {
    r.status = status;
    r.handled_by = AL.state.sessions.admin_id;
    AL.saveState(AL.state);
    toast("Request marked as " + status, "ok");
    render();
  }
};

function renderAdminAdmins() {
  var rows = AL.state.admins.map(function (a) {
    return '<tr><td>' + e(a.name) + '</td><td>' + e(a.email) + '</td><td>' + (a.is_main ? '<span class="badge badge-amber">Main Admin</span>' : '<span class="badge badge-info">Admin</span>') + '</td><td>' + e(a.created_at) + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Platform Admins</h1></div>' +
    specNote("MAIN ADMIN ONLY", "admin/admins.php restricts access to rows where is_main = 1 (matching reference travel_agency).") +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderAdminProfile(admin) {
  return '<div class="dash-topbar"><h1>Profile</h1></div><div class="card" style="max-width:480px">' +
    '<p><strong>' + e(admin.name) + '</strong> (' + e(admin.email) + ')</p>' +
    '<form onsubmit="event.preventDefault();AL.toast(\'Password updated (demo).\',\'ok\')">' +
      '<div class="form-group"><label>New Password</label><input class="input" type="password" required minlength="6"></div>' +
      '<button class="btn btn-primary" type="submit">Change Password</button></form></div>';
}

// -------------------- VIEW 3: MOTOR OWNER APP (/owner) --------------------
function renderOwnerLogin() {
  var err = AL.temp.loginErrors.owner;
  return '' +
    '<div class="login-shell"><div class="login-card">' +
      '<div class="login-brand"><span class="brand-bolt">⚡</span><div><h2 style="margin:0">Motor Owner</h2><div class="muted mono" style="font-size:12px">/owner/login.php</div></div></div>' +
      (err ? '<div class="alert alert-danger">⚠️ ' + e(err) + '</div>' : '') +
      '<form onsubmit="return AL.loginOwner(event)">' +
        '<div class="form-group"><label>Email</label><input class="input" name="email" type="email" required value="mouawad@amperelink.com"></div>' +
        '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Owner@123"></div>' +
        '<button class="btn btn-amber btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
      '</form>' +
      '<div class="demo-creds"><strong>Try switching owners:</strong><br>' +
        'Active #1: <button class="btn btn-sm" onclick="AL.quickOwnerLogin(\'mouawad@amperelink.com\')">Mouawad (Beirut)</button> ' +
        'Active #2: <button class="btn btn-sm" onclick="AL.quickOwnerLogin(\'nour@amperelink.com\')">Nour (Metn)</button> ' +
        'Inactive: <button class="btn btn-sm btn-outline-danger" onclick="AL.quickOwnerLogin(\'dahieh@amperelink.com\')">Dahieh (Blocked)</button>' +
        '<div class="muted mt-1">Password for all: <code>Owner@123</code></div></div>' +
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
    AL.temp.loginErrors.owner = "Invalid owner email or password.";
  } else if (o.status !== "active") {
    AL.temp.loginErrors.owner = t("deactivated_msg");
  } else {
    AL.temp.loginErrors.owner = "";
    AL.state.sessions.owner_id = o.id;
    AL.state.ui.ownerPage = "dashboard";
    toast("Welcome, " + o.business_name, "ok");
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
      '<div class="sidebar-head"><div class="sidebar-role">⚙️ ' + e(t("owner_role")) + '</div><div class="sidebar-user">' + e(owner.business_name) + '</div><div class="sidebar-sub">' + e(owner.region) + ' · ' + e(owner.receipt_width) + 'mm thermal</div></div>' +
      ownerNavBtn("dashboard", "📊 " + t("nav_dashboard"), page) +
      ownerNavBtn("monthly", "📅 " + t("nav_monthly"), page) +
      ownerNavBtn("plans", "⚡ " + t("nav_plans"), page) +
      ownerNavBtn("neighborhoods", "📍 " + t("nav_neighborhoods"), page) +
      ownerNavBtn("collectors", "👥 " + t("nav_collectors"), page) +
      ownerNavBtn("subscribers", "🏠 " + t("nav_subscribers"), page) +
      ownerNavBtn("readings", "📟 " + t("nav_readings"), page, flaggedCnt > 0 ? flaggedCnt : null) +
      ownerNavBtn("bills", "🧾 " + t("nav_bills"), page) +
      ownerNavBtn("record_pay", "💵 " + t("nav_record_pay"), page) +
      ownerNavBtn("payments", "💳 " + t("nav_payments"), page) +
      ownerNavBtn("reports", "📈 " + t("nav_reports"), page) +
      ownerNavBtn("ai_planner", "✨ " + t("nav_ai_planner"), page) +
      ownerNavBtn("profile", "👤 " + t("nav_profile"), page) +
      '<div class="sidebar-foot"><button class="nav-item" onclick="AL.logoutRole(\'owner\')">🚪 ' + e(t("logout")) + '</button></div>' +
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

function ownerNavBtn(id, label, active, badge) {
  return '<button class="nav-item ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.ownerPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' +
    '<span>' + e(label) + '</span>' + (badge ? '<span class="nav-count">' + badge + '</span>' : '') + '</button>';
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
    return '<tr><td class="mono">' + e(p.receipt_no) + '</td><td>' + e(sub.full_name) + '</td><td><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td><span class="badge ' + (p.method === "whish" ? "badge-info" : "badge-paid") + '">' + e(t(p.method)) + '</span></td>' +
      '<td>' + e(col ? col.full_name : t("office")) + '</td><td class="muted">' + e(p.paid_at) + '</td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><div><h1>' + e(owner.business_name) + ' — Dashboard</h1><div class="muted">Active Month: <strong>' + e(curSet ? curSet.bill_month : "None") + '</strong> · Rate: <strong>' + (curSet ? money(curSet.kwh_price) + "/kWh" : "-") + '</strong> · USD/LBP: <strong>' + (curSet ? Number(curSet.lbp_rate).toLocaleString() : "-") + '</strong></div></div>' +
      '<button class="btn btn-amber" onclick="AL.state.ui.ownerPage=\'ai_planner\';AL.render()">✨ Open AI Planner</button></div>' +
    specNote("TENANT ISOLATION", "Every query includes WHERE owner_id = $_SESSION['owner_id']. Switch to Nour Power on the login screen to confirm zero data overlap.") +
    '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-label">Active Subscribers</div><div class="kpi-value">' + subs.length + '</div><div class="kpi-sub">Read ' + readCnt + ' / ' + subs.length + ' (' + pct + '%)</div></div>' +
      '<div class="kpi-card amber"><div class="kpi-label">kWh This Month</div><div class="kpi-value">' + Math.round(kwhSum) + '</div><div class="kpi-sub">' + e(curSet ? curSet.bill_month : "-") + '</div></div>' +
      '<div class="kpi-card blue"><div class="kpi-label">Billed (USD)</div><div class="kpi-value">' + money(billed) + '</div><div class="kpi-sub">' + (curSet ? lbp(billed, curSet.lbp_rate) : "") + '</div></div>' +
      '<div class="kpi-card green"><div class="kpi-label">Collected (USD)</div><div class="kpi-value">' + money(collected) + '</div><div class="kpi-sub">Cash + Whish</div></div>' +
      '<div class="kpi-card red"><div class="kpi-label">Outstanding Debt</div><div class="kpi-value">' + money(outstanding) + '</div><div class="kpi-sub">Non-carried bills</div></div>' +
    '</div>' +
    '<div class="card mb-3"><div class="flex-between mb-1"><strong>Monthly Reading Progress</strong><span>' + readCnt + ' / ' + subs.length + ' subscribers read (' + pct + '%)</span></div><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>' +
    '<div class="card mb-3"><div class="card-header"><h3 class="card-title">12-Month Billed vs Collected (USD)</h3><span class="badge badge-info">Canvas Chart (Offline)</span></div><div class="chart-box"><canvas id="owner-chart"></canvas><div class="chart-tooltip" id="owner-chart-tip"></div></div></div>' +
    '<div class="card"><div class="card-header"><h3 class="card-title">Recent Payments</h3></div><div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Subscriber</th><th>Amount</th><th>Method</th><th>By</th><th>Date</th></tr></thead><tbody>' + recentPays + '</tbody></table></div></div>';
}

function renderOwnerMonthly(owner) {
  var rows = AL.state.monthly_settings.filter(function (s) { return s.owner_id === owner.id; })
    .sort(function (a, b) { return a.bill_month < b.bill_month ? 1 : -1; })
    .map(function (s, idx) {
      return '<tr><td class="mono"><strong>' + e(s.bill_month) + '</strong> ' + (idx === 0 ? '<span class="badge badge-paid">Open</span>' : '') + '</td>' +
        '<td>$' + Number(s.kwh_price).toFixed(4) + '/kWh</td><td>' + Number(s.lbp_rate).toLocaleString() + ' LBP</td></tr>';
    }).join("");
  return '<div class="dash-topbar"><h1>Monthly Settings</h1></div>' +
    specNote("BILLING CYCLE", "Latest monthly_settings row = current open month. All new readings & bills attach directly to its setting_id.") +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Open New Billing Month</h3>' +
        '<form onsubmit="return AL.addMonthlySetting(event,' + owner.id + ')">' +
          '<div class="form-group"><label>Bill Month (YYYY-MM)</label><input class="input mono" name="bill_month" required value="2027-01" pattern="\\d{4}-\\d{2}"></div>' +
          '<div class="form-group"><label>kWh Price (USD)</label><input class="input" name="kwh_price" type="number" step="0.01" required value="0.78"></div>' +
          '<div class="form-group"><label>USD → LBP Exchange Rate</label><input class="input" name="lbp_rate" type="number" step="100" required value="89500"></div>' +
          '<button class="btn btn-amber" type="submit">Create Month Settings</button></form></div>' +
      '<div class="card"><h3 class="card-title mb-2">Rate History</h3><div class="table-wrap" style="max-height:360px"><table><thead><tr><th>Month</th><th>kWh Price</th><th>LBP Rate</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '</div>';
}

AL.addMonthlySetting = function (ev, ownerId) {
  ev.preventDefault();
  var f = ev.target;
  var bm = f.bill_month.value.trim();
  var exists = AL.state.monthly_settings.filter(function (s) { return s.owner_id === ownerId && s.bill_month === bm; })[0];
  if (exists) { toast("Month " + bm + " already exists.", "err"); return false; }
  AL.state.monthly_settings.push({
    id: AL.state.counters.setting++, owner_id: ownerId, bill_month: bm,
    kwh_price: Number(f.kwh_price.value), lbp_rate: parseInt(f.lbp_rate.value, 10)
  });
  AL.saveState(AL.state);
  toast("Opened billing month " + bm + "! Collector readings now attach to it.", "ok");
  render();
  return false;
};

function renderOwnerPlans(owner) {
  var rows = AL.state.plans.filter(function (p) { return p.owner_id === owner.id; }).map(function (p) {
    return '<tr><td><strong>' + p.amperage + 'A</strong></td><td>' + money(p.monthly_fee) + '/month</td><td>' + (p.amperage * 220) + 'W max</td><td>' + statusBadge(p.is_active ? "active" : "inactive") + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Amperage Plans</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Amperage</th><th>Fixed Fee</th><th>Breaker Limit (220V)</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderOwnerNeighborhoods(owner) {
  var rows = AL.state.neighborhoods.filter(function (n) { return n.owner_id === owner.id; }).map(function (n) {
    var cnt = AL.state.subscribers.filter(function (s) { return s.neighborhood_id === n.id; }).length;
    return '<tr><td><strong>' + e(n.name) + '</strong></td><td>' + cnt + ' subscribers</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Neighborhoods</h1></div>' +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Add Neighborhood</h3><form onsubmit="return AL.addNeighborhood(event,' + owner.id + ')"><div class="form-group"><label>Area Name</label><input class="input" name="name" required placeholder="e.g., Verdun"></div><button class="btn btn-amber" type="submit">+ Add</button></form></div>' +
      '<div class="card"><div class="table-wrap"><table><thead><tr><th>Neighborhood</th><th>Subscribers</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '</div>';
}

AL.addNeighborhood = function (ev, ownerId) {
  ev.preventDefault();
  var name = ev.target.name.value.trim();
  if (!name) return false;
  AL.state.neighborhoods.push({ id: AL.state.counters.neighborhood++, owner_id: ownerId, name: name });
  AL.saveState(AL.state);
  toast("Neighborhood added: " + name, "ok");
  render();
  return false;
};

function renderOwnerCollectors(owner) {
  var rows = AL.state.collectors.filter(function (c) { return c.owner_id === owner.id; }).map(function (c) {
    var collected = 0;
    AL.state.payments.forEach(function (p) { if (p.collector_id === c.id) collected += Number(p.amount_usd); });
    return '<tr><td><strong>' + e(c.full_name) + '</strong></td><td class="mono">' + e(c.phone) + '</td><td>' + money(collected) + '</td><td>' + statusBadge(c.is_active ? "active" : "inactive") + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Collectors</h1></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Login Phone</th><th>Total Collected</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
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
    return '<tr><td class="mono"><strong>' + e(s.sub_code) + '</strong></td><td>' + e(s.full_name) + '<br><span class="muted" style="font-size:11.5px">' + e(s.phone) + '</span></td>' +
      '<td>' + e(nb ? nb.name : "-") + '</td><td>' + (pl ? pl.amperage + 'A' : '-') + '</td><td class="mono">' + e(s.meter_number) + '</td>' +
      '<td>' + (b ? money(b.remaining) + ' ' + statusBadge(b.status) : '-') + '</td>' +
      '<td><button class="btn btn-sm" onclick="AL.openSubHistoryModal(' + s.id + ')">12M History</button></td></tr>';
  }).join("");

  return '<div class="dash-topbar"><h1>Subscribers (' + list.length + ')</h1></div>' +
    '<div class="card"><div class="toolbar">' +
      '<input class="input" placeholder="Search name, code, phone..." value="' + e(AL.temp.subSearch) + '" oninput="AL.temp.subSearch=this.value;AL.render()">' +
      '<select class="select" onchange="AL.temp.subNeighborhood=this.value;AL.render()"><option value="">All Neighborhoods</option>' +
        nbs.map(function (n) { return '<option value="' + n.id + '" ' + (String(nbF) === String(n.id) ? "selected" : "") + '>' + e(n.name) + '</option>'; }).join("") +
      '</select></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Code</th><th>Name / Phone</th><th>Neighborhood</th><th>Plan</th><th>Meter</th><th>Latest Bill</th><th>Action</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

AL.openSubHistoryModal = function (subId) {
  var sub = byId(AL.state.subscribers, subId);
  if (!sub) return;
  var rows = AL.state.bills.filter(function (b) { return b.subscriber_id === sub.id; }).slice(-12).reverse().map(function (b) {
    var st = byId(AL.state.monthly_settings, b.setting_id);
    return '<tr><td class="mono">' + e(st ? st.bill_month : "-") + '</td><td>' + b.kwh_used + ' kWh</td><td>' + money(b.total_due) + '</td><td>' + money(b.amount_paid) + '</td><td>' + statusBadge(b.status) + '</td></tr>';
  }).join("");
  openModal('<div class="flex-between mb-2"><h2 style="margin:0">' + e(sub.sub_code) + ' — ' + e(sub.full_name) + '</h2><button class="btn btn-sm" onclick="AL.closeModal()">Close</button></div>' +
    '<p class="muted">' + e(sub.street) + ', ' + e(sub.building) + ', Fl ' + e(sub.floor) + ' · Meter: <code>' + e(sub.meter_number) + '</code></p>' +
    '<div class="table-wrap"><table><thead><tr><th>Month</th><th>kWh</th><th>Total Due</th><th>Paid</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>', true);
};

function renderOwnerReadings(owner) {
  var curSet = latestSetting(owner.id);
  if (!curSet) return '<div class="alert alert-warn">No monthly settings yet.</div>';
  var rows = AL.state.readings.filter(function (r) {
    var s = byId(AL.state.subscribers, r.subscriber_id);
    return s && s.owner_id === owner.id && r.setting_id === curSet.id;
  }).map(function (r) {
    var sub = byId(AL.state.subscribers, r.subscriber_id);
    var bill = billForReading(r.id);
    var col = r.collector_id ? byId(AL.state.collectors, r.collector_id) : null;
    var hasPay = bill && Number(bill.amount_paid) > 0;
    return '<tr><td class="mono">' + e(sub.sub_code) + '</td><td>' + e(sub.full_name) + '</td><td>' + r.previous_reading + '</td><td><strong>' + r.current_reading + '</strong></td>' +
      '<td>' + r.kwh_used + ' kWh ' + (r.is_flagged ? '<span class="badge badge-flagged">⚠ Flagged</span>' : '') + '</td>' +
      '<td>' + e(col ? col.full_name : "Owner") + '</td>' +
      '<td>' + (bill ? money(bill.total_due) + ' ' + statusBadge(bill.status) : '-') + '</td>' +
      '<td>' + (hasPay ? '<span class="muted" style="font-size:11.5px">Locked (has payment)</span>' : '<button class="btn btn-sm btn-amber" onclick="AL.openCorrectReading(' + r.id + ')">Correct</button>') + '</td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Readings — ' + e(curSet.bill_month) + '</h1></div>' +
    specNote("CORRECTION RULE", "owner/readings.php allows editing a reading ONLY if its linked bill has zero payments (prevents mismatched receipts).") +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Code</th><th>Subscriber</th><th>Prev</th><th>Curr</th><th>kWh Used</th><th>Entered By</th><th>Bill</th><th>Action</th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="muted">No readings yet for this month.</td></tr>') + '</tbody></table></div></div>';
}

AL.openCorrectReading = function (readingId) {
  var r = byId(AL.state.readings, readingId);
  var sub = byId(AL.state.subscribers, r.subscriber_id);
  openModal('<h2 style="margin-top:0">Correct Reading — ' + e(sub.full_name) + '</h2>' +
    '<p class="muted">Previous reading: <strong>' + r.previous_reading + '</strong> · Current saved: <strong>' + r.current_reading + '</strong></p>' +
    '<form onsubmit="return AL.submitCorrectReading(event,' + r.id + ')">' +
      '<div class="form-group"><label>Corrected Current Reading</label><input class="input" name="current_reading" type="number" step="0.01" min="' + r.previous_reading + '" required value="' + r.current_reading + '"></div>' +
      '<div class="flex" style="justify-content:flex-end"><button type="button" class="btn" onclick="AL.closeModal()">Cancel</button><button type="submit" class="btn btn-amber">Save &amp; Recalculate Bill</button></div></form>');
};

AL.submitCorrectReading = function (ev, readingId) {
  ev.preventDefault();
  var res = correctMeterReading(readingId, ev.target.current_reading.value);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Reading corrected & bill recalculated: " + money(res.bill.total_due), "ok");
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
    return '<tr><td class="mono">' + e(st.bill_month) + '</td><td>' + e(sub.sub_code) + ' · ' + e(sub.full_name) + '</td><td>' + b.kwh_used + '</td>' +
      '<td>' + money(b.plan_fee) + '</td><td>' + money(b.consumption_amount) + '</td><td>' + money(b.previous_balance) + '</td>' +
      '<td><strong>' + money(b.total_due) + '</strong></td><td>' + money(b.amount_paid) + '</td><td>' + money(b.remaining) + '</td><td>' + statusBadge(b.status) + '</td></tr>';
  }).join("");

  return '<div class="dash-topbar"><h1>Bills</h1></div>' +
    '<div class="card"><div class="toolbar">' +
      '<select class="select" onchange="AL.temp.billMonth=this.value;AL.render()"><option value="">All Months</option>' + mList.map(function (m) { return '<option value="' + m.bill_month + '" ' + (AL.temp.billMonth === m.bill_month ? "selected" : "") + '>' + m.bill_month + '</option>'; }).join("") + '</select>' +
      '<select class="select" onchange="AL.temp.billStatus=this.value;AL.render()"><option value="">All Statuses</option>' + ["unpaid", "partial", "paid", "carried"].map(function (s) { return '<option value="' + s + '" ' + (AL.temp.billStatus === s ? "selected" : "") + '>' + e(t(s)) + '</option>'; }).join("") + '</select>' +
    '</div><div class="table-wrap"><table><thead><tr><th>Month</th><th>Subscriber</th><th>kWh</th><th>Plan</th><th>Cons.</th><th>Prev Bal</th><th>Total</th><th>Paid</th><th>Remaining</th><th>Status</th></tr></thead><tbody>' + (rows || '<tr><td colspan="10" class="muted">No matching bills.</td></tr>') + '</tbody></table></div></div>';
}

function renderOwnerRecordPay(owner) {
  var unpaidBills = AL.state.bills.filter(function (b) {
    var sub = byId(AL.state.subscribers, b.subscriber_id);
    return sub && sub.owner_id === owner.id && (b.status === "unpaid" || b.status === "partial");
  });
  return '<div class="dash-topbar"><h1>Record Office Payment</h1></div>' +
    specNote("OFFICE PAYMENT", "Saves payments.collector_id = NULL so receipts and reports clearly mark it as 'Office'.") +
    '<div class="card" style="max-width:540px">' +
      '<form onsubmit="return AL.submitOfficePayment(event)">' +
        '<div class="form-group"><label>Subscriber Open Bill</label><select class="select" name="bill_id" required>' +
          unpaidBills.map(function (b) {
            var sub = byId(AL.state.subscribers, b.subscriber_id);
            var st = byId(AL.state.monthly_settings, b.setting_id);
            return '<option value="' + b.id + '">' + e(sub.sub_code) + ' — ' + e(sub.full_name) + ' (' + e(st.bill_month) + ') — Due: ' + money(b.remaining) + '</option>';
          }).join("") +
        '</select></div>' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Amount (USD)</label><input class="input" name="amount" type="number" step="0.01" min="0.01" required placeholder="e.g., 50"></div>' +
          '<div class="form-group"><label>Method</label><select class="select" name="method"><option value="cash">Cash</option><option value="whish">Whish Money</option></select></div>' +
        '</div>' +
        '<button class="btn btn-success btn-lg" type="submit">Save Office Payment</button>' +
      '</form></div>';
}

AL.submitOfficePayment = function (ev) {
  ev.preventDefault();
  var res = recordPayment(Number(ev.target.bill_id.value), ev.target.amount.value, ev.target.method.value, null);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Office payment recorded! Receipt: " + res.payment.receipt_no, "ok");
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
    return '<tr><td class="mono">' + e(p.receipt_no) + '</td><td>' + e(sub.sub_code) + ' · ' + e(sub.full_name) + '</td><td><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td>' + lbp(p.amount_usd, p.lbp_rate) + '</td><td><span class="badge ' + (p.method === "whish" ? "badge-info" : "badge-paid") + '">' + e(t(p.method)) + '</span></td>' +
      '<td>' + e(col ? col.full_name : t("office")) + '</td><td class="muted">' + e(p.paid_at) + '</td>' +
      '<td><button class="btn btn-sm" onclick="AL.openReceiptModal(' + p.id + ')">Receipt</button></td></tr>';
  }).join("");
  return '<div class="dash-topbar"><h1>Payments</h1></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Subscriber</th><th>USD</th><th>LBP</th><th>Method</th><th>By</th><th>Date</th><th>Print</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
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

  var colRows = Object.keys(byCol).map(function (k) { return '<tr><td>' + e(k) + '</td><td><strong>' + money(byCol[k]) + '</strong></td></tr>'; }).join("");
  var debtRows = debtors.map(function (d) { return '<tr><td class="mono">' + e(d.sub.sub_code) + '</td><td>' + e(d.sub.full_name) + '</td><td>' + e(d.month) + '</td><td><strong>' + money(d.bill.remaining) + '</strong></td><td>' + statusBadge(d.bill.status) + '</td></tr>'; }).join("");

  return '<div class="dash-topbar"><h1>Reports &amp; CSV Export</h1>' +
      '<div class="flex flex-wrap no-print">' +
        '<select class="select" style="width:auto" onchange="AL.temp.reportMonth=this.value;AL.render()">' + mList.map(function (x) { return '<option value="' + x.bill_month + '" ' + (m === x.bill_month ? "selected" : "") + '>' + x.bill_month + '</option>'; }).join("") + '</select>' +
        '<button class="btn" onclick="window.print()">🖨️ Print Report</button>' +
      '</div></div>' +
    '<div class="card mb-3"><h3 class="card-title mb-2">Download Excel-Ready CSV (UTF-8 BOM)</h3>' +
      '<div class="flex flex-wrap">' +
        '<button class="btn btn-amber btn-sm" onclick="AL.exportOwnerCsv(\'subscribers\')">⬇ Subscribers CSV</button>' +
        '<button class="btn btn-amber btn-sm" onclick="AL.exportOwnerCsv(\'bills\')">⬇ Month Bills CSV</button>' +
        '<button class="btn btn-amber btn-sm" onclick="AL.exportOwnerCsv(\'payments\')">⬇ Month Payments CSV</button>' +
        '<button class="btn btn-outline-danger btn-sm" onclick="AL.exportOwnerCsv(\'debtors\')">⬇ Debtors CSV</button>' +
      '</div></div>' +
    '<div class="kpi-grid">' +
      '<div class="kpi-card blue"><div class="kpi-label">Billed (' + e(m) + ')</div><div class="kpi-value">' + money(billed) + '</div></div>' +
      '<div class="kpi-card green"><div class="kpi-label">Cash Collected</div><div class="kpi-value">' + money(cash) + '</div></div>' +
      '<div class="kpi-card amber"><div class="kpi-label">Whish Collected</div><div class="kpi-value">' + money(whish) + '</div></div>' +
      '<div class="kpi-card red"><div class="kpi-label">Total Collected</div><div class="kpi-value">' + money(cash + whish) + '</div></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title mb-2">Collected by Collector</h3><div class="table-wrap"><table><thead><tr><th>Collector</th><th>Total USD</th></tr></thead><tbody>' + (colRows || '<tr><td colspan="2" class="muted">No payments this month.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card"><h3 class="card-title mb-2">Debtors List (' + debtors.length + ')</h3><div class="table-wrap"><table><thead><tr><th>Code</th><th>Subscriber</th><th>Month</th><th>Remaining</th><th>Status</th></tr></thead><tbody>' + (debtRows || '<tr><td colspan="5" class="muted">No open debts!</td></tr>') + '</tbody></table></div></div>' +
    '</div>';
}

function renderOwnerProfile(owner) {
  return '<div class="dash-topbar"><h1>Business Profile &amp; Printer</h1></div>' +
    '<div class="card" style="max-width:540px"><form onsubmit="return AL.saveOwnerProfile(event,' + owner.id + ')">' +
      '<div class="form-group"><label>Business Name</label><input class="input" name="business_name" required value="' + e(owner.business_name) + '"></div>' +
      '<div class="form-group"><label>Contact Phone (shown on receipts)</label><input class="input" name="phone" required value="' + e(owner.phone) + '"></div>' +
      '<div class="form-group"><label>Thermal Receipt Paper Width</label><select class="select" name="receipt_width">' +
        '<option value="58" ' + (owner.receipt_width === "58" ? "selected" : "") + '>58mm Portable Bluetooth</option>' +
        '<option value="80" ' + (owner.receipt_width === "80" ? "selected" : "") + '>80mm Standard Thermal</option></select></div>' +
      '<button class="btn btn-amber" type="submit">Save Profile</button></form></div>';
}

AL.saveOwnerProfile = function (ev, ownerId) {
  ev.preventDefault();
  var o = byId(AL.state.owners, ownerId);
  o.business_name = ev.target.business_name.value.trim();
  o.phone = ev.target.phone.value.trim();
  o.receipt_width = ev.target.receipt_width.value;
  AL.saveState(AL.state);
  toast("Saved! Thermal receipts now format for " + o.receipt_width + "mm paper.", "ok");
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
    ? '<span class="badge badge-info">' + e(t("ai_badge_ai")) + ' (' + e(plan.model || "gemini-flash-latest") + ')</span>'
    : '<span class="badge badge-carried">' + e(t("ai_badge_fb")) + '</span>';

  var warnHtml = (r.warnings || []).map(function (w) { return '<div class="alert alert-danger">⚠️ ' + e(w) + '</div>'; }).join("");
  var schedRows = (r.schedule || []).map(function (s) {
    return '<tr><td class="mono"><strong>' + e(s.start) + ' – ' + e(s.end) + '</strong></td><td><span class="badge ' + (s.source === "edl" ? "badge-paid" : (s.source === "generator" ? "badge-amber" : "badge-carried")) + '">' + e(t("tl_" + s.source)) + '</span></td>' +
      '<td>' + e(s.generator || "-") + '</td><td>' + (s.source === "generator" ? (s.load_percent + "%") : "-") + '</td><td>' + e(s.note || "") + '</td></tr>';
  }).join("");
  var advHtml = (r.advice || []).map(function (a) { return '<li>' + e(a) + '</li>'; }).join("");

  return '<div class="card mt-3">' +
    '<div class="card-header"><h3 class="card-title">Operating Plan #' + plan.id + '</h3>' + badge + '</div>' +
    '<div class="kpi-grid">' +
      '<div class="kpi-card amber"><div class="kpi-label">Gen Hours / Day</div><div class="kpi-value">' + c.gen_hours_total + 'h</div><div class="kpi-sub">Day ' + c.gen_hours_day + 'h · Night ' + c.gen_hours_night + 'h</div></div>' +
      '<div class="kpi-card blue"><div class="kpi-label">Diesel / Day</div><div class="kpi-value">' + c.fuel_liters_day + ' L</div><div class="kpi-sub">' + money(c.fuel_cost_day) + '/day · ' + c.fuel_days_left + 'd stock</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Oil Due In</div><div class="kpi-value">' + c.oil_due_in_days + 'd</div><div class="kpi-sub">' + money(c.oil_cost_day) + '/day reserve</div></div>' +
      '<div class="kpi-card green"><div class="kpi-label">Est. Profit / Day</div><div class="kpi-value">' + money(c.profit_day) + '</div><div class="kpi-sub">' + money(c.profit_month) + ' / month</div></div>' +
    '</div>' +
    warnHtml +
    '<p><strong>Summary:</strong> ' + e(r.summary) + '</p>' +
    renderTimelineStrip(c.slots) +
    '<div class="table-wrap mt-2"><table><thead><tr><th>Window</th><th>Source</th><th>Generator</th><th>Load</th><th>Note</th></tr></thead><tbody>' + schedRows + '</tbody></table></div>' +
    '<h4 class="mt-3 mb-1">Advice &amp; Efficiency Tips</h4><ul style="margin:0;padding-inline-start:20px">' + advHtml + '</ul>' +
    '<div class="muted mt-2" style="font-size:11.5px">ℹ️ ' + e(t("ai_disclaimer")) + '</div></div>';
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
    return '<tr><td class="muted">' + e(p.created_at) + '</td><td>' + (p.source === "ai" ? '<span class="badge badge-info">AI ✨</span>' : '<span class="badge badge-carried">Offline</span>') + '</td>' +
      '<td>' + p.calc_json.gen_hours_total + 'h / ' + p.calc_json.fuel_liters_day + 'L</td><td><strong>' + money(p.calc_json.profit_day) + '/day</strong></td>' +
      '<td><button class="btn btn-sm" onclick="AL.openPlanModal(' + p.id + ')">View</button></td></tr>';
  }).join("");

  return '' +
    '<div class="dash-topbar"><div><h1>✨ Generator AI Planner</h1><div class="muted">Hybrid Gemini API + PHP Fuel/Oil Math · Daily quota: <strong>' + usedToday + ' / ' + AL.AI_DAILY_LIMIT + '</strong></div></div>' +
      '<div class="flex"><label class="muted" style="font-size:12px">Simulate:</label><select class="select" style="width:auto;padding:5px 8px" onchange="AL.state.ui.aiSimulateMode=this.value;AL.saveState(AL.state)">' +
        '<option value="ai" ' + (AL.state.ui.aiSimulateMode === "ai" ? "selected" : "") + '>Gemini AI (Online)</option>' +
        '<option value="fallback" ' + (AL.state.ui.aiSimulateMode === "fallback" ? "selected" : "") + '>Offline Fallback</option></select></div></div>' +
    specNote("HYBRID AI", "PHP computes real liters, kW load %, oil cost & profit (never hallucinated). Only anonymized numbers go to Gemini. Toggle 'Offline Fallback' to demo zero-internet safety.") +
    '<div class="card"><h3 class="card-title mb-2">Generator &amp; Fuel Parameters</h3>' +
      '<form onsubmit="return AL.generateOwnerAiPlan(event,' + owner.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Fuel Price ($/L)</label><input class="input" name="fuel_price" type="number" step="0.01" required value="' + e(inp.fuel_price_per_liter) + '"></div>' +
          '<div class="form-group"><label>Fuel Available (Liters)</label><input class="input" name="fuel_liters" type="number" required value="' + e(inp.fuel_liters_available) + '"></div>' +
          '<div class="form-group"><label>Generators kVA (comma-sep)</label><input class="input mono" name="generators" required value="' + e((inp.generators || [150, 80]).join(", ")) + '"></div>' +
          '<div class="form-group"><label>Supply Mode</label><select class="select" name="supply_mode"><option value="rationing" ' + (inp.supply_mode === "rationing" ? "selected" : "") + '>Rationing (taqnin)</option><option value="full_24" ' + (inp.supply_mode === "full_24" ? "selected" : "") + '>Full 24h Supply</option></select></div>' +
          '<div class="form-group"><label>Target Supply Hours (if rationing)</label><input class="input" name="target_hours" type="number" min="8" max="24" value="' + e(inp.target_supply_hours || 20) + '"></div>' +
          '<div class="form-group"><label>EDL Window 1 (Start–End)</label><div class="flex"><input class="input" name="edl_s1" type="time" value="' + e(inp.edl_start_1) + '"><input class="input" name="edl_e1" type="time" value="' + e(inp.edl_end_1) + '"></div></div>' +
          '<div class="form-group"><label>EDL Window 2 (Start–End)</label><div class="flex"><input class="input" name="edl_s2" type="time" value="' + e(inp.edl_start_2) + '"><input class="input" name="edl_e2" type="time" value="' + e(inp.edl_end_2) + '"></div></div>' +
          '<div class="form-group"><label>Hours Since Oil Change</label><input class="input" name="oil_since" type="number" value="' + e(inp.hours_since_oil_change || 0) + '"></div>' +
          '<div class="form-group"><label>Oil Interval (hrs)</label><input class="input" name="oil_int" type="number" value="' + e(inp.oil_interval_hours || 250) + '"></div>' +
          '<div class="form-group"><label>Oil Change Cost ($)</label><input class="input" name="oil_cost" type="number" step="1" value="' + e(inp.oil_change_cost || 95) + '"></div>' +
        '</div>' +
        '<button class="btn btn-amber btn-lg" type="submit">✨ ' + e(t("ai_generate_owner")) + '</button>' +
      '</form></div>' +
    (last ? renderOwnerPlanResultCard(last) : '') +
    '<div class="card mt-3"><h3 class="card-title mb-2">' + e(t("ai_history")) + '</h3><div class="table-wrap"><table><thead><tr><th>Created</th><th>Source</th><th>Hours / Diesel</th><th>Profit/Day</th><th>Open</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>';
}

AL.generateOwnerAiPlan = function (ev, ownerId) {
  ev.preventDefault();
  if (ownerDailyPlanCount(ownerId) >= AL.AI_DAILY_LIMIT) {
    toast("Daily limit reached (" + AL.AI_DAILY_LIMIT + " plans). Try again tomorrow or click Reset Demo.", "err");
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
  toast(mode === "ai" ? "AI operating plan generated & saved!" : "Offline fallback plan generated & saved!", "ok");
  render();
  return false;
};

AL.openPlanModal = function (planId) {
  var p = byId(AL.state.ai_plans, planId);
  if (!p) return;
  var html = p.plan_type === "owner" ? renderOwnerPlanResultCard(p) : renderHomePlanResultCard(p);
  openModal('<div class="flex-between mb-1"><strong>Saved Plan #' + p.id + ' (' + e(p.created_at) + ')</strong><button class="btn btn-sm" onclick="AL.closeModal()">Close</button></div>' + html, true);
};

// -------------------- VIEW 4: COLLECTOR MOBILE APP (/collector) --------------------
function renderCollectorLogin() {
  var err = AL.temp.loginErrors.collector;
  return '' +
    '<div class="phone-body" style="display:flex;flex-direction:column;justify-content:center">' +
      '<div class="card">' +
        '<div class="login-brand"><span class="brand-bolt">⚡</span><div><h3 style="margin:0">Collector App</h3><div class="muted mono" style="font-size:11px">/collector/login.php</div></div></div>' +
        (err ? '<div class="alert alert-danger">⚠️ ' + e(err) + '</div>' : '') +
        '<form onsubmit="return AL.loginCollector(event)">' +
          '<div class="form-group"><label>Phone Number</label><input class="input" name="phone" required value="70123456"></div>' +
          '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Collector@123"></div>' +
          '<button class="btn btn-success btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
        '</form>' +
        '<div class="demo-creds"><strong>Try:</strong><br>' +
          'Rami (Owner 1 Active): <code>70123456</code><br>' +
          'Ali (Owner 3 Inactive): <code>81998877</code> (blocked!)<br>' +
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
      '<div>' + (p !== "list" ? '<button class="btn btn-sm" style="padding:3px 8px;background:rgba(255,255,255,0.15);color:#fff;border:none;margin-inline-end:6px" onclick="AL.state.ui.colPage=\'list\';AL.render()">←</button>' : '') +
        '<strong>' + e(owner.business_name) + '</strong><div style="font-size:10.5px;color:#CBD5E1">📱 ' + e(col.full_name) + '</div></div>' +
      '<button class="btn btn-sm" style="background:transparent;color:#FDE68A;border-color:rgba(255,255,255,0.25);padding:3px 8px" onclick="AL.logoutRole(\'collector\')">Exit</button></div>';
    var content = p === "subscriber" ? renderCollectorSub(col, owner)
      : (p === "receipt" ? renderCollectorReceiptView() : renderCollectorList(col, owner));
    inner = header + '<div class="phone-body">' + content + '</div>';
  }

  return '<div class="collector-stage">' +
    '<div class="flex no-print">' +
      '<button class="btn btn-sm ' + (AL.state.ui.phoneFrame ? "btn-primary" : "") + '" onclick="AL.state.ui.phoneFrame=true;AL.saveState(AL.state);AL.render()">📱 ' + e(t("phone_frame")) + '</button>' +
      '<button class="btn btn-sm ' + (!AL.state.ui.phoneFrame ? "btn-primary" : "") + '" onclick="AL.state.ui.phoneFrame=false;AL.saveState(AL.state);AL.render()">🖥️ ' + e(t("full_screen")) + '</button>' +
    '</div>' +
    '<div class="' + frameCls + '">' +
      '<div class="phone-statusbar"><span>09:41</span><div class="phone-notch"></div><span>5G 🔋</span></div>' +
      inner +
    '</div>' +
    specNote("COLLECTOR APP", "Mobile-first doorstep workflow: search & filter -> enter meter reading (TX auto-bill) -> tick Cash / Whish -> print 58/80mm thermal receipt via RawBT or Bluetooth print service.") +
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
    var right = !rd ? '<span class="badge badge-new">' + e(t("not_read")) + '</span>' : statusBadge(bl ? bl.status : "unpaid");
    return '<button class="sub-card" onclick="AL.openCollectorSub(' + s.id + ')">' +
      '<div class="sub-card-top"><span class="sub-card-name">' + e(s.full_name) + '</span>' + right + '</div>' +
      '<div class="sub-card-meta">' + e(s.sub_code) + ' · ' + e(nb ? nb.name : "") + ' · ' + (pl ? pl.amperage + 'A' : '') + ' · ' + e(s.phone) + '</div>' +
      (bl ? '<div class="flex-between mt-1" style="font-size:12.5px"><span>' + bl.kwh_used + ' kWh</span><strong>' + (bl.remaining > 0 ? "Due " + money(bl.remaining) : "Paid " + money(bl.total_due)) + '</strong></div>' : '') +
    '</button>';
  }).join("");

  return '' +
    '<div class="phone-kpi-strip">' +
      '<div class="phone-kpi"><div class="val">' + e(curSet ? curSet.bill_month.slice(5) + "/26" : "-") + '</div><div class="lbl">Month</div></div>' +
      '<div class="phone-kpi"><div class="val">' + readCnt + '/' + allSubs.length + '</div><div class="lbl">Read</div></div>' +
      '<div class="phone-kpi"><div class="val" style="color:var(--paid)">' + money(colToday) + '</div><div class="lbl">Today</div></div>' +
    '</div>' +
    '<div class="sticky-filters">' +
      '<input class="input mb-1" placeholder="🔍 Name, AL-1007, phone..." value="' + e(AL.temp.colSearch) + '" oninput="AL.temp.colSearch=this.value;AL.render()">' +
      '<select class="select" onchange="AL.temp.colNeighborhood=this.value;AL.render()"><option value="">' + e(t("all_neighborhoods")) + '</option>' +
        nbs.map(function (n) { return '<option value="' + n.id + '" ' + (String(nbF) === String(n.id) ? "selected" : "") + '>' + e(n.name) + '</option>'; }).join("") +
      '</select>' +
      '<div class="chips-row">' +
        ["all", "not_read", "unpaid", "paid"].map(function (c) {
          return '<button class="chip ' + (chip === c ? "active" : "") + '" onclick="AL.temp.colChip=\'' + c + '\';AL.render()">' + e(t(c)) + '</button>';
        }).join("") +
      '</div>' +
    '</div>' +
    (cards || '<div class="muted" style="text-align:center;padding:24px">No subscribers match this filter.</div>');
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
  if (!curSet) return '<div class="alert alert-warn">Owner has not set this month\'s price yet.</div>';

  var rd = readingForSubSetting(sub.id, curSet.id);
  var prevObj = latestReadingForSub(sub.id);
  var prevVal = rd ? rd.previous_reading : (prevObj ? prevObj.current_reading : sub.initial_reading);
  var bill = rd ? billForReading(rd.id) : null;
  var pastPays = bill ? AL.state.payments.filter(function (p) { return p.bill_id === bill.id; }) : [];

  var readingHtml = "";
  if (!rd) {
    readingHtml = '<div class="card mb-2"><h4 style="margin:0 0 8px">1. ' + e(t("enter_reading")) + '</h4>' +
      '<div class="muted mb-1">Previous Reading: <strong>' + prevVal + '</strong> · Rate: ' + money(curSet.kwh_price) + '/kWh</div>' +
      '<form onsubmit="return AL.colSaveReading(event,' + sub.id + ',' + col.id + ')">' +
        '<div class="form-group"><label>New Meter Reading</label><input class="input" name="curr" type="number" step="0.01" required value="' + (prevVal + 130) + '" style="font-size:18px;font-weight:800"></div>' +
        '<button class="btn btn-amber btn-lg btn-block" type="submit">⚡ ' + e(t("save_reading_bill")) + '</button></form></div>';
  } else {
    readingHtml = '<div class="card mb-2"><div class="flex-between"><strong>Reading (' + e(curSet.bill_month) + ')</strong>' + (rd.is_flagged ? '<span class="badge badge-flagged">⚠ Flagged</span>' : '<span class="badge badge-paid">✓ Saved</span>') + '</div>' +
      '<div class="muted mt-1">' + rd.previous_reading + ' → <strong>' + rd.current_reading + '</strong> = <strong>' + rd.kwh_used + ' kWh</strong></div>' +
      '<div class="muted" style="font-size:11px">To fix a reading error, ask the Motor Owner.</div></div>';
  }

  var billHtml = "";
  if (bill) {
    billHtml = '<div class="card mb-2"><div class="flex-between mb-1"><strong>2. Bill Breakdown</strong>' + statusBadge(bill.status) + '</div>' +
      '<div style="font-size:13px">' +
        '<div class="flex-between"><span>Plan Fee (' + (pl ? pl.amperage : "") + 'A)</span><span>' + money(bill.plan_fee) + '</span></div>' +
        '<div class="flex-between"><span>Usage (' + bill.kwh_used + ' × ' + money(bill.kwh_price) + ')</span><span>' + money(bill.consumption_amount) + '</span></div>' +
        '<div class="flex-between"><span>Previous Balance</span><span>' + money(bill.previous_balance) + '</span></div>' +
        '<hr style="border:none;border-top:1px dashed var(--border-strong);margin:7px 0">' +
        '<div class="flex-between"><strong>Total Due</strong><strong>' + money(bill.total_due) + '</strong></div>' +
        '<div class="flex-between muted" style="font-size:11.5px"><span>LBP Equivalent</span><span>' + lbp(bill.total_due, curSet.lbp_rate) + '</span></div>' +
        '<div class="flex-between mt-1"><span>Already Paid</span><span>' + money(bill.amount_paid) + '</span></div>' +
        '<div class="flex-between" style="color:var(--unpaid)"><strong>Remaining</strong><strong>' + money(bill.remaining) + '</strong></div>' +
      '</div></div>';

    if (Number(bill.remaining) > 0) {
      billHtml += '<div class="card mb-2"><h4 style="margin:0 0 8px">3. Collect Payment</h4>' +
        '<form onsubmit="return AL.colSavePayment(event,' + bill.id + ',' + col.id + ')">' +
          '<div class="form-group"><label>Amount Collected (USD)</label><input class="input" name="amount" type="number" step="0.01" min="0.01" max="' + bill.remaining + '" required value="' + bill.remaining + '" style="font-size:18px;font-weight:800"></div>' +
          '<div class="method-grid">' +
            '<div class="method-card ' + (AL.temp.colPayMethod === "cash" ? "selected" : "") + '" onclick="AL.temp.colPayMethod=\'cash\';AL.render()">💵 Cash</div>' +
            '<div class="method-card ' + (AL.temp.colPayMethod === "whish" ? "selected" : "") + '" onclick="AL.temp.colPayMethod=\'whish\';AL.render()">📲 Whish Money</div>' +
          '</div>' +
          '<button class="btn btn-success btn-lg btn-block" type="submit">✓ ' + e(t("record_payment")) + '</button></form></div>';
    }
    if (pastPays.length) {
      billHtml += '<div class="card"><strong>Receipts for This Bill</strong>' + pastPays.map(function (p) {
        return '<div class="flex-between mt-1"><span class="mono" style="font-size:12px">' + e(p.receipt_no) + ' (' + money(p.amount_usd) + ' ' + e(p.method) + ')</span>' +
          '<button class="btn btn-sm btn-amber" onclick="AL.state.ui.colReceiptPayId=' + p.id + ';AL.state.ui.colPage=\'receipt\';AL.render()">Print</button></div>';
      }).join("") + '</div>';
    }
  }

  return '<div class="card mb-2" style="background:var(--navy);color:#fff">' +
      '<div class="flex-between"><strong style="font-size:16px">' + e(sub.full_name) + '</strong><span class="badge badge-amber">' + e(sub.sub_code) + '</span></div>' +
      '<div style="font-size:12px;color:#CBD5E1;margin-top:4px">' + e(nb ? nb.name : "") + ' · ' + e(sub.street) + ', ' + e(sub.building) + ', Fl ' + e(sub.floor) + '</div>' +
      '<div style="font-size:12px;color:#CBD5E1">📞 ' + e(sub.phone) + ' · Meter: ' + e(sub.meter_number) + ' · ' + (pl ? pl.amperage + 'A' : '') + '</div></div>' +
    readingHtml + billHtml;
}

AL.colSaveReading = function (ev, subId, colId) {
  ev.preventDefault();
  var res = recordMeterReading(subId, ev.target.curr.value, colId);
  if (!res.ok) { toast(res.error, "err"); return false; }
  toast("Reading saved & bill auto-generated: " + money(res.bill.total_due) + (res.reading.is_flagged ? " (⚠ Flagged!)" : ""), "ok");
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
  toast("Payment saved! Receipt ready to print.", "ok");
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
    '<div class="rc-center"><div class="rc-title">⚡ ' + e(owner.business_name) + '</div>' +
      '<div>' + e(owner.phone) + ' · ' + e(owner.region) + '</div>' +
      '<div class="rc-bold" style="margin-top:4px">' + e(t("rc_title")) + ' (' + e(owner.receipt_width) + 'mm)</div></div>' +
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
    '<div class="rc-row" style="font-size:10.5px"><span>LBP Rem:</span><span>' + lbp(b.remaining, p.lbp_rate) + '</span></div>' +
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
    (owner ? '<div class="flex no-print"><button class="btn btn-sm ' + (owner.receipt_width === "58" ? "btn-primary" : "") + '" onclick="AL.setOwnerWidth(' + owner.id + ',\'58\')">58mm</button><button class="btn btn-sm ' + (owner.receipt_width === "80" ? "btn-primary" : "") + '" onclick="AL.setOwnerWidth(' + owner.id + ',\'80\')">80mm</button></div>' : '') +
    buildReceiptHtml(AL.state.ui.colReceiptPayId) +
    '<div class="flex flex-wrap no-print" style="justify-content:center">' +
      '<button class="btn btn-amber btn-lg" onclick="AL.printReceipt()">🖨️ ' + e(t("print")) + '</button>' +
      '<button class="btn btn-primary" onclick="AL.toast(\'FPDF receipt_pdf.php downloads this exact thermal receipt as PDF in the PHP build.\',\'info\')">📄 ' + e(t("download_pdf")) + '</button>' +
    '</div></div>';
}

AL.setOwnerWidth = function (ownerId, w) {
  var o = byId(AL.state.owners, ownerId);
  if (o) { o.receipt_width = w; AL.saveState(AL.state); render(); }
};

AL.openReceiptModal = function (payId) {
  openModal('<div class="receipt-stage">' + buildReceiptHtml(payId) +
    '<div class="flex no-print"><button class="btn btn-amber" onclick="AL.printReceipt()">🖨️ ' + e(t("print")) + '</button><button class="btn" onclick="AL.closeModal()">Close</button></div></div>');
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
    '<div class="login-brand"><span class="brand-bolt">⚡</span><div><h2 style="margin:0">Subscriber Portal</h2><div class="muted mono" style="font-size:12px">/customer/login.php</div></div></div>' +
    (err ? '<div class="alert alert-danger">⚠️ ' + e(err) + '</div>' : '') +
    '<form onsubmit="return AL.loginCustomer(event)">' +
      '<div class="form-group"><label>Subscriber Code OR Phone</label><input class="input" name="ident" required value="AL-1001"></div>' +
      '<div class="form-group"><label>Password</label><input class="input" name="password" type="password" required value="Sub@123"></div>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">' + e(t("login")) + '</button>' +
    '</form>' +
    '<div class="demo-creds"><strong>Demo Logins (Password: <code>Sub@123</code>):</strong><br>' +
      'Standard: <code>AL-1001</code> or <code>03112233</code><br>' +
      'Solar Home: <code>AL-1002</code><br>' +
      'Deactivated Owner: <code>AL-1017</code> (blocked!)</div>' +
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
    toast("Welcome, " + sub.full_name, "ok");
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
  var nav = '<nav class="cust-nav">' +
    '<div class="brand-logo"><span class="brand-bolt">⚡</span> ' + e(owner.business_name) + ' <span class="cust-code-pill">' + e(sub.sub_code) + '</span></div>' +
    '<div class="cust-tabs">' +
      custTab("dashboard", "📊 " + t("nav_dashboard"), p) +
      custTab("receipts", "🧾 " + t("nav_receipts"), p) +
      custTab("my_home", "🏡 " + t("nav_my_home"), p) +
      custTab("ai_planner", "✨ " + t("nav_ai_planner"), p) +
      custTab("profile", "👤 " + t("nav_profile"), p) +
      '<button class="cust-tab" onclick="AL.logoutRole(\'customer\')">🚪 ' + e(t("logout")) + '</button>' +
    '</div></nav>';

  var body = p === "receipts" ? renderCustReceipts(sub)
    : (p === "my_home" ? renderCustMyHome(sub)
      : (p === "ai_planner" ? renderCustAiPlanner(sub)
        : (p === "profile" ? renderCustProfile(sub) : renderCustDashboard(sub))));

  return nav + '<main class="cust-main">' + body + '</main>';
}

function custTab(id, label, active) {
  return '<button class="cust-tab ' + (active === id ? "active" : "") + '" onclick="AL.state.ui.custPage=\'' + id + '\';AL.saveState(AL.state);AL.render()">' + e(label) + '</button>';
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
    return '<tr><td class="mono">' + e(ms ? ms.bill_month : "-") + '</td><td>' + (rd ? rd.previous_reading : "-") + ' → ' + (rd ? rd.current_reading : "-") + '</td>' +
      '<td><strong>' + x.kwh_used + ' kWh</strong></td><td>' + money(x.kwh_price) + '</td><td><strong>' + money(x.total_due) + '</strong></td><td>' + money(x.amount_paid) + '</td><td>' + statusBadge(x.status) + '</td></tr>';
  }).join("");

  return '' +
    '<div class="flex-between mb-2"><div><h1 style="margin:0">Hello, ' + e(sub.full_name) + '</h1><div class="muted">' + e(nb ? nb.name : "") + ' · ' + e(sub.street) + ', ' + e(sub.building) + ' · Meter: <code>' + e(sub.meter_number) + '</code></div></div>' +
      '<button class="btn btn-amber" onclick="AL.state.ui.custPage=\'ai_planner\';AL.render()">✨ Plan My Home Usage</button></div>' +
    specNote("CUSTOMER PORTAL", "Strictly scoped to $_SESSION['subscriber_id']. Shows exact USD+LBP breakdown, carried debt, and 12-month consumption & spending history.") +
    '<div class="grid-2 mb-3">' +
      '<div class="card" style="border-top:4px solid var(--amber)"><div class="flex-between mb-1"><h3 class="card-title">' + e(t("current_bill")) + ' (' + e(st ? st.bill_month : "-") + ')</h3>' + (b ? statusBadge(b.status) : "") + '</div>' +
        (b ? '<div style="font-size:28px;font-weight:800">' + money(b.total_due) + '</div><div class="muted mb-2">' + lbp(b.total_due, st.lbp_rate) + '</div>' +
          '<div class="flex-between"><span>Plan Fee (' + (pl ? pl.amperage : "") + 'A)</span><span>' + money(b.plan_fee) + '</span></div>' +
          '<div class="flex-between"><span>Usage (' + b.kwh_used + ' kWh × ' + money(b.kwh_price) + ')</span><span>' + money(b.consumption_amount) + '</span></div>' +
          '<div class="flex-between"><span>Previous Balance</span><span>' + money(b.previous_balance) + '</span></div>' +
          '<div class="flex-between mt-1"><span>Paid</span><strong style="color:var(--paid)">' + money(b.amount_paid) + '</strong></div>' +
          '<div class="flex-between"><span>Remaining</span><strong style="color:var(--unpaid)">' + money(b.remaining) + '</strong></div>'
        : '<div class="muted">No bill generated yet.</div>') +
      '</div>' +
      '<div class="card"><h3 class="card-title mb-2">Subscription Plan</h3>' +
        '<div class="kpi-grid" style="margin-bottom:0">' +
          '<div class="kpi-card amber"><div class="kpi-label">Amperage</div><div class="kpi-value">' + (pl ? pl.amperage + "A" : "-") + '</div><div class="kpi-sub">Max ' + (pl ? pl.amperage * 220 : 0) + 'W</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Base Fee</div><div class="kpi-value">' + money(pl ? pl.monthly_fee : 0) + '</div><div class="kpi-sub">Per month</div></div>' +
        '</div>' +
        '<p class="muted mt-2" style="font-size:12.5px">Subscriber Code: <code>' + e(sub.sub_code) + '</code><br>Phone: <code>' + e(sub.phone) + '</code></p></div>' +
    '</div>' +
    '<div class="card mb-3"><div class="card-header"><h3 class="card-title">' + e(t("history_12m")) + '</h3><span class="badge badge-info">kWh Bars + USD Line</span></div><div class="chart-box"><canvas id="cust-chart"></canvas><div class="chart-tooltip" id="cust-chart-tip"></div></div></div>' +
    '<div class="card"><div class="table-wrap"><table><thead><tr><th>Month</th><th>Readings</th><th>kWh</th><th>Rate</th><th>Total Bill</th><th>Paid</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderCustReceipts(sub) {
  var pays = AL.state.payments.slice().reverse().filter(function (p) {
    var b = byId(AL.state.bills, p.bill_id);
    return b && b.subscriber_id === sub.id;
  });
  var rows = pays.map(function (p) {
    return '<tr><td class="mono">' + e(p.receipt_no) + '</td><td>' + e(p.paid_at) + '</td><td><strong>' + money(p.amount_usd) + '</strong></td>' +
      '<td>' + lbp(p.amount_usd, p.lbp_rate) + '</td><td>' + e(t(p.method)) + '</td>' +
      '<td><button class="btn btn-sm btn-amber" onclick="AL.openReceiptModal(' + p.id + ')">View / Print</button></td></tr>';
  }).join("");
  return '<h1 class="mb-2">' + e(t("nav_receipts")) + '</h1><div class="card"><div class="table-wrap"><table><thead><tr><th>Receipt No</th><th>Date</th><th>USD</th><th>LBP</th><th>Method</th><th>Receipt</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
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
    return '<tr><td><strong>' + e(AL.presetLabel(a.name)) + '</strong></td><td>' + a.watts + 'W</td><td>×' + a.quantity + '</td><td>' + a.hours_per_day + 'h</td><td>' + kwh + ' kWh</td>' +
      '<td>' + (a.is_shiftable ? '<span class="badge badge-paid">Shiftable</span>' : '<span class="badge badge-carried">Fixed</span>') + '</td>' +
      '<td><button class="btn btn-sm btn-outline-danger" onclick="AL.deleteAppliance(' + a.id + ')">Delete</button></td></tr>';
  }).join("");

  return '<div class="flex-between mb-2"><h1 style="margin:0">🏡 ' + e(t("nav_my_home")) + '</h1><button class="btn btn-amber" onclick="AL.state.ui.custPage=\'ai_planner\';AL.render()">✨ ' + e(t("ai_generate_home")) + '</button></div>' +
    specNote("MY HOME DATA", "Saved once in home_profiles (1-1 with subscribers) and home_appliances (1-N). Used by Customer AI Planner.") +
    '<div class="card mb-3"><h3 class="card-title mb-2">EDL Windows, Solar &amp; Budget</h3>' +
      '<form onsubmit="return AL.saveHomeProfile(event,' + sub.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>EDL Hours / Day</label><input class="input" name="edl_hours" type="number" step="0.5" min="0" max="24" value="' + e(hp.edl_hours_per_day) + '"></div>' +
          '<div class="form-group"><label>EDL Window 1</label><div class="flex"><input class="input" name="s1" type="time" value="' + e(hp.edl_start_1) + '"><input class="input" name="e1" type="time" value="' + e(hp.edl_end_1) + '"></div></div>' +
          '<div class="form-group"><label>EDL Window 2</label><div class="flex"><input class="input" name="s2" type="time" value="' + e(hp.edl_start_2) + '"><input class="input" name="e2" type="time" value="' + e(hp.edl_end_2) + '"></div></div>' +
          '<div class="form-group"><label>Has Solar System?</label><select class="select" name="has_solar"><option value="0" ' + (!hp.has_solar ? "selected" : "") + '>No</option><option value="1" ' + (hp.has_solar ? "selected" : "") + '>Yes</option></select></div>' +
          '<div class="form-group"><label>Solar Panels (kW)</label><input class="input" name="solar_kw" type="number" step="0.5" value="' + e(hp.solar_kw) + '"></div>' +
          '<div class="form-group"><label>Battery Storage (kWh)</label><input class="input" name="battery_kwh" type="number" step="0.5" value="' + e(hp.battery_kwh) + '"></div>' +
          '<div class="form-group"><label>Target Monthly Budget ($)</label><input class="input" name="budget" type="number" step="1" value="' + e(hp.target_budget || "") + '"></div>' +
        '</div>' +
        '<button class="btn btn-primary" type="submit">Save Home Profile</button></form></div>' +
    '<div class="card mb-3"><h3 class="card-title mb-2">Add Appliance (17 Presets)</h3>' +
      '<form onsubmit="return AL.addAppliance(event,' + sub.id + ')">' +
        '<div class="form-grid">' +
          '<div class="form-group"><label>Preset Appliance</label><select class="select" id="ap-preset" name="preset" onchange="AL.prefillPreset(this.value)">' +
            AL.APPLIANCE_PRESETS.map(function (pr) { return '<option value="' + pr.key + '">' + e(AL.presetLabel(pr.key)) + ' (' + pr.watts + 'W)</option>'; }).join("") +
            '<option value="custom">Custom Appliance...</option></select></div>' +
          '<div class="form-group"><label>Custom Name (optional)</label><input class="input" id="ap-custom" name="custom_name" placeholder="Only if Custom"></div>' +
          '<div class="form-group"><label>Watts</label><input class="input" id="ap-watts" name="watts" type="number" required value="150"></div>' +
          '<div class="form-group"><label>Quantity</label><input class="input" name="qty" type="number" min="1" required value="1"></div>' +
          '<div class="form-group"><label>Hours / Day</label><input class="input" name="hours" type="number" step="0.5" min="0.5" max="24" required value="2"></div>' +
          '<div class="form-group"><label>Shiftable to EDL/Solar?</label><select class="select" id="ap-shift" name="shift"><option value="0">No (Fixed)</option><option value="1">Yes (Shiftable)</option></select></div>' +
        '</div>' +
        '<button class="btn btn-amber" type="submit">+ Add Appliance</button></form></div>' +
    '<div class="card"><h3 class="card-title mb-2">My Appliances (' + apps.length + ')</h3><div class="table-wrap"><table><thead><tr><th>Appliance</th><th>Watts</th><th>Qty</th><th>Hours/Day</th><th>kWh/Day</th><th>Type</th><th>Action</th></tr></thead><tbody>' + appRows + '</tbody></table></div></div>';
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
  toast("Home profile saved!", "ok");
  render();
  return false;
};

AL.addAppliance = function (ev, subId) {
  ev.preventDefault();
  var f = ev.target;
  var key = f.preset.value;
  var pr = AL.findPreset(key);
  var name = key === "custom" ? (f.custom_name.value.trim() || "Custom Tool") : key;
  AL.state.home_appliances.push({
    id: AL.state.counters.home_appliance++, subscriber_id: subId, name: name,
    watts: Number(f.watts.value), quantity: Number(f.qty.value),
    hours_per_day: Number(f.hours.value), duty_cycle: pr ? pr.duty_cycle : 1.0,
    is_shiftable: Number(f.shift.value)
  });
  AL.saveState(AL.state);
  toast("Appliance added to My Home!", "ok");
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
    ? '<span class="badge badge-info">' + e(t("ai_badge_ai")) + ' (' + e(plan.model || "gemini-flash-latest") + ')</span>'
    : '<span class="badge badge-carried">' + e(t("ai_badge_fb")) + '</span>';

  var warnHtml = (r.warnings || []).map(function (w) { return '<div class="alert alert-danger">⚠️ ' + e(w) + '</div>'; }).join("");
  var schedRows = (r.schedule || []).map(function (s) {
    var bCls = s.source === "edl" ? "badge-paid" : (s.source === "solar" ? "badge-amber" : (s.source === "any" ? "badge-info" : "badge-unpaid"));
    return '<tr><td><strong>' + e(s.appliance) + '</strong></td><td><span class="badge ' + bCls + '">' + e(t("tl_" + s.source)) + '</span></td>' +
      '<td class="mono">' + e(s.time_window) + '</td><td>' + s.hours + 'h</td><td>' + e(s.tip || "") + '</td></tr>';
  }).join("");
  var tipsHtml = (r.tips || []).map(function (x) { return '<li>' + e(x) + '</li>'; }).join("");

  return '<div class="card mt-3"><div class="card-header"><h3 class="card-title">Smart Home Plan #' + plan.id + '</h3>' + badge + '</div>' +
    '<div class="kpi-grid">' +
      '<div class="kpi-card red"><div class="kpi-label">Est. Bill BEFORE</div><div class="kpi-value">' + money(c.bill_before) + '</div><div class="kpi-sub">Unplanned usage</div></div>' +
      '<div class="kpi-card green"><div class="kpi-label">Est. Bill AFTER</div><div class="kpi-value">' + money(c.bill_after) + '</div><div class="kpi-sub">Shifted to EDL/Solar</div></div>' +
      '<div class="kpi-card amber"><div class="kpi-label">Monthly Savings</div><div class="kpi-value">' + money(c.savings) + '</div><div class="kpi-sub">Per month</div></div>' +
      '<div class="kpi-card blue"><div class="kpi-label">Solar Output</div><div class="kpi-value">' + c.solar_kwh_day + ' kWh</div><div class="kpi-sub">Battery: ' + c.battery_kwh + ' kWh</div></div>' +
    '</div>' +
    warnHtml +
    '<p><strong>Summary:</strong> ' + e(r.summary) + '</p>' +
    renderTimelineStrip(c.slots) +
    '<div class="table-wrap mt-2"><table><thead><tr><th>Appliance</th><th>Best Source</th><th>Time Window</th><th>Hours</th><th>Tip</th></tr></thead><tbody>' + schedRows + '</tbody></table></div>' +
    '<h4 class="mt-3 mb-1">Smart Usage Tips</h4><ul style="margin:0;padding-inline-start:20px">' + tipsHtml + '</ul>' +
    '<div class="muted mt-2" style="font-size:11.5px">ℹ️ ' + e(t("ai_disclaimer")) + '</div></div>';
}

function renderCustAiPlanner(sub) {
  var saved = AL.state.ai_plans.filter(function (p) { return p.plan_type === "home" && p.subscriber_id === sub.id; }).slice().reverse();
  var last = saved[0] || null;
  var used = homeDailyPlanCount(sub.id);
  var histRows = saved.map(function (p) {
    return '<tr><td class="muted">' + e(p.created_at) + '</td><td>' + (p.source === "ai" ? '<span class="badge badge-info">AI ✨</span>' : '<span class="badge badge-carried">Offline</span>') + '</td>' +
      '<td>' + money(p.calc_json.bill_before) + ' → <strong>' + money(p.calc_json.bill_after) + '</strong></td><td style="color:var(--paid)">' + money(p.calc_json.savings) + '</td>' +
      '<td><button class="btn btn-sm" onclick="AL.openPlanModal(' + p.id + ')">View</button></td></tr>';
  }).join("");

  return '<div class="flex-between mb-2"><div><h1 style="margin:0">✨ Smart Home AI Planner</h1><div class="muted">Daily quota: <strong>' + used + ' / ' + AL.AI_DAILY_LIMIT + '</strong> · Uses your saved My Home profile &amp; appliances</div></div>' +
    '<div class="flex"><select class="select" style="width:auto;padding:5px 8px" onchange="AL.state.ui.aiSimulateMode=this.value;AL.saveState(AL.state)">' +
      '<option value="ai" ' + (AL.state.ui.aiSimulateMode === "ai" ? "selected" : "") + '>Gemini AI (Online)</option>' +
      '<option value="fallback" ' + (AL.state.ui.aiSimulateMode === "fallback" ? "selected" : "") + '>Offline Fallback</option></select>' +
      '<button class="btn btn-amber" onclick="AL.generateHomeAiPlan(' + sub.id + ')">✨ ' + e(t("ai_generate_home")) + '</button></div></div>' +
    (last ? renderHomePlanResultCard(last) : '<div class="alert alert-info">Click Generate to build your first Smart Home plan!</div>') +
    '<div class="card mt-3"><h3 class="card-title mb-2">' + e(t("ai_history")) + '</h3><div class="table-wrap"><table><thead><tr><th>Created</th><th>Source</th><th>Before → After</th><th>Savings</th><th>Open</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>';
}

AL.generateHomeAiPlan = function (subId) {
  if (homeDailyPlanCount(subId) >= AL.AI_DAILY_LIMIT) {
    toast("Daily limit reached (" + AL.AI_DAILY_LIMIT + " plans). Try again tomorrow or click Reset Demo.", "err");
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
  toast(mode === "ai" ? "Smart Home AI plan generated!" : "Basic offline home plan generated!", "ok");
  render();
};

function renderCustProfile(sub) {
  return '<h1 class="mb-2">Profile</h1><div class="card" style="max-width:480px">' +
    '<p><strong>' + e(sub.full_name) + '</strong> · Code: <code>' + e(sub.sub_code) + '</code></p>' +
    '<form onsubmit="event.preventDefault();AL.toast(\'Password changed (demo).\',\'ok\')">' +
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

  // Draw HiDPI canvas charts if visible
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

// Expose public callbacks for inline onclick handlers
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

// Resize charts cleanly on window resize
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

// Boot!
document.addEventListener("DOMContentLoaded", render);
