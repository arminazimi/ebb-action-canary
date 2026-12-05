# Terminal Demo Recording

This directory contains the automated terminal recording scripts for Ebb.

The [cold-start workflow](https://github.com/velella-sh/ebb/actions/workflows/quickstart-time.yml) records [`terminal.tape`](terminal.tape) using [VHS](https://github.com/charmbracelet/vhs) and the exact published npm tarball. The SVG is generated from the recorded terminal transcript.

## Commands Demonstrated

1. **Check component lifecycle**:
   ```bash
   npx @velella/ebb check pkg:npm/request@2.88.2 # exit 1
   ```
2. **Find recommended replacement**:
   ```bash
   npx @velella/ebb replacement pkg:npm/request@2.88.2
   ```
3. **Forecast upcoming end-of-life events within a time window**:
   ```bash
   npx @velella/ebb upcoming --within 180d --ecosystem nodejs --as-of 2026-11-15
   ```
4. **Choose supported version / release line**:
   ```bash
   npx @velella/ebb versions node --as-of 2026-11-15
   ```

## Re-recording Instructions

### Prerequisites

Install [VHS](https://github.com/charmbracelet/vhs):

```bash
# macOS
brew install vhs

# Linux / Debian / Ubuntu
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://repo.charm.sh/apt/gpg.key | sudo gpg --dearmor -o /etc/apt/keyrings/charm.gpg
echo "deb [signed-by=/etc/apt/keyrings/charm.gpg] https://repo.charm.sh/apt/ * *" | sudo tee /etc/apt/sources.list.d/charm.list
sudo apt update && sudo apt install vhs
```

### Build and Run

1. Build the local package:
   ```bash
   npm run build
   ```
2. Run VHS against the tape:
   ```bash
   export EBB_QUICKSTART_TARBALL="$PWD/velella-ebb-0.2.1.tgz"
   vhs docs/demo/terminal.tape
   node dist/tools/quickstart-time.js recording --out docs/demo/terminal.svg
   ```
3. Verify that the output files (`docs/demo/terminal.svg` or `docs/demo/terminal.gif`) stay under 2 MB.
