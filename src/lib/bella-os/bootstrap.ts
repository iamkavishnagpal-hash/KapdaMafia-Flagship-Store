import { randomUUID } from 'node:crypto';
import { hashPassword } from './auth';
import { ensureBellaSchema } from './db';
import { DEFAULT_ACCOUNTS } from './seed';

export class BootstrapError extends Error {}

interface FirstOwnerInput {
  ownerEmail: string;
  ownerName: string;
  password: string;
  businessName: string;
  legalName?: string;
  locationName: string;
  city: string;
  stateCode: string;
  gstin?: string;
}

function requiredText(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 140 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new BootstrapError(`${label} must be 1 to 140 characters on one line.`);
  }
  return trimmed;
}

export async function bootstrapFirstOwner(input: FirstOwnerInput) {
  if (!process.env.BELLA_OS_DB_PATH?.trim()) {
    throw new BootstrapError('Set BELLA_OS_DB_PATH to the local database intended for first-owner setup.');
  }

  const email = requiredText(input.ownerEmail, 'Owner email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BootstrapError('Enter a valid owner email address.');
  }
  if (input.password.length < 12 || input.password.length > 256 || /[\u0000-\u001f\u007f]/.test(input.password)) {
    throw new BootstrapError('Use a password of 12 to 256 characters on one line.');
  }
  const ownerName = requiredText(input.ownerName, 'Owner name');
  const businessName = requiredText(input.businessName, 'Business name');
  const legalName = requiredText(input.legalName ?? businessName, 'Legal name');
  const locationName = requiredText(input.locationName, 'Location name');
  const city = requiredText(input.city, 'City');
  const stateCode = input.stateCode.trim();
  if (!/^(?!00)\d{2}$/.test(stateCode)) {
    throw new BootstrapError('Enter the two-digit state code for the business and its first location.');
  }
  const gstin = input.gstin?.trim().toUpperCase() || null;
  if (gstin && (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin) || !gstin.startsWith(stateCode))) {
    throw new BootstrapError('GSTIN must use the expected format and match the selected state code.');
  }

  const ownerId = `usr_${randomUUID()}`;
  const businessId = `biz_${randomUUID()}`;
  const locationId = `loc_${randomUUID()}`;
  const slug = (businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'retail')
    .slice(0, 64).replace(/-$/, '');
  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();
  const db = await ensureBellaSchema();
  const tx = await db.transaction('write');

  try {
    const existing = await tx.execute('SELECT EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM businesses) AS initialized');
    if (Number(existing.rows[0]?.initialized) === 1) {
      throw new BootstrapError('This database already contains users or businesses. First-owner setup requires an empty workspace.');
    }

    await tx.batch([
      {
        sql: `INSERT INTO users (id, email, full_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)`,
        args: [ownerId, email, ownerName, passwordHash, now],
      },
      {
        sql: `INSERT INTO businesses (id, slug, name, industry_pack, legal_name, gstin, state_code, created_at)
              VALUES (?, ?, ?, 'retail', ?, ?, ?, ?)`,
        args: [businessId, slug, businessName, legalName, gstin, stateCode, now],
      },
      {
        sql: `INSERT INTO locations (id, business_id, code, name, city, state_code, is_default, created_at)
              VALUES (?, ?, 'MAIN-01', ?, ?, ?, 1, ?)`,
        args: [locationId, businessId, locationName, city, stateCode, now],
      },
      {
        sql: `INSERT INTO memberships (id, user_id, business_id, default_location_id, role, created_at)
              VALUES (?, ?, ?, ?, 'owner', ?)`,
        args: [`mem_${randomUUID()}`, ownerId, businessId, locationId, now],
      },
      ...DEFAULT_ACCOUNTS.map((account) => ({
        sql: `INSERT INTO accounts (id, business_id, code, name, account_type, system_key, is_active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: [`acct_${businessId}_${account.systemKey}`, businessId, account.code, account.name, account.type, account.systemKey, now],
      })),
      {
        sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
              VALUES (?, ?, ?, 'workspace.bootstrapped', 'business', ?, '{}', ?)`,
        args: [`aud_${randomUUID()}`, businessId, ownerId, businessId, now],
      },
    ]);
    await tx.commit();
  } finally {
    tx.close();
  }

  return { ownerId, businessId, locationId };
}
