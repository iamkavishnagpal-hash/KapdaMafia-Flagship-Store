import { useEffect, useState, type FormEvent } from 'react';
import type { DailyCloseReport } from '@/lib/bella-os/daily-close';

type ReportState =
  | { status: 'loading' }
  | { status: 'error'; message: string; canRetry: boolean }
  | { status: 'ready'; report: DailyCloseReport };

const calendarDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' });
const tenderNames = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card' };
const tenderFields = [
  { key: 'paymentsPaise', label: 'Payments' },
  { key: 'refundsPaise', label: 'Refunds' },
  { key: 'expensesPaise', label: 'Expenses' },
  { key: 'netRecordedMovementPaise', label: 'Net recorded' },
] as const;

export function DailyClosePanel({ formatPaise }: { formatPaise: (paise: number) => string }) {
  const [inputDate, setInputDate] = useState('');
  const [request, setRequest] = useState<{ date?: string }>({});
  const [state, setState] = useState<ReportState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const query = request.date ? `?date=${encodeURIComponent(request.date)}` : '';

    async function load() {
      try {
        const response = await fetch(`/api/business/v1/reports/daily-close${query}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          setState({ status: 'error', canRetry: false, message: response.status === 401
            ? 'Sign in again to view the daily close.'
            : 'Your role cannot view the daily close for this workspace.' });
          return;
        }
        if (response.status === 400) {
          setState({ status: 'error', canRetry: false, message: 'Choose a valid date and view the report again.' });
          return;
        }
        if (!response.ok) throw new Error('Report request failed');

        const report: DailyCloseReport = await response.json();
        if (controller.signal.aborted) return;
        setInputDate((current) => current || report.day.date);
        setState({ status: 'ready', report });
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: 'error', canRetry: true, message: 'Could not load the daily close. Check your connection and try again.' });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [request]);

  function loadDate(date?: string) {
    setState({ status: 'loading' });
    setRequest({ date });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inputDate) loadDate(inputDate);
  }

  const report = state.status === 'ready' ? state.report : null;
  const hasActivity = report && (report.sales.count > 0 || report.refunds.count > 0 || report.expenses.count > 0
    || report.tenders.some((tender) => tender.paymentsPaise !== 0 || tender.refundsPaise !== 0 || tender.expensesPaise !== 0));

  return (
    <section aria-labelledby="bella-daily-close-heading" className="os-panel min-w-0 space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 id="bella-daily-close-heading" className="text-lg font-bold">Daily close</h2>
          <p className="text-sm text-[var(--ink-secondary)]">Posted activity for the active business and location, in India Standard Time.</p>
        </div>
        <form onSubmit={handleSubmit} className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <div className="min-w-32 flex-1 space-y-1">
            <label htmlFor="bella-close-date" className="block text-xs font-semibold text-[var(--ink-primary)]">Report date</label>
            <input
              id="bella-close-date"
              type="date"
              required
              value={inputDate}
              onChange={(event) => setInputDate(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] px-3 text-sm text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-accent)]"
            />
          </div>
          <button type="submit" disabled={state.status === 'loading'} className="os-btn-secondary min-h-11 text-xs">
            View day
          </button>
        </form>
      </div>

      {state.status === 'loading' && (
        <p role="status" className="rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] px-4 py-6 text-sm text-[var(--ink-secondary)]">
          Loading posted activity…
        </p>
      )}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] p-4">
          <p role="alert" className="text-sm text-[var(--ink-primary)]">{state.message}</p>
          {state.canRetry && (
            <button type="button" onClick={() => loadDate(request.date)} className="os-btn-secondary min-h-11 text-xs">Try again</button>
          )}
        </div>
      )}
      {report && (
        <div className="space-y-4">
          <div role="status" className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-[var(--line-subtle)] pt-4">
            <p className="break-words text-sm font-semibold text-[var(--ink-primary)]">{report.business.name} · {report.location.name}</p>
            <time dateTime={report.day.date} className="os-mono-val text-xs text-[var(--ink-secondary)]">
              {calendarDate.format(new Date(`${report.day.date}T00:00:00Z`))}
            </time>
          </div>
          {hasActivity ? (
            <>
              <dl className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] p-4">
                  <dt className="text-xs font-semibold text-[var(--ink-secondary)]">Billed sales</dt>
                  <dd className="os-mono-val mt-2 break-words text-xl font-bold tracking-tight">{formatPaise(report.sales.billedPaise)}</dd>
                  <dd className="mt-1 text-xs text-[var(--ink-secondary)]">{report.sales.count} {report.sales.count === 1 ? 'sale' : 'sales'} · {formatPaise(report.sales.taxPaise)} GST</dd>
                </div>
                <div className="rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] p-4">
                  <dt className="text-xs font-semibold text-[var(--ink-secondary)]">Posted refunds</dt>
                  <dd className="os-mono-val mt-2 break-words text-xl font-bold tracking-tight">{formatPaise(report.refunds.refundedPaise)}</dd>
                  <dd className="mt-1 text-xs text-[var(--ink-secondary)]">{report.refunds.count} {report.refunds.count === 1 ? 'credit note' : 'credit notes'} · {formatPaise(report.refunds.taxReversalPaise)} GST reversed</dd>
                </div>
                <div className="rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] p-4">
                  <dt className="text-xs font-semibold text-[var(--ink-secondary)]">Recorded expenses</dt>
                  <dd className="os-mono-val mt-2 break-words text-xl font-bold tracking-tight">{formatPaise(report.expenses.recordedPaise)}</dd>
                  <dd className="mt-1 text-xs text-[var(--ink-secondary)]">{report.expenses.count} {report.expenses.count === 1 ? 'entry' : 'entries'}</dd>
                </div>
              </dl>

              <div className="space-y-2">
                <h3 id="bella-close-tender-heading" className="text-sm font-semibold">Tender activity</h3>
                <ul aria-labelledby="bella-close-tender-heading" className="divide-y divide-[var(--line-subtle)] overflow-hidden rounded-lg border border-[var(--line-border)] lg:hidden">
                  {report.tenders.map((tender) => (
                    <li key={tender.method} className="space-y-2 p-3">
                      <h4 className="text-xs font-semibold">{tenderNames[tender.method]}</h4>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                        {tenderFields.map(({ key, label }) => (
                          <div key={key}>
                            <dt className="text-xs text-[var(--ink-secondary)]">{label}</dt>
                            <dd className={`os-mono-val break-words text-xs ${key === 'netRecordedMovementPaise' ? 'font-semibold' : ''}`}>
                              {formatPaise(tender[key])}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  ))}
                </ul>
                <div role="region" aria-labelledby="bella-close-tender-heading" tabIndex={0} className="hidden overflow-x-auto rounded-lg border border-[var(--line-border)] focus-visible:outline-2 focus-visible:outline-[var(--sage-accent)] lg:block">
                  <table className="os-data-table min-w-[28rem]">
                    <caption className="sr-only">Recorded payments, refunds, expenses, and net movement by tender</caption>
                    <thead>
                      <tr>
                        <th scope="col">Tender</th>
                        {tenderFields.map(({ key, label }) => <th key={key} scope="col" className="text-right">{label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {report.tenders.map((tender) => (
                        <tr key={tender.method}>
                          <th scope="row">{tenderNames[tender.method]}</th>
                          {tenderFields.map(({ key }) => (
                            <td key={key} className={`os-mono-val text-right ${key === 'netRecordedMovementPaise' ? 'font-semibold' : ''}`}>
                              {formatPaise(tender[key])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {report.disclosures.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--ink-secondary)]">
                  {report.disclosures.map((disclosure) => <li key={disclosure}>{disclosure}</li>)}
                </ul>
              )}
            </>
          ) : (
            <p className="rounded-lg border border-[var(--line-border)] bg-[var(--bg-surface-subtle)] px-4 py-6 text-sm text-[var(--ink-secondary)]">
              No sales, refunds, or expenses were posted at this location on this date.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
