#!/usr/bin/env node
/**
 * agentbench MCP Server — exposes a `score-a-harness` tool so Claude Code
 * (or any MCP client) can score the current harness without running the full
 * CLI benchmark.
 *
 * Transport: stdio (standard MCP pattern for local servers).
 *
 * Usage (standalone):
 *   node dist/src/mcp-server.js
 *
 * In .claude-plugin/manifest.json this file is registered under `mcp_servers`.
 */

import { statSync } from "node:fs";
import { scoreHarness } from "./static-score.js";

// ---------------------------------------------------------------------------
// Lightweight MCP types — we avoid adding an MCP SDK dep just for stdin/stdout
// ---------------------------------------------------------------------------

interface McpRequest {
  jsonrpc: "2.0";
  id: number | string;
  method: string;
  params?: Record<string, unknown>;
}

interface McpResponse {
  jsonrpc: "2.0";
  id: number | string | null; // null: the line had no id that could be read
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function respond(id: number | string, result: unknown): void {
  const msg: McpResponse = { jsonrpc: "2.0", id, result };
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function respondError(
  id: number | string | null,
  code: number,
  message: string,
): void {
  const msg: McpResponse = { jsonrpc: "2.0", id, error: { code, message } };
  process.stdout.write(JSON.stringify(msg) + "\n");
}

// ---------------------------------------------------------------------------
// MCP protocol dispatch
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    name: "score-a-harness",
    description:
      "Score a Claude Code harness (CLAUDE.md + .claude/skills + .claude/rules + hooks) and return a breakdown out of 100. No API calls — static analysis only. Optionally target a different directory.",
    inputSchema: {
      type: "object",
      properties: {
        targetPath: {
          type: "string",
          description:
            "Absolute or relative path to the harness root directory. Defaults to the current working directory.",
        },
      },
      required: [],
    },
  },
];

async function handleRequest(req: McpRequest): Promise<void> {
  const { id, method, params } = req;

  if (method === "initialize") {
    respond(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "agentbench", version: "1.0.0" },
    });
    return;
  }

  // A client asks this to see that the server is still there.
  if (method === "ping") {
    respond(id, {});
    return;
  }

  if (method === "tools/list") {
    respond(id, { tools: TOOLS });
    return;
  }

  if (method === "tools/call") {
    const toolName = (params as { name?: string; arguments?: Record<string, unknown> })?.name;
    const args = (params as { name?: string; arguments?: Record<string, unknown> })?.arguments ?? {};

    if (toolName !== "score-a-harness") {
      // JSON.stringify, because an object with its own toString cannot be put in a text and would stop the server.
      respondError(id, -32602, `Unknown tool: ${JSON.stringify(toolName)}`);
      return;
    }
    // A wrong type would count as not given, and the current folder would be scored instead.
    if (args.targetPath != null && typeof args.targetPath !== "string") {
      respondError(id, -32602, "targetPath must be a string");
      return;
    }

    try {
      const targetPath =
        typeof args.targetPath === "string" ? args.targetPath : undefined;
      // A mistyped path would score 0 and create that folder.
      if (targetPath && !statSync(targetPath, { throwIfNoEntry: false })?.isDirectory()) {
        throw new Error(`Not a folder: ${targetPath}`);
      }
      const result = await scoreHarness(targetPath);

      const summary =
        `Harness score: ${result.overallScore}/${result.maxScore}\n\n` +
        result.breakdown
          .map((d) => `• ${d.dimension}: ${d.score}/${d.maxScore} — ${d.detail}`)
          .join("\n") +
        (result.reportPath ? `\n\nReport saved to: ${result.reportPath}` : "");

      respond(id, {
        content: [{ type: "text", text: summary }],
        structuredContent: result,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      respondError(id, -32603, `score-a-harness failed: ${message}`);
    }
    return;
  }

  // Unknown method — return error but keep the server alive
  respondError(id, -32601, `Method not found: ${method}`);
}

// ---------------------------------------------------------------------------
// Main — read JSON-RPC lines from stdin
// ---------------------------------------------------------------------------

function handleLine(line: string): void {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed) as McpRequest | null;
    // null, 12, [] and an object without a method are JSON but no request.
    if (typeof req?.method !== "string") {
      respondError(null, -32600, "Invalid Request");
      return;
    }
    // A notification has no id and never gets a reply.
    if (req.id === undefined) return;
    void handleRequest(req);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // The id cannot be read without a valid parse: JSON-RPC then asks for null.
    respondError(null, -32700, `Parse error: ${message}`);
  }
}

// Split at the newline only: node:readline also ends a line at U+2028 and U+2029, which JSON allows inside a text.
let rest = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  const lines = (rest + chunk).split("\n");
  rest = lines.pop() ?? "";
  lines.forEach(handleLine);
});
process.stdin.on("end", () => handleLine(rest));
