/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Group, Text, useComputedColorScheme } from '@mantine/core';
import Image from 'next/image';
import { BRAND_ASSETS, BRAND_NAME } from '../../../../config/brand.config';

interface BrandLogoProps {
  size?: number;
  /**
   * Compact renders a small logo mark + small product name on one tight row —
   * used in the admin navbar header where vertical space is precious.
   */
  variant?: 'default' | 'compact';
}

export function BrandLogo({ size = 30, variant = 'default' }: BrandLogoProps) {
  // useComputedColorScheme resolves 'auto' to the actual light/dark surface;
  // colorScheme alone stays 'auto' and would keep the black mark on a dark UI.
  const computedColorScheme = useComputedColorScheme('light');

  const logoSrc =
    computedColorScheme === 'dark'
      ? BRAND_ASSETS.logoNegative
      : BRAND_ASSETS.logo;
  const isCompact = variant === 'compact';
  const markSize = isCompact ? Math.min(size, 24) : size;

  return (
    <Group gap={isCompact ? 8 : 'xs'} wrap="nowrap">
      <Image
        src={logoSrc}
        // Compact sits next to the visible product name; empty alt avoids
        // a duplicate accessible name (brief P2 sidebar header).
        alt={isCompact ? '' : BRAND_NAME}
        width={markSize}
        height={markSize}
        className="object-contain"
      />
      <Text fw={isCompact ? 600 : 700} size={isCompact ? 'sm' : 'xl'} lh={1}>
        {BRAND_NAME}
      </Text>
    </Group>
  );
}
