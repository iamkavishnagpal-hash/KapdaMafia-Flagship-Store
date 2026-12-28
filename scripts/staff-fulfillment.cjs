/* eslint-disable @typescript-eslint/no-require-imports -- Trusted server CLI. */
const fs = require('node:fs');
const { workerOrigin, workerFetch } = require('./worker-http.cjs');
const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const actions = ['confirm_cod','cancel_cod','dispatch','deliver','review_return'];

async function runFulfillment(env, action, input, request = fetch) {
  if (env.COMMERCE_STAFF_FULFILLMENT_ENABLED !== 'true') throw Error('STAFF_FULFILLMENT_DISABLED');
  const inspect = action === 'inspect' || action === 'inspect-refund';
  const carrier = !inspect && input?.action === 'bind_carrier';
  if (carrier && env.COMMERCE_STAFF_CARRIER_ENABLED !== 'true') throw Error('STAFF_CARRIER_DISABLED');
  const refund = action === 'inspect-refund' || (!inspect && input?.action === 'refund');
  if (refund && env.COMMERCE_STAFF_REFUND_ENABLED !== 'true') throw Error('STAFF_REFUND_DISABLED');
  const origin = workerOrigin(env.NEXT_PUBLIC_SUPABASE_URL), anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = env.SUPABASE_SERVICE_ROLE_KEY, token = env.COMMERCE_STAFF_ACCESS_TOKEN;
  if (!origin || !anon || !service || !token || token.length > 8192) throw Error('STAFF_CONFIGURATION_INVALID');
  if (inspect ? !uuid(input) : !['approve','execute'].includes(action) ||
    !input || !uuid(input.orderId) || !uuid(input.executorId) || !uuid(input.approvalId) ||
    !uuid(input.commandKey) || !(actions.includes(input.action) || refund || carrier) || !Number.isSafeInteger(input.version) ||
    input.version < 1 || !input.payload || Array.isArray(input.payload) || typeof input.payload !== 'object' ||
    JSON.stringify(input.payload).length > 4096) throw Error('STAFF_ARGUMENTS_INVALID');
  const auth = await workerFetch(origin + '/auth/v1/user', {
    headers:{ apikey:anon, Authorization:'Bearer ' + token }, signal:AbortSignal.timeout(10000)
  }, request);
  const user = auth.ok ? await auth.json().catch(() => null) : null;
  if (!uuid(user?.id) || !user.email_confirmed_at) throw Error('STAFF_UNAUTHENTICATED');
  const name = inspect ? (refund ? 'commerce_staff_refund_view_v1' : 'commerce_staff_order_view_v1') :
    carrier ? (action === 'approve' ? 'commerce_staff_carrier_approval_v1' : 'commerce_bind_carrier_v1') :
    refund ? (action === 'approve' ? 'commerce_staff_refund_approval_v1' : 'commerce_staff_refund_prepare_test_v1') :
    action === 'approve' ? 'commerce_staff_approval_v1' : 'commerce_staff_command_v1';
  const payload = inspect ? { p_actor:user.id, p_order:input } :
    action === 'approve' ? { p_approver:user.id, p_executor:input.executorId, p_key:input.approvalId,
      p_order:input.orderId, ...(refund || carrier ? {} : {p_action:input.action}), p_version:input.version, p_payload:input.payload } :
    carrier ? {p_actor:user.id,p_key:input.commandKey,p_order:input.orderId,p_version:input.version,
      p_approval:input.approvalId,p_carrier:input.payload.carrier,p_reference:input.payload.shipmentReference} :
    { p_actor:user.id, p_key:input.commandKey, ...(refund ? {} : {p_action:input.action}), p_order:input.orderId,
      p_version:input.version, p_approval:input.approvalId, p_payload:input.payload };
  if (action === 'execute' && user.id !== input.executorId) throw Error('STAFF_FORBIDDEN');
  const response = await workerFetch(origin + '/rest/v1/rpc/' + name, {
    method:'POST', headers:{ apikey:service, Authorization:'Bearer ' + service, 'Content-Type':'application/json' },
    body:JSON.stringify(payload), signal:AbortSignal.timeout(15000)
  }, request);
  if (!response.ok) throw Error('STAFF_COMMAND_REJECTED');
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== 'object') throw Error('STAFF_RESPONSE_INVALID');
  return result;
}
module.exports = { runFulfillment };
if (require.main === module) {
  const [action, arg, ...extra] = process.argv.slice(2);
  Promise.resolve().then(() => {
    if (!arg || extra.length) throw Error('STAFF_ARGUMENTS_INVALID');
  if (action === 'inspect' || action === 'inspect-refund') return runFulfillment(process.env, action, arg);
    const stat = fs.statSync(arg);
    if (!stat.isFile() || stat.size > 8192) throw Error('STAFF_ARGUMENTS_INVALID');
    const bytes = fs.readFileSync(arg);
    if (bytes.length > 8192) throw Error('STAFF_ARGUMENTS_INVALID');
    return runFulfillment(process.env, action, JSON.parse(bytes.toString('utf8')));
  }).then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => { console.error(JSON.stringify({error:/^[A-Z_]+$/.test(error.message) ? error.message : 'STAFF_REQUEST_FAILED'})); process.exitCode=1; });
}
