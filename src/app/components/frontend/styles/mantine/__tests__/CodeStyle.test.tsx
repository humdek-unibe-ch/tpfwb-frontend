/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import type { ComponentProps } from 'react';
import { MantineProvider } from '@mantine/core';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { theme } from '../../../../../../../theme';
import CodeStyle from '../CodeStyle';

type CodeStyleField = ComponentProps<typeof CodeStyle>['style'];

const makeStyle = (overrides: Record<string, unknown>): CodeStyleField =>
    ({ id: 1, style_name: 'code', content: { content: 'npm ci' }, ...overrides }) as unknown as CodeStyleField;

describe('CodeStyle', () => {
    it.each([
        ['gray', 'white'],
        ['blue', 'white'],
        ['yellow', 'black'],
        ['lime', 'black'],
        ['green', 'black'],
        ['orange', 'black'],
        ['#ffffff', 'black'],
    ])('writes text that can be read on %s', (color, text) => {
        renderWithProviders(
            // The site's own theme: its shades decide how dark a named colour is.
            <MantineProvider theme={theme}>
                <CodeStyle style={makeStyle({ color: { content: color } })} styleProps={{}} cssClass="section-1" />
            </MantineProvider>,
        );
        expect(screen.getByText('npm ci').style.color).toBe(`var(--mantine-color-${text})`);
    });

    it('leaves the text colour to the theme without a colour', () => {
        renderWithProviders(<CodeStyle style={makeStyle({})} styleProps={{}} cssClass="section-2" />);
        expect(screen.getByText('npm ci').style.color).toBe('');
    });
});
