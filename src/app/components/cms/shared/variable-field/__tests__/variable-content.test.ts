/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { findVariables, hasUnknown, labelOf, toContent, toText } from '../variable-content';
import { VARIABLES } from './variables';

/** What stands in the one paragraph: text as it is, a variable by its label. */
function partsOf(value: string): string[] {
  const doc = toContent(value, VARIABLES);
  expect(doc.content).toHaveLength(1);
  return (doc.content?.[0].content ?? []).map((node) => node.text ?? `[${node.attrs?.label}]`);
}

function expectRoundTrip(value: string): void {
  expect(toText(toContent(value, VARIABLES))).toBe(value);
}

describe('text and variables', () => {
  it('keeps plain text as it is, blanks included', () => {
    expect(partsOf('  two  blanks ')).toEqual(['  two  blanks ']);
    expectRoundTrip('  two  blanks ');
  });

  it('turns a stored variable into a block with its label', () => {
    expect(toContent('{{mood.mood_today}}', VARIABLES).content?.[0].content).toEqual([
      { type: 'mention', attrs: { id: 'mood.mood_today', label: 'Mood today', isKnown: true } },
    ]);
    expectRoundTrip('{{mood.mood_today}}');
  });

  it('keeps a variable in the middle of a text at its place', () => {
    expect(partsOf('Hello {{system.user_name}}!')).toEqual(['Hello ', '[User name]', '!']);
    expectRoundTrip('Hello {{system.user_name}}!');
  });

  it('keeps two variables beside each other apart', () => {
    expect(partsOf('{{globals.greeting}}{{system.user_name}}')).toEqual(['[Greeting]', '[User name]']);
    expectRoundTrip('{{globals.greeting}}{{system.user_name}}');
  });

  it('names an unknown variable after its last part and keeps it', () => {
    expect(labelOf('diary.sleep_goal', VARIABLES)).toEqual({ label: 'Sleep goal', isKnown: false });
    expect(hasUnknown('Goal: {{diary.sleep_goal}}', VARIABLES)).toBe(true);
    expect(hasUnknown('Goal: {{mood.mood_today}}', VARIABLES)).toBe(false);
    expectRoundTrip('Goal: {{diary.sleep_goal}}');
  });

  it('leaves an open or empty {{ as text, also before a variable', () => {
    expect(partsOf('a {{mo')).toEqual(['a {{mo']);
    expect(partsOf('{{}}')).toEqual(['{{}}']);
    expect(partsOf('{{mo {{route.day}}')).toEqual(['{{mo ', '[Day of the address]']);
    for (const value of ['a {{mo', '{{}}', '{{mo {{route.day}}', '{{{route.day}}}']) expectRoundTrip(value);
  });

  it('gives an empty paragraph for no text', () => {
    expect(partsOf('')).toEqual([]);
    expectRoundTrip('');
  });

  it('finds variables by label and by token, whatever the capitals', () => {
    const tokens = (query: string) => findVariables(query, VARIABLES).map(({ token }) => token);
    expect(tokens('MO')).toEqual(['mood.mood_today', 'weekly.mood_last_week']);
    expect(tokens('mood l')).toEqual(['weekly.mood_last_week']);
    expect(tokens('route.')).toEqual(['route.day']);
    expect(tokens('')).toHaveLength(5);
    expect(tokens('xyz')).toEqual([]);
  });
});
