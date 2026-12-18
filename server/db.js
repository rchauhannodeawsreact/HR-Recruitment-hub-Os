import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomBytes } from 'crypto';

function uuidv4() {
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// On Wasmer Edge we mount a volume at /data
// Locally we fall back to ./data next to the project root
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const defaultData = {
  jobs: [
    {
      id: 'job-1',
      title: 'Frontend Engineer',
      department: 'Engineering',
      location: 'Remote',
      type: 'Full-time',
      description:
        'We are looking for a React-focused frontend engineer to build beautiful product experiences.',
      requirements: ['React', 'TypeScript', 'CSS', '3+ years experience'],
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'job-2',
      title: 'People Operations Specialist',
      department: 'People',
      location: 'Bangalore / Hybrid',
      type: 'Full-time',
      description:
        'Help us scale our hiring processes, candidate experience and internal people programs.',
      requirements: ['HR experience', 'ATS tools', 'Excellent communication'],
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  applications: [],
  affiliateJobs: {},
  affiliateSync: null,
  // Simple single-admin auth (change password in production!)
  admin: {
    username: 'admin',
    // plain text for demo only – replace with a hash in real use
    password: 'admin123',
  },
};

async function ensureDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(defaultData, null, 2));
  }
}

async function readDb() {
  await ensureDb();
  const raw = await fs.readFile(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

async function writeDb(data) {
  await ensureDb();
  // Atomic-ish write
  const tmp = DB_PATH + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, DB_PATH);
}

export async function getJobs({ status } = {}) {
  const db = await readDb();
  let jobs = db.jobs;
  if (status) jobs = jobs.filter((j) => j.status === status);
  return jobs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function getAffiliateJobs() {
  const db = await readDb();
  return db.affiliateJobs || {};
}

export async function getAffiliateSync() {
  const db = await readDb();
  return db.affiliateSync || null;
}

export async function saveAffiliateSync(snapshot) {
  const db = await readDb();
  const previousJobs = db.affiliateJobs || {};
  const nextJobs = { ...previousJobs };
  (snapshot.sources || []).forEach((source) => {
    if (source.status === 'connected') nextJobs[source.id] = source.jobs || [];
    else if (!Array.isArray(nextJobs[source.id])) nextJobs[source.id] = [];
  });
  db.affiliateJobs = nextJobs;
  db.affiliateSync = {
    fetchedAt: snapshot.fetchedAt,
    sources: (snapshot.sources || []).map(({ id, name, kind, status, error, jobs }) => ({
      id, name, kind, status, error, count: Array.isArray(nextJobs[id]) ? nextJobs[id].length : 0,
    })),
  };
  await writeDb(db);
  return db.affiliateSync;
}

export async function getJob(id) {
  const db = await readDb();
  return db.jobs.find((j) => j.id === id) || null;
}

export async function createJob(payload) {
  const db = await readDb();
  const job = {
    id: uuidv4(),
    title: payload.title,
    department: payload.department || '',
    location: payload.location || '',
    type: payload.type || 'Full-time',
    description: payload.description || '',
    requirements: payload.requirements || [],
    status: 'open',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.jobs.push(job);
  await writeDb(db);
  return job;
}

export async function updateJob(id, updates) {
  const db = await readDb();
  const idx = db.jobs.findIndex((j) => j.id === id);
  if (idx === -1) return null;
  db.jobs[idx] = {
    ...db.jobs[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await writeDb(db);
  return db.jobs[idx];
}

export async function deleteJob(id) {
  const db = await readDb();
  const before = db.jobs.length;
  db.jobs = db.jobs.filter((j) => j.id !== id);
  // Also remove applications for that job
  db.applications = db.applications.filter((a) => a.jobId !== id);
  if (db.jobs.length === before) return false;
  await writeDb(db);
  return true;
}

export async function createApplication(payload) {
  const db = await readDb();
  const job = db.jobs.find((j) => j.id === payload.jobId);
  if (!job || job.status !== 'open') {
    throw new Error('Job not found or not open');
  }
  const application = {
    id: uuidv4(),
    jobId: payload.jobId,
    jobTitle: job.title,
    name: payload.name,
    email: payload.email,
    phone: payload.phone || '',
    resumeUrl: payload.resumeUrl || '',
    coverLetter: payload.coverLetter || '',
    status: 'new',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.applications.push(application);
  await writeDb(db);
  return application;
}

export async function getApplications({ jobId, status } = {}) {
  const db = await readDb();
  let apps = db.applications;
  if (jobId) apps = apps.filter((a) => a.jobId === jobId);
  if (status) apps = apps.filter((a) => a.status === status);
  return apps.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function updateApplication(id, updates) {
  const db = await readDb();
  const idx = db.applications.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  db.applications[idx] = {
    ...db.applications[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await writeDb(db);
  return db.applications[idx];
}

export async function authenticateAdmin(username, password) {
  const db = await readDb();
  if (db.admin.username === username && db.admin.password === password) {
    // Simple token (not JWT) – fine for demo / single-admin
    return Buffer.from(`${username}:${Date.now()}`).toString('base64');
  }
  return null;
}

export async function verifyToken(token) {
  if (!token) return false;
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const [username] = decoded.split(':');
    const db = await readDb();
    return username === db.admin.username;
  } catch {
    return false;
  }
}
