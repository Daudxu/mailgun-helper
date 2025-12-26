import { useEffect, useState } from "react";
import type { AppConfig, AuthType, Region } from "./config";

type Props = {
  config: AppConfig;
  onChange: (next: AppConfig) => void;
  onBack: () => void;
};

export function SettingsPage({ config, onChange, onBack }: Props) {
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [smtpUserInput, setSmtpUserInput] = useState("");
  const [smtpPassInput, setSmtpPassInput] = useState("");
  const [result, setResult] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [smtpSavedHint, setSmtpSavedHint] = useState<string>("");
  const [apiKeySavedHint, setApiKeySavedHint] = useState<string>("");

  // We intentionally don't show stored status in UI; actions still manage secrets.

  function setCfg(partial: Partial<AppConfig>) {
    onChange({ ...config, ...partial });
  }

  async function saveApiKey(value: string) {
    const v = value.trim();
    if (!v) return;
    setBusy(true);
    setResult("");
    setApiKeySavedHint("");
    try {
      await window.secrets.setApiKey(v);
      setApiKeyInput("");
      setApiKeySavedHint("已保存（不回显）");
      setResult("Saved API key to Credential Manager.");
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveSmtpCreds(user: string, pass: string) {
    const u = user.trim();
    const p = pass;
    if (!u || !p) return;
    setBusy(true);
    setResult("");
    setSmtpSavedHint("");
    try {
      await window.secrets.setSmtpCreds({ user: u, pass: p });
      // Keep username visible for confirmation; never keep password in UI state after saving.
      setSmtpUserInput(u);
      setSmtpPassInput("");
      setSmtpSavedHint("已保存（密码不回显）");
      setResult("Saved SMTP creds to Credential Manager.");
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  // When opening settings (or switching login type), hydrate UI from stored secrets for better UX.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (config.authType === "apikey") {
          const k = await window.secrets.getApiKey();
          if (cancelled) return;
          setApiKeyInput("");
          setApiKeySavedHint(k ? "已保存（不回显）" : "");
        } else {
          const c = await window.secrets.getSmtpCreds();
          if (cancelled) return;
          setSmtpUserInput(c?.user ?? "");
          setSmtpPassInput("");
          setSmtpSavedHint(c ? "已保存（密码不回显）" : "");

          // Helpful default: if user already saved SMTP username and From is empty,
          // prefill From with that username (commonly postmaster@yourdomain).
          if (!config.from.trim() && c?.user) {
            setCfg({ from: c.user });
          }
        }
      } catch {
        if (cancelled) return;
        // If reading secrets fails, don't block the page; just leave fields as-is.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.authType]);

  function handleBack() {
    // Credentials require explicit Save button click; don't auto-save on back.
    onBack();
  }

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-4xl px-4 py-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">配置</h2>
          <button
            className="rounded-lg border border-zinc-700/60 bg-zinc-900/30 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-900/50 disabled:opacity-50"
            onClick={() => void handleBack()}
            disabled={busy}
          >
            返回
          </button>
        </div>

        {/* Basic Settings - Auto-saved on change */}
        <div className="mt-4 rounded-xl border border-zinc-800/70 bg-zinc-900/20 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="text-sm font-medium text-zinc-200">基础配置</h3>
            <span className="text-xs text-zinc-500">（修改后自动保存）</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[160px_1fr] md:items-center">
            <label>Region</label>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="region"
                  value="US"
                  checked={config.region === "US"}
                  onChange={() => setCfg({ region: "US" as Region })}
                  disabled={busy}
                />
                US
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="region"
                  value="EU"
                  checked={config.region === "EU"}
                  onChange={() => setCfg({ region: "EU" as Region })}
                  disabled={busy}
                />
                EU
              </label>
            </div>

            <label>Login type</label>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="authType"
                  value="smtp"
                  checked={config.authType === "smtp"}
                  onChange={() => setCfg({ authType: "smtp" as AuthType })}
                  disabled={busy}
                />
                账号密码 (SMTP)
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="authType"
                  value="apikey"
                  checked={config.authType === "apikey"}
                  onChange={() => setCfg({ authType: "apikey" as AuthType })}
                  disabled={busy}
                />
                API Key (HTTP)
              </label>
            </div>

            {config.authType === "smtp" ? (
              <>
                <label>SMTP Port</label>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="smtpPort"
                      value="587"
                      checked={config.smtpPort === 587}
                      onChange={() => setCfg({ smtpPort: 587 })}
                      disabled={busy}
                    />
                    587 (STARTTLS)
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="smtpPort"
                      value="465"
                      checked={config.smtpPort === 465}
                      onChange={() => setCfg({ smtpPort: 465 })}
                      disabled={busy}
                    />
                    465 (SSL/TLS)
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="smtpPort"
                      value="2525"
                      checked={config.smtpPort === 2525}
                      onChange={() => setCfg({ smtpPort: 2525 })}
                      disabled={busy}
                    />
                    2525 (alt)
                  </label>
                </div>
              </>
            ) : null}

            {config.authType === "apikey" ? (
              <>
                <label>Domain</label>
                <input
                  value={config.domain}
                  onChange={(e) => setCfg({ domain: e.target.value })}
                  placeholder="mg.example.com / example.com"
                  className="w-full rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                  disabled={busy}
                />
              </>
            ) : null}

            <label>From</label>
            <input
              value={config.from}
              onChange={(e) => setCfg({ from: e.target.value })}
              placeholder='Sender <postmaster@YOURDOMAIN>'
              className="w-full rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-sm outline-none focus:border-zinc-500"
              disabled={busy}
            />
          </div>
        </div>

        {/* Credentials - Requires Save button */}
        <div className="mt-4 rounded-xl border-2 border-amber-500/30 bg-amber-500/5 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="text-sm font-medium text-amber-200">认证凭据</h3>
            <span className="text-xs text-amber-500/80">（需要点击保存按钮）</span>
          </div>
          <div>
            {config.authType === "apikey" ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[160px_1fr] md:items-center">
                <label>API Key</label>
                <input
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={apiKeySavedHint ? apiKeySavedHint : "key-xxxxxxxxxxxxxxxx"}
                  type="password"
                  autoComplete="off"
                  className="w-full rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                  disabled={busy}
                />

                <label>Actions</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busy || !apiKeyInput.trim()}
                    onClick={() => void saveApiKey(apiKeyInput)}
                    className="rounded-lg bg-emerald-500/90 px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-50"
                  >
                    Save
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setResult("");
                      try {
                        await window.secrets.clearApiKey();
                        setResult("Cleared stored API key.");
                      } catch (e) {
                        setResult(e instanceof Error ? e.message : String(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/15 disabled:opacity-50"
                  >
                    Clear stored
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[160px_1fr] md:items-center">
                <label>SMTP Username</label>
                <input
                  value={smtpUserInput}
                  onChange={(e) => setSmtpUserInput(e.target.value)}
                  placeholder="postmaster@YOURDOMAIN"
                  className="w-full rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                  disabled={busy}
                />

                <label>SMTP Password</label>
                <input
                  value={smtpPassInput}
                  onChange={(e) => setSmtpPassInput(e.target.value)}
                  placeholder={smtpSavedHint ? smtpSavedHint : "smtp password"}
                  type="password"
                  autoComplete="off"
                  className="w-full rounded-lg border border-zinc-700/60 bg-zinc-950/30 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                  disabled={busy}
                />

                <label>Actions</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busy || !smtpUserInput.trim() || !smtpPassInput.trim()}
                    onClick={() => void saveSmtpCreds(smtpUserInput, smtpPassInput)}
                    className="rounded-lg bg-emerald-500/90 px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-50"
                  >
                    Save
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setResult("");
                      try {
                        await window.secrets.clearSmtpCreds();
                        setResult("Cleared stored SMTP creds.");
                      } catch (e) {
                        setResult(e instanceof Error ? e.message : String(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/15 disabled:opacity-50"
                  >
                    Clear stored
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-xs text-zinc-400">Result</div>
          <pre className="min-h-[60px] whitespace-pre-wrap break-words rounded-lg border border-zinc-800/70 bg-zinc-900/20 p-3 text-xs text-zinc-200">
            {result}
          </pre>
        </div>
      </div>
    </div>
  );
}


