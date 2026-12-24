/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PublishVersionModal } from './PublishVersionModal';

describe('PublishVersionModal', () => {
    it('names images without a description', async () => {
        const onPublish = vi.fn();
        const user = userEvent.setup();
        renderWithProviders(
            <PublishVersionModal
                opened
                onClose={vi.fn()}
                onPublish={onPublish}
                missingAlt={[
                    { section_id: 12, section_name: 'Hero', style: 'image' },
                    { section_id: 13, section_name: 'Team photo', style: 'image' },
                ]}
            />,
        );

        expect(screen.getByText('Hero')).toBeInTheDocument();
        expect(screen.getByText('Team photo')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Publish Version' }));
        expect(onPublish).toHaveBeenCalledTimes(1);
    });
});
