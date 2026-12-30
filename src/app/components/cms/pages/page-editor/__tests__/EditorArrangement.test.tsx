/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { DEVICE_COOKIES } from '../../../../../../config/cookie-names';
import { readCookieValue } from '../../../../../../utils/auth.utils';
import { resetDeviceStores } from '../../../../../store/deviceStore';
import { setPageEditorTreeWidth } from '../../../../../../store/inspectorStore';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { EditorArrangement } from '../EditorArrangement';

const tree = <div>the tree</div>;
const settings = <div>the settings</div>;

beforeEach(() => resetDeviceStores());

describe('EditorArrangement', () => {
    it('shows tree and settings side by side with a line one can move, and keeps the width on the device', () => {
        renderWithProviders(<EditorArrangement isPhone={false} tree={tree} settings={settings} />);
        expect(screen.getByText('the tree')).toBeInTheDocument();
        expect(screen.getByText('the settings')).toBeInTheDocument();
        expect(screen.getByRole('separator', { name: 'Resize settings' })).toBeInTheDocument();

        act(() => setPageEditorTreeWidth(612));
        expect(readCookieValue(DEVICE_COOKIES.tree)).toBe('612');
        // A width that cannot be read never breaks the screen.
        act(() => setPageEditorTreeWidth(Number.NaN));
        expect(readCookieValue(DEVICE_COOKIES.tree)).toBe('612');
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
