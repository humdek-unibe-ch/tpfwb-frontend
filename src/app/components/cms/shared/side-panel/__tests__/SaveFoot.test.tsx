/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { SaveFoot } from '../SaveFoot';

const names = () => screen.getAllByRole('button').map((button) => button.textContent);

describe('SaveFoot', () => {
  it('without a change it says nothing, and both buttons answer', async () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    renderWithProviders(<SaveFoot isChanged={false} onSave={onSave} onCancel={onCancel} />);
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(names()).toEqual(['Cancel', 'Save']);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(0);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('says that something changed, and shows that it saves', () => {
    renderWithProviders(<SaveFoot isChanged isSaving onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes');
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-loading', 'true');
  });

  it('leaves only Close when nothing can be saved', async () => {
    const onCancel = vi.fn();
    renderWithProviders(<SaveFoot isChanged canSave={false} onSave={vi.fn()} onCancel={onCancel} />);
    expect(names()).toEqual(['Close']);
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
