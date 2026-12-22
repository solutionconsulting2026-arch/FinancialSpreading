import { useState } from 'react';
import { derive } from './engine/derive';
import { RATIOS } from './engine/ratios';
import type { TabProps } from './tabs/types';
import { fmtRatio, short } from './ui';

/** Ask (beta): answers questions from the spread by keyword match. No model call; nothing leaves the browser. */
export function answer(q: string, props: TabProps): string {
  const { years, a, n, checks } = props;
  const s = q.toLowerCase();
  const d = derive(years[0]);
  const fy = years[0].fy;
  const hit = RATIOS.find((r) => s.includes(r.name.toLowerCase()) || s.includes(r.id.replace(/_/g, ' ')));
  if (hit) {
    const r = a.ratios.find((x) => x.def.id === hit.id)!;
    return `${hit.name} (${hit.formula}): ${years.map((y, i) => `${y.fy} ${fmtRatio(r.series[i], hit.unit)}`).join(', ')}. Signal ${r.signal === 'na' ? 'not scored' : r.signal}.`;
  }
  if (/dscr|debt service/.test(s)) return answer('DSCR (Adjusted)', props);
  if (/recommend|decision|approve|decline/.test(s)) return `${a.recommendation}. Score ${a.score.toFixed(1)} (${a.band}). ${a.cappedBy.length ? 'Capped by ' + a.cappedBy.join('; ') + '.' : ''}`;
  if (/revenue|sales|turnover|trend|growth/.test(s)) return n.trend;
  if (/debt|leverage|gearing|borrow/.test(s)) return n.leverage;
  if (/liquid|cash|current ratio|working capital/.test(s)) return n.liquidity;
  if (/audit|opinion|going concern/.test(s)) return n.auditor;
  if (/risk|concern|weak|trigger/.test(s)) return n.risks;
  if (/strength|positive|support/.test(s)) return n.strengths.join('; ') || 'No green benchmark ratios.';
  if (/check|warning|reconcil|integrity/.test(s)) {
    const w = checks.filter((c) => c.status !== 'pass');
    return w.length ? w.map((c) => `${c.fy} ${c.label}: ${c.detail}`).join(' · ') : 'All checks pass.';
  }
  if (/profit|pat|ebitda|margin/.test(s)) return `${fy}: EBITDA ${short(d.ebitda)}, PBT ${short(d.pbt)}, PAT ${short(d.pat)} (adjusted ${short(d.adjPat)}).`;
  if (/condition|covenant/.test(s)) return n.conditions.join('; ');
  return 'Try asking about revenue trend, leverage, liquidity, DSCR, auditor, risks, checks, conditions, or any ratio by name (e.g. "debtor days").';
}

export function AskModal(props: TabProps & { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [log, setLog] = useState<{ q: string; a: string }[]>([]);
  const ask = (text: string) => {
    if (!text.trim()) return;
    setLog((l) => [...l, { q: text, a: answer(text, props) }]);
    setQ('');
  };
  return (
    <div className="modal-bg" onClick={props.onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Ask">
        <div className="card-head">
          <h3>
            Ask about this company <span className="beta">beta</span>
          </h3>
          <button className="btn" onClick={props.onClose}>
            Close
          </button>
        </div>
        <div className="controls">
          {['Why this recommendation?', 'Debt service coverage', 'Debtor days', 'Data checks'].map((s) => (
            <button key={s} className="btn small" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="chat">
          {log.map((m, i) => (
            <div key={i} className="stack" style={{ gap: 6 }}>
              <div className="q">{m.q}</div>
              <div className="a">{m.a}</div>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
          className="controls"
        >
          <input style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…" aria-label="Question" autoFocus />
          <button className="btn btn-primary">Ask</button>
        </form>
      </div>
    </div>
  );
}

interface Note {
  at: string;
  text: string;
}

export function NotesModal({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const key = `fs-notes-${jobId}`;
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]');
    } catch {
      return [];
    }
  });
  const [text, setText] = useState('');
  const save = (next: Note[]) => {
    setNotes(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Notes">
        <div className="card-head">
          <h3>Analyst notes</h3>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </div>
        <textarea rows={4} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note for the credit file…" aria-label="Note" />
        <div className="controls" style={{ margin: '8px 0 14px' }}>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!text.trim()) return;
              save([{ at: new Date().toLocaleString(), text: text.trim() }, ...notes]);
              setText('');
            }}
          >
            Save note
          </button>
          <span className="small muted">Saved in this browser only.</span>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {notes.map((nt, i) => (
            <div key={i} className="note">
              <div className="small muted" style={{ display: 'flex', justifyContent: 'space-between' }}>
                {nt.at}
                <button className="btn small" style={{ padding: '0 8px' }} onClick={() => save(notes.filter((_, k) => k !== i))}>
                  Delete
                </button>
              </div>
              {nt.text}
            </div>
          ))}
          {!notes.length && <p className="muted small">No notes yet.</p>}
        </div>
      </div>
    </div>
  );
}
