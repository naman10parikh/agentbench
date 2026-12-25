#!/bin/bash
# Prints this repository's session context: current state, memory, learnings, recent commits, git status.
# Name only files, skills and commands that exist here (src/session-start-hook.test.ts checks the old ones stay out).

# No `-e`/pipefail: a missing file or folder must degrade gracefully, not kill the hook.
set -u

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-${PROJECT_ROOT:-$(pwd)}}"
TODAY=$(date '+%Y-%m-%d')
DAILY_FILE="$PROJECT_DIR/memory/daily/$TODAY.md"

echo "=== AGENTBENCH: SESSION CONTEXT ==="
echo "Date: $TODAY"
echo ""

# Current state (first 20 lines of CONTEXT.md)
if [ -f "$PROJECT_DIR/CONTEXT.md" ]; then
  head -20 "$PROJECT_DIR/CONTEXT.md"
fi

echo ""
echo "=== TODAY'S MEMORY ==="
if [ -f "$DAILY_FILE" ]; then
  tail -50 "$DAILY_FILE"
else
  echo "(First session today — no entries yet)"
fi

echo ""
echo "=== LONG-TERM MEMORY ==="
if [ -f "$PROJECT_DIR/memory/MEMORY.md" ]; then
  head -60 "$PROJECT_DIR/memory/MEMORY.md"
fi

echo ""
echo "=== LEARNINGS ==="
if [ -f "$PROJECT_DIR/memory/LEARNINGS.md" ]; then
  LEARNINGS_LINES=$(wc -l < "$PROJECT_DIR/memory/LEARNINGS.md" | tr -d ' ')
  echo "LEARNINGS.md: $LEARNINGS_LINES lines"
  if [ "$LEARNINGS_LINES" -gt 500 ]; then
    echo ">>> WARNING: LEARNINGS.md is $LEARNINGS_LINES lines (limit: 500). Move the oldest entries to memory/archive/."
  fi
  # Load compressed index: category headers + last 20 entries (not raw dump)
  echo "--- Recent entries (last 20) ---"
  tail -20 "$PROJECT_DIR/memory/LEARNINGS.md"
fi

echo ""
echo "=== RECENT COMMITS ==="
git -C "$PROJECT_DIR" log --oneline -10 2>/dev/null || echo "(no git history)"

# Check git status for uncommitted work
MODIFIED=$(git -C "$PROJECT_DIR" diff --name-only 2>/dev/null | wc -l | tr -d ' ')
UNTRACKED=$(git -C "$PROJECT_DIR" ls-files --others --exclude-standard 2>/dev/null | wc -l | tr -d ' ')
if [ "$MODIFIED" -gt 0 ] || [ "$UNTRACKED" -gt 0 ]; then
  echo ""
  echo "=== GIT STATUS: $MODIFIED modified, $UNTRACKED untracked ==="
fi

# Skills & tools inventory (quick count)
echo ""
echo "=== INVENTORY ==="
SKILL_COUNT=$(find "$PROJECT_DIR/.claude/skills" -name "SKILL.md" -type f 2>/dev/null | wc -l | tr -d ' ')
RULE_COUNT=$(find "$PROJECT_DIR/.claude/rules" -name "*.md" -type f 2>/dev/null | wc -l | tr -d ' ')
AGENT_COUNT=$(find "$PROJECT_DIR/.claude/agents" -name "*.md" -type f 2>/dev/null | wc -l | tr -d ' ')
echo "Skills: $SKILL_COUNT | Rules: $RULE_COUNT | Sub-agents: $AGENT_COUNT"

# MCP config summary
if [ -f "$PROJECT_DIR/.mcp.json" ]; then
  MCP_COUNT=$(grep -c '"command"' "$PROJECT_DIR/.mcp.json" 2>/dev/null || echo "0")
  echo "MCP servers configured: $MCP_COUNT"
fi

echo ""
echo "Search the saved notes with the recall skill before you start work."
