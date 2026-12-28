/* Page wiring for the BIR open-case self-audit. Logic lives in opencase.js; rules in rules.js. */
(function () {
  "use strict";
  var O = window.OpenCase, R = O.RULES, KEY = "omsme-bir-open-case-v1";
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(href, text) { var a = el("a", null, text); a.href = href; return a; }

  /* ---- saved state: refuse a damaged entry instead of silently starting empty ---- */
  var state = { profile: { entity: "", registered: "", fyEnd: 12, size: "", eightPct: false, taxTypes: {} }, filed: {} };
  var storageBroken = "";
  try {
    var raw = localStorage.getItem(KEY);
    if (raw != null) {
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object" || typeof s.profile !== "object" || !s.profile || typeof s.filed !== "object" || !s.filed) throw new Error("shape");
      state = s;
    }
  } catch (e) {
    storageBroken = "Your saved entries in this browser could not be read, so nothing was loaded and nothing will be saved over them. Use \"Clear saved data\" to start again.";
  }
  function save() {
    if (storageBroken) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { storageBroken = "This browser would not save your entries (private mode or storage full). They will be lost when you close the page."; }
  }

  /* ---- build the form ---- */
  R.sizes.forEach(function (s) { var o = el("option", null, s.label); o.value = s.key; $("size").appendChild(o); });
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].forEach(function (m, i) {
    var o = el("option", null, m + (i === 11 ? " (calendar year)" : "")); o.value = String(i + 1); $("fyEnd").appendChild(o);
  });
  R.taxTypes.forEach(function (t) {
    var box = el("div", "tt");
    var lab = el("label", "chk"), cb = el("input");
    cb.type = "checkbox"; cb.id = "tt-" + t.key; cb.dataset.type = t.key;
    var txt = el("span", null, t.label); txt.appendChild(el("span", "hint", t.hint));
    lab.appendChild(cb); lab.appendChild(txt); box.appendChild(lab);
    var dates = el("div", "row2 ttdates"); dates.id = "ttd-" + t.key; dates.hidden = true;
    [["from", "Added on", "blank = registration date"], ["to", "Removed by the BIR on", "blank = still on your COR"]].forEach(function (d) {
      var f = el("div", "field"), l = el("label", null, d[1] + " "), w = el("div", "inp"), inp = el("input");
      l.htmlFor = "tt-" + t.key + "-" + d[0]; l.appendChild(el("span", "hint", d[2]));
      inp.type = "date"; inp.id = l.htmlFor; inp.min = "1900-01-01"; inp.dataset.type = t.key; inp.dataset.edge = d[0];
      w.appendChild(inp); f.appendChild(l); f.appendChild(w); dates.appendChild(f);
    });
    box.appendChild(dates); $("types").appendChild(box);
  });

  function fill() {
    var p = state.profile;
    $("entity").value = p.entity || ""; $("registered").value = p.registered || "";
    $("fyEnd").value = String(p.fyEnd || 12); $("size").value = p.size || ""; $("eightPct").checked = !!p.eightPct;
    R.taxTypes.forEach(function (t) {
      var v = (p.taxTypes || {})[t.key] || {};
      $("tt-" + t.key).checked = !!v.on; $("tt-" + t.key + "-from").value = v.from || ""; $("tt-" + t.key + "-to").value = v.to || "";
    });
  }
  function read() {
    var p = state.profile, entity = $("entity").value;
    // dependent values are cleared when what they depend on changes
    if (entity !== "individual") $("eightPct").checked = false;
    if (entity !== "corp") $("fyEnd").value = "12";
    p.entity = entity; p.registered = $("registered").value; p.fyEnd = Number($("fyEnd").value);
    p.size = $("size").value; p.eightPct = $("eightPct").checked; p.taxTypes = {};
    R.taxTypes.forEach(function (t) {
      if ($("tt-" + t.key).checked) p.taxTypes[t.key] = { on: true, from: $("tt-" + t.key + "-from").value, to: $("tt-" + t.key + "-to").value };
    });
  }

  /* ---- render ---- */
  var last = null;
  function notice(cls, text, node) {
    var n = el("div", "note " + (cls || ""), text);
    if (node) n.appendChild(node);
    $("notices").appendChild(n);
  }
  function clearResult(msg) {
    last = null;
    $("r-gaps").textContent = "—"; $("r-sub").textContent = msg; $("r-table").hidden = true;
    $("list").replaceChildren(el("p", "small", "Nothing to list yet."));
    $("abatement").replaceChildren();
  }

  function render() {
    var today = O.localToday(); // taken now, never at page load
    var p = state.profile;
    $("registered").max = today;
    $("fy-field").hidden = p.entity !== "corp";
    $("eight-row").hidden = p.entity !== "individual";
    R.taxTypes.forEach(function (t) { $("ttd-" + t.key).hidden = !$("tt-" + t.key).checked; });
    $("notices").replaceChildren();
    $("err").textContent = "";
    if (storageBroken) notice("bad", storageBroken);

    if (!p.entity || !p.registered) { clearResult("Fill in who you are and your registration date to start."); return; }
    var r;
    try { r = O.derive(p, state.filed, today); }
    catch (e) { $("err").textContent = e.message; clearResult("Fix the entry marked above to see your result."); return; }
    last = r;
    var c = r.counts;
    $("r-gaps").textContent = String(c.gap) + (c.check ? " + " + c.check + " to check" : "");
    $("r-sub").textContent = "Out of " + c.pastDue + " returns due before " + O.human(today) + ", for periods since " +
      O.human(maxDate(r.coverageStart, p.registered)) + (r.uncovered ? " (earlier periods not checked)" : "") +
      ", for the " + Object.keys(r.profile.types).length + " tax type(s) you ticked.";
    $("r-table").hidden = false;
    $("r-due").textContent = c.pastDue; $("r-gap").textContent = c.gap; $("r-check").textContent = c.check;
    $("r-filed").textContent = c.filed; $("r-today").textContent = c.dueToday; $("r-up").textContent = c.upcoming;

    if (r.uncovered) notice("bad", "Not checked: " + O.human(r.uncovered.from) + " to " + O.human(r.uncovered.to) +
      ". This tool covers periods from 1 January 2024 only. Returns from those earlier periods, including the old PHP 500 yearly registration fee, may also be open cases: ask your RDO.");
    if (c.gap === 0 && c.check === 0 && c.pastDue > 0) notice("", "No gaps among the returns this tool derived, based on your own ticks. This is not a BIR clearance: only your RDO's open-case list confirms it.");
    if (c.pastDue === 0) notice("", "Nothing was due yet for the tax types and dates you entered.");
    r.warnings.forEach(function (w) { notice("warn", w); });
    if (r.notTicked.length) notice("", "Not checked because not ticked: " + r.notTicked.join(", ") + ". Make sure your COR does not list them.");
    if (r.orphanTicks) notice("", r.orphanTicks + " saved tick(s) belong to returns no longer in this list (you changed a date or tax type). They are kept but not counted.");

    renderList(r);
    renderAbatement(r);
  }
  function maxDate(a, b) { return a > b ? a : b; }

  function renderList(r) {
    var only = $("onlyGaps").checked, box = el("div");
    var past = r.items.filter(function (i) { return i.due <= r.asOf; });
    var later = r.items.filter(function (i) { return i.due > r.asOf; });
    r.years.forEach(function (y) {
      var rows = past.filter(function (i) { return i.taxYear === y.year && (!only || i.state === "gap" || i.state === "check"); });
      if (!rows.length) return;
      var h = el("h3", "yr", "Tax year " + y.year);
      h.appendChild(el("span", "n", y.pastDue + " due · " + y.gap + " likely gap" + (y.gap === 1 ? "" : "s") + (y.check ? " · " + y.check + " to check" : "")));
      box.appendChild(h);
      var ul = el("ul", "rets"); rows.forEach(function (i) { ul.appendChild(item(i)); }); box.appendChild(ul);
    });
    if (!box.children.length) box.appendChild(el("p", "small", only ? "No likely gaps among the returns listed. That rests on your own ticks." : "No returns were due yet."));
    if (later.length && !only) {
      var d = el("details", "later"), s = el("summary", null, "Not due yet (" + later.length + ")");
      d.appendChild(s); var ul2 = el("ul", "rets"); later.forEach(function (i) { ul2.appendChild(item(i)); }); d.appendChild(ul2);
      box.appendChild(d);
    }
    $("list").replaceChildren(box);
  }
  var CHIP = { gap: "Likely gap", check: "Check with RDO", filed: "Ticked filed", dueToday: "Due today", upcoming: "Not due yet" };
  function item(i) {
    var li = el("li", "ret " + i.state), main = el("div", "main");
    var top = el("div", "top"); top.appendChild(el("span", "form", i.form)); top.appendChild(el("span", "chip " + i.state, CHIP[i.state]));
    main.appendChild(top);
    main.appendChild(el("div", "period", i.period));
    main.appendChild(el("div", "title", i.title));
    main.appendChild(el("div", "when", "Due " + O.human(i.due) + (i.moved ? " (moved from " + O.human(i.statutory) + ", " + i.movedWhy + ")" : "")));
    var lab = el("label", "tick"), cb = el("input");
    cb.type = "checkbox"; cb.id = "f-" + i.id.replace(/[^A-Za-z0-9]+/g, "-"); cb.checked = i.state === "filed"; cb.dataset.id = i.id;
    lab.appendChild(cb); lab.appendChild(el("span", null, "Filed")); lab.title = "Tick if you have the BIR filing confirmation for this return";
    cb.setAttribute("aria-label", "Filed: " + i.form + ", " + i.period);
    li.appendChild(main); li.appendChild(lab);
    return li;
  }

  function renderAbatement(r) {
    var a = O.abatement(r, state.profile.size), A = R.abatement, box = $("abatement"), p = el("p");
    p.appendChild(el("strong", null, A.name + ": "));
    var t = {
      closed: "The application window closed on " + O.human(A.applyBy) + ", unless the BIR has extended it. Check with your RDO.",
      none: "No tax year with a likely gap due on or before 31 December 2025 was found among the returns listed.",
      noSize: "Choose your taxpayer size above: the abatement is for taxpayers " + A.micro + ".",
      notMicro: "For taxpayers " + A.micro + " (gross sales below PHP 3 million a year). You chose a larger size: it applies only if the BIR still had you as micro at that date.",
      open: ""
    }[a.status];
    if (a.status === "open") {
      t = "Tax year(s) with likely gaps due on or before 31 December 2025: " + a.years.join(", ") + ". A taxpayer " + A.micro + " may clear the open cases of a taxable year for " +
        O.fmtPHP(A.perYearCentavos) + " if the unpaid basic tax plus compromise penalties for that year is " + O.fmtPHP(A.ceilingCentavos) +
        " or less. Apply on Form " + A.form + " by " + O.human(A.applyBy) + ". If every year listed qualifies: " + a.years.length + " × " +
        O.fmtPHP(A.perYearCentavos) + " = " + O.fmtPHP(a.amountCentavos) + ". This tool cannot tell whether a year qualifies.";
      if (a.alsoUncovered) t += " Years before 2024, which are not checked here, may qualify too.";
    } else if (a.years.length && (a.status === "noSize" || a.status === "notMicro" || a.status === "closed")) {
      t += " Years with likely gaps due by 31 December 2025: " + a.years.join(", ") + ".";
    }
    p.appendChild(document.createTextNode(t + " "));
    p.appendChild(link(A.source, "Source")); p.appendChild(document.createTextNode(" (" + A.confidence + ")"));
    box.replaceChildren(p);
  }

  function staticText() {
    var pen = $("penalties"); pen.textContent = R.penalties.text + " This tool does not compute them. ";
    pen.appendChild(link(R.penalties.source, "Source")); pen.appendChild(document.createTextNode(" (" + R.penalties.confidence + ")"));
    var z = $("zero"); z.textContent = R.zeroReturns.text + " ";
    z.appendChild(link(R.zeroReturns.source, "Source")); z.appendChild(document.createTextNode(" (" + R.zeroReturns.confidence + ")"));
    $("rules-note").textContent = "Rules version " + R.version + ". The due dates come from one law-firm tax calendar, checked on 22 December 2026; no second calendar could be opened. Treat them as unverified and check current rules. Ended forms: " +
      R.endedNoDates.join(", ") + " are also no longer filed and are not listed.";
    var tb = $("rules"), TT = {};
    R.taxTypes.forEach(function (t) { TT[t.key] = t.label; });
    R.forms.forEach(function (f) {
      var tr = el("tr");
      tr.appendChild(el("td", null, f.form));
      tr.appendChild(el("td", null, f.form.indexOf("0605") === 0 ? "Registration fee" : TT[f.taxType] + (f.entity ? (f.entity === "corp" ? " (corporations)" : " (individuals)") : "")));
      tr.appendChild(el("td", null, f.basis));
      tr.appendChild(el("td", null, f.to ? "Ended: periods up to " + O.human(f.to).slice(4) : "Whole of coverage (from 1 Jan 2024)"));
      var td = el("td"); td.appendChild(link(f.source, "source")); td.appendChild(el("span", "unv", " " + f.confidence)); tr.appendChild(td);
      tb.appendChild(tr);
    });
  }

  /* ---- events ---- */
  document.querySelector(".cols.calc").addEventListener("change", function (e) {
    read(); save(); render();
  });
  $("list").addEventListener("change", function (e) {
    var id = e.target.dataset && e.target.dataset.id;
    if (!id) return;
    if (e.target.checked) state.filed[id] = true; else delete state.filed[id];
    var focusId = e.target.id;
    save(); render();
    var back = $(focusId); if (back) back.focus();
  });
  $("onlyGaps").addEventListener("change", render);
  $("print").addEventListener("click", function () { window.print(); });
  $("csv").addEventListener("click", function () {
    if (!last) { $("csv-msg").textContent = "Nothing to export yet: fill in your registration first."; return; }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([O.toCSV(last)], { type: "text/csv;charset=utf-8" }));
    a.download = "bir-self-audit-" + last.asOf + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $("csv-msg").textContent = last.items.length + " returns saved to " + a.download + ".";
  });
  $("reset").addEventListener("click", function () {
    if (!window.confirm("Clear your registration details and every tick saved in this browser?")) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ }
    storageBroken = "";
    state = { profile: { entity: "", registered: "", fyEnd: 12, size: "", eightPct: false, taxTypes: {} }, filed: {} };
    fill(); render();
  });

  staticText(); fill(); render();
})();
