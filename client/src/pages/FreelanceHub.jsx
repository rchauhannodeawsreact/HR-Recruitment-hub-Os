import { useEffect, useState } from 'react';
import { searchFreelanceJobs } from '../api';

const initialFilters = { q: '', sector: 'All sectors', remote: false };

export default function FreelanceHub() {
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState({ jobs: [], sectors: [], providers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const search = (next = filters) => {
    setLoading(true); setError('');
    searchFreelanceJobs({ ...next, remote: next.remote ? 'true' : undefined, sort: 'latest', sinceHours: 720 })
      .then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };

  useEffect(() => { search(initialFilters); }, []);
  const submit = (event) => { event.preventDefault(); search(filters); };
  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  return <div className="freelance-page">
    <section className="freelance-hero" aria-labelledby="freelance-title">
      <div className="eyebrow"><span className="eyebrow-mark" aria-hidden="true">✦</span> Independent work marketplace</div>
      <h1 id="freelance-title">Build your next<br /><span>great project.</span></h1>
      <p className="hero-copy">A focused aggregator for freelance projects, flexible contracts, and specialist work across every sector.</p>
      <form className="freelance-search" role="search" aria-label="Search freelance projects" onSubmit={submit}><label className="sr-only" htmlFor="freelance-query">Search freelance projects</label><input id="freelance-query" value={filters.q} onChange={(event) => update('q', event.target.value)} placeholder="Search skills, project, or client" /><button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Searching…' : 'Find projects'} <span aria-hidden="true">↗</span></button></form>
    </section>
    <section className="freelance-results" aria-labelledby="freelance-results-title">
      <div className="results-toolbar"><div><div className="section-kicker freelance-kicker">Curated freelance work</div><h2 id="freelance-results-title">Latest projects <span className="result-count">{data.jobs.length}</span></h2></div><div className="freelance-filters"><label htmlFor="sector-filter">Sector</label><select id="sector-filter" value={filters.sector} onChange={(event) => { const next = { ...filters, sector: event.target.value }; setFilters(next); search(next); }}>{(data.sectors.length ? data.sectors : ['All sectors']).map((sector) => <option key={sector}>{sector}</option>)}</select><label className="toggle-label"><input type="checkbox" checked={filters.remote} onChange={(event) => update('remote', event.target.checked)} /> Remote only</label></div></div>
      <p className="sr-only" role="status" aria-live="polite">{loading ? 'Loading freelance projects.' : `${data.jobs.length} freelance projects found.`}</p>
      {data.providers.length > 0 && <div className="provider-row" aria-label="Freelance source status">{data.providers.map((provider) => <span className={`provider-status ${provider.status}`} key={provider.id}><span aria-hidden="true" className="status-dot" />{provider.name} · {provider.count} projects</span>)}</div>}
      {error && <div className="error card" role="alert">Could not load freelance projects: {error}</div>}
      {loading && <div className="loading-state" aria-live="polite"><span className="spinner" aria-hidden="true" /> Finding new projects…</div>}
      {!loading && !error && <div className="freelance-grid">{data.jobs.map((job) => <FreelanceCard key={job.id} job={job} />)}</div>}
      {!loading && !error && !data.jobs.length && <div className="empty card"><strong>No projects match those filters.</strong><span>Try another sector or a broader search.</span></div>}
    </section>
  </div>;
}

function FreelanceCard({ job }) {
  return <article className="freelance-card card"><div className="freelance-card-top"><span className="freelance-sector">{job.sector}</span><span className="match-score">{job.matchScore}% fit</span></div><h3>{job.title}</h3><p className="company-name">{job.company}</p><div className="meta"><span>{job.location}</span><span>{job.type}</span></div><p className="job-description">{job.description}</p><div className="freelance-details"><span><strong>Budget</strong>{job.budget || 'Discuss with client'}</span><span><strong>Duration</strong>{job.duration || 'Flexible'}</span></div><div className="match-reasons"><span className="reason-label">Skills needed</span>{job.requirements.map((skill) => <span className="reason" key={skill}>{skill}</span>)}</div><div className="job-card-footer"><span className="source-label">{job.source}</span>{job.url ? <a className="view-link" href={job.url} target="_blank" rel="noreferrer">View project <span aria-hidden="true">↗</span></a> : <span className="muted">Contact via platform</span>}</div></article>;
}
