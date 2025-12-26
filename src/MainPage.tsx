import { useEffect, useMemo, useState } from "react";
import type { AppConfig } from "./config";
import { RichEditor } from "./RichEditor";

const DRAFT_STORAGE_KEY = "mailgun_sender_draft_v1";

function inferDomainFromFrom(from: string): string | null {
  // Accept forms like: "Name <a@b.com>" or "a@b.com"
  const m = from.match(/<\s*([^<>\s]+@[^<>\s]+)\s*>/);
  const addr = (m?.[1] ?? from).trim();
  const at = addr.lastIndexOf("@");
  if (at <= 0) return null;
  const d = addr.slice(at + 1).trim();
  if (!d || d.includes(" ")) return null;
  return d;
}

type Props = {
  config: AppConfig;
  onOpenSettings: () => void;
};

export function MainPage({ config, onOpenSettings }: Props) {
  // Load draft from sessionStorage on mount
  const loadDraft = () => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as { to?: string; subject?: string; html?: string; plainFromRich?: string };
        return {
          to: typeof draft.to === "string" ? draft.to : "",
          subject: typeof draft.subject === "string" ? draft.subject : "",
          html: typeof draft.html === "string" ? draft.html : "",
          plainFromRich: typeof draft.plainFromRich === "string" ? draft.plainFromRich : "",
        };
      }
    } catch {}
    return { to: "", subject: "", html: "", plainFromRich: "" };
  };

  const initialDraft = loadDraft();
  const [to, setTo] = useState(initialDraft.to);
  const [subject, setSubject] = useState(initialDraft.subject);
  const [html, setHtml] = useState(initialDraft.html);
  const [plainFromRich, setPlainFromRich] = useState(initialDraft.plainFromRich);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string>("");

  // Auto-save draft to sessionStorage whenever fields change
  useEffect(() => {
    const draft = { to, subject, html, plainFromRich };
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {}
  }, [to, subject, html, plainFromRich]);

  const inferredDomain = useMemo(() => inferDomainFromFrom(config.from), [config.from]);
  const apiDomain =
    config.authType === "apikey"
      ? (config.domain.trim() || inferredDomain || "")
      : "";

  const missing = useMemo(() => {
    const m: string[] = [];
    if (!config.from.trim()) m.push("From（去配置页填写）");
    if (config.authType === "apikey" && !apiDomain) m.push("Domain（API Key 模式必填）");
    if (!to.trim()) m.push("To");
    if (!subject.trim()) m.push("Subject");
    if (!html.trim()) m.push("Body");
    return m;
  }, [config.from, config.authType, apiDomain, to, subject, html]);

  const canSend = useMemo(() => {
    return (
      config.from.trim() &&
      to.trim() &&
      subject.trim() &&
      html.trim() &&
      // HTTP API requires a domain in the endpoint; infer from From
      (config.authType === "apikey" ? !!apiDomain : true)
    );
  }, [config.authType, config.from, to, subject, html, apiDomain]);

  async function onSend() {
    setSending(true);
    setResult("");
    try {
      const res = await window.mailgun.send({
        authType: config.authType,
        region: config.region,
        smtpPort: config.smtpPort,
        domain: apiDomain,
        from: config.from,
        to,
        subject,
        text: plainFromRich,
        html,
      });
      setResult(JSON.stringify(res, null, 2));
      // On success, clear subject/body but keep To (user might send to same recipient)
      setSubject("");
      setHtml("");
      setPlainFromRich("");
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-4xl px-4 py-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Mailgun Sender</h2>
            <div className="mt-1 text-xs text-zinc-400">
              {config.region} · {config.authType.toUpperCase()}
              {config.authType === "apikey"
                ? ` · ${apiDomain || "(domain not set)"}`
                : ""}
            </div>
            {!canSend ? (
              <div className="mt-2 text-xs text-amber-200/90">
                还不能发送：缺少 {missing.join("、")}
              </div>
            ) : null}
          </div>
          <button
            className="rounded-lg border border-zinc-700/60 bg-zinc-900/30 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-900/50"
            onClick={onOpenSettings}
            disabled={sending}
          >
            配置
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-zinc-800/70 bg-zinc-900/20 p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[160px_1fr] md:items-center">
            <label>To</label>
            <input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="you@example.com"
              disabled={sending}
            />

            <label>Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Hello"
              disabled={sending}
            />

            <label>Body (Rich)</label>
            <RichEditor
              valueHtml={html}
              onChange={({ html, text }) => {
                setHtml(html);
                setPlainFromRich(text);
              }}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className="rounded-lg bg-emerald-500/90 px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-50"
            disabled={!canSend || sending}
            onClick={onSend}
          >
            {sending ? "Sending..." : "Send"}
          </button>
          <button
            className="rounded-lg border border-zinc-700/60 bg-zinc-900/30 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-900/50 disabled:opacity-50"
            disabled={sending}
            onClick={() => {
              setResult("");
              setSubject("");
              setHtml("");
              setPlainFromRich("");
            }}
          >
            Clear subject/body
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-xs text-zinc-400">Result</div>
          <pre className="min-h-[100px] whitespace-pre-wrap break-words rounded-lg border border-zinc-800/70 bg-zinc-900/20 p-3 text-xs text-zinc-200">
            {result}
          </pre>
        </div>
      </div>
    </div>
  );
}


