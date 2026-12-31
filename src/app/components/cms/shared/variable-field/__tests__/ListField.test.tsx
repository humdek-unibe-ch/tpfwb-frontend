/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ListField, type IListFieldProps } from '../ListField';
import { VARIABLES } from './variables';

const CHOICES = [
  { value: 'user_group', label: 'User group' },
  { value: 'language', label: 'Language' },
  { value: 'stats.sleep_score', label: 'stats.sleep_score', note: 'Sleep score of the last seven days' },
];
const TWO_VARIABLES = VARIABLES.slice(0, 2);

function setUp({ value: first = '', ...props }: Partial<Omit<IListFieldProps, 'onChange'>> = {}) {
  const onChange = vi.fn();
  function Parent() {
    const [value, setValue] = useState(first);
    const change = (next: string) => {
      onChange(next);
      setValue(next);
    };
    return <ListField label="What is checked" choices={CHOICES} {...props} value={value} onChange={change} />;
  }
  renderWithProviders(<Parent />);
  return { onChange, user: userEvent.setup(), field: () => screen.getByRole('combobox', { name: 'What is checked' }) };
}

const options = () => screen.queryAllByRole('option').map((option) => option.textContent);

describe('ListField', () => {
  it('opens and closes from the button, without a search for a short list', async () => {
    const onEsc = vi.fn();
    document.addEventListener('keydown', onEsc);
    const { user, field } = setUp({ value: 'language' });
    expect(field()).toHaveTextContent('Language');
    await user.click(field());
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(options()).toHaveLength(3);
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Language');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(options()).toEqual([]);
    expect(field()).toHaveFocus();
    expect(onEsc).not.toHaveBeenCalled();
    document.removeEventListener('keydown', onEsc);
  });

  it('searches in label, note and token', async () => {
    const { user, field } = setUp({ variables: TWO_VARIABLES });
    await user.click(field());
    expect(screen.getByText('Checks')).toBeInTheDocument();
    expect(screen.getByText('Variables')).toBeInTheDocument();
    const search = screen.getByRole('textbox', { name: 'Search options' });
    expect(search).toHaveFocus();
    await user.type(search, 'SLEEP');
    expect(options()).toEqual(['stats.sleep_scoreSleep score of the last seven days']);
    await user.clear(search);
    await user.type(search, 'weekly.');
    expect(options()).toEqual(['Mood last weekweekly.mood_last_week']);
    await user.clear(search);
    await user.type(search, 'xyz');
    expect(screen.getByText('Nothing found.')).toBeInTheDocument();
  });

  it('chooses with the keys alone, typing from the closed button', async () => {
    const { user, field, onChange } = setUp({ variables: TWO_VARIABLES });
    await user.tab();
    expect(field()).toHaveFocus();
    await user.keyboard('lang');
    expect(screen.getByRole('textbox', { name: 'Search options' })).toHaveValue('lang');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('language');
    expect(field()).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('user_group');
  });

  it('stores a chosen variable by its token and shows it as a block', async () => {
    const { user, field, onChange } = setUp({ variables: TWO_VARIABLES });
    await user.click(field());
    await user.click(screen.getByText('Mood today'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('{{mood.mood_today}}');
    expect(field()).toHaveTextContent('Mood today');
    expect(within(field()).getByTitle('mood.mood_today')).toHaveAttribute('data-known', 'true');
  });

  it('takes an own text where that is allowed', async () => {
    const { user, field, onChange } = setUp({ allowsOwn: true });
    await user.click(field());
    await user.keyboard('language');
    expect(screen.queryByText('Use "language"')).not.toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Search options' }));
    await user.keyboard('abc');
    expect(options()).toEqual(['Use "abc"']);
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('abc');
    expect(field()).toHaveTextContent('abc');
  });

  it('says that the list is loading and does not call a value missing meanwhile', async () => {
    const { user, field } = setUp({ value: 'mood_old', choices: [], isLoading: true, missingNote: 'not in the table' });
    expect(field().textContent).toBe('mood_old');
    await user.click(field());
    expect(screen.getByText('Loading …')).toBeInTheDocument();
    expect(options()).toEqual([]);
  });

  it('keeps a value that is in no list and says so', () => {
    const { field, onChange } = setUp({ value: 'mood_old', missingNote: 'not in the table' });
    expect(field().textContent).toBe('mood_old, not in the table');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps an unknown variable and says that it is not available', () => {
    const { field } = setUp({ value: '{{diary.sleep_goal}}', variables: TWO_VARIABLES });
    expect(within(field()).getByTitle('diary.sleep_goal')).toHaveAttribute('data-known', 'false');
    expect(field()).toHaveTextContent('Sleep goal');
    expect(field()).toHaveAccessibleDescription('This variable is not available here.');
  });
});
