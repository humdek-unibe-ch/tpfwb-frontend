/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DEMO_LISTS, DEMO_PLUGIN_CHECKS, DEMO_TABLES, DEMO_VARIABLES, demoSections } from '../../../dev-look/builders/demo-data';
import type { IRule, IRuleGroup } from '../builder.types';
import { conditionFields, filterFields } from '../rule-fields';
import { emptyGroup } from '../rule-tree';
import { Rules, type IRulesProps } from '../RuleGroup';
import { button, choose, list, rules, type } from './drive';

const CONDITION = conditionFields(DEMO_LISTS, DEMO_PLUGIN_CHECKS);
const FILTER = filterFields(DEMO_TABLES[0]);
const conditionOf = (name: string) => demoSections().find((section) => section.name === name)!.condition;
const rule = (id: string, field: string, operator: string, ...values: string[]): IRule => ({ kind: 'rule', id, field, operator, values });
const group = (id: string, ...items: IRuleGroup['items']): IRuleGroup => ({ kind: 'group', id, mode: 'all', items });

function setUp(first: IRuleGroup, props: Partial<IRulesProps> = {}) {
  const onChange = vi.fn<(root: IRuleGroup) => void>();
  function Parent() {
    const [root, setRoot] = useState(first);
    const change = (next: IRuleGroup) => {
      onChange(next);
      setRoot(next);
    };
    return (
      <Rules
        fields={CONDITION}
        fieldVariables={DEMO_VARIABLES}
        valueVariables={DEMO_VARIABLES}
        lead="Show it when"
        markedIds={[]}
        {...props}
        root={root}
        onChange={change}
      />
    );
  }
  renderWithProviders(<Parent />);
  return { onChange, last: () => onChange.mock.lastCall![0] };
}
const asFilter = { fields: FILTER, fieldVariables: undefined, lead: 'Use records where', missingNote: 'not in the table' };

describe('Rules', () => {
  it('draws pilot-note: all before any in every group, Remove group only at the inner one', () => {
    setUp(conditionOf('pilot-note'));
    expect(screen.getByText('Show it when')).toBeInTheDocument();
    expect(screen.getAllByText('of these are true')).toHaveLength(2);
    const choices = screen.getAllByRole('radiogroup');
    expect(choices.map((choice) => within(choice).getAllByRole('radio').map((radio) => (radio as HTMLInputElement).value))).toEqual([['all', 'any'], ['all', 'any']]);
    expect(within(choices[0]).getByRole('radio', { name: 'all' })).toBeChecked();
    expect(within(choices[1]).getByRole('radio', { name: 'any' })).toBeChecked();
    expect(screen.getAllByRole('button', { name: 'Remove group' })).toHaveLength(1);
    expect(within(screen.getByRole('group', { name: 'Group 1' })).getByRole('button', { name: 'Remove group' })).toBeInTheDocument();
    expect(rules()).toHaveLength(4);
    expect(button('Value: 4 January 2027')).toHaveTextContent('4 January 2027');
  });

  it('adds a rule with the first field and gives it the focus', async () => {
    const { last } = setUp(emptyGroup());
    await userEvent.click(button('+ Rule'));
    expect(last().items).toEqual([expect.objectContaining({ field: 'user_group', operator: 'in', values: [] })]);
    await waitFor(() => expect(list('What is checked')).toHaveFocus());
  });

  it('adds a group in a group; the third level offers no other one', async () => {
    const { last } = setUp(emptyGroup());
    await userEvent.click(button('+ Group'));
    await waitFor(() => expect(button('+ Rule', screen.getByRole('group', { name: 'Group 1' }))).toHaveFocus());
    await userEvent.click(within(screen.getByRole('group', { name: 'Group 1' })).getByRole('button', { name: '+ Group' }));
    const [second] = last().items as IRuleGroup[];
    expect(second.items).toHaveLength(1);
    // The root and level 2 have one each, level 3 has none.
    expect(screen.getAllByRole('button', { name: '+ Rule' })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: '+ Group' })).toHaveLength(2);
  });

  it('removes a rule, then a group, and gives the focus to + Rule of the group around it', async () => {
    const { last } = setUp(conditionOf('pilot-note'));
    const inner = screen.getByRole('group', { name: 'Group 1' });
    await userEvent.click(within(inner).getAllByRole('button', { name: 'Remove rule' })[0]);
    expect((last().items[2] as IRuleGroup).items).toHaveLength(1);
    await waitFor(() => expect(button('+ Rule', inner)).toHaveFocus());
    await userEvent.click(button('Remove group'));
    expect(last().items).toHaveLength(2);
    await waitFor(() => expect(button('+ Rule')).toHaveFocus());
  });

  it('changes the field: the comparison stays for the same kind of value, the value starts anew', async () => {
    const { last } = setUp(group('g', rule('a', 'language', '!=', '1')));
    await choose(list('What is checked'), 'Platform');
    expect(last().items[0]).toEqual(rule('a', 'platform', '!='));
    await choose(list('What is checked'), 'Current date');
    expect(last().items[0]).toEqual(rule('a', 'current_date', '='));
  });

  it('checks a variable, from the list or typed by its name', async () => {
    const { last } = setUp(group('g', rule('a', 'language', '=', '1')));
    await choose(list('What is checked'), 'Mood today');
    expect(last().items[0]).toEqual(rule('a', '{{mood.mood_today}}', '='));
    await userEvent.click(list('What is checked'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Search options' }), 'diary.sleep_goal{Enter}');
    expect(last().items[0]).toMatchObject({ field: '{{diary.sleep_goal}}' });
    expect(screen.getByText('This variable is not available here.')).toBeInTheDocument();
  });

  it('changes the comparison: two fields for is between, none for is empty', async () => {
    const { last } = setUp(group('g', rule('a', '{{mood.mood_today}}', '=', '4')));
    await choose(list('Comparison'), 'is between');
    expect(last().items[0]).toMatchObject({ operator: 'between', values: ['4', ''] });
    expect(screen.getByText('and')).toBeInTheDocument();
    type(screen.getByRole('textbox', { name: 'To' }), '10');
    expect(last().items[0]).toMatchObject({ values: ['4', '10'] });
    await choose(list('Comparison'), 'is empty');
    expect(last().items[0]).toMatchObject({ operator: 'null', values: [] });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('changes all to any for one group only', async () => {
    const { last } = setUp(conditionOf('pilot-note'));
    await userEvent.click(within(screen.getAllByRole('radiogroup')[0]).getByRole('radio', { name: 'any' }));
    expect(last().mode).toBe('any');
    await userEvent.click(within(screen.getAllByRole('radiogroup')[1]).getByRole('radio', { name: 'all' }));
    expect(last()).toMatchObject({ mode: 'any', items: [{}, {}, { mode: 'all' }] });
  });

  it('stops at 15 rules and says so', async () => {
    setUp(group('g', ...Array.from({ length: 15 }, (_, index) => rule(`a${index}`, 'platform', '=', 'web'))));
    expect(button('+ Rule')).toBeDisabled();
    expect(button('+ Group')).toBeDisabled();
    expect(screen.getByText('At most 15 rules.')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove rule' })[0]);
    expect(button('+ Rule')).toBeEnabled();
    expect(screen.queryByText('At most 15 rules.')).not.toBeInTheDocument();
  });

  it('marks only the blank value of a marked rule, until it has one', async () => {
    setUp(group('g', rule('a', 'platform', '=', ''), rule('b', '{{mood.mood_today}}', 'between', '4', ''), rule('c', 'language', '=', '')), { markedIds: ['a', 'b'] });
    expect(screen.getAllByText('Choose or enter a value.')).toHaveLength(2);
    expect(screen.getByRole('textbox', { name: 'From' })).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('textbox', { name: 'To' })).toHaveAttribute('aria-invalid', 'true');
    await choose(list('Value', rules()[0]), 'Web');
    expect(screen.getAllByText('Choose or enter a value.')).toHaveLength(1);
  });

  it('takes a variable for a date of a filter, keeps a gone field, and offers no variable for a date of a condition', async () => {
    const { last } = setUp(group('g', rule('a', 'entry_date', 'gte', '2026-12-28'), rule('b', 'mood_old', 'gte', '3')), asFilter);
    expect(list('What is checked', rules()[1])).toHaveTextContent('mood_old, not in the table');
    expect(list('Comparison', rules()[1])).toHaveTextContent('is at least');
    await userEvent.click(button('Use a variable instead'));
    const text = await within(rules()[0]).findByRole('textbox', { name: 'Value' });
    type(within(rules()[0]).getByRole('textbox', { name: 'Value' }), '{{route.day}}');
    expect(last().items[0]).toMatchObject({ values: ['{{route.day}}'] });
    expect(text).toHaveTextContent('Day of the address');
    await userEvent.click(button('Choose a date instead'));
    expect(last().items[0]).toMatchObject({ values: [''] });
    await waitFor(() => expect(button('Value', rules()[0])).toHaveFocus());

    setUp(group('g', rule('d', 'current_date', '>=', '2027-01-04')));
    expect(screen.getAllByRole('button', { name: 'Use a variable instead' })).toHaveLength(1);
  });
});
