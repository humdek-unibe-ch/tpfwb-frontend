/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Release-manifest floor guard for TPF Workbench 0.1.0 (rebrand restart).
 * Registry pairing uses `supports.core` (not mobile package SemVer).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const manifest = JSON.parse(
    readFileSync(join(process.cwd(), 'release-manifest.json'), 'utf8'),
);
const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));

describe('release-manifest wave floors', () => {
    it('requires core >=0.1.0 for this frontend', () => {
        expect(manifest.kind).toBe('frontend');
        expect(manifest.supports.core).toBe('>=0.1.0 <0.2.0');
        expect(manifest.requiredApiVersion).toBe('0.1.0');
    });

    it('is released as 0.1.0', () => {
        expect(pkg.version).toBe('0.1.0');
    });

    it('pins @tpfwb/shared to one exact published version', () => {
        // The number is not fixed here: a later bump needs only package.json and the lockfile.
        const pinned = pkg.dependencies['@tpfwb/shared'] ?? pkg.devDependencies?.['@tpfwb/shared'];
        expect(pinned).toMatch(/^\d+\.\d+\.\d+$/);
    });

    it('names the same shared version in the lockfile as in package.json', () => {
        const lock = JSON.parse(readFileSync(join(process.cwd(), 'package-lock.json'), 'utf8'));
        expect(lock.packages[''].dependencies['@tpfwb/shared']).toBe(pkg.dependencies['@tpfwb/shared']);
        expect(lock.packages['node_modules/@tpfwb/shared'].version).toBe(pkg.dependencies['@tpfwb/shared']);
        expect(lock.packages['node_modules/@tpfwb/shared'].resolved).toBe(
            `https://registry.npmjs.org/@tpfwb/shared/-/shared-${pkg.dependencies['@tpfwb/shared']}.tgz`,
        );
    });

    it('rejects pairing below the declared core floor via semver', () => {
        // Avoid importing `semver` (no @types in this package); mirror the
        // wave's `>=X.Y.Z <0.2.0` range with version_compare-style checks.
        const range = manifest.supports.core as string;
        expect(range).toBe('>=0.1.0 <0.2.0');
        const floorOk = (v: string) => {
            const [maj, min, pat] = v.split('.').map(Number);
            const [fMaj, fMin, fPat] = [0, 1, 0];
            const [cMaj, cMin] = [0, 2];
            const geFloor =
                maj > fMaj ||
                (maj === fMaj && min > fMin) ||
                (maj === fMaj && min === fMin && pat >= fPat);
            const ltCap = maj < cMaj || (maj === cMaj && min < cMin);
            return geFloor && ltCap;
        };
        expect(floorOk('0.1.0')).toBe(true);
        expect(floorOk('0.0.9')).toBe(false);
        expect(floorOk('0.2.0')).toBe(false);
    });
});
