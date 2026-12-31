/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_TABLES, demoSections } from '../../../dev-look/builders/demo-data';
import { sameSource } from '../same-sources';
import { sourcesFromText, sourcesToText } from '../source-json';

const sources = demoSections().flatMap((section) => section.sources);
const paste = (text: string, taken: string[] = []) => sourcesFromText(text, taken, DEMO_TABLES);

describe('data sources as text', () => {
    it('come back as they were, each with rules, order and names, but with a name one can change', () => {
        for (const source of sources) {
            const pasted = paste(sourcesToText([source]));
            expect(pasted?.missingTables).toEqual([]);
            expect(pasted?.sources).toHaveLength(1);
            expect(sameSource(pasted!.sources[0], source), source.id).toBe(true);
            expect(pasted?.sources[0].isNameSaved).toBe(false);
        }
    });

    it('have the shape the server stores', () => {
        const [json] = JSON.parse(sourcesToText([sources.find((source) => source.id.startsWith('s8'))!])) as Array<Record<string, unknown>>;
        expect(json).toMatchObject({ scope: 'mood', table: 'diary-daily', retrieve: 'all_as_array', current_user: false, all_fields: true, limit: 100 });
        expect((json.filter as { children: unknown[] }).children.slice(0, 3)).toEqual([
            { column: 'mood_today', operator: 'gte', value: '3' }, { column: 'note', operator: 'not_empty' },
            { column: 'hours_of_sleep', operator: 'between', value: ['4', '10'] },
        ]);
    });

    it('get a free name when theirs is taken', () => {
        const text = sourcesToText([sources[0], sources[0]]);
        expect(paste(text, ['mood', 'mood_2'])?.sources.map((source) => source.name)).toEqual(['mood_3', 'mood_4']);
    });

    it('leave the form open when it is not here', () => {
        const pasted = paste(sourcesToText([{ ...sources[0], table: 'other-form' }]));
        expect(pasted?.missingTables).toEqual(['other-form']);
        expect(pasted?.sources[0].table).toBe('');
    });

    it('are not made from anything else', () => {
        for (const text of ['', 'nonsense', '[]', '{}', '3', 'null', '[{"scope":"mood"}]', '[{"scope":"mood","retrieve":"sum"}]']) {
            expect(paste(text), text).toBeNull();
        }
    });
});
