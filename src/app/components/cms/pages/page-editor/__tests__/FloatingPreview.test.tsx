/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { FloatingPreview } from '../FloatingPreview';

const page = (
    <>
        <div id="section-1">one</div>
        <div id="section-2">two</div>
    </>
);

const panel = () => screen.getByRole('dialog', { name: 'Preview' });
const framed = () => [...document.querySelectorAll('[data-preview-frame]')].map((element) => element.id);

function preview(over: Partial<ComponentProps<typeof FloatingPreview>> = {}) {
    return (
        <FloatingPreview mode="Draft" isPhone={false} followId={1} onClose={vi.fn()} {...over}>
            {over.children ?? page}
        </FloatingPreview>
    );
}

describe('FloatingPreview', () => {
    it('frames the open section and moves the frame with it, also when it is drawn later', async () => {
        const { rerender } = renderWithProviders(preview());
        expect(screen.getByText('Draft')).toBeInTheDocument();
        expect(framed()).toEqual(['section-1']);
        rerender(preview({ followId: 2 }));
        expect(framed()).toEqual(['section-2']);
        rerender(preview({ followId: 3 }));
        expect(framed()).toEqual([]);
        rerender(preview({ followId: 3, children: <div id="section-3">three</div> }));
        await vi.waitFor(() => expect(framed()).toEqual(['section-3']));
    });

    it('closes once with Esc, but not while a dialog above it is open', () => {
        const onClose = vi.fn();
        renderWithProviders(preview({ onClose }));
        const dialog = document.createElement('div');
        dialog.setAttribute('aria-modal', 'true');
        document.body.append(dialog);
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();
        dialog.remove();
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('starts at the bottom right and never leaves the window when it is moved', () => {
        renderWithProviders(preview());
        expect(panel().style.width).toBe('460px');
        expect(panel().style.height).toBe('560px');
        expect(panel().style.left).toBe(`${window.innerWidth - 460 - 24}px`);
        const head = screen.getByText('Draft').parentElement as HTMLElement;
        head.setPointerCapture = vi.fn();
        fireEvent.pointerDown(head, { clientX: 500, clientY: 300 });
        fireEvent.pointerMove(head, { clientX: 490, clientY: 300 });
        expect(panel().style.left).toBe(`${window.innerWidth - 460 - 34}px`);
        fireEvent.pointerMove(head, { clientX: -5000, clientY: -5000 });
        expect(panel().style.left).toBe('0px');
        expect(panel().style.top).toBe('0px');
        fireEvent.pointerUp(head);
        fireEvent.pointerMove(head, { clientX: 900, clientY: 300 });
        expect(panel().style.left).toBe('0px');
    });

    it('fills the work area on a phone, and offers Full only to who may open it', () => {
        const { unmount } = renderWithProviders(preview({ isPhone: true, mode: 'Published' }));
        expect(panel()).toHaveAttribute('data-phone', 'true');
        expect(panel().style.width).toBe('');
        expect(screen.getByText('Published')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Full' })).toBeNull();
        unmount();

        renderWithProviders(preview({ fullHref: '/admin/preview/home' }));
        expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('href', '/admin/preview/home');
        expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('target', '_blank');
    });

    it('scrolls the page inside the panel, not the panel around it', () => {
        const style = { overflowY: 'auto' as const };
        const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
        const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(this: HTMLElement) {
            return { top: this.id === 'section-1' ? 500 : 0 } as DOMRect;
        });
        renderWithProviders(preview({ children: <div data-testid="inner" style={style}><div id="section-1">one</div></div> }));
        expect(screen.getByTestId('inner').scrollTop).toBe(484);
        expect(screen.getByTestId('inner').parentElement?.scrollTop).toBe(0);
        rect.mockRestore();
        height.mockRestore();
    });
});
