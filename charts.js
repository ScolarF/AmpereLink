/* =====================================================================
   AmpereLink Wireframe — Pure Canvas HiDPI Charts (Offline, Zero CDN)
   Supports light/dark themes, blueprint mode, RTL text, and tooltips.
   ===================================================================== */
window.AL = window.AL || {};

function getChartPalette() {
  var isDark = document.documentElement.getAttribute("data-theme") === "dark";
  var isBp = document.documentElement.getAttribute("data-wireframe") === "blueprint";
  if (isBp) {
    return {
      text: "#111827",
      grid: "#CBD5E1",
      bar1: "#374151",
      bar2: "#9CA3AF",
      line: "#111827",
      dot: "#111827"
    };
  }
  return {
    text: isDark ? "#CBD5E1" : "#475569",
    grid: isDark ? "rgba(148,163,184,0.18)" : "#E2E8F0",
    bar1: isDark ? "#3B82F6" : "#0B1F3A",
    bar2: "#F5A524",
    line: "#F5A524",
    dot: isDark ? "#FFB703" : "#D97706"
  };
}

function setupCanvas(canvas) {
  var rect = canvas.parentElement.getBoundingClientRect();
  var w = Math.max(300, Math.floor(rect.width));
  var h = Math.max(220, Math.floor(rect.height));
  var dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  var ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx: ctx, w: w, h: h };
}

AL.drawOwnerChart = function (canvas, rows, tooltipEl) {
  if (!canvas || !rows || !rows.length) return;
  var p = getChartPalette();
  var s = setupCanvas(canvas);
  var ctx = s.ctx, w = s.w, h = s.h;
  ctx.clearRect(0, 0, w, h);

  var padL = 52, padR = 16, padT = 30, padB = 34;
  var plotW = w - padL - padR;
  var plotH = h - padT - padB;

  var maxVal = 100;
  rows.forEach(function (r) {
    maxVal = Math.max(maxVal, r.billed || 0, r.collected || 0);
  });
  maxVal = Math.ceil(maxVal * 1.15 / 100) * 100;

  // Legend (force LTR alignment so RTL page dir doesn't overlap legend squares)
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.font = "600 11.5px Segoe UI, sans-serif";
  ctx.fillStyle = p.bar1;
  ctx.fillRect(padL, 8, 12, 10);
  ctx.fillStyle = p.text;
  ctx.fillText(AL.t("nav_bills") + " (USD)", padL + 17, 17);
  ctx.fillStyle = p.bar2;
  ctx.fillRect(padL + 125, 8, 12, 10);
  ctx.fillStyle = p.text;
  ctx.fillText("Collected (USD)", padL + 142, 17);

  // Grid lines
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "right";
  for (var g = 0; g <= 4; g++) {
    var val = (maxVal / 4) * g;
    var y = padT + plotH - (plotH * g / 4);
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = p.text;
    ctx.fillText("$" + Math.round(val), padL - 7, y + 4);
  }

  // Bars
  var step = plotW / rows.length;
  var barW = Math.max(6, Math.min(18, step * 0.34));
  var hits = [];

  rows.forEach(function (r, idx) {
    var cx = padL + idx * step + step / 2;
    var h1 = (r.billed / maxVal) * plotH;
    var h2 = (r.collected / maxVal) * plotH;

    ctx.fillStyle = p.bar1;
    ctx.fillRect(cx - barW - 1, padT + plotH - h1, barW, h1);
    ctx.fillStyle = p.bar2;
    ctx.fillRect(cx + 1, padT + plotH - h2, barW, h2);

    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    ctx.font = "10.5px Consolas, monospace";
    ctx.fillText(r.label, cx, h - 12);

    hits.push({
      x1: cx - step / 2, x2: cx + step / 2,
      text: r.month + " — Billed: $" + r.billed.toFixed(2) + " | Collected: $" + r.collected.toFixed(2)
    });
  });

  bindTooltip(canvas, tooltipEl, hits);
};

AL.drawCustomerChart = function (canvas, rows, tooltipEl) {
  if (!canvas || !rows || !rows.length) return;
  var p = getChartPalette();
  var s = setupCanvas(canvas);
  var ctx = s.ctx, w = s.w, h = s.h;
  ctx.clearRect(0, 0, w, h);

  var padL = 46, padR = 48, padT = 30, padB = 34;
  var plotW = w - padL - padR;
  var plotH = h - padT - padB;

  var maxKwh = 50, maxUsd = 50;
  rows.forEach(function (r) {
    maxKwh = Math.max(maxKwh, r.kwh || 0);
    maxUsd = Math.max(maxUsd, r.billed || 0);
  });
  maxKwh = Math.ceil(maxKwh * 1.2 / 50) * 50;
  maxUsd = Math.ceil(maxUsd * 1.2 / 25) * 25;

  // Legend (force LTR alignment so RTL page dir doesn't overlap legend squares)
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.font = "600 11.5px Segoe UI, sans-serif";
  ctx.fillStyle = p.bar1;
  ctx.fillRect(padL, 8, 12, 10);
  ctx.fillStyle = p.text;
  ctx.fillText("kWh Used", padL + 17, 17);
  ctx.fillStyle = p.line;
  ctx.fillRect(padL + 95, 11, 16, 4);
  ctx.fillStyle = p.text;
  ctx.fillText("Bill (USD)", padL + 116, 17);

  // Grid + dual axes
  ctx.font = "11px Segoe UI, sans-serif";
  for (var g = 0; g <= 4; g++) {
    var y = padT + plotH - (plotH * g / 4);
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    ctx.fillStyle = p.text;
    ctx.textAlign = "right";
    ctx.fillText(Math.round((maxKwh / 4) * g), padL - 6, y + 4);
    ctx.textAlign = "left";
    ctx.fillText("$" + Math.round((maxUsd / 4) * g), w - padR + 6, y + 4);
  }

  var step = plotW / rows.length;
  var barW = Math.max(10, Math.min(28, step * 0.5));
  var pts = [];
  var hits = [];

  rows.forEach(function (r, idx) {
    var cx = padL + idx * step + step / 2;
    var bh = (r.kwh / maxKwh) * plotH;
    ctx.fillStyle = p.bar1;
    ctx.fillRect(cx - barW / 2, padT + plotH - bh, barW, bh);

    var py = padT + plotH - (r.billed / maxUsd) * plotH;
    pts.push({ x: cx, y: py });

    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    ctx.font = "10.5px Consolas, monospace";
    ctx.fillText(r.label, cx, h - 12);

    hits.push({
      x1: cx - step / 2, x2: cx + step / 2,
      text: r.month + " — " + r.kwh + " kWh | $" + r.billed.toFixed(2) + " (" + r.status + ")"
    });
  });

  // USD Line
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach(function (pt, idx) {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  pts.forEach(function (pt) {
    ctx.fillStyle = p.dot;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  bindTooltip(canvas, tooltipEl, hits);
};

function bindTooltip(canvas, tooltipEl, hits) {
  if (!tooltipEl) return;
  canvas.onmousemove = function (ev) {
    var rect = canvas.getBoundingClientRect();
    var mx = ev.clientX - rect.left;
    var my = ev.clientY - rect.top;
    var found = null;
    for (var i = 0; i < hits.length; i++) {
      if (mx >= hits[i].x1 && mx <= hits[i].x2) {
        found = hits[i];
        break;
      }
    }
    if (found) {
      tooltipEl.textContent = found.text;
      tooltipEl.style.opacity = "1";
      tooltipEl.style.left = Math.min(rect.width - 220, Math.max(8, mx + 10)) + "px";
      tooltipEl.style.top = Math.max(6, my - 30) + "px";
    } else {
      tooltipEl.style.opacity = "0";
    }
  };
  canvas.onmouseleave = function () {
    tooltipEl.style.opacity = "0";
  };
}
