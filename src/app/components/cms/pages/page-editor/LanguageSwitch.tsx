/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Menu } from '@mantine/core';
import { IconChevronDown, IconLanguage } from '@tabler/icons-react';
import type { IEditorLanguage } from './editor.types';
import classes from './LanguageSwitch.module.css';

interface ILanguageSwitchProps {
    languages: IEditorLanguage[];
    /** The id of the language one edits now. */
    value: number;
    onChange: (id: number) => void;
}

/** Which language the texts are edited in: the current one, which opens the list. The same for two and for ten. */
export function LanguageSwitch({ languages, value, onChange }: ILanguageSwitchProps) {
    const current = languages.find((language) => language.id === value) ?? languages[0];
    return (
        <Menu position="bottom-end">
            <Menu.Target>
                <Button
                    variant="default"
                    aria-label={`Language: ${current.name}`}
                    leftSection={<IconLanguage size={16} />}
                    rightSection={<IconChevronDown size={14} />}
                >
                    {current.name}
                </Button>
            </Menu.Target>
            <Menu.Dropdown>
                <Menu.RadioGroup value={String(current.id)} onChange={(id) => onChange(Number(id))}>
                    {languages.map(({ id, code, name }) => (
                        <Menu.RadioItem
                            key={id}
                            value={String(id)}
                            closeMenuOnClick
                            rightSection={<span className={classes.code}>{code}</span>}
                        >
                            {name}
                        </Menu.RadioItem>
                    ))}
                </Menu.RadioGroup>
            </Menu.Dropdown>
        </Menu>
    );
}
