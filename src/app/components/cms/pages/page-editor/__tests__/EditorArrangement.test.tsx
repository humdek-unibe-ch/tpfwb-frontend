/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { PAGE_EDITOR_TREE_WIDTH, useInspectorStore } from '../../../../../../store/inspectorStore';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { EditorArrangement } from '../EditorArrangement';

const tree = <div>the tree</div>;
const settings = <div>the settings</div>;

beforeEach(() => useInspectorStore.setState({ pageEditorTreeWidth: PAGE_EDITOR_TREE_WIDTH }));

describe('EditorArrangement', () => {
    it('shows tree and settings side by side with a line one can move, and keeps the width in the browser', () => {
        renderWithProviders(<EditorArrangement isPhone={false} tree={tree} settings={settings} />);
        expect(screen.getByText('the tree')).toBeInTheDocument();
        expect(screen.getByText('the settings')).toBeInTheDocument();
        expect(screen.getByRole('separator', { name: 'Resize settings' })).toBeInTheDocument();

        useInspectorStore.getState().setPageEditorTreeWidth(612);
        expect(JSON.parse(localStorage.getItem('inspector-state') ?? '{}')).toMatchObject({ state: { pageEditorTreeWidth: 612 } });
        // A width that cannot be read never breaks the screen.
        useInspectorStore.getState().setPageEditorTreeWidth(Number.NaN);
        expect(useInspectorStore.getState().pageEditorTreeWidth).toBe(612);
    });

    it('shows one area at a time on a phone', () => {
        const open = renderWithProviders(<EditorArrangement isPhone tree={tree} settings={settings} />);
        expect(screen.getByText('the settings')).toBeInTheDocument();
        expect(screen.queryByText('the tree')).toBeNull();
        open.unmount();
        renderWithProviders(<EditorArrangement isPhone tree={tree} settings={null} />);
        expect(screen.getByText('the tree')).toBeInTheDocument();
    });
});
