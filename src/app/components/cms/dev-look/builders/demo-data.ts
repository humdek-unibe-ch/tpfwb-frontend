/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type {
    IBuilderSource, IBuilderTable, IChoice, IRule, IRuleGroup, IVariableChoice,
} from '../../shared/builders/builder.types';
import { emptyGroup, newId } from '../../shared/builders/rule-tree';

/** Made-up data of the builders demo. Ids are fixed, so the server and the browser draw the same. */

/** Now, for everything in the demo. */
export const DEMO_NOW = '2026-12-30T12:00';

export interface IDemoSection {
    id: number;
    name: string;
    style: string;
    condition: IRuleGroup;
    /** The condition cannot be shown as rules. */
    isUnreadable: boolean;
    sources: IBuilderSource[];
}

const sameWords = (words: string[]): IChoice[] => words.map((word) => ({ value: word, label: word }));

export const DEMO_LISTS: { groups: IChoice[]; languages: IChoice[]; platforms: IChoice[]; pages: IChoice[] } = {
    groups: sameWords(['diary-pilot', 'diary-control-without-reminders-and-without-the-weekly-mail', 'intervention', 'study-staff']),
    languages: [
        { value: '1', label: 'German (de-CH)' },
        { value: '2', label: 'English (en-GB)' },
        { value: '3', label: 'French (fr-CH)' },
    ],
    platforms: [{ value: 'web', label: 'Web' }, { value: 'mobile', label: 'Mobile' }],
    pages: sameWords(['contact', 'diary', 'diary-info', 'faq', 'home']),
};

export const DEMO_PLUGIN_CHECKS = [{ name: 'stats.sleep_score', description: 'Sleep score of the last seven days' }];

export const DEMO_VARIABLES: IVariableChoice[] = [
    { token: 'mood.mood_today', label: 'Mood today' },
    { token: 'weekly.mood_last_week', label: 'Mood last week' },
    { token: 'route.day', label: 'Day of the address' },
    { token: 'globals.greeting', label: 'Greeting' },
    { token: 'system.user_name', label: 'User name' },
];

const ENTRY_DATE = { value: 'entry_date', label: 'Entry date', type: 'datetime' };

/** What the server keeps with every record of every form. */
const AUTOMATIC = [
    ['record_id', 'Record ID'], ['user_code', 'User code'], ['id_users', 'User ID'], ['user_name', 'User name'], ['triggerType', 'Trigger type'],
].map(([value, label]) => ({ value, label, type: 'text', isAutomatic: true }));

export const DEMO_TABLES: IBuilderTable[] = [
    {
        name: 'diary-daily',
        label: 'Daily diary',
        fields: [
            ENTRY_DATE,
            { value: 'mood_today', label: 'Mood today', type: 'number' },
            { value: 'hours_of_sleep', label: 'Hours of sleep', type: 'number' },
            { value: 'note', label: 'Note', type: 'text' },
            { value: 'woke_up', label: 'Woke up at night', type: 'number' },
            { value: 'coffee_late', label: 'Coffee after 16:00', type: 'boolean' },
            { value: 'walk', label: 'Took a walk', type: 'boolean' },
            { value: 'place', label: 'Place', type: 'text' },
            ...AUTOMATIC,
        ],
    },
    {
        name: 'weekly-review',
        label: 'Weekly review',
        fields: [
            ENTRY_DATE,
            { value: 'mood_last_week', label: 'Mood last week', type: 'number' },
            { value: 'hours_outside', label: 'Hours outside', type: 'number' },
            ...AUTOMATIC,
        ],
    },
    {
        name: 'assessment-form',
        label: 'First assessment',
        fields: [
            ENTRY_DATE,
            ...Array.from({ length: 50 }, (_, index) => ({
                value: `question_${index + 1}`,
                label: index === 15 ? 'How often did you wake up during the night in the last four weeks' : `Question ${index + 1}`,
                type: 'text',
            })),
            ...AUTOMATIC,
        ],
    },
];

/** Builds rules with ids that start with `prefix`, always the same ones. */
function rulesOf(prefix: string) {
    let count = 0;
    const id = () => {
        count += 1;
        return `${prefix}-${count}`;
    };
    const rule = (field: string, operator: string, ...values: string[]): IRule => ({ kind: 'rule', id: id(), field, operator, values });
    const group = (mode: 'all' | 'any', ...items: Array<IRule | IRuleGroup>): IRuleGroup => ({ kind: 'group', id: id(), mode, items });
    return { rule, group };
}

function pilotNote(prefix: string): IRuleGroup {
    const { rule, group } = rulesOf(prefix);
    return group('all',
        rule('user_group', 'in', 'diary-pilot'),
        rule('current_date', '>=', '2027-01-04'),
        group('any', rule('language', '=', '1'), rule('language', '=', '2')));
}

function followUp(prefix: string): IRuleGroup {
    const { rule, group } = rulesOf(prefix);
    return group('all',
        rule('user_group', 'in', 'diary-pilot'),
        rule('user_group', 'notIn', 'diary-control-without-reminders-and-without-the-weekly-mail'),
        rule('current_date', '>=', '2027-01-04'),
        rule('current_date', '<=', '2027-03-28'),
        rule('current_time', 'between', '06:00', '22:00'),
        group('any',
            rule('language', '=', '1'),
            rule('language', '=', '2'),
            group('all', rule('language', '=', '3'), rule('platform', '=', 'web'))),
        rule('page_keyword', '!=', 'faq'),
        rule('last_login', '>', '2027-01-01T00:00'),
        group('any', rule('platform', '=', 'web'), rule('platform', '=', 'mobile')));
}

function moodMessage(prefix: string): IRuleGroup {
    const { rule, group } = rulesOf(prefix);
    return group('all',
        rule('user_group', 'in', 'diary-pilot'),
        rule('{{mood.mood_today}}', '>=', '3'),
        rule('{{mood.mood_today}}', '>=', '{{weekly.mood_last_week}}'),
        rule('{{globals.greeting}}', '=', 'Hello {{system.user_name}}'),
        rule('{{diary.sleep_goal}}', '=', '8'));
}

/** Everybody's daily diary of the last week, newest first, at most 100: what most sources of the page have in common. */
function diarySource(prefix: string, own: Partial<IBuilderSource>): IBuilderSource {
    return {
        id: `${prefix}-source`,
        name: 'mood',
        isNameSaved: true,
        table: 'diary-daily',
        give: 'all_as_array',
        isOwnOnly: false,
        filter: rulesOf(prefix).group('all'),
        timeRange: 'last_week',
        sort: [{ column: 'entry_date', direction: 'desc' }],
        limit: 100,
        isAllFields: true,
        fields: [],
        renames: [],
        ...own,
    };
}

function moodSource(prefix: string): IBuilderSource {
    const { rule, group } = rulesOf(prefix);
    return diarySource(prefix, { filter: group('all', rule('mood_today', 'gte', '3'), rule('note', 'not_empty')) });
}

function weeklySource(prefix: string): IBuilderSource {
    return diarySource(prefix, {
        name: 'weekly', table: 'weekly-review', give: 'last', isOwnOnly: true, timeRange: null, sort: [], limit: null,
    });
}

function walkSource(prefix: string): IBuilderSource {
    const { rule, group } = rulesOf(prefix);
    return diarySource(prefix, {
        filter: group('all',
            rule('mood_today', 'gte', '3'),
            rule('note', 'not_empty'),
            rule('hours_of_sleep', 'between', '4', '10'),
            rule('woke_up', 'lte', '3'),
            rule('coffee_late', 'eq', '0'),
            rule('walk', 'eq', '1'),
            group('any', rule('place', 'eq', 'Home'), rule('place', 'eq', 'Work'), rule('place', 'empty'))),
    });
}

function daySource(prefix: string): IBuilderSource {
    const { rule, group } = rulesOf(prefix);
    return diarySource(prefix, {
        name: 'day',
        give: 'JSON',
        filter: group('all',
            rule('entry_date', 'gte', '{{route.day}}'),
            rule('mood_today', 'gte', '{{weekly.mood_last_week}}')),
    });
}

function moodListSource(prefix: string): IBuilderSource {
    return diarySource(prefix, {
        give: 'JSON',
        isAllFields: false,
        fields: [
            { id: `${prefix}-field-1`, field: 'mood_today', variable: 'mood_today', isVariableSaved: true, emptyText: 'No entry yet' },
            { id: `${prefix}-field-2`, field: 'hours_of_sleep', variable: 'hours_of_sleep', isVariableSaved: true, emptyText: '' },
        ],
        renames: [{ id: `${prefix}-rename-1`, field: 'mood_today', name: 'mood' }],
    });
}

/** The sections of the made-up page `diary-info`, new objects with every call. */
export function demoSections(): IDemoSection[] {
    const section = (id: number, name: string, style: string, own: Partial<IDemoSection> = {}): IDemoSection => ({
        id, name, style, condition: rulesOf(`s${id}`).group('all'), isUnreadable: false, sources: [], ...own,
    });
    return [
        section(1, 'info-title', 'title'),
        section(2, 'info-text', 'text'),
        section(3, 'pilot-note', 'text', { condition: pilotNote('s3') }),
        section(4, 'last-entry', 'text', { sources: [moodSource('s4-mood'), weeklySource('s4-weekly')] }),
        section(5, 'info-links', 'container'),
        section(6, 'follow-up-invitation', 'text', { condition: followUp('s6') }),
        section(7, 'mood-message', 'text', { condition: moodMessage('s7'), sources: [moodSource('s7-mood')] }),
        section(8, 'walk-summary', 'text', { sources: [walkSource('s8-mood')] }),
        section(9, 'day-view', 'text', { sources: [daySource('s9-day')] }),
        section(10, 'mood-list', 'text', { sources: [moodListSource('s10-mood')] }),
        section(11, 'old-note', 'text', { isUnreadable: true }),
        section(12, 'info-contact', 'text'),
    ];
}

/** A source nobody has touched yet. */
export function newSource(): IBuilderSource {
    return {
        id: newId(),
        name: '',
        isNameSaved: false,
        table: '',
        give: 'first',
        isOwnOnly: true,
        filter: emptyGroup(),
        timeRange: null,
        sort: [],
        limit: null,
        isAllFields: true,
        fields: [],
        renames: [],
    };
}
