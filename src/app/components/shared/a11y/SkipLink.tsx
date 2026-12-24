/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import classes from './SkipLink.module.css';

export function SkipLink({ label }: { label: string }) {
    return (
        <a href="#main-content" className={classes.skipLink}>
            {label}
        </a>
    );
}
