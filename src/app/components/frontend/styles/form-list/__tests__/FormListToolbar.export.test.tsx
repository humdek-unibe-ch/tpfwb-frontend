/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { MantineThemeProvider } from '@mantine/core';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();
import type { IFormListRow, IFormListState, IFormListUrlState } from '../../../../../../shared';
import { theme } from '../../../../../../../theme';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IDataViewStyle } from '../../../../../../types/common/styles.types';
import { normalizedOwnQuery, ownListQuery } from '../../../../../../utils/form-list.utils';
import { FormListApi } from '../../../../../../api/frontend/form-list.api';
import { FormListSsrProvider } from '../FormListSsrContext';
import FormListStyle from '../FormListStyle';
import { FormListToolbar } from '../FormListToolbar';

const lang = vi.hoisted(() => ({
    currentLanguageId: 2,
    languages: [
        { id: 2, locale: 'en', name: 'English' },
        { id: 3, locale: 'de', name: 'Deutsch' },
    ],
}));

vi.mock('next/navigation', async () => {
    const react = await import('react');
    const nav = { listeners: new Set<() => void>() };
    return {
        usePathname: () => '/events',
        useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
        useSearchParams: () => {
            const search = react.useSyncExternalStore(
                (notify) => {
                    nav.listeners.add(notify);
                    window.addEventListener('popstate', notify);
                    return () => {
                        nav.listeners.delete(notify);
                        window.removeEventListener('popstate', notify);
                    };
                },
                () => window.location.search,
                () => '',
            );
            return react.useMemo(() => new URLSearchParams(search), [search]);
        },
    };
});

vi.mock('next/link', async () => {
    const react = await import('react');
    return {
        default: react.forwardRef<HTMLAnchorElement, { href: string; children?: React.ReactNode }>(function Link({ href, children, ...rest }, ref) {
            return <a ref={ref} href={href} {...rest}>{children}</a>;
        }),
    };
});

vi.mock('../../../../../../hooks/useUserData', () => ({ useAuthUser: () => ({ user: { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' } }) }));
vi.mock('../../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => ({ id: 11, route_params: null }),
}));
vi.mock('../../../../contexts/LanguageContext', () => ({
    useLanguageContext: () => ({ currentLanguageId: lang.currentLanguageId, languages: lang.languages }),
}));

const api = vi.hoisted(() => ({
    getState: vi.fn(),
    exportHref: vi.fn((sectionId: number, request: { listQuery: string; languageId?: number | null; pageId: number }) => {
        const params = new URLSearchParams(request.listQuery);
        params.set('page_id', String(request.pageId));
        if (request.languageId) {
            params.set('language_id', String(request.languageId));
        }
        return `/api/lists/${sectionId}/export?${params.toString()}`;
    }),
}));

vi.mock('../../../../../../api/frontend/form-list.api', () => ({
    FormListApi: {
        getState: api.getState,
        exportHref: api.exportHref,
        runQuickAction: vi.fn(),
        getHistory: vi.fn(),
        getVersion: vi.fn(),
        compare: vi.fn(),
        restore: vi.fn(),
        fileHref: () => '/files',
        versionFileHref: () => '/files/version',
    },
}));

vi.mock('../../BasicStyle', () => ({
    default: function FakeBasicStyle({ style }: { style: { id: number; content?: { content?: string } } }) {
        return <div data-testid={`section-${style.id}`}>{style.content?.content}</div>;
    },
}));

const RECORD_1 = '4a3c9d2e-0e5b-4c8f-9a32-1d7e6b5f4c20';

function row(id: string, title: string): IFormListRow {
    return {
        record_id: id,
        entry_date: '2026-01-01 10:00:00',
        version: 1,
        values: { title },
        labels: {},
        is_own: true,
        can_update: false,
        can_delete: false,
        can_view_history: false,
        quick_actions: [],
        detail_url: null,
    };
}

function listState(overrides: Partial<IFormListState> = {}): IFormListState {
    return {
        list: {
            section_id: 21,
            page_id: 11,
            key: 'list',
            style: 'data-view',
            layout: 'table',
            view_mode: 'list',
            form_presentation: 'page',
            form_section_id: null,
            table_exists: true,
            labels: { empty: 'Nothing', search: 'Search', export: 'Export CSV' },
            row_css: '',
            has_template: false,
        },
        columns: [{ field: 'title', label: 'Title', format: 'text', sortable: true, searchable: true }],
        controls: [],
        state: { page: 1, page_size: 25, q: 'basel', sort: [], filters: {}, record: null, mode: null, query: {} },
        capabilities: { create: false, search: true, history: false, quick_actions: [], export: true, language_preview: true },
        rows: [row(RECORD_1, 'Seed title EN')],
        pagination: { page: 1, page_size: 25, total: 1, total_pages: 1 },
        selected: null,
        ...overrides,
    };
}

function dataViewStyle(): IDataViewStyle {
    return {
        id: 21,
        style_name: 'data-view',
        css: '',
        css_mobile: '',
        list_key: { content: 'list' },
        title: { content: 'Events' },
        children: [],
    } as unknown as IDataViewStyle;
}

afterEach(() => {
    cleanup();
});

describe('FormListToolbar export', () => {
    it('keeps search and filters', () => {
        const state = listState();
        const urlState: IFormListUrlState = {
            page: 1,
            q: 'basel',
            sort: [],
            filters: { city: 'bern' },
            record: null,
            mode: null,
        };
        const href = FormListApi.exportHref(21, {
            pageId: 11,
            languageId: 2,
            listQuery: 'list.q=basel&list.city=bern',
        });

        renderWithProviders(
            <MantineThemeProvider theme={theme}>
                <FormListToolbar
                    state={state}
                    urlState={urlState}
                    onChange={() => undefined}
                    addLabel="Add"
                    searchLabel="Search"
                    canCreate={false}
                    onAdd={() => undefined}
                    onExport={href}
                    previewLanguageId={2}
                    onPreviewLanguage={() => undefined}
                    previewLanguages={[
                        { value: '2', label: 'EN' },
                        { value: '3', label: 'DE' },
                    ]}
                />
            </MantineThemeProvider>,
        );

        const link = screen.getByRole('link', { name: 'Export CSV' });
        expect(link).toHaveAttribute('href', expect.stringContaining('/export'));
        expect(link.getAttribute('href')).toContain('list.q=basel');
        expect(link).toHaveAttribute('download');
    });
});

describe('FormListToolbar language preview', () => {
    beforeEach(() => {
        lang.currentLanguageId = 2;
        api.getState.mockReset();
        api.exportHref.mockClear();
        api.getState.mockImplementation((_sectionId: number, request: { languageId?: number | null }) => {
            if (request.languageId === 3) {
                return Promise.resolve(listState({
                    rows: [row(RECORD_1, 'Seed title DE')],
                    capabilities: { create: false, search: true, history: false, quick_actions: [], export: true, language_preview: true },
                }));
            }
            return Promise.resolve(listState());
        });
    });

    it('previews another language right after the page loaded', async () => {
        const seed = listState();
        window.history.replaceState(null, '', '/events?list.q=basel');

        renderWithProviders(
            <MantineThemeProvider theme={theme}>
                <FormListSsrProvider value={{
                    renderedAt: Date.now(),
                    languageId: 2,
                    seeds: [{
                        sectionId: 21,
                        query: normalizedOwnQuery('list.q=basel', 'list'),
                        state: seed,
                        error: null,
                    }],
                }}
                >
                    <FormListStyle style={dataViewStyle()} />
                </FormListSsrProvider>
            </MantineThemeProvider>,
        );

        expect(screen.getByText('Seed title EN')).toBeInTheDocument();
        expect(api.getState).not.toHaveBeenCalled();

        const select = screen.getByRole('combobox', { name: 'Content language' });
        await userEvent.click(select);
        const option = await screen.findByRole('option', { name: 'DE', hidden: true });
        await userEvent.click(option);

        await waitFor(() => expect(api.getState).toHaveBeenCalledTimes(1));
        expect(api.getState.mock.calls[0]?.[1]).toMatchObject({ languageId: 3 });
        expect(ownListQuery(window.location.search.slice(1), 'list')).toContain('list.q=basel');
        expect(await screen.findByText('Seed title DE')).toBeInTheDocument();
        expect(screen.queryByText('Seed title EN')).not.toBeInTheDocument();
        // The page language stays the visitor's; only the list request changed.
        expect(lang.currentLanguageId).toBe(2);
        expect(window.location.search).toContain('list.q=basel');
    });
});
