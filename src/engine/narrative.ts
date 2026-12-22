import { derive, growth } from './derive';
import { ratioById } from './ratios';
import type { Assessment } from './score';
import type { Company, YearData } from './types';

const m = (n: number) => `RM ${(n / 1e6).toFixed(2)}m`;
const x = (v: number | null) => (v == null ? 'n/a' : `${v.toFixed(2)}x`);
const p = (v: number | null) => (v == null ? 'n/a' : `${v.toFixed(1)}%`);

export interface Narrative {
  trend: string;
  leverage: string;
  liquidity: string;
  auditor: string;
  risks: string;
  strengths: string[];
  concerns: string[];
  conditions: string[];
  supports: string[];
}

/** Deterministic credit commentary built from the spread, ratios and triggers (no model call). */
export function narrate(company: Company, years: YearData[], a: Assessment): Narrative {
  const [y, py] = years;
  const d = derive(y);
  const pd = py ? derive(py) : undefined;
  const v = (id: string) => ratioById(a.ratios, id).value;
  const first = years[years.length - 1];
  const fd = derive(first);
  const cagr = years.length > 1 && fd.revenue > 0 ? (Math.pow(d.revenue / fd.revenue, 1 / (years.length - 1)) - 1) * 100 : null;
  const revYoY = pd ? growth(d.revenue, pd.revenue) : null;
  const patYoY = pd ? growth(d.pat, pd.pat) : null;

  const trend =
    `Revenue ${m(d.revenue)} in ${y.fy}` +
    (revYoY != null ? `, ${revYoY >= 0 ? 'up' : 'down'} ${Math.abs(revYoY).toFixed(1)}% on ${py.fy} (${m(pd!.revenue)})` : '') +
    (cagr != null ? `; ${years.length - 1}-year CAGR ${cagr.toFixed(1)}% from ${first.fy}.` : '.') +
    ` EBITDA margin ${p(v('ebitda_margin'))}, PAT ${m(d.pat)}` +
    (patYoY != null ? ` (${patYoY >= 0 ? '+' : ''}${patYoY.toFixed(1)}% YoY)` : '') +
    (y.pl.oneOffIncome ? `; PAT includes one-off income of ${m(y.pl.oneOffIncome)}, so adjusted PAT is ${m(d.adjPat)}.` : '.');

  const leverage = `Total debt ${m(d.totalDebt)}${pd ? ` against ${m(pd.totalDebt)} a year earlier` : ''}. Debt/TNW ${x(v('de_tnw'))}, TOL/TNW ${x(v('tol_tnw'))}, Debt/EBITDA ${x(v('debt_ebitda'))}. Tangible net worth ${m(d.tnw)} after deducting intangibles of ${m(y.bs.intangibles)}.`;

  const liquidity = `Current ratio ${x(v('current_ratio'))}, quick ratio ${x(v('quick_ratio'))}; cash and deposits ${m(d.cashAndFd)}. Operating cash flow ${m(y.cf.cfo)} (CFO/PAT ${d.pat > 0 ? (y.cf.cfo / d.pat).toFixed(2) + 'x' : 'n/a'}). Debtor days ${v('debtor_days')?.toFixed(0) ?? 'n/a'}, cash conversion cycle ${v('ccc')?.toFixed(0) ?? 'n/a'} days.`;

  const ar = company.auditReports[y.fy];
  const auditor = ar
    ? `${ar.opinion} opinion by ${ar.auditor}${ar.signedOn ? `, signed ${ar.signedOn}` : ''}. Going concern: ${ar.goingConcern.toLowerCase()}. Emphasis of matter: ${ar.emphasisOfMatter.toLowerCase()}.`
    : 'No auditor report captured for this year.';

  const fired = [...a.hard, ...a.watch].filter((t) => t.fired);
  const risks = fired.length ? fired.map((t) => `${t.label} (${t.detail})`).join('; ') + '.' : 'No hard or watch triggers fired.';

  const strengths: string[] = [];
  const concerns: string[] = [];
  a.ratios
    .filter((r) => r.def.scored)
    .forEach((r) => {
      const label = `${r.def.name} ${r.value == null ? 'n/a' : r.def.unit === '%' ? p(r.value) : r.def.unit === 'days' ? `${r.value.toFixed(0)} days` : x(r.value)}`;
      if (r.signal === 'green') strengths.push(label);
      if (r.signal === 'red') concerns.push(label);
    });
  if (cagr != null && cagr > 10) strengths.unshift(`Revenue CAGR ${cagr.toFixed(1)}% over ${years.length - 1} years`);
  if (ar?.opinion === 'Unmodified') strengths.push('Unmodified audit opinion, no going-concern uncertainty');
  if (d.cashAndFd > 0) strengths.push(`Cash and deposits ${m(d.cashAndFd)} on balance sheet`);
  fired.forEach((t) => concerns.push(`${t.label}: ${t.detail}`));

  const supports = strengths.slice(0, 5);
  const conditions: string[] = [];
  if ((v('dscr_adjusted') ?? 9) < 1.25) conditions.push('Minimum DSCR 1.25x tested annually on audited accounts');
  if ((v('debt_ebitda') ?? 0) > 3.5 || v('debt_ebitda') == null) conditions.push('Debt/EBITDA not above 3.5x; no further borrowing without consent');
  if (y.cf.cfo < 0) conditions.push('Quarterly management accounts and aged debtors to monitor operating cash flow');
  if (y.cf.dividends > Math.max(d.pat, 0)) conditions.push('Dividend lock-up while DSCR is below 1.5x');
  if ((v('debtor_days') ?? 0) > 60) conditions.push('Assignment of receivables from top customers; debtor days reported quarterly');
  conditions.push('Personal guarantees of directors');
  conditions.push('Audited accounts within 6 months of financial year end');

  return { trend, leverage, liquidity, auditor, risks, strengths, concerns, supports, conditions };
}
