/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The inspector shows only the style facts the backend sends (`sectionEntity.json` style:
 * id, name, description, canHaveChildren). A style has no type, so no "TYPE ID" badge and
 * no "Type" cell may appear.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const rights = vi.hoisted(() => ({ denied: new Set<string>() }));

const en = { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',', isDefault: true };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../../../../../hooks/useSectionDetails', () => ({
    useSectionDetails: () => ({
        data: {
            section: {
                id: 238,
                name: 'qa-feedback-message',
                style: { id: 3, name: 'text-input', description: 'A text input', canHaveChildren: false },
            },
            fields: [],
        },
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../../hooks/usePreferences', () => ({
    useCmsPreferences: () => ({ data: undefined }),
}));
vi.mock('../../../../../../hooks/useSectionDataVariables', () => ({
    useSectionDataVariables: () => ({ data: {} }),
}));
vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [en], isLoading: false, defaultLanguage: en }),
}));
vi.mock('../../../../../../hooks/mutations', () => ({
    useUpdateSectionMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useDeleteSectionMutation: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('../../../../../../hooks/useSectionUtility', () => ({ useSectionPages: () => ({ data: [], isLoading: false }) }));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => !rights.denied.has(name) } }),
}));
vi.mock('../../../shared/field-components/form-list/useLiveFormListSource', () => ({
    useLiveFormListSource: () => undefined,
}));
vi.mock('../../page-rights/PageRightsContext', () => ({
    ReadOnlyFieldset: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    usePageEditRights: () => ({
        canUpdate: true,
        showsEdit: true,
        canDelete: true,
        canPublish: true,
        allowDelete: true,
        allowPublish: true,
        isKnown: true,
        lock: { phase: 'holding', holder: null, reason: null, watchOnly: false, isWorking: false, takeOver: async () => undefined, retry: async () => undefined },
    }),
}));

import { SectionInspector } from '../SectionInspector';

const LANGUAGES = [en];

describe('SectionInspector', () => {
    it('shows the style with the ID, and no style type the backend never sends', async () => {
        renderWithProviders(<SectionInspector pageId={12} sectionId={238} languages={LANGUAGES} language={en} onLanguage={vi.fn()} onDeleted={vi.fn()} />);

        expect(await screen.findByRole('heading', { level: 2, name: 'qa-feedback-message' })).toBeInTheDocument();
        expect(screen.getByText('text-input #238')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Information' }));
        expect(screen.getByRole('textbox', { name: 'Section name' })).toHaveValue('qa-feedback-message');
        expect(screen.getByText('A text input')).toBeVisible();
        expect(screen.queryByText(/Type/)).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'More for these settings' }));
        expect((await screen.findAllByRole('menuitem')).map((entry) => entry.textContent)).toEqual([
            'Export this section', 'Delete this section for good',
        ]);
    });

    it('offers no Export without admin.page.export, the right of its route (F691)', async () => {
        rights.denied.add('admin.page.export');
        renderWithProviders(<SectionInspector pageId={12} sectionId={238} languages={LANGUAGES} language={en} onLanguage={vi.fn()} onDeleted={vi.fn()} />);

        await userEvent.click(await screen.findByRole('button', { name: 'More for these settings' }));
        expect((await screen.findAllByRole('menuitem')).map((entry) => entry.textContent)).toEqual(['Delete this section for good']);
        rights.denied.clear();
    });

    it('marks a changed name as unsaved', async () => {
        renderWithProviders(<SectionInspector pageId={12} sectionId={238} languages={LANGUAGES} language={en} onLanguage={vi.fn()} onDeleted={vi.fn()} />);
        const search = await screen.findByRole('searchbox', { name: 'Search fields' });
        expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
        // The search opens the folded group.
        await userEvent.type(search, 'section name');
        await userEvent.type(screen.getByRole('textbox', { name: 'Section name' }), '-2');
        expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-variant', 'filled');
    });
});
