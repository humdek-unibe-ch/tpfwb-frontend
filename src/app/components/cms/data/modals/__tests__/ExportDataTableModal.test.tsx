/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ExportDataTableModal } from '../ExportDataTableModal';

function setup(props: Partial<React.ComponentProps<typeof ExportDataTableModal>> = {}) {
    return renderWithProviders(
        <ExportDataTableModal
            opened
            onClose={vi.fn()}
            displayName="Survey"
            baseParams={{ exclude_deleted: true }}
            initialIncludeTest
            initialIncludeExcluded
            onExport={vi.fn()}
            {...props}
        />,
    );
}

describe('ExportDataTableModal', () => {
    it("starts with the screen's switches", () => {
        setup();
        expect(screen.getByRole('switch', { name: 'Include test participants' })).toBeChecked();
        expect(screen.getByRole('switch', { name: 'Include excluded records' })).toBeChecked();
        expect(screen.getByRole('switch', { name: /Leave out names/ })).not.toBeChecked();
    });

    it('says that the search is not applied', () => {
        setup({ searchText: 'mood' });
        expect(screen.getByText('Your search is not applied: the export holds all records of this table.')).toBeInTheDocument();
    });
});
