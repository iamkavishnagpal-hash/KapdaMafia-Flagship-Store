import type { SessionContext } from './auth';
import { BusinessError } from './engine';
import { ensureG3Schema, type PaymentMethod } from './g3-engine';
import { assertPermission } from './rbac';

const TIME_ZONE = 'Asia/Kolkata';
const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const OFFSET_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE, timeZoneName: 'longOffset',
});
const DAY_MS = 24 * 60 * 60 * 1000;
const METHODS: readonly PaymentMethod[] = ['CASH', 'UPI', 'CARD'];

export class InvalidReportDate extends BusinessError {
  constructor() {
    super('Choose a valid business date in YYYY-MM-DD format.', 400, 'INVALID_REPORT_DATE');
  }
}

function currentBusinessDate() {
  const parts = DATE_FORMAT.formatToParts(new Date());
  const field = (type: 'year' | 'month' | 'day') => parts.find((part) => part.type === type)?.value;
  return `${field('year')}-${field('month')}-${field('day')}`;
}

function midnightUtc(calendarMidnight: number) {
  // Resolve the local zone offset rather than relying on the server's time zone.
  const timeZoneName = OFFSET_FORMAT.formatToParts(new Date(calendarMidnight))
    .find((part) => part.type === 'timeZoneName')?.value;
  const offset = timeZoneName?.match(/^GMT(?:([+-])(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!offset) throw new Error(`Could not resolve the ${TIME_ZONE} time offset`);
  const [, sign, hours = '0', minutes = '0', seconds = '0'] = offset;
  const offsetMs = (sign === '-' ? -1 : 1) * ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000;
  return new Date(calendarMidnight - offsetMs).toISOString();
}

function getBusinessDay(date = currentBusinessDate()) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date)) throw new InvalidReportDate();
  const calendarMidnight = Date.parse(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(calendarMidnight) || new Date(calendarMidnight).toISOString().slice(0, 10) !== date) {
    throw new InvalidReportDate();
  }
  return {
    date,
    timeZone: TIME_ZONE,
    startInclusive: midnightUtc(calendarMidnight),
    endExclusive: midnightUtc(calendarMidnight + DAY_MS),
  };
}

function readInteger(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error('Daily close value exceeds the supported integer range');
  }
  return value;
}

/** The user-facing report for one business date at the session's active location. */
export async function getDailyClose(session: SessionContext, requestedDate?: string) {
  assertPermission(session.role, 'reports:read');
  const day = getBusinessDay(requestedDate);
  const scope = [session.activeBusinessId, session.activeLocationId, day.startInclusive, day.endExclusive];
  const tx = await (await ensureG3Schema()).transaction('read');
  try {
    const { rows: [sales] } = await tx.execute({
      sql: `SELECT COUNT(*) AS count,
                  COALESCE(SUM(taxable_total_paise), 0) AS taxable,
                  COALESCE(SUM(tax_total_paise), 0) AS tax,
                  COALESCE(SUM(discount_total_paise), 0) AS discount,
                  COALESCE(SUM(grand_total_paise), 0) AS billed,
                  COALESCE(SUM(cost_total_paise), 0) AS cogs
              FROM sales
              WHERE business_id = ? AND location_id = ? AND created_at >= ? AND created_at < ?
                AND status = 'POSTED'`,
      args: scope,
    });
    // Payments use their own receipt time and the location of their associated sale.
    const { rows: payments } = await tx.execute({
      sql: `SELECT p.method, SUM(p.amount_paise) AS amount
              FROM payments p JOIN sales s ON s.id = p.sale_id AND s.business_id = p.business_id
              WHERE p.business_id = ? AND s.location_id = ? AND p.created_at >= ? AND p.created_at < ?
              GROUP BY p.method`,
      args: scope,
    });
    const { rows: refunds } = await tx.execute({
      sql: `SELECT refund_method AS method, COUNT(*) AS count,
                  SUM(taxable_reversal_paise) AS taxable, SUM(tax_reversal_paise) AS tax,
                  SUM(total_refund_paise) AS amount, SUM(cogs_reversal_paise) AS cogs
              FROM credit_notes
              WHERE business_id = ? AND location_id = ? AND created_at >= ? AND created_at < ?
              GROUP BY refund_method`,
      args: scope,
    });
    const { rows: expenses } = await tx.execute({
      sql: `SELECT payment_method AS method, COUNT(*) AS count, SUM(amount_paise) AS amount
              FROM expenses
              WHERE business_id = ? AND location_id = ? AND created_at >= ? AND created_at < ?
              GROUP BY payment_method`,
      args: scope,
    });
    const refundTotal = (field: 'count' | 'taxable' | 'tax' | 'amount' | 'cogs') =>
      readInteger(refunds.reduce((total, row) => total + readInteger(row[field]), 0));
    const tenders = METHODS.map((method) => {
      const paymentsPaise = readInteger(payments.find((row) => row.method === method)?.amount ?? 0);
      const refundsPaise = readInteger(refunds.find((row) => row.method === method)?.amount ?? 0);
      const expensesPaise = readInteger(expenses.find((row) => row.method === method)?.amount ?? 0);
      return {
        method,
        paymentsPaise,
        refundsPaise,
        expensesPaise,
        netRecordedMovementPaise: readInteger(paymentsPaise - refundsPaise - expensesPaise),
      };
    });
    return {
      business: { id: session.activeBusinessId, name: session.activeBusinessName },
      location: { id: session.activeLocationId, name: session.activeLocationName },
      day,
      sales: {
        count: readInteger(sales.count), taxablePaise: readInteger(sales.taxable),
        taxPaise: readInteger(sales.tax), discountPaise: readInteger(sales.discount),
        billedPaise: readInteger(sales.billed), cogsPaise: readInteger(sales.cogs),
      },
      refunds: {
        count: refundTotal('count'), taxableReversalPaise: refundTotal('taxable'), taxReversalPaise: refundTotal('tax'),
        refundedPaise: refundTotal('amount'), cogsReversalPaise: refundTotal('cogs'),
      },
      expenses: {
        count: readInteger(expenses.reduce((total, row) => total + readInteger(row.count), 0)),
        recordedPaise: readInteger(tenders.reduce((total, row) => total + row.expensesPaise, 0)),
      },
      tenders,
      disclosures: [
        'Sales use the posting time. Payments, credit notes and expenses use their own recorded time, including returns from earlier sales.',
        'Tender movement shows recorded receipts less recorded refunds and expenses. It excludes drawer float and does not verify provider settlement.',
      ],
    };
  } finally {
    tx.close();
  }
}

export type DailyCloseReport = Awaited<ReturnType<typeof getDailyClose>>;
