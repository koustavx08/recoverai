---
title: CLI Installation
description: Install RecoverAI CLI globally or use with npx
---

# CLI Installation

## Quick Start (No Install)

```bash
npx recoverai init
npx recoverai analyze
```

Runs the latest published version from npm. No installation required.

## Global Installation

### npm

```bash
npm install -g recoverai
recoverai --version
```

### pnpm

```bash
pnpm add -g recoverai
recoverai --version
```

### Verify Installation

```bash
recoverai --help
recoverai init
```

## Requirements

- **Node.js 22.13+** (required)
- No database server, API key, or payment account needed

```bash
node --version  # Must be v22.13.0 or higher
```

## Project Installation (Development)

For contributing or using the dashboard:

```bash
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install
pnpm build

# CLI from source
pnpm --filter recoverai dev -- --help
# or
cd packages/cli && pnpm dev -- --help
```

## Binary Bundle

The npm package includes a pre-built binary in `bundle/` (created during `prepack`):

```bash
# After global install, the binary is at:
which recoverai
# /usr/local/bin/recoverai  (or similar)

# It's a self-contained Node.js bundle (esbuild)
# No dependencies on workspace packages at runtime
```

## Updating

```bash
# npx always uses latest
npx recoverai --version

# Global install
npm update -g recoverai
# or
pnpm update -g recoverai
```

## Uninstalling

```bash
npm uninstall -g recoverai
# or
pnpm remove -g recoverai

# Remove database (optional)
rm -rf ~/.recoverai
```

## Shell Completion

```bash
# Generate completion script
recoverai --completion bash > /usr/local/etc/bash_completion.d/recoverai
recoverai --completion zsh > /usr/local/share/zsh/site-functions/_recoverai
recoverai --completion fish > ~/.config/fish/completions/recoverai.fish
```

## Troubleshooting

### `command not found`

```bash
# Ensure npm global bin is in PATH
npm config get prefix
# Add to ~/.bashrc or ~/.zshrc:
export PATH="$(npm config get prefix)/bin:$PATH"
```

### Permission errors (npm global)

```bash
# Option 1: Use npx (no global install)
npx recoverai <command>

# Option 2: Configure npm prefix
mkdir -p ~/.npm-global
npm config set prefix '~/.npm-global'
export PATH=~/.npm-global/bin:$PATH
```

### Wrong Node version

```bash
# Use nvm to switch
nvm install 22.13
nvm use 22.13

# Or install from nodejs.org
```

### ESM/CommonJS issues

The CLI is pure ESM (`"type": "module"` in package.json). Ensure:
- Node.js 22.13+
- No `.cjs` extension conflicts
- `package.json` has `"type": "module"` if running locally