/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Badge, Button, Menu, Tooltip } from '@mantine/core';
import {
    IconCircleCheck, IconCircleDashed, IconChevronDown, IconDeviceLaptop, IconDots, IconExternalLink, IconEye, IconPencil,
} from '@tabler/icons-react';
import { PageHeader } from '../../../shared/common/PageHeader';
import type { IEditorRights, TPageState } from './editor.types';
import { IconAction } from './IconAction';
import { ReasonButton } from './ReasonButton';
import classes from './EditorTitleRow.module.css';

interface IEditorTitleRowProps {
    name: string;
    /** Null = not known yet. */
    state: TPageState | null;
    lastPublished: string | null;
    rights: IEditorRights;
    isUnsaved: boolean;
    /** Why publishing and deleting are off for now: somebody else edits the page. */
    lockReason: string | null;
    webHref: string;
    /** Left out for a person who may not open it. */
    livePreviewHref?: string;
    isPreviewOpen: boolean;
    isPublishing: boolean;
    onPreview: () => void;
    onPublish: () => void;
    onCompare: () => void;
    onVersions: () => void;
    onExport: () => void;
    onCreateChild: () => void;
    onDelete: () => void;
}

const STATES: Record<TPageState, { word: string; icon: ReactNode }> = {
    published: { word: 'Published', icon: <IconCircleCheck size={14} /> },
    changed: { word: 'Unpublished changes', icon: <IconPencil size={14} /> },
    never: { word: 'Not published yet', icon: <IconCircleDashed size={14} /> },
};

function publishReason(state: TPageState | null): string | null {
    if (state === null) return 'Checking for changes';
    return state === 'published' ? 'Nothing to publish' : null;
}

/** The page's name with its state, and what one does with the whole page: look at it, publish it, the rest in dots. */
export function EditorTitleRow(props: IEditorTitleRowProps) {
    const { name, state, rights, isUnsaved, lockReason, webHref, livePreviewHref, isPreviewOpen, isPublishing } = props;
    const reason = lockReason ?? publishReason(state);

    return (
        <PageHeader title={name} titleSuffix={rights.canReadVersions && state && <StateBadge {...props} state={state} />}>
            <WordLink word="Open web page" icon={<IconExternalLink size={16} />} href={webHref} />
            {livePreviewHref && <WordLink word="Live preview" icon={<IconDeviceLaptop size={16} />} href={livePreviewHref} />}
            <Tooltip label="Preview">
                <Button
                    variant="default"
                    className={classes.wordButton}
                    aria-label="Preview"
                    aria-pressed={isPreviewOpen}
                    onClick={props.onPreview}
                >
                    <IconEye size={16} />
                    <span className={classes.word}>Preview</span>
                </Button>
            </Tooltip>
            {rights.canPublish && (
                <ReasonButton
                    variant={reason === null && !isUnsaved ? 'filled' : 'default'}
                    reason={reason}
                    loading={isPublishing}
                    onClick={props.onPublish}
                    data-testid="page-publish-button"
                >
                    Publish
                </ReasonButton>
            )}
            <PageMenu {...props} />
        </PageHeader>
    );
}

/** Opens a page in a new tab: icon and word; on a phone only the icon is left. */
function WordLink({ word, icon, href }: { word: string; icon: ReactNode; href: string }) {
    return (
        <Tooltip label={`${word} in a new tab`}>
            <Button component="a" href={href} target="_blank" rel="noopener noreferrer" variant="default" aria-label={word}>
                {icon}
                <span className={classes.word}>{word}</span>
            </Button>
        </Tooltip>
    );
}

type TStateBadgeProps = Pick<IEditorTitleRowProps, 'lastPublished' | 'rights' | 'onCompare' | 'onVersions'> & { state: TPageState };

function StateBadge({ state, lastPublished, rights, onCompare, onVersions }: TStateBadgeProps) {
    const { word, icon } = STATES[state];
    return (
        <Menu position="bottom-start">
            <Menu.Target>
                <Badge
                    component="button"
                    type="button"
                    size="lg"
                    className={classes.state}
                    data-state={state}
                    leftSection={icon}
                    rightSection={<IconChevronDown size={14} />}
                >
                    {word}
                </Badge>
            </Menu.Target>
            <Menu.Dropdown>
                <Menu.Label>{lastPublished ? `Last published ${lastPublished}` : 'Never published'}</Menu.Label>
                {state === 'changed' && rights.canCompare && <Menu.Item onClick={onCompare}>Compare</Menu.Item>}
                <Menu.Item onClick={onVersions}>Version history</Menu.Item>
            </Menu.Dropdown>
        </Menu>
    );
}

function PageMenu({ rights, lockReason, onExport, onCreateChild, onDelete }: IEditorTitleRowProps) {
    const isLocked = lockReason !== null;
    if (!rights.canExport && !rights.canCreatePage && !rights.canDeletePage) return null;

    return (
        <Menu position="bottom-end">
            <Menu.Target>
                <IconAction label="More for this page" className={classes.dots}><IconDots size={16} /></IconAction>
            </Menu.Target>
            <Menu.Dropdown>
                {rights.canExport && <Menu.Item onClick={onExport}>Export all sections</Menu.Item>}
                {rights.canCreatePage && <Menu.Item onClick={onCreateChild}>Create child page</Menu.Item>}
                {rights.canDeletePage && (
                    <>
                        {(rights.canExport || rights.canCreatePage) && <Menu.Divider />}
                        <Tooltip label={lockReason} disabled={!isLocked} events={{ hover: true, focus: true, touch: true }}>
                            <Menu.Item
                                color="red"
                                data-disabled={isLocked || undefined}
                                aria-disabled={isLocked || undefined}
                                closeMenuOnClick={!isLocked}
                                onClick={isLocked ? undefined : onDelete}
                                data-testid="page-delete-button"
                            >
                                Delete page
                            </Menu.Item>
                        </Tooltip>
                    </>
                )}
            </Menu.Dropdown>
        </Menu>
    );
}
