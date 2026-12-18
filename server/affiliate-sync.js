import { saveAffiliateSync } from './db.js';
import { syncAffiliateFeeds } from './aggregator.js';

let running = null;

export async function runAffiliateSync() {
  if (running) return running;
  running = syncAffiliateFeeds()
    .then((snapshot) => saveAffiliateSync(snapshot))
    .finally(() => { running = null; });
  return running;
}

if (process.argv[1] && process.argv[1].endsWith('affiliate-sync.js')) {
  runAffiliateSync()
    .then((result) => {
      console.log(`Affiliate sync completed at ${result.fetchedAt || 'unknown time'}`);
      console.log(JSON.stringify(result.sources || []));
    })
    .catch((error) => {
      console.error(`Affiliate sync failed: ${error.message}`);
      process.exitCode = 1;
    });
}
