# FinancialSpreading

A financial spreading and credit analysis app built with Vite, React and TypeScript. It runs entirely in the browser: no backend, no model calls, no data leaves the page.

The demo dataset is Conte Defee Marketing (M) Sdn Bhd, FY2021 to FY2024, spread from three audited reports (`src/data/cdm.ts`). Every year ties to the printed totals for revenue, PBT, PAT, assets, equity and liabilities, and `npm test` enforces this.

## Tabs

| Tab | What it shows |
|---|---|
| Overview | Credit summary, weighted score gauge, 13-ratio spotlight with thresholds, coverage by group, strengths and concerns |
| Financial Data | Revenue, EBITDA and PAT charts; P&L and balance sheet with YoY; working-capital cycle |
| Cash Flow | CFO, FCF and CFO/EBITDA; as-reported cash flow; indirect-method CFO reconstruction; cash bridge |
| Ratios | Ratios in 6 weighted groups, with search, signal filter, trend and thresholds |
| Credit Decision | Recommendation, supports, conditions; 5-stage rule engine (integrity gate, hard triggers, watch triggers, weighted score, synthesis) |
| Insights & Watch-Outs | Cross-validation checks, auditor's report facts, disclosures, sector benchmark |
| Projection & Simulation | Editable 5-year projection, covenant ✓/✗, stress scenarios (base / moderate / severe), sensitivity sliders |

The header has controls for amounts (RM, RM '000, RM mil) and years (2 to 4), plus Ask (keyword Q&A over the spread), Add Note (stored in the browser) and Export to Excel (6-sheet workbook).

## Engine

- `src/engine/derive.ts`: subtotals (EBITDA, TNW, debt and so on)
- `src/engine/ratios.ts`: ratio definitions, thresholds and signals
- `src/engine/score.ts`: group weights (20/20/30/15/10/5), bands, gate, triggers, recommendation
- `src/engine/checks.ts`: cross-checks and CFO reconstruction
- `src/engine/projection.ts`: projection and scenarios
- `src/engine/narrative.ts`: deterministic commentary

To spread another company, add a file shaped like `src/data/cdm.ts` and point `App.tsx` at it.

## Run

```bash
npm install
npm run dev      # local
npm test         # ties spread to printed statements
npm run build
```

Deployed on Vercel (`vercel.json`: Vite, SPA rewrite).
