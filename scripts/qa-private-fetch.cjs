/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS security test. */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { workerOrigin, workerFetch } = require('./worker-http.cjs');

const source = fs.readFileSync('src/lib/commerce/private-fetch.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleExports = {};
vm.runInNewContext(compiled, { exports: moduleExports, process, URL, fetch: (...args) => fetch(...args) });
const { privateFetch, backendOrigin } = moduleExports;
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const close = server => new Promise(resolve => server.close(resolve));

(async () => {
  const previous = process.env.NODE_ENV;
  let leaked = 0, received = 0;
  const sink = http.createServer((req, res) => { leaked++; res.end('unexpected'); });
  const sinkPort = await listen(sink);
  const sourceServer = http.createServer((req, res) => {
    if (req.headers.apikey === 'test-secret' && req.headers.authorization === 'Bearer test-secret') received++;
    res.writeHead(Number(req.url.slice(1)), { Location: 'http://127.0.0.1:' + sinkPort + '/sink' });
    res.end();
  });
  const port = await listen(sourceServer);
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(backendOrigin('https://example.com/'), 'https://example.com');
    for (const url of ['http://127.0.0.1:1234','https://user:pass@example.com','https://example.com/path','https://example.com/?x=1','https://example.com/#x'])
      assert.equal(backendOrigin(url), null);
    process.env.NODE_ENV = 'development';
    assert.equal(backendOrigin('http://127.0.0.1:1234'), 'http://127.0.0.1:1234');
    assert.equal(backendOrigin('http://example.com'), null);
    for (const status of [301,302,307,308]) {
      await assert.rejects(privateFetch('http://127.0.0.1:' + port + '/' + status, {
        method:'POST', headers:{ apikey:'test-secret', Authorization:'Bearer test-secret' },
        body:'test', redirect:'follow'
      }));
    }
    assert.equal(workerOrigin('https://example.com/'), 'https://example.com');
    assert.equal(workerOrigin('https://example.com/path'), null);
    assert.equal(workerOrigin('http://127.0.0.1'), null);
    for (const status of [301,302,307,308]) {
      await assert.rejects(workerFetch('http://127.0.0.1:' + port + '/' + status, {
        method:'POST', headers:{ apikey:'test-secret', Authorization:'Bearer test-secret' }, body:'test'
      }));
    }
    assert.equal(received, 8);
    assert.equal(leaked, 0);
    console.log('PASS credential redirect isolation and backend origin validation');
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous;
    await Promise.all([close(sourceServer), close(sink)]);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
