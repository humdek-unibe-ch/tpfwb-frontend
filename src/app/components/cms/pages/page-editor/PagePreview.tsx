/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, type ReactNode } from 'react';
import { LanguageContext, useOptionalLanguageContext } from '../../../contexts/language-context';
import { usePreviewMode } from '../../../contexts/PreviewModeContext';
import { LivePreviewWebPane } from '../../live-preview/LivePreviewWebPane';
import { FloatingPreview } from './FloatingPreview';

interface IPagePreviewProps {
    keyword: string;
    languageId: number;
    onLanguage: (id: number) => void;
    followId: number | null;
    isPhone: boolean;
    fullHref?: string;
    onClose: () => void;
}

/** The page as visitors see it, floating over the editor: what is saved, in the language one edits. */
export function PagePreview({ keyword, languageId, onLanguage, followId, isPhone, fullHref, onClose }: IPagePreviewProps) {
    const { isPreviewMode } = usePreviewMode();
    return (
        <FloatingPreview
            mode={isPreviewMode ? 'Draft' : 'Published'}
            isPhone={isPhone}
            followId={followId}
            fullHref={fullHref}
            onClose={onClose}
        >
            <InLanguage languageId={languageId} onLanguage={onLanguage}>
                {/* It is only looked at: a link in the page leads nowhere. */}
                <LivePreviewWebPane keyword={keyword} onNavigate={() => undefined} />
            </InLanguage>
        </FloatingPreview>
    );
}

/** What is inside speaks this language; the person's own language stays as it is. */
function InLanguage({ languageId, onLanguage, children }: { languageId: number; onLanguage: (id: number) => void; children: ReactNode }) {
    const outside = useOptionalLanguageContext();
    const inside = useMemo(
        () => outside && { ...outside, currentLanguageId: languageId, setCurrentLanguageId: onLanguage },
        [outside, languageId, onLanguage],
    );
    return <LanguageContext.Provider value={inside}>{children}</LanguageContext.Provider>;
}
