# Setup in the Ubuntu lab

You need about 10 minutes. Everything runs in the lab's web desktop.

## Steps

```bash
# web desktop: Applications → Terminal Emulator
git clone https://github.com/vaibhavvashishtha/c1-spec-boundaries-lab.git
cd c1-spec-boundaries-lab
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
npm ci
npm run pin-sonnet     # the lab key only allows Sonnet
npm run doctor         # ends with ALL GOOD
claude                 # then /status, then /exit
```

- `npm run pin-sonnet` sets `"model": "claude-sonnet-4-6"`, points the `ANTHROPIC_DEFAULT_SONNET_MODEL` and
  `ANTHROPIC_DEFAULT_HAIKU_MODEL` aliases at the same model (built-in helpers such as the Explore subagent use
  Haiku, which the lab key blocks), and turns off auto-update in `~/.claude/settings.json`. It keeps your other
  settings and is safe to run twice.
- `npm run doctor` checks Node 22+, npm, git, your git email, Claude Code, the Sonnet pin (only when the lab's
  OpenRouter connection is set) and `npm test`. It ends with `ALL GOOD` or a numbered list of fixes.
- In `claude`, `/status` shows the model and connection. `/exit` quits.

On your own laptop, a normal Claude Code login works too; you don't need `pin-sonnet`.
Setting up on your own computer instead (Windows, Ubuntu, or in the browser with GitHub Codespaces; Claude Code or the free GitHub Copilot): see [ainative-setup](https://github.com/vaibhavvashishtha/ainative-setup).

In the browser lab, Claude Code is already connected; `npm run pin-sonnet` and `npm run doctor` still work. There,
`doctor` shows `Environment: browser lab (gateway)` and also checks that Claude answers.

## If something is missing

| You see | Do this |
| --- | --- |
| `node` is older than 22, or missing | `nvm install 22`, then open a new terminal |
| `claude: command not found` | `curl -fsSL https://claude.ai/install.sh \| bash`, then open a new terminal |
| Paste doesn't work in the terminal | Use **Ctrl + Shift + V**, or right-click → **Paste** |
| `npm test` fails | `git switch main`, then `npm test`, and read the first error |
| A model or permission error in `claude` | Run `npm run pin-sonnet` again, then restart `claude` |
