/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The gate of the admin look (rule 12.7): one theme file sets every colour, font size, corner and shadow.
 *
 * 1. The redesigned files (`redesigned` in `src/config/admin-look-files.json`; a redesign round adds its own) set
 *    none of these themselves. Widths, heights and distances may be numbers.
 * 2. Blue is a state or a kind, never the accent: it stands only in the files of `blue_allowed`.
 * 3. A redesigned file builds no table, side panel or dialog of its own: it uses `AdminListTable`, `ItemView` or
 *    `ModalWrapper`. An exception stands in `own_parts_allowed` and needs the user's yes.
 *
 * `src/app/components/cms/admin-shell/theme/` is the one place where the values stand.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import lookFiles from '../../../../config/admin-look-files.json';

interface IRule {
    pattern: RegExp;
    use: string;
}

const THEME_DIR = 'src/app/components/cms/admin-shell/theme/';

const COLOUR = 'a colour variable of the theme (--admin-*, --mantine-color-*)';
const VALUE_RULES: IRule[] = [
    { pattern: /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3})\b/i, use: COLOUR },
    { pattern: /\b(?:rgba?|hsla?)\(/i, use: COLOUR },
    { pattern: /font-size:\s*[\d.]/, use: 'var(--mantine-font-size-xs | sm | lg | xl)' },
    { pattern: /border(?:-[a-z]+)*-radius:[^;]*(?<![\w.-])(?!50%)\d*\.?\d*[1-9]\d*(?:px|r?em|%)/, use: 'var(--mantine-radius-default)' },
    { pattern: /box-shadow:\s*(?!none|var\()\S/, use: 'none, or a shadow variable of the theme' },
];
const TSX_RULES: IRule[] = [
    { pattern: /\bfz=\{[\d.]+\}/, use: 'size="xs" | "sm" | "lg" | "xl"' },
    { pattern: /\bradius=\{[\d.]+\}/, use: 'no radius: the theme sets the corner' },
];
const BLUE_RULE: IRule = {
    pattern: /color="blue"|mantine-color-blue/,
    use: 'no color, "accent" or --admin-accent-text; a real state or kind: add the file to blue_allowed',
};

const OWN_PARTS: Record<string, string> = {
    Table: 'AdminListTable',
    AdminDataTable: 'AdminListTable',
    table: 'AdminListTable',
    Drawer: 'ItemView',
    Modal: 'ModalWrapper',
    Dialog: 'ModalWrapper',
    dialog: 'ModalWrapper',
};

const MANTINE_IMPORT = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]@mantine\/core['"]/g;

function filesOf(patterns: string[]): string[] {
    return globSync(patterns)
        .map((file) => file.replaceAll('\\', '/'))
        .filter((file) => /\.(?:tsx?|css)$/.test(file) && !file.includes('/__tests__/'))
        .filter((file) => !file.startsWith(THEME_DIR))
        .sort();
}

/** The source with its comments blanked, so line numbers stay right. */
function codeLines(file: string): string[] {
    return readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
        .replace(/(^|\s)\/\/.*$/gm, '$1')
        .split('\n');
}

function breaksIn(file: string, rules: IRule[]): string[] {
    return codeLines(file).flatMap((line, index) =>
        rules.filter(({ pattern }) => pattern.test(line)).map(({ use }) => `${file}:${index + 1} ${line.trim()} -> use ${use}`),
    );
}

function ownPartsIn(source: string): string[] {
    const found = new Set<string>();
    for (const [, names] of source.matchAll(MANTINE_IMPORT)) {
        for (const entry of names.split(',')) {
            const name = entry.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0];
            if (['Table', 'Drawer', 'Modal', 'Dialog'].includes(name)) found.add(name);
        }
    }
    if (/<AdminDataTable\b/.test(source)) found.add('AdminDataTable');
    for (const tag of ['table', 'dialog']) {
        if (new RegExp(`<${tag}[\\s>]`).test(source)) found.add(tag);
    }
    return [...found].sort();
}

describe('the admin look', () => {
    it('lets a redesigned file set no colour, font size, corner or shadow of its own', () => {
        const files = filesOf(lookFiles.redesigned);
        expect(files.length).toBeGreaterThan(0);
        const breaks = files.flatMap((file) =>
            breaksIn(file, file.endsWith('.css') ? VALUE_RULES : [...VALUE_RULES, ...TSX_RULES]),
        );
        expect(breaks, breaks.join('\n')).toEqual([]);
    });

    it('keeps blue for states and kinds', () => {
        const allowed = new Set(lookFiles.blue_allowed);
        const files = filesOf(['src/app/components/cms/**/*']);
        const breaks = files.filter((file) => !allowed.has(file)).flatMap((file) => breaksIn(file, [BLUE_RULE]));
        // A file that no longer has blue leaves the list, so blue cannot come back unseen.
        const unused = lookFiles.blue_allowed
            .filter((file) => !files.includes(file) || breaksIn(file, [BLUE_RULE]).length === 0)
            .map((file) => `${file} has no blue any more -> take it out of blue_allowed`);
        expect([...breaks, ...unused], [...breaks, ...unused].join('\n')).toEqual([]);
    });

    it('finds an own table, side panel or dialog', () => {
        expect(ownPartsIn(`import { Button, Table } from '@mantine/core';`)).toEqual(['Table']);
        expect(
            ownPartsIn(`import {
 Drawer as Side,
 Modal
} from '@mantine/core';`),
        ).toEqual(['Drawer', 'Modal']);
        expect(ownPartsIn(`<AdminDataTable rows={rows} />`)).toEqual(['AdminDataTable']);
        expect(ownPartsIn(`<table className="x">`)).toEqual(['table']);
    });

    it('leaves shared parts and other imports alone', () => {
        expect(ownPartsIn(`import { TableOfContents } from '@mantine/core';`)).toEqual([]);
        expect(ownPartsIn(`import { AdminListTable } from '../../shared/admin-table';`)).toEqual([]);
        expect(ownPartsIn(`<ItemView kind="User" />`)).toEqual([]);
    });

    it('lets a redesigned file build no table, side panel or dialog of its own', () => {
        const files = filesOf(lookFiles.redesigned).filter((file) => /\.tsx?$/.test(file));
        const allowed: Record<string, string[]> = lookFiles.own_parts_allowed;
        const breaks = files.flatMap((file) => {
            const skip = new Set(allowed[file] ?? []);
            return ownPartsIn(codeLines(file).join('\n'))
                .filter((name) => !skip.has(name))
                .map((name) => `${file} uses ${name} -> use ${OWN_PARTS[name]}`);
        });
        const unused = Object.entries(allowed).flatMap(([file, names]) => {
            const used = files.includes(file) ? ownPartsIn(codeLines(file).join('\n')) : [];
            return names
                .filter((name) => !used.includes(name))
                .map((name) => `${file} no longer uses ${name} -> take it out of own_parts_allowed`);
        });
        expect([...breaks, ...unused], [...breaks, ...unused].join('\n')).toEqual([]);
    });
});
