# Yuno Reconciliation Dashboard

A payment reconciliation dashboard for monitoring cross-border transactions, detecting discrepancies, and surfacing anomalies across six Latin American countries.

Built as a frontend challenge for [Yuno](https://www.y.uno/).

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **npm** >= 9

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Opens the app at `http://localhost:5173`.

### Production Build

```bash
npm run build
npm run preview
```

## Tech Stack

| Layer        | Technology                          | Why                                                                                      |
| ------------ | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| Language     | **TypeScript 5.9**                  | Strict typing across the entire codebase eliminates a whole class of runtime errors.      |
| Framework    | **React 19**                        | Latest stable React with improved rendering performance.                                 |
| Build        | **Vite 7**                          | Near-instant HMR and fast production builds via Rollup.                                  |
| Styling      | **Tailwind CSS 4**                  | Utility-first CSS with a custom design-token theme defined via CSS custom properties.     |
| Routing      | **React Router 7**                  | Client-side routing with a shared layout shell (`AppLayout` + `Outlet`).                 |
| Charts       | **Recharts 3**                      | Composable React chart components (Area, Line, Pie, Bar) with good Tailwind integration. |
| Data Table   | **TanStack Table 8**                | Headless, type-safe table with built-in sorting and pagination — no opinionated UI lock-in. |
| Dates        | **date-fns 4**                      | Tree-shakeable, immutable date utilities without the weight of Moment or Luxon.          |
| Icons        | **Lucide React**                    | Consistent, lightweight SVG icon set.                                                    |
| Utilities    | **clsx + tailwind-merge**           | Safe conditional class composition that resolves Tailwind conflicts correctly.            |

## Project Structure

```
src/
├── components/
│   ├── dashboard/          # KPI cards, charts, alerts, date selector
│   ├── layout/             # Sidebar navigation + main content shell
│   └── transactions/       # Table, filters, detail slide-over panel
├── data/
│   ├── constants.ts        # Country configs, exchange rates, labels
│   ├── generator.ts        # Deterministic seeded data generator
│   └── hooks.ts            # Data-access hooks (useTransactions, useAnomalyAlerts, etc.)
├── lib/
│   ├── reconciliation.ts   # Discrepancy calculation and summary aggregation
│   ├── export.ts           # CSV export for transactions and summaries
│   ├── currency.ts         # Locale-aware currency formatting
│   └── utils.ts            # Tailwind cn() helper
├── pages/
│   ├── DashboardPage.tsx   # KPIs, trend chart, anomaly alerts, breakdown charts
│   └── TransactionsPage.tsx# Filterable, sortable transaction list with detail view
├── types/
│   └── index.ts            # All domain types (Transaction, Summary, Alert, etc.)
├── App.tsx                 # Route definitions
├── main.tsx                # Entry point (BrowserRouter + StrictMode)
└── index.css               # Tailwind imports + custom theme variables
```

## Features

### Reconciliation Dashboard (`/dashboard`)

- **4 KPI cards** with period-over-period trend comparison (total transactions, discrepancies found, total discrepancy amount, reconciliation rate).
- **Daily trend chart** showing discrepancy amounts and counts over time.
- **Discrepancy cause breakdown** (donut chart) by reason: currency fluctuation, processing fees, chargebacks, settlement delays, unprocessed refunds, partial refund pending.
- **Country breakdown** (horizontal bar chart) showing discrepancy distribution across BR, MX, CO, AR, CL, PE.
- **Anomaly alerts** with severity levels (critical / warning) detecting chargeback spikes, FX volatility, settlement delays, and high discrepancy rates.
- **Date range filtering** with presets (7d / 30d / 60d) and custom date picker.
- **CSV export** of the full reconciliation summary report.

### Transactions Explorer (`/transactions`)

- **Paginated, sortable table** powered by TanStack Table.
- **Multi-dimensional filters**: text search, date range, country, payment status, and match status.
- **Detail slide-over panel** showing the full amount flow (authorization → fees → FX conversion → expected settlement → actual settlement), transaction timeline, discrepancy explanation with human-readable reasons, and refund/chargeback history.
- **CSV export** of filtered transaction data.

## Design Decisions

### Deterministic Data Generation

Instead of mocking an API or using static JSON fixtures, the app uses a **seeded pseudo-random number generator** (Mulberry32, seed `20240101`) to produce 280 transactions deterministically. This means:

- Every page load renders identical data — ideal for demos and review.
- No network dependency; the app works fully offline.
- A simulated 400ms delay in `useTransactions()` preserves realistic loading-state UX.

### No External State Management

All state lives in React built-ins (`useState`, `useMemo`, `useCallback`, `useRef`). The data layer is encapsulated in custom hooks (`useTransactions`, `useAnomalyAlerts`, `useFilteredTransactions`, `useReconciliationSummary`). For an app of this scope, this avoids the overhead of Redux/Zustand while keeping the data flow easy to trace.

### Client-Side Computation

Reconciliation summaries, anomaly detection, and filtering are all computed client-side from raw transaction data using `useMemo`. This makes the dashboard reactive to filter changes without round-trips, and keeps the architecture simple with a single source of truth (the generated transaction array).

### Anomaly Detection Algorithms

The `useAnomalyAlerts` hook implements five detection algorithms that run over the full transaction set:

1. **Chargeback spike** — flags countries exceeding a 5% chargeback rate.
2. **FX volatility** — detects currencies with >2.5% average exchange rate deviation.
3. **Settlement delays** — identifies countries with >15% pending settlement rate past expected delay.
4. **High discrepancy rate** — alerts when the overall discrepancy rate crosses 15%.
5. **Country concentration** — warns when a single country accounts for >25% of all discrepancies.

### Custom Design System (No Component Library)

All UI components are hand-built with Tailwind CSS v4 using a custom theme defined via CSS custom properties in `index.css`. This gives full control over the visual language (violet primary palette, semantic color tokens for success/warning/danger) without the bundle cost or design constraints of a third-party component library.

### LATAM-Focused Domain Model

The data model reflects real cross-border payment complexity:

- Six countries (BR, MX, CO, AR, CL, PE) with realistic weighted transaction volumes.
- Local payment methods (Pix for Brazil, OXXO for Mexico, PSE for Colombia).
- Local-currency authorization with USD settlement and FX conversion tracking.
- Locale-aware currency formatting via `Intl.NumberFormat`.
