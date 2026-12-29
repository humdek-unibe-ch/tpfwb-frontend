/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import type { ReactNode } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

/**
 * Regression coverage for the section-inspector crash:
 *   "Cannot read properties of null (reading 'cached')" at MentionEditor.useEffect.
 *
 * Tiptap v3 nulls the editor schema in destroy(), so calling editor.getHTML() on a
 * destroyed-but-still-referenced instance throws. That instance is handed to us while
 * the section inspector remounts the field on a language switch. The value-sync effect
 * must mirror Tiptap's own bindings and bail out when editor.isDestroyed is true.
 *
 * useEditor is stubbed with a fake editor whose getHTML() throws exactly like the real
 * one when destroyed, so the guard is what keeps the render from crashing. @mantine/tiptap
 * is stubbed so the test isolates our effect rather than the Tiptap view lifecycle.
 */
const editorMock = vi.hoisted(() => {
    const setContent = vi.fn();
    const editor: {
        isDestroyed: boolean;
        html: string;
        text: string;
        getHTML: ReturnType<typeof vi.fn>;
        getText: ReturnType<typeof vi.fn>;
        commands: { setContent: ReturnType<typeof vi.fn> };
        setEditable: ReturnType<typeof vi.fn>;
    } = {
        isDestroyed: false,
        html: '<p></p>',
        text: '',
        getHTML: vi.fn(() => {
            if (editor.isDestroyed) {
                throw new TypeError("Cannot read properties of null (reading 'cached')");
            }
            return editor.html;
        }),
        // Single-line mode syncs via getText() (the stored token form); model it
        // so the value-sync skip path is exercised the same way the editor does.
        getText: vi.fn(() => editor.text),
        commands: { setContent },
        setEditable: vi.fn(),
    };
    const options: { onUpdate?: (event: { editor: unknown }) => void } = {};
    return { editor, setContent, options };
});

vi.mock('@tiptap/react', () => ({
    useEditor: (options: typeof editorMock.options) => {
        editorMock.options.onUpdate = options.onUpdate;
        return editorMock.editor;
    },
}));

vi.mock('@mantine/tiptap', () => ({
    RichTextEditor: Object.assign(({ children }: { children?: ReactNode }) => <div>{children}</div>, {
        Content: () => <div data-testid="mention-content" />,
    }),
    Link: {},
}));

import { ReadOnlyContext } from '../../common/read-only-context';
import { MentionEditor } from '../MentionEditor';

describe('MentionEditor external value sync', () => {
    beforeEach(() => {
        editorMock.editor.isDestroyed = false;
        editorMock.editor.html = '<p></p>';
        editorMock.editor.text = '';
        editorMock.editor.getHTML.mockClear();
        editorMock.editor.getText.mockClear();
        editorMock.setContent.mockClear();
    });

    afterEach(() => cleanup());

    it('does not read a destroyed editor when the external value changes', () => {
        editorMock.editor.isDestroyed = true;

        expect(() =>
            renderWithProviders(
                <MentionEditor value="hello {{name}}" onChange={() => {}} singleLineMode showToolbar={false} />,
            ),
        ).not.toThrow();

        expect(editorMock.editor.getHTML).not.toHaveBeenCalled();
        expect(editorMock.setContent).not.toHaveBeenCalled();
    });

    it('pushes a changed external value into a live editor', () => {
        editorMock.editor.html = '<p>old</p>';

        renderWithProviders(
            <MentionEditor value="new value" onChange={() => {}} singleLineMode showToolbar={false} />,
        );

        expect(editorMock.setContent).toHaveBeenCalledWith('new value', { emitUpdate: false });
    });

    it('keeps what is typed at the moment a new value was set', () => {
        editorMock.editor.text = 'old';
        const onChange = vi.fn();
        renderWithProviders(<MentionEditor value="new value" onChange={onChange} singleLineMode showToolbar={false} />);
        expect(editorMock.setContent).toHaveBeenCalled();

        editorMock.editor.text = 'typed';
        editorMock.options.onUpdate?.({ editor: editorMock.editor });
        expect(onChange).toHaveBeenCalledWith('typed');
    });

    it('follows the right to edit, which comes after the editor is drawn', () => {
        const inBlock = (isReadOnly: boolean) => (
            <ReadOnlyContext.Provider value={isReadOnly}>
                <MentionEditor value="" onChange={() => {}} singleLineMode showToolbar={false} />
            </ReadOnlyContext.Provider>
        );
        const { rerender } = renderWithProviders(inBlock(true));
        expect(editorMock.editor.setEditable).toHaveBeenLastCalledWith(false, false);
        rerender(inBlock(false));
        expect(editorMock.editor.setEditable).toHaveBeenLastCalledWith(true, false);
    });

    it('leaves a live editor untouched when the value already matches', () => {
        // Single-line mode compares the stored token form via getText().
        editorMock.editor.text = 'already in sync';

        renderWithProviders(
            <MentionEditor value="already in sync" onChange={() => {}} singleLineMode showToolbar={false} />,
        );

        expect(editorMock.setContent).not.toHaveBeenCalled();
    });
});
