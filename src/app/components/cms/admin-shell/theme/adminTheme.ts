/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The one theme of the admin (rule 12.7): every colour, font size, corner and control size stands here or in
 * `AdminTheme.module.css`. Three accents change only the accent colours (D396); surfaces, text and status colours
 * are the same in all. Sizes depend on mouse or finger, not on the width of the screen (D404).
 *
 * `AdminThemeProvider` applies it; participant pages keep the root `theme.ts`.
 * A theme colours what one acts on, everything chosen and, half as strong, the heads of blocks and the column
 * names; Ink keeps them grey (D468).
 */
import {
    ActionIcon,
    AppShell,
    Badge,
    Button,
    Card,
    Checkbox,
    colorsTuple,
    Combobox,
    convertCssVariables,
    deepMerge,
    DEFAULT_THEME,
    defaultCssVariablesResolver,
    Divider,
    Input,
    InputWrapper,
    Kbd,
    Menu,
    mergeMantineTheme,
    mergeThemeOverrides,
    Pagination,
    Popover,
    Radio,
    rem,
    SegmentedControl,
    Stepper,
    Switch,
    Table,
    Tabs,
    ThemeIcon,
    Timeline,
    type CSSVariablesResolver,
    type MantineThemeOverride,
    type VariantColorsResolver,
} from '@mantine/core';
import type { TAdminAccent } from '@tpfwb/shared';
import { theme } from '../../../../../../theme';
import { ADMIN_THEME, adminVariantColorResolver } from './admin-theme';
import classes from './AdminTheme.module.css';

interface IAccentColours {
    fill: string;
    hover: string;
    press: string;
    onAccent: string;
    tint: string;
    tintText: string;
    accentText: string;
}

const FONT_FAMILY = '"Inter Variable", system-ui, sans-serif';

/** The only thing an accent changes, once for light and once for dark (D396). */
const ACCENTS: Record<TAdminAccent, { light: IAccentColours; dark: IAccentColours }> = {
    ink: {
        light: { fill: '#18181B', hover: '#2E2E33', press: '#47474F', onAccent: '#FFFFFF', tint: '#E1E3E7', tintText: '#18181B', accentText: '#18181B' },
        dark: { fill: '#F4F4F5', hover: '#E4E4E7', press: '#CFCFD4', onAccent: '#18181B', tint: 'rgba(255, 255, 255, 0.14)', tintText: '#F4F4F5', accentText: '#F4F4F5' },
    },
    indigo: {
        light: { fill: '#4F46E5', hover: '#4338CA', press: '#3730A3', onAccent: '#FFFFFF', tint: '#E0E7FF', tintText: '#3730A3', accentText: '#4F46E5' },
        dark: { fill: '#5B5BD6', hover: '#5151C6', press: '#4545AE', onAccent: '#FFFFFF', tint: 'rgba(91, 91, 214, 0.25)', tintText: '#F4F4F5', accentText: '#A9AEF5' },
    },
    teal: {
        light: { fill: '#0B7285', hover: '#095C6B', press: '#074A56', onAccent: '#FFFFFF', tint: '#D9F0F4', tintText: '#095C6B', accentText: '#0B7285' },
        dark: { fill: '#0E7C86', hover: '#0C6D76', press: '#0A5C64', onAccent: '#FFFFFF', tint: 'rgba(14, 124, 134, 0.28)', tintText: '#F4F4F5', accentText: '#7CC5CC' },
    },
};

/** What lies on the icon bar: it is dark in light mode too. */
const RAIL: Record<string, string> = {
    '--admin-rail-word': '#D4D4D8',
    '--admin-rail-hover': 'rgba(255, 255, 255, 0.1)',
    '--admin-rail-press': 'rgba(255, 255, 255, 0.16)',
    '--admin-rail-line': '#2E3035',
    '--admin-rail-tint': 'rgba(255, 255, 255, 0.16)',
    '--admin-rail-tint-text': '#F4F4F5',
};

/** The line between two areas: thin, but darker than every line inside an area (D436). */
const CUT = 'color-mix(in srgb, var(--mantine-color-default-border), var(--mantine-color-text) 30%)';

/**
 * Surfaces, lines, text and status colours: the same in every accent. `--mantine-color-body` is the panel, because
 * every card, dialog, menu and pinned cell paints itself with it; the page behind them is `--admin-page`.
 */
const LIGHT_SURFACES: Record<string, string> = {
    '--admin-cut': CUT,
    '--admin-page': '#F4F5F7',
    '--mantine-color-body': '#FFFFFF',
    '--admin-panel': '#FFFFFF',
    '--admin-raised': '#FFFFFF',
    '--admin-line': '#E4E6EA',
    '--mantine-color-default': '#FFFFFF',
    '--mantine-color-default-border': '#C9CED6',
    '--mantine-color-default-hover': '#EEF0F3',
    '--admin-hover': '#EEF0F3',
    '--admin-press': '#E1E3E7',
    '--mantine-color-text': '#18181B',
    '--mantine-color-dimmed': '#5F6672',
    '--mantine-color-placeholder': '#5F6672',
    '--admin-shade': '#F6F7F9',
    '--admin-good': '#267A36',
    '--admin-good-bg': '#EBFBEE',
    '--admin-warn': '#B45309',
    '--admin-warn-bg': '#FFF4E0',
    '--admin-bad': '#C92A2A',
    '--admin-bad-bg': '#FFF0F0',
    '--mantine-color-error': '#C92A2A',
    '--admin-rail': '#18181B',
    ...RAIL,
};

const DARK_SURFACES: Record<string, string> = {
    '--admin-cut': CUT,
    '--admin-page': '#101113',
    '--mantine-color-body': '#1A1B1E',
    '--admin-panel': '#1A1B1E',
    '--admin-raised': '#232428',
    '--admin-line': '#2E3035',
    '--mantine-color-default': '#1A1B1E',
    '--mantine-color-default-border': '#3F4249',
    '--mantine-color-default-hover': '#25262B',
    '--admin-hover': '#25262B',
    '--admin-press': '#33353B',
    '--mantine-color-text': '#F4F4F5',
    '--mantine-color-dimmed': '#A1A1AA',
    '--mantine-color-placeholder': '#A1A1AA',
    '--admin-shade': 'rgba(255, 255, 255, 0.035)',
    '--admin-good': '#4ADE80',
    '--admin-good-bg': 'rgba(74, 222, 128, 0.14)',
    '--admin-warn': '#FBBF24',
    '--admin-warn-bg': 'rgba(251, 191, 36, 0.14)',
    '--admin-bad': '#F87171',
    '--admin-bad-bg': 'rgba(248, 113, 113, 0.14)',
    '--mantine-color-error': '#F87171',
    // Grey badges: Mantine's is darker than the panel.
    '--mantine-color-gray-light': '#2E3035',
    '--mantine-color-gray-light-hover': '#33353B',
    '--admin-rail': '#1A1B1E',
    ...RAIL,
};

/** What one points at with a mouse, and what one hits with a finger (D404). */
const MOUSE_SIZES: Record<string, string> = {
    '--admin-control': '32px',
    // The bar on top of a column, its line inside: a scaled screen draws a line thinner than its number (rule 12.9).
    '--admin-bar': '55px',
    '--admin-control-small': '28px',
    '--admin-icon-button': '28px',
    '--admin-row': '40px',
    '--admin-box': '20px',
    '--admin-hit': '28px',
    '--admin-field-text': '14px',
    // The words under the icons of the icon bar: the one text under 12 px (D404).
    '--admin-rail-font': '11px',
};

const TOUCH_SIZES: Record<string, string> = {
    '--admin-control': '44px',
    '--admin-bar': '67px',
    '--admin-control-small': '44px',
    '--admin-icon-button': '44px',
    '--admin-row': '52px',
    '--admin-box': '24px',
    '--admin-hit': '44px',
    '--admin-field-text': '16px',
};

function accentVariables(colours: IAccentColours): Record<string, string> {
    return {
        '--mantine-color-accent-filled': colours.fill,
        '--mantine-primary-color-filled': colours.fill,
        '--mantine-color-accent-filled-hover': colours.hover,
        '--mantine-primary-color-filled-hover': colours.hover,
        '--mantine-primary-color-contrast': colours.onAccent,
        // Mantine derives these from the light fill; in dark Ink that is black on black.
        '--mantine-color-accent-text': colours.accentText,
        '--mantine-color-accent-light': colours.tint,
        '--mantine-color-accent-light-hover': colours.tint,
        '--mantine-color-accent-light-color': colours.tintText,
        '--mantine-color-accent-outline': colours.accentText,
        '--mantine-color-accent-outline-hover': 'var(--admin-hover)',
        '--admin-fill-press': colours.press,
        '--admin-on-accent': colours.onAccent,
        '--admin-tint': colours.tint,
        '--admin-tint-text': colours.tintText,
        '--admin-accent-text': colours.accentText,
        '--mantine-color-anchor': colours.accentText,
    };
}

/** The open area of the dark icon bar: a white block in Ink (black on black shows nothing), the accent otherwise. */
function railVariables(accent: TAdminAccent, colours: IAccentColours): Record<string, string> {
    return accent === 'ink'
        ? { '--admin-rail-open': '#FFFFFF', '--admin-rail-open-text': '#18181B' }
        : { '--admin-rail-open': colours.fill, '--admin-rail-open-text': colours.onAccent };
}

/** Heads of blocks and column names: grey in Ink, half the tint in Indigo and Teal (D468). */
function headVariables(accent: TAdminAccent): Record<string, string> {
    return accent === 'ink'
        ? { '--admin-head': 'var(--admin-shade)' }
        : { '--admin-head': 'color-mix(in srgb, var(--admin-tint) 50%, transparent)' };
}

const NEUTRAL_COLOURS = new Set(['gray', 'dark']);

function isAccentColour(color: string | undefined): boolean {
    return !color || color === 'accent';
}

/** Parts in the accent take their colours from the theme; Mantine would write white on every fill. */
const adminLookColorResolver: VariantColorsResolver = (input) => {
    const isAccent = isAccentColour(input.color);
    const isQuiet = input.variant === 'subtle' || input.variant === 'transparent' || input.variant === 'outline';
    if (isAccent && input.variant === 'filled') {
        return {
            background: 'var(--mantine-color-accent-filled)',
            hover: 'var(--mantine-color-accent-filled-hover)',
            color: 'var(--admin-on-accent)',
            border: '1px solid transparent',
        };
    }
    if (isAccent && input.variant === 'light') {
        return {
            background: 'var(--admin-tint)',
            hover: 'var(--admin-tint)',
            color: 'var(--admin-tint-text)',
            border: '1px solid transparent',
        };
    }
    if (isAccent && isQuiet) {
        return {
            background: 'transparent',
            hover: input.variant === 'transparent' ? 'transparent' : 'var(--admin-hover)',
            color: 'var(--admin-accent-text)',
            border: input.variant === 'outline' ? '1px solid var(--admin-accent-text)' : '1px solid transparent',
        };
    }
    const resolved = adminVariantColorResolver(input);
    if (input.variant !== 'subtle') return resolved;
    if (NEUTRAL_COLOURS.has(input.color ?? '')) return { ...resolved, hover: 'var(--admin-hover)' };
    if (input.color === 'red') return { ...resolved, hover: 'var(--admin-bad-bg)' };
    return resolved;
};

/** How a button looks while it is pressed: one step stronger than pointed at; a coloured quiet one gets a line. */
function pressVariables({ color, variant = 'filled' }: { color?: string; variant?: string }): Record<string, string> {
    const isNeutral = isAccentColour(color) || NEUTRAL_COLOURS.has(color ?? '');
    if (variant === 'filled') {
        return isAccentColour(color)
            ? { '--admin-own-press': 'var(--admin-fill-press)' }
            : { '--admin-own-press': 'color-mix(in srgb, var(--admin-own-hover), #000000 14%)' };
    }
    if (variant === 'default' || (isNeutral && variant !== 'light' && variant !== 'transparent')) {
        return { '--admin-own-press': 'var(--admin-press)' };
    }
    if (isNeutral && variant === 'light') {
        return { '--admin-own-press': 'color-mix(in srgb, var(--admin-own-hover), var(--mantine-color-text) 10%)' };
    }
    return isNeutral ? {} : { '--admin-own-press-line': 'inset 0 0 0 1px currentColor' };
}

const CONTROL = 'var(--admin-control)';

export function adminTheme(accent: TAdminAccent): MantineThemeOverride {
    return mergeThemeOverrides(ADMIN_THEME, {
        fontFamily: FONT_FAMILY,
        fontSizes: { xs: rem(12), sm: rem(14), md: rem(14), lg: rem(16), xl: rem(18) },
        headings: {
            fontFamily: FONT_FAMILY,
            fontWeight: '600',
            sizes: {
                h1: { fontSize: rem(18) },
                h2: { fontSize: rem(18) },
                h3: { fontSize: rem(16) },
                h4: { fontSize: rem(16) },
                h5: { fontSize: rem(14) },
                h6: { fontSize: rem(14) },
            },
        },
        fontWeights: { medium: '500' },
        primaryColor: 'accent',
        colors: { accent: colorsTuple(ACCENTS[accent].light.fill) },
        // Everything one can click has the hand (D451); what is off has the arrow (AdminTheme.module.css).
        cursorType: 'pointer',
        defaultRadius: 6,
        // `radius="md"` is what the screens pass for cards and dialogs: the same corner as everything else.
        radius: { md: rem(6) },
        focusRing: 'auto',
        focusClassName: classes.focus,
        activeClassName: '',
        variantColorResolver: adminLookColorResolver,
        components: {
            // The sizes come from the variables, so a `size` a screen passes changes nothing (D404).
            ActionIcon: ActionIcon.extend({
                defaultProps: { variant: 'subtle', color: 'gray' },
                classNames: { root: classes.actionIcon },
                vars: (_theme, props) => ({
                    root: {
                        // An icon button that stands beside a field is as high as the field.
                        '--ai-size': String(props.size ?? '').startsWith('input-') ? CONTROL : 'var(--admin-icon-button)',
                        ...pressVariables(props),
                    },
                }),
            }),
            Button: Button.extend({
                defaultProps: { size: 'sm' },
                classNames: { root: classes.button },
                vars: (_theme, props) => {
                    const isSmall = String(props.size ?? '').startsWith('compact-');
                    return {
                        root: {
                            '--button-height': isSmall ? 'var(--admin-control-small)' : CONTROL,
                            '--button-padding-x': isSmall ? rem(10) : rem(14),
                            '--button-fz': 'var(--mantine-font-size-sm)',
                            ...pressVariables(props),
                        },
                    };
                },
            }),
            // Every field draws itself with `Input`, so this one entry covers them all.
            Input: Input.extend({
                classNames: { input: classes.field },
                vars: (_theme, props) => ({
                    wrapper: props.variant === 'unstyled'
                        ? { '--input-fz': 'var(--admin-field-text)' }
                        : { '--input-height': CONTROL, '--input-fz': 'var(--admin-field-text)' },
                }),
            }),
            InputWrapper: InputWrapper.extend({
                vars: () => ({
                    label: { '--input-label-size': 'var(--mantine-font-size-sm)' },
                    error: { '--input-error-size': 'var(--mantine-font-size-xs)' },
                    success: { '--input-success-size': 'var(--mantine-font-size-xs)' },
                    description: { '--input-description-size': 'var(--mantine-font-size-xs)' },
                }),
            }),
            // The root theme gives it 36 px inline.
            MultiSelect: { styles: { input: { minHeight: CONTROL, paddingTop: 2, paddingBottom: 2 } } },
            Checkbox: Checkbox.extend({
                defaultProps: { iconColor: 'var(--admin-on-accent)' },
                classNames: { inner: classes.choiceBox, input: classes.checkbox, label: classes.choiceLabel },
                vars: () => ({ root: { '--checkbox-size': 'var(--admin-box)' } }),
            }),
            Radio: Radio.extend({
                defaultProps: { iconColor: 'var(--admin-on-accent)' },
                classNames: { inner: classes.choiceBox, radio: classes.radio, label: classes.choiceLabel },
                vars: () => ({ root: { '--radio-size': 'var(--admin-box)', '--radio-icon-size': 'calc(var(--admin-box) * 0.4)' } }),
            }),
            Switch: Switch.extend({
                defaultProps: { withThumbIndicator: false },
                classNames: {
                    input: classes.switchInput,
                    track: classes.switchTrack,
                    thumb: classes.switchThumb,
                    label: classes.choiceLabel,
                },
                vars: () => ({
                    root: {
                        '--switch-height': 'var(--admin-box)',
                        '--switch-width': 'calc(var(--admin-box) * 1.8)',
                        '--switch-thumb-size': 'calc(var(--admin-box) - 6px)',
                        '--switch-track-label-padding': '3px',
                    },
                }),
            }),
            Kbd: Kbd.extend({ classNames: { root: classes.keys } }),
            // Without a variant Mantine writes their text white, whatever the accent.
            Badge: Badge.extend({ defaultProps: { variant: 'filled' }, classNames: { root: classes.badge } }),
            ThemeIcon: ThemeIcon.extend({ defaultProps: { variant: 'filled' } }),
            Stepper: Stepper.extend({
                vars: (_theme, props) => ({ root: props.color ? {} : { '--stepper-icon-color': 'var(--admin-on-accent)' } }),
            }),
            Timeline: Timeline.extend({
                vars: (_theme, props) => ({ root: props.color ? {} : { '--tl-icon-color': 'var(--admin-on-accent)' } }),
            }),
            Pagination: Pagination.extend({
                classNames: { control: classes.pageNumber },
                vars: () => ({
                    root: { '--pagination-control-size': 'var(--admin-icon-button)', '--pagination-control-fz': 'var(--mantine-font-size-sm)' },
                }),
            }),
            SegmentedControl: SegmentedControl.extend({
                classNames: { root: classes.segments, indicator: classes.segmentOpen, label: classes.segment },
                vars: () => ({ root: { '--sc-font-size': 'var(--mantine-font-size-sm)' } }),
            }),
            Tabs: Tabs.extend({ classNames: { root: classes.tabs, tab: classes.tab } }),
            Popover: Popover.extend({ classNames: { dropdown: classes.floating } }),
            Menu: Menu.extend({ classNames: { dropdown: classes.floating, item: classes.menuItem } }),
            Combobox: Combobox.extend({ classNames: { dropdown: classes.floating, option: classes.option } }),
            Paper: { classNames: { root: classes.panel } },
            Card: Card.extend({ classNames: { root: classes.panel, section: classes.cardSection } }),
            Divider: Divider.extend({ classNames: { root: classes.divider } }),
            Table: Table.extend({ classNames: { table: classes.table } }),
            AppShell: AppShell.extend({ classNames: { root: classes.shell, main: classes.page } }),
        },
    });
}

export function adminVariables(accent: TAdminAccent): CSSVariablesResolver {
    const { light, dark } = ACCENTS[accent];
    return () => ({
        variables: { ...MOUSE_SIZES },
        light: { ...LIGHT_SURFACES, ...accentVariables(light), ...railVariables(accent, light), ...headVariables(accent) },
        dark: { ...DARK_SURFACES, ...accentVariables(dark), ...railVariables(accent, dark), ...headVariables(accent) },
    });
}

/**
 * Where the admin's variables hold: the whole document while something marked `data-admin-root` is in it, so
 * dialogs and lists drawn in `<body>` have them too.
 */
export const ADMIN_SCOPE = 'html:has([data-admin-root])';

type TVariables = Record<string, string>;

/** Only what differs from the website: the rest, its contrast fixes in `globals.css` included, keeps holding. */
function changedOnly(variables: TVariables, website: TVariables): TVariables {
    return Object.fromEntries(Object.entries(variables).filter(([name, value]) => website[name] !== value));
}

/** The admin's variables as a style sheet, for the accent. */
export function adminThemeCss(accent: TAdminAccent): string {
    const merged = mergeMantineTheme(DEFAULT_THEME, mergeThemeOverrides(theme, adminTheme(accent)));
    const all = deepMerge(defaultCssVariablesResolver(merged), adminVariables(accent)(merged));
    const website = defaultCssVariablesResolver(mergeMantineTheme(DEFAULT_THEME, theme));
    const variables = {
        variables: changedOnly(all.variables, website.variables),
        light: changedOnly(all.light, website.light),
        dark: changedOnly(all.dark, website.dark),
    };
    const touch = Object.entries(TOUCH_SIZES).map(([name, value]) => `${name}: ${value};`).join('');
    // The page behind the panels also shows where a screen is longer than the window.
    const page = `${ADMIN_SCOPE} body{background-color: var(--admin-page);}`;
    return `${convertCssVariables(variables, ADMIN_SCOPE)}\n\n${page}\n\n@media (pointer: coarse) {${ADMIN_SCOPE}{${touch}}}`;
}
