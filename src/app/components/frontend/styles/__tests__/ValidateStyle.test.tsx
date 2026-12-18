/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { API_CONFIG } from '../../../../../config/api.config';

/**
 * The activation page is the last step of the registration lifecycle. Its
 * loading/invalid-link status text used to be hardcoded English; these tests
 * pin that the CMS-managed labels (loading_title/text, error_title/heading/text)
 * are rendered so admins can localise the activation experience.
 *
 * The token-validation hooks are mocked so each test renders a specific
 * lifecycle state (validating / invalid link) without a backend.
 */
const { tokenValidationState } = vi.hoisted(() => ({
    tokenValidationState: {
        token: '',
        value: { data: undefined as unknown, isLoading: false, error: null as unknown },
    },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));
// DB-driven routing (issue #30): the validate target now comes from the
// resolved page's snake_case route_params, not from useParams()/the URL.
vi.mock('../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => ({ id: 1, route_params: { token: 'tok' } }),
}));
vi.mock('../../../../../hooks/useFormSubmission', () => ({
    useSubmitFormMutation: () => ({ mutateAsync: vi.fn() }),
    useUpdateFormMutation: () => ({ mutateAsync: vi.fn() }),
}));
const { completeValidationMock } = vi.hoisted(() => ({
    completeValidationMock: vi.fn(),
}));
vi.mock('../../../../../hooks/mutations/useValidationMutations', () => ({
    useTokenValidation: (token: string) => {
        tokenValidationState.token = token;
        return tokenValidationState.value;
    },
    useValidateTokenMutation: () => ({ mutateAsync: vi.fn() }),
    useCompleteValidationMutation: () => ({ mutateAsync: completeValidationMock }),
}));

import ValidateStyle from '../ValidateStyle';

type ValidateStyleField = ComponentProps<typeof ValidateStyle>['style'];

function makeStyle(overrides: Record<string, unknown> = {}): ValidateStyleField {
    return { id: 1, style_name: 'validate', ...overrides } as unknown as ValidateStyleField;
}

describe('ValidateStyle', () => {
    beforeEach(() => {
        completeValidationMock.mockReset();
        tokenValidationState.token = '';
    });

    it('renders the CMS-provided loading labels while the activation token is validated', () => {
        tokenValidationState.value = { data: undefined, isLoading: true, error: null };

        renderWithProviders(
            <ValidateStyle
                style={makeStyle({
                    loading_title: { content: 'Aktivierung läuft' },
                    loading_text: { content: 'Bitte warten Sie einen Moment.' },
                })}
                styleProps={{}}
                cssClass="section-1"
            />,
        );

        expect(screen.getByText('Aktivierung läuft')).toBeInTheDocument();
        expect(screen.getByText('Bitte warten Sie einen Moment.')).toBeInTheDocument();
    });

    it('renders the CMS-provided invalid-link labels when the activation token is invalid', () => {
        tokenValidationState.value = {
            data: { data: { token_valid: false } },
            isLoading: false,
            error: null,
        };

        renderWithProviders(
            <ValidateStyle
                style={makeStyle({
                    error_title: { content: 'Ungültiger Link' },
                    error_heading: { content: 'Aktivierung fehlgeschlagen' },
                    error_text: { content: 'Dieser Link ist abgelaufen.' },
                })}
                styleProps={{}}
                cssClass="section-1"
            />,
        );

        expect(screen.getByText('Ungültiger Link')).toBeInTheDocument();
        expect(screen.getByText('Aktivierung fehlgeschlagen')).toBeInTheDocument();
        expect(screen.getByText('Dieser Link ist abgelaufen.')).toBeInTheDocument();
    });

    it('validates the emailed link with GET /validate/<token>', () => {
        tokenValidationState.value = { data: undefined, isLoading: true, error: null };

        renderWithProviders(
            <ValidateStyle style={makeStyle()} styleProps={{}} cssClass="section-1" />,
        );

        expect(tokenValidationState.token).toBe('tok');
        expect(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN.route('tok')).toBe('/validate/tok');
        expect(String(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN.route('tok'))).not.toContain('user=');
        expect(String(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN.route('tok'))).not.toContain('id_users');
    });

    it('completes activation with the token only', async () => {
        tokenValidationState.value = {
            data: { data: { token_valid: true, name: 'Ada' } },
            isLoading: false,
            error: null,
        };
        completeValidationMock.mockResolvedValueOnce({ data: {} });

        renderWithProviders(
            <ValidateStyle style={makeStyle()} styleProps={{}} cssClass="section-1" />,
        );

        const passwordInputs = document.querySelectorAll('input[type="password"]');
        fireEvent.change(passwordInputs[0], { target: { value: 'Secret1!' } });
        fireEvent.change(passwordInputs[1], { target: { value: 'Secret1!' } });
        fireEvent.click(screen.getByRole('button', { name: /activate/i }));

        await waitFor(() => expect(completeValidationMock).toHaveBeenCalled());
        const payload = completeValidationMock.mock.calls[0]?.[0] as { token: string; userId?: unknown };
        expect(payload.token).toBe('tok');
        expect(payload).not.toHaveProperty('userId');
        expect(JSON.stringify(payload)).not.toContain('id_users');
    });
});
