"use client";

import { useState } from "react";
import {
  APP_PERMISSIONS,
  analyzeApp,
  type AppPermission,
  type RiskReport,
} from "@/lib/engine";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

interface AppPanelProps {
  onReport: (report: RiskReport) => void;
  onError: (msg: string) => void;
  onClear: () => void;
}

export function AppPanel({ onReport, onError, onClear }: AppPanelProps) {
  const [storeUrl, setStoreUrl] = useState("");
  const [appName, setAppName] = useState("");
  const [developerName, setDeveloperName] = useState("");
  const [permissions, setPermissions] = useState<AppPermission[]>([]);
  const [apkFromStranger, setApkFromStranger] = useState(false);

  function togglePerm(id: AppPermission) {
    setPermissions((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storeUrl.trim() && !appName.trim() && !developerName.trim() && permissions.length === 0 && !apkFromStranger) {
      onError("Enter a store link, app name, developer name, permissions, or APK status first.");
      return;
    }
    onError("");
    onReport(
      analyzeApp({
        storeUrl,
        appName,
        developerName,
        permissions,
        apkFromStranger,
      }),
    );
  }

  function reset() {
    setStoreUrl("");
    setAppName("");
    setDeveloperName("");
    setPermissions([]);
    setApkFromStranger(false);
    onClear();
  }

  const hasContent = Boolean(storeUrl || appName || developerName || permissions.length || apkFromStranger);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-300">
        <span className="font-semibold text-zinc-100">Honest limit:</span> we analyse the store link and declared
        details only. APK binary scanning is not available yet.
      </p>

      <div>
        <label htmlFor="app-store-url" className="text-sm font-semibold text-zinc-200">
          Google Play or Apple App Store link (optional)
        </label>
        <input
          id="app-store-url"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={storeUrl}
          onChange={(e) => setStoreUrl(e.target.value)}
          placeholder="e.g. https://play.google.com/store/apps/details?id=com.sbi.lotusintouch"
          className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="app-name" className="text-sm font-semibold text-zinc-200">
            App name
          </label>
          <input
            id="app-name"
            type="text"
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            placeholder="e.g. SBI KYC Update or Quick Cash Loan"
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
        </div>
        <div>
          <label htmlFor="app-developer" className="text-sm font-semibold text-zinc-200">
            Developer name
          </label>
          <input
            id="app-developer"
            type="text"
            value={developerName}
            onChange={(e) => setDeveloperName(e.target.value)}
            placeholder="e.g. State Bank of India"
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-zinc-200">
          Permissions the app asks for
        </legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {APP_PERMISSIONS.map((perm) => {
            const checked = permissions.includes(perm.id);
            return (
              <label
                key={perm.id}
                className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  checked
                    ? "border-amber-400/60 bg-amber-400/10 text-amber-200"
                    : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePerm(perm.id)}
                  className="size-4 accent-emerald-500"
                />
                <span>{perm.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
        <legend className="px-1 text-sm font-semibold text-zinc-200">
          Did someone send you an APK or install link?
        </legend>
        <div className="mt-1 flex gap-3">
          <button
            type="button"
            aria-pressed={apkFromStranger}
            onClick={() => setApkFromStranger(true)}
            className={`min-h-11 flex-1 rounded-xl border px-4 text-sm font-semibold transition-colors ${focusRing} ${
              apkFromStranger
                ? "border-red-500/70 bg-red-500/20 text-red-200"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            Yes — sent by someone
          </button>
          <button
            type="button"
            aria-pressed={!apkFromStranger}
            onClick={() => setApkFromStranger(false)}
            className={`min-h-11 flex-1 rounded-xl border px-4 text-sm font-semibold transition-colors ${focusRing} ${
              !apkFromStranger
                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            No
          </button>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
        <button
          type="submit"
          className={`min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] ${focusRing}`}
        >
          Check app
        </button>
        {hasContent && (
          <button
            type="button"
            onClick={reset}
            className={`min-h-12 rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 ${focusRing}`}
          >
            Clear
          </button>
        )}
      </div>
    </form>
  );
}
