import type { YearData } from './types';

/** Every computed line a ratio, check or projection needs, for one year. */
export interface Derived {
  fy: string;
  revenue: number;
  grossProfit: number;
  ebit: number;
  ebitda: number;
  adjEbitda: number;
  pbt: number;
  pat: number;
  adjPat: number;
  totalIncome: number;
  nonCurrentAssets: number;
  currentAssets: number;
  totalAssets: number;
  equity: number;
  tnw: number;
  nonCurrentLiabilities: number;
  currentLiabilities: number;
  totalLiabilities: number;
  totalDebt: number;
  netDebt: number;
  cashAndFd: number;
  workingCapital: number;
  operatingWc: number;
  fcf: number;
  debtService: number;
}

export function derive(y: YearData): Derived {
  const { pl, bs, cf } = y;
  const grossProfit = pl.revenue - pl.costOfSales;
  const ebit = grossProfit + pl.otherIncome - pl.adminExpenses;
  const ebitda = ebit + pl.depreciation;
  const pbt = ebit - pl.financeCosts;
  const pat = pbt - pl.taxExpense;
  const nonCurrentAssets = bs.ppe + bs.intangibles;
  const currentAssets =
    bs.inventories + bs.tradeReceivables + bs.otherReceivables + bs.relatedReceivables + bs.taxRecoverable + bs.fixedDeposits + bs.cash;
  const equity = bs.shareCapital + bs.reserves + bs.nci;
  const nonCurrentLiabilities = bs.deferredTax + bs.ltBorrowings;
  const currentLiabilities = bs.tradePayables + bs.otherPayables + bs.relatedPayables + bs.stBorrowings + bs.taxPayable;
  const totalDebt = bs.ltBorrowings + bs.stBorrowings;
  const cashAndFd = bs.cash + bs.fixedDeposits;
  return {
    fy: y.fy,
    revenue: pl.revenue,
    grossProfit,
    ebit,
    ebitda,
    adjEbitda: ebitda - pl.oneOffIncome,
    pbt,
    pat,
    adjPat: pat - pl.oneOffIncome,
    totalIncome: pl.revenue + pl.otherIncome,
    nonCurrentAssets,
    currentAssets,
    totalAssets: nonCurrentAssets + currentAssets,
    equity,
    tnw: equity - bs.intangibles,
    nonCurrentLiabilities,
    currentLiabilities,
    totalLiabilities: nonCurrentLiabilities + currentLiabilities,
    totalDebt,
    netDebt: totalDebt - cashAndFd,
    cashAndFd,
    workingCapital: currentAssets - currentLiabilities,
    operatingWc: bs.inventories + bs.tradeReceivables + bs.otherReceivables - bs.tradePayables - bs.otherPayables,
    fcf: cf.cfo - cf.capex,
    debtService: pl.financeCosts + cf.principalRepaid,
  };
}

/** Safe division: null when the denominator is zero or either side is missing. */
export const div = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) || b === 0 ? null : a / b;

export const growth = (cur: number, prev: number | undefined): number | null =>
  prev == null || prev === 0 ? null : ((cur - prev) / Math.abs(prev)) * 100;
