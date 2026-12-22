import { Fragment, useState } from 'react';
import { GROUPS } from '../engine/ratios';
import type { Signal } from '../engine/types';
import { Card, fmtRatio, Pill, Spark } from '../ui';
import type { TabProps } from './types';

export function Ratios({ years, a }: TabProps) {
  const [q, setQ] = useState('');
  const [sig, setSig] = useState<Signal | 'all'>('all');
  const match = (r: (typeof a.ratios)[number]) =>
    (sig === 'all' || r.signal === sig) && (!q || `${r.def.code} ${r.def.name} ${r.def.formula}`.toLowerCase().includes(q.toLowerCase()));
  const shown = a.ratios.filter(match);
  return (
    <Card
      title={`${a.ratios.length} ratios across 6 groups`}
      sub="Group weights: Profitability 20% · Leverage 20% · Coverage 30% · Liquidity 15% · Efficiency 10% · Returns 5%. ★ = benchmark ratio in the weighted score."
      right={
        <div className="controls">
          <input type="search" placeholder="Search ratios…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search ratios" />
          <select value={sig} onChange={(e) => setSig(e.target.value as Signal | 'all')} aria-label="Filter by signal">
            <option value="all">All signals</option>
            <option value="green">Green</option>
            <option value="amber">Amber</option>
            <option value="red">Red</option>
            <option value="na">Not scored</option>
          </select>
        </div>
      }
    >
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Ratio</th>
              <th>Formula</th>
              {years.map((y) => (
                <th key={y.fy} className="num">
                  {y.fy}
                </th>
              ))}
              <th>Trend</th>
              <th>Threshold</th>
              <th>Signal</th>
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => {
              const rows = shown.filter((r) => r.def.group === g.id);
              if (!rows.length) return null;
              const gs = a.groups.find((x) => x.id === g.id)!;
              return (
                <Fragment key={g.id}>
                  <tr className="section">
                    <td colSpan={years.length + 6}>
                      G{g.no} · {g.title} · weight {g.weight}% · group score {gs.score == null ? '–' : gs.score.toFixed(0)}
                    </td>
                  </tr>
                  {rows.map((r) => (
                    <tr key={r.def.id}>
                      <td className="muted">{r.def.code}</td>
                      <td>
                        {r.def.name} {r.def.scored && <span title="Benchmark ratio">★</span>}
                      </td>
                      <td className="small muted">{r.def.formula}</td>
                      {r.series.map((v, i) => (
                        <td key={i} className={`num ${i === 0 ? '' : 'muted'}`}>
                          {fmtRatio(v, r.def.unit)}
                        </td>
                      ))}
                      <td>
                        <Spark values={r.series} />
                      </td>
                      <td className="small muted">
                        {r.def.threshold
                          ? `${r.def.threshold.better === 'higher' ? '≥' : '≤'}${r.def.threshold.green} / ${r.def.threshold.better === 'higher' ? '≥' : '≤'}${r.def.threshold.amber}`
                          : r.def.note}
                      </td>
                      <td>
                        <Pill signal={r.signal} />
                      </td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {!shown.length && <p className="muted">No ratios match.</p>}
    </Card>
  );
}
