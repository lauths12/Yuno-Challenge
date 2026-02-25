import type { Currency, Country } from '@/types';

const CURRENCY_CONFIG: Record<Currency, { symbol: string; locale: string; decimals: number }> = {
  BRL: { symbol: 'R$', locale: 'pt-BR', decimals: 2 },
  MXN: { symbol: '$', locale: 'es-MX', decimals: 2 },
  COP: { symbol: '$', locale: 'es-CO', decimals: 0 },
  ARS: { symbol: '$', locale: 'es-AR', decimals: 2 },
  CLP: { symbol: '$', locale: 'es-CL', decimals: 0 },
  PEN: { symbol: 'S/', locale: 'es-PE', decimals: 2 },
  USD: { symbol: '$', locale: 'en-US', decimals: 2 },
};

export function formatCurrency(amount: number, currency: Currency): string {
  const config = CURRENCY_CONFIG[currency];
  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  }).format(amount);
}

export function formatUSD(amount: number): string {
  return formatCurrency(amount, 'USD');
}

export function convertCurrency(
  amount: number,
  _from: Currency,
  _to: Currency,
  rate: number
): number {
  return amount * rate;
}

export function getCountryCurrency(country: Country): Currency {
  const map: Record<Country, Currency> = {
    BR: 'BRL',
    MX: 'MXN',
    CO: 'COP',
    AR: 'ARS',
    CL: 'CLP',
    PE: 'PEN',
  };
  return map[country];
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(0);
}
