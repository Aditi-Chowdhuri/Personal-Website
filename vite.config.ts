import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

export default defineConfig({
  plugins: [react()],
  base: "/Personal-Website/",
  // ES-module workers: the chatbot's embedding and LLM workers use dynamic imports.
  worker: { format: "es" }
});
