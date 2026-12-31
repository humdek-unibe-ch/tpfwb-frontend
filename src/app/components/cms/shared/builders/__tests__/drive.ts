/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TiptapEditorHTMLElement } from '@tiptap/core';

/** How the tests of the builders use the fields. */

export const button = (name: string | RegExp, inside: HTMLElement = document.body) => within(inside).getByRole('button', { name });
export const list = (name: string, inside: HTMLElement = document.body) => within(inside).getByRole('combobox', { name });
export const rules = () => screen.getAllByRole('group', { name: /^Rule \d+$/ });

export async function choose(field: HTMLElement, option: string): Promise<void> {
  await userEvent.click(field);
  const entry = (await screen.findAllByRole('option')).find((element) => element.querySelector('span')?.firstChild?.textContent === option);
  if (!entry) throw new Error(`"${option}" is not in the list`);
  await userEvent.click(entry);
}

/** jsdom does not write into an editable element: the text goes in as the browser would report it. */
export function type(field: HTMLElement, text: string): void {
  const { editor } = field as TiptapEditorHTMLElement;
  if (!editor) throw new Error('The editor is not ready');
  act(() => {
    editor.view.focus();
    fireEvent.focus(field);
    editor.view.dispatch(editor.state.tr.insertText(text, editor.state.doc.content.size - 1));
  });
}
