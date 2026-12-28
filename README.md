# BIR open-case / stop-filer self-audit

From your **BIR registration date** and the **tax types on your Certificate of Registration**
(Form 2303), list every return the BIR expects from you since 1 January 2024. Tick the ones you filed
and see the **likely open cases** to clear, grouped by tax year. It is a free, single-page tool that runs
entirely in your browser. Part of **Open MSME**, a family of open-source tools for micro and small
businesses in India and the Philippines
([all tools](https://sreenivas-sadhu-prabhakara.github.io/openmsme/)).

## What it does

1. You enter whether you are an individual or a corporation/partnership, your registration date, a
   corporation's fiscal year-end month, and your taxpayer size (used only for the abatement note).
2. You tick each tax type your COR lists: income tax, VAT, percentage tax, and compensation, expanded
   or final withholding. Each type can have its own "added on" date and "removed by the BIR on" date,
   so a switch from percentage tax to VAT, or a closed tax type, is counted correctly.
3. It walks every month, quarter and taxable year from the registration date (or 1 January 2024,
   whichever is later) to today. It lists each return the BIR expects for that period and works out the
   due date, moved to the next working day when the date falls on a weekend or a fixed-date national
   holiday.
4. You tick each return you have proof of filing. Every return whose due date has passed and is not
   ticked is a **likely gap**. For an individual on the 8% option, 2551Q is marked **check with your
   RDO** instead: it is not owed, but the BIR system may still expect it while the COR lists percentage tax.
5. For micro taxpayers it points to the **one-time abatement** (RR 4-2026 as amended by RR 8-2026),
   listing the tax years with gaps due by 31 December 2025, until the window closes on 30 June 2027.
6. **Download CSV** and **Print / Save PDF** give you the list to take to your RDO or bookkeeper.

### Worked example (made up)

An individual registered on 10 March 2025 with income tax and percentage tax, who added
compensation withholding on 1 July 2025, checks on 29 December 2026 having ticked nothing:

| Form | Returns due before 29 Dec 2026 | Not due yet |
|---|---|---|
| 1701Q | 6 (Q1–Q3 of 2025 and 2026) | — |
| 1701 / 1701A | 1 (taxable year 2025, due 15 Apr 2026) | taxable year 2026 |
| 2551Q | 7 (Q1 2025 to Q3 2026) | Q4 2026 |
| 1601-C | 17 (July 2025 to November 2026) | December 2026 |
| 1604-C | 1 (calendar year 2025, due 2 Feb 2026: 31 Jan was a Saturday) | calendar year 2026 |

That makes **32 likely gaps**: 15 for tax year 2025 and 17 for 2026. For a micro taxpayer, 2025 is
listed for the abatement (1 × PHP 5,000 if that year qualifies). This case is a test in
`test/opencase.test.cjs`, and it was entered by hand in a browser with the same result.

## Who it's for

Sole proprietors, professionals and small corporations who are not sure which returns their
registration obliges them to file, before a closure, a clearance application or an audit turns the
missing ones into penalties.

## The rules it implements

All of them live in one file, `assets/rules.js`, each with its source. The page shows them in
"Rules this tool uses" and marks them as unverified.

| Rule | What the tool uses | Source (date read) |
|---|---|---|
| 1701Q (individuals) | 15 May, 15 August, 15 November | [Aureada Law 2026 compliance calendar](https://www.aureadalaw.com/post/2026-sec-bir-bsp-compliance-calendar-philippines-deadlines-requirements-and-penalties) (22 Dec 2026, one source only) |
| 1701 / 1701A annual | 15 April of the following year | same |
| 1702Q (corporations) | 60 days after each of the first three quarters | same |
| 1702-RT / EX / MX annual | 15th day of the 4th month after the taxable year | same |
| 2550Q, 2551Q | 25 days after the quarter ends (fiscal quarters for corporations) | same |
| 1601-C | 10th of the next month; December on 15 January | same |
| 0619-E, 0619-F | 10th of the next month, first two months of each quarter | same |
| 1601-EQ, 1601-FQ | last day of the month after the quarter | same |
| 1604-C, 1604-F; 1604-E | 31 January; 1 March of the following year | same |
| 2550M monthly VAT | not filed for transactions from 1 January 2023: never listed | same |
| 0605 annual registration fee (PHP 500, due 31 January) | stopped from 22 January 2024 (BIR Advisory, 8 January 2024): never listed | [Grant Thornton tax alert](https://www.grantthornton.com.ph/alerts-and-publications/technical-alerts/tax-alert/2024/payment-of-annual-registration-fee-no-longer-required-effective-january-22-2024/) (29 Dec 2026) |
| 2551M, 1601-E, 1601-F | no longer filed; their end dates were not checked, so they are only named | Aureada Law calendar above |
| Zero returns | every period of every tax type on the COR expects a return, even with no activity | [respicio.ph commentary](https://www.respicio.ph/commentaries/bir-open-cases-in-the-philippines-how-to-resolve-and-close-them) (29 Dec 2026) |
| 8% option | no percentage tax return is owed; the COR may still list it | NIRC Sec. 24(A) and Sec. 116 as amended by RA 10963, RR 8-2018, as cited by the [BIR deadline calendar](https://sreenivas-sadhu-prabhakara.github.io/bir-deadline-calendar-by-taxpayer-type/) tool |
| One-time micro abatement (RR 4-2026 as amended by RR 8-2026, RMC 84-2026) | PHP 5,000 per taxable year, if basic tax plus compromise penalties for that year is PHP 80,000 or less; returns due on or before 31 Dec 2025; for taxpayers the BIR had classed as micro at 31 Dec 2025; apply at the RDO on Form 2121 by 30 June 2027 (RR 8-2026 of 21 Dec 2026 moved it from 31 Dec 2026) | [Aureada Law on RR 4-2026](https://www.aureadalaw.com/post/bir-rr-no-4-2026-p5-000-one-time-tax-abatement-for-micro-taxpayers-until-dec-31) (read 29 Dec 2026); extension also in [Manila Bulletin, 22 Dec 2026](https://mb.com.ph/2026/12/22/bir-extends-micro-taxpayer-abatement-program-through-june-2027) (headline read; RR text not opened) |
| Penalty rates (shown, not computed) | surcharge 10% micro/small, 25% others, 50% after notice; interest 6% / 12% a year | [Aureada Law on missed deadlines](https://www.aureadalaw.com/post/what-happens-if-you-miss-a-bir-filing-deadline-in-the-philippines) (22 Dec 2026) |
| Taxpayer size | micro below PHP 3M; small 3M to below 20M; medium 20M to below 1B; large 1B and up | [RA 11976](https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html) |
| Closure | Form 1905 with a fixed document list; penalties stop once the filing is complete | [Aureada Law on RMC 47-2026](https://www.aureadalaw.com/post/bir-rmc-no-47-2026-closing-a-business-in-the-philippines-just-got-easier-but-not-automatic) |
| Holidays | fixed-date nationwide holidays, plus Maundy Thursday, Good Friday and National Heroes Day | same list as the BIR deadline calendar tool |

## Install and run

No build step, no dependencies, no network calls.

```sh
python3 -m http.server 8137      # then open http://localhost:8137/
node --test                      # the tests of the derivation rules (Node 18+)
```

Layout: `assets/rules.js` holds the rules data, `assets/opencase.js` the pure logic, `assets/app.js`
the page wiring, and `test/opencase.test.cjs` the tests.

## Scope and accuracy: what it does NOT do

- **It is not the BIR's open-case list.** Only your RDO's records show your actual open cases. Your
  ticks are your own claim and the tool cannot check them. "No gaps" here is never a clearance.
- **Periods before 1 January 2024 are not checked.** The page says so in red whenever your
  registration is earlier. Those years had the PHP 500 yearly registration fee, and their return
  rules could not be confirmed here. Old registration-fee items are a common open case.
- **Only the tax types you tick.** If your COR lists a tax type you leave unticked, its returns are
  missing from the result. The page names every type you did not tick.
- **Due dates come from one law-firm calendar** and could not be checked against a second one. Holidays
  set by yearly proclamation, local holidays, eFPS staggered days and BIR extensions are not known to it,
  so a return due within a few days of today may not be late yet.
- **Not covered:** documentary stamp tax, excise, capital gains and other one-time returns, summary
  lists of sales and purchases, Forms 2307 and 2316, books of accounts, audited financial statements,
  and local business permits. It computes no tax, no penalty and no compromise amount, and it files nothing.
- **Your data:** the entries and ticks are kept only in this browser's local storage, on this
  device. Anyone who can use the browser profile can read them. The tool asks for no name or TIN,
  and the CSV filename holds only the date.

MIT licensed.
