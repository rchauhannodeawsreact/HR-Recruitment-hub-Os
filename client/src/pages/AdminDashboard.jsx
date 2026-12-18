import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAdminJobs,
  getApplications,
  updateApplication,
  deleteJob,
  updateJob,
} from '../api';

const STATUS_OPTIONS = ['new', 'reviewing', 'interview', 'hired', 'rejected'];

export default function AdminDashboard() {
  const [tab, setTab] = useState('jobs');
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [j, a] = await Promise.all([getAdminJobs(), getApplications()]);
      setJobs(j);
      setApps(a);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (id, status) => {
    try {
      await updateApplication(id, { status });
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleToggleJob = async (job) => {
    const next = job.status === 'open' ? 'closed' : 'open';
    try {
      const updated = await updateJob(job.id, { status: next });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? updated : j)));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleDeleteJob = async (id) => {
    if (!confirm('Delete this job and all its applications?')) return;
    try {
      await deleteJob(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
      setApps((prev) => prev.filter((a) => a.jobId !== id));
    } catch (e) {
      alert(e.message);
    }
  };

  if (loading) return <p className="muted">Loading dashboard…</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <>
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <Link to="/admin/jobs/new" className="btn btn-primary">
          + New Job
        </Link>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <button
          className={`btn btn-sm ${tab === 'jobs' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTab('jobs')}
        >
          Jobs ({jobs.length})
        </button>
        <button
          className={`btn btn-sm ${tab === 'apps' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTab('apps')}
        >
          Applications ({apps.length})
        </button>
      </div>

      {tab === 'jobs' && (
        <div className="card table-wrap">
          {jobs.length === 0 ? (
            <p className="empty">No jobs yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Department</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <strong>{job.title}</strong>
                    </td>
                    <td>{job.department || '—'}</td>
                    <td>{job.location || '—'}</td>
                    <td>
                      <span className={`badge badge-${job.status}`}>{job.status}</span>
                    </td>
                    <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <Link
                        to={`/admin/jobs/${job.id}/edit`}
                        className="btn btn-ghost btn-sm"
                      >
                        Edit
                      </Link>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleToggleJob(job)}
                      >
                        {job.status === 'open' ? 'Close' : 'Reopen'}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteJob(job.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'apps' && (
        <div className="card table-wrap">
          {apps.length === 0 ? (
            <p className="empty">No applications yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Job</th>
                  <th>Applied</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <strong>{app.name}</strong>
                      <br />
                      <span className="muted" style={{ fontSize: '0.85rem' }}>
                        {app.email}
                      </span>
                    </td>
                    <td>{app.jobTitle}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {new Date(app.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                        style={{
                          background: 'var(--bg)',
                          border: '1px solid var(--border)',
                          borderRadius: 6,
                          padding: '0.3rem 0.5rem',
                        }}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost btn-sm"
                        >
                          Resume
                        </a>
                      )}
                      {app.coverLetter && (
                        <details style={{ marginTop: 4 }}>
                          <summary className="muted" style={{ cursor: 'pointer', fontSize: '0.85rem' }}>
                            Cover letter
                          </summary>
                          <p style={{ fontSize: '0.85rem', marginTop: 4, whiteSpace: 'pre-wrap' }}>
                            {app.coverLetter}
                          </p>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
