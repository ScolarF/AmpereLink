/* =====================================================================
   AmperLink Wireframe — Pure Canvas HiDPI Charts (Brand Palette)
   Deep Slate Navy (#0F172A), Vibrant Cyan (#06B6D4), Electric Amber (#F59E0B)
   ===================================================================== */
window.AL = window.AL || {};

function getChartPalette() {
  var isDark = document.documentElement.getAttribute("data-theme") === "dark";
  var isBp = document.documentElement.getAttribute("data-wireframe") === "blueprint";
  if (isBp) {
    return {
      text: "#111827",
      muted: "#4B5563",
      grid: "#D1D5DB",
      bar1: "#111827",
      bar2: "#9CA3AF",
      line: "#111827",
      dot: "#111827"
    };
  }
  return {
    text: isDark ? "#E2E8F0" : "#0F172A",
    muted: isDark ? "#94A3B8" : "#64748B",
    grid: isDark ? "rgba(148, 163, 184, 0.14)" : "#E2E8F0",
    bar1: isDark ? "#06B6D4" : "#0F172A",
    bar2: "#F59E0B",
    line: "#F59E0B",
    dot: isDark ? "#F59E0B" : "#D97706"
  };
}

function setupCanvas(canvas) {
  var rect = canvas.parentElement.getBoundingClientRect();
  var w = Math.max(300, Math.floor(rect.width));
  var h = Math.max(230, Math.floor(rect.height));
  var dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  var ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx: ctx, w: w, h: h };
}

function roundRectBar(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  var rad = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}

AL.drawOwnerChart = function (canvas, rows, tooltipEl) {
  if (!canvas || !rows || !rows.length) return;
  var p = getChartPalette();
  var s = setupCanvas(canvas);
  var ctx = s.ctx, w = s.w, h = s.h;
  ctx.clearRect(0, 0, w, h);

  var padL = 54, padR = 16, padT = 34, padB = 34;
  var plotW = w - padL - padR;
  var plotH = h - padT - padB;

  var maxVal = 100;
  rows.forEach(function (r) {
    maxVal = Math.max(maxVal, r.billed || 0, r.collected || 0);
  });
  maxVal = Math.ceil(maxVal * 1.15 / 100) * 100;

  // Legend (forced LTR so Arabic RTL doesn't invert swatch offsets)
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.font = "500 11.5px Inter, Segoe UI, sans-serif";
  ctx.fillStyle = p.bar1;
  roundRectBar(ctx, padL, 9, 10, 10, 2);
  ctx.fillStyle = p.muted;
  ctx.fillText("Billed (USD)", padL + 16, 18);

  ctx.fillStyle = p.bar2;
  roundRectBar(ctx, padL + 112, 9, 10, 10, 2);
  ctx.fillStyle = p.muted;
  ctx.fillText("Collected (USD)", padL + 128, 18);

  // Horizontal grid lines
  ctx.font = "11px Inter, Segoe UI, sans-serif";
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
    ctx.fillStyle = p.muted;
    ctx.fillText("$" + Math.round(val), padL - 8, y + 4);
  }

  var step = plotW / rows.length;
  var barW = Math.max(6, Math.min(16, step * 0.32));
  var hits = [];

  rows.forEach(function (r, idx) {
    var cx = padL + idx * step + step / 2;
    var h1 = (r.billed / maxVal) * plotH;
    var h2 = (r.collected / maxVal) * plotH;

    ctx.fillStyle = p.bar1;
    roundRectBar(ctx, cx - barW - 1.5, padT + plotH - h1, barW, h1, 3);
    ctx.fillStyle = p.bar2;
    roundRectBar(ctx, cx + 1.5, padT + plotH - h2, barW, h2, 3);

    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.font = "500 11px Inter, Segoe UI, sans-serif";
    ctx.fillText(r.label, cx, h - 11);

    hits.push({
      x1: cx - step / 2, x2: cx + step / 2,
      text: r.month + "  ·  Billed $" + r.billed.toFixed(2) + "  |  Collected $" + r.collected.toFixed(2)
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

  var padL = 46, padR = 48, padT = 34, padB = 34;
  var plotW = w - padL - padR;
  var plotH = h - padT - padB;

  var maxKwh = 50, maxUsd = 50;
  rows.forEach(function (r) {
    maxKwh = Math.max(maxKwh, r.kwh || 0);
    maxUsd = Math.max(maxUsd, r.billed || 0);
  });
  maxKwh = Math.ceil(maxKwh * 1.2 / 50) * 50;
  maxUsd = Math.ceil(maxUsd * 1.2 / 25) * 25;

  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.font = "500 11.5px Inter, Segoe UI, sans-serif";
  ctx.fillStyle = "#06B6D4";
  roundRectBar(ctx, padL, 9, 10, 10, 2);
  ctx.fillStyle = p.muted;
  ctx.fillText("Consumption (kWh)", padL + 16, 18);

  ctx.fillStyle = p.line;
  ctx.fillRect(padL + 148, 13, 14, 2.5);
  ctx.fillStyle = p.muted;
  ctx.fillText("Statement (USD)", padL + 168, 18);

  ctx.font = "11px Inter, Segoe UI, sans-serif";
  for (var g = 0; g <= 4; g++) {
    var y = padT + plotH - (plotH * g / 4);
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.fillText(Math.round((maxKwh / 4) * g), padL - 7, y + 4);
    ctx.textAlign = "left";
    ctx.fillText("$" + Math.round((maxUsd / 4) * g), w - padR + 7, y + 4);
  }

  var step = plotW / rows.length;
  var barW = Math.max(10, Math.min(24, step * 0.44));
  var pts = [];
  var hits = [];

  var isBp = document.documentElement.getAttribute("data-wireframe") === "blueprint";

  rows.forEach(function (r, idx) {
    var cx = padL + idx * step + step / 2;
    var bh = (r.kwh / maxKwh) * plotH;
    ctx.fillStyle = isBp ? "#9CA3AF" : "rgba(6, 182, 212, 0.24)";
    roundRectBar(ctx, cx - barW / 2, padT + plotH - bh, barW, bh, 3);
    if (!isBp) {
      ctx.fillStyle = "#06B6D4";
      ctx.fillRect(cx - barW / 2, padT + plotH - bh, barW, Math.min(2.5, bh));
    }

    var py = padT + plotH - (r.billed / maxUsd) * plotH;
    pts.push({ x: cx, y: py });

    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.font = "500 11px Inter, Segoe UI, sans-serif";
    ctx.fillText(r.label, cx, h - 11);

    hits.push({
      x1: cx - step / 2, x2: cx + step / 2,
      text: r.month + "  ·  " + r.kwh + " kWh  |  $" + r.billed.toFixed(2) + " (" + r.status + ")"
    });
  });

  ctx.strokeStyle = p.line;
  ctx.lineWidth = 2.25;
  ctx.beginPath();
  pts.forEach(function (pt, idx) {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  pts.forEach(function (pt) {
    ctx.fillStyle = p.dot;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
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
      tooltipEl.style.left = Math.min(rect.width - 235, Math.max(8, mx + 10)) + "px";
      tooltipEl.style.top = Math.max(6, my - 32) + "px";
    } else {
      tooltipEl.style.opacity = "0";
    }
  };
  canvas.onmouseleave = function () {
    tooltipEl.style.opacity = "0";
  };
}
