import type { Check } from './engine/checks';
import { derive } from './engine/derive';
import type { Assessment } from './engine/score';
import type { Company, YearData } from './engine/types';

type Cell = string | number | null;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sheet(name: string, rows: Cell[][]) {
  const body = rows
    .map(
      (r, i) =>
        `<Row>${r
          .map((c) =>
            c == null || c === ''
              ? '<Cell/>'
              : typeof c === 'number'
                ? `<Cell${i === 0 ? ' ss:StyleID="h"' : ' ss:StyleID="n"'}><Data ss:Type="Number">${Number.isFinite(c) ? c : 0}</Data></Cell>`
                : `<Cell${i === 0 ? ' ss:StyleID="h"' : ''}><Data ss:Type="String">${esc(c)}</Data></Cell>`,
          )
          .join('')}</Row>`,
    )
    .join('');
  return `<Worksheet ss:Name="${esc(name)}"><Table>${body}</Table></Worksheet>`;
}

/** Builds an Excel 2003 XML workbook (opens in Excel, no dependency) and downloads it. */
export function buildWorkbook(company: Company, years: YearData[], a: Assessment, checks: Check[]) {
  const ds = years.map(derive);
  const hdr: Cell[] = ['Line item', ...years.map((y) => `${y.fy} (${y.basis})`)];
  const line = (label: string, f: (y: YearData, i: number) => number): Cell[] => [label, ...years.map((y, i) => f(y, i))];

  const pl = [
    hdr,
    line('Revenue', (y) => y.pl.revenue),
    line('Cost of sales', (y) => -y.pl.costOfSales),
    line('Gross profit', (_, i) => ds[i].grossProfit),
    line('Other operating income', (y) => y.pl.otherIncome),
    line('Administrative expenses', (y) => -y.pl.adminExpenses),
    line('EBIT', (_, i) => ds[i].ebit),
    line('Depreciation', (y) => y.pl.depreciation),
    line('EBITDA', (_, i) => ds[i].ebitda),
    line('Finance costs', (y) => -y.pl.financeCosts),
    line('PBT', (_, i) => ds[i].pbt),
    line('Tax', (y) => -y.pl.taxExpense),
    line('PAT', (_, i) => ds[i].pat),
  ];
  const bsKeys = Object.keys(years[0].bs) as (keyof YearData['bs'])[];
  const bs = [
    hdr,
    ...bsKeys.map((k) => line(k, (y) => y.bs[k])),
    line('Total assets', (_, i) => ds[i].totalAssets),
    line('Total equity', (_, i) => ds[i].equity),
    line('Total liabilities', (_, i) => ds[i].totalLiabilities),
    line('Total debt', (_, i) => ds[i].totalDebt),
    line('Tangible net worth', (_, i) => ds[i].tnw),
  ];
  const cfKeys = Object.keys(years[0].cf) as (keyof YearData['cf'])[];
  const cf = [hdr, ...cfKeys.map((k) => line(k, (y) => y.cf[k]))];
  const ratios: Cell[][] = [
    ['Code', 'Group', 'Ratio', 'Formula', ...years.map((y) => y.fy), 'Signal', 'Benchmark'],
    ...a.ratios.map((r) => [r.def.code, r.def.group, r.def.name, r.def.formula, ...r.series.map((v) => (v == null ? '' : Math.round(v * 100) / 100)), r.signal, r.def.scored ? 'yes' : '']),
  ];
  const decision: Cell[][] = [
    ['Item', 'Value'],
    ['Company', company.name],
    ['Registration', company.regNo],
    ['Weighted score', a.score],
    ['Band', a.band],
    ['Recommendation', a.recommendation],
    ['Capped by', a.cappedBy.join('; ')],
    ...a.groups.map((g): Cell[] => [`G${g.no} ${g.label} (${g.weight}%)`, g.score == null ? '' : Math.round(g.score * 10) / 10]),
    ...a.hard.map((t): Cell[] => [`Hard: ${t.label}`, t.fired ? `FIRED · ${t.detail}` : 'clear']),
    ...a.watch.map((t): Cell[] => [`Watch: ${t.label}`, t.fired ? `FIRED · ${t.detail}` : 'clear']),
  ];
  const chk: Cell[][] = [['Year', 'Check', 'Status', 'Detail'], ...checks.map((c) => [c.fy, c.label, c.status, c.detail])];

  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#EAF0FF" ss:Pattern="Solid"/></Style><Style ss:ID="n"><NumberFormat ss:Format="#,##0.00;(#,##0.00)"/></Style></Styles>${sheet('Decision', decision)}${sheet('P&L', pl)}${sheet('Balance sheet', bs)}${sheet('Cash flow', cf)}${sheet('Ratios', ratios)}${sheet('Checks', chk)}</Workbook>`;
}

export function exportExcel(company: Company, years: YearData[], a: Assessment, checks: Check[]) {
  const blob = new Blob([buildWorkbook(company, years, a, checks)], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${company.jobId}_spreading_${years[years.length - 1].fy}-${years[0].fy}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
