import type { Cotizacion } from "@/lib/cotizaciones";

interface InvestmentLike {
  ticker: string;
  currency: string | null;
  quantity: number;
  avgBuyPrice: number;
}

export interface PortfolioValue {
  /** Valor actual de las inversiones en pesos (acciones/CEDEARs en BYMA) */
  ars: number;
  /** Valor actual de las inversiones en dólares */
  usd: number;
  dayChangeARS: number;
  dayChangeUSD: number;
}

/**
 * Valoriza el portfolio separando por la moneda de cada inversión.
 * Usa la moneda que eligió el usuario (igual que la página de inversiones);
 * si no hay cotización, cae al precio promedio de compra.
 */
export function valuePortfolio(
  investments: InvestmentLike[],
  cotizaciones: Record<string, Cotizacion>,
): PortfolioValue {
  const out: PortfolioValue = { ars: 0, usd: 0, dayChangeARS: 0, dayChangeUSD: 0 };
  for (const inv of investments) {
    const c = cotizaciones[inv.ticker];
    const value = inv.quantity * (c?.price ?? inv.avgBuyPrice);
    const change = c?.changeAmount ? c.changeAmount * inv.quantity : 0;
    const currency = inv.currency ?? c?.currency ?? "USD";
    if (currency === "ARS") {
      out.ars += value;
      out.dayChangeARS += change;
    } else {
      out.usd += value;
      out.dayChangeUSD += change;
    }
  }
  return out;
}
