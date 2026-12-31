/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { act, createEvent, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TiptapEditorHTMLElement } from '@tiptap/core';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { VariableField, type IVariableFieldProps } from '../VariableField';
import { VARIABLES } from './variables';

type TProps = Partial<Omit<IVariableFieldProps, 'onChange'>>;

function setUp({ value: first = '', ...props }: TProps = {}) {
  const onChange = vi.fn();
  function Parent(own: TProps) {
    const [value, setValue] = useState(first);
    const change = (next: string) => {
      onChange(next);
      setValue(next);
    };
    return <VariableField label="Value" variables={VARIABLES} {...props} {...own} value={value} onChange={change} />;
  }
  const { rerender } = renderWithProviders(<Parent />);
  return { onChange, field: () => screen.getByRole('textbox', { name: 'Value' }), change: (own: TProps) => rerender(<Parent {...own} />) };
}

function editorOf(field: HTMLElement) {
  const { editor } = field as TiptapEditorHTMLElement;
  if (!editor) throw new Error('The editor is not ready');
  return editor;
}

/** jsdom does not write into an editable element: the letters go in as the browser would report them. */
function type(field: HTMLElement, text: string): void {
  const { view } = editorOf(field);
  act(() => {
    if (!view.hasFocus()) view.focus();
    fireEvent.focus(field);
    for (const letter of text) view.dispatch(view.state.tr.insertText(letter));
  });
}

function press(field: HTMLElement, key: string): void {
  act(() => {
    fireEvent.keyDown(field, { key, code: key });
  });
}

const options = () => screen.queryAllByRole('option').map((option) => option.firstChild?.textContent);
const markedOption = () => screen.getByRole('option', { selected: true }).firstChild?.textContent;

describe('VariableField', () => {
  it('opens the list at {{, follows every letter and puts in the marked variable without a blank', async () => {
    const { field, onChange } = setUp();
    type(field(), '{{');
    expect(await screen.findByText('5 variables')).toBeInTheDocument();
    type(field(), 'mo');
    expect(options()).toEqual(['Mood today', 'Mood last week']);
    expect(screen.getByText('2 variables')).toBeInTheDocument();
    type(field(), 'od l');
    expect(options()).toEqual(['Mood last week']);
    expect(screen.getByText('1 variable')).toBeInTheDocument();
    act(() => void editorOf(field()).commands.deleteRange({ from: 5, to: 9 }));
    expect(options()).toHaveLength(2);
    press(field(), 'Enter');
    expect(onChange).toHaveBeenLastCalledWith('{{mood.mood_today}}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(field()).toHaveTextContent('Mood today');
  });

  it('moves the mark with the arrow keys, round at both ends, and names it to a screen reader', async () => {
    const { field, onChange } = setUp();
    type(field(), '{{mo');
    await screen.findByRole('listbox');
    expect(markedOption()).toBe('Mood today');
    press(field(), 'ArrowDown');
    expect(markedOption()).toBe('Mood last week');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { selected: true }).id);
    expect(field()).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
    press(field(), 'ArrowDown');
    expect(markedOption()).toBe('Mood today');
    press(field(), 'ArrowUp');
    press(field(), 'Tab');
    expect(onChange).toHaveBeenLastCalledWith('{{weekly.mood_last_week}}');
  });

  it('chooses with a click', async () => {
    const { field, onChange } = setUp({ value: 'Hi ' });
    act(() => void editorOf(field()).commands.setTextSelection(4));
    type(field(), '{{');
    await userEvent.click(await screen.findByText('User name'));
    expect(onChange).toHaveBeenLastCalledWith('Hi {{system.user_name}}');
  });

  it('closes only the list with Esc; it stays closed until the next {{', async () => {
    const onEsc = vi.fn();
    document.addEventListener('keydown', onEsc);
    const { field } = setUp();
    type(field(), '{{mo');
    await screen.findByRole('listbox');
    press(field(), 'Escape');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onEsc).not.toHaveBeenCalled();
    type(field(), 'o');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    type(field(), ' {{');
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    press(field(), 'Escape');
    press(field(), 'Escape');
    expect(onEsc).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', onEsc);
  });

  it('removes a block with one Backspace and steps over it with one arrow key', () => {
    const { field, onChange } = setUp({ value: 'Hello {{system.user_name}}' });
    const editor = editorOf(field());
    act(() => void editor.commands.setTextSelection(8));
    press(field(), 'ArrowLeft');
    expect(editor.state.selection.from).toBe(7);
    press(field(), 'ArrowRight');
    expect(editor.state.selection.from).toBe(8);
    press(field(), 'Backspace');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Hello ');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('gives a loaded text back unchanged but for what is typed, also to a slow parent', () => {
    const { field, onChange } = setUp({ value: 'Hello {{system.user_name}}' });
    expect(onChange).not.toHaveBeenCalled();
    act(() => void editorOf(field()).commands.setTextSelection(8));
    type(field(), '!');
    expect(onChange).toHaveBeenLastCalledWith('Hello {{system.user_name}}!');

    // The parent answers late: an older value it was given must not take back what was typed since.
    const slow = (value: string) => <VariableField label="Slow" value={value} onChange={() => {}} variables={VARIABLES} />;
    const { rerender } = renderWithProviders(slow(''));
    const slowField = screen.getByRole('textbox', { name: 'Slow' });
    type(slowField, 'abc');
    rerender(slow('ab'));
    expect(slowField).toHaveTextContent('abc');
    rerender(slow('abc'));
    rerender(slow('from outside'));
    expect(slowField).toHaveTextContent('from outside');
  });

  it('pastes several lines as one, with their variables as blocks', () => {
    const { field, onChange } = setUp();
    const paste = createEvent.paste(field(), { clipboardData: { getData: () => 'one\r\ntwo {{route.day}}' } });
    act(() => void fireEvent(field(), paste));
    expect(onChange).toHaveBeenLastCalledWith('one two {{route.day}}');
    expect(field().querySelectorAll('p')).toHaveLength(1);
    expect(field()).toHaveTextContent('Day of the address');
    press(field(), 'Enter');
    expect(field().querySelectorAll('p')).toHaveLength(1);
  });

  it('can only be read when it says so, and be written in again afterwards', () => {
    const { field, change } = setUp({ value: 'mood', isReadOnly: true });
    expect(field()).toHaveAttribute('contenteditable', 'false');
    expect(field()).toHaveAttribute('aria-readonly', 'true');
    change({ isReadOnly: false });
    expect(field()).toHaveAttribute('contenteditable', 'true');
    expect(field()).not.toHaveAttribute('aria-readonly');
  });

  it('offers and names variables that come later', async () => {
    const { field, change, onChange } = setUp({ value: '{{mood.mood_today}}', variables: [] });
    expect(screen.getByText('This variable is not available here.')).toBeInTheDocument();
    change({ variables: VARIABLES });
    expect(screen.queryByText('This variable is not available here.')).not.toBeInTheDocument();
    expect(field().querySelector('[data-known="true"]')).toHaveTextContent('Mood today');
    expect(onChange).not.toHaveBeenCalled();
    act(() => void editorOf(field()).commands.setTextSelection(2));
    type(field(), '{{');
    expect(await screen.findByText('5 variables')).toBeInTheDocument();
  });

  it('shows what is wrong below the field and says it to a screen reader', () => {
    const { field } = setUp({ error: 'Choose or enter a value.' });
    expect(screen.getByText('Choose or enter a value.')).toBeInTheDocument();
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription('Choose or enter a value.');
  });

  it('keeps an unknown variable, marks it and says so, beside an error', () => {
    const { field, onChange } = setUp({ value: '{{diary.sleep_goal}}', error: 'Too long.' });
    const block = field().querySelector('[data-known="false"]');
    expect(block).toHaveTextContent('Sleep goal');
    expect(block).toHaveAttribute('title', 'diary.sleep_goal');
    expect(block?.querySelector('svg')).toBeInTheDocument();
    expect(field()).toHaveAccessibleDescription('This variable is not available here. Too long.');
    act(() => void editorOf(field()).commands.setTextSelection(2));
    type(field(), '?');
    expect(onChange).toHaveBeenLastCalledWith('{{diary.sleep_goal}}?');
  });

  it('shows the names in the first picture, before the editor is ready', async () => {
    const value = 'Hello {{system.user_name}} {{diary.sleep_goal}}';
    const html = renderToString(
      <MantineProvider>
        <VariableField label="Value" value={value} onChange={() => {}} variables={VARIABLES} />
      </MantineProvider>,
    );
    const page = document.createElement('div');
    page.innerHTML = html;
    const first = page.querySelector<HTMLElement>('[role="textbox"]');
    expect(first).toHaveTextContent('Hello User name Sleep goal');
    expect(first?.textContent).not.toContain('{{');
    const { field } = setUp({ value });
    await waitFor(() => expect(field()).toHaveAttribute('contenteditable', 'true'));
    expect(field().textContent).toBe(first?.textContent);
  });
});
