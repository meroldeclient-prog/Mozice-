#!/bin/sh
set -eu

pnpm exec tsc --noEmit -p tsconfig.app.json
pnpm exec biome lint src --diagnostic-level=error
