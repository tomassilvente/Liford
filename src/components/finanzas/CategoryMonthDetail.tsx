"use client";

import { useEffect, useState } from "react";

interface Tx {
  id: string;
  description: string | null;
  date: string;
  amount: number;
}

const fmtARS = (n: number) =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);

// Cache per category+month so reopening a category is instant
const cache = new Map<string, Tx[]>();
// In-flight requests, shared between the mobile and desktop instances
const inflight = new Map<string, Promise<Tx[]>>();

function loadTxs(key: string, params: URLSearchParams): Promise<Tx[]> {
  let p = inflight.get(key);
  if (!p) {
    p = fetch(`/api/finanzas/transactions?${params}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Tx[]) => { cache.set(key, data); return data; })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

export default function CategoryMonthDetail({
  category,
  mesYM,
  total: expectedTotal,
  open,
  compact = false,
}: {
  category: string;
  mesYM: string;
  /** Category total from the server; part of the cache key so new expenses refetch */
  total: number;
  open: boolean;
  /** Tighter left inset for the mobile layout */
  compact?: boolean;
}) {
  const key = `${mesYM}|${category}|${expectedTotal}`;
  const [loaded, setLoaded] = useState<{ key: string; txs: Tx[] } | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const txs = loaded?.key === key ? loaded.txs : cache.get(key) ?? null;
  const error = errorKey === key;

  useEffect(() => {
    if (!open || txs || error) return;
    let cancelled = false;
    const params = new URLSearchParams({ month: mesYM, category, type: "EXPENSE", currency: "ARS" });
    loadTxs(key, params)
      .then(data => {
        if (!cancelled) setLoaded({ key, txs: data });
      })
      .catch(() => { if (!cancelled) setErrorKey(key); });
    return () => { cancelled = true; };
  }, [open, txs, error, key, mesYM, category]);

  const total = txs?.reduce((s, t) => s + t.amount, 0) ?? 0;
  const biggest = txs?.reduce<Tx | null>((m, t) => (!m || t.amount > m.amount ? t : m), null) ?? null;
  const avg = txs && txs.length > 0 ? total / txs.length : 0;

  const label = { fontFamily: "var(--font-mono)", fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase" as const, color: "var(--ink3)", margin: 0 };
  const value = { fontFamily: "var(--font-mono)", fontSize: 14, color: "var(--ink)", margin: "3px 0 0", fontVariantNumeric: "tabular-nums" as const };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: open ? "1fr" : "0fr",
        transition: "grid-template-rows 0.28s ease",
      }}
    >
      <div style={{ overflow: "hidden" }}>
        <div style={{ padding: compact ? "4px 14px 14px 14px" : "4px 16px 16px 62px", background: "var(--paper2)" }}>
          {error ? (
            <p style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 13, color: "var(--brick)", margin: "8px 0 0" }}>
              No se pudieron cargar los gastos.
            </p>
          ) : !txs ? (
            <p style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 13, color: "var(--ink3)", margin: "8px 0 0" }}>
              Cargando…
            </p>
          ) : txs.length === 0 ? (
            <p style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 13, color: "var(--ink3)", margin: "8px 0 0" }}>
              Sin gastos este mes.
            </p>
          ) : (
            <>
              <div style={{ display: "flex", gap: compact ? 18 : 28, padding: "8px 0 12px", borderBottom: "1px solid var(--rule)" }}>
                <div>
                  <p style={label}>Movimientos</p>
                  <p style={value}>{txs.length}</p>
                </div>
                <div>
                  <p style={label}>Promedio</p>
                  <p style={value}>{fmtARS(avg)}</p>
                </div>
                {biggest && (
                  <div style={{ minWidth: 0 }}>
                    <p style={label}>Mayor gasto</p>
                    <p style={{ ...value, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {fmtARS(biggest.amount)}
                      {biggest.description && (
                        <span style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12, color: "var(--ink3)" }}> · {biggest.description}</span>
                      )}
                    </p>
                  </div>
                )}
              </div>
              <div style={{ maxHeight: 260, overflowY: "auto" }}>
                {txs.map(t => (
                  <div key={t.id} style={{ display: "flex", alignItems: "baseline", gap: 12, padding: "8px 0", borderBottom: "1px dashed var(--rule)" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--ink3)", width: 48, flexShrink: 0 }}>
                      {new Date(t.date).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" })}
                    </span>
                    <span style={{ flex: 1, minWidth: 0, fontFamily: "var(--font-serif)", fontSize: 14, color: t.description ? "var(--ink)" : "var(--ink3)", fontStyle: t.description ? "normal" : "italic", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {t.description || "Sin descripción"}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--brick)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      −&thinsp;{fmtARS(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
