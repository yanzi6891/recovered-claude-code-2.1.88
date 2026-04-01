# Volta / Bun / TypeScript Setup

This note records the exact installation and verification commands that fit the
current Windows + Volta environment for this recovered project.

## Current Machine State

Verified in this workspace on `2026-03-31`:

- Volta: `2.0.2`
- Node: `v22.22.0`
- npm: `10.9.4`
- npx: `10.9.4`
- `bun`: not currently installed

Verified executable paths on this machine:

- `C:\Program Files\Volta\volta.exe`
- `C:\Program Files\Volta\node.exe`
- `C:\Program Files\Volta\npm.cmd`
- `C:\Program Files\Volta\npx.cmd`

## Why `npm` Failed In PowerShell

The earlier error:

```powershell
npm : 无法将“npm”项识别为 cmdlet、函数、脚本文件或可运行程序的名称
```

does **not** mean npm is missing. It means that the current PowerShell session did
not resolve the `npm` shim correctly from `PATH`.

The safest workaround is to call the Volta-managed executables by full path.

## Recommended Install Commands

### 1. Install TypeScript globally via Volta-managed npm

```powershell
& "C:\Program Files\Volta\npm.cmd" install -g typescript
```

### 2. Install Bun globally via Volta-managed npm

```powershell
& "C:\Program Files\Volta\npm.cmd" install -g bun
```

## Verification Commands

### Verify Node / npm / npx

```powershell
& "C:\Program Files\Volta\volta.exe" --version
& "C:\Program Files\Volta\node.exe" -v
& "C:\Program Files\Volta\npm.cmd" -v
& "C:\Program Files\Volta\npx.cmd" -v
```

Expected current output on this machine before new installs:

```text
volta 2.0.2
node v22.22.0
npm 10.9.4
npx 10.9.4
```

### Verify TypeScript after install

```powershell
& "C:\Program Files\Volta\npx.cmd" tsc -v
```

### Verify Bun after install

First try:

```powershell
bun --version
```

If the current terminal still does not resolve `bun`, close PowerShell and open a
new window, then run:

```powershell
bun --version
Get-Command bun
```

If you still want to avoid `PATH` entirely, inspect the Volta shim directory:

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Volta\bin" | Where-Object { $_.Name -like "bun*" }
```

## Temporary PATH Repair For The Current PowerShell Window

If `npm`, `npx`, or `bun` are installed but not recognized in the current window,
append the Volta locations manually for this session:

```powershell
$env:Path += ";C:\Program Files\Volta;C:\Users\Administrator\AppData\Local\Volta\bin"
```

Then re-test:

```powershell
npm -v
npx -v
bun --version
```

This only affects the current PowerShell process. Opening a fresh terminal is
usually cleaner.

## Project-Level TypeScript Install Alternative

If the goal is only to type-check this recovered project, a local dev dependency is
usually better than a global `typescript` install:

```powershell
cd D:\anthropic-ai-claude-code\recovered-claude-code-2.1.88
& "C:\Program Files\Volta\npm.cmd" install -D typescript
& "C:\Program Files\Volta\npx.cmd" tsc --noEmit
```

This avoids depending on a machine-global `tsc` version.

## Recommended Commands For This Recovered Project

Once `typescript` and `bun` are available, the first useful checks are:

```powershell
cd D:\anthropic-ai-claude-code\recovered-claude-code-2.1.88
& "C:\Program Files\Volta\npx.cmd" tsc --noEmit
bun --version
```

Notes:

- `tsc --noEmit` checks types without generating build output.
- This workspace still needs dependency-fidelity validation even though bare import
  resolution has been repaired.
- If Bun is still unavailable after install, verify that the shell has picked up the
  updated Volta shims.

## Minimal Copy/Paste Block

If you only want the shortest working command set:

```powershell
& "C:\Program Files\Volta\npm.cmd" install -g typescript
& "C:\Program Files\Volta\npm.cmd" install -g bun

& "C:\Program Files\Volta\npx.cmd" tsc -v
bun --version
```
