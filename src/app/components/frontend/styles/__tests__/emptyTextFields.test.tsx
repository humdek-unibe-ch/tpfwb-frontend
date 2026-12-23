/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ComponentProps, FC } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

/**
 * Styles have no English text defaults: a text field an editor left empty arrives as `null` and the
 * component draws the system text of the visitor's language. `t` returns the key here, so a word that
 * is typed in a component, or a field that stays blank, fails.
 */
const stable = vi.hoisted(() => ({
    t: (key: string) => key,
    page: { id: 1, route_params: { token: 'tok' } },
    validation: { data: { data: { token_valid: true } }, isLoading: false, error: null },
}));
vi.mock('../../../../../hooks/useSystemText', () => ({ useSystemText: () => stable.t }));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
    usePathname: () => '/',
}));
vi.mock('../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => stable.page,
}));
vi.mock('../../../../../hooks/mutations/useValidationMutations', () => ({
    useTokenValidation: () => stable.validation,
    useValidateTokenMutation: () => ({ mutateAsync: vi.fn() }),
    useCompleteValidationMutation: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('../../../../../hooks/useTwoFactorAuth', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useTwoFactorAuth: () => ({
        code: ['', '', '', '', '', ''], timer: 60, isLoading: false, errorMessage: null, inputsRef: { current: [] },
        handleInputChange: vi.fn(), handleKeyDown: vi.fn(), handlePaste: vi.fn(), submitCode: vi.fn(), goToLogin: vi.fn(),
    }),
}));

import FormStyle from '../FormStyle';
import TwoFactorAuthStyle from '../TwoFactorAuthStyle';
import ValidateStyle from '../ValidateStyle';
import VersionStyle from '../VersionStyle';

const EMPTY = { content: null };

function draw<P extends { style: unknown }>(Component: FC<P>, style: Record<string, unknown>) {
    const Any = Component as unknown as FC<Record<string, unknown>>;
    return renderWithProviders(<Any style={{ id: 1, ...style }} styleProps={{}} cssClass="" />);
}

describe('a text field the editor left empty', () => {
    it('gives the save button of a new record its system text', () => {
        draw<ComponentProps<typeof FormStyle>>(FormStyle, { style_name: 'form-record', btn_save_label: EMPTY, btn_update_label: EMPTY, children: [] });
        expect(screen.getByRole('button', { name: 'web.form_style.save' })).toBeInTheDocument();
        // The button stays: without a label it must not disappear.
        expect(screen.getByRole('button', { name: 'web.form_style.cancel' })).toBeInTheDocument();
    });

    it('names the update button by its own text, not by the text of the save button', () => {
        draw<ComponentProps<typeof FormStyle>>(FormStyle, {
            style_name: 'form-record', btn_save_label: EMPTY, btn_update_label: EMPTY,
            section_data: [{ record_id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19', id_languages: 1, _version: 1, name: 'Ada' }],
            children: [{ id: 2, style_name: 'text-input', name: { content: 'name' }, label: { content: 'Name' } }],
        });
        expect(screen.getByRole('button', { name: 'web.form_style.update' })).toBeInTheDocument();
    });

    it('draws the code page from system texts', () => {
        draw<ComponentProps<typeof TwoFactorAuthStyle>>(TwoFactorAuthStyle, { style_name: 'two-factor-auth', title: EMPTY, text_md: EMPTY, label_submit: EMPTY });
        expect(screen.getByRole('heading', { name: 'web.login_style.two_factor_title' })).toBeInTheDocument();
        expect(screen.getByText('web.two_factor_auth.text')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'web.two_factor_auth.verify' })).toBeInTheDocument();
    });

    it('draws the activation page from system texts', () => {
        draw<ComponentProps<typeof ValidateStyle>>(ValidateStyle, { style_name: 'validate', title: EMPTY, subtitle: EMPTY, name_placeholder: EMPTY, pw_placeholder: EMPTY });
        expect(screen.getByText('web.validate.title')).toBeInTheDocument();
        expect(screen.getByText('web.validate.subtitle')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('web.validate.name_placeholder')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('web.validate.password_placeholder')).toBeInTheDocument();
    });

    it('draws the about card from system texts', () => {
        draw<ComponentProps<typeof VersionStyle>>(VersionStyle, {
            style_name: 'version', title: EMPTY, label_frameworks: EMPTY, label_filter: EMPTY,
            about: { detail: false, product: { name: 'TPF Workbench', version: '0.1.0' }, frameworks: [{ name: 'PHP', version: null, license: null }], plugins: [], libraries: [] },
        });
        expect(screen.getByRole('heading', { name: 'web.version.title' })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: 'web.version.frameworks (1)' })).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'web.version.filter' })).toBeInTheDocument();
    });
});
