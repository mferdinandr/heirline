import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The companion server in apps/web serves dist/ and injects the per-start token into index.html.
export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist", chunkSizeWarningLimit: 6000, sourcemap: false },
});
