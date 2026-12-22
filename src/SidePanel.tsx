import { useEffect, useRef, useState } from 'react';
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


interface Note {
  at: string;
  text: string;
}

const SUGGESTIONS = ['Why this recommendation?', 'Debt service coverage', 'Revenue trend', 'Debtor days', 'Key risks', 'Data checks'];

/** Docked right-hand panel with two tabs: Ask (keyword Q&A) and Notes (stored in the browser). */
export function SidePanel(props: TabProps & { view: 'ask' | 'note'; setView: (v: 'ask' | 'note') => void; onClose: () => void }) {
  const { view, setView, onClose } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <aside className="side" role="complementary" aria-label="Assistant panel">
      <header className="side-head">
        <div className="seg seg-sm" role="tablist">
          <button role="tab" aria-selected={view === 'ask'} className={view === 'ask' ? 'on' : ''} onClick={() => setView('ask')}>
            Ask <span className="beta">beta</span>
          </button>
          <button role="tab" aria-selected={view === 'note'} className={view === 'note' ? 'on' : ''} onClick={() => setView('note')}>
            Notes
          </button>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close panel" title="Close (Esc)">
          ✕
        </button>
      </header>
      {view === 'ask' ? <AskPane {...props} /> : <NotesPane jobId={props.company.jobId} />}
    </aside>
  );
}

function AskPane(props: TabProps) {
  const [q, setQ] = useState('');
  const [log, setLog] = useState<{ q: string; a: string }[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [log]);
  const ask = (text: string) => {
    if (!text.trim()) return;
    setLog((l) => [...l, { q: text, a: answer(text, props) }]);
    setQ('');
  };
  return (
    <>
      <div className="side-body">
        {!log.length && (
          <div className="side-empty">
            <p className="side-title">Ask about {props.company.name.split(' (')[0]}</p>
            <p className="muted small">Answers come from the spread, ratios and rule engine. Nothing leaves the browser.</p>
          </div>
        )}
        <div className="chips">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="chip" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="chat">
          {log.map((m, i) => (
            <div key={i} className="chat-turn">
              <div className="q">{m.q}</div>
              <div className="a">{m.a}</div>
            </div>
          ))}
          <div ref={end} />
        </div>
      </div>
      <form
        className="side-foot"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…" aria-label="Question" autoFocus />
        <button className="btn btn-primary" disabled={!q.trim()}>
          Ask
        </button>
      </form>
    </>
  );
}

function NotesPane({ jobId }: { jobId: string }) {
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
    <>
      <div className="side-body">
        {notes.map((nt, i) => (
          <div key={i} className="note">
            <div className="note-meta">
              <span>{nt.at}</span>
              <button className="link" onClick={() => save(notes.filter((_, k) => k !== i))}>
                Delete
              </button>
            </div>
            {nt.text}
          </div>
        ))}
        {!notes.length && (
          <div className="side-empty">
            <p className="side-title">Analyst notes</p>
            <p className="muted small">Notes for the credit file, saved in this browser only.</p>
          </div>
        )}
      </div>
      <div className="side-foot side-foot-col">
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note…" aria-label="Note" />
        <button
          className="btn btn-primary"
          disabled={!text.trim()}
          onClick={() => {
            save([{ at: new Date().toLocaleString(), text: text.trim() }, ...notes]);
            setText('');
          }}
        >
          Save note
        </button>
      </div>
    </>
  );
}
