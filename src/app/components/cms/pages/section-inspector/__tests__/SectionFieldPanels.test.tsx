/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * RTL coverage for the platform-aware section inspector (#2):
 *   - SectionInfoPanel shows a Web / Mobile / Both platform badge.
 *   - SectionFieldPanels renders Web / Mobile / Properties cards, and
 *     gates the Web/Mobile cards by the style's platform (a mobile-only style
 *     hides the Web card; the Mobile card stays).
 *
 * The heavy field renderers are stubbed so the test asserts the card structure,
 * not the field editors. Platform is resolved from the real shared registry; the
 * milestone-one core catalog is all `both`, so the mobile-only case uses a
 * registered (plugin) mobile-only style (`button` = both).
 */
import { afterAll, beforeAll, describe, it, expect, beforeEach, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import {
    extendStyleRegistry,
    _resetPluginStyleRegistry,
    type IStyleRegistryEntry,
} from '@tpfwb/shared/registry';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { useSectionFormStore } from '../../../../../store/sectionFormStore';
import type { ISectionField, ISectionDetails } from '../../../../../../types/responses/admin/admin.types';

// Stub the heavy field editors — we only assert the card structure here.
vi.mock('../section-field-connectors', () => ({
    SectionContentField: ({ field }: { field: ISectionField }) => <div>content:{field.name}</div>,
    SectionPropertyField: ({ field }: { field: ISectionField }) => <div>field:{field.name}</div>,
    SectionOptionCatalogEditor: ({ catalogField }: { catalogField: string }) => <div>options-editor:{catalogField}</div>,
    SectionLoopTableEditor: () => <div>loop-table-editor</div>,
}));
vi.mock('../../../shared', () => ({
    GlobalFieldRenderer: () => null,
}));

import { SectionFieldPanels } from '../SectionFieldPanels';
import { SectionInformation } from '../section-field-groups';

function makeField(
    name: string,
    translatable = false,
    scope: ISectionField['scope'] = 'content',
    extras: Partial<ISectionField> = {},
): ISectionField {
    return {
        id: Math.floor(Math.random() * 1e6),
        name,
        scope,
        type: 'text',
        default_value: null,
        title: null,
        help: null,
        disabled: false,
        hidden: 0,
        translatable,
        value: null,
        translations: [],
        item_texts: [],
        ...extras,
    };
}

// Backend-shaped fixtures: every field carries the scope the backend emits
// (two dimensions — translatable + prefix). `value` is an unprefixed
// non-translatable property, so the backend classifies it `common` ->
// Properties card.
const baseFields: ISectionField[] = [
    makeField('label', true, 'content'),
    makeField('size', false, 'common'),
    makeField('value', false, 'common'),
    makeField('web_card_shadow', false, 'web'),
    makeField('mobile_variant', false, 'mobile'),
];

const ENGLISH = { id: 1, language: 'English', locale: 'en' };
const panelProps = { query: '', languages: [ENGLISH], language: ENGLISH, defaultLanguage: ENGLISH, dataVariables: {} };

function sectionDetails(styleName: string): ISectionDetails {
    return {
        id: 1,
        name: 'demo',
        style: { id: 1, name: styleName, type: 'component', description: '' },
    } as unknown as ISectionDetails;
}

const MOBILE_ONLY: IStyleRegistryEntry = {
    description: 'QA mobile-only plugin style',
    category: 'plugin',
    canHaveChildren: false,
    platforms: ['mobile'],
};

beforeAll(() => {
    extendStyleRegistry({ 'qa-mobile-only': MOBILE_ONLY }, { pluginId: 'qa-tpfwb-pl-section-panels' });
});
afterAll(() => {
    _resetPluginStyleRegistry();
});

describe('SectionInformation', () => {
    it('says a mobile-only style runs on mobile:  a mobile-only style', () => {
        renderWithProviders(<SectionInformation section={sectionDetails('qa-mobile-only')} readOnly={false} />);
        expect(screen.getByText('Runs on: Mobile')).toBeInTheDocument();
    });

    it('shows a Web + Mobile badge for a both-platform style', () => {
        renderWithProviders(<SectionInformation section={sectionDetails('button')} readOnly={false} />);
        expect(screen.getByText('Runs on: Web + Mobile')).toBeInTheDocument();
    });
});

describe('SectionFieldPanels — platform-aware cards', () => {
    beforeEach(() => {
        useSectionFormStore.setState({ properties: {} });
    });

    it('renders Web / Mobile / Properties cards for a both-platform style', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} section={sectionDetails('button')} />);
        expect(screen.getByText('Properties')).toBeInTheDocument();
        expect(screen.getByText('Web properties')).toBeInTheDocument();
        expect(screen.getByText('Mobile properties')).toBeInTheDocument();
    });

    it('hides the Web card on a mobile-only style but keeps the Mobile card', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} section={sectionDetails('qa-mobile-only')} />);
        expect(screen.getByText('Mobile properties')).toBeInTheDocument();
        expect(screen.queryByText('Web properties')).not.toBeInTheDocument();
    });

    it('puts mobile_* fields under the Mobile card only', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} section={sectionDetails('button')} />);
        // The mobile_variant field stub renders once (inside the Mobile card).
        expect(screen.getByText('field:mobile_variant')).toBeInTheDocument();
        expect(screen.getByText('field:web_card_shadow')).toBeInTheDocument();
    });

    // The five settings are fields like the others, but they have their own
    // area: none of them is drawn as a card field, and condition/data_config
    // moved to inline editing — the inspector's Global Fields must no longer
    // offer them.
    it('does not offer condition or data_config in Global fields', () => {
        const props = { ...panelProps, fields: baseFields, section: sectionDetails('button') };
        const { rerender } = renderWithProviders(<SectionFieldPanels {...props} />);
        expect(screen.getByText('Global fields')).toBeInTheDocument();
        for (const query of ['condition', 'data_config']) {
            rerender(<SectionFieldPanels {...props} query={query} />);
            expect(screen.queryByText('Global fields')).not.toBeInTheDocument();
            expect(screen.getByRole('status')).toHaveTextContent('No field found');
        }
    });

    it('never draws a setting as a card field', () => {
        const withSettings: ISectionField[] = [
            ...baseFields,
            makeField('condition', false, 'common'),
            makeField('data_config', false, 'common'),
            makeField('css', false, 'common'),
            makeField('css_mobile', false, 'common'),
            makeField('debug', false, 'common'),
            makeField('track_clicks', false, 'common'),
        ];
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={withSettings} section={sectionDetails('button')} />);

        for (const name of ['condition', 'data_config', 'css', 'css_mobile', 'debug', 'track_clicks']) {
            expect(screen.queryByText(`field:${name}`)).not.toBeInTheDocument();
            expect(screen.queryByText(`content:${name}`)).not.toBeInTheDocument();
        }
        expect(screen.getByText('field:size')).toBeInTheDocument();
    });

    it('edits the options of a select in the option editor, not as a property field', () => {
        const optionFields: ISectionField[] = [
            makeField('options', false, 'common', { type: 'json', value: '[{"value":"a","sort":1}]' }),
            makeField('label', true, 'content'),
        ];
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={optionFields} section={sectionDetails('select')} />);

        expect(screen.getByText('options-editor:options')).toBeInTheDocument();
        expect(screen.queryByText('field:options')).not.toBeInTheDocument();
        expect(screen.getByText('content:label')).toBeInTheDocument();
    });

    it('finds fields by label and help text, opens their group and leaves the others out', () => {
        const fields: ISectionField[] = [
            makeField('label_submit', true, 'content', { title: 'Submit label', help: 'Shown on the save button' }),
            makeField('web_card_shadow', false, 'web'),
        ];
        const props = { ...panelProps, fields, section: sectionDetails('button') };
        const { rerender } = renderWithProviders(<SectionFieldPanels {...props} query="save button" />);
        expect(screen.getByText('content:label_submit')).toBeVisible();
        expect(screen.queryByText('Web properties')).not.toBeInTheDocument();
        // A group that is folded at first opens for its hit.
        rerender(<SectionFieldPanels {...props} query="shadow" />);
        expect(screen.getByText('field:web_card_shadow')).toBeVisible();
        rerender(<SectionFieldPanels {...props} query="" />);
        expect(screen.getByText('field:web_card_shadow')).not.toBeVisible();
    });

    it('switching the mode keeps the other settings', () => {
        const dataViewFields: ISectionField[] = [
            makeField('view_mode', false, 'common'),
            makeField('list_sort', false, 'common'),
            makeField('list_controls', false, 'common'),
            makeField('page_size', false, 'common'),
            makeField('load_record_from', false, 'common'),
            makeField('label_not_found', true, 'content'),
        ];

        useSectionFormStore.setState({
            properties: {
                view_mode: 'list',
                list_sort: '[{"field":"entry_date","direction":"desc"}]',
                list_controls: '[{"id":"status","type":"select","field":"section_1","label":"Status"}]',
                page_size: '25',
                load_record_from: 'record_id',
            },
        });

        const { rerender } = renderWithProviders(
            <SectionFieldPanels {...panelProps} fields={dataViewFields} section={sectionDetails('data-view')} />,
        );
        expect(screen.getByText('field:list_sort')).toBeInTheDocument();
        expect(screen.getByText('field:page_size')).toBeInTheDocument();
        expect(screen.queryByText('field:load_record_from')).not.toBeInTheDocument();

        act(() => {
            useSectionFormStore.setState({
                properties: {
                    ...useSectionFormStore.getState().properties,
                    view_mode: 'record',
                },
            });
        });
        rerender(
            <SectionFieldPanels {...panelProps} fields={dataViewFields} section={sectionDetails('data-view')} />,
        );
        expect(screen.queryByText('field:list_sort')).not.toBeInTheDocument();
        expect(screen.queryByText('field:page_size')).not.toBeInTheDocument();
        expect(screen.getByText('field:load_record_from')).toBeInTheDocument();

        const stored = useSectionFormStore.getState().properties;
        expect(stored.list_sort).toBe('[{"field":"entry_date","direction":"desc"}]');
        expect(stored.list_controls).toBe('[{"id":"status","type":"select","field":"section_1","label":"Status"}]');
        expect(stored.page_size).toBe('25');

        act(() => {
            useSectionFormStore.setState({
                properties: {
                    ...useSectionFormStore.getState().properties,
                    view_mode: 'list',
                },
            });
        });
        rerender(
            <SectionFieldPanels {...panelProps} fields={dataViewFields} section={sectionDetails('data-view')} />,
        );
        expect(screen.getByText('field:list_sort')).toBeInTheDocument();
        expect(useSectionFormStore.getState().properties.page_size).toBe('25');
    });
});
