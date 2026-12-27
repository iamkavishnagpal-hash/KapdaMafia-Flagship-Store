/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS command-line script. */
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');
const { generate } = require('./catalog-draft-sql.cjs');

function readDrafts(file) {
  if (!file || !fs.statSync(file).isFile() || fs.statSync(file).size > 5_000_000)
    throw Error('Provide a JSON file smaller than 5 MB.');
  const input = JSON.parse(fs.readFileSync(file, 'utf8'));
  return { count: Array.isArray(input) ? input.length : 0, sql: generate(input) };
}
async function applyLocalDrafts(sql, root = path.resolve(__dirname, '..')) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) throw Error('Local development only.');
  const stateFile = path.join(root, '.local-commerce', 'secrets.json');
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  if (!/^[a-f0-9]{64}$/.test(state.postgres || '')) throw Error('Invalid local database credentials.');
  const port = Number(process.env.KM_LOCAL_PG_PORT || 55439);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid local port.');
  const db = new Client({ host: '127.0.0.1', port, database: 'kapda_commerce', user: 'postgres',
    password: state.postgres, connectionTimeoutMillis: 5000 });
  await db.connect();
  try {
    const { rows: [identity] } = await db.query(
      'select current_database() as db, host(inet_server_addr()) as address, inet_server_port() as port');
    if (identity.db !== 'kapda_commerce' || identity.address !== '127.0.0.1' || identity.port !== port)
      throw Error('Unexpected database identity.');
    await db.query(sql);
  } finally { await db.end(); }
}
if (require.main === module) {
  (async () => {
    const [file, mode, ...extra] = process.argv.slice(2);
    if (!file || extra.length || (mode && !['--check','--apply-local-drafts'].includes(mode)))
      throw Error('Usage: node scripts/local-catalog-import.cjs <file.json> [--check|--apply-local-drafts]');
    const { count, sql } = readDrafts(file);
    if (mode === '--apply-local-drafts') {
      await applyLocalDrafts(sql);
      console.log('Imported ' + count + ' unpublished local drafts. No prices, media or stock were approved.');
    } else console.log('Validated ' + count + ' drafts. No database changes made.');
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { readDrafts, applyLocalDrafts };
