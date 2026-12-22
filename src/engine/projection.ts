import { derive } from './derive';
import type { YearData } from './types';

export interface Assumptions {
  revenueGrowth: number; // % a year
  ebitdaMargin: number; // %
  interestRate: number; // % on opening debt
  repaymentPct: number; // % of opening debt repaid each year
  freshDebt: number; // RM drawn in year 1
  taxRate: number; // %
  capexPctRevenue: number; // %
  depreciationPctRevenue: number; // %
  wcPctRevenue: number; // operating working capital as % of revenue
  payoutPct: number; // % of PAT paid as dividends
}

export interface ProjYear {
  fy: string;
  revenue: number;
  ebitda: number;
  depreciation: number;
  ebit: number;
  interest: number;
  pbt: number;
  tax: number;
  pat: number;
  openingDebt: number;
  drawn: number;
  repaid: number;
  closingDebt: number;
  debtService: number;
  dscr: number | null;
  icr: number | null;
  debtEbitda: number | null;
  cfo: number;
  capex: number;
  dividends: number;
  netCash: number;
  cash: number;
  equity: number;
  ppe: number;
  operatingWc: number;
  totalAssets: number;
  covenants: { dscr: boolean; icr: boolean; leverage: boolean };
}

export const COVENANTS = { dscr: 1.25, icr: 2, debtEbitda: 3.5 };

export function defaultAssumptions(years: YearData[]): Assumptions {
  const d = derive(years[0]);
  const r = years[0].pl.revenue;
  const margins = years.map((y) => derive(y).adjEbitda / y.pl.revenue);
  const avgMargin = (margins.reduce((s, m) => s + m, 0) / margins.length) * 100;
  return {
    revenueGrowth: 8,
    ebitdaMargin: Math.round(Math.max(avgMargin, 0.5) * 10) / 10,
    interestRate: 6.5,
    repaymentPct: 20,
    freshDebt: 0,
    taxRate: 24,
    capexPctRevenue: 1.5,
    depreciationPctRevenue: Math.round((years[0].pl.depreciation / r) * 1000) / 10,
    wcPctRevenue: Math.round((d.operatingWc / r) * 1000) / 10,
    payoutPct: 0,
  };
}

export function project(years: YearData[], a: Assumptions, n = 5): ProjYear[] {
  const base = years[0];
  const bd = derive(base);
  const startFy = Number(base.fy.replace(/\D/g, ''));
  let revenue = base.pl.revenue;
  let debt = bd.totalDebt;
  let cash = bd.cashAndFd;
  let equity = bd.equity;
  let ppe = base.bs.ppe + base.bs.intangibles;
  let wc = bd.operatingWc;
  const out: ProjYear[] = [];
  for (let k = 1; k <= n; k++) {
    revenue = revenue * (1 + a.revenueGrowth / 100);
    const ebitda = (revenue * a.ebitdaMargin) / 100;
    const depreciation = (revenue * a.depreciationPctRevenue) / 100;
    const ebit = ebitda - depreciation;
    const openingDebt = debt;
    const drawn = k === 1 ? a.freshDebt : 0;
    const interest = ((openingDebt + drawn / 2) * a.interestRate) / 100;
    const pbt = ebit - interest;
    const tax = Math.max(0, (pbt * a.taxRate) / 100);
    const pat = pbt - tax;
    const repaid = Math.min(openingDebt + drawn, ((openingDebt + drawn) * a.repaymentPct) / 100);
    const closingDebt = openingDebt + drawn - repaid;
    const newWc = (revenue * a.wcPctRevenue) / 100;
    const cfo = ebitda - tax - (newWc - wc);
    const capex = (revenue * a.capexPctRevenue) / 100;
    const dividends = Math.max(0, (pat * a.payoutPct) / 100);
    const netCash = cfo - capex - interest + drawn - repaid - dividends;
    cash += netCash;
    equity += pat - dividends;
    ppe += capex - depreciation;
    wc = newWc;
    debt = closingDebt;
    const debtService = interest + repaid;
    const dscr = debtService > 0 ? ebitda / debtService : null;
    const icr = interest > 0 ? ebitda / interest : null;
    const debtEbitda = ebitda > 0 ? closingDebt / ebitda : null;
    out.push({
      fy: `FY${startFy + k}F`,
      revenue,
      ebitda,
      depreciation,
      ebit,
      interest,
      pbt,
      tax,
      pat,
      openingDebt,
      drawn,
      repaid,
      closingDebt,
      debtService,
      dscr,
      icr,
      debtEbitda,
      cfo,
      capex,
      dividends,
      netCash,
      cash,
      equity,
      ppe,
      operatingWc: wc,
      totalAssets: ppe + Math.max(cash, 0) + Math.max(wc, 0),
      covenants: {
        dscr: dscr == null || dscr >= COVENANTS.dscr,
        icr: icr == null || icr >= COVENANTS.icr,
        leverage: debtEbitda == null ? closingDebt <= 0 : debtEbitda <= COVENANTS.debtEbitda,
      },
    });
  }
  return out;
}

export interface Scenario {
  id: string;
  label: string;
  growth: number; // pp
  margin: number; // bps
  rate: number; // bps
  repay: number; // % extra
}

export const SCENARIOS: Scenario[] = [
  { id: 'base', label: 'Base case', growth: 0, margin: 0, rate: 0, repay: 0 },
  { id: 'moderate', label: 'Moderate stress', growth: -5, margin: -150, rate: 100, repay: 0 },
  { id: 'severe', label: 'Severe stress', growth: -12, margin: -350, rate: 200, repay: 15 },
];

export const applyScenario = (a: Assumptions, s: Scenario): Assumptions => ({
  ...a,
  revenueGrowth: a.revenueGrowth + s.growth,
  ebitdaMargin: a.ebitdaMargin + s.margin / 100,
  interestRate: a.interestRate + s.rate / 100,
  repaymentPct: a.repaymentPct * (1 + s.repay / 100),
});
