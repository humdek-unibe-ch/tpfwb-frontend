/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Tooltip, UnstyledButton } from '@mantine/core';
import { IconDatabase, IconFilter } from '@tabler/icons-react';
import type { IEditorSection } from './editor.types';
import classes from './SectionRow.module.css';

interface ISectionSignsProps {
    section: IEditorSection;
    /** Without it the sign is text, for a person who may only read. */
    onCondition?: () => void;
    onData?: () => void;
}

/** What says at a glance that a section has a condition or loads data; nothing when neither is set. */
export function SectionSigns({ section, onCondition, onData }: ISectionSignsProps) {
    const { condition, dataSources } = section;
    if (condition.length === 0 && dataSources.length === 0) return null;
    return (
        <span className={classes.signs} data-section-signs>
            {condition.length > 0 && (
                <Sign
                    icon={<IconFilter size={14} />}
                    label={everyRule('Shown only when:', condition)}
                    onClick={onCondition}
                />
            )}
            {dataSources.length > 0 && (
                <Sign
                    icon={<IconDatabase size={14} />}
                    label={everyRule('Loads:', dataSources)}
                    onClick={onData}
                />
            )}
        </span>
    );
}

/** One rule in the same line, more of them each in a line of its own. */
function everyRule(start: string, rules: string[]): string {
    return rules.length === 1 ? `${start} ${rules[0]}` : [start, ...rules].join('\n');
}

interface ISignProps {
    icon: React.ReactNode;
    label: string;
    onClick?: () => void;
}

function Sign({ icon, label, onClick }: ISignProps) {
    return (
        <Tooltip label={label} multiline maw={360} classNames={{ tooltip: classes.rules }} events={{ hover: true, focus: true, touch: true }}>
            {onClick ? (
                <UnstyledButton className={classes.sign} aria-label={label} onClick={onClick}>{icon}</UnstyledButton>
            ) : (
                <span className={classes.sign} role="note" tabIndex={0} aria-label={label}>{icon}</span>
            )}
        </Tooltip>
    );
}
