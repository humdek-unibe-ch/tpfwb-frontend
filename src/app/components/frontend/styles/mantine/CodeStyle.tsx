/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type React from 'react';
import { Code, luminance, parseThemeColor, useMantineTheme, type MantineTheme } from '@mantine/core';
import { type ICodeStyle } from '../../../../../types/common/styles.types';

/**
 * Props interface for CodeStyle component
 */
/**
 * Props interface for ICodeStyle component
 */
interface ICodeStyleProps {
    style: ICodeStyle;
    styleProps: Record<string, string>;
    cssClass: string;
}

/**
 * Mantine Code uses `color` as the background only. Black and white reach the same contrast on a colour of
 * luminance 0.179, so the better one of the two is always at least 4.5:1.
 */
function readableTextColor(background: string, theme: MantineTheme): string {
    return luminance(parseThemeColor({ color: background, theme }).value) > 0.179
        ? 'var(--mantine-color-black)'
        : 'var(--mantine-color-white)';
}

/**
 * CodeStyle component renders a Mantine Code component for displaying code snippets.
 * Supports block or inline display with customizable colors.
 *
 * @component
 * @param {ICodeStyleProps} props - Component props
 * @returns {JSX.Element} Rendered Mantine Code with styled configuration
 */
const CodeStyle: React.FC<ICodeStyleProps> = ({ style, styleProps, cssClass }) => {
    const theme = useMantineTheme();
    // Extract field values using the new unified field structure
    const codeBlock = style.code_block?.content === '1';
    const color = style.color?.content || undefined;
    const radiusToken = style.radius?.content;

    // Build style object — map the shared radius token onto the block corners.
    const styleObj: React.CSSProperties = {};
    if (radiusToken) {
        styleObj.borderRadius =
            radiusToken === 'none' ? 0 : radiusToken === 'full' ? '9999px' : `var(--mantine-radius-${radiusToken})`;
    }
    if (color) {
        styleObj.color = readableTextColor(color, theme);
    }

    // Get code content from any available field
    const codeContent = style.content?.content || '';

    if (codeBlock) {
        return (
            <Code
                block
                color={color}
                {...styleProps} className={cssClass}
                style={styleObj}
            >
                {codeContent}
            </Code>
        );
    } else {
        return (
            <Code
                color={color}
                {...styleProps} className={cssClass}
                style={styleObj}
            >
                {codeContent}
            </Code>
        );
    }
};

export default CodeStyle;
