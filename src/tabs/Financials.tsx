import { derive, growth, type Derived } from '../engine/derive';
import { ratioById } from '../engine/ratios';
import type { YearData } from '../engine/types';
import { Bars, Card, pctTxt, scaleLabel, ScaleCtx, useMoney } from '../ui';
import { Fragment, useContext } from 'react';
import type { TabProps } from './types';

type Row = { label: string; get: (y: YearData, d: Derived) => number; kind?: 'total' | 'sub' | 'indent'; yoy?: boolean };
type Section = { title: string; rows: Row[] };

const PL: Row[] = [
  { label: 'Revenue', get: (y) => y.pl.revenue, kind: 'sub', yoy: true },
  { label: 'Cost of sales', get: (y) => -y.pl.costOfSales, kind: 'indent', yoy: true },
  { label: 'Gross profit', get: (_, d) => d.grossProfit, kind: 'total', yoy: true },
  { label: 'Other operating income', get: (y) => y.pl.otherIncome, kind: 'indent', yoy: true },
  { label: 'of which one-off (bargain purchase)', get: (y) => y.pl.oneOffIncome, kind: 'indent' },
  { label: 'Administrative expenses', get: (y) => -y.pl.adminExpenses, kind: 'indent', yoy: true },
  { label: 'Profit from operations (EBIT)', get: (_, d) => d.ebit, kind: 'total', yoy: true },
  { label: 'Depreciation (add back)', get: (y) => y.pl.depreciation, kind: 'indent' },
  { label: 'EBITDA', get: (_, d) => d.ebitda, kind: 'sub', yoy: true },
  { label: 'Finance costs', get: (y) => -y.pl.financeCosts, kind: 'indent', yoy: true },
  { label: 'Profit before tax', get: (_, d) => d.pbt, kind: 'total', yoy: true },
  { label: 'Tax (expense) / credit', get: (y) => -y.pl.taxExpense, kind: 'indent' },
  { label: 'Profit after tax', get: (_, d) => d.pat, kind: 'total', yoy: true },
];

const BS: Section[] = [
  {
    title: 'Equity & liabilities',
    rows: [
      { label: 'Share capital', get: (y) => y.bs.shareCapital, kind: 'indent' },
      { label: 'Reserves & retained profits', get: (y) => y.bs.reserves, kind: 'indent' },
      { label: 'Non-controlling interests', get: (y) => y.bs.nci, kind: 'indent' },
      { label: 'Total equity', get: (_, d) => d.equity, kind: 'total', yoy: true },
      { label: 'Term loans (non-current)', get: (y) => y.bs.ltBorrowings, kind: 'indent', yoy: true },
      { label: 'Deferred tax', get: (y) => y.bs.deferredTax, kind: 'indent' },
      { label: 'Non-current liabilities', get: (_, d) => d.nonCurrentLiabilities, kind: 'sub' },
      { label: 'Trade payables', get: (y) => y.bs.tradePayables, kind: 'indent', yoy: true },
      { label: 'Other payables & accruals', get: (y) => y.bs.otherPayables, kind: 'indent', yoy: true },
      { label: 'Amounts owing to holding co. / director', get: (y) => y.bs.relatedPayables, kind: 'indent' },
      { label: 'Short-term borrowings', get: (y) => y.bs.stBorrowings, kind: 'indent', yoy: true },
      { label: 'Tax payable', get: (y) => y.bs.taxPayable, kind: 'indent' },
      { label: 'Current liabilities', get: (_, d) => d.currentLiabilities, kind: 'sub', yoy: true },
      { label: 'Total equity & liabilities', get: (_, d) => d.equity + d.totalLiabilities, kind: 'total', yoy: true },
      { label: 'Total debt', get: (_, d) => d.totalDebt, kind: 'sub', yoy: true },
    ],
  },
  {
    title: 'Assets',
    rows: [
      { label: 'Property, plant & equipment', get: (y) => y.bs.ppe, kind: 'indent', yoy: true },
      { label: 'Intangible assets', get: (y) => y.bs.intangibles, kind: 'indent' },
      { label: 'Non-current assets', get: (_, d) => d.nonCurrentAssets, kind: 'sub', yoy: true },
      { label: 'Inventories', get: (y) => y.bs.inventories, kind: 'indent' },
      { label: 'Trade receivables', get: (y) => y.bs.tradeReceivables, kind: 'indent', yoy: true },
      { label: 'Other receivables, deposits & prepayments', get: (y) => y.bs.otherReceivables, kind: 'indent', yoy: true },
      { label: 'Amount owing by holding company', get: (y) => y.bs.relatedReceivables, kind: 'indent' },
      { label: 'Tax recoverable', get: (y) => y.bs.taxRecoverable, kind: 'indent' },
      { label: 'Fixed deposits', get: (y) => y.bs.fixedDeposits, kind: 'indent' },
      { label: 'Cash & bank balances', get: (y) => y.bs.cash, kind: 'indent', yoy: true },
      { label: 'Current assets', get: (_, d) => d.currentAssets, kind: 'sub', yoy: true },
      { label: 'Total assets', get: (_, d) => d.totalAssets, kind: 'total', yoy: true },
      { label: 'Tangible net worth', get: (_, d) => d.tnw, kind: 'sub', yoy: true },
    ],
  },
];

export function StatementTable({ years, rows, sections }: { years: YearData[]; rows?: Row[]; sections?: Section[] }) {
  const money = useMoney();
  const ds = years.map(derive);
  const all: (Section | null)[] = sections ?? [null];
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Line item</th>
            {years.map((y, i) => (
              <th key={y.fy} className="num" colSpan={i < years.length - 1 ? 2 : 1}>
                {y.fy}
                {y.restated ? ' (restated)' : ''} <span className="muted">· {y.basis}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {all.map((s, si) => (
            <Fragment key={si}>
              {s && (
                <tr className="section">
                  <td colSpan={years.length * 2}>{s.title}</td>
                </tr>
              )}
              {(s?.rows ?? rows!).map((r) => (
                <tr key={r.label} className={r.kind === 'total' ? 'total' : r.kind === 'sub' ? 'sub' : ''}>
                  <td className={r.kind === 'indent' ? 'indent' : ''}>{r.label}</td>
                  {years.map((y, i) => {
                    const v = r.get(y, ds[i]);
                    const prev = years[i + 1] ? r.get(years[i + 1], ds[i + 1]) : undefined;
                    const g = r.yoy && prev !== undefined ? growth(v, prev) : null;
                    return (
                      <Fragment key={y.fy}>
                        <td className={`num ${v < 0 ? 'neg' : ''}`}>{money(v)}</td>
                        {i < years.length - 1 && <td className={`num small ${g == null ? 'muted' : g < 0 ? 'neg' : 'pos'}`}>{r.yoy ? pctTxt(g) : ''}</td>}
                      </Fragment>
                    );
                  })}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Financials({ years, a }: TabProps) {
  const scale = useContext(ScaleCtx);
  const chron = [...years].reverse();
  const ds = chron.map(derive);
  const r = (id: string) => ratioById(a.ratios, id);
  const dd = r('debtor_days');
  const id = r('inventory_days');
  const cd = r('creditor_days');
  const ccc = r('ccc');
  const opCycle = (dd.value ?? 0) + (id.value ?? 0);
  const maxCycle = Math.max(opCycle, cd.value ?? 0, 1);
  return (
    <div className="stack">
      <div className="grid g3">
        <Card title="Revenue">
          <Bars data={chron.map((y, i) => ({ label: y.fy, value: ds[i].revenue }))} />
        </Card>
        <Card title="EBITDA">
          <Bars data={chron.map((y, i) => ({ label: y.fy, value: ds[i].ebitda }))} color="var(--c3)" />
        </Card>
        <Card title="Profit after tax">
          <Bars data={chron.map((y, i) => ({ label: y.fy, value: ds[i].pat }))} color="var(--c2)" />
        </Card>
      </div>
      <Card title="Profit & loss" sub={`Amounts in ${scaleLabel[scale]} · YoY % beside each year`}>
        <StatementTable years={years} rows={PL} />
      </Card>
      <Card title="Balance sheet" sub={`Amounts in ${scaleLabel[scale]}`}>
        <StatementTable years={years} sections={BS} />
      </Card>
      <Card title="Working capital cycle" sub={`${years[0].fy} · debtor days on revenue, inventory and creditor days on cost of sales`}>
        <div className="grid g4">
          {[dd, id, cd, ccc].map((x) => (
            <div key={x.def.id} className={`spot spot-${x.signal}`}>
              <div className="small muted">{x.def.name}</div>
              <div className="v">{x.value == null ? '–' : `${x.value.toFixed(0)} days`}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <div className="small muted">Operating cycle {opCycle.toFixed(0)} days (debtor + inventory) vs creditor days {cd.value?.toFixed(0)}</div>
          <div className="bar" style={{ height: 16, marginTop: 6 }}>
            <span style={{ width: `${((dd.value ?? 0) / maxCycle) * 100}%`, background: 'var(--c1)' }} title="Debtor days" />
            <span style={{ width: `${((id.value ?? 0) / maxCycle) * 100}%`, background: 'var(--c3)' }} title="Inventory days" />
          </div>
          <div className="bar" style={{ height: 16, marginTop: 4 }}>
            <span style={{ width: `${((cd.value ?? 0) / maxCycle) * 100}%`, background: 'var(--amber)' }} title="Creditor days" />
          </div>
        </div>
        <table style={{ marginTop: 16 }}>
          <thead>
            <tr>
              <th>Trend</th>
              {years.map((y) => (
                <th key={y.fy} className="num">
                  {y.fy}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[dd, id, cd, ccc].map((x) => (
              <tr key={x.def.id}>
                <td>{x.def.name}</td>
                {x.series.map((v, i) => (
                  <td key={i} className="num">
                    {v == null ? '–' : v.toFixed(0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
