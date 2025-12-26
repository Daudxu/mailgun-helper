export type Region = "US" | "EU";
export type AuthType = "smtp" | "apikey";

export type AppConfig = {
  region: Region;
  authType: AuthType;
  // Only required for API Key (HTTP) mode
  domain: string;
  // Only used for SMTP mode
  smtpPort: 587 | 465 | 2525;
  from: string;
};

const STORAGE_KEY = "mailgun_sender_config_v1";

export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        region: "US",
        authType: "smtp",
        domain: "",
        smtpPort: 587,
        from: "",
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppConfig> & {
      useStoredSecrets?: boolean;
      domain?: unknown;
      smtpPort?: unknown;
    };
    return {
      region: parsed.region === "EU" ? "EU" : "US",
      authType: parsed.authType === "apikey" ? "apikey" : "smtp",
      domain: typeof parsed.domain === "string" ? parsed.domain : "",
      smtpPort:
        parsed.smtpPort === 465 || parsed.smtpPort === 2525 || parsed.smtpPort === 587
          ? parsed.smtpPort
          : 587,
      from: typeof parsed.from === "string" ? parsed.from : "",
    };
  } catch {
    return {
      region: "US",
      authType: "smtp",
      domain: "",
      smtpPort: 587,
      from: "",
    };
  }
}

export function saveConfig(cfg: AppConfig) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}


