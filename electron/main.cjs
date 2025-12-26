const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const keytar = require("keytar");
const nodemailer = require("nodemailer");

const isDev =
  !app.isPackaged &&
  (process.env.VITE_DEV_SERVER_URL || process.env.NODE_ENV === "development");

function createWindow() {
  const win = new BrowserWindow({
    width: 980,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    const url = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
    win.loadURL(url);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

function getMailgunBaseUrl(region) {
  return region === "EU" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";
}

function required(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required field: ${fieldName}`);
  }
  return value.trim();
}

function stripHtml(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const KEYTAR_SERVICE = "MailgunSender";
const KEYTAR_ACCOUNT = "mailgun_api_key";
const KEYTAR_SMTP_USER = "mailgun_smtp_user";
const KEYTAR_SMTP_PASS = "mailgun_smtp_pass";

async function getStoredApiKey() {
  try {
    return await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to read API key from Credential Manager: ${msg}`);
  }
}

async function setStoredApiKey(apiKey) {
  try {
    await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT, apiKey);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to save API key to Credential Manager: ${msg}`);
  }
}

async function clearStoredApiKey() {
  try {
    await keytar.deletePassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to clear API key from Credential Manager: ${msg}`);
  }
}

async function getStoredSmtpCreds() {
  try {
    const user = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_SMTP_USER);
    const pass = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_SMTP_PASS);
    if (!user || !pass) return null;
    return { user, pass };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to read SMTP creds from Credential Manager: ${msg}`);
  }
}

async function setStoredSmtpCreds(user, pass) {
  try {
    await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_SMTP_USER, user);
    await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_SMTP_PASS, pass);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to save SMTP creds to Credential Manager: ${msg}`);
  }
}

async function clearStoredSmtpCreds() {
  try {
    await keytar.deletePassword(KEYTAR_SERVICE, KEYTAR_SMTP_USER);
    await keytar.deletePassword(KEYTAR_SERVICE, KEYTAR_SMTP_PASS);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to clear SMTP creds from Credential Manager: ${msg}`);
  }
}

function getMailgunSmtpHost(region) {
  return region === "EU" ? "smtp.eu.mailgun.org" : "smtp.mailgun.org";
}

function inferDomainFromFrom(from) {
  // Accept forms like: "Name <a@b.com>" or "a@b.com"
  const m = typeof from === "string" ? from.match(/<\s*([^<>\s]+@[^<>\s]+)\s*>/) : null;
  const addr = (m?.[1] ?? String(from ?? "")).trim();
  const at = addr.lastIndexOf("@");
  if (at <= 0) return null;
  const d = addr.slice(at + 1).trim();
  if (!d || d.includes(" ")) return null;
  return d;
}

ipcMain.handle("mailgun:send", async (_evt, payload) => {
  const authType = payload?.authType === "apikey" ? "apikey" : "smtp";
  const region = payload?.region === "EU" ? "EU" : "US";
  const from = required(payload?.from, "from");
  const to = required(payload?.to, "to");
  const subject = required(payload?.subject, "subject");
  const html = typeof payload?.html === "string" ? payload.html : "";
  const textFromPayload = typeof payload?.text === "string" ? payload.text : "";
  const text = textFromPayload.trim() || (html ? stripHtml(html) : "");
  if (!text && !html) throw new Error("Missing body. Provide text or html.");

  if (authType === "apikey") {
    const domainRaw = typeof payload?.domain === "string" ? payload.domain.trim() : "";
    const domain = domainRaw || inferDomainFromFrom(from);
    if (!domain) {
      throw new Error(
        "Missing required field: domain (API Key mode). Fill Domain in Settings or make From contain a valid email address."
      );
    }
    const apiKey =
      (typeof payload?.apiKey === "string" && payload.apiKey.trim()) ||
      (await getStoredApiKey());
    if (!apiKey) throw new Error("Missing API key. Please set it in the app first.");

    const base = getMailgunBaseUrl(region);
    const url = `${base}/v3/${encodeURIComponent(domain)}/messages`;

    const body = new URLSearchParams();
    body.set("from", from);
    body.set("to", to);
    body.set("subject", subject);
    if (text) body.set("text", text);
    if (html) body.set("html", html);

    const auth = Buffer.from(`api:${apiKey}`).toString("base64");
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    const raw = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // ignore
    }

    if (!res.ok) {
      const msg =
        (parsed && (parsed.message || parsed.error)) ||
        raw ||
        `Mailgun error (${res.status})`;
      throw new Error(`Mailgun error (${res.status}): ${msg}`);
    }

    return {
      ok: true,
      status: res.status,
      data: parsed ?? raw,
    };
  }

  // SMTP auth mode (username/password)
  const smtpUser =
    (typeof payload?.smtpUser === "string" && payload.smtpUser.trim()) ||
    (await getStoredSmtpCreds())?.user;
  const smtpPass =
    (typeof payload?.smtpPass === "string" && payload.smtpPass.trim()) ||
    (await getStoredSmtpCreds())?.pass;
  if (!smtpUser || !smtpPass)
    throw new Error("Missing SMTP username/password. Please set them in the app first.");

  const smtpPort =
    payload?.smtpPort === 465 || payload?.smtpPort === 2525 || payload?.smtpPort === 587
      ? payload.smtpPort
      : 587;

  const transporter = nodemailer.createTransport({
    host: getMailgunSmtpHost(region),
    port: smtpPort,
    secure: smtpPort === 465,
    // Force IPv4 to avoid environments where IPv6 connectivity is broken (common cause of greeting timeouts)
    family: 4,
    // For STARTTLS ports, require TLS upgrade (avoid plaintext if a middlebox interferes)
    requireTLS: smtpPort !== 465,
    // Make timeouts explicit to surface network blocks quickly
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 15_000,
    auth: { user: smtpUser, pass: smtpPass },
  });

  let info;
  try {
    info = await transporter.sendMail({
      from,
      to,
      subject,
      text: text || undefined,
      html: html || undefined,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const code = e && typeof e === "object" && "code" in e ? e.code : undefined;
    if (code === "ETIMEDOUT" || /Greeting never received/i.test(msg)) {
      const host = getMailgunSmtpHost(region);
      const altPorts = [587, 2525, 465].filter(p => p !== smtpPort).join(", ");
      throw new Error(
        `SMTP timeout (${host}:${smtpPort}). Try switching SMTP port to one of: ${altPorts}. If all fail, switch to API Key mode (HTTPS/443) or use a different network / allow outbound SMTP ports. Original: ${msg}`
      );
    }
    // 535 Authentication failed - username/password incorrect
    if (/535|Authentication failed|Invalid login/i.test(msg)) {
      throw new Error(
        `SMTP authentication failed (535). Please check:\n` +
        `1. SMTP Username: Should be like "postmaster@yourdomain.com" (from Mailgun dashboard → Sending → SMTP Credentials)\n` +
        `2. SMTP Password: Must be the SMTP password (not API key) from Mailgun dashboard\n` +
        `3. Ensure SMTP credentials are enabled for your domain in Mailgun\n` +
        `Original error: ${msg}`
      );
    }
    throw e;
  }

  return {
    ok: true,
    status: 200,
    data: {
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response,
    },
  };
});

ipcMain.handle("secrets:getApiKey", async () => {
  return await getStoredApiKey();
});

ipcMain.handle("secrets:setApiKey", async (_evt, apiKey) => {
  const v = required(apiKey, "apiKey");
  await setStoredApiKey(v);
});

ipcMain.handle("secrets:clearApiKey", async () => {
  await clearStoredApiKey();
});

ipcMain.handle("secrets:getSmtpCreds", async () => {
  return await getStoredSmtpCreds();
});

ipcMain.handle("secrets:setSmtpCreds", async (_evt, creds) => {
  const user = required(creds?.user, "smtpUser");
  const pass = required(creds?.pass, "smtpPass");
  await setStoredSmtpCreds(user, pass);
});

ipcMain.handle("secrets:clearSmtpCreds", async () => {
  await clearStoredSmtpCreds();
});


