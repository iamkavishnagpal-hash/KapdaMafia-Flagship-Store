/* eslint-disable @typescript-eslint/no-require-imports -- Trusted server CLI. */
const { workerOrigin, workerFetch } = require('./worker-http.cjs');
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function runStaffReviews(env, args, request = fetch) {
  if (env.COMMERCE_STAFF_REVIEW_ENABLED !== 'true') throw Error('STAFF_REVIEW_DISABLED');
  const origin = workerOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service = env.SUPABASE_SERVICE_ROLE_KEY;
  const token = env.COMMERCE_STAFF_ACCESS_TOKEN;
  if (!origin || !anon || !service || !token || token.length > 8192) throw Error('STAFF_CONFIGURATION_INVALID');
  const [action, id, value] = args;
  if (args.length < 2 || args.length > 3 || !uuid(id) ||
    !(action === 'queue' && (!value || uuid(value)) || action === 'decide' && ['published','rejected'].includes(value)))
    throw Error('STAFF_ARGUMENTS_INVALID');
  const identity = await workerFetch(origin + '/auth/v1/user', {
    headers: { apikey: anon, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000)
  }, request);
  if (!identity.ok) throw Error('STAFF_UNAUTHENTICATED');
  const user = await identity.json().catch(() => null);
  if (!uuid(user?.id) || !user.email_confirmed_at) throw Error('STAFF_UNAUTHENTICATED');
  const name = action === 'queue' ? 'commerce_review_queue_v1' : 'commerce_review_moderate_v1';
  const payload = action === 'queue' ? { p_actor:user.id, p_location:id, p_after:value || null } :
    { p_actor:user.id, p_review:id, p_decision:value };
  const response = await workerFetch(origin + '/rest/v1/rpc/' + name, {
    method:'POST', headers:{ apikey:service, Authorization:'Bearer ' + service, 'Content-Type':'application/json' },
    body:JSON.stringify(payload), signal:AbortSignal.timeout(15000)
  }, request);
  if (!response.ok) throw Error(response.status === 401 || response.status === 403 ? 'STAFF_FORBIDDEN' : 'STAFF_REVIEW_REJECTED');
  const result = await response.json().catch(() => null);
  if (action === 'queue' ? !Array.isArray(result) : result?.status !== value) throw Error('STAFF_RESPONSE_INVALID');
  return result;
}
module.exports = { runStaffReviews };
if (require.main === module) runStaffReviews(process.env, process.argv.slice(2))
  .then(result => console.log(JSON.stringify(result, null, 2)))
  .catch(error => { console.error(JSON.stringify({ error: /^[A-Z_]+$/.test(error.message) ? error.message : 'STAFF_REQUEST_FAILED' })); process.exitCode=1; });
