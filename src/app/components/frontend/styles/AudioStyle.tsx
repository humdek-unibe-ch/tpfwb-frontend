/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type React from 'react';
import { Box } from '@mantine/core';
import { type IAudioStyle } from '../../../../types/common/styles.types';
import { getAssetUrl } from '../../../../utils/asset-url.utils';
import { useSystemText } from '../../../../hooks/useSystemText';
import { MediaTranscript } from './shared/MediaTranscript';

/**
 * Props interface for IAudioStyle component
 */
interface IAudioStyleProps {
    style: IAudioStyle;
    styleProps: Record<string, unknown>;
    cssClass: string;
}

const AudioStyle: React.FC<IAudioStyleProps> = ({ style, cssClass }) => {
    const t = useSystemText();
    const alt = style.alt?.content;
    const transcript = style.transcript?.content;
    // Get audio sources - handle both array and JSON string formats
    let sources: Array<{ source?: string; src?: string; type?: string }> = [];
    try {
        const sourcesContent = style.sources?.content;
        if (Array.isArray(sourcesContent)) {
            sources = sourcesContent as Array<{ source?: string; src?: string; type?: string }>;
        } else if (sourcesContent && typeof sourcesContent === 'string') {
            const stringContent = sourcesContent as string;
            if (stringContent.trim()) {
                sources = JSON.parse(stringContent);
            }
        }
    } catch {

        sources = [];
    }

    // Playback toggles ('0' | '1'); controls default ON.
    const controls = style.has_controls?.content !== '0';
    const loop = style.media_loop?.content === '1';
    const autoPlay = style.media_autoplay?.content === '1';

    return (
        <Box className={cssClass || style.css || ''}>
            <audio
                controls={controls}
                loop={loop}
                autoPlay={autoPlay}
                className="w-full"
                aria-label={alt || undefined}
            >
                {sources.map((source, index: number) => (
                    <source 
                        key={index} 
                        src={getAssetUrl(source.source || source.src || '') || undefined}
                        type={source.type} 
                    />
                ))}
                {t('web.audio.browser_does_not_support')}
            </audio>
            <MediaTranscript html={transcript} />
        </Box>
    );
};

export default AudioStyle; 