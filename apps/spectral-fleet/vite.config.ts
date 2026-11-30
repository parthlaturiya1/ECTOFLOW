import { defineConfig } from "vite";

// base "./" so the built folder opens from any path, also offline from disk.
export default defineConfig({ base: "./", build: { target: "es2022" } });
