import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  root,
  cacheDir: fileURLToPath(new URL("./node_modules/.vite", import.meta.url)),
  envDir: false,
  publicDir: false,
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    fs: {
      allow: [
        root,
        fileURLToPath(new URL("../../src/scada/", import.meta.url)),
        fileURLToPath(new URL("../../src/assets/positions/highlandspark/", import.meta.url)),
      ],
    },
  },
});
