const { spawn, execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const net = require('node:net');
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function main() {
  const port = Number(process.env.KM_QA_PORT || 33222);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid local QA port');
  const origin = 'http://127.0.0.1:' + port;
  await new Promise((resolve,reject) => {
    const probe = net.createServer();
    probe.once('error',reject); probe.listen(port,'127.0.0.1',()=>probe.close(resolve));
  });
  const child = spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{
    env:{...process.env,COMMERCE_CHECKOUT_ENABLED:'true',COMMERCE_TAX_INCLUSIVE_APPROVED:'true',
      COMMERCE_LEGAL_POLICIES_APPROVED:'true',COMMERCE_PRIVACY_POLICY:'QA only',COMMERCE_TERMS_OF_SALE:'QA only',
      COMMERCE_WEBSITE_LOCATION_ID:'00000000-0000-4000-8000-000000000001',COMMERCE_SHIPPING_PAISE:'9900',
      COMMERCE_SHIPPING_APPROVED:'true',COMMERCE_SERVICEABLE_PINCODES:'110001',
      COMMERCE_RESERVATION_MINUTES:'10',COMMERCE_PUBLIC_ORIGIN:origin,
      NEXT_PUBLIC_SUPABASE_URL:'https://example.com',SUPABASE_SERVICE_ROLE_KEY:'local-test-only',
      COMMERCE_RAZORPAY_TEST_ENABLED:'true',RAZORPAY_KEY_ID:'rzp_test_QA',RAZORPAY_KEY_SECRET:'local-test-only',
      RAZORPAY_WEBHOOK_SECRET:'local-test-only',COMMERCE_PAYMENT_ACTOR_ID:'00000000-0000-4000-8000-000000000002'},
    stdio:['ignore','pipe','pipe']
  });
  let log = ''; child.stdout.on('data',x=>log+=x); child.stderr.on('data',x=>log+=x);
  try {
    let ready = false;
    for (let i=0;i<90;i++) {
      if (child.exitCode !== null) throw Error('Test server exited: '+log.slice(-1000));
      try { if ((await fetch(origin+'/api/commerce/checkout',{signal:AbortSignal.timeout(15000)})).ok) {ready=true;break;} } catch {}
      await sleep(500);
    }
    if (!ready) throw Error('Test server unavailable: '+log.slice(-1000));
    const post = (path,body,requestOrigin=origin) => fetch(origin+path,{method:'POST',
      headers:{origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    const quote = await post('/api/commerce/shipping-quote',{pincode:'110001'});
    assert.equal(quote.status,200); assert.equal((await quote.json()).shippingPaise,9900);
    const config = await (await fetch(origin+'/api/commerce/checkout')).json();
    assert.deepEqual(config.methods,['cod','razorpay-test']);
    const wrongMode = await post('/api/commerce/prepaid',{method:'razorpay-live'});
    assert.equal(wrongMode.status,409); assert.equal((await wrongMode.json()).error,'PAYMENT_MODE_CHANGED');
    assert.equal((await post('/api/commerce/shipping-quote',{pincode:'999999'})).status,422);
    assert.equal((await post('/api/commerce/shipping-quote',{pincode:'110001'},'https://other.example')).status,403);
    const input = {method:'razorpay-test',key:'00000000-0000-4000-8000-000000000003',trackingToken:'a'.repeat(64),
      items:[{variantId:'00000000-0000-4000-8000-000000000004',quantity:1}],
      address:{name:'QA',phone:'9876543210',line1:'QA',city:'QA',state:'QA',pincode:'999999'},expectedPaise:10000};
    for (const path of ['/api/commerce/checkout','/api/commerce/prepaid']) {
      const response=await post(path,input);
      assert.equal(response.status,422); assert.equal((await response.json()).error,'PIN_NOT_SERVICEABLE');
    }
    console.log('PASS shipping quote, origin and COD/prepaid serviceability boundaries');
  } finally {
    if (process.platform==='win32') {
      try { execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:10000}); }
      catch { child.kill(); }
    } else child.kill();
    child.stdout.destroy();
    child.stderr.destroy();
    child.unref();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
