/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runStaffReviews } = require('./staff-reviews.cjs');
const actor = '00000000-0000-4000-8000-000000000001';
const location = '00000000-0000-4000-8000-000000000002';
const review = '00000000-0000-4000-8000-000000000003';
const env = { COMMERCE_STAFF_REVIEW_ENABLED:'true', NEXT_PUBLIC_SUPABASE_URL:'https://example.test',
  NEXT_PUBLIC_SUPABASE_ANON_KEY:'anon', SUPABASE_SERVICE_ROLE_KEY:'service', COMMERCE_STAFF_ACCESS_TOKEN:'staff-token' };

test('disabled or invalid requests never contact the backend', async () => {
  const never = () => { throw Error('Unexpected request'); };
  await assert.rejects(runStaffReviews({}, ['queue',location], never), /STAFF_REVIEW_DISABLED/);
  await assert.rejects(runStaffReviews(env, ['decide',review,'anything'], never), /STAFF_ARGUMENTS_INVALID/);
  await assert.rejects(runStaffReviews({...env,NEXT_PUBLIC_SUPABASE_URL:'http://example.test'}, ['queue',location], never), /STAFF_CONFIGURATION_INVALID/);
});
test('identity is verified and actor is derived before scoped moderation', async () => {
  const calls = [];
  const request = async (url, init) => {
    calls.push({url,init});
    assert.equal(init.redirect,'error');
    if (url.endsWith('/auth/v1/user')) {
      assert.equal(init.headers.apikey,'anon');
      assert.equal(init.headers.Authorization,'Bearer staff-token');
      return Response.json({id:actor,email_confirmed_at:'2026-01-01T00:00:00Z'});
    }
    assert.equal(init.headers.Authorization,'Bearer service');
    assert.deepEqual(JSON.parse(init.body),{p_actor:actor,p_review:review,p_decision:'published'});
    return Response.json({status:'published'});
  };
  assert.deepEqual(await runStaffReviews(env,['decide',review,'published'],request),{status:'published'});
  assert.equal(calls.length,2);
});
test('unverified staff cannot reach the service-role endpoint', async () => {
  let calls=0;
  await assert.rejects(runStaffReviews(env,['queue',location],async () => {
    calls++; return Response.json({id:actor});
  }),/STAFF_UNAUTHENTICATED/);
  assert.equal(calls,1);
});
test('queue is location scoped and backend denial fails closed', async () => {
  const request = async (url,init) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({id:actor,email_confirmed_at:'now'});
    assert.deepEqual(JSON.parse(init.body),{p_actor:actor,p_location:location,p_after:review});
    return new Response(null,{status:403});
  };
  await assert.rejects(runStaffReviews(env,['queue',location,review],request),/STAFF_FORBIDDEN/);
});
