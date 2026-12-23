/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';
import { PreviewModeProvider } from '../../app/components/contexts/PreviewModeContext';
import { LanguageContext, type ILanguageContextValue } from '../../app/components/contexts/language-context';

/**
 * A version and a comparison name fields and options in the visitor's language (D341), so an answer
 * read in one language is never shown in another.
 */
const api = vi.hoisted(() => ({ getVersion: vi.fn(), compare: vi.fn() }));
vi.mock('../../api/frontend/form-list.api', () => ({ FormListApi: api }));
vi.mock('../../api/frontend/form-submission.api', () => ({ FormSubmissionApi: {} }));
vi.mock('../useUserData', () => ({ useAuthUser: () => ({ user: { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' } }) }));

import { useFormListCompare, useFormListVersion } from '../useFormList';

const TARGET = { pageId: 11, sectionId: 21, recordId: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19' };

describe('the history of a record after a language switch', () => {
    it('never shows a version or a comparison that was read in the other language', async () => {
        const queryClient = createTestQueryClient();
        let language = 1;
        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                <LanguageContext.Provider value={{ currentLanguageId: language } as unknown as ILanguageContextValue}>
                    <PreviewModeProvider initialPreviewMode={false}>{children}</PreviewModeProvider>
                </LanguageContext.Provider>
            </QueryClientProvider>
        );
        api.getVersion.mockResolvedValue({ words: 'Hinweis' });
        api.compare.mockResolvedValue({ words: 'Hinweis' });
        const view = renderHook(() => ({ version: useFormListVersion(TARGET, 2), compare: useFormListCompare(TARGET, 1, 2) }), { wrapper });
        await waitFor(() => expect(view.result.current.version.data).toEqual({ words: 'Hinweis' }));
        await waitFor(() => expect(view.result.current.compare.data).toEqual({ words: 'Hinweis' }));

        api.getVersion.mockReturnValue(new Promise(() => undefined));
        api.compare.mockReturnValue(new Promise(() => undefined));
        language = 2;
        view.rerender();
        expect(view.result.current.version.data).toBeUndefined();
        expect(view.result.current.compare.data).toBeUndefined();
    });
});
