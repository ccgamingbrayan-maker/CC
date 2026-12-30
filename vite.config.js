import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: {
     
      "/tcgcsv": {
        target: "https://tcgcsv.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/tcgcsv/, ""),
      },
      "/fotos-op": {
        target: "https://www.optcgapi.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/fotos-op/, "/media/static"),
      },
      "/fotos-rb": {
        target: "https://cmsassets.rgpub.io",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/fotos-rb/, "/sanity/images"),
      },
    },
  },
});

