/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS worker. */
const { workerOrigin, workerFetch } = require('./worker-http.cjs');
const { createDecipheriv } = require('node:crypto');
const { spawn } = require('node:child_process');
const path = require('node:path');

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const email = value => typeof value === 'string' && value.length <= 254 && !value.includes('..') &&
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}$/.test(value);

function decryptNotice(ciphertext, checkoutKey, key) {
  if (!uuid.test(checkoutKey) || !Buffer.isBuffer(key) || key.length !== 32 || typeof ciphertext !== 'string') throw Error('Invalid notice');
  const [version, iv, tag, data, extra] = ciphertext.split('.');
  if (version !== 'v1' || !iv || !tag || !data || extra) throw Error('Invalid notice');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAAD(Buffer.from(checkoutKey.toLowerCase()));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  const dataBytes = Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]);
  const notice = JSON.parse(dataBytes.toString('utf8'));
  if (!email(notice.email) || !/^[a-f0-9]{64}$/i.test(notice.trackingToken)) throw Error('Invalid notice');
  return notice;
}

function message(claim, notice, from, origin) {
  if (!uuid.test(claim.id) || !uuid.test(claim.orderId) || !email(from) || !email(notice.email)) throw Error('Invalid message');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid origin');
  return [
    'From: ' + from, 'To: ' + notice.email, 'Subject: Your Mafia order reference',
    'Message-ID: <' + claim.id + '@' + from.split('@')[1] + '>',
    'Date: ' + new Date().toUTCString(), 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', '',
    'We received your order.', 'Order ID: ' + claim.orderId, 'Private tracking reference: ' + notice.trackingToken,
    'Track your order at ' + url.origin + '/track-order', 'Keep your private reference safe.', '',
  ].join('\r\n');
}

function deliver(binary, content) {
  if (!path.isAbsolute(binary)) throw Error('Absolute sendmail path required');
  return new Promise((resolve, reject) => {
    const child = spawn(binary, ['-i', '-t'], { stdio: ['pipe', 'ignore', 'ignore'], shell: false });
    const timer = setTimeout(() => { child.kill(); reject(Error('Delivery uncertain')); }, 20000);
    child.on('error', () => { clearTimeout(timer); reject(Error('Delivery uncertain')); });
    child.on('close', code => { clearTimeout(timer); if (code === 0) resolve(); else reject(Error('Delivery uncertain')); });
    child.stdin.on('error', () => { clearTimeout(timer); reject(Error('Delivery uncertain')); });
    child.stdin.end(content);
  });
}

async function rpc(name, args) {
  const base = workerOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!base || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw Error('Database unavailable');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await workerFetch(base + '/rest/v1/rpc/' + name, { method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error('Database unavailable');
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

async function runOnce() {
  const rawKey = process.env.COMMERCE_NOTICE_ENCRYPTION_KEY || '';
  const key = Buffer.from(rawKey, 'base64');
  const from = process.env.COMMERCE_NOTICE_FROM || '', origin = process.env.COMMERCE_PUBLIC_ORIGIN || '';
  const binary = process.env.COMMERCE_SENDMAIL_PATH || '';
  if (process.env.COMMERCE_NOTICE_WORKER_ENABLED !== 'true' || !/^[A-Za-z0-9+/]{43}=$/.test(rawKey) || key.length !== 32 ||
    !email(from) || !path.isAbsolute(binary) || new URL(origin).protocol !== 'https:') throw Error('Worker disabled or unconfigured');
  const claim = await rpc('commerce_order_notice_claim_v1', {});
  if (!claim) return 'empty';
  if (!uuid.test(claim.id) || !uuid.test(claim.claimToken)) throw Error('Invalid claim');
  try {
    const notice = decryptNotice(claim.ciphertext, claim.checkoutKey, key);
    await deliver(binary, message(claim, notice, from, origin));
  } catch {
    await rpc('commerce_order_notice_finish_v1', { p_id: claim.id, p_token: claim.claimToken, p_state: 'review' });
    return 'review';
  }
  await rpc('commerce_order_notice_finish_v1', { p_id: claim.id, p_token: claim.claimToken, p_state: 'sent' });
  return 'accepted by local mail transport';
}

module.exports = { decryptNotice, message, runOnce };
if (require.main === module) {
  if (!process.argv.includes('--once')) { console.error('Pass --once to run the authorized worker.'); process.exitCode = 1; }
  else runOnce().then(result => console.log(result)).catch(() => { console.error('Notice worker requires review.'); process.exitCode = 1; });
}
