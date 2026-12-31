/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId, type JSX, type ReactNode } from 'react';
import { Anchor } from '@mantine/core';
import Link from 'next/link';
import classes from './BlockCard.module.css';

export interface IBlockCardProps {
    title: string;
    /** Stands at the foot of the card, on one line with the links of the cards beside it. */
    link?: { label: string; href: string };
    children: ReactNode;
}

/** A card with a head: the same head as the other screens, an optional link at its foot. */
export function BlockCard({ title, link, children }: IBlockCardProps): JSX.Element {
    const id = useId();
    return (
        <section className={classes.card} aria-labelledby={id}>
            <div className={classes.head}>
                <h2 id={id} className={classes.title}>
                    {title}
                </h2>
            </div>
            <div className={classes.body}>{children}</div>
            {link ? (
                <div className={classes.foot}>
                    <Anchor className={classes.link} component={Link} href={link.href} underline="always">
                        {link.label}
                    </Anchor>
                </div>
            ) : null}
        </section>
    );
}
