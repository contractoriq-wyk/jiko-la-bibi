# Jiko La Bibi JJJ — Handoff notes for any AI or developer

Read this BEFORE editing. Last updated: 29 Dec 2026, build V4.0-146a.

## 1. How we work
- GitHub `main` is the source of truth. Always read the current files from GitHub before editing. Do not build on an old zip.
- The owner (Mshauri) works from his phone in the USA (Eastern Time) and uploads files to GitHub himself. Deliver FULL replacement files with the exact same filenames, plus the folder each one goes in.
- Every build bumps the version in three places: `APP_VERSION` in `src/pages/AdminPage.jsx`, `SITE_VERSION` in `src/components/Footer.jsx`, and "Build Vx" in `public/menu.html`.
- The app is bilingual, Swahili first, labels written "Sw / En". Keep it simple for non-technical staff. The business day is Africa/Dar_es_Salaam.
- Test at 360 px and 412 px in a REAL browser. Static/SSR renders alone are not enough (they missed the V146 lockout).

## 2. Hard rules (do not break)
- NEVER modify `src/admin/AdminContext.jsx` unless the owner explicitly approves.
- NEVER change the Msimamizi password or PIN. Never print, store or ask for PINs, passwords, API keys or tokens.
- API keys live only as Supabase secrets, never in the website.
- Do not change profit, payroll or Wakala formulas unless the owner asks.
- Do not delete files or data unless asked.
- Never record PINs or locations in problem reports.
- Theme colours `t.border`, `t.dim`, `t.dim2` are rgba() strings: never append hex alpha. Use `tintC(c,a)`.
- Supabase returns max 1000 rows per request: use the paged helpers (`pagedFinanceRows`, `hrPaged144`).

## 3. Never assume the live database matches the repo
The owner's Supabase has been MISSING pieces more than once. Before relying on any table, RPC or function, handle "not installed" gracefully:
- Show a setup hint for "not installed" (404, `PGRST205`, `PGRST202`, `42P01`, `42883`).
- Block only on real failures (network, timeout, 500).
- Past examples: payroll screen blocked when `staff_loans` / `staff_loan_payments` / `staff_pay_skips` were missing (V144 fix); Zawadi broke when the reward settings row had no stamp goal (V145 fix); owner locked out because `my_role` was never installed (V146a fix).

## 4. Role gate (V146 / V146a) — IMPORTANT
- `verifiedRole146(data,error)` in AdminPage.jsx decides owner / manager / blocked from the `my_role` RPC.
- `my_role` is NOT installed in the owner's Supabase (the manager login from V113 was shelved). Error code `PGRST202` / `42883` therefore means "manager system not installed" and the OWNER IS LET IN. Do not revert this to "any error = blocked": that locks the owner out of Msimamizi.
- Timeouts, network errors, 500s and unknown replies stay blocked. A real manager account gets only 4 tabs: Leo, Ingiza, Kikasha, Maagizo.
- The locked screen shows a "Msimbo / Code:" line so a lockout can be diagnosed from one screenshot. Keep it.
- Before any manager is added, the manager SQL (`my_role`, `managers_list`, `manager_add`, `manager_remove`) must be installed in Supabase. The frontend gate is not a substitute for RLS.

## 5. Presenter mode ("Mchana")
- Since V146 it shows labelled sample-only cards for Leo, Ripoti, Akili and Malengo, and a "hidden during presentation" notice on every other tab. No live data is shown. The Menyu editor is also hidden in Mchana (owner was told; ask before changing).

## 6. Tovuti (website favorites)
- Publishing is manual: the owner presses "Sahihisha sasa / Refresh now" (reads 17 Dar days). It must never publish automatically at login.

## 7. Cost and profit vocabulary
- Costs are shown in three groups: goods (Gharama za bidhaa), staff pay (Malipo ya wafanyakazi), operations (Gharama za uendeshaji).
- Imebaki = amount left. Salio = loan balance only. Faida = profit. Mauzo = sales. Gharama = costs.
- Wakala (digital money) is separate from restaurant profit.
- Known open item: profit can double-count recorded goods purchases and configured item costs (left unchanged on purpose).

## 8. Roadmap
- V142 stock, V143 daily operations, V144 workforce, V145 business tools, V146/V146a Msimamizi audit: done.
- V147: customer storefront overhaul (next). Send full files; they will be merged and tested against GitHub.
- Possible later items needing the owner's approval: AdminContext save-confirmation fix; a real stock ledger.

## 9. Checks before delivering a build
Lint (0 errors), production build, and browser tests at 360 px and 412 px covering: owner login, blocked role replies, manager view, Presenter, and any new feature with its missing-table case.
