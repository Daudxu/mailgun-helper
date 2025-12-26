/// <reference types="vite/client" />

export {};

declare global {
  interface Window {
    mailgun: {
      send: (payload: {
        authType: "smtp" | "apikey";
        apiKey?: string;
        smtpUser?: string;
        smtpPass?: string;
        smtpPort?: 587 | 465 | 2525;
        region: "US" | "EU";
        domain?: string;
        from: string;
        to: string;
        subject: string;
        text?: string;
        html?: string;
      }) => Promise<{ ok: true; status: number; data: unknown }>;
    };
    secrets: {
      getApiKey: () => Promise<string | null>;
      setApiKey: (apiKey: string) => Promise<void>;
      clearApiKey: () => Promise<void>;
      getSmtpCreds: () => Promise<{ user: string; pass: string } | null>;
      setSmtpCreds: (creds: { user: string; pass: string }) => Promise<void>;
      clearSmtpCreds: () => Promise<void>;
    };
  }
}


