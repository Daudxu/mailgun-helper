import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  // Important for Electron `file://` loading after packaging
  base: "./",
  plugins: [tailwindcss(), react()],
  build: {
    // For Electron apps, larger chunks are acceptable (not web-first loading)
    chunkSizeWarningLimit: 1000,
  },
});
