/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { RouteParameterField } from '../RouteParameterField';

describe('RouteParameterField', () => {
    it('offers the parts of the address', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        renderWithProviders(
            <RouteParameterField
                fieldId={1}
                value=""
                onChange={onChange}
                dataVariables={{ 'route.record_id': '7', 'system.now': 'x' }}
                disabled={false}
            />,
        );

        expect(screen.getByRole('combobox')).toBeInTheDocument();
        await user.click(screen.getByRole('combobox'));
        const option = await screen.findByRole('option', { name: 'record_id', hidden: true });
        expect(option).toBeInTheDocument();
        await user.click(option);
        expect(onChange).toHaveBeenCalledWith('record_id');
    });

    it('explains when there is none', () => {
        renderWithProviders(
            <RouteParameterField
                fieldId={2}
                value=""
                onChange={() => undefined}
                dataVariables={{ 'system.now': 'x' }}
                disabled={false}
            />,
        );

        expect(screen.getByText(/no changing part in its address yet/i)).toBeInTheDocument();
        expect(screen.getByText(/\/news\/\{record_id\}/)).toBeInTheDocument();
    });
});
