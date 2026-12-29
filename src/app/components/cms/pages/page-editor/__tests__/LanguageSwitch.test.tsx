/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { editorLanguages } from '../editorLanguages';
import { LanguageSwitch } from '../LanguageSwitch';

const LANGUAGES = [
    { id: 1, code: 'EN', name: 'English' }, { id: 2, code: 'DE', name: 'Deutsch' }, { id: 3, code: 'FR', name: 'Français' },
    { id: 4, code: 'IT', name: 'Italiano' }, { id: 5, code: 'ES', name: 'Español' },
];

describe('LanguageSwitch', () => {
    it('is the same with two languages', async () => {
        const onChange = vi.fn();
        renderWithProviders(<LanguageSwitch languages={LANGUAGES.slice(0, 2)} value={2} onChange={onChange} />);
        await userEvent.click(screen.getByRole('button', { name: 'Language: Deutsch' }));
        fireEvent.click(await screen.findByRole('menuitemradio', { name: /English/ }));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(1);
    });

    it('shows only the current one of five and opens the list', async () => {
        const onChange = vi.fn();
        renderWithProviders(<LanguageSwitch languages={LANGUAGES} value={4} onChange={onChange} />);
        const button = screen.getByRole('button', { name: 'Language: Italiano' });
        expect(button).toHaveTextContent('Italiano');
        await userEvent.click(button);
        const entries = await screen.findAllByRole('menuitemradio');
        expect(entries.map((entry) => entry.textContent)).toEqual([
            'EnglishEN', 'DeutschDE', 'FrançaisFR', 'ItalianoIT', 'EspañolES',
        ]);
        expect(entries.map((entry) => entry.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false', 'true', 'false']);
        fireEvent.click(entries[4]);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(5);
    });

    it('names a language by its short code, and by the whole locale where two share it', () => {
        const language = (id: number, locale: string) => ({ id, locale, language: locale, csvSeparator: ',', isDefault: id === 1 });
        const codes = (...locales: string[]) => editorLanguages(locales.map((locale, index) => language(index + 1, locale))).map(({ code }) => code);
        expect(codes('en-GB', 'de-CH')).toEqual(['EN', 'DE']);
        expect(codes('en-GB', 'en-US', 'de-CH')).toEqual(['EN-GB', 'EN-US', 'DE']);
    });
});
