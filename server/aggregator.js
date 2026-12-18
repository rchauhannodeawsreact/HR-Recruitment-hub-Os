import https from 'https';

const DEFAULT_TIMEOUT = 3500;

function requestJson(url, timeout = DEFAULT_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { Accept: 'application/json', 'User-Agent': 'RecruitHub/1.0' } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`Provider returned ${response.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`Invalid provider response: ${error.message}`));
        }
      });
    });
    request.setTimeout(timeout, () => request.destroy(new Error('Provider timed out')));
    request.on('error', reject);
  });
}

function text(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function stableId(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = ((hash << 5) - hash) + value.charCodeAt(index) | 0;
  return Math.abs(hash).toString(36);
}

function toIsoDate(value) {
  if (!value) return '';
  const date = typeof value === 'number' ? new Date(value < 10000000000 ? value * 1000 : value) : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function normalizeJob(job, source, mapper) {
  const normalized = mapper(job);
  return {
    id: `${source.id}-${normalized.id || stableId(`${normalized.title}|${normalized.company}|${normalized.location}|${normalized.url}`)}`,
    title: text(normalized.title) || 'Untitled role',
    company: text(normalized.company) || 'Unknown company',
    location: text(normalized.location) || 'Worldwide',
    country: text(normalized.country),
    type: text(normalized.type) || 'Not specified',
    description: text(normalized.description),
    requirements: Array.isArray(normalized.requirements) ? normalized.requirements.map(text).filter(Boolean) : [],
    sector: text(normalized.sector),
    budget: text(normalized.budget),
    duration: text(normalized.duration),
    url: normalized.url || '',
    source: source.name,
    sourceId: source.id,
    sourceColor: source.color,
    postedAt: toIsoDate(normalized.postedAt || normalized.createdAt || normalized.updatedAt) || new Date().toISOString(),
    remote: Boolean(normalized.remote),
  };
}

const sourceDefinitions = [
  {
    id: 'remotive', name: 'Remotive', color: '#62d6a7', kind: 'remote',
    async fetch(query) {
      const data = await requestJson(`https://remotive.com/api/remote-jobs${query ? `?search=${encodeURIComponent(query)}` : ''}`);
      return (data.jobs || []).map((job) => normalizeJob(job, this, (item) => ({
        id: item.id, title: item.title, company: item.company_name, location: item.candidate_required_location,
        type: item.job_type, description: item.description, url: item.url, postedAt: item.publication_date,
        remote: true, requirements: item.tags,
      })));
    },
  },
  {
    id: 'arbeitnow', name: 'Arbeitnow', color: '#ffbd69', kind: 'global',
    async fetch() {
      const data = await requestJson('https://www.arbeitnow.com/api/job-board-api');
      return (data.data || []).map((job) => normalizeJob(job, this, (item) => ({
        id: item.slug || item.id, title: item.title, company: item.company_name, location: item.location,
        description: item.description, url: item.url, postedAt: item.created_at ? new Date(item.created_at * 1000).toISOString() : undefined,
        remote: item.remote, requirements: item.tags,
      })));
    },
  },
];

function configuredAffiliateSources(kind = '', { cachedJobs = {}, bypassCache = false } = {}) {
  if (!process.env.AFFILIATE_FEEDS) return [];
  try {
    const feeds = JSON.parse(process.env.AFFILIATE_FEEDS);
    if (!Array.isArray(feeds)) return [];
    return feeds.filter((feed) => feed && feed.id && feed.name && feed.url && (kind === null ? true : kind ? feed.kind === kind : feed.kind !== 'freelance')).map((feed) => ({
      id: String(feed.id), name: String(feed.name), color: feed.color || '#8b8cff', kind: feed.kind || 'job',
      async fetch() {
        if (!bypassCache && Array.isArray(cachedJobs[feed.id])) return cachedJobs[feed.id];
        const data = await requestJson(feed.url);
        const items = feed.itemsPath ? feed.itemsPath.split('.').reduce((value, key) => value && value[key], data) : data;
        return (Array.isArray(items) ? items : []).map((item) => normalizeJob(item, this, (value) => ({
          id: value.id || value.guid || value.slug,
          title: value.title || value.name,
          company: value.company || value.company_name || value.employer,
          location: value.location || value.candidate_required_location,
          country: value.country,
          type: value.type || value.job_type,
          description: value.description || value.summary,
          requirements: value.tags || value.skills || value.requirements,
          url: value.url || value.link,
          postedAt: value.postedAt || value.posted_at || value.publishedAt || value.published_at || value.createdAt || value.created_at,
          remote: value.remote,
          sector: value.sector || value.category,
          budget: value.budget || value.rate || value.compensation,
          duration: value.duration || value.project_duration,
        })));
      },
    }));
  } catch (error) {
    return [];
  }
}

export async function syncAffiliateFeeds() {
  const sources = configuredAffiliateSources(null, { bypassCache: true });
  const results = await Promise.all(sources.map(async (source) => {
    try {
      return { id: source.id, name: source.name, kind: source.kind, jobs: await source.fetch(), status: 'connected' };
    } catch (error) {
      return { id: source.id, name: source.name, kind: source.kind, jobs: [], status: 'unavailable', error: error.message };
    }
  }));
  return {
    fetchedAt: new Date().toISOString(),
    sources: results,
    jobs: results.reduce((all, source) => ({ ...all, [source.id]: source.jobs }), {}),
  };
}

const freelanceSeedJobs = [
  { id: 'freelance-ui-brand', title: 'Brand identity and UI design', company: 'Northstar Studio', location: 'Worldwide', sector: 'Design & Creative', type: 'Project', budget: '$1,200–$2,500', duration: '2–4 weeks', description: 'Create a polished brand identity and responsive product interface for a climate technology startup.', requirements: ['Figma', 'Branding', 'UI design'], remote: true },
  { id: 'freelance-react-build', title: 'React product feature build', company: 'Cedar Labs', location: 'Worldwide', sector: 'Development & IT', type: 'Contract', budget: '$3,000–$6,000', duration: '4–8 weeks', description: 'Ship a focused React and Node.js feature with tests, documentation, and a production handoff.', requirements: ['React', 'Node.js', 'Testing'], remote: true },
  { id: 'freelance-content', title: 'Technical content writer', company: 'OpenTrail', location: 'Worldwide', sector: 'Writing & Translation', type: 'Project', budget: '$600–$1,200', duration: '1–2 weeks', description: 'Turn product interviews into clear technical guides and launch content for a developer audience.', requirements: ['Technical writing', 'SEO', 'Research'], remote: true },
  { id: 'freelance-growth', title: 'B2B growth campaign specialist', company: 'Brightwell', location: 'United States / Remote', sector: 'Marketing & Sales', type: 'Part-time', budget: '$2,000–$4,000 / month', duration: '3 months', description: 'Plan and run a measurable outbound and content campaign for an early-stage B2B SaaS product.', requirements: ['B2B marketing', 'Analytics', 'CRM'], remote: true },
  { id: 'freelance-data', title: 'Data dashboard and insights', company: 'Quarry Analytics', location: 'Europe / Remote', sector: 'AI & Data', type: 'Contract', budget: '$2,500–$5,000', duration: '3–5 weeks', description: 'Build an executive dashboard and document the metrics model for a growing operations team.', requirements: ['SQL', 'Python', 'Data visualization'], remote: true },
  { id: 'freelance-finance', title: 'Fractional finance operations', company: 'Harbor Collective', location: 'Worldwide', sector: 'Finance & Legal', type: 'Part-time', budget: '$1,000–$2,000 / month', duration: 'Ongoing', description: 'Help a remote collective improve reporting, invoicing, and monthly financial operations.', requirements: ['Bookkeeping', 'Forecasting', 'Spreadsheets'], remote: true },
];

const freelanceSource = {
  id: 'freelancehub', name: 'RecruitHub Freelance', color: '#ed8a62', kind: 'freelance',
  async fetch() {
    return freelanceSeedJobs.map((job) => normalizeJob({ ...job, postedAt: new Date().toISOString() }, this, (item) => item));
  },
};

function deduplicateJobs(jobs) {
  const byKey = new Map();
  jobs.forEach((job) => {
    const key = `${job.title}|${job.company}|${job.location}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const existing = byKey.get(key);
    if (!existing || new Date(job.postedAt) > new Date(existing.postedAt)) {
      byKey.set(key, { ...job, sources: Array.from(new Set([...(existing ? existing.sources || [] : []), job.source])) });
    } else if (existing) {
      existing.sources = Array.from(new Set([...(existing.sources || []), job.source]));
    }
  });
  return Array.from(byKey.values());
}

function scoreJob(job, query, location, skills) {
  const haystack = [job.title, job.company, job.location, job.description, ...(job.requirements || [])].join(' ').toLowerCase();
  const terms = `${query || ''} ${skills || ''}`.toLowerCase().split(/[^a-z0-9+#.]+/).filter((term) => term.length > 1);
  const matches = terms.filter((term) => haystack.includes(term));
  const locationMatch = location && location !== 'Anywhere' && haystack.includes(location.toLowerCase());
  const score = Math.min(99, Math.round((matches.length / Math.max(terms.length, 1)) * 72) + (locationMatch ? 18 : 0) + (job.remote && (!location || location === 'Anywhere') ? 9 : 0));
  const reasons = [];
  if (matches.length) reasons.push(`${matches.slice(0, 3).join(', ')} match your search`);
  if (locationMatch) reasons.push(`Located in ${location}`);
  if (job.remote) reasons.push('Remote-friendly role');
  return { ...job, matchScore: score || 12, matchReasons: reasons.length ? reasons : ['Strong opportunity from a trusted job source'] };
}

export async function searchAggregatedJobs({ localJobs = [], affiliateJobs = {}, query = '', location = '', remote = false, skills = '', source = 'all', sort = 'match', sinceHours = 0, limit = 100 } = {}) {
  const localSource = { id: 'recrithub', name: 'RecruitHub', color: '#8b8cff' };
  const local = localJobs.map((job) => normalizeJob({ ...job, company: job.company || 'RecruitHub' }, localSource, (item) => item));
  const allSources = [...sourceDefinitions, ...configuredAffiliateSources('', { cachedJobs: affiliateJobs })];
  const selectedSources = source === 'all' ? allSources : allSources.filter((item) => item.id === source);
  const results = await Promise.all(selectedSources.map(async (provider) => {
    try {
      return { source: provider.name, jobs: await provider.fetch(query), status: 'connected' };
    } catch (error) {
      return { source: provider.name, jobs: [], status: 'unavailable', error: error.message };
    }
  }));
  const jobs = [...(source === 'all' || source === 'recrithub' ? local : []), ...results.flatMap((item) => item.jobs)];
  const cutoff = sinceHours > 0 ? Date.now() - (sinceHours * 60 * 60 * 1000) : 0;
  const filtered = deduplicateJobs(jobs)
    .filter((job) => !remote || job.remote)
    .filter((job) => !location || location === 'Anywhere' || job.location.toLowerCase().includes(location.toLowerCase()) || job.remote)
    .filter((job) => !cutoff || new Date(job.postedAt).getTime() >= cutoff)
    .map((job) => scoreJob(job, query, location, skills))
    .sort((a, b) => sort === 'latest' ? new Date(b.postedAt) - new Date(a.postedAt) : b.matchScore - a.matchScore)
    .slice(0, Math.max(1, Math.min(Number(limit) || 100, 250)));
  const newestPostedAt = filtered.reduce((latest, job) => job.postedAt > latest ? job.postedAt : latest, '');
  return {
    jobs: filtered,
    providers: [
      { id: 'recrithub', name: 'RecruitHub', status: 'connected', count: local.length },
      ...results.map((item) => ({ id: item.source.toLowerCase(), name: item.source, status: item.status, count: item.jobs.length, newestPostedAt: item.jobs.reduce((latest, job) => job.postedAt > latest ? job.postedAt : latest, ''), error: item.error })),
    ],
    freshness: { sort, sinceHours: sinceHours || null, newestPostedAt, fetchedAt: new Date().toISOString() },
    ai: { mode: 'explainable AI matching', query, generatedAt: new Date().toISOString() },
  };
}

export async function searchFreelanceJobs({ affiliateJobs = {}, query = '', sector = '', remote = false, sort = 'latest', sinceHours = 0, limit = 100 } = {}) {
  const sources = [freelanceSource, ...configuredAffiliateSources('freelance', { cachedJobs: affiliateJobs })];
  const results = await Promise.all(sources.map(async (provider) => {
    try { return { source: provider.name, jobs: await provider.fetch(query), status: 'connected' }; } catch (error) { return { source: provider.name, jobs: [], status: 'unavailable', error: error.message }; }
  }));
  const jobs = deduplicateJobs(results.flatMap((item) => item.jobs));
  const cutoff = sinceHours > 0 ? Date.now() - (sinceHours * 60 * 60 * 1000) : 0;
  const filtered = jobs
    .filter((job) => !sector || sector === 'All sectors' || job.sector === sector)
    .filter((job) => !remote || job.remote)
    .filter((job) => !cutoff || new Date(job.postedAt).getTime() >= cutoff)
    .map((job) => scoreJob(job, query, '', ''))
    .sort((a, b) => sort === 'latest' ? new Date(b.postedAt) - new Date(a.postedAt) : b.matchScore - a.matchScore)
    .slice(0, Math.max(1, Math.min(Number(limit) || 100, 250)));
  return {
    jobs: filtered,
    sectors: ['All sectors', ...Array.from(new Set(jobs.map((job) => job.sector).filter(Boolean)))],
    providers: results.map((item) => ({ id: item.source.toLowerCase().replace(/\s+/g, '-'), name: item.source, status: item.status, count: item.jobs.length, error: item.error })),
    freshness: { sort, sinceHours: sinceHours || null, newestPostedAt: filtered.reduce((latest, job) => job.postedAt > latest ? job.postedAt : latest, ''), fetchedAt: new Date().toISOString() },
  };
}

const STOP_WORDS = new Set(['find', 'show', 'search', 'jobs', 'job', 'roles', 'role', 'for', 'me', 'with', 'that', 'have', 'and', 'the', 'in', 'at', 'as', 'is', 'are', 'please', 'want', 'looking', 'work', 'tell', 'about', 'what', 'can', 'you']);

export async function answerJobQuestion({ message = '', localJobs = [], affiliateJobs = {} } = {}) {
  const normalized = String(message).trim();
  const lower = normalized.toLowerCase();
  const jobIntent = /job|role|career|hiring|position|work|salary|company|remote|skill|location|frontend|backend|engineer|designer|data|marketing|hr|developer/.test(lower);
  if (!normalized || !jobIntent) {
    return {
      intent: 'out-of-scope',
      message: 'I can help only with jobs: search roles, compare matches, explain a listing, or show job details. Try “Find remote frontend jobs”.',
      jobs: [],
    };
  }
  const remote = /remote|work from home|distributed/.test(lower);
  const locationMatch = normalized.match(/(?:in|near|around)\s+([a-z][a-z .-]{2,30})/i);
  const location = locationMatch ? locationMatch[1].replace(/[?.!,].*$/, '').trim() : '';
  const terms = lower.split(/[^a-z0-9+#.]+/).filter((term) => term.length > 2 && !STOP_WORDS.has(term));
  const query = terms.slice(0, 7).join(' ');
  const result = await searchAggregatedJobs({ localJobs, affiliateJobs, query, location, remote, source: 'all' });
  const jobs = result.jobs.slice(0, 8);
  return {
    intent: 'job-search',
    message: jobs.length ? `I found ${jobs.length} role${jobs.length === 1 ? '' : 's'} matching your request. Here are the details I can verify from the job sources.` : 'I could not find a close match. Try a broader title, another location, or remove “remote”.',
    suggestedSearch: { q: query, location: location || 'Anywhere', remote },
    jobs,
    providers: result.providers,
  };
}
