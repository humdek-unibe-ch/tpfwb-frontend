/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Notifications, notifications } from '@mantine/notifications';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DEMO_LISTS, DEMO_PLUGIN_CHECKS, DEMO_VARIABLES, demoSections } from '../../../dev-look/builders/demo-data';
import type { IRuleGroup } from '../builder.types';
import { ConditionBuilder, type IConditionBuilderProps } from '../ConditionBuilder';
import { conditionFields } from '../rule-fields';
import { button, choose, list } from './drive';

const FIELDS = conditionFields(DEMO_LISTS, DEMO_PLUGIN_CHECKS);
const EVERYBODY = 'Everybody who may open this page sees this section.';

const inWords = () => screen.getByRole('button', { name: /^In words/ }).closest('div')!;

function setUp(name: string, props: Partial<IConditionBuilderProps> = {}) {
  const section = demoSections().find((entry) => entry.name === name)!;
  const onSave = vi.fn<(root: IRuleGroup) => Promise<string | null>>(() => Promise.resolve(null));
  const onClosed = vi.fn();
  const onStayed = vi.fn();
  const builder = (own: Partial<IConditionBuilderProps> = {}) => (
    <>
      <Notifications />
      <ConditionBuilder
        sectionName={name}
        value={section.condition}
        isUnreadable={section.isUnreadable}
        fields={FIELDS}
        variables={DEMO_VARIABLES}
        lists="ready"
        isWordsOpen
        onWordsOpen={vi.fn()}
        onSave={onSave}
        onClosed={onClosed}
        onStayed={onStayed}
        {...props}
        {...own}
      />
    </>
  );
  const { rerender } = renderWithProviders(builder());
  return { onSave, onClosed, onStayed, change: (own: Partial<IConditionBuilderProps>) => rerender(builder(own)) };
}

const inDialog = async (name: string) => {
  const text = await screen.findByText('You changed the condition of pilot-note and did not save it.');
  return within(text.closest('section')!).getByRole('button', { name });
};
const removeFirst = () => userEvent.click(screen.getAllByRole('button', { name: 'Remove rule' })[0]);

afterEach(() => notifications.clean());

describe('ConditionBuilder', () => {
  it('limits an open section to one group: the quick start opens the list, Save sends the rule', async () => {
    const { onSave, onClosed } = setUp('info-text');
    expect(screen.getByRole('heading', { name: 'Condition of info-text' })).toBeInTheDocument();
    expect(screen.getByText(EVERYBODY)).toBeInTheDocument();
    expect(screen.queryByText('In words')).not.toBeInTheDocument();
    await userEvent.click(button('Only one group'));
    await userEvent.click(await screen.findByRole('option', { name: 'diary-pilot' }));
    expect(inWords()).toHaveTextContent('This section is shown when this is true:User group is diary-pilotOtherwise nobody sees it.');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await userEvent.click(button('Save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.lastCall![0].items).toEqual([expect.objectContaining({ field: 'user_group', operator: 'in', values: ['diary-pilot'] })]);
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('starts with a date from the calendar, or with a rule or a group', async () => {
    setUp('info-text');
    await userEvent.click(button('From a date'));
    expect(list('What is checked')).toHaveTextContent('Current date');
    expect(list('Comparison')).toHaveTextContent('is from');
    await waitFor(() => expect(document.querySelector('[data-dates-dropdown]')).toBeInTheDocument());
    await userEvent.click(button('Remove rule'));
    expect(screen.getByText(EVERYBODY)).toBeInTheDocument();
    await waitFor(() => expect(button('+ Rule')).toHaveFocus());
    await userEvent.click(button('+ Rule'));
    await waitFor(() => expect(list('What is checked')).toHaveFocus());
  });

  it('says the rules in words and follows a change', async () => {
    setUp('pilot-note');
    const rows = () => within(inWords()).getAllByRole('listitem').map((row) => row.textContent);
    const languages = ['At least one of these is true:Language is German (de-CH)Language is English (en-GB)', 'Language is German (de-CH)', 'Language is English (en-GB)'];
    expect(rows()).toEqual(['User group is diary-pilot', 'Current date is from 4 January 2027', ...languages]);
    await removeFirst();
    expect(rows()).toEqual(['Current date is from 4 January 2027', ...languages]);
  });

  it('folds the words with their title; closed it says how many rules there are', async () => {
    const onWordsOpen = vi.fn();
    const { change } = setUp('pilot-note', { onWordsOpen });
    expect(button('In words')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(button('In words'));
    expect(onWordsOpen).toHaveBeenCalledExactlyOnceWith(false);
    change({ isWordsOpen: false });
    expect(button(/^In words/)).toHaveTextContent('4 rules');
    expect(screen.getByText('Otherwise nobody sees it.')).not.toBeVisible();
  });

  it('saves no rule without a value: it is marked and gets the focus', async () => {
    const { onSave, onClosed, onStayed } = setUp('pilot-note');
    await choose(screen.getAllByRole('combobox', { name: 'What is checked' })[0], 'Platform');
    await userEvent.click(button('Save'));
    expect(onSave).toHaveBeenCalledTimes(0);
    expect(onClosed).not.toHaveBeenCalled();
    expect(onStayed).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Choose or enter a value.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('combobox', { name: 'Value' })[0]).toHaveFocus());
  });

  it('closes at once without a change, with Cancel, the cross and Save', async () => {
    const { onSave, onClosed } = setUp('pilot-note');
    await userEvent.click(button('Cancel'));
    await userEvent.click(button('Close'));
    await userEvent.click(button('Save'));
    expect(onClosed).toHaveBeenCalledTimes(3);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('asks before a change is lost: Stay stays, Discard closes', async () => {
    const { onSave, onClosed, onStayed } = setUp('pilot-note');
    await removeFirst();
    await userEvent.click(button('Cancel'));
    await userEvent.click(await inDialog('Stay'));
    expect(onStayed).toHaveBeenCalledTimes(1);
    expect(onClosed).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(/^You changed/)).not.toBeInTheDocument());
    await userEvent.click(button('Close'));
    await userEvent.click(await inDialog('Discard'));
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves from the question, or stays when a value is missing', async () => {
    const { onSave, onClosed, onStayed } = setUp('pilot-note');
    await choose(screen.getAllByRole('combobox', { name: 'What is checked' })[0], 'Platform');
    await userEvent.click(button('Cancel'));
    await userEvent.click(await inDialog('Save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onStayed).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText(/^You changed/)).not.toBeInTheDocument());
    await choose(screen.getAllByRole('combobox', { name: 'Value' })[0], 'Web');
    await userEvent.click(button('Cancel'));
    await userEvent.click(await inDialog('Save'));
    await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('closes on a request from outside, and asks first when something changed', async () => {
    const { onClosed, change } = setUp('pilot-note', { closeRequest: 0 });
    expect(onClosed).not.toHaveBeenCalled();
    change({ closeRequest: 1 });
    expect(onClosed).toHaveBeenCalledTimes(1);
    await removeFirst();
    change({ closeRequest: 2 });
    expect(await inDialog('Stay')).toBeInTheDocument();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('keeps everything typed after a refusal and says why', async () => {
    const { onClosed, onStayed } = setUp('pilot-note', { onSave: () => Promise.resolve('No right') });
    await removeFirst();
    await userEvent.click(button('Save'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No right');
    expect(onClosed).not.toHaveBeenCalled();
    expect(onStayed).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('group', { name: /^Rule/ })).toHaveLength(3);
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('offers no Save where nothing can be saved; while the lists load the rules are there', async () => {
    const { onClosed, change } = setUp('old-note');
    expect(screen.getByText('This condition cannot be shown as rules. It still works and stays as it is.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Rule' })).not.toBeInTheDocument();
    const value = demoSections()[2].condition;
    change({ isUnreadable: false, lists: 'failed', value });
    expect(screen.getByText('The lists could not be loaded. Close this and try again.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[1]);
    expect(onClosed).toHaveBeenCalledTimes(1);

    setUp('pilot-note', { lists: 'loading' });
    const [first] = screen.getAllByRole('combobox', { name: 'Value' });
    expect(first).toHaveTextContent('diary-pilot');
    await userEvent.click(first);
    expect(await screen.findByText('Loading …')).toBeInTheDocument();
  });
});
