/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_LISTS, DEMO_PLUGIN_CHECKS, DEMO_VARIABLES, demoSections } from '../../../dev-look/builders/demo-data';
import type { IRule, IRuleGroup } from '../builder.types';
import { conditionFields } from '../rule-fields';
import { conditionInWords, conditionLines, type IWordGroup } from '../rule-words';

const fields = conditionFields(DEMO_LISTS, DEMO_PLUGIN_CHECKS);
const rule = (field: string, operator: string, ...values: string[]): IRule => ({ kind: 'rule', id: field, field, operator, values });
const group = (mode: 'all' | 'any', ...items: IRuleGroup['items']): IRuleGroup => ({ kind: 'group', id: mode, mode, items });
const words = (root: IRuleGroup) => conditionInWords(root, fields, DEMO_VARIABLES);
const conditionOf = (name: string) => demoSections().find((section) => section.name === name)?.condition ?? group('all');

describe('a condition in words', () => {
    it('says that everybody sees the section when there is no rule', () => {
        expect(words(group('all'))).toBe('Everybody who may open this page sees this section.');
        expect(words(group('all', group('any')))).toBe('Everybody who may open this page sees this section.');
    });

    it('says the rules of pilot-note, the group in brackets', () => {
        expect(words(conditionOf('pilot-note'))).toBe('This section is shown when the user group is diary-pilot, the date is from 4 January 2027 and (the language is German (de-CH) or the language is English (en-GB)). Otherwise nobody sees it.');
    });

    it('says one rule without a list, also when it stands alone in a group', () => {
        const sentence = 'This section is shown when the platform is Web. Otherwise nobody sees it.';
        expect(words(group('all', rule('platform', '=', 'web')))).toBe(sentence);
        expect(words(group('all', group('any', rule('platform', '=', 'web')), group('any')))).toBe(sentence);
    });

    it('leaves a gap for a missing value', () => {
        expect(words(group('all', rule('user_group', 'in')))).toBe('This section is shown when the user group is one of …. Otherwise nobody sees it.');
        expect(words(group('all', rule('current_time', 'between', '', '22:00')))).toBe('This section is shown when the time is between … and 22:00. Otherwise nobody sees it.');
    });

    it('says both values of between, and a date with its time', () => {
        expect(words(group('any',
            rule('{{mood.mood_today}}', 'between', '4', '10'),
            rule('last_login', '>', '2027-01-04T09:00'),
        ))).toBe('This section is shown when Mood today is between 4 and 10 or the last login is after 4 January 2027, 09:00. Otherwise nobody sees it.');
    });

    it('names a variable by its label, also inside a text, and one that is empty without a value', () => {
        expect(words(group('all',
            rule('{{globals.greeting}}', '=', 'Hello {{system.user_name}}'),
            rule('{{mood.mood_today}}', 'null'),
        ))).toBe('This section is shown when Greeting is Hello User name and Mood today is empty. Otherwise nobody sees it.');
    });

    it('says how many rules use a variable that is not available', () => {
        expect(words(conditionOf('mood-message'))).toBe('This section is shown when the user group is diary-pilot, Mood today is at least 3, Mood today is at least Mood last week, Greeting is Hello User name and Sleep goal is 8. Otherwise nobody sees it. One rule uses a variable that is not available here.');
        expect(words(group('all',
            rule('{{diary.sleep_goal}}', '=', '{{diary.sleep_goal}}'),
            group('all', rule('{{mood.mood_today}}', '=', '{{diary.sleep_goal}}')),
        ))).toBe('This section is shown when Sleep goal is Sleep goal and Mood today is Sleep goal. Otherwise nobody sees it. 2 rules use a variable that is not available here.');
    });

    it('puts a group inside a group in brackets of its own', () => {
        expect(words(conditionOf('follow-up-invitation'))).toContain(' and 22:00, (the language is German (de-CH) or the language is English (en-GB) or (the language is French (fr-CH) and the platform is Web)), the page is not faq, ');
    });
});

describe('a condition as rows', () => {
    /** Rules as texts, groups as [mode, ...rows]. */
    type TRow = string | [string, ...TRow[]];
    const rowsOf = ({ mode, lines }: IWordGroup): TRow => [
        mode, ...lines.map((line) => ('parts' in line ? line.parts.map(({ text }) => text).join('') : rowsOf(line))),
    ];
    const rows = (root: IRuleGroup) => rowsOf(conditionLines(root, fields, DEMO_VARIABLES));
    const web = rule('platform', '=', 'web');
    const german = rule('language', '=', '1');

    it('keeps a group of another kind', () => {
        expect(rows(conditionOf('pilot-note'))).toEqual([
            'all', 'User group is diary-pilot', 'Current date is from 4 January 2027', ['any', 'Language is German (de-CH)', 'Language is English (en-GB)'],
        ]);
    });

    it('merges a group of the same kind and one with a single rule, and leaves out an empty one', () => {
        expect(rows(group('all', web, group('all', german, web), group('any', german), group('any')))).toEqual([
            'all', 'Platform is Web', 'Language is German (de-CH)', 'Platform is Web', 'Language is German (de-CH)',
        ]);
        expect(rows(group('all', group('any', web, german)))).toEqual(['any', 'Platform is Web', 'Language is German (de-CH)']);
    });

    it('says is for one value, is one of for several, and that a value is missing', () => {
        expect(rows(group('all',
            rule('user_group', 'in', 'staff'), rule('user_group', 'notIn', 'staff'), rule('user_group', 'in', 'a, b'), rule('user_group', 'in', ''),
        ))).toEqual(['all', 'User group is staff', 'User group is not staff', 'User group is one of a, b', 'User group is one of no value yet']);
    });

    it('knows which piece is a variable, also inside a text', () => {
        const { lines } = conditionLines(group('all', rule('{{globals.greeting}}', '=', 'Hello {{system.user_name}}')), fields, DEMO_VARIABLES);
        expect(lines).toEqual([{ parts: [
            { text: 'Greeting', kind: 'variable', token: 'globals.greeting', isKnown: true },
            { text: ' is', kind: 'plain' }, { text: ' ', kind: 'plain' }, { text: 'Hello ', kind: 'key' },
            { text: 'User name', kind: 'variable', token: 'system.user_name', isKnown: true },
        ] }]);
    });
});
