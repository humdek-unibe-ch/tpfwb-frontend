/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IRule, IRuleField, IRuleGroup, IVariableChoice, TValueKind } from './builder.types';
import { fieldOf, takesOf, variableLabel } from './rule-fields';

/** A piece of a rule in words: `key` = a value; `variable` = the name of a variable, with its token; `missing` = no value yet. */
export type IWordPart = { text: string; kind: 'plain' | 'key' | 'missing' } | { text: string; kind: 'variable'; token: string; isKnown: boolean };

export interface IWordGroup { mode: 'all' | 'any'; lines: Array<{ parts: IWordPart[] } | IWordGroup> }

/** Where the rules of one condition come from. */
interface IKnown { fields: IRuleField[]; variables: IVariableChoice[] }

const plain = (text: string): IWordPart => ({ text, kind: 'plain' });
const key = (text: string): IWordPart => ({ text, kind: 'key' });

const TOKENS = /\{\{([^{}]+)\}\}/g;
const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
];

/** `2027-01-04T09:00` → `4 January 2027, 09:00`; what is no date stays as it is. */
function dateWords(value: string): string {
    const parts = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(value);
    const month = MONTHS[Number(parts?.[2]) - 1];
    if (!parts || !month) return value;
    return `${Number(parts[3])} ${month} ${parts[1]}${parts[4] ? `, ${parts[4]}` : ''}`;
}

function valueWords(value: string, field: IRuleField | null): string {
    const text = value.trim();
    if (text === '') return '…';
    const choice = field?.choices?.find((entry) => entry.value === text);
    if (choice) return choice.label;
    const dated: TValueKind[] = ['date', 'datetime'];
    return field && dated.includes(field.valueKind) ? dateWords(text) : text;
}

/** A value with the variables in it as pieces of their own: `Hello {{system.user_name}}` → `Hello `, User name. */
function valueParts(value: string, field: IRuleField | null, variables: IVariableChoice[]): IWordPart[] {
    if (!value.includes('{{')) return [key(valueWords(value, field))];
    // Every second piece is what stood between the braces.
    return value.trim().split(TOKENS).flatMap((piece, index): IWordPart[] => {
        if (index % 2 === 0) return piece === '' ? [] : [key(piece)];
        const token = piece.trim();
        const { label, isKnown } = variableLabel(token, variables);
        return [{ text: label, kind: 'variable', token, isKnown }];
    });
}

/** `starts` = how the rule begins: `the user group` inside a sentence, `User group` on a line of its own. */
function rulePartsOf(rule: IRule, { fields, variables }: IKnown, starts: 'phrase' | 'label'): IWordPart[] {
    const field = fieldOf(fields, variables, rule.field);
    const operator = field?.operators.find((entry) => entry.value === rule.operator);
    const takes = operator?.takes ?? takesOf(rule.operator);
    const many = takes === 'many' ? (rule.values[0] ?? '').split(',').filter((value) => value.trim() !== '') : [];
    // "is one of" with one value is simply "is".
    const comparison = takes === 'many' && many.length === 1
        ? (rule.operator === 'in' ? 'is' : 'is not')
        : operator?.label ?? rule.operator;
    const checked = field?.[starts] ?? rule.field;
    const start = rule.field.includes('{{')
        ? [...valueParts(rule.field, null, variables), plain(` ${comparison}`)]
        : [plain(`${checked} ${comparison}`)];
    if (takes === 'none') return start;
    const word = (value: string): IWordPart[] => (value.trim() === ''
        ? [{ text: starts === 'phrase' ? '…' : 'no value yet', kind: 'missing' }]
        : valueParts(value, field, variables));
    if (many.length > 0) return [...start, plain(' '), ...many.flatMap((value, index) => (index === 0 ? word(value) : [plain(', '), ...word(value)]))];
    const [first = '', second = ''] = rule.values;
    return takes === 'two' ? [...start, plain(' '), ...word(first), plain(' and '), ...word(second)] : [...start, plain(' '), ...word(first)];
}

/** The words of each item; a group without a rule is left out. */
function partsOf(group: IRuleGroup, known: IKnown): string[] {
    return group.items.flatMap((item) => {
        if (item.kind === 'rule') return [rulePartsOf(item, known, 'phrase').map(({ text }) => text).join('')];
        const parts = partsOf(item, known);
        if (parts.length === 0) return [];
        const words = joined(parts, item.mode);
        return [parts.length > 1 ? `(${words})` : words];
    });
}

function joined(parts: string[], mode: 'all' | 'any'): string {
    if (mode === 'any') return parts.join(' or ');
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('');
}

/** A group with nothing in it, with one line, or of the same kind as the one around it says nothing of its own. */
function linesOf(group: IRuleGroup, known: IKnown): IWordGroup['lines'] {
    return group.items.flatMap((item): IWordGroup['lines'] => {
        if (item.kind === 'rule') return [{ parts: rulePartsOf(item, known, 'label') }];
        const lines = linesOf(item, known);
        return lines.length < 2 || item.mode === group.mode ? lines : [{ mode: item.mode, lines }];
    });
}

function countUnknown(group: IRuleGroup, variables: IVariableChoice[]): number {
    return group.items.reduce((count, item) => {
        if (item.kind === 'group') return count + countUnknown(item, variables);
        const tokens = [...[item.field, ...item.values].join(' ').matchAll(TOKENS)].map((match) => (match[1] ?? '').trim());
        return count + (tokens.some((token) => !variableLabel(token, variables).isKnown) ? 1 : 0);
    }, 0);
}

/** What a condition means, as lines inside groups. */
export function conditionLines(root: IRuleGroup, fields: IRuleField[], variables: IVariableChoice[]): IWordGroup {
    const lines = linesOf(root, { fields, variables });
    const [only] = lines;
    // One group and nothing beside it: its lines are the condition.
    return lines.length === 1 && only && 'mode' in only ? only : { mode: root.mode, lines };
}

/** Says how many rules use a variable that is not there; empty = none. */
export function unknownNote(root: IRuleGroup, variables: IVariableChoice[]): string {
    const unknown = countUnknown(root, variables);
    if (unknown === 0) return '';
    return unknown === 1 ? 'One rule uses a variable that is not available here.' : `${unknown} rules use a variable that is not available here.`;
}

export const EVERYBODY = 'Everybody who may open this page sees this section.';

/** A condition as one sentence, for the sign of a row. */
export function conditionInWords(root: IRuleGroup, fields: IRuleField[], variables: IVariableChoice[]): string {
    const parts = partsOf(root, { fields, variables });
    if (parts.length === 0) return EVERYBODY;
    const note = unknownNote(root, variables);
    return `This section is shown when ${joined(parts, root.mode)}. Otherwise nobody sees it.${note && ` ${note}`}`;
}
