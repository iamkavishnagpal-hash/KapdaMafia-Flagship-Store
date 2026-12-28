const { spawn } = require('node:child_process');

process.env.BELLA_TEST_BASE = 'http://127.0.0.1:3108';
process.env.BELLA_TEST_OWNER_PASSWORD = 'SyntheticOwnerPass123!';
const { main } = require('./test-bella-admin.cjs');
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3108'], {
  cwd: process.cwd(),
  env: { ...process.env, OS_SESSION_SECRET: 'bella-local-test-secret-only-2026-12-28-very-long', ADMIN_PASSWORD: process.env.BELLA_TEST_OWNER_PASSWORD },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
server.stdout.on('data', (chunk) => { output += chunk.toString(); });
server.stderr.on('data', (chunk) => { output += chunk.toString(); });

(async () => {
  try {
    const deadline = Date.now() + 20000;
    while (!output.includes('Ready')) {
      if (server.exitCode !== null) throw new Error(`Server exited: ${output}`);
      if (Date.now() > deadline) throw new Error(`Server startup timed out: ${output}`);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await main();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    server.kill();
  }
})();
