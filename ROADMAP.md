# Investiture: "Swiss Knife" Macroeconomic & Personal Budgeting Tracker
## Master Architecture Roadmap, Formula Extraction & Rollout Plan

> **Design Philosophy:** 100% open-source objectivity, local-first privacy, and **zero monetary cost** (no paid APIs, no mandatory cloud databases, no proprietary SaaS dependencies).

---

## 1. Open-Source, Zero-Cost Tech Stack

| Layer | Technology | License | Cost | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **Language** | TypeScript 5.x (Strict Mode) | Apache-2.0 | \$0 | Type-safe financial math, prevents unit/percentage/currency bugs |
| **UI Framework** | React 19 + Vite 6 | MIT | \$0 | Fast HMR, tree-shaken static bundle, zero-cost static hosting |
| **Styling** | Tailwind CSS v4 + Lucide Icons | MIT / ISC | \$0 | Utility-first responsive layout, crisp financial dashboard density |
| **Charts** | Custom SVG Sparklines + Recharts / Chart.js | MIT | \$0 | Dual-axis FX vs. spending, envelope utilization, CPI trend charts |
| **Spreadsheet Export** | SheetJS (`xlsx`) | Apache-2.0 | \$0 | Multi-sheet `.xlsx` generation with preserved structure & formulas |
| **PDF Export** | `jspdf` + `jspdf-autotable` | MIT | \$0 | Client-side executive financial report generation (no server needed) |
| **CSV Export** | Native RFC-4180 Generator | Public Domain | \$0 | Zero-dependency BOM-safe UTF-8 CSV export per sheet |
| **Forex Data Feed** | Frankfurter API (`api.frankfurter.app`) + Open Exchange Rates fallback | MIT / Open | \$0 | Free, keyless, CORS-enabled ECB/FX rates with offline seed fallback |
| **Persistence** | Browser `localStorage` / `IndexedDB` + JSON Backup | Web Standard | \$0 | Zero-cost local-first storage; user owns 100% of their financial data |
| **Hosting** | GitHub Pages / Cloudflare Pages / Local | Free Tier | \$0 | Static SPA requires zero backend compute |

---

## 2. Performance Capabilities & Targets

- **Formula Engine Latency:** `< 5 ms` full-DAG recalculation across all 10 sheets on any input change (pure deterministic TypeScript functions, memoized via `useMemo`).
- **Bundle Footprint:** `< 200 KB` gzipped core UI + lazy-loaded export chunks (`xlsx`, `jspdf`) so initial load stays instant.
- **Offline Resilience:** 100% functional offline using cached/seeded PSA CPI & FX rates; live FX fetch is non-blocking with automatic fallback.
- **Precision:** IEEE-754 floating point internally with explicit `ROUND(..., 2)` at display/target boundaries matching Google Sheets / Excel behavior.

---

## 3. Extracted Sheets, Records & Formula Specification

### Sheet 1: `Budget Simulator` (Philippine Budget Simulation & Pacing Engine)
- **Records:** Gross salary (`₱18,204.54`), statutory reference rates (SSS `4.5%`, PhilHealth `2.5%`, Pag-IBIG `₱200` cap), 5 inflation shock controls (`Headline 7.8%`, `Food 6.1%`, `Transport 20.1%`, `Core 5.4%`, `Tier 2 FX +0.829%`), 9 expenditure line items across `Needs`, `Wants`, `Savings`.
- **Key Formulas:**
  - `SSS = ROUND(Gross * 0.045, 2)` (`819.20`)
  - `PhilHealth = ROUND(Gross * 0.025, 2)` (`455.11`)
  - `PagIBIG = 200`
  - `TotalSlashes = SUM(SSS, PhilHealth, PagIBIG)` (`1474.31`)
  - `NetDisposable = IF(isTaxExempt, Gross, Gross - TotalSlashes)` (`18204.54`)
  - `SixMonthNet = NetDisposable * 6` (`109227.24`)
  - `BlendedShock = AVERAGE(Headline, Food, Transport, Core, Tier2FX)` (`0.080458`)
  - `ItemFluctuation = BaseCPI + (ImportBeta * FX_30D_Delta)`
  - `ShockImpact = ROUND(BaselineCost * ItemFluctuation, 2)`
  - `SimulatedMonthly = BaselineCost + ShockImpact`
  - `WeeklyPacing = SimulatedMonthly / 4.33`
  - `DailyAllowance = SimulatedMonthly / 30`
  - **Rule 1 (Needs Priority Shield):** `DynamicNeeds = ROUND(BaseNeeds + NeedsShockSubtotal, 2)` (`9252.23`)
  - **Rule 2 & 4 (Elastic Wants Compression + 10% Floor):** `DynamicWants = MAX(0.10 * NetDisposable, BaseWants - (DynamicNeeds - BaseNeeds))` (`5311.40`)
  - **Rule 3 (Savings Floor Guard):** `DynamicSavings = ROUND(MAX(0.10 * NetDisposable, BaseSavings), 2)` (`3640.91`)
  - `SafeDailyLiving = DynamicNeeds / 30` (`308.41`)
  - `WeeklyAusterityCap = DynamicTarget / 4.33`

### Sheet 2: `Metrics & Methodology Wiki`
- **Records:** Complete reference tables for Philippine statutory mandates (RA 11199, RA 11223, RA 9679), Rules 1–6, multi-timespan pacing taxonomy, inflation scenario profiles (Benign through Emergency Stagflation), PSA/BSP data authority calendar, and formula audit log.

### Sheet 3: `Real-World Expense Tracker`
- **Records:** City COLA selector (`Metro Manila 1.00x` + regional multipliers), tracking period (`30` days, `12` elapsed), transaction ledger (`TX-001` to `TX-004` seeded + user CRUD), and 6-section Transaction Logging Manual.
- **Key Formulas:**
  - `CalibratedNetPay = NetDisposable * CityMultiplier`
  - `CityAdjustedTarget = BaseTarget * CityMultiplier`
  - `ActualSpent = SUMIFS(Tx.Amount, Tx.Type == "Expense", Tx.Envelope == Envelope)`
  - `RemainingCapacity = CityAdjustedTarget - ActualSpent`
  - `Utilization = ActualSpent / CityAdjustedTarget`
  - `ActualDailyBurn = TotalActualSpent / DaysElapsed` (`8800 / 12 = 733.33`)
  - `TargetDailyCap = CalibratedNetPay / CalendarHorizon` (`606.82`)
  - `ProRatedBenchmark = TargetDailyCap * DaysElapsed` (`7281.82`)
  - `PacedWeeklyBurn = ActualSpent * (7 / DaysElapsed)`
  - `DebtBrakeStatus`: Triggers `AUSTERITY ALERT` / `OVER-BURN ALERT` when `PacedWeeklyBurn > WeeklyAusterityCap`.

### Sheet 4: `Live Budget vs. Actual Dashboard`
- **Records:** Executive synthesis combining Sheet 1 targets, Sheet 3 MTD actuals, and Sheet 6 workday pacing.
- **Key Formulas:**
  - `BurnRateVelocityIndex = ActualDailyBurn / TargetDailyCap` (`733.33 / 606.82 = 1.2085x`)
  - `WorkdayCycleCap = 21 * TargetDailyCap` (`12743.18`)
  - `PaycheckBaselineComparison = WorkdayOutflowMTD / CalibratedNetPay`

### Sheet 5: `Macro Forex Engine & Personal Living Cost Sensitivity Matrix`
- **Records:** 5 live currency pairs (`USD/PHP`, `EUR/PHP`, `JPY/PHP`, `GBP/PHP`, `SGD/PHP`), 21-day `USD/PHP` history (`2026-11-01` to `2026-11-30`), and 7 household import-elasticity baskets (`Food β=0.45`, `Transport β=0.75`, `Tech β=0.90`, `Utilities β=0.55`, `Dining β=0.30`, `Savings β=0.00`, `Medical β=0.40`).
- **Key Formulas:**
  - `DayOnDayDelta = (Close_t - Close_{t-1}) / Close_{t-1}`
  - `Trailing30DayFXShift = (LiveSpotUSDPHP - StartPeriodUSDPHP) / StartPeriodUSDPHP` (`0.00829026`)
  - `PassThroughRate = Beta * Trailing30DayFXShift`
  - `ProjectedCostDelta = MonthlyBasketBudget * PassThroughRate` (`SUM = ₱60.60`)

### Sheet 6: `Workday Expense Pacing & Forex Correlation Engine`
- **Records:** 21 workday rows (`2026-11-02` to `2026-11-30`) with `Daily Needs`, `Daily Wants`, `USD/PHP Rate`, and `FX Volatility Threshold (±0.20%)`.
- **Key Formulas:**
  - `TotalWorkdayOutflow = DailyNeeds + DailyWants`
  - `DailyVariance = DailyBenchmarkCap - TotalWorkdayOutflow`
  - `ImportPassThrough = TotalWorkdayOutflow * FX_DayOnDay_Delta * 0.4786` (weighted household β)
  - `PacingAndFXFlag`:
    - `Outflow > Cap && |FX_Delta| > 0.002` -> `FX-DRIVEN OVER-BURN`
    - `Outflow > Cap && |FX_Delta| <= 0.002` -> `LIFESTYLE OVER-BURN`
    - `Outflow <= Cap && |FX_Delta| > 0.002` -> `FX SHIELDED`
    - Else -> `ON-PACED`
  - `CatchUpDailyBurn = (CycleCap - CumulativeOutflow) / RemainingWorkdays`

### Sheet 7: `Liquidity Runway & Debit Card Cash Allocation Engine`
- **Records:** 7 liquid accounts (`BPI`, `Maya`, `MariBank`, `GoTyme`, `UnionBank`, `GCash`, `Physical Cash`, total `₱110,500`) + 6 burn-rate stress scenarios (`0.7x`, `1.0x`, `Cap`, `1.25x`, `1.5x`, `2.0x`).
- **Key Formulas:**
  - `AnnualInterestIncome = Balance * APY` (`Total = ₱3,665.33`)
  - `PortfolioBlendedYield = TotalInterestIncome / TotalLiquidReserves` (`3.317%`)
  - `WorkdayCashRunway = FLOOR(TotalLiquidReserves / AvgWorkdayBurn)` (`456` workdays)
  - `MonthlyNeedsCoverage = TotalLiquidReserves / DynamicNeedsTarget` (`11.94` months)
  - `ZeroBalanceDate = ADD_WORKDAYS(CycleDate, WorkdayCashRunway)` (`2028-08-30`)

### Sheet 8: `Capital Expenditure & Asset Sinking Fund Engine`
- **Records:** 8 strategic capital assets (`MacBook Pro`, `Standing Desk`, `Power Station`, `Inverter AC`, `5G Device`, `Cloud Certs`, `Inverter Fridge`, `Health Contingency`).
- **Key Formulas:**
  - `FXAdjustedCost = ROUND(BaselineCost * (1 + Beta * Trailing30DayFXShift), 2)` (`Total = ₱259,944.99`)
  - `FundingGap = FXAdjustedCost - AccumulatedReserve` (`₱155,944.99`)
  - `MonthlySinkingAccrual = ROUND(FundingGap / MonthsRemaining, 2)` (`Total = ₱13,584.21`)
  - `FundedProgress = AccumulatedReserve / FXAdjustedCost` (`40.0%`)

### Sheet 9: `Monthly Forex & Expense Pacing Historical Archive`
- **Records:** Closed/audited & active cycle snapshots (`2026-10-01`, `2026-11-01`).
- **Key Formulas:**
  - `BudgetCap = Workdays * DailyBenchmarkCap`
  - `NetSolvencyVariance = BudgetCap - ActualOutflow`
  - `AvgDailyBurn = ActualOutflow / ActiveWorkdaysElapsed`

### Sheet 10: `Inflation Archive & Historical Comparison Engine`
- **Records:** 8 CPI expenditure baskets (`Headline`, `Food`, `Transport`, `Housing/Utilities`, `Core`, `Restaurants`, `Tier 2 FX`, `Blended`) + 3-month macro archive (`Aug–Oct 2026` PSA CPI + BSP Policy Rate).
- **Key Formulas:**
  - `RateShiftPts = OctRate - SepRate`
  - `RelativeChange = RateShiftPts / SepRate`
  - `Trailing3MonthAvg = AVERAGE(Aug, Sep, Oct)`
  - `ThreeMonthShift = Oct - Aug`

---

## 4. Ordered Timeline Rollout & PSA Data Pipeline Strategy

> **Rollout Adjustment:** Because the **Price Fluctuation & Inflation Controls (Scenario Selector)** directly drive the **Rule-Based Dynamic Envelope Engine (50/30/20)** and **Weekly Austerity Cap (Debt Brake)**, the Scenario Selector and Dynamic Envelope rules are promoted into **Phase 1** alongside the Macro FX and Inflation Archive engines.

### PSA Economic Metric Data Ingestion Options ($0 Cost)
1. **Option A — GitHub Actions CI/CD Monthly Static JSON (Recommended):**
   - A free GitHub Actions cron workflow (`0 2 6 * *`, running around the 6th of each month after PSA's Summary Inflation Report release) fetches PSA OpenSTAT / World Bank PHL CPI data, validates the JSON schema, and commits `public/data/psa-cpi.json` to the repository.
   - **Pros:** Zero runtime backend, zero CORS issues, zero rate-limit risk, 100% static CDN caching.
2. **Option B — Client-Side Open Data API Fallback:**
   - Direct browser fetch to CORS-enabled macro endpoints (e.g., World Bank Open Data API `api.worldbank.org/v2/country/PHL/indicator/FP.CPI.TOTL.ZG?format=json`) for annual/macro baseline verification; PSA OpenSTAT PxWeb endpoints can be proxied via a free Cloudflare Worker if live monthly pulls are desired without CI/CD.
3. **Option C — Local Manual Override & Scenario Presets:**
   - Users can switch between **Combined Stress (PSA + Live FX)**, **Baseline (Light Shock: 2.4% blended)**, **FX Shock (Common Average: 5.1% blended)**, and **Stagflation (Severe Stressor: 13.3% blended)**, or override any CPI/FX rate manually in `localStorage`.

| Phase | Milestone | Scope |
| :--- | :--- | :--- |
| **Phase 0** | **Function Barebones & Infrastructure** | Vite + React + TS + Tailwind shell, typed domain models, seeded `.xlsx` records, interactive manual user inputs + Scenario Selector presets + `localStorage` persistence (with seed reset), barebones formula engine stubs, free FX API service, and 3-format exporter (CSV, XLSX, PDF) |
| **Phase 1** | **Macro Core & Dynamic Envelope Engine (Sheets 5, 10 & 1 Core)** | Live FX spot/history, import pass-through elasticity (β), PSA CPI & BSP policy archive (plus GitHub Actions static JSON pipeline), Scenario Selector (`Baseline` / `FX Shock` / `Stagflation` / `Combined Stress`), and Sheet 1's Rule-Based 50/30/20 Dynamic Envelope & Debt Brake Austerity Cap formulas |
| **Phase 2** | **Sheet 1 Full Itemization & Statutory Engine** | Full statutory deductions (SSS/PhilHealth/Pag-IBIG), item-level CPI+FX shock impact, weekly (`/4.33`) and daily (`/30`) pacing, and solvency integrity checks |
| **Phase 3** | **Sheet 3 (Expense Tracker)** | City COLA multipliers, transaction ledger CRUD, pacing velocity flags, debt brake alerts, and logging manual |
| **Phase 4** | **Sheet 4 & Sheet 6 (Live Pacing & Correlation)** | Workday FX correlation table, catch-up burn calculator, and executive Live Budget vs. Actual Dashboard |
| **Phase 5** | **Sheet 7 & Sheet 8 (Runway & CapEx)** | 7-account liquidity runway, stress-test schedule, zero-balance date projector, and 8-asset FX-adjusted sinking fund |
| **Phase 6** | **Sheet 9 & Sheet 2 (Archive & Wiki)** | Month-end snapshot archiver, interactive Methodology Wiki, and full multi-sheet PDF/XLSX/CSV audit exports |
