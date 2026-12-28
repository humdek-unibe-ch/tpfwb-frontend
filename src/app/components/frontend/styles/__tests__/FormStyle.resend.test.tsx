/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

/**
 * A send whose answer is lost is tried again with the same submission key, so the
 * server stores one record. Values changed between the tries are then saved as a
 * change of that record. A successful log submit starts a new key.
 */
const { submitFormMock, updateFormMock } = vi.hoisted(() => ({
    submitFormMock: vi.fn(),
    updateFormMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@mantine/notifications', () => ({
    notifications: { show: vi.fn(), hide: vi.fn() },
}));
vi.mock('../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => ({ id: 1 }),
}));
vi.mock('../../../../../api/frontend/form-submission.api', () => ({
    FormSubmissionApi: { submitForm: submitFormMock, updateForm: updateFormMock },
}));

import FormStyle from '../FormStyle';

type TFormStyle = ComponentProps<typeof FormStyle>['style'];

const RECORD_ID = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const logStyle = {
    id: 30,
    style_name: 'form-log',
    btn_save_label: { content: 'Submit' },
    children: [{ id: 31, style_name: 'text-input', name: { content: 'name' }, label: { content: 'Name' } }],
} as unknown as TFormStyle;

const submit = () => fireEvent.submit(document.querySelector('form') as HTMLFormElement);

function sentKey(call: unknown): string {
    const body = call as { submission_key?: string };
    expect(body.submission_key).toMatch(UUID_V4);
    return body.submission_key as string;
}

beforeEach(() => {
    submitFormMock.mockReset();
    updateFormMock.mockReset();
});

function recordStyle(row?: Record<string, unknown>): TFormStyle {
    return {
        id: 40,
        style_name: 'form-record',
        btn_save_label: { content: 'Save' },
        btn_update_label: { content: 'Update' },
        ...(row ? { section_data: [{ record_id: RECORD_ID, id_languages: 1, _version: 3, ...row }] } : {}),
        children: [
            { id: 41, style_name: 'text-input', name: { content: 'name' }, label: { content: 'Name' } },
            {
                id: 42,
                style_name: 'radio',
                name: { content: 'mood' },
                label: { content: 'Mood' },
                radio_options: { content: [{ value: 'good', label: 'Good' }, { value: 'bad', label: 'Bad' }] },
            },
        ],
    } as unknown as TFormStyle;
}

const radioValues = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]')).map((radio) => radio.value);

describe('a record form that is filled again', () => {
    it('keeps the options of a radio group when stored values arrive', () => {
        const { container } = renderWithProviders(
            <FormStyle style={recordStyle({ name: 'Ada', mood: 'bad' })} styleProps={{}} cssClass="" />,
        );

        expect(radioValues(container)).toEqual(['good', 'bad']);
        expect(container.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value).toBe('bad');
    });

    it('keeps what was typed after `record_exists`, also when the stored record arrives later', async () => {
        submitFormMock.mockRejectedValueOnce({
            response: { status: 409, data: { status: 409, data: { reason: 'record_exists', record_id: RECORD_ID, version: 3 } } },
        });
        const { container, rerender } = renderWithProviders(<FormStyle style={recordStyle()} styleProps={{}} cssClass="" />);
        const name = () => container.querySelector('input[name="name"]') as HTMLInputElement;
        fireEvent.change(name(), { target: { value: 'Grace' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(container.textContent).toContain('already have an entry'));

        fireEvent.change(name(), { target: { value: 'Grace Hopper' } });
        rerender(<FormStyle style={recordStyle({ name: 'Ada', mood: 'bad' })} styleProps={{}} cssClass="" />);

        expect(name().value).toBe('Grace Hopper');
        expect(radioValues(container)).toEqual(['good', 'bad']);
    });
});

describe('FormStyle submission key', () => {
    it('keeps the key after a lost answer', async () => {
        submitFormMock.mockRejectedValueOnce(new Error('Network Error'));
        submitFormMock.mockResolvedValueOnce({
            data: { record_id: RECORD_ID, version: 1, repeated: true },
        });

        const { container } = renderWithProviders(<FormStyle style={logStyle} styleProps={{}} cssClass="" />);
        const name = container.querySelector('input[name="name"]') as HTMLInputElement;
        fireEvent.change(name, { target: { value: 'Ada' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));

        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(2));

        expect(sentKey(submitFormMock.mock.calls[0]?.[0])).toBe(sentKey(submitFormMock.mock.calls[1]?.[0]));
    });

    it('saves changed values as a change', async () => {
        submitFormMock.mockRejectedValueOnce(new Error('Network Error'));
        submitFormMock.mockResolvedValueOnce({
            data: { record_id: RECORD_ID, version: 1, repeated: true },
        });
        updateFormMock.mockResolvedValue({ data: { record_id: RECORD_ID, version: 2 } });

        const { container } = renderWithProviders(<FormStyle style={logStyle} styleProps={{}} cssClass="" />);
        const name = () => container.querySelector('input[name="name"]') as HTMLInputElement;
        fireEvent.change(name(), { target: { value: 'Ada' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));

        fireEvent.change(name(), { target: { value: 'Grace' } });
        submit();
        await waitFor(() => expect(updateFormMock).toHaveBeenCalledTimes(1));

        expect(updateFormMock).toHaveBeenCalledTimes(1);
        const sent = updateFormMock.mock.calls[0]?.[0] as {
            expected_version?: number;
            form_data?: { name?: string };
            update_based_on?: { record_id?: string };
        };
        expect(sent.expected_version).toBe(1);
        expect(sent.form_data?.name).toBe('Grace');
        expect(sent.update_based_on?.record_id).toBe(RECORD_ID);
    });

    it('does not overwrite a change made by someone else after the lost answer', async () => {
        submitFormMock.mockRejectedValueOnce(new Error('Network Error'));
        submitFormMock.mockResolvedValueOnce({
            data: { record_id: RECORD_ID, version: 2, repeated: true },
        });
        updateFormMock.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    status: 409,
                    data: { reason: 'stale_version', record_id: RECORD_ID, expected_version: 1, current_version: 2 },
                },
            },
        });

        const { container, findByTestId } = renderWithProviders(
            <FormStyle style={logStyle} styleProps={{}} cssClass="" />,
        );
        const name = () => container.querySelector('input[name="name"]') as HTMLInputElement;
        fireEvent.change(name(), { target: { value: 'Ada' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));

        fireEvent.change(name(), { target: { value: 'Grace' } });
        submit();

        expect(await findByTestId('form-stale-conflict')).toBeTruthy();
        expect(updateFormMock).toHaveBeenCalledTimes(1);
        const sent = updateFormMock.mock.calls[0]?.[0] as { expected_version?: number };
        expect(sent.expected_version).toBe(1);
        expect(name().value).toBe('Grace');
    });

    it('uses a new key after a success', async () => {
        submitFormMock.mockResolvedValue({
            data: { record_id: RECORD_ID, version: 1, repeated: false },
        });

        const { container } = renderWithProviders(<FormStyle style={logStyle} styleProps={{}} cssClass="" />);
        const name = () => container.querySelector('input[name="name"]') as HTMLInputElement;

        fireEvent.change(name(), { target: { value: 'Ada' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));

        fireEvent.change(name(), { target: { value: 'Grace' } });
        submit();
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(2));

        const first = sentKey(submitFormMock.mock.calls[0]?.[0]);
        const second = sentKey(submitFormMock.mock.calls[1]?.[0]);
        expect(first).not.toBe(second);
    });
});
