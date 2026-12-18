import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getJob, applyToJob } from '../api';

export default function JobDetail() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    resumeUrl: '',
    coverLetter: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    getJob(id)
      .then(setJob)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await applyToJob(id, form);
      setSuccess(true);
      setForm({ name: '', email: '', phone: '', resumeUrl: '', coverLetter: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="muted">Loading…</p>;
  if (!job) return <p className="error">{error || 'Job not found'}</p>;

  return (
    <>
      <Link to="/" className="muted" style={{ fontSize: '0.9rem' }}>
        ← All jobs
      </Link>

      <div className="page-header" style={{ marginTop: '1rem' }}>
        <div>
          <h1>{job.title}</h1>
          <div className="meta" style={{ marginTop: '0.4rem' }}>
            {job.department && <span>{job.department}</span>}
            {job.location && <span>📍 {job.location}</span>}
            {job.type && <span>{job.type}</span>}
            <span className={`badge badge-${job.status}`}>{job.status}</span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '0.75rem' }}>About the role</h3>
        <p style={{ whiteSpace: 'pre-wrap' }}>{job.description}</p>

        {job.requirements?.length > 0 && (
          <>
            <h3 style={{ margin: '1.25rem 0 0.5rem' }}>Requirements</h3>
            <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-muted)' }}>
              {job.requirements.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      {job.status === 'open' && (
        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>Apply for this position</h3>
          {success ? (
            <p className="success-msg">
              Application submitted successfully! We will be in touch.
            </p>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Full name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Resume / LinkedIn URL</label>
                <input
                  placeholder="https://..."
                  value={form.resumeUrl}
                  onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Cover letter</label>
                <textarea
                  value={form.coverLetter}
                  onChange={(e) => setForm({ ...form, coverLetter: e.target.value })}
                />
              </div>
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit application'}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
