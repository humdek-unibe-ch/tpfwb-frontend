/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DEMO_TABLES, DEMO_VARIABLES, demoSections, newSource } from '../../../dev-look/builders/demo-data';
import type { IBuilderSource } from '../builder.types';
import { DataSourceBuilder, type IDataSourceBuilderProps } from '../DataSourceBuilder';
import { button, choose, list, rules } from './drive';

const sourcesOf = (name: string) => demoSections().find((section) => section.name === name)!.sources;

function setUp(name: string, props: Partial<IDataSourceBuilderProps> = {}) {
  const onSave = vi.fn<(sources: IBuilderSource[]) => Promise<string | null>>(() => Promise.resolve(null));
  const onClosed = vi.fn();
  renderWithProviders(
    <DataSourceBuilder
      sectionName={name}
      value={sourcesOf(name)}
      tables={DEMO_TABLES}
      variables={DEMO_VARIABLES}
      lists="ready"
      canReadData
      newSource={newSource}
      renderRecords={(source) => <div>{`Records of ${source.name}`}</div>}
      onSave={onSave}
      onClosed={onClosed}
      {...props}
    />,
  );
  return { onSave, onClosed, saved: () => onSave.mock.lastCall![0] };
}
const step = (name: string) => within(screen.getByRole('tablist', { name: 'Steps' })).getByRole('tab', { name: new RegExp(name) });
const tabs = () => within(screen.getByRole('tablist', { name: 'Data sources' })).getAllByRole('tab');
const openTab = () => tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent;
const nameField = () => screen.getByRole('textbox', { name: 'Name of this source' });

describe('DataSourceBuilder', () => {
  it('opens at step 1 of the first source, says what is set in every step and ends with the records', async () => {
    setUp('last-entry');
    expect(tabs().map((tab) => tab.textContent)).toEqual(['mood', 'weekly']);
    expect(openTab()).toBe('mood');
    expect(step('Which data')).toHaveAttribute('aria-selected', 'true');
    expect(step('Which data')).toHaveTextContent('Daily diary, all records');
    expect(step('Which records')).toHaveTextContent('2 rules, last week');
    expect(step('Fields')).toHaveTextContent('All fields');
    expect(nameField()).toHaveAttribute('readonly');
    for (const name of ['Which records', 'Fields', 'Which data']) {
      await userEvent.click(step(name));
      expect(screen.getByText('Records of mood')).toBeInTheDocument();
    }
  });

  it('moves between the steps with the arrow keys, and opens another tab at its step 1', async () => {
    setUp('last-entry');
    step('Which data').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(step('Fields')).toHaveFocus();
    expect(step('Fields')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(tabs()[1]);
    expect(step('Which data')).toHaveAttribute('aria-selected', 'true');
    expect(step('Which data')).toHaveTextContent('Weekly review, the last record');
    expect(screen.getByText('Records of weekly')).toBeInTheDocument();
  });

  it('starts with a first source where there is none; untouched it is not saved', async () => {
    const { onSave, onClosed } = setUp('info-text');
    expect(screen.getByText('No data source yet. This is the first one.')).toBeInTheDocument();
    expect(openTab()).toBe('New source');
    expect(screen.queryByRole('button', { name: /^Remove source/ })).not.toBeInTheDocument();
    expect(screen.getByText('Choose a form to see its first records here.')).toBeInTheDocument();
    await userEvent.click(button('Save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('saves the newest own answer as the first source', async () => {
    const { saved } = setUp('info-text');
    await userEvent.type(nameField(), 'mood');
    expect(openTab()).toBe('mood');
    await choose(list('Form or table'), 'Daily diary');
    await choose(list('Give me'), 'The last record');
    await userEvent.click(button('Save'));
    expect(saved()).toEqual([expect.objectContaining({ name: 'mood', table: 'diary-daily', give: 'last', isOwnOnly: true, limit: null, sort: [] })]);
  });

  it('sets 100 and the newest entry first when all records are chosen', async () => {
    setUp('info-text');
    await choose(list('Form or table'), 'Daily diary');
    await choose(list('Give me'), 'All records, as a list per field');
    await userEvent.click(step('Which records'));
    expect(button(/^Order and number/)).toHaveTextContent('Newest entry first, at most 100');
  });

  it('adds a source and removes one without a question; Cancel asks', async () => {
    const { onSave } = setUp('last-entry');
    await userEvent.click(button('+ Add source'));
    expect(openTab()).toBe('New source');
    await waitFor(() => expect(nameField()).toHaveFocus());
    await userEvent.click(button('Remove source New source'));
    expect(openTab()).toBe('weekly');
    await waitFor(() => expect(tabs()[1]).toHaveFocus());
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    await userEvent.click(button('Remove source weekly'));
    await userEvent.click(button('Cancel'));
    expect(await screen.findByText('You changed the data source of last-entry and did not save it.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves an empty list when the last source is removed: the first one stands there again, untouched', async () => {
    const { saved } = setUp('mood-list');
    await userEvent.click(button('Remove source mood'));
    expect(screen.getByText('No data source yet. This is the first one.')).toBeInTheDocument();
    await userEvent.click(button('Save'));
    expect(saved()).toEqual([]);
  });

  it('changes the order and the number', async () => {
    const { saved } = setUp('last-entry');
    await userEvent.click(step('Which records'));
    await userEvent.click(button(/^Order and number/));
    await userEvent.click(button('+ Sort field'));
    await userEvent.click(button('+ Sort field'));
    expect(screen.queryByRole('button', { name: '+ Sort field' })).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove sort field' })[2]);
    const second = screen.getByRole('group', { name: 'Sort field 2' });
    expect(list('Sort by', second)).toHaveTextContent('Mood today');
    await userEvent.click(within(second).getByRole('radio', { name: 'Lowest first' }));
    const limit = screen.getByRole('textbox', { name: 'At most' });
    await userEvent.clear(limit);
    await userEvent.type(limit, '20');
    expect(button(/^Order and number/)).toHaveTextContent('Newest entry first, then mood today, lowest first, at most 20');
    await userEvent.click(button('Save'));
    expect(saved()[0]).toMatchObject({ limit: 20, sort: [{ column: 'entry_date', direction: 'desc' }, { column: 'mood_today', direction: 'asc' }] });
  });

  it('chooses and renames fields; a saved variable is only read', async () => {
    const { saved } = setUp('mood-list');
    expect(step('Fields')).toHaveTextContent('2 fields, 1 renamed');
    await userEvent.click(step('Fields'));
    const first = screen.getByRole('group', { name: 'Field 1' });
    expect(within(first).getByRole('textbox', { name: 'Name of the variable' })).toHaveAttribute('readonly');
    expect(within(first).getByRole('textbox', { name: 'Text when there is no value' })).toHaveTextContent('No entry yet');
    await userEvent.click(button('+ Field'));
    const third = screen.getByRole('group', { name: 'Field 3' });
    await choose(list('Field', third), 'Place');
    await userEvent.type(within(third).getByRole('textbox', { name: 'Name of the variable' }), 'where');
    await userEvent.click(button('Remove name'));
    await userEvent.click(button('Save'));
    expect(saved()[0].fields[2]).toMatchObject({ field: 'place', variable: 'where', isVariableSaved: false });
    expect(saved()[0].renames).toEqual([]);
  });

  it('opens the tab and the step with the mistake, marks it there and gives it the focus', async () => {
    const [mood, weekly] = sourcesOf('last-entry');
    const rule = { ...mood.filter.items[0], id: 'blank', values: [''] } as IBuilderSource['filter']['items'][number];
    const { onSave } = setUp('last-entry', { value: [mood, { ...weekly, filter: { ...weekly.filter, items: [rule] } }] });
    await userEvent.click(button('Save'));
    expect(onSave).toHaveBeenCalledTimes(0);
    expect(openTab()).toBe('weekly');
    expect(step('Which records')).toHaveAttribute('aria-selected', 'true');
    expect(step('Which records')).toHaveTextContent('Something is missing here');
    expect(within(rules()[0]).getByText('Choose or enter a value.')).toBeInTheDocument();
    await waitFor(() => expect(within(rules()[0]).getByRole('textbox', { name: 'Value' })).toHaveFocus());
  });

  it('says every problem at its place, and nothing before Save', async () => {
    setUp('info-text');
    await userEvent.click(step('Fields'));
    await userEvent.click(screen.getByRole('radio', { name: 'Only chosen' }));
    expect(screen.queryByText(/^Choose at least one field/)).not.toBeInTheDocument();
    await userEvent.click(button('Save'));
    expect(step('Which data')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Give this source a name.')).toBeInTheDocument();
    expect(screen.getByText('Choose a form or table.')).toBeInTheDocument();
    await waitFor(() => expect(nameField()).toHaveFocus());
    await userEvent.click(step('Fields'));
    expect(screen.getByText('Choose at least one field, each with a name for its variable.')).toBeInTheDocument();
  });

  it('shows no record and offers no form without the right to read data; without the lists only Close is left', async () => {
    setUp('last-entry', { canReadData: false });
    expect(screen.getByText('You may not read collected data, so forms cannot be chosen.')).toBeInTheDocument();
    expect(screen.getByText('You may not read collected data, so no records are shown.')).toBeInTheDocument();
    expect(screen.queryByText('Records of mood')).not.toBeInTheDocument();
    expect(list('Form or table')).toHaveAttribute('aria-readonly', 'true');
    setUp('last-entry', { lists: 'failed' });
    expect(screen.getByText('The lists could not be loaded. Close this and try again.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  });
});
