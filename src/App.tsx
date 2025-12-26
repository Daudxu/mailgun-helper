import { useEffect, useState } from "react";
import { loadConfig, saveConfig, type AppConfig } from "./config";
import { MainPage } from "./MainPage";
import { SettingsPage } from "./SettingsPage";

type Page = "main" | "settings";

export default function App() {
  const [page, setPage] = useState<Page>("main");
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  if (page === "settings") {
    return (
      <SettingsPage
        config={config}
        onChange={setConfig}
        onBack={() => setPage("main")}
      />
    );
  }

  return (
    <MainPage config={config} onOpenSettings={() => setPage("settings")} />
  );
}
