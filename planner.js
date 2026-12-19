/* =====================================================================
   AmpereLink Wireframe — Hybrid AI Planner Engine (Section 13)
   Mirrors includes/planner.php formulas exactly so the student can
   demonstrate real calculations, offline fallback, and Gemini JSON output.
   ===================================================================== */
window.AL = window.AL || {};

AL.AI_DAILY_LIMIT = 5;

// Constants (matching MASTER_PROMPT.md Section 13.3 & 13.4)
AL.PLANNER_CONST = {
  POWER_FACTOR: 0.8,           // cap_kw = kva * 0.8
  SAFE_GEN_LOAD: 0.9,          // single gen picks smallest with cap_kw * 0.9 >= period_kw
  DAY_DEMAND_MULT: 1.2,        // 06:00-18:00
  NIGHT_DEMAND_MULT: 0.8,      // 18:00-06:00
  RATION_ORDER: [2, 3, 4, 1, 5, 14, 15, 13, 0, 23, 12, 16], // lowest demand first
  SFC_HIGH: 0.27,              // load >= 50% (L/kWh)
  SFC_MID: 0.32,               // 30% <= load < 50%
  SFC_LOW: 0.40,               // load < 30%
  PEAK_SUN_HOURS: 4.5,
  SOLAR_EFFICIENCY: 0.8,
  SOLAR_HOURS_PER_DAY: 6       // 09:00-15:00
};

AL.APPLIANCE_PRESETS = [
  { key: "fridge", watts: 150, duty_cycle: 0.40, is_shiftable: 0, always_on: 1 },
  { key: "freezer", watts: 200, duty_cycle: 0.50, is_shiftable: 0, always_on: 1 },
  { key: "ac_1ton", watts: 1100, duty_cycle: 0.70, is_shiftable: 0, heavy: 1 },
  { key: "electric_heater", watts: 1500, duty_cycle: 0.80, is_shiftable: 0, heavy: 1 },
  { key: "water_heater", watts: 1500, duty_cycle: 1.00, is_shiftable: 1, heavy: 1 },
  { key: "washing_machine", watts: 500, duty_cycle: 1.00, is_shiftable: 1 },
  { key: "dishwasher", watts: 1200, duty_cycle: 1.00, is_shiftable: 1 },
  { key: "iron", watts: 1000, duty_cycle: 1.00, is_shiftable: 1 },
  { key: "electric_oven", watts: 2000, duty_cycle: 1.00, is_shiftable: 1, heavy: 1 },
  { key: "water_pump", watts: 750, duty_cycle: 1.00, is_shiftable: 1 },
  { key: "microwave", watts: 1000, duty_cycle: 1.00, is_shiftable: 0 },
  { key: "tv", watts: 100, duty_cycle: 1.00, is_shiftable: 0 },
  { key: "led_lights", watts: 10, duty_cycle: 1.00, is_shiftable: 0 },
  { key: "laptop", watts: 60, duty_cycle: 1.00, is_shiftable: 0 },
  { key: "router", watts: 10, duty_cycle: 1.00, is_shiftable: 0, always_on: 1 },
  { key: "fan", watts: 70, duty_cycle: 1.00, is_shiftable: 0 },
  { key: "phone_charger", watts: 10, duty_cycle: 1.00, is_shiftable: 0 }
];

AL.findPreset = function (key) {
  for (var i = 0; i < AL.APPLIANCE_PRESETS.length; i++) {
    if (AL.APPLIANCE_PRESETS[i].key === key) return AL.APPLIANCE_PRESETS[i];
  }
  return null;
};

function parseHour(str) {
  if (!str || typeof str !== "string") return null;
  var m = str.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  var h = parseInt(m[1], 10);
  return isNaN(h) ? null : Math.max(0, Math.min(24, h));
}

function pad2(n) {
  return (n < 10 ? "0" : "") + n;
}

function markWindow(slots, startStr, endStr, value) {
  var s = parseHour(startStr);
  var e = parseHour(endStr);
  if (s === null || e === null || s === e) return;
  if (s < e) {
    for (var h = s; h < e && h < 24; h++) slots[h] = value;
  } else {
    // crosses midnight
    for (var h1 = s; h1 < 24; h1++) slots[h1] = value;
    for (var h2 = 0; h2 < e && h2 < 24; h2++) slots[h2] = value;
  }
}

function pickGenerator(gens, periodKw) {
  var sorted = gens.slice().sort(function (a, b) { return a.cap_kw - b.cap_kw; });
  for (var i = 0; i < sorted.length; i++) {
    if (sorted[i].cap_kw * AL.PLANNER_CONST.SAFE_GEN_LOAD >= periodKw) {
      return {
        label: sorted[i].label + " (" + sorted[i].kva + " kVA)",
        cap_kw: sorted[i].cap_kw,
        count: 1
      };
    }
  }
  if (sorted.length >= 2) {
    var gA = sorted[sorted.length - 1];
    var gB = sorted[sorted.length - 2];
    return {
      label: gA.label + "+" + gB.label + " (" + (gA.kva + gB.kva) + " kVA)",
      cap_kw: gA.cap_kw + gB.cap_kw,
      count: 2
    };
  }
  var only = sorted[0];
  return {
    label: only.label + " (" + only.kva + " kVA)",
    cap_kw: only.cap_kw,
    count: 1
  };
}

function sfcForLoad(loadPct) {
  if (loadPct >= 50) return AL.PLANNER_CONST.SFC_HIGH;
  if (loadPct >= 30) return AL.PLANNER_CONST.SFC_MID;
  return AL.PLANNER_CONST.SFC_LOW;
}

AL.ownerPlanCalc = function (input, ctx) {
  var C = AL.PLANNER_CONST;
  var gensRaw = (input.generators || []).filter(function (k) { return Number(k) > 0; });
  if (gensRaw.length === 0) gensRaw = [100];
  var gens = gensRaw.map(function (kva, idx) {
    return { label: "G" + (idx + 1), kva: Number(kva), cap_kw: Number(kva) * C.POWER_FACTOR };
  });

  var histDailyKwh = Math.max(10, Number(ctx.hist_daily_kwh || 0));
  var kwhPrice = Number(ctx.kwh_price || 0.75);
  var fixedFeesMonth = Number(ctx.fixed_fees_month || 0);
  var fuelPrice = Math.max(0, Number(input.fuel_price_per_liter || 0));
  var fuelLitersAvail = Math.max(0, Number(input.fuel_liters_available || 0));

  var avgKw = histDailyKwh / 24;
  var dayKw = avgKw * C.DAY_DEMAND_MULT;
  var nightKw = avgKw * C.NIGHT_DEMAND_MULT;

  // Build 24 hourly slots
  var slots = [];
  for (var h = 0; h < 24; h++) slots.push("generator");

  markWindow(slots, input.edl_start_1, input.edl_end_1, "edl");
  markWindow(slots, input.edl_start_2, input.edl_end_2, "edl");

  var edlSlots = slots.filter(function (s) { return s === "edl"; }).length;
  var offTarget = 0;
  if (input.supply_mode === "rationing") {
    var targetSupply = Math.max(1, Math.min(24, Number(input.target_supply_hours || 20)));
    offTarget = Math.max(0, 24 - targetSupply);
    var turnedOff = 0;
    for (var i = 0; i < C.RATION_ORDER.length && turnedOff < offTarget; i++) {
      var hr = C.RATION_ORDER[i];
      if (slots[hr] === "generator") {
        slots[hr] = "off";
        turnedOff++;
      }
    }
    for (var h2 = 0; h2 < 24 && turnedOff < offTarget; h2++) {
      if (slots[h2] === "generator") {
        slots[h2] = "off";
        turnedOff++;
      }
    }
  }

  var genHoursDay = 0;
  var genHoursNight = 0;
  var offSlots = 0;
  for (var hr2 = 0; hr2 < 24; hr2++) {
    if (slots[hr2] === "generator") {
      if (hr2 >= 6 && hr2 < 18) genHoursDay++;
      else genHoursNight++;
    } else if (slots[hr2] === "off") {
      offSlots++;
    }
  }

  var dayGen = pickGenerator(gens, dayKw);
  var nightGen = pickGenerator(gens, nightKw);
  var dayLoadPct = dayGen.cap_kw > 0 ? (dayKw / dayGen.cap_kw) * 100 : 0;
  var nightLoadPct = nightGen.cap_kw > 0 ? (nightKw / nightGen.cap_kw) * 100 : 0;
  var daySfc = sfcForLoad(dayLoadPct);
  var nightSfc = sfcForLoad(nightLoadPct);

  var dayGenKwh = dayKw * genHoursDay;
  var nightGenKwh = nightKw * genHoursNight;
  var genKwhDay = dayGenKwh + nightGenKwh;
  var fuelLitersDay = (dayGenKwh * daySfc) + (nightGenKwh * nightSfc);
  var fuelCostDay = fuelLitersDay * fuelPrice;
  var fuelDaysLeft = fuelLitersDay > 0 ? fuelLitersAvail / fuelLitersDay : 999;

  var runHoursDay = (genHoursDay * dayGen.count) + (genHoursNight * nightGen.count);
  var oilSince = Number(input.hours_since_oil_change || 0);
  var oilInterval = Math.max(1, Number(input.oil_interval_hours || 250));
  var oilCost = Math.max(0, Number(input.oil_change_cost || 0));
  var oilDueInDays = runHoursDay > 0 ? (oilInterval - oilSince) / runHoursDay : 999;
  var oilCostDay = (oilCost / oilInterval) * runHoursDay;

  var revenueDay = (fixedFeesMonth / 30) + (genKwhDay * kwhPrice);
  var profitDay = revenueDay - fuelCostDay - oilCostDay;

  // Build warnings
  var warnings = [];
  if (fuelDaysLeft < 3) warnings.push("fuel_low");
  if (oilDueInDays <= 3) warnings.push(oilDueInDays <= 0 ? "oil_overdue" : "oil_soon");
  if (dayLoadPct > 90 || nightLoadPct > 90) warnings.push("overload");
  if ((genHoursDay > 0 && dayLoadPct < 30) || (genHoursNight > 0 && nightLoadPct < 30)) warnings.push("low_load");
  if (offSlots > 6) warnings.push("high_rationing");

  // Merge consecutive identical hourly slots into blocks
  var blocks = [];
  for (var b = 0; b < 24; ) {
    var src = slots[b];
    var isDay = b >= 6 && b < 18;
    var genInfo = src === "generator" ? (isDay ? dayGen : nightGen) : null;
    var lp = src === "generator" ? (isDay ? dayLoadPct : nightLoadPct) : 0;
    var start = b;
    b++;
    while (b < 24) {
      var nextIsDay = b >= 6 && b < 18;
      var nextGenInfo = slots[b] === "generator" ? (nextIsDay ? dayGen : nightGen) : null;
      if (slots[b] === src && (!genInfo || (nextGenInfo && nextGenInfo.label === genInfo.label))) {
        b++;
      } else {
        break;
      }
    }
    blocks.push({
      start: pad2(start) + ":00",
      end: pad2(b) + ":00",
      source: src,
      generator: genInfo ? genInfo.label : "-",
      load_percent: Math.round(lp),
      note: src === "generator" ? (isDay ? "Day peak load" : "Night base load") : (src === "edl" ? "EDL window" : "Rationing off")
    });
  }

  return {
    hist_daily_kwh: round2(histDailyKwh),
    avg_kw: round2(avgKw),
    day_kw: round2(dayKw),
    night_kw: round2(nightKw),
    edl_hours: edlSlots,
    off_hours: offSlots,
    gen_hours_day: genHoursDay,
    gen_hours_night: genHoursNight,
    gen_hours_total: genHoursDay + genHoursNight,
    day_gen: dayGen.label,
    night_gen: nightGen.label,
    day_load_pct: round1(dayLoadPct),
    night_load_pct: round1(nightLoadPct),
    day_sfc: daySfc,
    night_sfc: nightSfc,
    gen_kwh_day: round2(genKwhDay),
    fuel_liters_day: round1(fuelLitersDay),
    fuel_cost_day: round2(fuelCostDay),
    fuel_days_left: round1(fuelDaysLeft),
    run_hours_day: round1(runHoursDay),
    oil_due_in_days: round1(oilDueInDays),
    oil_cost_day: round2(oilCostDay),
    revenue_day: round2(revenueDay),
    profit_day: round2(profitDay),
    revenue_month: round2(revenueDay * 30),
    fuel_cost_month: round2(fuelCostDay * 30),
    profit_month: round2(profitDay * 30),
    warning_codes: warnings,
    slots: slots,
    blocks: blocks
  };
};

AL.buildOwnerPlanResult = function (input, calc, lang, mode) {
  var isAr = lang === "ar";
  var warningTexts = calc.warning_codes.map(function (code) {
    if (code === "fuel_low") return isAr
      ? "تحذير: مخزون المازوت يكفي لأقل من ٣ أيام (" + calc.fuel_days_left + " يوم). اطلب التزويد فوراً."
      : "Fuel warning: available diesel covers only " + calc.fuel_days_left + " days (< 3 days). Schedule a refill.";
    if (code === "oil_overdue") return isAr
      ? "صيانة متأخرة: تجاوزت ساعات تشغيل المولد موعد تغيير الزيت!"
      : "Maintenance overdue: generator hours have exceeded the oil change interval!";
    if (code === "oil_soon") return isAr
      ? "تنبيه زيت: موعد تغيير الزيت خلال " + calc.oil_due_in_days + " أيام."
      : "Oil change due soon: in approximately " + calc.oil_due_in_days + " days.";
    if (code === "overload") return isAr
      ? "خطر حمل زائد: نسبة التحميل تجاوزت ٩٠٪. أضف مولداً مساعداً أو طبّق تقنيناً."
      : "Overload risk: load exceeds 90%. Pair a second generator or enable rationing.";
    if (code === "low_load") return isAr
      ? "هدر وقود: نسبة التحميل أقل من ٣٠٪ (استهلاك 0.40 لتر/ك.و.س). شغّل مولداً أصغر ليلاً."
      : "Fuel waste: load is below 30% (0.40 L/kWh). Switch to a smaller generator during low-demand hours.";
    if (code === "high_rationing") return isAr
      ? "تنبيه تقنين: ساعات الانقطاع تتجاوز ٦ ساعات يومياً وقد تؤثر على رضا المشتركين."
      : "High rationing: more than 6 off-hours per day may impact subscriber satisfaction.";
    return code;
  });

  var schedule = calc.blocks.map(function (b) {
    var note = b.note;
    if (isAr) {
      if (b.source === "edl") note = "كهرباء الدولة (إطفاء المولد)";
      else if (b.source === "off") note = "ساعات تقنين بأقل طلب";
      else if (b.note.indexOf("Day") === 0) note = "حمل النهار الأساسي";
      else note = "حمل الليل المخفف";
    }
    return {
      start: b.start,
      end: b.end,
      source: b.source,
      generator: b.generator,
      load_percent: b.load_percent,
      note: note
    };
  });

  var summary, advice;
  if (mode === "ai") {
    summary = isAr
      ? "خطة تشغيل هجينة محسّنة (Gemini): تشغيل المولد لمدة " + calc.gen_hours_total + " ساعة يومياً (" + calc.gen_hours_day + " نهاراً بـ " + calc.day_gen + " و " + calc.gen_hours_night + " ليلاً بـ " + calc.night_gen + ") مع الحفاظ على جميع نوافذ كهرباء الدولة (" + calc.edl_hours + " س). صافي الربح التقديري $" + calc.profit_day.toFixed(2) + "/يوم."
      : "Optimized Gemini operating plan: run generators for " + calc.gen_hours_total + " h/day (" + calc.gen_hours_day + " h daytime on " + calc.day_gen + " at " + calc.day_load_pct + "% load, and " + calc.gen_hours_night + " h nighttime on " + calc.night_gen + " at " + calc.night_load_pct + "% load), preserving all " + calc.edl_hours + " h EDL windows. Estimated net profit: $" + calc.profit_day.toFixed(2) + "/day.";
    advice = isAr ? [
      "اضبط فترة التحويل بين المولدين عند الساعة ١٨:٠٠ صباحاً ومساءً لتقليل استهلاك المازوت في الليل.",
      "ابقِ نسبة التحميل بين ٦٠٪ و٨٠٪ لتحقيق أفضل كفاءة حرق (" + calc.day_sfc + " لتر/ك.و.س).",
      "أوقف المولد تماماً خلال نوافذ كهرباء الدولة (" + (input.edl_start_1 || "-") + " إلى " + (input.edl_end_1 || "-") + ") لتوفير قرابة " + Math.round(calc.edl_hours * calc.avg_kw * 0.27) + " لتر يومياً.",
      "راقب مصفاة المازوت والزيت قبل انتهاء مدة الـ " + (input.oil_interval_hours || 250) + " ساعة لتفادي الأعطال المفاجئة."
    ] : [
      "Switch cleanly to " + calc.night_gen + " at 18:00 when demand drops by ~33% to improve fuel economy.",
      "Target 60%–80% generator load to stay in the most efficient fuel curve (" + calc.day_sfc + " L/kWh instead of 0.40 L/kWh).",
      "Keep generators completely off during EDL windows (" + calc.edl_hours + " h/day) to save roughly " + Math.round(calc.edl_hours * calc.avg_kw * 0.27) + " L of diesel daily.",
      "Budget $" + calc.oil_cost_day.toFixed(2) + "/day toward oil & filter reserves so scheduled maintenance never disrupts service."
    ];
  } else {
    summary = isAr
      ? "خطة تشغيل أساسية (بدون إنترنت): " + calc.gen_hours_total + " ساعة توليد، استهلاك مازوت تقديري " + calc.fuel_liters_day + " لتر/يوم، وصافي ربح $" + calc.profit_day.toFixed(2) + "/يوم."
      : "Basic offline plan: " + calc.gen_hours_total + " generator hours/day, ~" + calc.fuel_liters_day + " L diesel/day, estimated profit $" + calc.profit_day.toFixed(2) + "/day.";
    advice = isAr ? [
      "شغّل المولد الأصغر خلال الليل عندما ينخفض الاستهلاك.",
      "أطفئ المولد خلال ساعات كهرباء الدولة.",
      "احرص على تغيير الزيت كل " + (input.oil_interval_hours || 250) + " ساعة تشغيل."
    ] : [
      "Use the smaller generator at night when demand is lower.",
      "Keep generators off during EDL windows.",
      "Change oil every " + (input.oil_interval_hours || 250) + " operating hours."
    ];
  }

  return {
    summary: summary,
    schedule: schedule,
    advice: advice,
    warnings: warningTexts
  };
};

// -------------------- Subscriber Home Usage Planner --------------------

AL.homePlanCalc = function (profile, appliances, ctx) {
  var C = AL.PLANNER_CONST;
  var edlHours = Math.max(0, Math.min(24, Number(profile.edl_hours_per_day || 0)));
  var hasSolar = Number(profile.has_solar) === 1 || profile.has_solar === true;
  var solarKw = hasSolar ? Math.max(0, Number(profile.solar_kw || 0)) : 0;
  var batteryKwh = hasSolar ? Math.max(0, Number(profile.battery_kwh || 0)) : 0;
  var targetBudget = profile.target_budget !== null && profile.target_budget !== "" ? Number(profile.target_budget) : null;

  var planFee = Number(ctx.plan_fee || 18);
  var kwhPrice = Number(ctx.kwh_price || 0.75);
  var amperage = Number(ctx.amperage || 10);
  var planWatts = amperage * 220;

  var totalKwhDay = 0;
  var shiftableKwh = 0;
  var nonShiftableKwh = 0;
  var nonShiftableWatts = 0;
  var warnings = [];
  var breakdown = [];

  for (var i = 0; i < appliances.length; i++) {
    var a = appliances[i];
    var qty = Math.max(1, Number(a.quantity || 1));
    var watts = Math.max(0, Number(a.watts || 0));
    var hrs = Math.max(0, Math.min(24, Number(a.hours_per_day || 0)));
    var duty = Math.max(0.1, Math.min(1, Number(a.duty_cycle || 1)));
    var kwhDay = (watts * qty * hrs * duty) / 1000;
    totalKwhDay += kwhDay;
    if (Number(a.is_shiftable) === 1) {
      shiftableKwh += kwhDay;
    } else {
      nonShiftableKwh += kwhDay;
      nonShiftableWatts += watts * qty;
    }
    if (watts * qty > 0.5 * planWatts) {
      warnings.push({ code: "heavy_single", appliance: a.name, watts: watts * qty, limit: planWatts });
    }
    breakdown.push({
      name: a.name,
      watts: watts,
      quantity: qty,
      hours_per_day: hrs,
      duty_cycle: duty,
      is_shiftable: Number(a.is_shiftable) === 1 ? 1 : 0,
      kwh_day: round2(kwhDay)
    });
  }

  if (nonShiftableWatts > planWatts) {
    warnings.push({ code: "breaker_trip", watts: nonShiftableWatts, limit: planWatts });
  }

  var solarKwhDay = hasSolar ? solarKw * C.PEAK_SUN_HOURS * C.SOLAR_EFFICIENCY : 0;

  // BEFORE (unplanned)
  var edlBefore = totalKwhDay * (edlHours / 24);
  var solarBefore = Math.min(solarKwhDay, totalKwhDay * (C.SOLAR_HOURS_PER_DAY / 24));
  var genKwhBefore = Math.max(0, totalKwhDay - edlBefore - solarBefore);

  // AFTER (planned — shiftable moved to EDL / solar first)
  var remEdlCap = edlHours > 0 ? Math.max(shiftableKwh, totalKwhDay * (edlHours / 24)) : 0;
  var shiftToEdl = edlHours > 0 ? Math.min(shiftableKwh, remEdlCap) : 0;
  var remShift = shiftableKwh - shiftToEdl;
  var shiftToSolar = Math.min(remShift, solarKwhDay);
  var remSolar = Math.max(0, solarKwhDay - shiftToSolar);

  var nonShiftEdl = nonShiftableKwh * (edlHours / 24);
  var nonShiftAfterEdl = Math.max(0, nonShiftableKwh - nonShiftEdl);
  var nonShiftSolar = Math.min(remSolar, nonShiftAfterEdl * (C.SOLAR_HOURS_PER_DAY / 24));
  var nightRem = Math.max(0, nonShiftAfterEdl - nonShiftSolar);
  var batteryUsed = hasSolar ? Math.min(batteryKwh, nightRem) : 0;

  var genKwhAfter = Math.max(0, (remShift - shiftToSolar) + (nightRem - batteryUsed));

  var billBefore = planFee + (genKwhBefore * 30 * kwhPrice);
  var billAfter = planFee + (genKwhAfter * 30 * kwhPrice);
  var savings = Math.max(0, billBefore - billAfter);
  var budgetGap = targetBudget !== null ? billAfter - targetBudget : null;

  // 24h home power-source timeline
  var slots = [];
  for (var h = 0; h < 24; h++) {
    slots.push(hasSolar && h >= 9 && h < 15 ? "solar" : "generator");
  }
  markWindow(slots, profile.edl_start_1, profile.edl_end_1, "edl");
  markWindow(slots, profile.edl_start_2, profile.edl_end_2, "edl");

  return {
    total_kwh_day: round2(totalKwhDay),
    total_kwh_month: round1(totalKwhDay * 30),
    solar_kwh_day: round2(solarKwhDay),
    battery_kwh: batteryKwh,
    edl_hours: edlHours,
    gen_kwh_before: round2(genKwhBefore),
    gen_kwh_after: round2(genKwhAfter),
    gen_kwh_month_after: round1(genKwhAfter * 30),
    bill_before: round2(billBefore),
    bill_after: round2(billAfter),
    savings: round2(savings),
    target_budget: targetBudget,
    budget_gap: budgetGap !== null ? round2(budgetGap) : null,
    plan_watts: planWatts,
    amperage: amperage,
    plan_fee: planFee,
    kwh_price: kwhPrice,
    warning_items: warnings,
    slots: slots,
    breakdown: breakdown
  };
};

AL.buildHomePlanResult = function (profile, appliances, calc, lang, mode) {
  var isAr = lang === "ar";
  var win1 = (profile.edl_start_1 && profile.edl_end_1) ? (profile.edl_start_1 + "-" + profile.edl_end_1) : "06:00-08:00";
  var win2 = (profile.edl_start_2 && profile.edl_end_2) ? (profile.edl_start_2 + "-" + profile.edl_end_2) : win1;
  var hasSolar = Number(profile.has_solar) === 1;

  var schedule = appliances.map(function (a, idx) {
    var preset = AL.findPreset(a.name);
    var label = AL.presetLabel(a.name, lang);
    var source = "generator";
    var timeWindow = "18:00-23:00";
    var tip = "";

    if (Number(a.is_shiftable) === 1) {
      if (calc.edl_hours > 0) {
        source = "edl";
        timeWindow = idx % 2 === 0 ? win1 : win2;
        tip = isAr ? "شغّله حصرياً خلال كهرباء الدولة لتجنب كلفة المولد." : "Run exclusively during EDL window to avoid generator billing.";
      } else if (hasSolar) {
        source = "solar";
        timeWindow = "10:00-14:00";
        tip = isAr ? "شغّله وقت ذروة الشمس." : "Run during peak solar hours.";
      } else {
        source = "generator";
        timeWindow = "13:00-15:00";
        tip = isAr ? "شغّله وحيداً حتى لا يفصل القاطع." : "Run alone to protect your breaker.";
      }
    } else if (preset && preset.always_on) {
      source = "any";
      timeWindow = "00:00-24:00";
      tip = isAr ? "تشغيل مستمر باستهلاك خفيف." : "Continuous essential load.";
    } else if (preset && preset.heavy) {
      source = hasSolar ? "solar" : "generator";
      timeWindow = hasSolar ? "11:00-15:00" : "20:00-23:00";
      tip = isAr ? "اضبط الحرارة على ٢٤°م وقلّل ساعات التشغيل." : "Set thermostat to 24°C and limit run hours.";
    } else {
      source = calc.edl_hours > 0 ? "edl" : "any";
      timeWindow = calc.edl_hours > 0 ? win2 : "18:00-22:00";
      tip = isAr ? "استهلاك معتدل، يفضل إطفاؤه عند عدم الاستخدام." : "Moderate load; unplug or turn off when idle.";
    }

    return {
      appliance: label,
      source: source,
      time_window: timeWindow,
      hours: Number(a.hours_per_day || 0),
      tip: tip
    };
  });

  var warnings = calc.warning_items.map(function (w) {
    if (w.code === "heavy_single") {
      var lbl = AL.presetLabel(w.appliance, lang);
      return isAr
        ? "تنبيه قاطع: جهاز \"" + lbl + "\" (" + w.watts + "W) يتجاوز ٥٠٪ من قدرة اشتراكك (" + w.limit + "W). شغّله وحيداً أو على الدولة/الشمس."
        : "Breaker warning: \"" + lbl + "\" (" + w.watts + "W) exceeds 50% of your " + calc.amperage + "A limit (" + w.limit + "W). Run alone or only on EDL/solar.";
    }
    if (w.code === "breaker_trip") {
      return isAr
        ? "خطر فصل القاطع: مجموع الأجهزة الأساسية (" + w.watts + "W) يتجاوز قدرة القاطع (" + w.limit + "W)."
        : "Breaker trip risk: non-shiftable appliances total " + w.watts + "W, above your " + calc.amperage + "A limit (" + w.limit + "W).";
    }
    return "";
  });

  var summary, tips;
  if (mode === "ai") {
    summary = isAr
      ? "بترحيل الأجهزة القابلة للتأجيل إلى ساعات كهرباء الدولة" + (hasSolar ? " والطاقة الشمسية" : "") + "، تنخفض فاتورتك التقديرية من $" + calc.bill_before.toFixed(2) + " إلى $" + calc.bill_after.toFixed(2) + " شهرياً (توفير $" + calc.savings.toFixed(2) + "/شهر)."
      : "By shifting flexible appliances into EDL" + (hasSolar ? " and solar" : "") + " windows, your estimated monthly bill drops from $" + calc.bill_before.toFixed(2) + " to $" + calc.bill_after.toFixed(2) + " (saving $" + calc.savings.toFixed(2) + "/month).";
    tips = isAr ? [
      "شغّل الغسالة وسخان المياه بالتناوب خلال نافذة الدولة " + win1 + ".",
      hasSolar ? "استفد من ألواح الشمس بين ١٠:٠٠ و١٤:٠٠ لشحن البطاريات والأحمال الثقيلة." : "إذا أضفت منظومة شمسية ٣ ك.و. قد تخفض فاتورتك بنسبة ٣٥٪–٥٠٪ إضافية.",
      "إبقاء المكيف على ٢٤°م يوفّر حتى ٢٠٪ من استهلاك المولد.",
      "افصل الأجهزة التي لا تستخدمها لتجنب الاستهلاك الخفي."
    ] : [
      "Stagger washing machine and water heater inside your EDL window (" + win1 + ") so they never hit generator billing.",
      hasSolar ? "Use peak solar (10:00–14:00) for heavy daytime loads to keep battery reserve for the night." : "Adding a 3 kW solar setup could cut another 35%–50% off your monthly generator bill.",
      "Keeping the AC at 24°C instead of 19°C typically lowers compressor draw by ~20%.",
      calc.budget_gap !== null && calc.budget_gap > 0
        ? "You are $" + calc.budget_gap.toFixed(2) + " above your target budget — trim AC or heater hours by 1–2 h/day."
        : "Great job! Your planned usage stays comfortably within your target monthly budget."
    ];
  } else {
    summary = isAr
      ? "خطة منزلية أساسية (بدون إنترنت): الفاتورة المتوقعة تنخفض من $" + calc.bill_before.toFixed(2) + " إلى $" + calc.bill_after.toFixed(2) + " (توفير $" + calc.savings.toFixed(2) + ")."
      : "Basic offline home plan: estimated bill drops from $" + calc.bill_before.toFixed(2) + " to $" + calc.bill_after.toFixed(2) + " (saving $" + calc.savings.toFixed(2) + ").";
    tips = isAr ? [
      "شغّل الأجهزة الثقيلة خلال كهرباء الدولة.",
      "لا تشغّل أكثر من جهاز حراري في نفس الوقت على المولد."
    ] : [
      "Shift heavy appliances into EDL hours whenever possible.",
      "Avoid running multiple heating appliances simultaneously on the generator."
    ];
  }

  return {
    summary: summary,
    schedule: schedule,
    tips: tips,
    warnings: warnings
  };
};

function round2(n) { return Math.round(n * 100) / 100; }
function round1(n) { return Math.round(n * 10) / 10; }
