/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { SidePanel, type ISidePanelProps } from '../SidePanel';

function Panel(props: Partial<ISidePanelProps>) {
  return (
    <SidePanel
      title="Condition of pilot-note"
      icon={<span>icon</span>}
      state={<span>Draft</span>}
      closeLabel="Close"
      onClose={vi.fn()}
      top={<p>Who sees this section?</p>}
      foot={<p>The foot</p>}
      {...props}
    >
      <p>The rules</p>
    </SidePanel>
  );
}

describe('SidePanel', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
  });

  it('title, icon and state stand in the bar', () => {
    renderWithProviders(<Panel />);
    const cross = screen.getByRole('button', { name: 'Close' });
    const bar = cross.parentElement;
    expect(bar).toContainElement(screen.getByRole('heading', { level: 2, name: 'Condition of pilot-note' }));
    expect(bar).toContainElement(screen.getByText('icon'));
    expect(bar).toContainElement(screen.getByText('Draft'));
    expect(bar?.lastElementChild).toBe(cross);
    expect(bar).not.toContainElement(screen.getByText('Who sees this section?'));
    const parts = Array.from(screen.getByRole('dialog', { name: 'Condition of pilot-note' }).children);
    expect(parts.map((part) => part.textContent)).toEqual([
      'iconCondition of pilot-noteDraft',
      'Who sees this section?',
      'The rules',
      'The foot',
    ]);
  });

  it('Esc closes the panel to read', async () => {
    const onClose = vi.fn();
    renderWithProviders(<Panel size="view" onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Esc does not close the panel to edit', async () => {
    const onClose = vi.fn();
    renderWithProviders(<Panel size="edit" onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(0);
  });

  it('Esc leaves the panel alone while a dialog lies on top', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <>
        <Panel size="view" onClose={onClose} />
        <div role="dialog" aria-modal="true" aria-label="Block user" />
      </>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(0);
  });

  it('the cross closes it', async () => {
    const onClose = vi.fn();
    renderWithProviders(<Panel size="edit" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('gives the page its scrollbar and its scrolling back', () => {
    const root = document.documentElement;
    root.style.scrollbarWidth = 'thin';
    const { unmount } = renderWithProviders(<Panel size="edit" />);
    expect(root.style.scrollbarWidth).toBe('none');
    expect(root.style.overflow).toBe('hidden');
    unmount();
    expect(root.style.scrollbarWidth).toBe('thin');
    expect(root.style.overflow).toBe('');
  });

  it('takes the focus when it opens and when its title changes', () => {
    const { rerender } = renderWithProviders(<Panel />);
    const panel = screen.getByRole('dialog');
    expect(panel).toHaveFocus();
    panel.blur();
    rerender(<Panel title="Condition of last-entry" />);
    expect(screen.getByRole('dialog', { name: 'Condition of last-entry' })).toHaveFocus();
  });
});
