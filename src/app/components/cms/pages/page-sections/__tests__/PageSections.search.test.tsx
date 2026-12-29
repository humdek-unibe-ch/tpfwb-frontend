/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../../../../../hooks/usePageDetails', () => ({
    usePageSections: () => ({ data: { sections: [] }, isLoading: false, isFetching: false, error: null, refetch: vi.fn() }),
    usePageFields: () => ({ data: undefined }),
}));
vi.mock('../../../../../../hooks/usePermissionChecks', () => ({ useCanViewMobilePreview: () => false }));
vi.mock('../../../../../../hooks/useStyleGroups', () => ({ useStyleGroups: () => ({ data: [] }) }));
vi.mock('../../../../../../hooks/useSectionOperations', () => ({ useSectionOperations: () => ({}) }));
// The list, the preview and the dialogs are not looked at here.
vi.mock('../SectionsList', () => ({ SectionsList: () => null }));
vi.mock('../SectionPreviewPane', () => ({ SectionPreviewPane: () => null }));
vi.mock('../add-section-modal/AddSectionModal', () => ({ AddSectionModal: () => null }));
vi.mock('../BulkRemoveModal', () => ({ BulkRemoveModal: () => null }));

import { PageSections } from '../PageSections';

describe('the section search', () => {
    it('says on pointing what it searches, and nothing while there is text', async () => {
        renderWithProviders(<PageSections pageId={1} pageName="home" />);
        const input = screen.getByRole('textbox', { name: 'Search sections' });

        await userEvent.hover(input);
        expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Search the sections of this page$/);

        await userEvent.type(input, 'hero');
        await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    });
});
