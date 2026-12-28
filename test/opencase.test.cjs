"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../assets/opencase.js");

const on = (from, to) => ({ on: true, from: from || "", to: to || "" });
/* The worked example, hand-calculated in README: individual, registered 10 Mar 2025,
   income tax and percentage tax from registration, compensation withholding from 1 Jul 2025. */
const example = () => ({ entity: "individual", registered: "2025-03-10", size: "micro",
  taxTypes: { income: on(), pt: on(), wc: on("2025-07-01") } });
const TODAY = "2026-12-29";
const of = (r, form) => r.items.filter((i) => i.form === form);

test("worked example: every expected return, counted and dated by hand", () => {
  const r = O.derive(example(), {}, TODAY);
  assert.deepEqual(of(r, "1701Q").map((i) => i.due),
    ["2025-05-15", "2025-08-15", "2025-11-17", "2026-05-15", "2026-08-17", "2026-11-16"]); // Sat/Sun rolled to Monday
  assert.deepEqual(of(r, "2551Q").map((i) => i.due),
    ["2025-04-25", "2025-07-25", "2025-10-27", "2026-01-26", "2026-04-27", "2026-07-27", "2026-10-26", "2027-01-25"]);
  const c = of(r, "1601-C");
  assert.equal(c.length, 18); // Jul 2025 .. Dec 2026
  assert.equal(c[0].period, "July 2025");
  assert.equal(c[0].due, "2025-08-11"); // 10 Aug 2025 is a Sunday
  assert.equal(c.find((i) => i.period === "December 2025").due, "2026-01-15"); // December on 15 January
  assert.deepEqual(of(r, "1604-C").map((i) => i.due), ["2026-02-02", "2027-02-01"]);
  assert.deepEqual(of(r, "1701 / 1701A").map((i) => i.due), ["2026-04-15", "2027-04-15"]);
  assert.equal(r.counts.pastDue, 32);
  assert.equal(r.counts.gap, 32);
  assert.equal(r.counts.upcoming, 4);
  assert.equal(r.uncovered, null);
  assert.deepEqual(r.years.map((y) => [y.year, y.gap]), [[2025, 15], [2026, 17]]);
});

/* Mislead 1: a false all-clear from missing inputs. */
test("no tax type ticked is refused, a missing income tax is warned, unticked types are named", () => {
  assert.throws(() => O.derive({ entity: "individual", registered: "2025-03-10", taxTypes: {} }, {}, TODAY), /Tick at least one/);
  const r = O.derive({ entity: "individual", registered: "2025-03-10", taxTypes: { pt: on() } }, {}, TODAY);
  assert.match(r.warnings.join(" "), /Income tax is not ticked/);
  assert.ok(r.notTicked.includes("Withholding tax — compensation"));
  assert.throws(() => O.derive({ entity: "individual", registered: "2025-03-10", taxTypes: { bogus: on() } }, {}, TODAY), /Unknown tax type/);
});

/* Mislead 2: years before the tool's coverage silently read as clear. */
test("periods before coverage are reported as not checked, never listed and never cleared", () => {
  const p = example(); p.registered = "2019-06-01";
  const r = O.derive(p, {}, TODAY);
  assert.deepEqual(r.uncovered, { from: "2019-06-01", to: "2023-12-31" });
  assert.ok(r.items.every((i) => i.periodStart >= "2024-01-01"));
  assert.equal(of(r, "1701 / 1701A")[0].period, "Taxable year 2024"); // TY2023 return (due Apr 2024) is not claimed checked
  // a fiscal year straddling the coverage start is left out, not half-counted
  const corp = O.derive({ entity: "corp", registered: "2020-01-01", fyEnd: 6, taxTypes: { income: on() } }, {}, TODAY);
  const annual = of(corp, "1702-RT / EX / MX");
  assert.equal(annual[0].period, "Fiscal year ended 30 Jun 2025");
  assert.ok(corp.items.every((i) => i.periodStart >= "2024-01-01"));
});

/* Mislead 3: demanding a form that no longer exists, or a rule with no date. */
test("ended forms are never demanded inside coverage", () => {
  const r = O.derive({ entity: "individual", registered: "2020-01-01", taxTypes: { income: on(), vat: on(), we: on(), wf: on(), wc: on() } }, {}, TODAY);
  const forms = new Set(r.items.map((i) => i.form));
  for (const ended of ["2550M", "0605 (annual registration fee)"]) assert.equal(forms.has(ended), false);
  for (const live of ["2550Q", "0619-E", "1601-EQ", "1604-E", "0619-F", "1601-FQ", "1604-F"]) assert.ok(forms.has(live), live);
  // 0619-E only for the first two months of a quarter: never for March
  assert.equal(r.items.some((i) => i.form === "0619-E" && i.period.startsWith("March")), false);
  const f2550M = O.RULES.forms.find((f) => f.form === "2550M");
  assert.throws(() => O.statutoryDue(f2550M, { end: "2022-01-31", label: "January 2022" }), /no due-date rule/);
});

/* Mislead 4: due-date edges — counting a return late on its due date, or missing a roll-forward. */
test("a return due today is not a gap; the next day it is", () => {
  const p = { entity: "individual", registered: "2025-03-10", taxTypes: { income: on() } };
  const q1 = (t) => O.derive(p, {}, t).items.find((i) => i.form === "1701Q" && i.period.startsWith("Q1 2025"));
  assert.equal(q1("2025-05-14").state, "upcoming");
  assert.equal(q1("2025-05-15").state, "dueToday");
  assert.equal(q1("2025-05-16").state, "gap");
  // a period that has not begun produces nothing at all
  assert.equal(O.derive(p, {}, "2025-03-31").items.filter((i) => i.form === "1701Q").length, 1);
});

test("weekend and holiday roll-forward", () => {
  assert.equal(O.nextWorkingDay("2025-12-30"), "2026-01-02"); // Rizal Day, last day of year, New Year
  assert.equal(O.nextWorkingDay("2026-04-09"), "2026-04-10"); // Araw ng Kagitingan
  assert.equal(O.nextWorkingDay("2026-04-02"), "2026-04-06"); // Maundy Thu, Good Fri, weekend
  assert.deepEqual([2024, 2025, 2026].map(O.easter), ["2024-03-31", "2025-04-20", "2026-04-05"]);
  const r = O.derive(example(), {}, TODAY);
  const moved = r.items.find((i) => i.form === "1701Q" && i.due === "2025-11-17");
  assert.equal(moved.statutory, "2025-11-15");
  assert.equal(moved.movedWhy, "weekend");
  // fiscal year ending February: the VAT quarter ended 30 Nov 2025 is due 25 Dec, Christmas Day
  const xmas = O.derive({ entity: "corp", registered: "2024-03-01", fyEnd: 2, taxTypes: { vat: on() } }, {}, TODAY)
    .items.find((i) => i.periodEnd === "2025-11-30");
  assert.equal(xmas.statutory, "2025-12-25");
  assert.equal(xmas.due, "2025-12-26");
  assert.equal(xmas.movedWhy, "Christmas Day");
});

/* Mislead 5: the user's ticks — wrong attachment, leftovers, or 8% option read as clear. */
test("ticks attach to one exact return; leftovers are counted, not silently applied", () => {
  const r0 = O.derive(example(), {}, TODAY);
  const id = of(r0, "2551Q")[0].id;
  const r = O.derive(example(), { [id]: true, "2550Q|2025-03-31": true, junk: "yes" }, TODAY);
  assert.equal(r.items.find((i) => i.id === id).state, "filed");
  assert.equal(r.counts.gap, 31);
  assert.equal(r.counts.filed, 1);
  assert.equal(r.orphanTicks, 1); // the 2550Q tick: no VAT here. "yes" is not a tick.
});

test("8% option: 2551Q is 'check with RDO', neither a gap nor cleared; corporations cannot use it", () => {
  const p = example(); p.eightPct = true;
  const r = O.derive(p, {}, TODAY);
  assert.ok(of(r, "2551Q").filter((i) => i.pastDue).every((i) => i.state === "check"));
  assert.equal(r.counts.check, 7);
  assert.equal(r.counts.gap, 25);
  const c = O.derive({ entity: "corp", registered: "2025-03-10", eightPct: true, taxTypes: { pt: on() } }, {}, TODAY);
  assert.equal(c.counts.check, 0);
});

/* Mislead 6: tax-type dates — a switch from percentage tax to VAT, or a closure, applied wrongly. */
test("a tax type counts only while it is on the COR; the quarter it ends in is still due", () => {
  const p = { entity: "individual", registered: "2024-02-01",
    taxTypes: { income: on(), pt: on("", "2025-05-10"), vat: on("2025-05-11") } };
  const r = O.derive(p, {}, TODAY);
  assert.equal(of(r, "2551Q").at(-1).period, "Q2 2025 (Apr–Jun)");
  assert.equal(of(r, "2550Q")[0].period, "Q2 2025 (Apr–Jun)");
  assert.doesNotMatch(r.warnings.join(" "), /both active/); // the dates do not overlap
  const both = O.derive({ ...p, taxTypes: { income: on(), pt: on(), vat: on("2025-05-11") } }, {}, TODAY);
  assert.match(both.warnings.join(" "), /both active/);
});

test("bad dates are refused with a message", () => {
  const p = example();
  assert.throws(() => O.derive({ ...p, registered: "2025-02-30" }, {}, TODAY), /registration date/);
  assert.throws(() => O.derive({ ...p, registered: "2027-01-01" }, {}, TODAY), /after today/);
  assert.throws(() => O.derive({ ...p, taxTypes: { income: on("2025-01-01") } }, {}, TODAY), /before the registration date/);
  assert.throws(() => O.derive({ ...p, taxTypes: { income: on("2025-06-01", "2025-05-01") } }, {}, TODAY), /before the date it started/);
  assert.throws(() => O.derive({ ...p, entity: "" }, {}, TODAY), /individual or a corporation/);
  assert.throws(() => O.derive({ ...p, entity: "corp", fyEnd: 13 }, {}, TODAY), /1 to 12/);
  assert.throws(() => O.derive(p, {}, "29/12/2026"), /Today/);
});

test("fiscal-year corporation: quarters and annual return follow the fiscal year, withholding stays calendar", () => {
  const r = O.derive({ entity: "corp", registered: "2024-07-01", fyEnd: 6, taxTypes: { income: on(), vat: on(), wc: on() } }, {}, TODAY);
  const q = of(r, "1702Q")[0];
  assert.equal(q.period, "Fiscal Q1, quarter ended 30 Sep 2024");
  assert.equal(q.statutory, "2024-11-29"); // 30 Sep + 60 days
  assert.equal(q.taxYear, 2025);
  assert.equal(of(r, "1702-RT / EX / MX")[0].due, "2025-10-15");
  assert.equal(of(r, "2550Q")[0].due, "2024-10-25");
  assert.equal(of(r, "1601-C")[0].period, "July 2024");
});

test("abatement pointer: micro only, gaps due by 31 Dec 2025 only, closed after 30 Jun 2027 (RR 8-2026)", () => {
  const r = O.derive(example(), {}, TODAY);
  const a = O.abatement(r, "micro");
  assert.equal(a.status, "open");
  assert.deepEqual(a.years, [2025]);
  assert.equal(a.amountCentavos, 500000);
  assert.equal(O.fmtPHP(a.amountCentavos), "₱5,000.00");
  assert.equal(O.abatement(r, "small").status, "notMicro");
  assert.equal(O.abatement(r, "").status, "noSize");
  // review: RR 8-2026 moved the deadline from 31 Dec 2026; in January 2027 the window is still open
  assert.equal(O.RULES.abatement.applyBy, "2027-06-30");
  assert.equal(O.abatement(O.derive(example(), {}, "2027-01-05"), "micro").status, "open");
  assert.equal(O.abatement(O.derive(example(), {}, "2027-06-30"), "micro").status, "open");
  assert.equal(O.abatement(O.derive(example(), {}, "2027-07-01"), "micro").status, "closed");
  // every 2025-due return ticked: no year left
  const filed = {}; r.items.filter((i) => i.due <= "2025-12-31").forEach((i) => { filed[i.id] = true; });
  assert.equal(O.abatement(O.derive(example(), filed, TODAY), "micro").status, "none");
  const old = example(); old.registered = "2024-01-01";
  const b = O.abatement(O.derive(old, {}, TODAY), "micro");
  assert.deepEqual(b.years, [2024, 2025]);
  assert.equal(O.fmtPHP(b.amountCentavos), "₱10,000.00");
  assert.throws(() => O.fmtPHP(12.5), /whole number/);
});

test("CSV: disclaimer row first, every item, quoting", () => {
  const r = O.derive(example(), {}, TODAY);
  const lines = O.toCSV(r).trim().split("\r\n");
  assert.match(lines[0], /^"?Draft self-check as of 2026-12-29/);
  assert.equal(lines.length, 2 + r.items.length);
  assert.ok(lines.some((l) => l.includes('"Annual information return on compensation withheld, with alphalist"')));
});

test("abatement wording: micro is the BIR's classification at 31 Dec 2025, so a larger size today is not a flat no", () => {
  const app = require("fs").readFileSync(require("path").join(__dirname, "../assets/app.js"), "utf8");
  assert.match(O.RULES.abatement.micro, /31 December 2025/);
  assert.ok(!app.includes("so it does not apply"), "notMicro must not rule the abatement out flatly");
  assert.ok(app.includes("A.micro"), "the notes use the classification date from rules.js");
});
