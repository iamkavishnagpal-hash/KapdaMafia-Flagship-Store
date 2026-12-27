import { parseArgs } from 'node:util';
import { bootstrapFirstOwner, BootstrapError } from '../src/lib/bella-os/bootstrap';
import { resetBellaDbConnection } from '../src/lib/bella-os/db';

const usage = `Usage: node scripts/run-bella-ts.cjs scripts/bootstrap-bella-os.ts
  --owner-email EMAIL --owner-name NAME --business-name NAME
  --location-name NAME --city CITY --state-code CODE
  [--legal-name NAME] [--gstin GSTIN]

Set BELLA_OS_DB_PATH explicitly. Pass the password through stdin or the
BELLA_OS_BOOTSTRAP_PASSWORD secret environment variable.`;

async function readPassword(): Promise<string> {
  if (process.env.BELLA_OS_BOOTSTRAP_PASSWORD !== undefined) {
    const password = process.env.BELLA_OS_BOOTSTRAP_PASSWORD;
    delete process.env.BELLA_OS_BOOTSTRAP_PASSWORD;
    return password;
  }
  if (process.stdin.isTTY) {
    throw new BootstrapError('Supply the password via stdin or BELLA_OS_BOOTSTRAP_PASSWORD.');
  }
  process.stdin.setEncoding('utf8');
  let password = '';
  for await (const chunk of process.stdin) {
    password += chunk;
    if (password.length > 258) {
      throw new BootstrapError('Password input exceeds the supported length.');
    }
  }
  return password.replace(/\r?\n$/, '');
}

function readOptions() {
  try {
    return parseArgs({
      options: {
        help: { type: 'boolean', short: 'h' },
        'owner-email': { type: 'string' },
        'owner-name': { type: 'string' },
        'business-name': { type: 'string' },
        'legal-name': { type: 'string' },
        'location-name': { type: 'string' },
        city: { type: 'string' },
        'state-code': { type: 'string' },
        gstin: { type: 'string' },
      },
    }).values;
  } catch {
    throw new BootstrapError(`Invalid bootstrap arguments.\n${usage}`);
  }
}

async function main() {
  const options = readOptions();
  if (options.help) {
    console.log(usage);
    return;
  }
  const ownerEmail = options['owner-email'];
  const ownerName = options['owner-name'];
  const businessName = options['business-name'];
  const locationName = options['location-name'];
  const city = options.city;
  const stateCode = options['state-code'];
  if (!ownerEmail || !ownerName || !businessName || !locationName || !city || !stateCode) {
    throw new BootstrapError(`Required bootstrap arguments are missing.\n${usage}`);
  }
  if (!process.env.BELLA_OS_DB_PATH?.trim()) {
    throw new BootstrapError('Set BELLA_OS_DB_PATH to the local database intended for first-owner setup.');
  }

  await bootstrapFirstOwner({
    ownerEmail,
    ownerName,
    password: await readPassword(),
    businessName,
    legalName: options['legal-name'],
    locationName,
    city,
    stateCode,
    gstin: options.gstin,
  });
  console.log('BELLA OS owner and retail workspace created. The catalog, stock, and ledger are empty.');
}

main().catch((error: unknown) => {
  console.error(error instanceof BootstrapError
    ? error.message
    : 'Unable to initialize the workspace. Check the database path, permissions, and other BELLA OS processes.');
  process.exitCode = 1;
}).finally(resetBellaDbConnection);
