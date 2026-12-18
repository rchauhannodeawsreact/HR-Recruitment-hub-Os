import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import * as db from './db.js';
import { answerJobQuestion, searchAggregatedJobs, searchFreelanceJobs } from './aggregator.js';
import { runAffiliateSync } from './affiliate-sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ---------- Auth helper ----------
function requireAdmin(req, res, next) {
  // Keep the server compatible with the Node.js runtime available in the
  // deployment environment (Node 12 does not support optional chaining).
  const authorization = req.headers.authorization || '';
  const token = authorization.replace('Bearer ', '');
  db.verifyToken(token).then((ok) => {
    if (!ok) return res.status(401).json({ error: 'Unauthorized' });
    next();
  });
}

// ---------- Public API ----------
app.get('/api/jobs', async (req, res) => {
  try {
    const status = req.query.status || 'open';
    const jobs = await db.getJobs({ status: status === 'all' ? undefined : status });
    res.json(jobs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/jobs/:id', async (req, res) => {
  try {
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const jobs = await db.getJobs({ status: 'open' });
    const affiliateJobs = await db.getAffiliateJobs();
    const result = await searchAggregatedJobs({
      localJobs: jobs,
      affiliateJobs,
      query: req.query.q || '',
      location: req.query.location || '',
      remote: req.query.remote === 'true',
      skills: req.query.skills || '',
      source: req.query.source || 'all',
      sort: req.query.sort || 'match',
      sinceHours: Number(req.query.sinceHours) || 0,
      limit: Number(req.query.limit) || 100,
    });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/freelance/search', async (req, res) => {
  try {
    const affiliateJobs = await db.getAffiliateJobs();
    res.json(await searchFreelanceJobs({
      affiliateJobs,
      query: req.query.q || '',
      sector: req.query.sector || 'All sectors',
      remote: req.query.remote === 'true',
      sort: req.query.sort || 'latest',
      sinceHours: Number(req.query.sinceHours) || 0,
      limit: Number(req.query.limit) || 100,
    }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const jobs = await db.getJobs({ status: 'open' });
    const affiliateJobs = await db.getAffiliateJobs();
    const body = req.body || {};
    res.json(await answerJobQuestion({ message: body.message || '', localJobs: jobs, affiliateJobs }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/jobs/:id/apply', async (req, res) => {
  try {
    const { name, email, phone, resumeUrl, coverLetter } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    const application = await db.createApplication({
      jobId: req.params.id,
      name,
      email,
      phone,
      resumeUrl,
      coverLetter,
    });
    res.status(201).json(application);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---------- Admin API ----------
app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const token = await db.authenticateAdmin(username, password);
    if (!token) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/admin/affiliate-sync', requireAdmin, async (req, res) => {
  try {
    res.json(await db.getAffiliateSync());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/admin/affiliate-sync', requireAdmin, async (req, res) => {
  try {
    res.json(await runAffiliateSync());
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

app.get('/api/admin/jobs', requireAdmin, async (req, res) => {
  try {
    const jobs = await db.getJobs({}); // all statuses
    res.json(jobs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/admin/jobs', requireAdmin, async (req, res) => {
  try {
    const job = await db.createJob(req.body);
    res.status(201).json(job);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/admin/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const job = await db.updateJob(req.params.id, req.body);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/admin/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const ok = await db.deleteJob(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Job not found' });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/admin/applications', requireAdmin, async (req, res) => {
  try {
    const apps = await db.getApplications({
      jobId: req.query.jobId,
      status: req.query.status,
    });
    res.json(apps);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/admin/applications/:id', requireAdmin, async (req, res) => {
  try {
    const app = await db.updateApplication(req.params.id, req.body);
    if (!app) return res.status(404).json({ error: 'Application not found' });
    res.json(app);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Serve React build ----------
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) {
      res.status(404).send('Frontend not built. Run npm run build in /client first.');
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`HR Recruit server listening on http://0.0.0.0:${PORT}`);
  console.log(`DATA_DIR=${process.env.DATA_DIR || '(local ./data)'}`);
  const syncInterval = Number(process.env.AFFILIATE_SYNC_INTERVAL_MS) || 24 * 60 * 60 * 1000;
  if (process.env.AFFILIATE_SYNC_ON_START !== 'false') {
    runAffiliateSync().catch((error) => console.error(`Initial affiliate sync failed: ${error.message}`));
  }
  setInterval(() => {
    runAffiliateSync().catch((error) => console.error(`Scheduled affiliate sync failed: ${error.message}`));
  }, syncInterval).unref();
});
