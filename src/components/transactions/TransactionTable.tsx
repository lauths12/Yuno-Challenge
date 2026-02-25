import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  createColumnHelper,
  flexRender,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCurrency, formatUSD } from '@/lib/currency';
import { format, parseISO } from 'date-fns';
import { COUNTRY_CONFIGS, TRANSACTION_STATUS_LABELS, MATCH_STATUS_LABELS } from '@/data/constants';
import type { Transaction, TransactionStatus, MatchStatus } from '@/types';

interface TransactionTableProps {
  transactions: Transaction[];
  onSelectTransaction: (tx: Transaction) => void;
}

const STATUS_STYLES: Record<TransactionStatus, string> = {
  authorized: 'bg-blue-50 text-blue-700',
  settled: 'bg-green-50 text-green-700',
  refunded: 'bg-purple-50 text-purple-700',
  partially_refunded: 'bg-orange-50 text-orange-700',
  disputed: 'bg-amber-50 text-amber-700',
  chargeback: 'bg-red-50 text-red-700',
};

const MATCH_STYLES: Record<MatchStatus, string> = {
  match: 'bg-green-50 text-green-700',
  discrepancy: 'bg-red-50 text-red-700',
  pending: 'bg-amber-50 text-amber-700',
};

const columnHelper = createColumnHelper<Transaction>();

function SortIcon({ isSorted }: { isSorted: false | 'asc' | 'desc' }) {
  if (!isSorted) return <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground/50" />;
  if (isSorted === 'asc') return <ArrowUp className="w-3.5 h-3.5 text-foreground" />;
  return <ArrowDown className="w-3.5 h-3.5 text-foreground" />;
}

export function TransactionTable({ transactions, onSelectTransaction }: TransactionTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'authorizedAt', desc: true },
  ]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

  const columns = useMemo(
    () => [
      columnHelper.accessor('authorizedAt', {
        header: 'Date',
        cell: (info) => (
          <span className="text-sm text-foreground whitespace-nowrap">
            {format(parseISO(info.getValue()), 'MMM dd, yyyy')}
          </span>
        ),
        sortingFn: 'datetime',
      }),
      columnHelper.accessor('id', {
        header: 'Transaction ID',
        cell: (info) => (
          <span className="text-sm font-mono text-foreground">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor('customerName', {
        header: 'Customer',
        cell: (info) => (
          <div>
            <p className="text-sm font-medium text-foreground">{info.getValue()}</p>
            <p className="text-xs text-muted-foreground">{info.row.original.customerEmail}</p>
          </div>
        ),
      }),
      columnHelper.accessor('country', {
        header: 'Country',
        cell: (info) => {
          const country = info.getValue();
          const config = COUNTRY_CONFIGS[country];
          return (
            <span className="text-sm whitespace-nowrap">
              {config.flag} {country}
            </span>
          );
        },
      }),
      columnHelper.accessor('authorizedAmount', {
        header: 'Authorized',
        cell: (info) => (
          <span className="text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
            {formatCurrency(info.getValue(), info.row.original.currency)}
          </span>
        ),
      }),
      columnHelper.accessor('expectedSettlementAmount', {
        header: 'Expected',
        cell: (info) => (
          <span className="text-sm tabular-nums text-muted-foreground whitespace-nowrap">
            {formatUSD(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor('actualSettledAmount', {
        header: 'Settled',
        cell: (info) => {
          const value = info.getValue();
          return (
            <span className="text-sm tabular-nums whitespace-nowrap">
              {value !== null ? formatUSD(value) : (
                <span className="text-muted-foreground">--</span>
              )}
            </span>
          );
        },
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => {
          const status = info.getValue();
          return (
            <span
              className={cn(
                'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                STATUS_STYLES[status]
              )}
            >
              {TRANSACTION_STATUS_LABELS[status]}
            </span>
          );
        },
      }),
      columnHelper.accessor('matchStatus', {
        header: 'Match',
        cell: (info) => {
          const status = info.getValue();
          return (
            <span
              className={cn(
                'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                MATCH_STYLES[status]
              )}
            >
              {MATCH_STATUS_LABELS[status]}
            </span>
          );
        },
      }),
      columnHelper.accessor('discrepancyAmount', {
        header: 'Discrepancy',
        cell: (info) => {
          const amount = info.getValue();
          if (amount === 0) {
            return <span className="text-sm text-muted-foreground">--</span>;
          }
          return (
            <span className="text-sm font-medium tabular-nums text-red-600 whitespace-nowrap">
              -{formatUSD(amount)}
            </span>
          );
        },
      }),
    ],
    []
  );

  const table = useReactTable({
    data: transactions,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <div className="bg-white rounded-lg border border-border shadow-sm overflow-hidden">
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-border bg-secondary/50">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={cn(
                      'px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider',
                      header.column.getCanSort() && 'cursor-pointer select-none hover:text-foreground'
                    )}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className="flex items-center gap-1.5">
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() && (
                        <SortIcon isSorted={header.column.getIsSorted()} />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onSelectTransaction(row.original)}
                className={cn(
                  'cursor-pointer transition-colors',
                  row.original.matchStatus === 'discrepancy'
                    ? 'bg-red-50/40 hover:bg-red-50/70'
                    : 'hover:bg-secondary/50 even:bg-secondary/20'
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
            {table.getRowModel().rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-muted-foreground">
                  No transactions found matching your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-secondary/30">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page:</span>
          <select
            value={pagination.pageSize}
            onChange={(e) => setPagination({ ...pagination, pageSize: Number(e.target.value), pageIndex: 0 })}
            className="rounded-md border border-border bg-white px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            Page {table.getState().pagination.pageIndex + 1} of{' '}
            {table.getPageCount() || 1}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-md border border-border bg-white text-muted-foreground hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-md border border-border bg-white text-muted-foreground hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
