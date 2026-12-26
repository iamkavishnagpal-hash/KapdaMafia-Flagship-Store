const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { setTimeout: sleep } = require('node:timers/promises');
const make = (n, category, world, price, stock = 2) => ({
  id:'00000000-0000-4000-8000-00000000010'+n, slug:'qa-'+category, name:'QA '+category,
  description:'Isolated fixture', tagline:'', category, fit:'REGULAR', storeWorld:world,
  media:[{id:'m'+n,url:'https://example.com/qa.jpg',alt:'Test fixture',view:'front',provenance:'OWNED'}],
  variants:[{id:'00000000-0000-4000-8000-00000000020'+n,size:'M',color:'Black',
    colorHex:'#000000',pricePaise:price,available:stock}]
});
const products = [make(1,'tees','clothing',100000),make(2,'cargos','clothing',150000),
  make(3,'sneakers','shoes',200000),make(4,'hoodies','clothing',50000,0)];
let inference = 0, invalid = false;
const server = http.createServer(async (req,res) => {
  let body = ''; for await (const chunk of req) body += chunk;
  const data = body ? JSON.parse(body) : {};
  res.setHeader('Content-Type','application/json');
  if (req.url === '/v1/chat/completions') {
    inference++;
    return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(invalid ?
      {category:'DROP TABLE',maxPrice:-10} : {})}}]}));
  }
  if (req.url === '/rest/v1/rpc/commerce_bella_permit_v1') return res.end('true');
  if (req.url === '/rest/v1/rpc/commerce_collection_v1') {
    const q = data.p_query;
    const list = products.filter(p => (!q.category || q.category === 'all' || p.category === q.category) &&
      (!q.fit || p.fit === q.fit) && p.variants.some(v => (!q.available || v.available > 0) &&
        (!q.color || v.color === q.color) && (!q.size || v.size === q.size)));
    return res.end(JSON.stringify({products:list,total:list.length,categories:[],sizes:[],colors:[],fits:[]}));
  }
  res.statusCode = 404; res.end('{}');
});
(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const mock = 'http://127.0.0.1:'+server.address().port;
  const base = 'http://127.0.0.1:3432';
  const child = spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port','3432'],{
    env:{...process.env,KM_NEXT_DIST_DIR:'.next-bella-fixture',NEXT_PUBLIC_SUPABASE_URL:mock,
      SUPABASE_SERVICE_ROLE_KEY:'local-test-only',COMMERCE_PUBLIC_ORIGIN:base,
      BELLA_INFERENCE_URL:mock+'/v1/chat/completions',BELLA_MODEL:'local-fixture',
      BELLA_INFERENCE_KEY:'',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']
  });
  let logs = ''; child.stdout.on('data',d=>{logs+=d}); child.stderr.on('data',d=>{logs+=d});
  const ask = (query,mode,origin=base) => fetch(base+'/api/commerce/bella',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({query,mode})
  });
  try {
    let ready = false;
    for (let i=0;i<90;i++) {
      try { await fetch(base+'/gateway'); ready = true; break; } catch { await sleep(1000); }
      if (child.exitCode !== null) break;
    }
    assert.ok(ready,'Server failed: '+logs.slice(-1500));
    assert.equal((await ask('black tee','search','https://other.example')).status,403);
    const search = await (await ask('Black tee under ₹1,500','search')).json();
    assert.equal(search.status,'ready'); assert.equal(search.pieces[0].price,1000);
    assert.equal(search.pieces[0].name,'QA tees');
    const outfit = await (await ask('College fit under ₹5,000','outfit')).json();
    assert.equal(outfit.pieces.length,3); assert.equal(outfit.total,4500);
    const over = await (await ask('College fit under ₹3,000','outfit')).json();
    assert.equal(over.pieces.length,0);
    invalid = true;
    const unavailable = await (await ask('black hoodie','search')).json();
    assert.equal(unavailable.pieces.length,0);
    assert.ok(inference >= 4);
    console.log('PASS isolated Bella search, outfit budget, stock, origin and inference validation');
  } finally {
    if (process.platform === 'win32') {
      try { execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:5000}); } catch {}
    } else child.kill();
    server.closeAllConnections(); server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>process.exit(process.exitCode || 0));
