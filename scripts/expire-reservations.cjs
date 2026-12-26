const { setTimeout: delay } = require('node:timers/promises');

async function runExpiryWorker(env, request = fetch) {
  if (env.COMMERCE_EXPIRY_WORKER_ENABLED !== 'true') return { enabled:false, expired:0 };
  const base = env.NEXT_PUBLIC_SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  let url;
  try { url = new URL(base); } catch { throw Error('WORKER_CONFIGURATION_INVALID'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !key)
    throw Error('WORKER_CONFIGURATION_INVALID');
  const batch = Number(env.COMMERCE_EXPIRY_BATCH || 100);
  const maxBatches = Number(env.COMMERCE_EXPIRY_MAX_BATCHES || 5);
  if (!Number.isInteger(batch) || batch < 1 || batch > 1000 ||
      !Number.isInteger(maxBatches) || maxBatches < 1 || maxBatches > 10) throw Error('WORKER_CONFIGURATION_INVALID');
  let expired = 0;
  for (let i=0; i<maxBatches; i++) {
    let count;
    for (let attempt=0; attempt<3; attempt++) {
      try {
        const response = await request(url.origin + url.pathname.replace(/\/$/,'') + '/rest/v1/rpc/commerce_expire_pending_v1', {
          method:'POST', headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
          body:JSON.stringify({p_limit:batch}), signal:AbortSignal.timeout(15000)
        });
        if (!response.ok) {
          if (response.status < 500 && response.status !== 429) throw Error('WORKER_REJECTED');
          throw Error('WORKER_TEMPORARY_FAILURE');
        }
        count = await response.json();
        if (!Number.isInteger(count) || count < 0 || count > batch) throw Error('WORKER_INVALID_RESPONSE');
        break;
      } catch (error) {
        if (error.message === 'WORKER_REJECTED' || error.message === 'WORKER_INVALID_RESPONSE') throw error;
        if (attempt === 2) throw Error('WORKER_TEMPORARY_FAILURE');
        await delay(250 * 2**attempt);
      }
    }
    expired += count;
    if (count < batch) break;
  }
  return { enabled:true, expired };
}
module.exports = { runExpiryWorker };
if (require.main === module) runExpiryWorker(process.env)
  .then(result => console.log(JSON.stringify(result)))
  .catch(error => { console.error(JSON.stringify({error:error.message})); process.exitCode=1; });
