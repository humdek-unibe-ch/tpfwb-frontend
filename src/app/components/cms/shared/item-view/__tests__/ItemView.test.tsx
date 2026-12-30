/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Menu } from '@mantine/core';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ItemView } from '../ItemView';

const items = Array.from({ length: 14 }, (_, index) => `Group ${index + 1}`);

function View(props: Partial<Parameters<typeof ItemView>[0]> = {}) {
  return (
    <ItemView
      kind="User"
      icon={<span>icon</span>}
      name="Lena Brunner"
      facts={['Code 12', 'Last login never']}
      sections={[
        { title: 'Account', fields: [{ label: 'Email', value: 'lena@example.org' }] },
        { title: 'Groups', list: { items, emptyText: 'No groups' } },
      ]}
      onClose={vi.fn()}
      {...props}
    />
  );
}

describe('ItemView', () => {
  it('shows the name as heading and the facts', () => {
    renderWithProviders(<View />);
    expect(screen.getByRole('heading', { level: 2, name: 'Lena Brunner' })).toBeInTheDocument();
    expect(screen.getByText('Code 12 · Last login never')).toBeInTheDocument();
  });

  it('draws two actions', () => {
    renderWithProviders(
      <View
        actions={
          <>
            <Button>Edit</Button>
            <Button>Open timeline</Button>
          </>
        }
      />,
    );
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open timeline' })).toBeInTheDocument();
  });

  it('shows five of 14 list items and Show all 14', async () => {
    renderWithProviders(<View />);
    expect(screen.getByText('Group 1')).toBeInTheDocument();
    expect(screen.getByText('Group 5')).toBeInTheDocument();
    expect(screen.queryByText('Group 6')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all 14' }));
    expect(screen.getByText('Group 14')).toBeInTheDocument();
  });

  it('closes on Esc and returns focus to the given button', async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      const [button, setButton] = useState<HTMLButtonElement | null>(null);
      return (
        <>
          <button type="button" ref={setButton}>
            View Lena
          </button>
          {open && <View onClose={() => setOpen(false)} returnFocusTo={button} />}
        </>
      );
    }
    renderWithProviders(<Harness />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Lena' })).toHaveFocus();
  });

  it('does nothing on Esc while a modal is open', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <>
        <View onClose={onClose} />
        <div role="dialog" aria-modal="true" aria-label="Block user">
          Are you sure?
        </div>
      </>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 2, name: 'Lena Brunner' })).toBeInTheDocument();
  });

  it('testEscClosesTheMenuFirst', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <>
        <View onClose={onClose} />
        <Menu>
          <Menu.Target>
            <Button>Dots</Button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item>History</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dots' }));
    expect(await screen.findByRole('menuitem', { name: 'History' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'History' })).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('hides the scrollbar of the page while it is open and gives it back', () => {
    const root = document.documentElement;
    const { unmount } = renderWithProviders(<View />);
    expect(root.style.scrollbarWidth).toBe('none');
    unmount();
    expect(root.style.scrollbarWidth).not.toBe('none');
    expect(document.body.style.paddingRight).toBe('');
  });

  it('shows the name at once and no section value while loading', () => {
    renderWithProviders(<View isLoading />);
    expect(screen.getByRole('heading', { level: 2, name: 'Lena Brunner' })).toBeInTheDocument();
    expect(screen.queryByText('lena@example.org')).not.toBeInTheDocument();
  });
});
