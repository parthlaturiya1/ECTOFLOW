import { defineConfig } from "vite";

// base "./" so the built folder opens from any path. Serve dist with any static server (file:// fails in Chrome).
export default defineConfig({ base: "./", build: { target: "es2022" } });
