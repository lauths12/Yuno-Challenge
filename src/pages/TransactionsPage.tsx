import { useState, useMemo } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useTransactions } from '@/data/hooks';
import { filterTransactions } from '@/lib/reconciliation';
import { exportToCSV } from '@/lib/export';
import { TransactionFilters } from '@/components/transactions/TransactionFilters';
import { TransactionTable } from '@/components/transactions/TransactionTable';
import { TransactionDetail } from '@/components/transactions/TransactionDetail';
import type { TransactionFilters as TFilters, Transaction } from '@/types';

const DEFAULT_FILTERS: TFilters = {
  dateRange: null,
  countries: [],
  currencies: [],
  statuses: [],
  matchStatuses: [],
  searchQuery: '',
};

export function TransactionsPage() {
  const { transactions, isLoading } = useTransactions();
  const [filters, setFilters] = useState<TFilters>(DEFAULT_FILTERS);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const filteredTransactions = useMemo(
    () =>
      filterTransactions(transactions, filters).sort(
        (a, b) => new Date(b.authorizedAt).getTime() - new Date(a.authorizedAt).getTime()
      ),
    [transactions, filters]
  );

  const handleSelectTransaction = (tx: Transaction) => {
    setSelectedTransaction(tx);
    setIsDetailOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDetailOpen(false);
    setTimeout(() => setSelectedTransaction(null), 300);
  };

  const handleExport = () => {
    exportToCSV(filteredTransactions);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Loading transactions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Transactions</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {filteredTransactions.length} of {transactions.length} transactions
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-white text-sm font-medium text-foreground hover:bg-secondary transition-colors shadow-sm"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <TransactionFilters
        filters={filters}
        onFiltersChange={setFilters}
        transactionCount={filteredTransactions.length}
      />

      {/* Table */}
      <TransactionTable
        transactions={filteredTransactions}
        onSelectTransaction={handleSelectTransaction}
      />

      {/* Detail Slide-Over */}
      <TransactionDetail
        transaction={selectedTransaction}
        isOpen={isDetailOpen}
        onClose={handleCloseDetail}
      />
    </div>
  );
}
