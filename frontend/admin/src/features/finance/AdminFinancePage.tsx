
import { useCallback, useEffect, useState } from 'react';

import { getApiError } from '../../services/adminApiClient';

import {
  getFinanceSummary,
  getFinanceTransactions,
  getRunnerCreditWallets,
  getPendingPlatformFees
} from '../../services/adminFinanceApi';

import type {
  FinanceSummary,
  FinanceTransaction,
  FinancePagination,
  RunnerCreditWallet,
  PendingPlatformFee
} from '../../services/adminFinanceApi';

type FinanceTab =
  | 'summary'
  | 'transactions'
  | 'runner-credits'
  | 'pending-platform-fees';

const EMPTY_PAGINATION: FinancePagination = {
  current_page: 1,
  per_page: 20,
  total: 0,
  last_page: 1
};

interface AdminFinancePageProps {
  canViewTransactions: boolean;
}

function formatCurrency(
  amount: number,
  currency = 'MYR'
): string {
  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency
  }).format(Number(amount) || 0);
}

function formatDate(value: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('ms-MY');
}

function formatTransactionType(type: string): string {
  const labels: Record<string, string> = {
    TOP_UP: 'Top Up',
    PLATFORM_FEE_DEBIT: 'Platform Fee',
    REFUND: 'Refund',
    ADJUSTMENT: 'Pelarasan'
  };

  return labels[type] ?? type;
}

function SummaryCard({
  label,
  value,
  description
}: {
  label: string;
  value: string;
  description?: string;
}) {
  return (
    <article className="admin-finance-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {description && <small>{description}</small>}
    </article>
  );
}

export default function AdminFinancePage({
  canViewTransactions
}: AdminFinancePageProps) {
  const [activeTab, setActiveTab] = useState<FinanceTab>('summary');

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [wallets, setWallets] = useState<RunnerCreditWallet[]>([]);
  const [pendingFees, setPendingFees] = useState<PendingPlatformFee[]>([]);

  const [transactionPagination, setTransactionPagination] =
    useState<FinancePagination>(EMPTY_PAGINATION);

  const [walletPagination, setWalletPagination] =
    useState<FinancePagination>(EMPTY_PAGINATION);

  const [pendingFeePagination, setPendingFeePagination] =
    useState<FinancePagination>(EMPTY_PAGINATION);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [transactionSearch, setTransactionSearch] = useState('');
  const [transactionType, setTransactionType] = useState('');
  const [transactionDirection, setTransactionDirection] = useState<
    'CREDIT' | 'DEBIT' | ''
  >('');

  const [runnerSearch, setRunnerSearch] = useState('');
  const [negativeOnly, setNegativeOnly] = useState(false);

  const [pendingFeeSearch, setPendingFeeSearch] = useState('');

  const [transactionPage, setTransactionPage] = useState(1);
  const [walletPage, setWalletPage] = useState(1);
  const [pendingFeePage, setPendingFeePage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await getFinanceSummary({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined
      });

      setSummary(result);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  const loadTransactions = useCallback(async (
    page: number
  ) => {
    if (!canViewTransactions) return;

    setLoading(true);
    setError('');

    try {
      const result = await getFinanceTransactions({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: transactionSearch.trim() || undefined,
        type: transactionType || undefined,
        direction: transactionDirection || undefined,
        page,
        per_page: 20
      });

      setTransactions(result.items);
      setTransactionPagination(result.pagination);
      setTransactionPage(result.pagination.current_page);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    canViewTransactions,
    dateFrom,
    dateTo,
    transactionSearch,
    transactionType,
    transactionDirection
  ]);

  const loadWallets = useCallback(async (
    page: number
  ) => {
    setLoading(true);
    setError('');

    try {
      const result = await getRunnerCreditWallets({
        search: runnerSearch.trim() || undefined,
        negative_only: negativeOnly,
        page,
        per_page: 20
      });

      setWallets(result.items);
      setWalletPagination(result.pagination);
      setWalletPage(result.pagination.current_page);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    runnerSearch,
    negativeOnly
  ]);

  const loadPendingFees = useCallback(async (
    page: number
  ) => {
    setLoading(true);
    setError('');

    try {
      const result = await getPendingPlatformFees({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: pendingFeeSearch.trim() || undefined,
        page,
        per_page: 20
      });

      setPendingFees(result.items);
      setPendingFeePagination(result.pagination);
      setPendingFeePage(result.pagination.current_page);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    dateFrom,
    dateTo,
    pendingFeeSearch
  ]);

  useEffect(() => {
    if (activeTab === 'summary') {
      void loadSummary();
    } else if (activeTab === 'transactions') {
      void loadTransactions(1);
    } else if (activeTab === 'runner-credits') {
      void loadWallets(1);
    } else if (activeTab === 'pending-platform-fees') {
      void loadPendingFees(1);
    }
  }, [
    activeTab,
    loadSummary,
    loadTransactions,
    loadWallets,
    loadPendingFees
  ]);

  function renderSummary() {
    if (!summary) {
      return (
        <div className="admin-state">
          Tiada data ringkasan kewangan.
        </div>
      );
    }

    return (
      <div className="admin-finance-content">
        <div className="admin-finance-grid">
          <SummaryCard
            label="Pendapatan Platform"
            value={formatCurrency(summary.platform_income)}
            description="Platform Fee yang telah didebitkan"
          />

          <SummaryCard
            label="Platform Fee Tertunggak"
            value={formatCurrency(
              summary.pending_platform_fees_total ?? 0
            )}
            description="Jumlah fee tugasan selesai yang belum didebitkan"
          />

          <SummaryCard
            label="Bilangan Fee Tertunggak"
            value={String(
              summary.pending_platform_fees_count ?? 0
            )}
            description="Custom Delivery menunggu potongan Credit"
          />

          <SummaryCard
            label="Pendapatan Runner"
            value={formatCurrency(summary.runner_income)}
            description="Jumlah quotation tugasan selesai"
          />

          <SummaryCard
            label="Jumlah Top Up"
            value={formatCurrency(summary.top_up_total)}
            description="Credit yang berjaya dikreditkan"
          />

          <SummaryCard
            label="Tugasan Selesai"
            value={String(summary.completed_deliveries)}
            description="Custom Delivery"
          />

          <SummaryCard
            label="Jumlah Baki Credit"
            value={formatCurrency(summary.runner_credit.total_balance)}
            description={`${summary.runner_credit.wallet_count} wallet Runner`}
          />

          <SummaryCard
            label="Credit Negatif"
            value={String(summary.runner_credit.negative_balance_count)}
            description="Wallet dengan baki di bawah RM0"
          />

          <SummaryCard
            label="Top Up Menunggu"
            value={String(summary.pending_top_ups)}
            description="Permohonan belum disemak"
          />
        </div>

        <p className="admin-page__footnote">
          Data dijana: {formatDate(summary.generated_at)}
        </p>
      </div>
    );
  }

  function renderTransactions() {
    if (!canViewTransactions) {
      return (
        <div className="admin-state">
          Akaun ini tidak mempunyai kebenaran melihat transaksi Credit.
        </div>
      );
    }

    return (
      <div className="admin-finance-content">
        <div className="admin-filters">
          <label>
            Carian
            <input
              value={transactionSearch}
              onChange={(event) => setTransactionSearch(event.target.value)}
              placeholder="Nama, telefon atau ID transaksi"
            />
          </label>

          <label>
            Jenis Transaksi
            <select
              value={transactionType}
              onChange={(event) => setTransactionType(event.target.value)}
            >
              <option value="">Semua jenis</option>
              <option value="TOP_UP">Top Up</option>
              <option value="PLATFORM_FEE_DEBIT">Platform Fee</option>
            </select>
          </label>

          <label>
            Arah Transaksi
            <select
              value={transactionDirection}
              onChange={(event) =>
                setTransactionDirection(
                  event.target.value as 'CREDIT' | 'DEBIT' | ''
                )
              }
            >
              <option value="">Semua</option>
              <option value="CREDIT">Credit</option>
              <option value="DEBIT">Debit</option>
            </select>
          </label>

          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={loading}
            onClick={() => void loadTransactions(1)}
          >
            Cari
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="admin-state">
            Tiada rekod transaksi Credit.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption>Lejar transaksi Credit Runner</caption>
              <thead>
                <tr>
                  <th>Tarikh</th>
                  <th>Runner</th>
                  <th>Jenis</th>
                  <th>Arah</th>
                  <th>Jumlah</th>
                  <th>Baki Sebelum</th>
                  <th>Baki Selepas</th>
                  <th>Rujukan</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((item) => (
                  <tr key={item.transaction_id}>
                    <td>{formatDate(item.created_at)}</td>
                    <td>
                      <strong>{item.profile_name || 'Tidak diketahui'}</strong>
                      <br />
                      <small>{item.phone || '—'}</small>
                    </td>
                    <td>{formatTransactionType(item.type)}</td>
                    <td>
                      <span className="admin-status">
                        {item.direction}
                      </span>
                    </td>
                    <td>
                      <strong>
                        {formatCurrency(item.amount, item.currency)}
                      </strong>
                    </td>
                    <td>
                      {formatCurrency(item.balance_before, item.currency)}
                    </td>
                    <td>
                      {formatCurrency(item.balance_after, item.currency)}
                    </td>
                    <td>{item.reference_id || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-record__actions">
          <button
            type="button"
            className="admin-button"
            disabled={loading || transactionPage <= 1}
            onClick={() => void loadTransactions(transactionPage - 1)}
          >
            Sebelum
          </button>

          <span className="admin-page__footnote">
            Halaman {transactionPagination.current_page} daripada{' '}
            {transactionPagination.last_page}
            {' · '}
            {transactionPagination.total} rekod
          </span>

          <button
            type="button"
            className="admin-button"
            disabled={
              loading ||
              transactionPage >= transactionPagination.last_page
            }
            onClick={() => void loadTransactions(transactionPage + 1)}
          >
            Seterusnya
          </button>
        </div>
      </div>
    );
  }

  function renderRunnerCredits() {
    return (
      <div className="admin-finance-content">
        <div className="admin-filters">
          <label>
            Carian Runner
            <input
              value={runnerSearch}
              onChange={(event) => setRunnerSearch(event.target.value)}
              placeholder="Nama atau nombor telefon"
            />
          </label>

          <label className="admin-finance-checkbox">
            <input
              type="checkbox"
              checked={negativeOnly}
              onChange={(event) => setNegativeOnly(event.target.checked)}
            />
            Baki negatif sahaja
          </label>

          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={loading}
            onClick={() => void loadWallets(1)}
          >
            Cari
          </button>
        </div>

        {wallets.length === 0 ? (
          <div className="admin-state">
            Tiada rekod Credit Runner.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption>Senarai baki Credit Runner</caption>
              <thead>
                <tr>
                  <th>Runner</th>
                  <th>Telefon</th>
                  <th>Status Runner</th>
                  <th>Baki Credit</th>
                  <th>Status Wallet</th>
                  <th>Kemaskini</th>
                </tr>
              </thead>

              <tbody>
                {wallets.map((wallet) => (
                  <tr key={wallet.wallet_id}>
                    <td>
                      <strong>
                        {wallet.profile_name || 'Tidak diketahui'}
                      </strong>
                    </td>
                    <td>{wallet.phone || '—'}</td>
                    <td>{wallet.runner_status || '—'}</td>
                    <td>
                      <strong>
                        {formatCurrency(wallet.balance, wallet.currency)}
                      </strong>
                    </td>
                    <td>{wallet.wallet_status}</td>
                    <td>{formatDate(wallet.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-record__actions">
          <button
            type="button"
            className="admin-button"
            disabled={loading || walletPage <= 1}
            onClick={() => void loadWallets(walletPage - 1)}
          >
            Sebelum
          </button>

          <span className="admin-page__footnote">
            Halaman {walletPagination.current_page} daripada{' '}
            {walletPagination.last_page}
            {' · '}
            {walletPagination.total} Runner
          </span>

          <button
            type="button"
            className="admin-button"
            disabled={loading || walletPage >= walletPagination.last_page}
            onClick={() => void loadWallets(walletPage + 1)}
          >
            Seterusnya
          </button>
        </div>
      </div>
    );
  }

  function renderPendingPlatformFees() {
    return (
      <div className="admin-finance-content">
        <div className="admin-filters">
          <label>
            Carian Runner atau ID Tugasan
            <input
              value={pendingFeeSearch}
              onChange={(event) => setPendingFeeSearch(event.target.value)}
              placeholder="Nama, telefon atau ID Custom Delivery"
            />
          </label>

          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={loading}
            onClick={() => void loadPendingFees(1)}
          >
            Cari
          </button>
        </div>

        {pendingFees.length === 0 ? (
          <div className="admin-state">
            Tiada Platform Fee tertunggak.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption>Senarai Platform Fee tertunggak</caption>
              <thead>
                <tr>
                  <th>ID Custom Delivery</th>
                  <th>Runner</th>
                  <th>Telefon</th>
                  <th>Tarikh Selesai</th>
                  <th>Platform Fee</th>
                  <th>Status Debit</th>
                </tr>
              </thead>

              <tbody>
                {pendingFees.map((item) => (
                  <tr key={item.custom_delivery_id}>
                    <td>
                      <strong>{item.custom_delivery_id}</strong>
                    </td>
                    <td>{item.runner_name || 'Tidak diketahui'}</td>
                    <td>{item.runner_phone || '—'}</td>
                    <td>{formatDate(item.completed_at)}</td>
                    <td>
                      <strong>
                        {formatCurrency(
                          item.platform_fee_amount,
                          item.currency
                        )}
                      </strong>
                    </td>
                    <td>
                      <span className="admin-status">
                        {item.fee_debit_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-record__actions">
          <button
            type="button"
            className="admin-button"
            disabled={loading || pendingFeePage <= 1}
            onClick={() => void loadPendingFees(pendingFeePage - 1)}
          >
            Sebelum
          </button>

          <span className="admin-page__footnote">
            Halaman {pendingFeePagination.current_page} daripada{' '}
            {pendingFeePagination.last_page}
            {' · '}
            {pendingFeePagination.total} rekod
          </span>

          <button
            type="button"
            className="admin-button"
            disabled={
              loading ||
              pendingFeePage >= pendingFeePagination.last_page
            }
            onClick={() => void loadPendingFees(pendingFeePage + 1)}
          >
            Seterusnya
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <div>
          <span className="dashboard-page__eyebrow">
            PENGURUSAN KEWANGAN
          </span>
          <h2>Finance</h2>
          <p>
            Pemantauan pendapatan platform, transaksi Credit dan baki Runner.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          disabled={loading}
          onClick={() => {
            if (activeTab === 'summary') void loadSummary();
            if (activeTab === 'transactions') {
              void loadTransactions(transactionPage);
            }
            if (activeTab === 'runner-credits') {
              void loadWallets(walletPage);
            }
            if (activeTab === 'pending-platform-fees') {
              void loadPendingFees(pendingFeePage);
            }
          }}
        >
          Muat Semula
        </button>
      </div>

      {activeTab !== 'runner-credits' && (
        <div className="admin-filters">
          <label>
            Tarikh Mula
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>

          <label>
            Tarikh Akhir
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>

          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={loading}
            onClick={() => {
              if (activeTab === 'summary') void loadSummary();
              if (activeTab === 'transactions') void loadTransactions(1);
              if (activeTab === 'pending-platform-fees') {
                void loadPendingFees(1);
              }
            }}
          >
            Tapis Tarikh
          </button>
        </div>
      )}

      <div className="admin-tabs" aria-label="Bahagian Finance">
        <button
          type="button"
          className={`admin-tab ${
            activeTab === 'summary' ? 'admin-tab--active' : ''
          }`}
          aria-pressed={activeTab === 'summary'}
          onClick={() => setActiveTab('summary')}
        >
          Ringkasan
        </button>

        {canViewTransactions && (
          <button
            type="button"
            className={`admin-tab ${
              activeTab === 'transactions' ? 'admin-tab--active' : ''
            }`}
            aria-pressed={activeTab === 'transactions'}
            onClick={() => setActiveTab('transactions')}
          >
            Transaksi Credit
          </button>
        )}

        <button
          type="button"
          className={`admin-tab ${
            activeTab === 'runner-credits' ? 'admin-tab--active' : ''
          }`}
          aria-pressed={activeTab === 'runner-credits'}
          onClick={() => setActiveTab('runner-credits')}
        >
          Baki Credit Runner
        </button>

        <button
          type="button"
          className={`admin-tab ${
            activeTab === 'pending-platform-fees' ? 'admin-tab--active' : ''
          }`}
          aria-pressed={activeTab === 'pending-platform-fees'}
          onClick={() => setActiveTab('pending-platform-fees')}
        >
          Fee Tertunggak
        </button>
      </div>

      {error && (
        <div className="admin-alert admin-alert--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-state" role="status">
          Memuatkan data Finance...
        </div>
      ) : (
        <>
          {activeTab === 'summary' && renderSummary()}
          {activeTab === 'transactions' && renderTransactions()}
          {activeTab === 'runner-credits' && renderRunnerCredits()}
          {activeTab === 'pending-platform-fees' &&
            renderPendingPlatformFees()}
        </>
      )}
    </section>
  );
}
