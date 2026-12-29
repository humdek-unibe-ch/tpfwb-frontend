/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { TestUsersHint } from '../TestUsersHint';

describe('TestUsersHint', () => {
  it('draws nothing when none are hidden', () => {
    renderWithProviders(<TestUsersHint hidden={0} isNarrowed={false} onShow={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Show' })).not.toBeInTheDocument();
  });

  it('names one hidden test user', () => {
    renderWithProviders(<TestUsersHint hidden={1} isNarrowed={false} onShow={vi.fn()} />);
    expect(screen.getByText('1 test user hidden')).toBeInTheDocument();
  });

  it('names three hidden test users', () => {
    renderWithProviders(<TestUsersHint hidden={3} isNarrowed={false} onShow={vi.fn()} />);
    expect(screen.getByText('3 test users hidden')).toBeInTheDocument();
  });

  it('says one also matches a narrowed list', () => {
    renderWithProviders(<TestUsersHint hidden={1} isNarrowed onShow={vi.fn()} />);
    expect(screen.getByText('1 test user also matches')).toBeInTheDocument();
  });

  it('says three also match a narrowed list', () => {
    renderWithProviders(<TestUsersHint hidden={3} isNarrowed onShow={vi.fn()} />);
    expect(screen.getByText('3 test users also match')).toBeInTheDocument();
  });
});
