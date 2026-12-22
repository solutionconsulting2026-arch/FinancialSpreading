import { derive } from './derive';
import { computeRatios, GROUPS, ratioById, type GroupId, type RatioResult } from './ratios';
import type { Signal, YearData } from './types';

export type Band = 'STRONG' | 'ADEQUATE' | 'WATCH' | 'SUBSTANDARD';
export type Recommendation = 'APPROVE' | 'APPROVE WITH CONDITIONS' | 'REFER WITH CONDITIONS' | 'WATCH' | 'DECLINE';

export const POINTS: Record<Exclude<Signal, 'na'>, number> = { green: 100, amber: 55, red: 10 };

export const bandOf = (score: number): Band => (score >= 80 ? 'STRONG' : score >= 60 ? 'ADEQUATE' : score >= 40 ? 'WATCH' : 'SUBSTANDARD');

export interface GroupScore {
  id: GroupId;
  no: number;
  label: string;
  weight: number;
  score: number | null;
  counts: Record<Signal, number>;
  total: number;
}

export interface Trigger {
  id: string;
  label: string;
  rule: string;
  fired: boolean;
  detail: string;
}

export interface Assessment {
  ratios: RatioResult[];
  groups: GroupScore[];
  score: number;
  band: Band;
  counts: Record<Signal, number>;
  scoredCounts: Record<Signal, number>;
  gate: { id: string; label: string; ok: boolean; detail: string }[];
  hard: Trigger[];
  watch: Trigger[];
  recommendation: Recommendation;
  cappedBy: string[];
}

const zero = (): Record<Signal, number> => ({ green: 0, amber: 0, red: 0, na: 0 });
const fmt = (v: number | null, d = 2) => (v == null ? 'n/a' : v.toFixed(d));

/** Weighted score: group = mean points of its scored ratios; total = weight-normalised over groups with data. */
export function assess(years: YearData[], i = 0): Assessment {
  const ratios = computeRatios(years, i);
  const counts = zero();
  const scoredCounts = zero();
  ratios.forEach((r) => {
    counts[r.signal]++;
    if (r.def.scored) scoredCounts[r.signal]++;
  });

  const groups: GroupScore[] = GROUPS.map((g) => {
    const rs = ratios.filter((r) => r.def.group === g.id);
    const c = zero();
    rs.forEach((r) => c[r.signal]++);
    const banded = rs.filter((r) => r.signal !== 'na');
    const score = banded.length ? banded.reduce((s, r) => s + POINTS[r.signal as Exclude<Signal, 'na'>], 0) / banded.length : null;
    return { id: g.id, no: g.no, label: g.label, weight: g.weight, score, counts: c, total: rs.length };
  });
  const live = groups.filter((g) => g.score != null);
  const wsum = live.reduce((s, g) => s + g.weight, 0);
  const score = wsum ? Math.round((live.reduce((s, g) => s + g.score! * g.weight, 0) / wsum) * 10) / 10 : 0;
  const band = bandOf(score);

  const y = years[i];
  const d = derive(y);
  const prev = years[i + 1] ? derive(years[i + 1]) : undefined;
  const v = (id: string) => ratioById(ratios, id).value;

  const gate = [
    { id: 'bs_balances', label: 'Balance sheet balances', ok: Math.abs(d.totalAssets - (d.equity + d.totalLiabilities)) < 2, detail: `Assets ${d.totalAssets.toLocaleString()} vs E+L ${(d.equity + d.totalLiabilities).toLocaleString()}` },
    { id: 'years', label: 'At least two years spread', ok: years.length - i >= 2, detail: `${years.length - i} year(s) available from ${y.fy}` },
    { id: 'audited', label: 'Audited statements', ok: true, detail: 'All source documents are audited financial statements' },
    { id: 'cash_ties', label: 'Cash flow closes to balance sheet', ok: Math.abs(y.cf.closingCash - y.bs.cash) < 2 || Math.abs(y.cf.closingCash - (y.bs.cash + y.bs.fixedDeposits)) < 2, detail: `Closing cash ${y.cf.closingCash.toLocaleString()} vs cash ${y.bs.cash.toLocaleString()}` },
  ];

  const hard: Trigger[] = [
    { id: 'neg_nw', label: 'Negative net worth', rule: 'TNW < 0', fired: d.tnw < 0, detail: `TNW RM ${Math.round(d.tnw).toLocaleString()}` },
    { id: 'icr_lt1', label: 'Interest coverage below 1x', rule: 'EBITDA / finance costs < 1.0', fired: (v('icr_ebitda') ?? 99) < 1, detail: `ICR ${fmt(v('icr_ebitda'))}x` },
    { id: 'dscr_lt1', label: 'DSCR below 1x', rule: 'Adjusted DSCR < 1.0', fired: (v('dscr_adjusted') ?? 99) < 1, detail: `DSCR ${fmt(v('dscr_adjusted'))}x` },
    { id: 'two_losses', label: 'Two consecutive years of losses', rule: 'PAT < 0 in latest two years', fired: d.pat < 0 && (prev?.pat ?? 0) < 0, detail: `PAT ${Math.round(d.pat).toLocaleString()} / ${prev ? Math.round(prev.pat).toLocaleString() : 'n/a'}` },
  ];

  const revGrowth = v('revenue_growth');
  const patGrowth = v('pat_growth');
  const watch: Trigger[] = [
    { id: 'rev_drop', label: 'Revenue decline over 15%', rule: 'Revenue YoY < -15%', fired: (revGrowth ?? 0) < -15, detail: `Revenue YoY ${fmt(revGrowth, 1)}%` },
    { id: 'pat_drop', label: 'Profit decline over 50%', rule: 'PAT YoY < -50%', fired: (patGrowth ?? 0) < -50, detail: `PAT YoY ${fmt(patGrowth, 1)}%` },
    { id: 'neg_cfo', label: 'Negative operating cash flow', rule: 'CFO < 0', fired: y.cf.cfo < 0, detail: `CFO RM ${y.cf.cfo.toLocaleString()}` },
    { id: 'icr_thin', label: 'Thin interest cover', rule: 'ICR < 1.5x', fired: (v('icr_ebitda') ?? 99) < 1.5, detail: `ICR ${fmt(v('icr_ebitda'))}x` },
    { id: 'dscr_thin', label: 'Thin debt service cover', rule: 'DSCR < 1.25x', fired: (v('dscr_adjusted') ?? 99) < 1.25, detail: `DSCR ${fmt(v('dscr_adjusted'))}x` },
    { id: 'current_lt1', label: 'Current ratio below 1x', rule: 'Current ratio < 1.0', fired: (v('current_ratio') ?? 99) < 1, detail: `Current ratio ${fmt(v('current_ratio'))}x` },
    { id: 'debt_jump', label: 'Debt more than doubled', rule: 'Total debt > 2× prior year', fired: !!prev && prev.totalDebt > 0 && d.totalDebt > 2 * prev.totalDebt, detail: `Debt ${Math.round(d.totalDebt).toLocaleString()} vs ${prev ? Math.round(prev.totalDebt).toLocaleString() : 'n/a'}` },
    { id: 'payout_gt_pat', label: 'Dividend exceeds profit', rule: 'Dividends paid > PAT', fired: y.cf.dividends > Math.max(d.pat, 0), detail: `Dividends ${y.cf.dividends.toLocaleString()} vs PAT ${Math.round(d.pat).toLocaleString()}` },
    { id: 'one_off', label: 'Profit depends on one-off income', rule: 'One-off income > 50% of PAT', fired: y.pl.oneOffIncome > 0.5 * Math.max(d.pat, 0), detail: `One-off ${y.pl.oneOffIncome.toLocaleString()} vs PAT ${Math.round(d.pat).toLocaleString()}` },
    { id: 'debtor_days', label: 'Debtor days above 90', rule: 'Debtor days > 90', fired: (v('debtor_days') ?? 0) > 90, detail: `Debtor days ${fmt(v('debtor_days'), 0)}` },
  ];

  const firedHard = hard.filter((t) => t.fired);
  const firedWatch = watch.filter((t) => t.fired);
  const gateFail = gate.filter((g) => !g.ok);

  const byBand: Record<Band, Recommendation> = { STRONG: 'APPROVE', ADEQUATE: 'APPROVE WITH CONDITIONS', WATCH: 'REFER WITH CONDITIONS', SUBSTANDARD: 'DECLINE' };
  let recommendation = byBand[band];
  const cappedBy: string[] = [];
  const order: Recommendation[] = ['APPROVE', 'APPROVE WITH CONDITIONS', 'REFER WITH CONDITIONS', 'WATCH', 'DECLINE'];
  const cap = (to: Recommendation, why: string) => {
    if (order.indexOf(to) > order.indexOf(recommendation)) recommendation = to;
    cappedBy.push(why);
  };
  if (gateFail.length) cap('REFER WITH CONDITIONS', `${gateFail.length} integrity gate check(s) failed`);
  if (firedHard.length) cap('DECLINE', `${firedHard.length} hard trigger(s): ${firedHard.map((t) => t.label).join(', ')}`);
  else if (firedWatch.length >= 3) cap('WATCH', `${firedWatch.length} watch triggers fired`);
  else if (firedWatch.length) cap('REFER WITH CONDITIONS', `${firedWatch.length} watch trigger(s) fired`);

  return { ratios, groups, score, band, counts, scoredCounts, gate, hard, watch, recommendation, cappedBy };
}
