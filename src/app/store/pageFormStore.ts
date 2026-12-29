/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { create } from 'zustand';
import { isSame, keepTyped } from './typedValues';
import { type IPageRouteItem } from '../../types/common/pages.type';

interface IPageFormState {
    keyword: string;
    url: string;
    headless: boolean;
    openAccess: boolean;
    pageAccessType: string;
    /** CMS-in-CMS organization axis (issue #30): `public` | `cms`. */
    surface: 'public' | 'cms';
    /** DB-driven public routes edited by the Routes panel (issue #30). */
    routes: IPageRouteItem[];
    fields: Record<string, Record<number, string>>;
    isInitialized: boolean;
}

type TPageValues = Omit<IPageFormState, 'isInitialized'>;

interface IPageFormStore extends IPageFormState {
    setKeyword: (keyword: string) => void;
    setUrl: (url: string) => void;
    setHeadless: (headless: boolean) => void;
    setOpenAccess: (openAccess: boolean) => void;
    setPageAccessType: (pageAccessType: string) => void;
    setSurface: (surface: 'public' | 'cms') => void;
    setRoutes: (routes: IPageRouteItem[]) => void;
    setContentField: (fieldName: string, languageId: number, value: string) => void;
    setFormValues: (values: TPageValues) => void;
    reset: () => void;

    /** The page `saved` belongs to; null = nothing loaded yet. */
    pageId: number | null;
    /** What the server holds. */
    saved: TPageValues | null;
    /** Takes the server's values. Of the same page, what was typed and not saved stays. */
    load: (pageId: number, values: TPageValues) => void;
    /** These values were saved; what was typed meanwhile stays unsaved. */
    markSaved: (values: TPageValues) => void;
    /** Back to what the server holds. */
    discard: () => void;
}

const defaultState: IPageFormState = {
    keyword: '',
    url: '',
    headless: false,
    openAccess: false,
    pageAccessType: '',
    surface: 'public',
    routes: [],
    fields: {},
    isInitialized: false
};

/** The values alone, without the actions. */
export function pageValues(state: TPageValues): TPageValues {
    const { keyword, url, headless, openAccess, pageAccessType, surface, routes, fields } = state;
    return { keyword, url, headless, openAccess, pageAccessType, surface, routes, fields };
}

/** Whether something is typed in the page settings that is not saved. */
export function isPageUnsaved(state: IPageFormStore): boolean {
    return state.saved !== null && !isSame(pageValues(state), state.saved);
}

export const usePageFormStore = create<IPageFormStore>((set) => ({
    ...defaultState,
    pageId: null,
    saved: null,

    setKeyword: (keyword: string) => set({ keyword }),

    setUrl: (url: string) => set({ url }),

    setHeadless: (headless: boolean) => set({ headless }),

    setOpenAccess: (openAccess: boolean) => set({ openAccess: openAccess }),

    setPageAccessType: (pageAccessType: string) => set({ pageAccessType }),

    setSurface: (surface: 'public' | 'cms') => set({ surface }),

    setRoutes: (routes: IPageRouteItem[]) => set({ routes }),

    setContentField: (fieldName: string, languageId: number, value: string) => set((state) => ({
        fields: {
            ...state.fields,
            [fieldName]: {
                ...(state.fields[fieldName] || {}),
                [languageId]: value
            }
        }
    })),

    setFormValues: (values: TPageValues) => set(() => ({
        ...values,
        isInitialized: true
    })),

    reset: () => set(() => ({ ...defaultState, pageId: null, saved: null })),

    load: (pageId, values) => set((state) => ({
        ...(state.saved && state.pageId === pageId ? keepTyped(values, pageValues(state), state.saved) : values),
        pageId,
        saved: values,
        isInitialized: true,
    })),

    markSaved: (values) => set({ saved: values }),

    discard: () => set((state) => state.saved ?? {}),
}));

export type { IPageFormState };
