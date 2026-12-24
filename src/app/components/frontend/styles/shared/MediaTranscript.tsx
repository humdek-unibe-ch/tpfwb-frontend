/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useSystemText } from '../../../../../hooks/useSystemText';
import { sanitizeHtmlForBlock } from '../../../../../utils/html-sanitizer.utils';

function transcriptIsEmpty(html: string | null | undefined): boolean {
    if (html == null || html === '') {
        return true;
    }
    return html.replace(/<[^>]*>|&nbsp;|\s/g, '') === '';
}

export function MediaTranscript({ html }: { html: string | null | undefined }) {
    const t = useSystemText();
    if (transcriptIsEmpty(html) || html == null) {
        return null;
    }
    return (
        <details>
            <summary>{t('web.media.transcript')}</summary>
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtmlForBlock(html) }} />
        </details>
    );
}
