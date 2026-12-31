/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { ActionIcon, Badge, Button, createTheme, MantineThemeProvider, mergeMantineTheme, DEFAULT_THEME, Select, TextInput } from '@mantine/core';
import type { TAdminAccent } from '@tpfwb/shared';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ADMIN_THEME, adminVariantColorResolver } from '../admin-theme';
import { ADMIN_SCOPE, adminTheme, adminThemeCss } from '../adminTheme';

const THEME = mergeMantineTheme(DEFAULT_THEME, createTheme({}));

/** The declarations of the block that starts with this selector. */
function blockOf(css: string, selector: string): string {
    const start = css.indexOf(`${selector}{`);
    expect(start).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf('}', start));
}

function inTheme(children: ReactNode, accent: TAdminAccent = 'ink') {
    return renderWithProviders(<MantineThemeProvider theme={adminTheme(accent)}>{children}</MantineThemeProvider>);
}

describe('adminTheme', () => {
    // The colours of the approved demo (D396, D398), with the pressed ones of D404.
    it.each([
        ['ink', { fill: '#18181B', hover: '#2E2E33', press: '#47474F', text: '#18181B' }, { fill: '#F4F4F5', hover: '#E4E4E7', press: '#CFCFD4', text: '#F4F4F5' }],
        ['indigo', { fill: '#4F46E5', hover: '#4338CA', press: '#3730A3', text: '#4F46E5' }, { fill: '#5B5BD6', hover: '#5151C6', press: '#4545AE', text: '#A9AEF5' }],
        ['teal', { fill: '#0B7285', hover: '#095C6B', press: '#074A56', text: '#0B7285' }, { fill: '#0E7C86', hover: '#0C6D76', press: '#0A5C64', text: '#7CC5CC' }],
    ] as const)('each accent sets its colours for light and dark: %s', (accent, light, dark) => {
        const css = adminThemeCss(accent);
        for (const [scheme, colours] of [['light', light], ['dark', dark]] as const) {
            const block = blockOf(css, `${ADMIN_SCOPE}[data-mantine-color-scheme="${scheme}"]`);
            expect(block).toContain(`--mantine-primary-color-filled: ${colours.fill};`);
            expect(block).toContain(`--mantine-primary-color-filled-hover: ${colours.hover};`);
            expect(block).toContain(`--admin-fill-press: ${colours.press};`);
            expect(block).toContain(`--admin-accent-text: ${colours.text};`);
        }
        expect(ADMIN_SCOPE).toBe('html:has([data-admin-root])');
        expect(blockOf(css, ADMIN_SCOPE)).toContain('--mantine-font-family: "Inter Variable"');
    });

    it('colours heads with the theme and keeps Ink grey', () => {
        for (const accent of ['ink', 'indigo', 'teal'] as const) {
            const css = adminThemeCss(accent);
            for (const scheme of ['light', 'dark'] as const) {
                const block = blockOf(css, `${ADMIN_SCOPE}[data-mantine-color-scheme="${scheme}"]`);
                if (accent === 'ink') {
                    expect(block).toContain('--admin-head: var(--admin-shade);');
                } else {
                    expect(block).toContain('--admin-head: color-mix(in srgb, var(--admin-tint) 50%, transparent);');
                }
            }
        }
    });

    it('leaves alone what it does not change, so the contrast fixes of the website hold in the admin too', () => {
        const css = adminThemeCss('ink');
        expect(css).not.toContain('--mantine-color-red-light-color:');
        expect(css).not.toContain('--mantine-color-blue-6:');
    });

    it('shows the hand on everything one can click', () => {
        expect(blockOf(adminThemeCss('ink'), ADMIN_SCOPE)).toContain('--mantine-cursor-type: pointer;');
    });

    it('is bigger for a finger than for a mouse', () => {
        const css = adminThemeCss('ink');
        const mouse = blockOf(css, ADMIN_SCOPE);
        const touch = css.slice(css.indexOf('@media (pointer: coarse)'));
        const sizes = {
            '--admin-control': ['32px', '44px'],
            '--admin-control-small': ['28px', '44px'],
            '--admin-icon-button': ['28px', '44px'],
            '--admin-row': ['40px', '52px'],
            '--admin-box': ['20px', '24px'],
            '--admin-hit': ['28px', '44px'],
            '--admin-field-text': ['14px', '16px'],
        };
        for (const [name, [forMouse, forTouch]] of Object.entries(sizes)) {
            expect(mouse).toContain(`${name}: ${forMouse};`);
            expect(touch).toContain(`${name}: ${forTouch};`);
        }
    });

    it('gives a control its size whatever size the screen passes', () => {
        inTheme(
            <>
                <Button size="xs">Save</Button>
                <Button size="compact-xs">Restore</Button>
                <ActionIcon size="xl" aria-label="Edit">x</ActionIcon>
                <TextInput size="xl" label="Name" />
            </>,
        );
        expect(screen.getByRole('button', { name: 'Save' }).style.getPropertyValue('--button-height')).toBe('var(--admin-control)');
        expect(screen.getByRole('button', { name: 'Restore' }).style.getPropertyValue('--button-height')).toBe('var(--admin-control-small)');
        expect(screen.getByRole('button', { name: 'Edit' }).style.getPropertyValue('--ai-size')).toBe('var(--admin-icon-button)');
        const field = screen.getByLabelText('Name').parentElement;
        expect(field?.style.getPropertyValue('--input-height')).toBe('var(--admin-control)');
        expect(field?.style.getPropertyValue('--input-fz')).toBe('var(--admin-field-text)');
    });

    it('writes on the accent in its own text colour, also where no variant is given', () => {
        // White would be white on white in dark Ink.
        inTheme(<Badge>4</Badge>);
        expect(screen.getByText('4').closest<HTMLElement>('.mantine-Badge-root')?.style.getPropertyValue('--badge-color')).toBe('var(--admin-on-accent)');
    });

    it('presses a filled button to the accent and marks a red one with a line', () => {
        inTheme(
            <>
                <Button>Save</Button>
                <Button variant="subtle" color="red">Delete</Button>
            </>,
        );
        expect(screen.getByRole('button', { name: 'Save' }).style.getPropertyValue('--admin-own-press')).toBe('var(--admin-fill-press)');
        const red = screen.getByRole('button', { name: 'Delete' });
        expect(red.style.getPropertyValue('--button-hover')).toBe('var(--admin-bad-bg)');
        expect(red.style.getPropertyValue('--admin-own-press-line')).toContain('inset');
    });
});

describe('admin theme', () => {
    it('docks every admin dropdown and date picker to its input (no gap)', () => {
        const components = ADMIN_THEME.components ?? {};
        for (const name of ['Select', 'MultiSelect', 'Autocomplete', 'TagsInput']) {
            expect(components[name]?.defaultProps).toMatchObject({ comboboxProps: { offset: 0 } });
        }
        for (const name of ['DateInput', 'DatePickerInput', 'DateTimePicker', 'MonthPickerInput', 'YearPickerInput']) {
            expect(components[name]?.defaultProps).toMatchObject({ popoverProps: { offset: 0, width: 'target' } });
        }
    });

    it('marks a select inside the admin with the docked style, and leaves one outside alone', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <>
                <MantineThemeProvider theme={ADMIN_THEME}>
                    <Select label="Inside" data={['One']} />
                </MantineThemeProvider>
                <Select label="Outside" data={['Two']} />
            </>,
        );
        const inside = screen.getAllByLabelText('Inside')[0];
        const outside = screen.getAllByLabelText('Outside')[0];
        expect(inside.className).not.toBe(outside.className);
        await user.click(inside);
        expect(inside).toHaveAttribute('data-expanded');
    });

    it('keeps a destructive subtle or light control red in dark mode, and light mode as Mantine draws it', () => {
        for (const variant of ['subtle', 'light']) {
            expect(adminVariantColorResolver({ color: 'red', theme: THEME, variant }).color).toBe(
                'light-dark(var(--mantine-color-red-light-color), var(--mantine-color-red-4))',
            );
        }
    });

    it('leaves neutral colours, explicit shades and other variants unchanged', () => {
        const unchanged = [
            { color: 'gray', variant: 'subtle' },
            { color: 'red.7', variant: 'subtle' },
            { color: 'red', variant: 'filled' },
            { color: 'red', variant: 'outline' },
        ];
        for (const input of unchanged) {
            const resolved = adminVariantColorResolver({ ...input, theme: THEME });
            expect(resolved.color).not.toContain('light-dark(');
        }
    });

    it('applies to an icon button rendered inside the admin theme', () => {
        renderWithProviders(
            <MantineThemeProvider theme={ADMIN_THEME}>
                <ActionIcon variant="subtle" color="red" aria-label="Delete record">x</ActionIcon>
            </MantineThemeProvider>,
        );
        const button = screen.getByRole('button', { name: 'Delete record' });
        expect(button.style.getPropertyValue('--ai-color')).toContain('var(--mantine-color-red-4)');
    });
});
