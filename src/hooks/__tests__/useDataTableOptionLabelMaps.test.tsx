/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test-utils/renderWithProviders';
import type { ILanguage } from '../../types/responses/admin/languages.types';

const state = vi.hoisted(() => ({ held: new Set<string>(), getSectionPages: vi.fn(), exportSection: vi.fn() }));

vi.mock('../useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => state.held.has(name) } }),
}));
vi.mock('../../api/admin/section.api', () => ({
    AdminSectionApi: { getSectionPages: state.getSectionPages },
    exportSection: state.exportSection,
}));

import { useDataTableOptionLabelMaps } from '../useDataTableOptionLabelMaps';

const languages = [{ id: 1, locale: 'en-GB', language: 'English', isDefault: true }] as ILanguage[];

function Probe() {
    const query = useDataTableOptionLabelMaps('303', 1, languages);
    return <p>{query.fetchStatus}</p>;
}

describe('useDataTableOptionLabelMaps (F691)', () => {
    beforeEach(() => {
        state.held.clear();
        state.getSectionPages.mockReset().mockResolvedValue([{ id: 7 }]);
        state.exportSection.mockReset().mockResolvedValue({ data: { sectionsData: { sections: [] } } });
    });

    it('asks for nothing without admin.page.export: the cells show the stored codes', () => {
        renderWithProviders(<Probe />);
        expect(screen.getByText('idle')).toBeInTheDocument();
        expect(state.getSectionPages).not.toHaveBeenCalled();
        expect(state.exportSection).not.toHaveBeenCalled();
    });

    it('reads the labels through the export of the owner section with the right', async () => {
        state.held.add('admin.page.export');
        renderWithProviders(<Probe />);
        await waitFor(() => expect(state.exportSection).toHaveBeenCalledWith(7, 303));
    });
});
