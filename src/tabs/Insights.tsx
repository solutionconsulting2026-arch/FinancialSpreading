import { Fragment } from 'react';
import { ratioById } from '../engine/ratios';
import { Card, fmtRatio, Pill } from '../ui';
import type { TabProps } from './types';

/** Indicative Malaysian SME services medians, for display only. */
const BENCH = [
  { id: 'ebitda_margin', label: 'EBITDA margin', median: 9, unit: '%' as const },
  { id: 'pat_margin', label: 'PAT margin', median: 5, unit: '%' as const },
  { id: 'current_ratio', label: 'Current ratio', median: 1.4, unit: 'x' as const },
  { id: 'de_tnw', label: 'Debt / TNW', median: 1.0, unit: 'x' as const },
  { id: 'debtor_days', label: 'Debtor days', median: 75, unit: 'days' as const },
  { id: 'roce', label: 'ROCE', median: 14, unit: '%' as const },
];

export function Insights({ company, years, a, checks }: TabProps) {
  const statusPill = (s: string) => <Pill signal={s === 'pass' ? 'green' : s === 'warn' ? 'amber' : 'red'}>{s === 'pass' ? 'Pass' : s === 'warn' ? 'Warning' : 'Fail'}</Pill>;
  return (
    <div className="stack">
      <Card title="Cross-validation checks" sub={`${checks.filter((c) => c.status === 'pass').length} of ${checks.length} pass`}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Year</th>
                <th>Check</th>
                <th>Result</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <Fragment key={y.fy}>
                  {checks
                    .filter((c) => c.fy === y.fy)
                    .map((c, i) => (
                      <tr key={c.id + i}>
                        <td>{i === 0 ? <b>{y.fy}</b> : ''}</td>
                        <td>{c.label}</td>
                        <td>{statusPill(c.status)}</td>
                        <td className="small">{c.detail}</td>
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid g2">
        <Card title="Auditor's report facts">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fact</th>
                  {years
                    .filter((y) => company.auditReports[y.fy])
                    .map((y) => (
                      <th key={y.fy}>{y.fy}</th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Opinion', 'opinion'],
                    ['Auditor', 'auditor'],
                    ['Engagement partner', 'partner'],
                    ['Signed on', 'signedOn'],
                    ['Going concern', 'goingConcern'],
                    ['Emphasis of matter', 'emphasisOfMatter'],
                    ['Key audit matters', 'keyAuditMatters'],
                    ['Other matter', 'otherMatter'],
                    ['Framework', 'framework'],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key}>
                    <td className="muted">{label}</td>
                    {years
                      .filter((y) => company.auditReports[y.fy])
                      .map((y) => (
                        <td key={y.fy} className="small">
                          {key === 'opinion' ? <Pill signal="green">{company.auditReports[y.fy][key]}</Pill> : company.auditReports[y.fy][key] || '–'}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4 style={{ margin: '14px 0 6px', fontSize: 13 }}>Disclosures to note</h4>
          <ul className="list small">
            {years.flatMap((y) => (company.disclosures[y.fy] ?? []).map((t) => <li key={y.fy + t}>{`${y.fy}: ${t}`}</li>))}
          </ul>
        </Card>
        <Card title="Sector benchmark" sub={`${years[0].fy} vs indicative SME services median (illustrative)`}>
          <div className="stack">
            {BENCH.map((b) => {
              const r = ratioById(a.ratios, b.id);
              const v = r.value ?? 0;
              const max = Math.max(Math.abs(v), b.median) * 1.25 || 1;
              return (
                <div key={b.id}>
                  <div className="small" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{b.label}</span>
                    <span>
                      <b>{fmtRatio(r.value, b.unit)}</b> <span className="muted">vs {fmtRatio(b.median, b.unit)}</span>
                    </span>
                  </div>
                  <div className="bar" style={{ height: 10, marginTop: 4 }}>
                    <span style={{ width: `${(Math.max(v, 0) / max) * 100}%`, background: `var(--${r.signal === 'na' ? 'na' : r.signal})` }} />
                  </div>
                  <div className="bar" style={{ height: 4, marginTop: 2, background: 'transparent' }}>
                    <span style={{ width: `${(b.median / max) * 100}%`, background: 'var(--muted)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
