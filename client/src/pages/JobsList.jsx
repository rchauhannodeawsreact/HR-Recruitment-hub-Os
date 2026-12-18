import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { searchJobs } from '../api';

const initialFilters = { q: '', location: 'Anywhere', skills: '', remote: false, source: 'all', sort: 'latest', sinceHours: 168 };

function ProviderStatus({ provider }) {
  return (
    <span className={`provider-status ${provider.status}`}>
      <span aria-hidden="true" className="status-dot" />
      {provider.name} · {provider.status === 'connected' ? `${provider.count} jobs` : 'temporarily unavailable'}
    </span>
  );
}

export default function JobsList() {
  const [filters, setFilters] = useState(initialFilters);
  const [jobs, setJobs] = useState([]);
  const [providers, setProviders] = useState([]);
  const [aiMode, setAiMode] = useState('explainable matching');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSearch = (nextFilters = filters) => {
    setLoading(true);
    setError('');
    searchJobs({ ...nextFilters, remote: nextFilters.remote ? 'true' : undefined })
      .then((result) => {
        setJobs(result.jobs || []);
        setProviders(result.providers || []);
        setAiMode(result.ai?.mode || 'explainable matching');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { runSearch(initialFilters); }, []);

  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); runSearch(filters); };

  return (
    <div className="discover-page">
      <section className="hero" aria-labelledby="discover-title">
        <div className="eyebrow"><span className="eyebrow-mark" aria-hidden="true">✦</span> AI-powered global search</div>
        <h1 id="discover-title">Your next opportunity<br /><span>is out there.</span></h1>
        <p className="hero-copy">One intelligent search across the world's leading job sources. Find work that fits your skills, goals, and life.</p>
        <form className="search-panel" onSubmit={submit} role="search" aria-label="Search global jobs">
          <div className="search-field search-main-field"><label htmlFor="job-query">What are you looking for?</label><input id="job-query" value={filters.q} onChange={(event) => update('q', event.target.value)} placeholder="Job title, skill, or company" /></div>
          <div className="search-field"><label htmlFor="job-location">Where?</label><input id="job-location" value={filters.location === 'Anywhere' ? '' : filters.location} onChange={(event) => update('location', event.target.value || 'Anywhere')} placeholder="Anywhere in the world" /></div>
          <button className="btn btn-primary search-button" type="submit" disabled={loading}>{loading ? 'Searching…' : 'Search jobs'} <span aria-hidden="true">↗</span></button>
        </form>
        <div className="quick-searches" aria-label="Popular searches"><span>Popular:</span>{['Remote product', 'Frontend engineer', 'Data science'].map((term) => <button type="button" key={term} onClick={() => { const next = { ...filters, q: term }; setFilters(next); runSearch(next); }}>{term}</button>)}</div>
      </section>

      <section className="results-section" aria-labelledby="results-title">
        <div className="results-toolbar"><div><div className="section-kicker">Curated for you</div><h2 id="results-title">Discover roles <span className="result-count">{jobs.length}</span></h2></div><div className="toolbar-actions"><label className="filter-select-label" htmlFor="source-filter">Source</label><select id="source-filter" value={filters.source} onChange={(event) => { const next = { ...filters, source: event.target.value }; setFilters(next); runSearch(next); }}><option value="all">All sources</option><option value="recrithub">RecruitHub</option><option value="remotive">Remotive</option><option value="arbeitnow">Arbeitnow</option></select><label className="toggle-label"><input type="checkbox" checked={filters.remote} onChange={(event) => update('remote', event.target.checked)} /> Remote only</label></div></div>
        <div className="ai-strip" role="status" aria-live="polite"><span className="ai-icon" aria-hidden="true">✦</span><div><strong>AI match insights are on</strong><span>Results are ranked by skills, intent, location, and work style using {aiMode}.</span></div><span className="ai-pulse" aria-hidden="true" /></div>
        <p className="sr-only" role="status" aria-live="polite">{loading ? 'Searching job sources.' : `${jobs.length} job${jobs.length === 1 ? '' : 's'} found.`}</p>
        {providers.length > 0 && <div className="provider-row" aria-label="Job source status">{providers.map((provider) => <ProviderStatus key={provider.id} provider={provider} />)}</div>}
        {error && <div className="error card" role="alert">Could not load jobs: {error}</div>}
        {loading && <div className="loading-state" aria-live="polite"><span className="spinner" aria-hidden="true" /> Finding your best matches…</div>}
        {!loading && !error && jobs.length === 0 && <div className="empty card"><strong>No close matches yet.</strong><span>Try a broader title, a different location, or remove a filter.</span></div>}
        {!loading && jobs.length > 0 && <div className="job-grid">{jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>}
      </section>
    </div>
  );
}

function JobCard({ job }) {
  const date = job.postedAt ? new Date(job.postedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'New';
  const detailPath = `/jobs/${job.sourceId === 'recrithub' ? job.id.replace('recrithub-', '') : job.id}`;
  return (
    <article className="job-card card"><div className="job-card-top"><span className="source-label"><span className="source-logo" style={{ background: job.sourceColor }}>{job.source?.slice(0, 1)}</span>{job.source}</span><span className="match-score">{job.matchScore}% match</span></div><h3>{job.title}</h3><p className="company-name">{job.company}</p><div className="meta"><span>{job.location || 'Worldwide'}</span><span>{job.type}</span><span>{date}</span></div><p className="job-description">{job.description.slice(0, 150)}{job.description.length > 150 ? '…' : ''}</p><div className="match-reasons" aria-label="Why this job matches"><span className="reason-label">Why it matches</span>{job.matchReasons.slice(0, 2).map((reason) => <span key={reason} className="reason">{reason}</span>)}</div><div className="job-card-footer"><span className="badge badge-open">Open</span>{job.url ? <a className="view-link" href={job.url} target="_blank" rel="noreferrer">View at source <span aria-hidden="true">↗</span></a> : <Link className="view-link" to={detailPath}>View role <span aria-hidden="true">↗</span></Link>}</div></article>
  );
}
