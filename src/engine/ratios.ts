import { derive, div, growth, type Derived } from './derive';
import type { Signal, YearData } from './types';

export type GroupId = 'profitability' | 'leverage' | 'coverage' | 'liquidity' | 'efficiency' | 'returns';

export const GROUPS: { id: GroupId; no: number; label: string; title: string; weight: number }[] = [
  { id: 'profitability', no: 1, label: 'Profitability', title: 'Profitability & earnings quality', weight: 20 },
  { id: 'leverage', no: 2, label: 'Leverage', title: 'Leverage & capital structure', weight: 20 },
  { id: 'coverage', no: 3, label: 'Coverage', title: 'Debt service coverage & solvency', weight: 30 },
  { id: 'liquidity', no: 4, label: 'Liquidity', title: 'Liquidity & working capital', weight: 15 },
  { id: 'efficiency', no: 5, label: 'Efficiency', title: 'Operational efficiency & asset utilisation', weight: 10 },
  { id: 'returns', no: 6, label: 'Returns', title: 'Return on investment & value creation', weight: 5 },
];

export type Unit = '%' | 'x' | 'days' | 'RM';

/** Ratio thresholds: higher-is-better uses >=, lower-is-better uses <=. */
export interface Threshold {
  better: 'higher' | 'lower';
  green: number;
  amber: number;
}

export interface Ctx {
  y: YearData;
  d: Derived;
  p?: YearData;
  pd?: Derived;
  /** This year and up to two earlier years, latest first. */
  window: { y: YearData; d: Derived }[];
}

export interface RatioDef {
  id: string;
  code: string;
  name: string;
  group: GroupId;
  unit: Unit;
  formula: string;
  calc: (c: Ctx) => number | null;
  threshold?: Threshold;
  /** One of the configured benchmark ratios that drive the weighted score. */
  scored?: boolean;
  /** Direction-only ratios: shown with a description, not banded. */
  note?: string;
}

const days = (a: number, b: number) => div(a * 365, b);
const pct = (a: number | null | undefined, b: number | null | undefined) => {
  const v = div(a, b);
  return v == null ? null : v * 100;
};
const avg = (a: number, b?: number) => (b == null ? a : (a + b) / 2);

export const RATIOS: RatioDef[] = [
  // 1 · Profitability
  { id: 'gross_margin', code: '1.1', name: 'Gross Profit Margin', group: 'profitability', unit: '%', formula: 'Gross profit / Revenue', calc: (c) => pct(c.d.grossProfit, c.d.revenue), threshold: { better: 'higher', green: 25, amber: 15 } },
  { id: 'ebitda_margin', code: '1.2', name: 'EBITDA Margin', group: 'profitability', unit: '%', formula: '(Profit from operations + depreciation) / Revenue', calc: (c) => pct(c.d.ebitda, c.d.revenue), threshold: { better: 'higher', green: 8, amber: 3 }, scored: true },
  { id: 'adj_ebitda_margin', code: '1.3', name: 'Adjusted EBITDA Margin', group: 'profitability', unit: '%', formula: '(EBITDA - one-off income) / Revenue', calc: (c) => pct(c.d.adjEbitda, c.d.revenue), threshold: { better: 'higher', green: 8, amber: 4 } },
  { id: 'ebit_margin', code: '1.4', name: 'Operating (EBIT) Margin', group: 'profitability', unit: '%', formula: 'Profit from operations / Revenue', calc: (c) => pct(c.d.ebit, c.d.revenue), threshold: { better: 'higher', green: 6, amber: 3 } },
  { id: 'pbt_margin', code: '1.5', name: 'PBT Margin', group: 'profitability', unit: '%', formula: 'Profit before tax / Revenue', calc: (c) => pct(c.d.pbt, c.d.revenue), threshold: { better: 'higher', green: 5, amber: 2 } },
  { id: 'pat_margin', code: '1.6', name: 'Reported PAT Margin', group: 'profitability', unit: '%', formula: 'Profit after tax / Revenue', calc: (c) => pct(c.d.pat, c.d.revenue), threshold: { better: 'higher', green: 4, amber: 1.5 } },
  { id: 'adj_pat_margin', code: '1.7', name: 'Adjusted PAT Margin', group: 'profitability', unit: '%', formula: '(PAT - one-off income) / Revenue', calc: (c) => pct(c.d.adjPat, c.d.revenue), threshold: { better: 'higher', green: 4, amber: 1.5 }, scored: true },
  { id: 'revenue_growth', code: '1.8', name: 'Revenue Growth', group: 'profitability', unit: '%', formula: 'Revenue YoY', calc: (c) => (c.pd ? growth(c.d.revenue, c.pd.revenue) : null), threshold: { better: 'higher', green: 5, amber: 0 } },
  { id: 'ebitda_growth', code: '1.9', name: 'EBITDA Growth', group: 'profitability', unit: '%', formula: 'EBITDA YoY', calc: (c) => (c.pd ? growth(c.d.ebitda, c.pd.ebitda) : null), threshold: { better: 'higher', green: 5, amber: 0 } },
  { id: 'pat_growth', code: '1.10', name: 'Reported PAT Growth', group: 'profitability', unit: '%', formula: 'PAT YoY', calc: (c) => (c.pd ? growth(c.d.pat, c.pd.pat) : null), threshold: { better: 'higher', green: 5, amber: 0 } },
  { id: 'other_income_ratio', code: '1.11', name: 'Other Income Ratio', group: 'profitability', unit: '%', formula: 'Other income / Total income', calc: (c) => pct(c.y.pl.otherIncome, c.d.totalIncome), threshold: { better: 'lower', green: 5, amber: 20 } },
  { id: 'admin_cost_ratio', code: '1.12', name: 'Admin Expense to Revenue', group: 'profitability', unit: '%', formula: 'Administrative expenses / Revenue', calc: (c) => pct(c.y.pl.adminExpenses, c.d.revenue), threshold: { better: 'lower', green: 18, amber: 25 } },
  { id: 'finance_cost_ratio', code: '1.13', name: 'Finance Cost to Revenue', group: 'profitability', unit: '%', formula: 'Finance costs / Revenue', calc: (c) => pct(c.y.pl.financeCosts, c.d.revenue), threshold: { better: 'lower', green: 2, amber: 4 } },
  { id: 'effective_tax', code: '1.14', name: 'Effective Tax Rate', group: 'profitability', unit: '%', formula: 'Tax expense / PBT', calc: (c) => (c.d.pbt <= 0 ? null : pct(c.y.pl.taxExpense, c.d.pbt)), note: 'Descriptive — no good/bad direction' },
  { id: 'cfo_to_revenue', code: '1.15', name: 'CFO to Revenue', group: 'profitability', unit: '%', formula: 'Operating cash flow / Revenue', calc: (c) => pct(c.y.cf.cfo, c.d.revenue), threshold: { better: 'higher', green: 5, amber: 0 } },

  // 2 · Leverage
  { id: 'de_tnw', code: '2.1', name: 'Debt / Equity (Tangible NW)', group: 'leverage', unit: 'x', formula: 'Total debt / Tangible net worth', calc: (c) => (c.d.tnw <= 0 ? null : div(c.d.totalDebt, c.d.tnw)), threshold: { better: 'lower', green: 1.5, amber: 2.5 }, scored: true },
  { id: 'de_reported', code: '2.2', name: 'Debt / Equity (Reported NW)', group: 'leverage', unit: 'x', formula: 'Total debt / Total equity', calc: (c) => div(c.d.totalDebt, c.d.equity), threshold: { better: 'lower', green: 1.5, amber: 2.5 } },
  { id: 'tol_tnw', code: '2.3', name: 'TOL / TNW', group: 'leverage', unit: 'x', formula: 'Total liabilities / Tangible net worth', calc: (c) => (c.d.tnw <= 0 ? null : div(c.d.totalLiabilities, c.d.tnw)), threshold: { better: 'lower', green: 4, amber: 6 }, scored: true },
  { id: 'debt_ebitda', code: '2.4', name: 'Debt / EBITDA', group: 'leverage', unit: 'x', formula: 'Total debt / EBITDA', calc: (c) => (c.d.ebitda <= 0 ? null : div(c.d.totalDebt, c.d.ebitda)), threshold: { better: 'lower', green: 2, amber: 4 }, scored: true },
  { id: 'net_debt_ebitda', code: '2.5', name: 'Net Debt / EBITDA', group: 'leverage', unit: 'x', formula: '(Debt - cash - FD) / EBITDA', calc: (c) => (c.d.ebitda <= 0 ? null : div(c.d.netDebt, c.d.ebitda)), threshold: { better: 'lower', green: 2, amber: 3.5 } },
  { id: 'st_debt_ratio', code: '2.6', name: 'Short-term Debt Ratio', group: 'leverage', unit: '%', formula: 'Short-term borrowings / Total debt', calc: (c) => pct(c.y.bs.stBorrowings, c.d.totalDebt), note: 'Descriptive — refinancing profile' },
  { id: 'debt_assets', code: '2.7', name: 'Debt / Total Assets', group: 'leverage', unit: 'x', formula: 'Total debt / Total assets', calc: (c) => div(c.d.totalDebt, c.d.totalAssets), threshold: { better: 'lower', green: 0.3, amber: 0.5 } },
  { id: 'equity_ratio', code: '2.8', name: 'Equity Ratio', group: 'leverage', unit: '%', formula: 'Total equity / Total assets', calc: (c) => pct(c.d.equity, c.d.totalAssets), threshold: { better: 'higher', green: 30, amber: 15 } },
  { id: 'gearing', code: '2.9', name: 'Gearing (Debt / (Debt + TNW))', group: 'leverage', unit: '%', formula: 'Debt / (Debt + TNW)', calc: (c) => pct(c.d.totalDebt, c.d.totalDebt + c.d.tnw), threshold: { better: 'lower', green: 50, amber: 70 } },

  // 3 · Coverage
  { id: 'icr_ebitda', code: '3.1', name: 'Interest Coverage (EBITDA)', group: 'coverage', unit: 'x', formula: 'EBITDA / Finance costs', calc: (c) => div(c.d.ebitda, c.y.pl.financeCosts), threshold: { better: 'higher', green: 2.5, amber: 1.5 }, scored: true },
  { id: 'icr_ebit', code: '3.2', name: 'Interest Coverage (EBIT)', group: 'coverage', unit: 'x', formula: 'EBIT / Finance costs', calc: (c) => div(c.d.ebit, c.y.pl.financeCosts), threshold: { better: 'higher', green: 2, amber: 1.2 } },
  { id: 'dscr_adjusted', code: '3.3', name: 'DSCR (Adjusted)', group: 'coverage', unit: 'x', formula: 'Adjusted EBITDA / (Finance costs + principal repaid)', calc: (c) => div(c.d.adjEbitda, c.d.debtService), threshold: { better: 'higher', green: 1.5, amber: 1.1 }, scored: true },
  { id: 'dscr_reported', code: '3.4', name: 'DSCR (Reported)', group: 'coverage', unit: 'x', formula: 'EBITDA / (Finance costs + principal repaid)', calc: (c) => div(c.d.ebitda, c.d.debtService), threshold: { better: 'higher', green: 1.5, amber: 1.25 } },
  { id: 'cash_icr', code: '3.5', name: 'Cash Interest Coverage', group: 'coverage', unit: 'x', formula: '(CFO + interest paid + tax paid) / Interest paid', calc: (c) => div(c.y.cf.cfo + c.y.cf.interestPaid + c.y.cf.taxPaid, c.y.cf.interestPaid), threshold: { better: 'higher', green: 2.5, amber: 1.5 } },
  { id: 'dsrc', code: '3.6', name: 'Debt Service Reserve Coverage', group: 'coverage', unit: 'x', formula: '(Cash + FD) / Debt service', calc: (c) => div(c.d.cashAndFd, c.d.debtService), threshold: { better: 'higher', green: 1.5, amber: 1 } },
  { id: 'fcf_debt', code: '3.7', name: 'Free Cash Flow / Total Debt', group: 'coverage', unit: '%', formula: '(CFO - capex) / Total debt', calc: (c) => pct(c.d.fcf, c.d.totalDebt), threshold: { better: 'higher', green: 15, amber: 0 } },

  // 4 · Liquidity
  { id: 'current_ratio', code: '4.1', name: 'Current Ratio', group: 'liquidity', unit: 'x', formula: 'Current assets / Current liabilities', calc: (c) => div(c.d.currentAssets, c.d.currentLiabilities), threshold: { better: 'higher', green: 1.33, amber: 1.1 }, scored: true },
  { id: 'quick_ratio', code: '4.2', name: 'Quick Ratio', group: 'liquidity', unit: 'x', formula: '(Current assets - inventories) / Current liabilities', calc: (c) => div(c.d.currentAssets - c.y.bs.inventories, c.d.currentLiabilities), threshold: { better: 'higher', green: 1, amber: 0.75 }, scored: true },
  { id: 'cash_ratio', code: '4.3', name: 'Cash Ratio', group: 'liquidity', unit: 'x', formula: '(Cash + FD) / Current liabilities', calc: (c) => div(c.d.cashAndFd, c.d.currentLiabilities), threshold: { better: 'higher', green: 0.3, amber: 0.15 } },
  { id: 'nwc_revenue', code: '4.4', name: 'Net Working Capital / Revenue', group: 'liquidity', unit: '%', formula: '(Current assets - current liabilities) / Revenue', calc: (c) => pct(c.d.workingCapital, c.d.revenue), threshold: { better: 'higher', green: 5, amber: 0 } },
  { id: 'cfo_cl', code: '4.5', name: 'Operating Cash Flow / Current Liabilities', group: 'liquidity', unit: 'x', formula: 'CFO / Current liabilities', calc: (c) => div(c.y.cf.cfo, c.d.currentLiabilities), threshold: { better: 'higher', green: 0.2, amber: 0 } },
  {
    id: 'cash_conversion',
    code: '4.6',
    name: 'Cash Conversion (cumulative CFO / PAT)',
    group: 'liquidity',
    unit: 'x',
    formula: 'Sum of CFO / sum of PAT over up to 3 years',
    calc: (c) => div(c.window.reduce((s, w) => s + w.y.cf.cfo, 0), c.window.reduce((s, w) => s + w.d.pat, 0)),
    threshold: { better: 'higher', green: 0.8, amber: 0.5 },
  },
  { id: 'working_capital', code: '4.7', name: 'Net Working Capital (RM)', group: 'liquidity', unit: 'RM', formula: 'Current assets - current liabilities', calc: (c) => c.d.workingCapital, note: 'Descriptive — size of liquidity buffer' },

  // 5 · Efficiency
  { id: 'debtor_days', code: '5.1', name: 'Debtor Days', group: 'efficiency', unit: 'days', formula: 'Trade receivables / Revenue × 365', calc: (c) => days(c.y.bs.tradeReceivables, c.d.revenue), threshold: { better: 'lower', green: 30, amber: 60 }, scored: true },
  { id: 'inventory_days', code: '5.2', name: 'Inventory Days', group: 'efficiency', unit: 'days', formula: 'Inventories / Cost of sales × 365', calc: (c) => days(c.y.bs.inventories, c.y.pl.costOfSales), threshold: { better: 'lower', green: 30, amber: 60 }, scored: true },
  { id: 'creditor_days', code: '5.3', name: 'Creditor Days', group: 'efficiency', unit: 'days', formula: 'Trade payables / Cost of sales × 365', calc: (c) => days(c.y.bs.tradePayables, c.y.pl.costOfSales), note: 'Descriptive — supplier credit taken' },
  {
    id: 'ccc',
    code: '5.4',
    name: 'Cash Conversion Cycle',
    group: 'efficiency',
    unit: 'days',
    formula: 'Debtor days + inventory days - creditor days',
    calc: (c) => {
      const dd = days(c.y.bs.tradeReceivables, c.d.revenue);
      const id = days(c.y.bs.inventories, c.y.pl.costOfSales);
      const cd = days(c.y.bs.tradePayables, c.y.pl.costOfSales);
      return dd == null || id == null || cd == null ? null : dd + id - cd;
    },
    threshold: { better: 'lower', green: 30, amber: 75 },
    scored: true,
  },
  { id: 'asset_turnover', code: '5.5', name: 'Asset Turnover', group: 'efficiency', unit: 'x', formula: 'Revenue / Average total assets', calc: (c) => div(c.d.revenue, avg(c.d.totalAssets, c.pd?.totalAssets)), threshold: { better: 'higher', green: 1.5, amber: 1 } },
  { id: 'fixed_asset_turnover', code: '5.6', name: 'Fixed Asset Turnover', group: 'efficiency', unit: 'x', formula: 'Revenue / PPE', calc: (c) => div(c.d.revenue, c.y.bs.ppe), threshold: { better: 'higher', green: 5, amber: 2 } },
  { id: 'receivable_turnover', code: '5.7', name: 'Receivable Turnover', group: 'efficiency', unit: 'x', formula: 'Revenue / Trade receivables', calc: (c) => div(c.d.revenue, c.y.bs.tradeReceivables), threshold: { better: 'higher', green: 6, amber: 4 } },
  { id: 'capex_dep', code: '5.8', name: 'Capex / Depreciation', group: 'efficiency', unit: 'x', formula: 'Capex / Depreciation', calc: (c) => div(c.y.cf.capex, c.y.pl.depreciation), note: 'Descriptive — investment intensity' },

  // 6 · Returns
  { id: 'roe', code: '6.1', name: 'Return on Equity', group: 'returns', unit: '%', formula: 'PAT / Average equity', calc: (c) => pct(c.d.pat, avg(c.d.equity, c.pd?.equity)), threshold: { better: 'higher', green: 15, amber: 8 } },
  { id: 'roce', code: '6.2', name: 'ROCE', group: 'returns', unit: '%', formula: 'EBIT / (TNW + total debt)', calc: (c) => pct(c.d.ebit, c.d.tnw + c.d.totalDebt), threshold: { better: 'higher', green: 12, amber: 6 }, scored: true },
  { id: 'roa', code: '6.3', name: 'Return on Assets', group: 'returns', unit: '%', formula: 'PAT / Average total assets', calc: (c) => pct(c.d.pat, avg(c.d.totalAssets, c.pd?.totalAssets)), threshold: { better: 'higher', green: 5, amber: 2 } },
  { id: 'rotnw', code: '6.4', name: 'Return on Tangible Net Worth', group: 'returns', unit: '%', formula: 'PAT / TNW', calc: (c) => (c.d.tnw <= 0 ? null : pct(c.d.pat, c.d.tnw)), threshold: { better: 'higher', green: 15, amber: 8 } },
  { id: 'payout', code: '6.5', name: 'Dividend Payout', group: 'returns', unit: '%', formula: 'Dividends paid / PAT', calc: (c) => (c.d.pat <= 0 ? null : pct(c.y.cf.dividends, c.d.pat)), note: 'Descriptive — cash returned to shareholders' },
];

export function signalOf(value: number | null, t?: Threshold): Signal {
  if (value == null || !t) return 'na';
  if (t.better === 'higher') return value >= t.green ? 'green' : value >= t.amber ? 'amber' : 'red';
  return value <= t.green ? 'green' : value <= t.amber ? 'amber' : 'red';
}

export interface RatioResult {
  def: RatioDef;
  value: number | null;
  signal: Signal;
  /** Value by year, latest first, same order as the years passed in. */
  series: (number | null)[];
}

export function contextFor(years: YearData[], i: number): Ctx {
  const ds = years.map(derive);
  return {
    y: years[i],
    d: ds[i],
    p: years[i + 1],
    pd: ds[i + 1],
    window: years.slice(i, i + 3).map((y, k) => ({ y, d: ds[i + k] })),
  };
}

/** Every ratio for the year at index i (0 = latest), with its series over all years. */
export function computeRatios(years: YearData[], i = 0): RatioResult[] {
  const ctxs = years.map((_, k) => contextFor(years, k));
  return RATIOS.map((def) => {
    const series = ctxs.map((c) => {
      const v = def.calc(c);
      return v == null || !Number.isFinite(v) ? null : v;
    });
    const value = series[i];
    return { def, value, signal: def.note ? 'na' : signalOf(value, def.threshold), series };
  });
}

export const ratioById = (rs: RatioResult[], id: string) => rs.find((r) => r.def.id === id)!;
