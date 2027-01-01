import { defineConfig } from "vitest/config";

// No unit test may reach the real API with the key of the person who runs it: without one the client throws first.
export default defineConfig({ test: { env: { ANTHROPIC_API_KEY: "", ANTHROPIC_AUTH_TOKEN: "" } } });
