/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What the person typed and did not save stays when the draft is read again (live sync C8: after a write that was refused
 * as stale; D420: nothing typed is lost silently). What they did not touch follows the server.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSyncExternalStore } from 'react';
import { act } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const state = vi.hoisted(() => ({
    details: undefined as unknown,
    listeners: new Set<() => void>(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../../../../../hooks/useSectionDetails', () => ({
    // Subscribes like a query would, so a new answer re-renders the (memoised) inspector.
    useSectionDetails: () => ({
        data: useSyncExternalStore(
            (listener) => {
                state.listeners.add(listener);
                return () => state.listeners.delete(listener);
            },
            () => state.details,
        ),
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../../hooks/usePreferences', () => ({
    useCmsPreferences: () => ({ data: { default_language_id: 1 } }),
}));
vi.mock('../../../../../../hooks/useSectionDataVariables', () => ({
    useSectionDataVariables: () => ({ data: {} }),
}));
vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [{ id: 1, language: 'English', locale: 'en' }], isLoading: false }),
}));
vi.mock('../../../../../../hooks/mutations', () => ({
    useUpdateSectionMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useDeleteSectionMutation: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('../../../../../../hooks/useSectionUtility', () => ({ useSectionPages: () => ({ data: [], isLoading: false }) }));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: () => true } }),
}));
vi.mock('../../../shared/field-components/form-list/useLiveFormListSource', () => ({
    useLiveFormListSource: () => undefined,
}));
vi.mock('../SectionFieldPanels', () => ({ SectionFieldPanels: () => null }));
vi.mock('../../page-rights/PageRightsContext', () => ({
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
import { isSectionUnsaved, sectionValues, useSectionFormStore } from '../../../../../store/sectionFormStore';

const PAGE_ID = 12;
const LANGUAGES = [{ id: 1, language: 'English', locale: 'en', csvSeparator: ',', isDefault: true }];

function details(name: string) {
    return {
        section: {
            id: 5,
            name,
            style: { name: 'text', canHaveChildren: false },
        },
        fields: [],
    };
}

function renderInspector() {
    return renderWithProviders(<SectionInspector pageId={PAGE_ID} sectionId={5} languages={LANGUAGES} language={LANGUAGES[0]} onLanguage={vi.fn()} onDeleted={vi.fn()} />);
}

/** The server answers with other data: the draft was read again. */
function serverAnswers(data: unknown) {
    act(() => {
        state.details = data;
        state.listeners.forEach((listener) => listener());
    });
}

const form = () => useSectionFormStore.getState();

beforeEach(() => {
    form().reset();
    state.details = details('from-server-1');
});

describe('SectionInspector when the draft is read again', () => {
    it('follows the server while nothing is typed', () => {
        renderInspector();
        expect(form().sectionName).toBe('from-server-1');
        serverAnswers(details('from-server-2'));
        expect(form().sectionName).toBe('from-server-2');
    });

    it('keeps what the person typed, and still says it is unsaved', () => {
        renderInspector();
        act(() => form().setSectionName('typed-by-the-person'));
        serverAnswers(details('from-server-2'));
        expect(form().sectionName).toBe('typed-by-the-person');
        expect(form().saved?.sectionName).toBe('from-server-2');
        expect(isSectionUnsaved(form())).toBe(true);
    });

    it('follows the server again once the text was saved', () => {
        renderInspector();
        act(() => form().setSectionName('typed-by-the-person'));
        act(() => form().markSaved(sectionValues(form())));
        serverAnswers(details('changed-by-the-server'));
        expect(form().sectionName).toBe('changed-by-the-server');
    });
});
