/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Kbd, Menu, Text, TextInput, Title, Tooltip } from '@mantine/core';
import { IconArrowLeft, IconDots, IconSearch, IconX } from '@tabler/icons-react';
import { isTypingTarget } from '../../shared/inspector-search';
import { IconAction } from './IconAction';
import { ReasonButton } from './ReasonButton';
import classes from './SettingsFrame.module.css';

interface ISettingsFrameProps {
    icon: ReactNode;
    name: string;
    kind?: string;
    isUnsaved: boolean;
    isSaving: boolean;
    canEdit: boolean;
    onSave: () => void;
    /** The settings fill a phone: Back stands in the place of the icon. */
    onBack?: () => void;
    menu: { label: string; onClick: () => void; isDanger?: boolean }[];
    /** The switch of the language (`LanguageSwitch`); it stays in view while the fields scroll. */
    language?: ReactNode;
    /** The fields that fit what is typed in "Search fields" (empty = all of them). */
    children: (query: string) => ReactNode;
}

/** The settings of a section or of the page: a head that stays, and below it the fields, which scroll. */
export function SettingsFrame({
    icon, name, kind, isUnsaved, isSaving, canEdit, onSave, onBack, menu, language, children,
}: ISettingsFrameProps) {
    const searchRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');

    useEffect(() => {
        const goWithSlash = (event: KeyboardEvent) => {
            if (event.key !== '/' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
            if (isTypingTarget(event.target) || document.querySelector('[aria-modal="true"]')) return;
            event.preventDefault();
            searchRef.current?.focus();
        };
        window.addEventListener('keydown', goWithSlash);
        return () => window.removeEventListener('keydown', goWithSlash);
    }, []);

    const hasButtons = canEdit || menu.length > 0;

    return (
        <div className={classes.frame}>
            <div className={classes.head} data-phone={onBack ? true : undefined} data-bare={!hasButtons || undefined}>
                {onBack ? (
                    <Button
                        variant="subtle"
                        size="compact-sm"
                        className={classes.start}
                        leftSection={<IconArrowLeft size={16} />}
                        onClick={onBack}
                    >
                        Back
                    </Button>
                ) : (
                    <span className={classes.start} aria-hidden="true">{icon}</span>
                )}
                <div className={classes.names}>
                    <Title order={2} className={classes.name} title={name}>{name}</Title>
                    {kind && <Text span size="xs" c="dimmed" className={classes.kind}>{kind}</Text>}
                </div>
                {canEdit && (
                    <span className={classes.unsaved} role="status">
                        {isUnsaved && <span className={classes.unsavedWords}>Unsaved changes</span>}
                    </span>
                )}
                {language && <div className={classes.language}>{language}</div>}
                {hasButtons && <div className={classes.buttons} data-ends-with-icon={menu.length > 0 || undefined}>
                    {canEdit && (
                        <ReasonButton
                            variant={isUnsaved ? 'filled' : 'default'}
                            reason={isUnsaved ? null : 'Nothing to save'}
                            loading={isSaving}
                            onClick={onSave}
                        >
                            Save
                        </ReasonButton>
                    )}
                    {menu.length > 0 && (
                        <Menu position="bottom-end">
                            <Menu.Target>
                                <IconAction label="More for these settings"><IconDots size={16} /></IconAction>
                            </Menu.Target>
                            <Menu.Dropdown>
                                {menu.map(({ label, onClick, isDanger }) => (
                                    <Menu.Item key={label} color={isDanger ? 'red' : undefined} onClick={onClick}>
                                        {label}
                                    </Menu.Item>
                                ))}
                            </Menu.Dropdown>
                        </Menu>
                    )}
                </div>}
            </div>
            <div className={classes.search}>
                <Tooltip label="Search the fields below by name or help ( / )" openDelay={400} disabled={query !== ''}>
                <TextInput
                    aria-keyshortcuts="/"
                    ref={searchRef}
                    type="search"
                    classNames={{ input: classes.searchInput }}
                    aria-label="Search fields"
                    placeholder="Search fields"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape' || query === '') return;
                        // Taken: Esc clears the search first, the settings close only with the next press.
                        event.preventDefault();
                        setQuery('');
                    }}
                    leftSection={<IconSearch size={16} />}
                    rightSectionPointerEvents="all"
                    rightSection={query === '' ? <Kbd aria-hidden="true">/</Kbd> : (
                        <IconAction label="Clear search" onClick={() => setQuery('')}><IconX size={16} /></IconAction>
                    )}
                />
                </Tooltip>
            </div>
            <div className={classes.body}>{children(query)}</div>
        </div>
    );
}
