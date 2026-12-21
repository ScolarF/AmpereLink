/* =====================================================================
   AmpereLink Wireframe — 14-Table Seed State & localStorage Persistence
   Matches MASTER_PROMPT.md Sections 6, 7, 8 (Reference Month: 2026-12)
   ===================================================================== */
window.AL = window.AL || {};

AL.STORAGE_KEY = "amperelink_wireframe_v1";

AL.MONTHS_13 = [
  { month: "2025-12", label: "Dec", kwh_price: 0.62, lbp_rate: 89500 },
  { month: "2026-01", label: "Jan", kwh_price: 0.65, lbp_rate: 89500 },
  { month: "2026-02", label: "Feb", kwh_price: 0.64, lbp_rate: 89500 },
  { month: "2026-03", label: "Mar", kwh_price: 0.60, lbp_rate: 89500 },
  { month: "2026-04", label: "Apr", kwh_price: 0.58, lbp_rate: 89500 },
  { month: "2026-05", label: "May", kwh_price: 0.62, lbp_rate: 89500 },
  { month: "2026-06", label: "Jun", kwh_price: 0.70, lbp_rate: 89500 },
  { month: "2026-07", label: "Jul", kwh_price: 0.76, lbp_rate: 89500 },
  { month: "2026-08", label: "Aug", kwh_price: 0.78, lbp_rate: 89500 },
  { month: "2026-09", label: "Sep", kwh_price: 0.74, lbp_rate: 89500 },
  { month: "2026-10", label: "Oct", kwh_price: 0.68, lbp_rate: 89500 },
  { month: "2026-11", label: "Nov", kwh_price: 0.72, lbp_rate: 89500 },
  { month: "2026-12", label: "Dec*", kwh_price: 0.75, lbp_rate: 89500 }
];

// Simple deterministic pseudo-random generator
function makeRng(seed) {
  var s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function r2(n) { return Math.round(n * 100) / 100; }

AL.createSeedData = function () {
  var rng = makeRng(20261220);

  var admins = [
    { id: 1, name: "Mohammad Saad", email: "admin@amperelink.com", password: "Admin@123", is_main: 1, created_at: "2025-11-01 09:00" },
    { id: 2, name: "Nour Hanafi", email: "nour@amperelink.com", password: "Admin@1234", is_main: 0, created_at: "2026-01-12 11:30" }
  ];

  var owners = [
    {
      id: 1, business_name: "Mouawad Generators", full_name: "Elie Mouawad",
      email: "mouawad@amperelink.com", phone: "+961 03 445 112", password: "Owner@123",
      region: "Beirut", status: "active", receipt_width: "58",
      notes: "Flagship demo generator business serving Hamra & Ras Beirut.",
      created_by: 1, deactivated_at: null, created_at: "2025-11-15 10:00"
    },
    {
      id: 2, business_name: "Nour Power", full_name: "Fadi Abi Nour",
      email: "nour@amperelink.com", phone: "+961 70 889 221", password: "Owner@123",
      region: "Metn", status: "active", receipt_width: "80",
      notes: "Secondary active owner proving multi-tenant data isolation.",
      created_by: 1, deactivated_at: null, created_at: "2025-11-20 14:20"
    },
    {
      id: 3, business_name: "Dahieh Power", full_name: "Hassan Berri",
      email: "dahieh@amperelink.com", phone: "+961 71 334 990", password: "Owner@123",
      region: "Haret Hreik", status: "inactive", receipt_width: "58",
      notes: "Deactivated manually — all records preserved until reactivation.",
      created_by: 1, deactivated_at: "2026-12-05 10:15", created_at: "2025-11-22 16:00"
    }
  ];

  var owner_requests = [
    { id: 1, full_name: "Charbel Doueihy", business_name: "Zgharta Power", phone: "+961 70 612 330", email: "zgharta@example.com", region: "North - Zgharta", message: "Operating 2 generators for ~180 subscribers.", status: "new", handled_by: null, created_at: "2026-12-17 09:40" },
    { id: 2, full_name: "Rami Bizri", business_name: "Saida Watt", phone: "+961 76 441 908", email: "saidawatt@example.com", region: "South - Saida", message: "Interested in 58mm thermal printing for 3 collectors.", status: "contacted", handled_by: 1, created_at: "2026-12-14 15:10" },
    { id: 3, full_name: "Antoine Skaff", business_name: "Zahle Grid", phone: "+961 03 982 114", email: "zahlegrid@example.com", region: "Bekaa - Zahle", message: "Need bilingual EN/AR portal for households.", status: "approved", handled_by: 1, created_at: "2026-12-10 12:05" }
  ];

  var neighborhoods = [
    { id: 1, owner_id: 1, name: "Hamra" },
    { id: 2, owner_id: 1, name: "Ras Beirut" },
    { id: 3, owner_id: 1, name: "Clemenceau" },
    { id: 4, owner_id: 2, name: "Jdeideh" },
    { id: 5, owner_id: 2, name: "Sad el Bauchrieh" },
    { id: 6, owner_id: 2, name: "Dekwaneh" },
    { id: 7, owner_id: 3, name: "Haret Hreik" }
  ];

  var plans = [];
  var planTemplates = [
    { amp: 5, fee: 10 },
    { amp: 10, fee: 18 },
    { amp: 15, fee: 25 },
    { amp: 20, fee: 32 }
  ];
  var nextPlanId = 1;
  [1, 2, 3].forEach(function (oid) {
    planTemplates.forEach(function (pt) {
      plans.push({ id: nextPlanId++, owner_id: oid, amperage: pt.amp, monthly_fee: pt.fee, is_active: 1 });
    });
  });

  function findPlan(ownerId, amp) {
    for (var i = 0; i < plans.length; i++) {
      if (plans[i].owner_id === ownerId && plans[i].amperage === amp) return plans[i];
    }
    return plans[0];
  }

  var monthly_settings = [];
  var nextSetId = 1;
  [1, 2, 3].forEach(function (oid) {
    AL.MONTHS_13.forEach(function (m) {
      monthly_settings.push({
        id: nextSetId++, owner_id: oid, bill_month: m.month,
        kwh_price: m.kwh_price, lbp_rate: m.lbp_rate
      });
    });
  });

  function findSetting(ownerId, billMonth) {
    for (var i = 0; i < monthly_settings.length; i++) {
      if (monthly_settings[i].owner_id === ownerId && monthly_settings[i].bill_month === billMonth) return monthly_settings[i];
    }
    return null;
  }

  var collectors = [
    { id: 1, owner_id: 1, full_name: "Rami Haddad", phone: "70123456", password: "Collector@123", is_active: 1 },
    { id: 2, owner_id: 1, full_name: "Bilal Mansour", phone: "71234567", password: "Collector@123", is_active: 1 },
    { id: 3, owner_id: 2, full_name: "Georges Tabet", phone: "76554433", password: "Collector@123", is_active: 1 },
    { id: 4, owner_id: 3, full_name: "Ali Kassem", phone: "81998877", password: "Collector@123", is_active: 1 }
  ];

  var subscribers = [
    // Owner 1 (12 subscribers: AL-1001..AL-1012)
    { id: 1, owner_id: 1, neighborhood_id: 1, plan_id: findPlan(1, 10).id, sub_code: "AL-1001", full_name: "Karim Khoury", phone: "03112233", street: "Bliss St", building: "Cedar Apt", floor: "3", meter_number: "MTR-4401", initial_reading: 1200, password: "Sub@123", status: "active" },
    { id: 2, owner_id: 1, neighborhood_id: 1, plan_id: findPlan(1, 15).id, sub_code: "AL-1002", full_name: "Nadine Chamoun", phone: "70223344", street: "Makdissi St", building: "Al-Nour", floor: "5", meter_number: "MTR-4402", initial_reading: 2150, password: "Sub@123", status: "active" },
    { id: 3, owner_id: 1, neighborhood_id: 1, plan_id: findPlan(1, 5).id, sub_code: "AL-1003", full_name: "Tarek Nassar", phone: "71334455", street: "Sidani St", building: "Horizon", floor: "2", meter_number: "MTR-4403", initial_reading: 980, password: "Sub@123", status: "active" },
    { id: 4, owner_id: 1, neighborhood_id: 1, plan_id: findPlan(1, 20).id, sub_code: "AL-1004", full_name: "Rima Hamadeh", phone: "76445566", street: "Hamra Main", building: "Plaza 1", floor: "6", meter_number: "MTR-4404", initial_reading: 3420, password: "Sub@123", status: "active" },
    { id: 5, owner_id: 1, neighborhood_id: 2, plan_id: findPlan(1, 10).id, sub_code: "AL-1005", full_name: "Sami Harb", phone: "03556677", street: "Manara Corniche", building: "Sea View", floor: "4", meter_number: "MTR-4405", initial_reading: 1840, password: "Sub@123", status: "active" },
    { id: 6, owner_id: 1, neighborhood_id: 2, plan_id: findPlan(1, 10).id, sub_code: "AL-1006", full_name: "Lina Chahine", phone: "81667788", street: "Jeanne d'Arc", building: "Yasmin", floor: "1", meter_number: "MTR-4406", initial_reading: 1510, password: "Sub@123", status: "active" },
    { id: 7, owner_id: 1, neighborhood_id: 2, plan_id: findPlan(1, 15).id, sub_code: "AL-1007", full_name: "Walid Talhouk", phone: "70778899", street: "Sadat St", building: "Olive Tree", floor: "3", meter_number: "MTR-4407", initial_reading: 2630, password: "Sub@123", status: "active" },
    { id: 8, owner_id: 1, neighborhood_id: 2, plan_id: findPlan(1, 5).id, sub_code: "AL-1008", full_name: "Ziad Boustany", phone: "71889900", street: "Madame Curie", building: "Linden", floor: "2", meter_number: "MTR-4408", initial_reading: 740, password: "Sub@123", status: "active" },
    { id: 9, owner_id: 1, neighborhood_id: 3, plan_id: findPlan(1, 15).id, sub_code: "AL-1009", full_name: "Hala Frem", phone: "76990011", street: "Clemenceau St", building: "Berytus", floor: "7", meter_number: "MTR-4409", initial_reading: 2890, password: "Sub@123", status: "active" },
    { id: 10, owner_id: 1, neighborhood_id: 3, plan_id: findPlan(1, 10).id, sub_code: "AL-1010", full_name: "Marwan Saab", phone: "03221144", street: "May Ziadeh", building: "Gardenia", floor: "4", meter_number: "MTR-4410", initial_reading: 1620, password: "Sub@123", status: "active" },
    { id: 11, owner_id: 1, neighborhood_id: 3, plan_id: findPlan(1, 20).id, sub_code: "AL-1011", full_name: "Dina Rizk", phone: "70332255", street: "Spears St", building: "Crown", floor: "8", meter_number: "MTR-4411", initial_reading: 4100, password: "Sub@123", status: "active" },
    { id: 12, owner_id: 1, neighborhood_id: 3, plan_id: findPlan(1, 10).id, sub_code: "AL-1012", full_name: "Jad Karam", phone: "81443366", street: "Mexique St", building: "Raya", floor: "2", meter_number: "MTR-4412", initial_reading: 1390, password: "Sub@123", status: "active" },
    // Owner 2 (4 subscribers)
    { id: 13, owner_id: 2, neighborhood_id: 4, plan_id: findPlan(2, 10).id, sub_code: "AL-1013", full_name: "Joseph Hobeika", phone: "03771122", street: "Main Rd", building: "Mar Takla", floor: "2", meter_number: "MTR-8801", initial_reading: 1100, password: "Sub@123", status: "active" },
    { id: 14, owner_id: 2, neighborhood_id: 5, plan_id: findPlan(2, 15).id, sub_code: "AL-1014", full_name: "Carla Maalouf", phone: "70771133", street: "Bauchrieh Sq", building: "Saint Jean", floor: "5", meter_number: "MTR-8802", initial_reading: 2300, password: "Sub@123", status: "active" },
    { id: 15, owner_id: 2, neighborhood_id: 6, plan_id: findPlan(2, 5).id, sub_code: "AL-1015", full_name: "Elio Aoun", phone: "71771144", street: "Dekwaneh Hwy", building: "Pine", floor: "1", meter_number: "MTR-8803", initial_reading: 850, password: "Sub@123", status: "active" },
    { id: 16, owner_id: 2, neighborhood_id: 4, plan_id: findPlan(2, 20).id, sub_code: "AL-1016", full_name: "Rita Saliba", phone: "76771155", street: "Jdeideh Ctr", building: "Metn Tower", floor: "6", meter_number: "MTR-8804", initial_reading: 3150, password: "Sub@123", status: "active" },
    // Owner 3 (Inactive — 3 subscribers)
    { id: 17, owner_id: 3, neighborhood_id: 7, plan_id: findPlan(3, 10).id, sub_code: "AL-1017", full_name: "Mahdi Haidar", phone: "81881101", street: "Haret Hreik", building: "Al-Salam", floor: "3", meter_number: "MTR-9901", initial_reading: 1400, password: "Sub@123", status: "active" },
    { id: 18, owner_id: 3, neighborhood_id: 7, plan_id: findPlan(3, 5).id, sub_code: "AL-1018", full_name: "Zeinab Fawaz", phone: "70881102", street: "Old Saida Rd", building: "Noor", floor: "1", meter_number: "MTR-9902", initial_reading: 910, password: "Sub@123", status: "active" },
    { id: 19, owner_id: 3, neighborhood_id: 7, plan_id: findPlan(3, 15).id, sub_code: "AL-1019", full_name: "Hussein Jaber", phone: "71881103", street: "Boulvard", building: "Qods", floor: "4", meter_number: "MTR-9903", initial_reading: 2050, password: "Sub@123", status: "active" }
  ];

  var readings = [];
  var bills = [];
  var payments = [];
  var nextReadId = 1, nextBillId = 1, nextPayId = 1;

  function planFeeOf(sub) {
    for (var i = 0; i < plans.length; i++) {
      if (plans[i].id === sub.plan_id) return plans[i];
    }
    return { amperage: 10, monthly_fee: 18 };
  }

  function addReadingBill(sub, mObj, kwhUsed, opts) {
    opts = opts || {};
    var setting = findSetting(sub.owner_id, mObj.month);
    var p = planFeeOf(sub);

    // Find latest previous reading
    var prevReading = sub.initial_reading;
    for (var i = readings.length - 1; i >= 0; i--) {
      if (readings[i].subscriber_id === sub.id) {
        prevReading = readings[i].current_reading;
        break;
      }
    }

    var currReading = r2(prevReading + kwhUsed);
    var reading = {
      id: nextReadId++,
      subscriber_id: sub.id,
      setting_id: setting.id,
      collector_id: opts.collector_id !== undefined ? opts.collector_id : 1,
      previous_reading: prevReading,
      current_reading: currReading,
      kwh_used: r2(kwhUsed),
      is_flagged: opts.is_flagged ? 1 : 0,
      reading_date: mObj.month + "-" + (opts.day || "28") + " 11:30"
    };
    readings.push(reading);

    // Carry over latest unpaid/partial bill
    var prevBalance = 0;
    for (var j = bills.length - 1; j >= 0; j--) {
      if (bills[j].subscriber_id === sub.id) {
        if (bills[j].status === "unpaid" || bills[j].status === "partial") {
          prevBalance = bills[j].remaining;
          bills[j].status = "carried";
        }
        break;
      }
    }

    var consumption = r2(kwhUsed * setting.kwh_price);
    var totalDue = r2(p.monthly_fee + consumption + prevBalance);
    var bill = {
      id: nextBillId++,
      subscriber_id: sub.id,
      reading_id: reading.id,
      setting_id: setting.id,
      plan_fee: p.monthly_fee,
      kwh_used: r2(kwhUsed),
      kwh_price: setting.kwh_price,
      consumption_amount: consumption,
      previous_balance: r2(prevBalance),
      total_due: totalDue,
      amount_paid: 0,
      remaining: totalDue,
      status: "unpaid",
      created_at: reading.reading_date
    };
    bills.push(bill);
    return bill;
  }

  function addPay(bill, mMonth, amountUsd, method, collectorId, paidAt) {
    var pid = nextPayId++;
    var setting = monthly_settings.filter(function (s) { return s.id === bill.setting_id; })[0];
    var rcNo = "RC-" + mMonth.replace("-", "") + "-" + ("00000" + pid).slice(-5);
    var pay = {
      id: pid,
      bill_id: bill.id,
      collector_id: collectorId,
      receipt_no: rcNo,
      amount_usd: r2(amountUsd),
      method: method,
      lbp_rate: setting.lbp_rate,
      paid_at: paidAt || (mMonth + "-03 10:15")
    };
    payments.push(pay);
    bill.amount_paid = r2(bill.amount_paid + amountUsd);
    bill.remaining = r2(Math.max(0, bill.total_due - bill.amount_paid));
    bill.status = bill.remaining <= 0.001 ? "paid" : "partial";
    return pay;
  }

  // Generate 12 closed months (2025-12 .. 2026-11) for all subscribers
  var seasonalFactor = [1.05, 1.15, 1.10, 0.90, 0.80, 0.90, 1.20, 1.35, 1.40, 1.15, 0.92, 1.00];
  subscribers.forEach(function (sub) {
    var p = planFeeOf(sub);
    var baseKwh = p.amperage === 5 ? 75 : (p.amperage === 10 ? 125 : (p.amperage === 15 ? 200 : 285));
    var colId = sub.owner_id === 1 ? (sub.id % 2 === 1 ? 1 : 2) : (sub.owner_id === 2 ? 3 : 4);

    for (var mi = 0; mi < 12; mi++) {
      var mObj = AL.MONTHS_13[mi];
      var kwh = Math.round(baseKwh * seasonalFactor[mi] * (0.88 + rng() * 0.24));
      if (sub.id === 1 && mi === 11) kwh = 135; // Nov 2026 for AL-1001
      var bill = addReadingBill(sub, mObj, kwh, { collector_id: colId, day: "27" });

      // Deterministic payment history; leave a few partial/unpaid in 2026-11 to show carry-over
      if (sub.id === 1 && mi === 11) {
        addPay(bill, mObj.month, r2(bill.total_due - 22), "cash", colId, "2026-11-04 12:10");
      } else if ((sub.id === 7 || sub.id === 10) && mi === 11) {
        // Leave unpaid -> will carry over when Collector reads Dec 2026 live!
      } else if (sub.id === 9 && mi === 11) {
        addPay(bill, mObj.month, r2(bill.total_due * 0.5), "whish", colId, "2026-11-05 16:40");
      } else {
        var method = rng() < 0.65 ? "cash" : "whish";
        addPay(bill, mObj.month, bill.total_due, method, colId, mObj.month + "-03 14:20");
      }
    }
  });

  // Current open month: 2026-12
  var decObj = AL.MONTHS_13[12];
  // Owner 1: AL-1001..AL-1006 read, AL-1007..AL-1012 UNREAD for live Collector demo!
  var b1 = addReadingBill(subscribers[0], decObj, 140, { collector_id: 1, day: "18" });
  addPay(b1, decObj.month, 60.00, "whish", 1, "2026-12-19 10:22"); // partial Whish! remaining $85.00

  addReadingBill(subscribers[1], decObj, 210, { collector_id: 2, day: "18" }); // unpaid (editable by owner!)
  addReadingBill(subscribers[2], decObj, 195, { collector_id: 1, day: "18", is_flagged: 1 }); // FLAGGED high reading (5A!)
  var b4 = addReadingBill(subscribers[3], decObj, 290, { collector_id: 2, day: "18" });
  addPay(b4, decObj.month, b4.total_due, "cash", 2, "2026-12-19 11:05"); // paid (locked from owner correction!)
  addReadingBill(subscribers[4], decObj, 128, { collector_id: 1, day: "18" }); // unpaid
  var b6 = addReadingBill(subscribers[5], decObj, 118, { collector_id: 2, day: "18" });
  addPay(b6, decObj.month, 50.00, "cash", 2, "2026-12-19 15:40"); // partial

  // Owner 2: 2 read, 2 unread
  var b13 = addReadingBill(subscribers[12], decObj, 130, { collector_id: 3, day: "18" });
  addPay(b13, decObj.month, b13.total_due, "whish", 3, "2026-12-19 13:15");
  addReadingBill(subscribers[13], decObj, 215, { collector_id: 3, day: "18" });

  // Owner 3 (Inactive): 1 historical dec bill preserved
  addReadingBill(subscribers[16], decObj, 120, { collector_id: 4, day: "02" });

  // 12 & 13: Home Profiles & Appliances
  var home_profiles = [
    {
      id: 1, subscriber_id: 1, edl_hours_per_day: 4,
      edl_start_1: "06:00", edl_end_1: "08:00", edl_start_2: "18:00", edl_end_2: "20:00",
      has_solar: 0, solar_kw: 0, battery_kwh: 0, target_budget: 60
    },
    {
      id: 2, subscriber_id: 2, edl_hours_per_day: 4,
      edl_start_1: "06:00", edl_end_1: "08:00", edl_start_2: "18:00", edl_end_2: "20:00",
      has_solar: 1, solar_kw: 3.0, battery_kwh: 5.0, target_budget: 45
    }
  ];

  var home_appliances = [
    // AL-1001 (8 appliances)
    { id: 1, subscriber_id: 1, name: "fridge", watts: 150, quantity: 1, hours_per_day: 24, duty_cycle: 0.40, is_shiftable: 0 },
    { id: 2, subscriber_id: 1, name: "ac_1ton", watts: 1100, quantity: 2, hours_per_day: 4, duty_cycle: 0.70, is_shiftable: 0 },
    { id: 3, subscriber_id: 1, name: "water_heater", watts: 1500, quantity: 1, hours_per_day: 1.5, duty_cycle: 1.00, is_shiftable: 1 },
    { id: 4, subscriber_id: 1, name: "washing_machine", watts: 500, quantity: 1, hours_per_day: 1, duty_cycle: 1.00, is_shiftable: 1 },
    { id: 5, subscriber_id: 1, name: "microwave", watts: 1000, quantity: 1, hours_per_day: 0.5, duty_cycle: 1.00, is_shiftable: 0 },
    { id: 6, subscriber_id: 1, name: "tv", watts: 100, quantity: 1, hours_per_day: 5, duty_cycle: 1.00, is_shiftable: 0 },
    { id: 7, subscriber_id: 1, name: "led_lights", watts: 10, quantity: 8, hours_per_day: 6, duty_cycle: 1.00, is_shiftable: 0 },
    { id: 8, subscriber_id: 1, name: "router", watts: 10, quantity: 1, hours_per_day: 24, duty_cycle: 1.00, is_shiftable: 0 },
    // AL-1002 (Solar subscriber)
    { id: 9, subscriber_id: 2, name: "fridge", watts: 150, quantity: 1, hours_per_day: 24, duty_cycle: 0.40, is_shiftable: 0 },
    { id: 10, subscriber_id: 2, name: "ac_1ton", watts: 1100, quantity: 1, hours_per_day: 5, duty_cycle: 0.70, is_shiftable: 0 },
    { id: 11, subscriber_id: 2, name: "washing_machine", watts: 500, quantity: 1, hours_per_day: 1.5, duty_cycle: 1.00, is_shiftable: 1 },
    { id: 12, subscriber_id: 2, name: "dishwasher", watts: 1200, quantity: 1, hours_per_day: 1, duty_cycle: 1.00, is_shiftable: 1 },
    { id: 13, subscriber_id: 2, name: "tv", watts: 100, quantity: 2, hours_per_day: 4, duty_cycle: 1.00, is_shiftable: 0 },
    { id: 14, subscriber_id: 2, name: "led_lights", watts: 10, quantity: 10, hours_per_day: 6, duty_cycle: 1.00, is_shiftable: 0 }
  ];

  // 14: Seeded AI Plans (1 owner + 1 home, both source='fallback')
  var ownerInput = {
    fuel_price_per_liter: 1.10,
    fuel_liters_available: 2000,
    generators: [150, 80],
    edl_hours_per_day: 4,
    edl_start_1: "06:00", edl_end_1: "08:00",
    edl_start_2: "18:00", edl_end_2: "20:00",
    supply_mode: "rationing",
    target_supply_hours: 20,
    hours_since_oil_change: 210,
    oil_interval_hours: 250,
    oil_change_cost: 95
  };
  var ownerCtx = { hist_daily_kwh: 920, kwh_price: 0.75, fixed_fees_month: 220 };
  var ownerCalc = AL.ownerPlanCalc(ownerInput, ownerCtx);
  var ownerRes = AL.buildOwnerPlanResult(ownerInput, ownerCalc, "en", "fallback");

  var hp1 = home_profiles[0];
  var ha1 = home_appliances.filter(function (a) { return a.subscriber_id === 1; });
  var homeCalc = AL.homePlanCalc(hp1, ha1, { plan_fee: 18, kwh_price: 0.75, amperage: 10 });
  var homeRes = AL.buildHomePlanResult(hp1, ha1, homeCalc, "en", "fallback");

  var ai_plans = [
    {
      id: 1, plan_type: "owner", owner_id: 1, subscriber_id: null,
      input_json: ownerInput, calc_json: ownerCalc, result_json: ownerRes,
      source: "fallback", model: null, language: "en", created_at: "2026-12-18 09:00"
    },
    {
      id: 2, plan_type: "home", owner_id: 1, subscriber_id: 1,
      input_json: { profile: hp1, appliances: ha1 }, calc_json: homeCalc, result_json: homeRes,
      source: "fallback", model: null, language: "en", created_at: "2026-12-18 14:30"
    }
  ];

  return {
    admins: admins,
    owners: owners,
    owner_requests: owner_requests,
    neighborhoods: neighborhoods,
    plans: plans,
    monthly_settings: monthly_settings,
    collectors: collectors,
    subscribers: subscribers,
    readings: readings,
    bills: bills,
    payments: payments,
    home_profiles: home_profiles,
    home_appliances: home_appliances,
    ai_plans: ai_plans,
    counters: {
      admin: 3, owner: 4, request: 4, neighborhood: 8, plan: nextPlanId,
      setting: nextSetId, collector: 5, subscriber: 20, reading: nextReadId,
      bill: nextBillId, payment: nextPayId, home_profile: 3, home_appliance: 15, ai_plan: 3
    },
    // Simultaneous multi-role sessions (distinct keys matching PHP $_SESSION)
    sessions: {
      admin_id: 1,
      owner_id: 1,
      collector_id: 1,
      subscriber_id: 1
    },
    ui: {
      app: "landing",          // landing | admin | owner | collector | customer
      lang: "en",              // en | ar
      theme: "light",          // light | dark
      wireframe: "styled",     // styled | blueprint
      showNotes: false,
      phoneFrame: true,
      aiSimulateMode: "ai",    // ai | fallback (presenter toggle to demo Gemini vs offline)
      adminPage: "dashboard",
      ownerPage: "dashboard",
      colPage: "list",         // list | subscriber | receipt | profile
      colSubId: null,
      colReceiptPayId: null,
      custPage: "dashboard",   // dashboard | receipts | my_home | ai_planner | profile
      custReceiptPayId: null
    }
  };
};

AL.loadState = function () {
  try {
    var raw = localStorage.getItem(AL.STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.owners && parsed.subscribers && parsed.ui) {
        return parsed;
      }
    }
  } catch (e) {}
  var fresh = AL.createSeedData();
  AL.saveState(fresh);
  return fresh;
};

AL.saveState = function (st) {
  try {
    localStorage.setItem(AL.STORAGE_KEY, JSON.stringify(st));
  } catch (e) {}
};

AL.resetState = function () {
  var fresh = AL.createSeedData();
  AL.saveState(fresh);
  AL.state = fresh;
  return fresh;
};
