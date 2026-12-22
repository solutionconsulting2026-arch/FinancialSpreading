import { useMemo, useState } from 'react';
import { applyScenario, COVENANTS, defaultAssumptions, project, SCENARIOS, type Assumptions, type ProjYear } from '../engine/projection';
import { Card, useMoney } from '../ui';
import type { TabProps } from './types';

const FIELDS: { key: keyof Assumptions; label: string; step: number; unit: string }[] = [
  { key: 'revenueGrowth', label: 'Revenue growth', step: 0.5, unit: '% p.a.' },
  { key: 'ebitdaMargin', label: 'EBITDA margin', step: 0.1, unit: '%' },
  { key: 'interestRate', label: 'Interest rate', step: 0.1, unit: '%' },
  { key: 'repaymentPct', label: 'Debt repayment', step: 1, unit: '% of debt p.a.' },
  { key: 'freshDebt', label: 'Fresh debt (year 1)', step: 100000, unit: 'RM' },
  { key: 'taxRate', label: 'Tax rate', step: 1, unit: '%' },
  { key: 'capexPctRevenue', label: 'Capex', step: 0.1, unit: '% of revenue' },
  { key: 'depreciationPctRevenue', label: 'Depreciation', step: 0.1, unit: '% of revenue' },
  { key: 'wcPctRevenue', label: 'Operating working capital', step: 0.5, unit: '% of revenue' },
  { key: 'payoutPct', label: 'Dividend payout', step: 5, unit: '% of PAT' },
];

export function Projection({ years }: TabProps) {
  const base = useMemo(() => defaultAssumptions(years), [years]);
  const [as, setAs] = useState<Assumptions>(base);
  const [scen, setScen] = useState('base');
  const [sens, setSens] = useState({ growth: 0, margin: 0, rate: 0 });
  const money = useMoney();

  const effective = useMemo(() => {
    const s = SCENARIOS.find((x) => x.id === scen)!;
    const a = applyScenario(as, s);
    return { ...a, revenueGrowth: a.revenueGrowth + sens.growth, ebitdaMargin: a.ebitdaMargin + sens.margin / 100, interestRate: a.interestRate + sens.rate / 100 };
  }, [as, scen, sens]);
  const p = useMemo(() => project(years, effective), [years, effective]);
  const all = useMemo(() => SCENARIOS.map((s) => ({ s, p: project(years, applyScenario(as, s)) })), [years, as]);

  const row = (label: string, get: (y: ProjYear) => number, cls = '') => (
    <tr className={cls}>
      <td>{label}</td>
      {p.map((y) => (
        <td key={y.fy} className={`num ${get(y) < 0 ? 'neg' : ''}`}>
          {money(get(y))}
        </td>
      ))}
    </tr>
  );
  const ratioRow = (label: string, get: (y: ProjYear) => number | null, ok: (y: ProjYear) => boolean) => (
    <tr>
      <td>{label}</td>
      {p.map((y) => {
        const v = get(y);
        return (
          <td key={y.fy} className="num">
            {v == null ? '–' : `${v.toFixed(2)}x`} {ok(y) ? <span className="ok">✓</span> : <span className="bad">✗</span>}
          </td>
        );
      })}
    </tr>
  );
  const head = (
    <thead>
      <tr>
        <th>RM</th>
        {p.map((y) => (
          <th key={y.fy} className="num">
            {y.fy}
          </th>
        ))}
      </tr>
    </thead>
  );
  const breaches = p.filter((y) => !y.covenants.dscr || !y.covenants.icr || !y.covenants.leverage).length;

  return (
    <div className="stack">
      <Card
        title="Assumptions"
        sub={`Base year ${years[0].fy}. Defaults: margin = ${years.length}-year average adjusted EBITDA margin, working capital and depreciation at ${years[0].fy} ratios to revenue.`}
        right={
          <button className="btn" onClick={() => { setAs(base); setSens({ growth: 0, margin: 0, rate: 0 }); setScen('base'); }}>
            Reset
          </button>
        }
      >
        <div className="assump">
          {FIELDS.map((f) => (
            <label key={f.key}>
              {f.label} ({f.unit})
              <input type="number" step={f.step} value={as[f.key]} onChange={(e) => setAs({ ...as, [f.key]: Number(e.target.value) })} aria-label={f.label} />
            </label>
          ))}
        </div>
      </Card>

      <div className="grid g2">
        <Card title="Stress scenario" right={<span className={breaches ? 'bad' : 'ok'}>{breaches ? `${breaches} year(s) breach a covenant` : 'All covenants met'}</span>}>
          <div className="seg" role="group" aria-label="Scenario">
            {SCENARIOS.map((s) => (
              <button key={s.id} className={scen === s.id ? 'on' : ''} onClick={() => setScen(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="small muted">Moderate: growth −5pp, margin −150bps, rate +100bps. Severe: growth −12pp, margin −350bps, rate +200bps, repayment +15%.</p>
          <table>
            <thead>
              <tr>
                <th>Scenario</th>
                <th className="num">Min DSCR</th>
                <th className="num">Min ICR</th>
                <th className="num">Max Debt/EBITDA</th>
                <th className="num">Year-5 cash</th>
              </tr>
            </thead>
            <tbody>
              {all.map(({ s, p: pp }) => {
                const min = (f: (y: ProjYear) => number | null) => Math.min(...pp.map((y) => f(y) ?? Infinity));
                const maxL = Math.max(...pp.map((y) => y.debtEbitda ?? (y.closingDebt > 0 ? Infinity : 0)));
                const fx = (v: number) => (Number.isFinite(v) ? `${v.toFixed(2)}x` : '–');
                return (
                  <tr key={s.id} className={s.id === scen ? 'sub' : ''}>
                    <td>{s.label}</td>
                    <td className={`num ${min((y) => y.dscr) < COVENANTS.dscr ? 'neg' : ''}`}>{fx(min((y) => y.dscr))}</td>
                    <td className={`num ${min((y) => y.icr) < COVENANTS.icr ? 'neg' : ''}`}>{fx(min((y) => y.icr))}</td>
                    <td className={`num ${maxL > COVENANTS.debtEbitda ? 'neg' : ''}`}>{Number.isFinite(maxL) ? `${maxL.toFixed(2)}x` : 'neg. EBITDA'}</td>
                    <td className="num">{money(pp[pp.length - 1].cash)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <Card title="Sensitivity" sub="Applied on top of the selected scenario">
          <div className="stack">
            {(
              [
                ['growth', 'Revenue growth (pp)', -20, 20, 1],
                ['margin', 'EBITDA margin (bps)', -500, 500, 25],
                ['rate', 'Interest rate (bps)', -200, 400, 25],
              ] as const
            ).map(([k, label, min, max, step]) => (
              <div key={k}>
                <div className="small muted">{label}</div>
                <div className="slider">
                  <input type="range" min={min} max={max} step={step} value={sens[k]} onChange={(e) => setSens({ ...sens, [k]: Number(e.target.value) })} aria-label={label} />
                  <span className="num">
                    {sens[k] > 0 ? '+' : ''}
                    {sens[k]}
                  </span>
                </div>
              </div>
            ))}
            <p className="small muted">
              Effective: growth {effective.revenueGrowth.toFixed(1)}%, margin {effective.ebitdaMargin.toFixed(2)}%, rate {effective.interestRate.toFixed(2)}%, repayment {effective.repaymentPct.toFixed(1)}%.
            </p>
          </div>
        </Card>
      </div>

      <Card title="Projected P&L, debt and coverage" sub={`Covenants: DSCR ≥${COVENANTS.dscr}x · ICR ≥${COVENANTS.icr}x · Debt/EBITDA ≤${COVENANTS.debtEbitda}x`}>
        <div className="table-wrap">
          <table>
            {head}
            <tbody>
              {row('Revenue', (y) => y.revenue, 'sub')}
              {row('EBITDA', (y) => y.ebitda)}
              {row('Depreciation', (y) => -y.depreciation)}
              {row('Interest', (y) => -y.interest)}
              {row('Tax', (y) => -y.tax)}
              {row('Profit after tax', (y) => y.pat, 'total')}
              {row('Opening debt', (y) => y.openingDebt)}
              {row('Drawn', (y) => y.drawn)}
              {row('Repaid', (y) => -y.repaid)}
              {row('Closing debt', (y) => y.closingDebt, 'total')}
              {row('Debt service (interest + principal)', (y) => y.debtService)}
              {ratioRow('DSCR', (y) => y.dscr, (y) => y.covenants.dscr)}
              {ratioRow('Interest cover', (y) => y.icr, (y) => y.covenants.icr)}
              {ratioRow('Debt / EBITDA', (y) => y.debtEbitda, (y) => y.covenants.leverage)}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid g2">
        <Card title="Projected cash flow">
          <div className="table-wrap">
            <table>
              {head}
              <tbody>
                {row('Operating cash flow', (y) => y.cfo)}
                {row('Capex', (y) => -y.capex)}
                {row('Interest paid', (y) => -y.interest)}
                {row('Net borrowing', (y) => y.drawn - y.repaid)}
                {row('Dividends', (y) => -y.dividends)}
                {row('Net cash flow', (y) => y.netCash, 'total')}
                {row('Closing cash', (y) => y.cash, 'sub')}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Projected balance sheet (summary)">
          <div className="table-wrap">
            <table>
              {head}
              <tbody>
                {row('Fixed & intangible assets', (y) => y.ppe)}
                {row('Operating working capital', (y) => y.operatingWc)}
                {row('Cash', (y) => y.cash)}
                {row('Debt', (y) => y.closingDebt)}
                {row('Equity', (y) => y.equity, 'total')}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
