import { Card, Pill } from '../ui';
import type { TabProps } from './types';

export function Decision({ years, a, n }: TabProps) {
  const recoClass = a.recommendation.split(' ')[0];
  const firedHard = a.hard.filter((t) => t.fired);
  const firedWatch = a.watch.filter((t) => t.fired);
  return (
    <div className="stack">
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)' }}>
        <Card title="Final recommendation">
          <div className={`reco reco-${recoClass}`}>
            <div className="big">{a.recommendation}</div>
            <div className="small">
              Score {a.score.toFixed(1)} / 100 · {a.band} · based on {years[0].fy}
            </div>
          </div>
          {a.cappedBy.length > 0 && (
            <p className="small">
              <b>Capped by:</b> {a.cappedBy.join('; ')}
            </p>
          )}
        </Card>
        <Card title="What supports the case">
          <ul className="list">{n.supports.length ? n.supports.map((s) => <li key={s}>{s}</li>) : <li className="muted">Nothing material</li>}</ul>
        </Card>
        <Card title="Conditions to attach">
          <ul className="list">
            {n.conditions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Deterministic rule engine" sub="Five stages, evaluated in order. A hard trigger caps the outcome at DECLINE; watch triggers cap it at REFER or WATCH.">
        <div className="stack">
          <div className="stage">
            <h4>
              <span className="stage-no">1</span>Constraint & integrity gate
            </h4>
            <table>
              <tbody>
                {a.gate.map((g) => (
                  <tr key={g.id}>
                    <td style={{ width: 30 }}>{g.ok ? <span className="ok">✓</span> : <span className="bad">✗</span>}</td>
                    <td>{g.label}</td>
                    <td className="small muted">{g.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="stage">
            <h4>
              <span className="stage-no">2</span>Hard substandard triggers · {firedHard.length} fired
            </h4>
            <TriggerTable list={a.hard} tone="red" />
          </div>
          <div className="stage">
            <h4>
              <span className="stage-no">3</span>Watch triggers · {firedWatch.length} of {a.watch.length} fired
            </h4>
            <TriggerTable list={a.watch} tone="amber" />
          </div>
          <div className="stage">
            <h4>
              <span className="stage-no">4</span>Weighted scoring layers
            </h4>
            <table>
              <thead>
                <tr>
                  <th>Group</th>
                  <th className="num">Weight</th>
                  <th className="num">Group score</th>
                  <th className="num">Contribution</th>
                </tr>
              </thead>
              <tbody>
                {a.groups.map((g) => {
                  const live = a.groups.filter((x) => x.score != null).reduce((s, x) => s + x.weight, 0);
                  return (
                    <tr key={g.id}>
                      <td>
                        G{g.no} {g.label}
                      </td>
                      <td className="num">{g.weight}%</td>
                      <td className="num">{g.score == null ? '–' : g.score.toFixed(1)}</td>
                      <td className="num">{g.score == null ? '–' : ((g.score * g.weight) / live).toFixed(1)}</td>
                    </tr>
                  );
                })}
                <tr className="total">
                  <td>Weighted score</td>
                  <td className="num">100%</td>
                  <td />
                  <td className="num">{a.score.toFixed(1)}</td>
                </tr>
              </tbody>
            </table>
            <p className="small muted">Ratio points: green 100, amber 55, red 10; not-scored ratios are excluded. Bands: STRONG ≥80 · ADEQUATE ≥60 · WATCH ≥40 · SUBSTANDARD &lt;40.</p>
          </div>
          <div className="stage">
            <h4>
              <span className="stage-no">5</span>Synthesis
            </h4>
            <p>
              Score band <b>{a.band}</b> maps to{' '}
              <b>{{ STRONG: 'APPROVE', ADEQUATE: 'APPROVE WITH CONDITIONS', WATCH: 'REFER WITH CONDITIONS', SUBSTANDARD: 'DECLINE' }[a.band]}</b>.{' '}
              {a.cappedBy.length ? (
                <>
                  After triggers the outcome is <b>{a.recommendation}</b> ({a.cappedBy.join('; ')}).
                </>
              ) : (
                <>No triggers cap the outcome.</>
              )}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function TriggerTable({ list, tone }: { list: { id: string; label: string; rule: string; fired: boolean; detail: string }[]; tone: 'red' | 'amber' }) {
  return (
    <table>
      <tbody>
        {list.map((t) => (
          <tr key={t.id}>
            <td style={{ width: 90 }}>{t.fired ? <Pill signal={tone}>Fired</Pill> : <Pill signal="green">Clear</Pill>}</td>
            <td>{t.label}</td>
            <td className="small muted">{t.rule}</td>
            <td className="small">{t.detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
