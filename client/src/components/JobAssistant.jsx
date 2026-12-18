import { useEffect, useRef, useState } from 'react';
import { askJobAssistant } from '../api';

const starter = { role: 'assistant', text: 'Hi! I can search the connected job sources and explain job listings. Try “Find remote frontend jobs” or “Show data roles in London”.' };

export default function JobAssistant() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([starter]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const launcherRef = useRef(null);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const handleDocumentKeyDown = (event) => { if (event.key === 'Escape') { setOpen(false); launcherRef.current?.focus(); } };
    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => document.removeEventListener('keydown', handleDocumentKeyDown);
  }, [open]);

  const close = () => { setOpen(false); window.setTimeout(() => launcherRef.current?.focus(), 0); };

  const send = async (event) => {
    event?.preventDefault();
    const value = message.trim();
    if (!value || loading) return;
    setMessages((current) => [...current, { role: 'user', text: value }]);
    setMessage('');
    setLoading(true);
    try {
      const result = await askJobAssistant(value);
      setMessages((current) => [...current, { role: 'assistant', text: result.message, jobs: result.jobs || [], suggestedSearch: result.suggestedSearch }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', text: `I couldn't search the job sources right now: ${error.message}` }]);
    } finally { setLoading(false); }
  };

  return (
    <>
      <button ref={launcherRef} className="assistant-launcher" type="button" aria-expanded={open} aria-controls="job-assistant-panel" onClick={() => setOpen((value) => !value)}>
        <span aria-hidden="true">✦</span><span className="assistant-launcher-label">Ask RecruitHub AI</span>
      </button>
      {open && <section id="job-assistant-panel" ref={panelRef} className="assistant-panel" role="dialog" aria-modal="false" aria-labelledby="assistant-title">
        <div className="assistant-header"><div><span className="assistant-kicker">Job search assistant</span><h2 id="assistant-title">Find your fit</h2></div><button className="assistant-close" type="button" aria-label="Close job assistant" onClick={close}>×</button></div>
        <div className="assistant-scope"><span aria-hidden="true">●</span> Job information only · Connected sources</div>
        <div className="assistant-messages" aria-live="polite" aria-label="Assistant conversation">
          {messages.map((item, index) => <div className={`assistant-message ${item.role}`} key={`${item.role}-${index}`}><p>{item.text}</p>{item.suggestedSearch && <button type="button" className="suggestion-chip" onClick={() => setMessage(item.suggestedSearch.q)} aria-label={`Use suggested search ${item.suggestedSearch.q}`}>Search “{item.suggestedSearch.q}”</button>}{item.jobs?.map((job) => <JobSummary job={job} key={job.id} />)}</div>)}
          {loading && <div className="assistant-message assistant"><p className="assistant-loading" role="status">Checking job sources…</p></div>}
        </div>
        <form className="assistant-form" onSubmit={send}><label className="sr-only" htmlFor="assistant-message">Ask about jobs</label><input id="assistant-message" ref={inputRef} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about jobs…" autoComplete="off" /><button className="btn btn-primary btn-sm" type="submit" disabled={loading || !message.trim()}>Send</button></form>
        <p className="assistant-hint">Press Escape to close. The assistant only answers with job-source information.</p>
      </section>}
    </>
  );
}

function JobSummary({ job }) {
  const posted = job.postedAt ? new Date(job.postedAt).toLocaleDateString() : 'Not provided';
  return <article className="assistant-job"><div className="assistant-job-title"><strong>{job.title}</strong><span>{job.matchScore}% match</span></div><p><strong>Company:</strong> {job.company}</p><p><strong>Location:</strong> {job.location} · <strong>Type:</strong> {job.type} · <strong>Remote:</strong> {job.remote ? 'Yes' : 'No'}</p><p><strong>Posted:</strong> {posted}</p><p>{job.description || 'No description provided by this source.'}</p>{job.requirements?.length > 0 && <p><strong>Skills:</strong> {job.requirements.join(', ')}</p>}<p><strong>Why it matches:</strong> {job.matchReasons?.join('; ') || 'Relevant job source match'}</p><p><strong>Source:</strong> {job.source}{job.url && <> · <a href={job.url} target="_blank" rel="noreferrer">Open listing</a></>}</p></article>;
}
