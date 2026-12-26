"use client";

import { useEffect, useState } from "react";
import {
  clearAllLocalData,
  listStoredLocalData,
  type ClearDataResult,
  type StoredPrefItem,
} from "@/lib/preferences";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export function DataRightsControl() {
  const [items, setItems] = useState<StoredPrefItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<ClearDataResult | null>(null);

  useEffect(() => {
    const sync = () => {
      setItems(listStoredLocalData());
      setLoaded(true);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  async function handleClear() {
    const cleared = await clearAllLocalData();
    setResult(cleared);
    setItems(listStoredLocalData());
    setConfirming(false);
  }

  return (
    <section
      aria-labelledby="local-data-manager-heading"
      className="rounded-2xl border border-emerald-500/40 bg-zinc-900/70 p-5"
    >
      <h2 id="local-data-manager-heading" className="text-lg font-bold text-zinc-100">
        One-click local data check &amp; erase
      </h2>
      <p className="mt-1 text-sm text-zinc-300">
        Inspect and clear everything Fraud Checker currently holds in this browser (optional UI preferences such as
        selected language and Elder Mode, plus the offline app-shell cache).
      </p>

      <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Live browser storage proof
        </p>
        {!loaded ? (
          <p className="mt-2 text-sm text-zinc-400">Checking browser storage…</p>
        ) : items.length === 0 ? (
          <p className="mt-2 font-mono text-sm text-emerald-300">
            0 Fraud Checker preference items stored in this browser (`localStorage` is clean).
          </p>
        ) : (
          <ul className="mt-2 space-y-1 font-mono text-xs text-zinc-200">
            {items.map((item) => (
              <li key={item.key}>
                {item.key} = &quot;{item.value}&quot;
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`min-h-12 rounded-xl bg-emerald-500 px-5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 ${focusRing}`}
          >
            Clear all locally stored data
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void handleClear()}
              className={`min-h-12 rounded-xl bg-red-500 px-5 text-sm font-bold text-white hover:bg-red-400 ${focusRing}`}
            >
              Confirm: erase local preferences &amp; cache now
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={`min-h-12 rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 hover:bg-zinc-800 ${focusRing}`}
            >
              Cancel
            </button>
          </>
        )}
      </div>

      {result && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-200"
        >
          <p className="font-semibold">Local data cleared.</p>
          <p className="mt-1 text-xs text-emerald-100">
            Keys removed:{" "}
            <code>{result.clearedKeys.length > 0 ? result.clearedKeys.join(", ") : "none were set"}</code> · Remaining
            keys: <code>{result.remainingKeys.length}</code> · Offline shell cache cleared:{" "}
            <code>{result.cachesCleared ? "yes" : "none cached"}</code>.
          </p>
        </div>
      )}
    </section>
  );
}
