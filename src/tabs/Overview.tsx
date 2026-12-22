import { GROUPS } from '../engine/ratios';
import { Card, Dot, fmtRatio, Gauge, Pill } from '../ui';
import type { TabProps } from './types';

const SPOTLIGHT = ['ebitda_margin', 'adj_pat_margin', 'de_tnw', 'tol_tnw', 'current_ratio', 'quick_ratio', 'icr_ebitda', 'dscr_adjusted', 'debtor_days', 'inventory_days', 'ccc', 'roce', 'debt_ebitda'];

export function Overview({ a, n }: TabProps) {
  const spot = SPOTLIGHT.map((id) => a.ratios.find((r) => r.def.id === id)!).filter(Boolean);
  return (
    <div className="stack">
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)' }}>
        <Card title="AI credit summary" sub="Generated from the spread, ratios and rule engine" right={<Pill signal="blue">Deterministic</Pill>}>
          <div className="summary">
            <p>
              <b>Trend.</b> {n.trend}
            </p>
            <p>
              <b>Leverage.</b> {n.leverage}
            </p>
            <p>
              <b>Liquidity.</b> {n.liquidity}
            </p>
            <p>
              <b>Auditor.</b> {n.auditor}
            </p>
            <p>
              <b>Key risks.</b> {n.risks}
            </p>
          </div>
        </Card>
        <Card title="Weighted credit score">
          <Gauge value={a.score} label={a.band} />
          <div className="split" style={{ justifyContent: 'center' }}>
            <span>
              <Dot signal="green" /> {a.scoredCounts.green} green
            </span>
            <span>
              <Dot signal="amber" /> {a.scoredCounts.amber} amber
            </span>
            <span>
              <Dot signal="red" /> {a.scoredCounts.red} red
            </span>
          </div>
          <p className="small muted" style={{ textAlign: 'center' }}>
            STRONG ≥80 · ADEQUATE ≥60 · WATCH ≥40 · SUBSTANDARD &lt;40
          </p>
        </Card>
      </div>

      <Card title="Critical ratio spotlight" sub={`${spot.length} benchmark ratios with the thresholds used in scoring`}>
        <div className="grid g4">
          {spot.map((r) => {
            const t = r.def.threshold!;
            const op = t.better === 'higher' ? '≥' : '≤';
            return (
              <div key={r.def.id} className={`spot spot-${r.signal}`}>
                <div className="small muted">{r.def.name}</div>
                <div className="v">{fmtRatio(r.value, r.def.unit)}</div>
                <div className="t">
                  Green {op}
                  {t.green} · Amber {op}
                  {t.amber}
                  {r.def.unit === '%' ? '%' : r.def.unit === 'days' ? ' d' : 'x'}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid g2">
        <Card title="Ratio coverage by group">
          <table>
            <thead>
              <tr>
                <th>Group</th>
                <th>Weight</th>
                <th>Ratios</th>
                <th style={{ width: '40%' }}>Signals</th>
                <th className="num">Score</th>
              </tr>
            </thead>
            <tbody>
              {a.groups.map((g) => (
                <tr key={g.id}>
                  <td>
                    G{g.no} {g.label}
                  </td>
                  <td>{g.weight}%</td>
                  <td>{g.total}</td>
                  <td>
                    <div className="bar">
                      {(['green', 'amber', 'red', 'na'] as const).map((s) => (
                        <span key={s} style={{ width: `${(g.counts[s] / g.total) * 100}%`, background: `var(--${s === 'na' ? 'na' : s})` }} title={`${g.counts[s]} ${s}`} />
                      ))}
                    </div>
                  </td>
                  <td className="num">{g.score == null ? '–' : g.score.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">{GROUPS.map((g) => g.title).join(' · ')}</p>
        </Card>
        <div className="grid g2">
          <Card title="Key strengths">
            <ul className="list">{n.strengths.length ? n.strengths.map((s) => <li key={s}>{s}</li>) : <li className="muted">None identified</li>}</ul>
          </Card>
          <Card title="Key concerns">
            <ul className="list">{n.concerns.length ? n.concerns.map((s) => <li key={s}>{s}</li>) : <li className="muted">None identified</li>}</ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
