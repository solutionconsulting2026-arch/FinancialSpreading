import { useContext } from 'react';
import { reconstructCfo } from '../engine/checks';
import { derive } from '../engine/derive';
import type { YearData } from '../engine/types';
import { Card, scaleLabel, ScaleCtx, short, useMoney } from '../ui';
import type { TabProps } from './types';

const ROWS: { label: string; get: (y: YearData) => number; kind?: 'total' | 'section' | 'indent' }[] = [
  { label: 'Operating activities', get: () => 0, kind: 'section' },
  { label: 'Operating profit before working capital changes', get: (y) => y.cf.opProfitBeforeWc },
  { label: 'Inventories', get: (y) => y.cf.wcInventories, kind: 'indent' },
  { label: 'Trade receivables', get: (y) => y.cf.wcTradeReceivables, kind: 'indent' },
  { label: 'Other receivables', get: (y) => y.cf.wcOtherReceivables, kind: 'indent' },
  { label: 'Trade payables', get: (y) => y.cf.wcTradePayables, kind: 'indent' },
  { label: 'Other payables', get: (y) => y.cf.wcOtherPayables, kind: 'indent' },
  { label: 'Tax paid', get: (y) => -y.cf.taxPaid, kind: 'indent' },
  { label: 'Net cash from operating activities', get: (y) => y.cf.cfo, kind: 'total' },
  { label: 'Investing activities', get: () => 0, kind: 'section' },
  { label: 'Purchase of PPE & intangibles', get: (y) => -y.cf.capex, kind: 'indent' },
  { label: 'Other investing (FD, acquisition)', get: (y) => y.cf.cfi + y.cf.capex, kind: 'indent' },
  { label: 'Net cash from investing activities', get: (y) => y.cf.cfi, kind: 'total' },
  { label: 'Financing activities', get: () => 0, kind: 'section' },
  { label: 'Borrowings drawn', get: (y) => y.cf.debtDrawn, kind: 'indent' },
  { label: 'Principal repaid', get: (y) => -y.cf.principalRepaid, kind: 'indent' },
  { label: 'Dividends paid', get: (y) => -y.cf.dividends, kind: 'indent' },
  { label: 'Interest & other financing', get: (y) => y.cf.cff - y.cf.debtDrawn + y.cf.principalRepaid + y.cf.dividends, kind: 'indent' },
  { label: 'Net cash from financing activities', get: (y) => y.cf.cff, kind: 'total' },
  { label: 'Net change in cash', get: (y) => y.cf.cfo + y.cf.cfi + y.cf.cff, kind: 'total' },
  { label: 'FX effect', get: (y) => y.cf.fxEffect, kind: 'indent' },
  { label: 'Opening cash', get: (y) => y.cf.openingCash },
  { label: 'Closing cash', get: (y) => y.cf.closingCash, kind: 'total' },
];

export function CashFlow({ years }: TabProps) {
  const money = useMoney();
  const scale = useContext(ScaleCtx);
  const y = years[0];
  const d = derive(y);
  const recon = reconstructCfo(years, 0);
  const steps = [
    { label: 'Opening', value: y.cf.openingCash, base: true },
    { label: 'CFO', value: y.cf.cfo },
    { label: 'CFI', value: y.cf.cfi },
    { label: 'CFF', value: y.cf.cff },
    ...(y.cf.fxEffect ? [{ label: 'FX', value: y.cf.fxEffect }] : []),
    { label: 'Closing', value: y.cf.closingCash, base: true },
  ];
  return (
    <div className="stack">
      <div className="grid g3">
        <Card className="kpi">
          <div className="label">Operating cash flow (CFO) · {y.fy}</div>
          <div className={`value ${y.cf.cfo < 0 ? 'neg' : ''}`}>{short(y.cf.cfo)}</div>
        </Card>
        <Card className="kpi">
          <div className="label">Free cash flow (CFO − capex)</div>
          <div className={`value ${d.fcf < 0 ? 'neg' : ''}`}>{short(d.fcf)}</div>
        </Card>
        <Card className="kpi">
          <div className="label">CFO / EBITDA</div>
          <div className={`value ${y.cf.cfo < 0 ? 'neg' : ''}`}>{d.ebitda ? `${((y.cf.cfo / d.ebitda) * 100).toFixed(0)}%` : '–'}</div>
        </Card>
      </div>
      <Card title="Cash flow statement (as reported)" sub={`Amounts in ${scaleLabel[scale]} · regrouped from the audited statements`}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Line item</th>
                {years.map((yy) => (
                  <th key={yy.fy} className="num">
                    {yy.fy}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) =>
                r.kind === 'section' ? (
                  <tr key={r.label} className="section">
                    <td colSpan={years.length + 1}>{r.label}</td>
                  </tr>
                ) : (
                  <tr key={r.label} className={r.kind === 'total' ? 'total' : ''}>
                    <td className={r.kind === 'indent' ? 'indent' : ''}>{r.label}</td>
                    {years.map((yy) => {
                      const v = r.get(yy);
                      return (
                        <td key={yy.fy} className={`num ${v < 0 ? 'neg' : ''}`}>
                          {money(v)}
                        </td>
                      );
                    })}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid g2">
        <Card title="Reconstruction check" sub={`${y.fy} CFO rebuilt by the indirect method from the P&L and two balance sheets`}>
          {recon ? (
            <table>
              <tbody>
                {recon.lines.map((l) => (
                  <tr key={l.label}>
                    <td>{l.label}</td>
                    <td className={`num ${l.value < 0 ? 'neg' : ''}`}>{money(l.value)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Reconstructed CFO (before interest & tax timing)</td>
                  <td className="num">{money(recon.cfo)}</td>
                </tr>
                <tr>
                  <td>Reported CFO</td>
                  <td className="num">{money(y.cf.cfo)}</td>
                </tr>
                <tr className="sub">
                  <td>Unexplained difference</td>
                  <td className={`num ${Math.abs(y.cf.cfo - recon.cfo) > Math.abs(y.cf.cfo) * 0.25 ? 'neg' : ''}`}>{money(y.cf.cfo - recon.cfo)}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="muted">Needs two balance sheets.</p>
          )}
          <p className="small muted">Differences come from the acquisition of a subsidiary (balances acquired, not generated), interest classified under financing, and FX.</p>
        </Card>
        <Card title="Cash bridge" sub={`${y.fy}: opening → CFO → CFI → CFF → closing`}>
          <Bridge steps={steps} />
        </Card>
      </div>
    </div>
  );
}

function Bridge({ steps }: { steps: { label: string; value: number; base?: boolean }[] }) {
  let run = 0;
  const bars = steps.map((s) => {
    if (s.base) {
      run = s.value;
      return { ...s, from: 0, to: s.value };
    }
    const from = run;
    run += s.value;
    return { ...s, from, to: run };
  });
  const max = Math.max(...bars.flatMap((b) => [b.from, b.to]), 1);
  const min = Math.min(...bars.flatMap((b) => [b.from, b.to]), 0);
  const H = 180;
  const y = (v: number) => 16 + ((max - v) / (max - min)) * (H - 16);
  const w = 60;
  const gap = 22;
  return (
    <svg viewBox={`0 0 ${bars.length * (w + gap)} ${H + 24}`} className="chart" role="img">
      <line x1={0} x2={bars.length * (w + gap)} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      {bars.map((b, i) => {
        const x = i * (w + gap) + gap / 2;
        const top = y(Math.max(b.from, b.to));
        const h = Math.max(Math.abs(y(b.from) - y(b.to)), 1);
        const fill = b.base ? 'var(--c1)' : b.value >= 0 ? 'var(--green)' : 'var(--red)';
        return (
          <g key={b.label}>
            <title>{`${b.label}: ${short(b.value)}`}</title>
            <rect x={x} y={top} width={w} height={h} rx={3} fill={fill} />
            <text x={x + w / 2} y={top - 4} textAnchor="middle" className="chart-val">
              {short(b.value).replace('RM ', '')}
            </text>
            <text x={x + w / 2} y={H + 18} textAnchor="middle" className="chart-lbl">
              {b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
