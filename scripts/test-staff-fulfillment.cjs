/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runFulfillment } = require('./staff-fulfillment.cjs');
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const env = { COMMERCE_STAFF_FULFILLMENT_ENABLED:'true', NEXT_PUBLIC_SUPABASE_URL:'https://example.test',
  NEXT_PUBLIC_SUPABASE_ANON_KEY:'anon', SUPABASE_SERVICE_ROLE_KEY:'service', COMMERCE_STAFF_ACCESS_TOKEN:'token' };
const command = { orderId:id(1), executorId:id(2), approvalId:id(3), commandKey:id(4),
  action:'confirm_cod', version:1, payload:{} };
test('disabled and malformed commands do not make requests', async () => {
  const never = () => { throw Error('Unexpected request'); };
  await assert.rejects(runFulfillment({},'inspect',id(1),never),/DISABLED/);
  await assert.rejects(runFulfillment(env,'approve',{...command,action:'unknown'},never),/ARGUMENTS_INVALID/);
});
test('approval uses verified approver and execution uses verified executor', async () => {
  let user=id(5), sent;
  const request=async (url,init) => {
    assert.equal(init.redirect,'error');
    if (url.endsWith('/auth/v1/user')) return Response.json({id:user,email_confirmed_at:'now'});
    assert.equal(init.headers.Authorization,'Bearer service');
    sent=JSON.parse(init.body); return Response.json({status:'processing'});
  };
  await runFulfillment(env,'approve',command,request);
  assert.equal(sent.p_approver,id(5)); assert.equal(sent.p_executor,id(2));
  await assert.rejects(runFulfillment(env,'execute',command,request),/FORBIDDEN/);
  user=id(2);
  await runFulfillment(env,'execute',command,request);
  assert.equal(sent.p_actor,id(2)); assert.equal(sent.p_key,id(4)); assert.equal(sent.p_approval,id(3));
});
test('unverified identity and rejected commands fail closed', async () => {
  let calls=0;
  await assert.rejects(runFulfillment(env,'inspect',id(1),async () => {
    calls++; return Response.json({id:id(2)});
  }),/UNAUTHENTICATED/);
  assert.equal(calls,1);
  await assert.rejects(runFulfillment(env,'inspect',id(1),async url =>
    url.endsWith('/auth/v1/user') ? Response.json({id:id(2),email_confirmed_at:'now'}) :
      new Response(null,{status:403})),/COMMAND_REJECTED/);
});
test('refunds require separate opt-in and use test-only RPCs', async () => {
  const refund={...command,action:'refund',payload:{returnId:id(6),amountPaise:1000,shippingPaise:0,reason:'Approved return'}};
  await assert.rejects(runFulfillment(env,'approve',refund,()=>{throw Error('Unexpected request');}),/REFUND_DISABLED/);
  const calls=[];
  const request=async (url,init) => {
    calls.push({url,init});
    if (url.endsWith('/auth/v1/user')) return Response.json({id:id(2),email_confirmed_at:'now'});
    return Response.json({refundId:id(7),state:'queued'});
  };
  await runFulfillment({...env,COMMERCE_STAFF_REFUND_ENABLED:'true'},'execute',refund,request);
  assert.ok(calls[1].url.endsWith('/commerce_staff_refund_prepare_test_v1'));
  const payload=JSON.parse(calls[1].init.body);
  assert.equal(payload.p_action,undefined); assert.equal(payload.p_actor,id(2));
});

test('carrier binding requires opt-in and maps exact approval payload', async () => {
  const cmd={...command,action:'bind_carrier',payload:{carrier:'test-carrier',shipmentReference:'REF-1'}};
  await assert.rejects(runFulfillment(env,'approve',cmd,()=>{throw Error('Unexpected request');}),/CARRIER_DISABLED/);
  const calls=[];
  const request=async (url,init) => {
    calls.push({url,init});
    if (url.endsWith('/auth/v1/user')) return Response.json({id:id(2),email_confirmed_at:'now'});
    return Response.json({version:2});
  };
  const enabled={...env,COMMERCE_STAFF_CARRIER_ENABLED:'true'};
  await runFulfillment(enabled,'approve',cmd,request);
  assert.ok(calls[1].url.endsWith('/commerce_staff_carrier_approval_v1'));
  await runFulfillment(enabled,'execute',cmd,request);
  assert.ok(calls[3].url.endsWith('/commerce_bind_carrier_v1'));
  assert.equal(JSON.parse(calls[3].init.body).p_reference,'REF-1');
});
