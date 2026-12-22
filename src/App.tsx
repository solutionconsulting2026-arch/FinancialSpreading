import { useEffect, useMemo, useState } from 'react';
import { company, printed, years as allYears } from './data/cdm';
import { crossChecks } from './engine/checks';
import { derive, growth } from './engine/derive';
import { narrate } from './engine/narrative';
import { assess } from './engine/score';
import { exportExcel } from './export';
import { Card, Collapsible, ScaleCtx, scaleLabel, short, pctTxt, type Scale } from './ui';
import { Overview } from './tabs/Overview';
import { Financials } from './tabs/Financials';
import { CashFlow } from './tabs/CashFlow';
import { Ratios } from './tabs/Ratios';
import { Decision } from './tabs/Decision';
import { Insights } from './tabs/Insights';
import { Projection } from './tabs/Projection';
import { SidePanel } from './SidePanel';

const TABS = ['Overview', 'Financial Data', 'Cash Flow', 'Ratios', 'Credit Decision', 'Insights & Watch-Outs', 'Projection & Simulation'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const [scale, setScale] = useState<Scale>(1);
  const [count, setCount] = useState(Math.min(3, allYears.length));
  const [tab, setTab] = useState<Tab>(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    return (TABS as readonly string[]).includes(h) ? (h as Tab) : 'Overview';
  });
  const [panel, setPanel] = useState<'ask' | 'note' | null>(null);
  useEffect(() => {
    history.replaceState(null, '', `#${encodeURIComponent(tab)}`);
  }, [tab]);

  const years = useMemo(() => allYears.slice(0, count), [count]);
  const a = useMemo(() => assess(years), [years]);
  const n = useMemo(() => narrate(company, years, a), [years, a]);
  const checks = useMemo(() => crossChecks(years, printed), [years]);
  const warnings = checks.filter((c) => c.status !== 'pass');

  const d = derive(years[0]);
  const pd = years[1] ? derive(years[1]) : undefined;
  const fyRange = `${years[years.length - 1].fy} – ${years[0].fy}`;
  const counts = a.scoredCounts;
  const recoClass = a.recommendation.split(' ')[0];

  const props = { company, years, a, n, checks };

  return (
    <ScaleCtx.Provider value={scale}>
      <div className={`wrap ${panel ? 'with-side' : ''}`}>
        <div className="topbar">
          <div>
            <h1>{company.name}</h1>
            <p className="muted small">
              Financial analysis · job <b>{company.jobId}</b> · {years.length} years spread from {company.documents.length} audited reports · {company.standards}
            </p>
          </div>
          <div className="controls">
            <label>
              Amounts in
              <select value={scale} onChange={(e) => setScale(Number(e.target.value) as Scale)} aria-label="Amounts in">
                {([1, 1000, 1_000_000] as Scale[]).map((s) => (
                  <option key={s} value={s}>
                    {scaleLabel[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Years
              <select value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Years">
                {allYears.slice(1).map((_, i) => (
                  <option key={i} value={i + 2}>
                    {i + 2} years ({allYears[i + 1].fy}–{allYears[0].fy})
                  </option>
                ))}
              </select>
            </label>
            <button className={`btn ${panel === 'ask' ? 'btn-on' : ''}`} onClick={() => setPanel(panel === 'ask' ? null : 'ask')}>
              Ask <span className="beta">beta</span>
            </button>
            <button className={`btn ${panel === 'note' ? 'btn-on' : ''}`} onClick={() => setPanel(panel === 'note' ? null : 'note')}>
              Add Note
            </button>
            <button className="btn btn-primary" onClick={() => exportExcel(company, years, a, checks)}>
              Export to Excel
            </button>
          </div>
        </div>

        <Card>
          <div className="info">
            <dl className="kv">
              <dt>Company</dt>
              <dd>
                <b>{company.name}</b>
              </dd>
              <dt>Registration</dt>
              <dd>{company.regNo}</dd>
              <dt>Financial years</dt>
              <dd>
                {fyRange} · FYE 31 Dec · {years.map((y) => `${y.fy} ${y.basis}`).join(', ')}
              </dd>
              <dt>Sector</dt>
              <dd>
                {company.sector} <span className="muted small">— {company.sectorNote}</span>
              </dd>
              <dt>Scoring rules</dt>
              <dd>Bank SME rule-set v1 · 6 groups, weights 20/20/30/15/10/5 · 4-stage trigger engine</dd>
              <dt>Auditor</dt>
              <dd>{company.auditor}</dd>
            </dl>
            <div className="stack">
              <div className={`reco reco-${recoClass}`}>
                <div className="small">Recommendation</div>
                <div className="big">{a.recommendation}</div>
                {a.cappedBy.length > 0 && <div className="small">Capped by: {a.cappedBy.join('; ')}</div>}
              </div>
              <div>
                <div className="small muted">Weighted score</div>
                <div>
                  <span className="score-big">{a.score.toFixed(1)}</span> <span className="muted">/ 100</span> <span className={`pill pill-${a.band === 'STRONG' || a.band === 'ADEQUATE' ? 'green' : a.band === 'WATCH' ? 'amber' : 'red'}`}>{a.band}</span>
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>
                  <b>{a.ratios.length} ratios</b> computed · {a.ratios.filter((r) => r.def.scored).length} benchmark ratios scored
                </div>
                <div className="split">
                  <span>
                    <span className="dot dot-green" /> {counts.green} green
                  </span>
                  <span>
                    <span className="dot dot-amber" /> {counts.amber} amber
                  </span>
                  <span>
                    <span className="dot dot-red" /> {counts.red} red
                  </span>
                </div>
              </div>
            </div>
            <div>
              <div className="small muted" style={{ marginBottom: 8 }}>
                Source documents
              </div>
              <ul className="doclist">
                {company.documents.map((doc) => (
                  <li key={doc.name}>
                    <span className="doc-ico">PDF</span>
                    <span>
                      <b>{doc.name}.pdf</b>
                      <br />
                      <span className="muted">
                        {doc.kind} · {doc.years} · {doc.basis} · {doc.pages} pages{doc.scanned ? ' · scanned' : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        {warnings.length > 0 && (
          <Collapsible title={`⚠ Data checks — ${warnings.length} warning${warnings.length > 1 ? 's' : ''}`} tone={warnings.some((w) => w.status === 'fail') ? 'red' : 'amber'}>
            <ul>
              {warnings.map((w, i) => (
                <li key={i}>
                  <b>{w.fy}</b> · {w.label}: {w.detail}
                </li>
              ))}
            </ul>
          </Collapsible>
        )}

        <div className="grid g5">
          <Kpi label="Revenue" value={short(d.revenue)} meta={pd ? `${pctTxt(growth(d.revenue, pd.revenue))} YoY` : ''} tone={pd && d.revenue < pd.revenue ? 'neg' : 'pos'} />
          <Kpi label="EBITDA" value={short(d.ebitda)} meta={`${((d.ebitda / d.revenue) * 100).toFixed(1)}% margin`} />
          <Kpi label="PAT" value={short(d.pat)} meta={`${pd ? pctTxt(growth(d.pat, pd.pat)) + ' YoY · ' : ''}${((d.pat / d.revenue) * 100).toFixed(1)}% margin`} tone={pd && d.pat < pd.pat ? 'neg' : 'pos'} />
          <Kpi label="Total Debt" value={short(d.totalDebt)} meta={pd ? `${pctTxt(growth(d.totalDebt, pd.totalDebt))} YoY` : ''} tone={pd && d.totalDebt > pd.totalDebt ? 'neg' : 'pos'} />
          <Kpi label="Tangible Net Worth" value={short(d.tnw)} meta={`Equity ${short(d.equity)} less intangibles`} />
        </div>

        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t === 'Ratios' ? `${a.ratios.length} Ratios` : t}
            </button>
          ))}
        </nav>

        {tab === 'Overview' && <Overview {...props} />}
        {tab === 'Financial Data' && <Financials {...props} />}
        {tab === 'Cash Flow' && <CashFlow {...props} />}
        {tab === 'Ratios' && <Ratios {...props} />}
        {tab === 'Credit Decision' && <Decision {...props} />}
        {tab === 'Insights & Watch-Outs' && <Insights {...props} />}
        {tab === 'Projection & Simulation' && <Projection {...props} />}

        <footer>
          Figures spread from audited financial statements ({company.standards}). Scores, triggers and commentary are computed deterministically in the browser; this is a demo stub, not a credit decision.
        </footer>
      </div>
      {panel && <SidePanel {...props} view={panel} setView={setPanel} onClose={() => setPanel(null)} />}
    </ScaleCtx.Provider>
  );
}

function Kpi({ label, value, meta, tone }: { label: string; value: string; meta: string; tone?: 'pos' | 'neg' }) {
  return (
    <Card className="kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      <div className={`meta ${tone ?? 'muted'}`}>{meta}</div>
    </Card>
  );
}
