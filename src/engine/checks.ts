import { derive } from './derive';
import type { YearData } from './types';

export type CheckStatus = 'pass' | 'warn' | 'fail';
export interface Check {
  id: string;
  fy: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

const rm = (n: number) => `RM ${Math.round(n).toLocaleString()}`;
const tol = (a: number, b: number, abs = 2, rel = 0) => Math.abs(a - b) <= Math.max(abs, Math.abs(b) * rel);

export interface Printed {
  revenue: number;
  pbt: number;
  pat: number;
  totalAssets: number;
  totalEquity: number;
  totalLiabilities: number;
}

/** Cross-validation checks between statements and against the printed totals. */
export function crossChecks(years: YearData[], printed: Record<string, Printed>): Check[] {
  const out: Check[] = [];
  years.forEach((y, i) => {
    const d = derive(y);
    const p = printed[y.fy];
    const prev = years[i + 1];
    const pd = prev ? derive(prev) : undefined;

    out.push({
      id: 'bs_eq',
      fy: y.fy,
      label: 'Balance sheet equation (assets = equity + liabilities)',
      status: tol(d.totalAssets, d.equity + d.totalLiabilities) ? 'pass' : 'fail',
      detail: `${rm(d.totalAssets)} vs ${rm(d.equity + d.totalLiabilities)}`,
    });
    if (p) {
      const diffs = [
        ['Revenue', d.revenue, p.revenue],
        ['PBT', d.pbt, p.pbt],
        ['PAT', d.pat, p.pat],
        ['Total assets', d.totalAssets, p.totalAssets],
        ['Total equity', d.equity, p.totalEquity],
        ['Total liabilities', d.totalLiabilities, p.totalLiabilities],
      ].filter(([, a, b]) => !tol(a as number, b as number));
      out.push({
        id: 'printed',
        fy: y.fy,
        label: 'Spread totals agree with printed statements',
        status: diffs.length ? 'fail' : 'pass',
        detail: diffs.length ? diffs.map(([n, a, b]) => `${n} ${rm(a as number)} vs printed ${rm(b as number)}`).join('; ') : 'Revenue, PBT, PAT, assets, equity and liabilities all tie',
      });
    }
    out.push({
      id: 'cash_close',
      fy: y.fy,
      label: 'Cash flow: opening + net change + FX = closing',
      status: tol(y.cf.openingCash + y.cf.cfo + y.cf.cfi + y.cf.cff + y.cf.fxEffect, y.cf.closingCash) ? 'pass' : 'fail',
      detail: `${rm(y.cf.openingCash)} + ${rm(y.cf.cfo + y.cf.cfi + y.cf.cff)} + FX ${rm(y.cf.fxEffect)} = ${rm(y.cf.openingCash + y.cf.cfo + y.cf.cfi + y.cf.cff + y.cf.fxEffect)} vs ${rm(y.cf.closingCash)}`,
    });
    const cashBs = [y.bs.cash, y.bs.cash + y.bs.fixedDeposits];
    out.push({
      id: 'cash_bs',
      fy: y.fy,
      label: 'Closing cash agrees with balance sheet',
      status: cashBs.some((c) => tol(c, y.cf.closingCash)) ? 'pass' : 'warn',
      detail: `Cash flow ${rm(y.cf.closingCash)}; balance sheet cash ${rm(y.bs.cash)}, with FD ${rm(cashBs[1])}`,
    });
    if (prev && pd) {
      const expected = pd.equity + d.pat - y.cf.dividends;
      const gap = d.equity - expected;
      out.push({
        id: 'nw_move',
        fy: y.fy,
        label: 'Net-worth movement = PAT − dividends',
        status: tol(d.equity, expected, 2, 0.01) ? 'pass' : 'warn',
        detail: `${rm(pd.equity)} + PAT ${rm(d.pat)} − dividends ${rm(y.cf.dividends)} = ${rm(expected)} vs ${rm(d.equity)} (gap ${rm(gap)}${Math.abs(gap) > 2 ? ': OCI, NCI on acquisition or restatement' : ''})`,
      });
      const debtExpected = pd.totalDebt + y.cf.debtDrawn - y.cf.principalRepaid;
      out.push({
        id: 'debt_move',
        fy: y.fy,
        label: 'Borrowings reconcile (opening + drawn − repaid)',
        status: tol(d.totalDebt, debtExpected, 2, 0.05) ? 'pass' : 'warn',
        detail: `${rm(pd.totalDebt)} + ${rm(y.cf.debtDrawn)} − ${rm(y.cf.principalRepaid)} = ${rm(debtExpected)} vs ${rm(d.totalDebt)}`,
      });
      if (y.basis !== prev.basis) {
        out.push({ id: 'basis', fy: y.fy, label: 'Same reporting basis as prior year', status: 'warn', detail: `${y.fy} is ${y.basis}, ${prev.fy} is ${prev.basis}: growth rates mix consolidated and company figures` });
      }
    }
    const conv = d.pat > 0 ? y.cf.cfo / d.pat : null;
    out.push({
      id: 'profit_cash',
      fy: y.fy,
      label: 'Profit is backed by operating cash flow',
      status: conv == null ? 'warn' : conv >= 0.8 ? 'pass' : conv >= 0 ? 'warn' : 'fail',
      detail: conv == null ? `PAT ${rm(d.pat)} not positive` : `CFO / PAT ${conv.toFixed(2)}x (CFO ${rm(y.cf.cfo)}, PAT ${rm(d.pat)})`,
    });
    const recon = reconstructCfo(years, i);
    if (recon) {
      out.push({
        id: 'cfo_recon',
        fy: y.fy,
        label: 'Indirect-method CFO reconstruction',
        status: tol(recon.cfo, y.cf.cfo, 2, 0.25) ? 'pass' : 'warn',
        detail: `Rebuilt ${rm(recon.cfo)} vs reported ${rm(y.cf.cfo)} (gap ${rm(y.cf.cfo - recon.cfo)})`,
      });
    }
  });
  return out;
}

export interface Reconstruction {
  lines: { label: string; value: number }[];
  cfo: number;
}

/** CFO rebuilt from the P&L and two balance sheets: PAT + D&A + finance costs − Δ working capital + Δ tax payable. */
export function reconstructCfo(years: YearData[], i: number): Reconstruction | null {
  const y = years[i];
  const p = years[i + 1];
  if (!p) return null;
  const d = derive(y);
  const dInv = -(y.bs.inventories - p.bs.inventories);
  const dTr = -(y.bs.tradeReceivables - p.bs.tradeReceivables);
  const dOr = -(y.bs.otherReceivables + y.bs.relatedReceivables - p.bs.otherReceivables - p.bs.relatedReceivables);
  const dTp = y.bs.tradePayables - p.bs.tradePayables;
  const dOp = y.bs.otherPayables + y.bs.relatedPayables - p.bs.otherPayables - p.bs.relatedPayables;
  const dTax = y.bs.taxPayable - y.bs.taxRecoverable + y.bs.deferredTax - (p.bs.taxPayable - p.bs.taxRecoverable + p.bs.deferredTax);
  const lines = [
    { label: 'Profit after tax', value: d.pat },
    { label: 'Add: depreciation', value: y.pl.depreciation },
    { label: 'Add: finance costs (shown under financing)', value: y.pl.financeCosts },
    { label: 'Less: one-off non-cash income', value: -y.pl.oneOffIncome },
    { label: 'Δ Inventories', value: dInv },
    { label: 'Δ Trade receivables', value: dTr },
    { label: 'Δ Other & related receivables', value: dOr },
    { label: 'Δ Trade payables', value: dTp },
    { label: 'Δ Other & related payables', value: dOp },
    { label: 'Δ Net tax position', value: dTax },
  ];
  return { lines, cfo: lines.reduce((s, l) => s + l.value, 0) };
}
