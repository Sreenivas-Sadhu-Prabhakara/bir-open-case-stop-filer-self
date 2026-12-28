/* BIR open-case / stop-filer self-audit — pure logic. No DOM, no network.
   Loaded as a browser global (window.OpenCase, after rules.js) and as a CommonJS module for node --test.

   From a registration date and the tax types on the Certificate of Registration (Form 2303) it
   derives every return the BIR would expect, period by period, from the later of the registration
   date and RULES.coverageStart up to "today" (always passed in by the caller, taken at the moment
   of use). Each return is then one of:
     gap       due date has passed and the user has not ticked it as filed
     check     same, but 2551Q for an individual on the 8% option: BIR may still expect it
     filed     ticked as filed by the user (their own claim, not verified)
     dueToday  due today: can still be filed on time
     upcoming  its period has started but it is not yet due
   Dates are ISO "YYYY-MM-DD"; arithmetic goes through Date.UTC so no time zone shifts a day. */
(function (root) {
  "use strict";
  var RULES = typeof module === "object" && module.exports ? require("./rules.js") : root.RULES;

  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /* ---- dates (same helpers as the BIR deadline calendar, MSME-199) ---- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  /* month and day may overflow or underflow: Date.UTC normalises them */
  function iso(y, m, d) {
    var t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() + "-" + pad(t.getUTCMonth() + 1) + "-" + pad(t.getUTCDate());
  }
  function parts(s) { return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) }; }
  function addDays(s, n) { var p = parts(s); return iso(p.y, p.m, p.d + n); }
  function weekday(s) { var p = parts(s); return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); }
  function monthEnd(y, m) { return iso(y, m + 1, 0); }
  function isDate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = parts(s);
    return p.y >= 1900 && iso(p.y, p.m, p.d) === s;
  }
  function human(s) { var p = parts(s); return DAYS[weekday(s)] + " " + p.d + " " + MON[p.m - 1] + " " + p.y; }
  function localToday(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /* Easter Sunday, Gregorian (Meeus–Jones–Butcher). */
  function easter(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    return iso(year, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
  }
  /* Fixed-rule nationwide holidays only. Holidays set by yearly proclamation are not known. */
  function holidays(year) {
    var e = easter(year), heroes = monthEnd(year, 8);
    while (weekday(heroes) !== 1) heroes = addDays(heroes, -1); // last Monday of August
    var map = {};
    [[iso(year, 1, 1), "New Year's Day"], [addDays(e, -3), "Maundy Thursday"], [addDays(e, -2), "Good Friday"],
      [iso(year, 4, 9), "Araw ng Kagitingan"], [iso(year, 5, 1), "Labor Day"], [iso(year, 6, 12), "Independence Day"],
      [iso(year, 8, 21), "Ninoy Aquino Day"], [heroes, "National Heroes Day"], [iso(year, 11, 1), "All Saints' Day"],
      [iso(year, 11, 30), "Bonifacio Day"], [iso(year, 12, 8), "Feast of the Immaculate Conception"],
      [iso(year, 12, 25), "Christmas Day"], [iso(year, 12, 30), "Rizal Day"], [iso(year, 12, 31), "Last day of the year"]
    ].forEach(function (h) { map[h[0]] = h[1]; });
    return map;
  }
  var holidayCache = {};
  function holidayName(s) {
    var y = +s.slice(0, 4);
    if (!holidayCache[y]) holidayCache[y] = holidays(y);
    return holidayCache[y][s] || "";
  }
  function nextWorkingDay(s) {
    while (weekday(s) === 0 || weekday(s) === 6 || holidayName(s)) s = addDays(s, 1);
    return s;
  }

  function fail(msg) { throw new RangeError(msg); }
  var TYPE = {};
  RULES.taxTypes.forEach(function (t) { TYPE[t.key] = t; });

  /* ---- input checks: every bad input is refused with a message, never defaulted ---- */
  function normalise(profile, today) {
    var p = profile || {};
    if (!isDate(today)) fail("Today's date could not be read.");
    if (p.entity !== "individual" && p.entity !== "corp") fail("Choose whether you are an individual or a corporation / partnership.");
    if (!isDate(p.registered)) fail("Enter your BIR registration date (it is on your Certificate of Registration, Form 2303).");
    if (p.registered > today) fail("The registration date " + human(p.registered) + " is after today.");
    var fy = p.entity === "corp" && p.fyEnd != null && p.fyEnd !== "" ? Number(p.fyEnd) : 12;
    if (!Number.isInteger(fy) || fy < 1 || fy > 12) fail("The fiscal year-end month must be 1 to 12.");
    var size = p.size == null ? "" : String(p.size);
    if (size && !RULES.sizes.some(function (s) { return s.key === size; })) fail("Unknown taxpayer size.");
    var types = {}, any = false, tt = p.taxTypes || {};
    Object.keys(tt).forEach(function (k) { if (!TYPE[k]) fail("Unknown tax type: " + k + "."); });
    RULES.taxTypes.forEach(function (t) {
      var v = tt[t.key];
      if (!v || !v.on) return;
      var from = v.from || p.registered, to = v.to || "";
      if (!isDate(from)) fail(t.label + ": the start date could not be read.");
      if (from < p.registered) fail(t.label + ": it cannot start before the registration date (" + human(p.registered) + ").");
      if (to && !isDate(to)) fail(t.label + ": the date it was removed could not be read.");
      if (to && to < from) fail(t.label + ": the date it was removed is before the date it started.");
      types[t.key] = { from: from, to: to };
      any = true;
    });
    if (!any) fail("Tick at least one tax type from your COR. With none ticked there is nothing to check.");
    return { entity: p.entity, registered: p.registered, fy: fy, size: size,
      eightPct: p.entity === "individual" && !!p.eightPct, types: types, today: today };
  }

  /* ---- periods of one form in taxable year Y (fiscal forms) or calendar year Y ---- */
  function periodsOf(f, c, Y) {
    var fy = f.fiscal ? c.fy : 12, out = [], k, m;
    function yearLabel() {
      return fy === 12 ? (f.fiscal ? "Taxable year " : "Calendar year ") + Y : "Fiscal year ended " + human(monthEnd(Y, fy)).slice(4);
    }
    if (f.period === "year") {
      out.push({ start: addDays(monthEnd(Y - 1, fy), 1), end: monthEnd(Y, fy), label: yearLabel() });
    } else if (f.period === "quarter") {
      for (k = 1; k <= 4; k++) {
        if (f.only && f.only.indexOf(k) < 0) continue;
        var end = monthEnd(Y, fy - 12 + 3 * k), e = parts(end);
        out.push({ start: addDays(monthEnd(Y, fy - 12 + 3 * (k - 1)), 1), end: end,
          label: fy === 12 ? "Q" + k + " " + Y + " (" + MON[e.m - 3] + "–" + MON[e.m - 1] + ")"
            : "Fiscal Q" + k + ", quarter ended " + human(end).slice(4) });
      }
    } else {
      for (m = 1; m <= 12; m++) {
        if (f.only && f.only.indexOf(((m - 1) % 3) + 1) < 0) continue;
        out.push({ start: iso(Y, m, 1), end: monthEnd(Y, m), label: MONTHS[m - 1] + " " + Y, december: m === 12 });
      }
    }
    return out;
  }

  function statutoryDue(f, period) {
    var r = period.december && f.decemberDue ? f.decemberDue : f.due;
    if (!r) fail("Rule data error: " + f.form + " has no due-date rule for " + period.label + ".");
    if (r.days != null) return addDays(period.end, r.days);
    var e = parts(period.end), last = monthEnd(e.y, e.m + r.months);
    if (r.day === "last") return last;
    return iso(e.y, e.m + r.months, Math.min(r.day, parts(last).d));
  }

  /* ---- the self-audit ---- */
  function derive(profile, filed, today) {
    var c = normalise(profile, today), start = RULES.coverageStart, items = [], warnings = [];
    filed = filed || {};
    RULES.forms.forEach(function (f) {
      var w = c.types[f.taxType];
      if (!w || (f.entity && f.entity !== c.entity)) return;
      for (var Y = +start.slice(0, 4); Y <= +today.slice(0, 4) + 1; Y++) {
        periodsOf(f, c, Y).forEach(function (p) {
          if (p.start < start || p.start > today) return;            // outside coverage, or not begun
          if (p.end < w.from || (w.to && p.start > w.to)) return;     // tax type not active in it
          if ((f.from && p.start < f.from) || (f.to && p.start > f.to)) return; // form not in force
          var statutory = statutoryDue(f, p), due = nextWorkingDay(statutory), id = f.form + "|" + p.end;
          var state = filed[id] === true ? "filed" : due > today ? "upcoming" : due === today ? "dueToday"
            : f.taxType === "pt" && c.eightPct ? "check" : "gap";
          items.push({ id: id, form: f.form, title: f.title, taxType: f.taxType, period: p.label,
            periodStart: p.start, periodEnd: p.end, taxYear: Y, statutory: statutory, due: due,
            moved: due !== statutory, movedWhy: due !== statutory ? (holidayName(statutory) || "weekend") : "",
            state: state, pastDue: due < today });
        });
      }
    });
    items.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : a.form < b.form ? -1 : a.form > b.form ? 1 : 0; });

    var counts = { gap: 0, check: 0, filed: 0, dueToday: 0, upcoming: 0, pastDue: 0 }, byYear = {}, ids = {};
    items.forEach(function (it) {
      counts[it.state]++; ids[it.id] = true;
      if (it.pastDue) counts.pastDue++;
      var y = byYear[it.taxYear] || (byYear[it.taxYear] = { year: it.taxYear, pastDue: 0, gap: 0, check: 0, filed: 0 });
      if (it.pastDue) y.pastDue++;
      if (it.state === "gap" || it.state === "check" || it.state === "filed") y[it.state]++;
    });
    var orphanTicks = Object.keys(filed).filter(function (k) { return filed[k] === true && !ids[k]; }).length;

    if (!c.types.income) warnings.push("Income tax is not ticked. Almost every registered business has it on its COR: check yours, or the result leaves out the income tax returns.");
    if (c.types.vat && c.types.pt) {
      var a = c.types.vat, b = c.types.pt;
      if ((!a.to || a.to >= b.from) && (!b.to || b.to >= a.from))
        warnings.push("VAT and percentage tax are both active over the same dates. That is unusual unless your business also pays a special percentage tax: check your COR and the dates each was added or removed.");
    }
    Object.keys(c.types).forEach(function (k) {
      if (c.types[k].from > today) warnings.push(TYPE[k].label + " starts after today, so nothing is due for it yet.");
    });

    return {
      asOf: today, coverageStart: start, profile: c, items: items, counts: counts, warnings: warnings,
      years: Object.keys(byYear).sort().map(function (y) { return byYear[y]; }),
      uncovered: c.registered < start ? { from: c.registered, to: addDays(start, -1) } : null,
      notTicked: RULES.taxTypes.filter(function (t) { return !c.types[t.key]; }).map(function (t) { return t.label; }),
      orphanTicks: orphanTicks
    };
  }

  /* ---- the one-time micro abatement (RR 4-2026): pointer only, never a promise ---- */
  function abatement(result, size) {
    var A = RULES.abatement, today = result.asOf, years = {};
    result.items.forEach(function (it) {
      if ((it.state === "gap" || it.state === "check") && it.due <= A.openAt) years[it.taxYear] = true;
    });
    var list = Object.keys(years).map(Number).sort();
    var out = { years: list, applyBy: A.applyBy, amountCentavos: 0, alsoUncovered: !!result.uncovered };
    if (today > A.applyBy) out.status = "closed";
    else if (!list.length) out.status = "none";
    else if (!size) out.status = "noSize";
    else if (size !== "micro") out.status = "notMicro";
    else { out.status = "open"; out.amountCentavos = list.length * A.perYearCentavos; }
    return out;
  }

  /* integer centavos -> "₱10,000.00" (no floats touch the amount) */
  function fmtPHP(centavos) {
    if (!Number.isSafeInteger(centavos) || centavos < 0) fail("Amount must be a whole number of centavos.");
    var s = String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return "₱" + s + "." + pad(centavos % 100);
  }

  var STATE_TEXT = {
    gap: "Likely gap: not ticked as filed",
    check: "Check with your RDO (8% option, COR may still list percentage tax)",
    filed: "Ticked as filed by you (not verified)",
    dueToday: "Due today",
    upcoming: "Not due yet"
  };

  function csvCell(v) { v = String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(result) {
    var rows = [["Draft self-check as of " + result.asOf + ". Periods from " + result.coverageStart +
      " only. Your ticks are your own claim. Not a BIR record: ask your RDO for your open-case list."],
      ["Tax year", "Form", "Return", "Period", "Due by rule", "Due (next working day)", "Status"]];
    result.items.forEach(function (it) {
      rows.push([it.taxYear, it.form, it.title, it.period, it.statutory, it.due, STATE_TEXT[it.state]]);
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  var api = {
    RULES: RULES, STATE_TEXT: STATE_TEXT,
    iso: iso, addDays: addDays, monthEnd: monthEnd, isDate: isDate, human: human, localToday: localToday,
    easter: easter, holidays: holidays, nextWorkingDay: nextWorkingDay,
    normalise: normalise, statutoryDue: statutoryDue, derive: derive, abatement: abatement,
    fmtPHP: fmtPHP, toCSV: toCSV
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OpenCase = api;
})(typeof self !== "undefined" ? self : this);
