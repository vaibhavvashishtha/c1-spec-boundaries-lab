#!/usr/bin/env bash
# Checks your lab machine is ready: tools, git identity, Claude Code, the Sonnet pin (never shows values) and the tests.
# In the browser lab (LAB_GATEWAY=1, set by the lab itself) it checks the lab gateway instead of OpenRouter.
cd "$(dirname "$0")/.." || exit 1

fixes=()
ok()   { printf '  ✓ %s\n' "$1"; }
bad()  { printf '  ✗ %s\n' "$1"; fixes+=("$2"); }
info() { printf '  · %s\n' "$1"; }
settings_model() { node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(String(j.model||""))}catch(e){}' "$HOME/.claude/settings.json" 2>/dev/null; }
subagents_inherit() {
  local other
  other=$(grep -l '^model:' .claude/agents/*.md 2>/dev/null | xargs grep -L '^model: inherit$' 2>/dev/null)
  if [ -z "$other" ]; then
    ok "every subagent in .claude/agents/ uses model: inherit"
  else
    bad "a subagent names its own model: $(echo $other)" "Set model: inherit in those files (git switch main gets the right ones)"
  fi
}

echo "Doctor: c1-spec-boundaries-lab"
[ "${LAB_GATEWAY:-}" = 1 ] && echo "Environment: browser lab (gateway)"
echo
echo "Tools"
if command -v node >/dev/null 2>&1; then
  major=$(node -p 'process.versions.node.split(".")[0]')
  if [ "$major" -ge 22 ]; then ok "node $(node -v)"; else bad "node $(node -v) is older than 22" "Install Node 22 or later (see docs/setup.md)"; fi
else
  bad "node not found" "Install Node 22 or later (see docs/setup.md)"
fi
if command -v npm >/dev/null 2>&1; then ok "npm $(npm -v)"; else bad "npm not found" "Install Node 22, which includes npm (see docs/setup.md)"; fi
if command -v git >/dev/null 2>&1; then ok "$(git --version)"; else bad "git not found" "Install git (see docs/setup.md)"; fi
if [ -n "$(git config user.email 2>/dev/null)" ]; then
  ok "git email set"
else
  bad "git email not set (your first commit would fail)" "Run: git config --global user.name \"Your Name\" and git config --global user.email \"you@example.com\""
fi
if command -v claude >/dev/null 2>&1 && claude --version >/dev/null 2>&1; then
  ok "claude $(claude --version 2>/dev/null | head -n 1)"
else
  bad "claude not found" "Install Claude Code (see docs/setup.md), then open a new terminal"
fi

echo
echo "Claude connection (shows only whether it is set up, never the value)"
if [ "${LAB_GATEWAY:-}" = 1 ]; then
  # Browser lab: the workspace comes with the gateway address, your own lab key and the Sonnet model set.
  if [ -n "${ANTHROPIC_BASE_URL:-}" ]; then ok "lab gateway address set"; else bad "no lab gateway address in this workspace" "Tell your instructor your username; then Stop and Start your workspace"; fi
  if [ -n "${ANTHROPIC_AUTH_TOKEN:-}" ]; then ok "your lab key is set"; else bad "no lab key in this workspace" "Tell your instructor your username; once they add your key, Stop and Start your workspace"; fi
  model="${ANTHROPIC_MODEL:-$(settings_model)}"
  case "$model" in
    *sonnet*) ok "Claude Code uses a Sonnet model" ;;
    *) bad "Claude Code isn't set to a Sonnet model" "Run: npm run pin-sonnet" ;;
  esac
  subagents_inherit
  if command -v claude >/dev/null 2>&1 && [ -n "${ANTHROPIC_AUTH_TOKEN:-}" ]; then
    limit=(); command -v timeout >/dev/null 2>&1 && limit=(timeout 90)   # never hang the doctor on a stuck call
    if reply=$("${limit[@]}" claude -p 'Reply with exactly: hi' 2>/dev/null) && printf '%s' "$reply" | grep -qi hi; then
      ok "Claude answers through the lab gateway"
    else
      bad "Claude didn't answer through the lab gateway" "Run: claude -p hi to see the message. If it mentions a budget, today's limit is used up: tell your instructor"
    fi
  fi
else
case "${ANTHROPIC_BASE_URL:-}" in
  *openrouter.ai*)
    ok "Claude Code points at OpenRouter (the lab's setup)"
    model=$(settings_model)
    case "$model" in
      *sonnet*) ok "Sonnet pinned in ~/.claude/settings.json" ;;
      *) bad "No Sonnet model pinned in ~/.claude/settings.json" "Run: npm run pin-sonnet (the lab key only allows Sonnet)" ;;
    esac
    missing=""
    for alias in ANTHROPIC_DEFAULT_SONNET_MODEL ANTHROPIC_DEFAULT_HAIKU_MODEL; do
      value=$(node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(String((j.env||{})[process.argv[2]]||""))}catch(e){}' "$HOME/.claude/settings.json" "$alias" 2>/dev/null)
      case "$value" in *sonnet*) ;; *) missing="$missing $alias" ;; esac
    done
    if [ -z "$missing" ]; then
      ok "Sonnet and Haiku aliases point to a Sonnet model"
    else
      bad "Not pointing to a Sonnet model:$missing (helpers like Explore would be blocked)" "Run: npm run pin-sonnet (sets the model and both aliases)"
    fi
    subagents_inherit
    ;;
  "") info "No ANTHROPIC_BASE_URL in this shell: on your own laptop, a normal Claude login is fine" ;;
  *) info "ANTHROPIC_BASE_URL points somewhere else: that's fine if /status works" ;;
esac
fi
info "To confirm: run claude, then /status, then /exit"

echo
echo "Project"
if [ ! -d node_modules ]; then
  bad "node_modules missing" "Run: npm ci"
elif npm test --silent >/tmp/c1-doctor-test.log 2>&1; then
  ok "npm test passes"
else
  bad "npm test fails (see /tmp/c1-doctor-test.log)" "Run: git switch main, then npm test, and read the first error"
fi

echo
if [ "${#fixes[@]}" -eq 0 ]; then
  echo "ALL GOOD"
else
  echo "Fix these, then run npm run doctor again:"
  i=1
  for f in "${fixes[@]}"; do echo "  $i. $f"; i=$((i + 1)); done
  exit 1
fi
