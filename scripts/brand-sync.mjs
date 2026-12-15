#!/usr/bin/env node
/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * brand-sync.mjs
 *
 * Copies the master brand icons from `@tpfwb/shared` into `public/brand/`.
 * Decision D297: one master in shared; clients sync with `npm run brand:sync`.
 *
 * Usage:
 *   node scripts/brand-sync.mjs          # write copies
 *   node scripts/brand-sync.mjs --check  # fail when a copy differs
 *
 * Exit codes:
 *   0 — wrote / up to date
 *   1 — check failed (copy differs or missing)
 */

import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const FILES = ['icon.svg', 'icon-negative.svg'];
const checkOnly = process.argv.includes('--check');

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const outDir = path.join(repoRoot, 'public', 'brand');

let failed = false;

for (const name of FILES) {
    const source = require.resolve(`@tpfwb/shared/brand/${name}`);
    const target = path.join(outDir, name);

    if (checkOnly) {
        if (!existsSync(target)) {
            console.error(
                `brand-sync: public/brand/${name} differs from @tpfwb/shared (run npm run brand:sync)`,
            );
            failed = true;
            continue;
        }
        const srcBuf = readFileSync(source);
        const dstBuf = readFileSync(target);
        if (!srcBuf.equals(dstBuf)) {
            console.error(
                `brand-sync: public/brand/${name} differs from @tpfwb/shared (run npm run brand:sync)`,
            );
            failed = true;
        }
        continue;
    }

    copyFileSync(source, target);
    console.log(`brand-sync: wrote public/brand/${name}`);
}

if (checkOnly) {
    if (failed) {
        process.exit(1);
    }
    console.log('brand-sync: up to date');
}

process.exit(0);
