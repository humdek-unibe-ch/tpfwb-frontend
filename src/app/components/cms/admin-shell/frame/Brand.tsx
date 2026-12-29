/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import Image from 'next/image';
import { useComputedColorScheme } from '@mantine/core';
import { BRAND_ASSETS, BRAND_NAME } from '../../../../../config/brand.config';
import classes from './AdminFrame.module.css';

/** The logo alone; `alt` names it where the product name does not stand beside it. */
export function BrandMark({ alt = '', onDark = false }: { alt?: string; onDark?: boolean }) {
    const isDark = useComputedColorScheme('light') === 'dark' || onDark;
    return <Image src={isDark ? BRAND_ASSETS.logoNegative : BRAND_ASSETS.logo} alt={alt} width={26} height={26} />;
}

/** The left top corner: the logo and the name, nothing else. */
export function Brand() {
    return (
        <div className={classes.brand}>
            <BrandMark />
            <span className={classes.product}>{BRAND_NAME}</span>
        </div>
    );
}
