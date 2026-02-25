// ============================================================
// Deterministic Transaction Generator
// ============================================================

import type {
  Transaction,
  Country,
  Currency,
  PaymentMethod,
  TransactionStatus,
  MatchStatus,
  DiscrepancyReason,
  Refund,
  Chargeback,
} from '@/types';

import {
  COUNTRY_CONFIGS,
  EXCHANGE_RATES_TO_USD,
  AMOUNT_RANGES,
  COUNTRY_WEIGHTS,
} from './constants';

// ============================================================
// Seeded PRNG (Mulberry32)
// ============================================================

function createSeededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================
// Helpers
// ============================================================

const SEED = 20240101;

function pickWeighted<T>(items: T[], weights: number[], rand: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function pickRandom<T>(items: T[], rand: () => number): T {
  return items[Math.floor(rand() * items.length)];
}

function randBetween(min: number, max: number, rand: () => number): number {
  return min + rand() * (max - min);
}

function randInt(min: number, max: number, rand: () => number): number {
  return Math.floor(randBetween(min, max + 1, rand));
}

function padZero(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function generateId(prefix: string, index: number, rand: () => number): string {
  const hex = Math.floor(rand() * 0xffffff).toString(16).padStart(6, '0');
  return `${prefix}_${padZero(Math.floor(index / 100))}${padZero(index % 100)}_${hex}`;
}

// ============================================================
// Latin American Names
// ============================================================

const FIRST_NAMES = [
  'María', 'José', 'Ana', 'Carlos', 'Lucía', 'Juan', 'Valentina', 'Pedro',
  'Camila', 'Diego', 'Sofía', 'Miguel', 'Isabella', 'Andrés', 'Gabriela',
  'Fernando', 'Daniela', 'Ricardo', 'Mariana', 'Alejandro', 'Paula', 'Luis',
  'Carolina', 'Rafael', 'Natalia', 'Roberto', 'Juliana', 'Eduardo', 'Fernanda',
  'Santiago', 'Andrea', 'Sebastián', 'Laura', 'Mateo', 'Catalina', 'Emilio',
  'Renata', 'Francisco', 'Valeria', 'Tomás', 'Paola', 'Enrique', 'Ximena',
  'Gonzalo', 'Clara', 'Ignacio', 'Lorena', 'Arturo', 'Verónica', 'Marco',
];

const LAST_NAMES = [
  'García', 'Rodríguez', 'Martínez', 'López', 'González', 'Hernández',
  'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez',
  'Díaz', 'Cruz', 'Morales', 'Ortiz', 'Gutiérrez', 'Chávez', 'Ramos',
  'Vargas', 'Castro', 'Romero', 'Suárez', 'Rojas', 'Acosta', 'Mendoza',
  'Aguilar', 'Medina', 'Delgado', 'Vega', 'Herrera', 'Castillo', 'Jiménez',
  'Paredes', 'Salazar', 'Reyes', 'Ríos', 'Contreras', 'Fuentes', 'Cordero',
  'Silva', 'Muñoz', 'Espinoza', 'Cervantes', 'Navarro', 'Campos', 'Sandoval',
  'Cabrera', 'Figueroa',
];

const EMAIL_DOMAINS = [
  'gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com.br', 'live.com',
  'uol.com.br', 'terra.com.br', 'protonmail.com', 'icloud.com', 'mail.com',
];

const REFUND_REASONS = [
  'Product not as described',
  'Customer request',
  'Duplicate charge',
  'Service not rendered',
  'Defective product',
  'Delivery issue',
  'Wrong item sent',
  'Order cancelled',
];

const CHARGEBACK_REASONS = [
  'Unauthorized transaction',
  'Product not received',
  'Not as described',
  'Duplicate processing',
  'Fraudulent activity suspected',
  'Recurring charge not cancelled',
];

// ============================================================
// Country → Currency mapping
// ============================================================

function currencyForCountry(country: Country): Exclude<Currency, 'USD'> {
  const map: Record<Country, Exclude<Currency, 'USD'>> = {
    BR: 'BRL',
    MX: 'MXN',
    CO: 'COP',
    AR: 'ARS',
    CL: 'CLP',
    PE: 'PEN',
  };
  return map[country];
}

// ============================================================
// Date Helpers
// ============================================================

function daysAgo(days: number): Date {
  const d = new Date(2026, 1, 25, 12, 0, 0); // Feb 25, 2026 as anchor
  d.setDate(d.getDate() - days);
  return d;
}

function randomDateInRange(startDaysAgo: number, endDaysAgo: number, rand: () => number): Date {
  const daysBack = randBetween(endDaysAgo, startDaysAgo, rand);
  const d = daysAgo(Math.floor(daysBack));
  d.setHours(randInt(0, 23, rand), randInt(0, 59, rand), randInt(0, 59, rand));
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function toISO(date: Date): string {
  return date.toISOString();
}

// ============================================================
// Normalize email: strip accents for email addresses
// ============================================================

function stripAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// ============================================================
// Status Distribution
// ============================================================

type StatusCategory =
  | 'settled_match'
  | 'settled_discrepancy'
  | 'authorized_pending'
  | 'partially_refunded'
  | 'refunded'
  | 'disputed_chargeback';

const STATUS_CATEGORIES: StatusCategory[] = [
  'settled_match',
  'settled_discrepancy',
  'authorized_pending',
  'partially_refunded',
  'refunded',
  'disputed_chargeback',
];

const STATUS_WEIGHTS: number[] = [
  55, // settled_match
  15, // settled_discrepancy
  10, // authorized_pending
  8,  // partially_refunded
  7,  // refunded
  5,  // disputed_chargeback
];

// ============================================================
// Main Generator
// ============================================================

export function generateTransactions(): Transaction[] {
  const rand = createSeededRandom(SEED);
  const transactions: Transaction[] = [];

  const countries: Country[] = ['BR', 'MX', 'CO', 'AR', 'CL', 'PE'];
  const countryWeightValues = countries.map((c) => COUNTRY_WEIGHTS[c]);

  const TOTAL_COUNT = 280;

  // We need to guarantee at least 40 discrepancies. Track counts.
  let discrepancyCount = 0;

  for (let i = 0; i < TOTAL_COUNT; i++) {
    const country = pickWeighted(countries, countryWeightValues, rand);
    const config = COUNTRY_CONFIGS[country];
    const currency = currencyForCountry(country);
    const settlementCurrency: Currency = 'USD';
    const paymentMethod = pickRandom(config.paymentMethods, rand);

    // Pick status category
    let statusCategory: StatusCategory;

    // Force discrepancies if we're near the end and haven't hit 40
    const remaining = TOTAL_COUNT - i;
    const discrepanciesNeeded = 40 - discrepancyCount;
    if (discrepanciesNeeded > 0 && discrepanciesNeeded >= remaining) {
      statusCategory = 'settled_discrepancy';
    } else {
      statusCategory = pickWeighted(STATUS_CATEGORIES, STATUS_WEIGHTS, rand);
    }

    if (statusCategory === 'settled_discrepancy') {
      discrepancyCount++;
    }

    // Determine the actual TransactionStatus
    let status: TransactionStatus;
    switch (statusCategory) {
      case 'settled_match':
        status = 'settled';
        break;
      case 'settled_discrepancy':
        status = 'settled';
        break;
      case 'authorized_pending':
        status = 'authorized';
        break;
      case 'partially_refunded':
        status = 'partially_refunded';
        break;
      case 'refunded':
        status = 'refunded';
        break;
      case 'disputed_chargeback':
        status = rand() > 0.5 ? 'disputed' : 'chargeback';
        break;
    }

    // Amount
    const [minAmt, maxAmt] = AMOUNT_RANGES[country];
    let authorizedAmount: number;
    if (currency === 'COP' || currency === 'CLP' || currency === 'ARS') {
      // Round to whole numbers for currencies with no decimals or large values
      authorizedAmount = Math.round(randBetween(minAmt, maxAmt, rand));
    } else {
      authorizedAmount = Math.round(randBetween(minAmt, maxAmt, rand) * 100) / 100;
    }

    // Processing fees
    const feeRateVariation = randBetween(-0.005, 0.005, rand);
    const processingFeeRate = Math.max(0.02, Math.min(0.04, config.avgProcessingFeeRate + feeRateVariation));
    const feeFixedVariation = config.avgProcessingFeeFixed * randBetween(-0.2, 0.2, rand);
    const processingFeeFixed = Math.max(0, config.avgProcessingFeeFixed + feeFixedVariation);
    const processingFeeTotal = authorizedAmount * processingFeeRate + processingFeeFixed;

    // Exchange rates
    const baseRate = EXCHANGE_RATES_TO_USD[currency];
    const authRateVariation = randBetween(-0.02, 0.02, rand);
    const exchangeRateAtAuth = baseRate * (1 + authRateVariation);

    // Expected settlement amount in USD
    const netAmountLocal = authorizedAmount - processingFeeTotal;
    const expectedSettlementAmount = netAmountLocal * exchangeRateAtAuth;

    // Dates
    const authDate = randomDateInRange(60, 0, rand);
    const settlementDelayMin = config.settlementDelayDays[0];
    const settlementDelayMax = config.settlementDelayDays[1];
    const settlementDelay = randInt(settlementDelayMin, settlementDelayMax, rand);
    const settlementDate = addDays(authDate, settlementDelay);

    // Is this transaction settled?
    const isSettled = status === 'settled' || status === 'partially_refunded' || status === 'refunded';
    const hasChargeback = status === 'disputed' || status === 'chargeback';

    let exchangeRateAtSettlement: number | null = null;
    let actualSettledAmount: number | null = null;
    let settledAt: string | null = null;

    // Discrepancy fields
    let discrepancyAmount = 0;
    const discrepancyReasons: DiscrepancyReason[] = [];
    let matchStatus: MatchStatus = 'pending';

    if (isSettled || hasChargeback) {
      // Settlement exchange rate (may differ from auth rate)
      const settlementRateShift = randBetween(-0.03, 0.03, rand);
      exchangeRateAtSettlement = exchangeRateAtAuth * (1 + settlementRateShift);
      settledAt = toISO(settlementDate);

      if (statusCategory === 'settled_match') {
        // Matched: actual equals expected exactly (clean reconciliation)
        actualSettledAmount = expectedSettlementAmount;
        discrepancyAmount = 0;
        matchStatus = 'match';
      } else if (statusCategory === 'settled_discrepancy') {
        // Generate a discrepancy with a specific reason
        const reasonType = randInt(0, 4, rand);

        switch (reasonType) {
          case 0: {
            // Currency fluctuation: settlement FX differs 1-5% from auth
            const fxShift = randBetween(0.01, 0.05, rand) * (rand() > 0.5 ? 1 : -1);
            exchangeRateAtSettlement = exchangeRateAtAuth * (1 + fxShift);
            actualSettledAmount = netAmountLocal * exchangeRateAtSettlement;
            discrepancyReasons.push('currency_fluctuation');
            break;
          }
          case 1: {
            // Processing fees not accounted: actual is less by the fee amount
            actualSettledAmount = authorizedAmount * exchangeRateAtAuth; // forgot to deduct fees
            // Actually, the discrepancy is that settlement doesn't include fee deduction properly
            // So actual received less than expected because processor took extra
            const extraFee = processingFeeTotal * randBetween(0.3, 0.8, rand);
            actualSettledAmount = expectedSettlementAmount - (extraFee * exchangeRateAtAuth);
            discrepancyReasons.push('processing_fees');
            break;
          }
          case 2: {
            // Partial refund pending
            const refundPortion = randBetween(0.1, 0.4, rand);
            actualSettledAmount = expectedSettlementAmount * (1 - refundPortion);
            discrepancyReasons.push('partial_refund_pending');
            break;
          }
          case 3: {
            // Chargeback amount reversed
            const cbPortion = randBetween(0.5, 1.0, rand);
            actualSettledAmount = expectedSettlementAmount * (1 - cbPortion);
            discrepancyReasons.push('chargeback');
            break;
          }
          case 4: {
            // Settlement delay: amount is 0 or partial because settlement not yet received
            actualSettledAmount = expectedSettlementAmount * randBetween(0, 0.3, rand);
            discrepancyReasons.push('settlement_delay');
            break;
          }
        }

        discrepancyAmount = Math.abs(expectedSettlementAmount - (actualSettledAmount ?? 0));
        matchStatus = 'discrepancy';

        // Sometimes add a second reason
        if (rand() > 0.7) {
          const secondaryReasons: DiscrepancyReason[] = [
            'currency_fluctuation',
            'processing_fees',
          ];
          const secondary = pickRandom(secondaryReasons, rand);
          if (!discrepancyReasons.includes(secondary)) {
            discrepancyReasons.push(secondary);
          }
        }
      } else if (status === 'partially_refunded') {
        // Partially refunded: settlement reflects partial refund correctly
        // Expected amount already accounts for the original auth-to-settle flow;
        // the actual settled is the net after refund — this is an expected outcome.
        const refundPct = randBetween(0.1, 0.5, rand);
        actualSettledAmount = expectedSettlementAmount * (1 - refundPct);
        // This is an expected partial refund, not a discrepancy
        discrepancyAmount = 0;
        matchStatus = 'match';
      } else if (status === 'refunded') {
        // Fully refunded: net settlement is ~0 as expected
        actualSettledAmount = 0;
        discrepancyAmount = 0;
        matchStatus = 'match';
      } else if (hasChargeback) {
        // Chargeback: amount reversed as expected through chargeback process
        actualSettledAmount = 0;
        discrepancyAmount = 0;
        matchStatus = 'match';
        settledAt = toISO(settlementDate);
      }
    } else {
      // Authorized/pending - no settlement yet
      matchStatus = 'pending';
      discrepancyAmount = 0;
    }

    // Customer
    const firstName = pickRandom(FIRST_NAMES, rand);
    const lastName = pickRandom(LAST_NAMES, rand);
    const customerName = `${firstName} ${lastName}`;
    const emailBase = stripAccents(`${firstName.toLowerCase()}.${lastName.toLowerCase()}`);
    const emailDomain = pickRandom(EMAIL_DOMAINS, rand);
    const customerEmail = `${emailBase}${randInt(1, 99, rand)}@${emailDomain}`;

    // Refund objects
    const refunds: Refund[] = [];
    if (status === 'refunded' || status === 'partially_refunded') {
      const refundCount = status === 'refunded' ? 1 : randInt(1, 2, rand);
      for (let r = 0; r < refundCount; r++) {
        const isPartial = status === 'partially_refunded';
        const refundAmount = isPartial
          ? authorizedAmount * randBetween(0.1, 0.5, rand)
          : authorizedAmount;
        const refundDate = addDays(authDate, randInt(1, 15, rand));
        const isProcessed = rand() > 0.3;

        refunds.push({
          id: `ref_${generateId('r', i * 10 + r, rand)}`,
          amount: Math.round(refundAmount * 100) / 100,
          currency,
          type: isPartial ? 'partial' : 'full',
          status: isProcessed ? 'processed' : 'pending',
          requestedAt: toISO(refundDate),
          processedAt: isProcessed ? toISO(addDays(refundDate, randInt(1, 5, rand))) : null,
          reason: pickRandom(REFUND_REASONS, rand),
        });
      }
    }

    // Chargeback objects
    const chargebacks: Chargeback[] = [];
    if (hasChargeback) {
      const cbDate = addDays(authDate, randInt(5, 30, rand));
      const cbStatus = status === 'chargeback'
        ? (rand() > 0.6 ? 'lost' : (rand() > 0.5 ? 'won' : 'open'))
        : 'open';
      const isResolved = cbStatus !== 'open';

      chargebacks.push({
        id: `cb_${generateId('c', i, rand)}`,
        amount: Math.round(authorizedAmount * (rand() > 0.3 ? 1.0 : randBetween(0.5, 1.0, rand)) * 100) / 100,
        currency,
        status: cbStatus,
        disputedAt: toISO(cbDate),
        resolvedAt: isResolved ? toISO(addDays(cbDate, randInt(10, 45, rand))) : null,
        reason: pickRandom(CHARGEBACK_REASONS, rand),
      });
    }

    // Round monetary values
    const roundMoney = (v: number | null): number | null =>
      v === null ? null : Math.round(v * 100) / 100;

    const tx: Transaction = {
      id: generateId('txn', i, rand),
      merchantReference: `MR-${country}-${String(i + 1000).slice(-4)}-${Math.floor(rand() * 9000 + 1000)}`,
      country,
      currency,
      settlementCurrency,
      paymentMethod,
      status,
      authorizedAmount: Math.round(authorizedAmount * 100) / 100,
      processingFeeRate: Math.round(processingFeeRate * 10000) / 10000,
      processingFeeFixed: Math.round(processingFeeFixed * 100) / 100,
      processingFeeTotal: Math.round(processingFeeTotal * 100) / 100,
      exchangeRateAtAuth: Math.round(exchangeRateAtAuth * 100000000) / 100000000,
      exchangeRateAtSettlement:
        exchangeRateAtSettlement !== null
          ? Math.round(exchangeRateAtSettlement * 100000000) / 100000000
          : null,
      expectedSettlementAmount: Math.round(expectedSettlementAmount * 100) / 100,
      actualSettledAmount: roundMoney(actualSettledAmount) as number | null,
      discrepancyAmount: Math.round(discrepancyAmount * 100) / 100,
      discrepancyReasons,
      matchStatus,
      refunds,
      chargebacks,
      authorizedAt: toISO(authDate),
      settledAt,
      createdAt: toISO(authDate),
      customerName,
      customerEmail,
    };

    transactions.push(tx);
  }

  return transactions;
}

// ============================================================
// Cached singleton – generated once, reused everywhere
// ============================================================

let _cache: Transaction[] | null = null;

export const TRANSACTIONS: Transaction[] = (() => {
  if (!_cache) {
    _cache = generateTransactions();
  }
  return _cache;
})();
