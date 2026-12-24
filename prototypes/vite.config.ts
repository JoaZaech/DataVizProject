import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
const q = process.env.Q!; // the question's folder
export default defineConfig({ plugins: [viteSingleFile()], build: { outDir: `${q}/dist`, rollupOptions: { input: `${q}/app.html` } } });
