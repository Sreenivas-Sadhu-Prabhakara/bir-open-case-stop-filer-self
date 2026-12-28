/* BIR open-case self-audit — THE ONE RULES FILE. Every form, due-date rule and figure the tool uses
   is here, with where it came from. Edit this file (not the engine) when a rule changes.

   Due-date rules are relative to the END of the return's period:
     { months: k, day: d }  day d of the k-th month after the period ends ("last" = last day)
     { days: n }            n days after the period ends
   Periods: "month" (calendar month), "quarter", "year". "fiscal: true" means the quarter or year
   follows the taxable year (a corporation's fiscal year); otherwise calendar periods are used.
   "only" limits which periods of the year (quarters 1-3) or of each quarter (months 1-2) are filed.

   from / to: the first and last day of the periods a form applies to. null = in force for the
   whole of this tool's coverage. Ended forms stay listed with their end date so nothing is
   silently dropped or silently demanded. */
(function (root) {
  "use strict";

  var CAL = "https://www.aureadalaw.com/post/2026-sec-bir-bsp-compliance-calendar-philippines-deadlines-requirements-and-penalties";
  var SIB = "https://sreenivas-sadhu-prabhakara.github.io/bir-deadline-calendar-by-taxpayer-type/";
  var ONE = "One source only: check current rules.";

  var RULES = {
    version: "rules-2026-12-29",
    checked: "2026-12-22",
    /* Periods that begin before this date are NOT checked (see README: the 2023 and earlier
       rules could not be confirmed, and they included monthly returns and the yearly fee). */
    coverageStart: "2024-01-01",

    taxTypes: [
      { key: "income", label: "Income tax", hint: "On almost every COR (Form 2303)." },
      { key: "vat", label: "Value-added tax (VAT)", hint: "Only if VAT-registered." },
      { key: "pt", label: "Percentage tax", hint: "Non-VAT businesses, unless on the 8% option." },
      { key: "wc", label: "Withholding tax — compensation", hint: "If you have or had employees." },
      { key: "we", label: "Withholding tax — expanded", hint: "If you withhold on rent, fees and the like." },
      { key: "wf", label: "Withholding tax — final", hint: "If you withhold final tax (e.g. on dividends, some non-resident payments)." }
    ],

    forms: [
      { form: "1701Q", taxType: "income", entity: "individual", title: "Quarterly income tax return",
        period: "quarter", only: [1, 2, 3], fiscal: true, due: { months: 2, day: 15 }, from: null, to: null,
        basis: "15 May, 15 August, 15 November", source: CAL, confidence: ONE },
      { form: "1701 / 1701A", taxType: "income", entity: "individual", title: "Annual income tax return",
        period: "year", fiscal: true, due: { months: 4, day: 15 }, from: null, to: null,
        basis: "15 April of the following year", source: CAL, confidence: ONE },
      { form: "1702Q", taxType: "income", entity: "corp", title: "Quarterly income tax return",
        period: "quarter", only: [1, 2, 3], fiscal: true, due: { days: 60 }, from: null, to: null,
        basis: "Within 60 days after each of the first three quarters", source: CAL, confidence: ONE },
      { form: "1702-RT / EX / MX", taxType: "income", entity: "corp", title: "Annual income tax return",
        period: "year", fiscal: true, due: { months: 4, day: 15 }, from: null, to: null,
        basis: "15th day of the 4th month after the taxable year (15 April for a calendar year)", source: CAL, confidence: ONE },
      { form: "2550Q", taxType: "vat", title: "Quarterly VAT return",
        period: "quarter", fiscal: true, due: { months: 1, day: 25 }, from: null, to: null,
        basis: "25 days after the quarter ends", source: CAL, confidence: ONE },
      { form: "2551Q", taxType: "pt", title: "Quarterly percentage tax return",
        period: "quarter", fiscal: true, due: { months: 1, day: 25 }, from: null, to: null,
        basis: "25 days after the quarter ends", source: CAL, confidence: ONE },
      { form: "1601-C", taxType: "wc", title: "Monthly remittance of tax withheld on compensation",
        period: "month", due: { months: 1, day: 10 }, decemberDue: { months: 1, day: 15 }, from: null, to: null,
        basis: "10th of the next month; December on 15 January", source: CAL, confidence: ONE },
      { form: "1604-C", taxType: "wc", title: "Annual information return on compensation withheld, with alphalist",
        period: "year", due: { months: 1, day: 31 }, from: null, to: null,
        basis: "31 January of the following year", source: CAL, confidence: ONE },
      { form: "0619-E", taxType: "we", title: "Monthly remittance of expanded withholding tax",
        period: "month", only: [1, 2], due: { months: 1, day: 10 }, from: null, to: null,
        basis: "10th of the next month, first two months of each quarter", source: CAL, confidence: ONE },
      { form: "1601-EQ", taxType: "we", title: "Quarterly expanded withholding return, with QAP",
        period: "quarter", due: { months: 1, day: "last" }, from: null, to: null,
        basis: "Last day of the month after the quarter", source: CAL, confidence: ONE },
      { form: "1604-E", taxType: "we", title: "Annual information return of expanded withholding, with alphalist",
        period: "year", due: { months: 3, day: 1 }, from: null, to: null,
        basis: "1 March of the following year", source: CAL, confidence: ONE },
      { form: "0619-F", taxType: "wf", title: "Monthly remittance of final withholding tax",
        period: "month", only: [1, 2], due: { months: 1, day: 10 }, from: null, to: null,
        basis: "10th of the next month, first two months of each quarter", source: CAL, confidence: ONE },
      { form: "1601-FQ", taxType: "wf", title: "Quarterly final withholding return",
        period: "quarter", due: { months: 1, day: "last" }, from: null, to: null,
        basis: "Last day of the month after the quarter", source: CAL, confidence: ONE },
      { form: "1604-F", taxType: "wf", title: "Annual information return of final withholding",
        period: "year", due: { months: 1, day: 31 }, from: null, to: null,
        basis: "31 January of the following year", source: CAL, confidence: ONE },

      /* Ended forms: kept so the engine can prove it never asks for them inside coverage. */
      { form: "2550M", taxType: "vat", title: "Monthly VAT return (ended)", period: "month", only: [1, 2],
        due: null, from: null, to: "2022-12-31",
        basis: "Not filed for transactions from 1 January 2023", source: CAL, confidence: ONE },
      { form: "0605 (annual registration fee)", taxType: "income", title: "PHP 500 annual registration fee (ended)", period: "year",
        due: { months: 1, day: 31 }, from: null, to: "2023-12-31",
        basis: "Was due 31 January each year; the BIR stopped collecting it from 22 January 2024 (BIR Advisory, 8 January 2024)",
        source: "https://www.grantthornton.com.ph/alerts-and-publications/technical-alerts/tax-alert/2024/payment-of-annual-registration-fee-no-longer-required-effective-january-22-2024/",
        confidence: "Tax adviser's alert on the BIR Advisory, read 29 Dec 2026." }
    ],

    /* Not modelled as their dates were not checked here; listed so the page can say so. */
    endedNoDates: ["2551M (monthly percentage tax)", "1601-E", "1601-F"],

    eightPct: {
      text: "On the 8% income tax option a self-employed individual does not owe percentage tax. If your COR still lists percentage tax, the BIR system may still expect 2551Q: ask your RDO to update your registration rather than assume the case is closed.",
      source: SIB
    },

    zeroReturns: {
      text: "The BIR system expects a return for every period of every tax type on your COR, even a period with no sales, no employees or no withholding (a 'zero' return). Stopping trading does not stop the returns: only the BIR removing the tax type, or closing the registration on Form 1905, does.",
      source: "https://www.respicio.ph/commentaries/bir-open-cases-in-the-philippines-how-to-resolve-and-close-them",
      confidence: "Law-firm commentary, read 29 Dec 2026."
    },

    abatement: {
      name: "One-time abatement for micro taxpayers (RR 4-2026 as amended by RR 8-2026, RMC 84-2026)",
      perYearCentavos: 500000,       // PHP 5,000 per taxable year
      ceilingCentavos: 8000000,      // PHP 80,000 unpaid basic tax + compromise penalties per year
      openAt: "2025-12-31",          // open cases that existed at this date
      applyBy: "2027-06-30",         // Form 2121, at the RDO; RR 8-2026 (21 Dec 2026) moved it from 2026-12-31
      micro: "classed as micro in the BIR's records at 31 December 2025",
      form: "2121",
      source: "https://www.aureadalaw.com/post/bir-rr-no-4-2026-p5-000-one-time-tax-abatement-for-micro-taxpayers-until-dec-31",
      confidence: "Law-firm notes on the BIR issuances, read again 29 Dec 2026. The extension to 30 June 2027 (RR 8-2026, 21 Dec 2026) is also reported by Manila Bulletin, 22 Dec 2026; the RR text itself was not opened."
    },

    /* Shown, never computed: this tool does not estimate penalties. */
    penalties: {
      text: "Late filing can carry a surcharge (10% for micro and small taxpayers, 25% for others, 50% after a written BIR notice), interest on unpaid tax (6% a year for micro and small, 12% for others) and compromise penalties. A missed information return costs PHP 500 each, up to PHP 12,500 a year, for micro and small taxpayers (PHP 1,000 and PHP 25,000 for others).",
      source: "https://www.aureadalaw.com/post/what-happens-if-you-miss-a-bir-filing-deadline-in-the-philippines",
      confidence: "Law-firm notes on RA 11976 and RR 6-2024, rates from 27 April 2024."
    },

    sizes: [
      { key: "micro", label: "Micro — gross sales below PHP 3 million a year" },
      { key: "small", label: "Small — PHP 3 million to below 20 million" },
      { key: "medium", label: "Medium — PHP 20 million to below 1 billion" },
      { key: "large", label: "Large — PHP 1 billion and up" }
    ],
    sizeSource: "https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html"
  };

  if (typeof module === "object" && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(typeof self !== "undefined" ? self : this);
