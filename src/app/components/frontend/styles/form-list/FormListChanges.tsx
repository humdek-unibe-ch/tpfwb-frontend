/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Anchor, Badge, Group, Image, Stack, Text } from '@mantine/core';
import type {
    IFormListHistoricalFile,
    TFormListChange,
} from '../../../../../shared';
import { useSystemText, type TSystemText } from '../../../../../hooks/useSystemText';
import styles from './FormList.module.css';

/** The locale of a cell is worth naming only when it has one (id 0: a cell without a locale). */
function languageBadge(languageId: number, t: TSystemText) {
    return languageId > 0
        ? <Badge size="xs" variant="outline">{t('web.form_list.language')} {languageId}</Badge>
        : null;
}

function changeWords(t: TSystemText): Record<TFormListChange['change'], string> {
    return {
        added: t('web.form_list.added'),
        changed: t('web.form_list.changed'),
        removed: t('web.form_list.removed'),
    };
}

const IMAGE_NAME = /\.(jpe?g|png|gif|webp)$/i;

function looksLikeImage(file: IFormListHistoricalFile): boolean {
    return IMAGE_NAME.test(file.name);
}

function FileNames({ files, hrefOf }: { files: readonly IFormListHistoricalFile[]; hrefOf?: (file: IFormListHistoricalFile) => string }) {
    const t = useSystemText();
    if (files.length === 0) {
        return <Text span c="dimmed">{t('web.form_list.no_file')}</Text>;
    }
    return (
        <Group gap="xs" wrap="wrap" align="center">
            {files.map((file) => {
                const href = file.available && hrefOf ? hrefOf(file) : null;
                if (looksLikeImage(file) && href) {
                    return (
                        <Anchor
                            key={`${file.index}-${file.name}`}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={file.name}
                        >
                            <Image
                                src={href}
                                alt={file.name}
                                w={48}
                                h={48}
                                fit="cover"
                                radius="sm"
                                data-testid="form-list-history-thumb"
                            />
                        </Anchor>
                    );
                }
                return (
                    <span key={`${file.index}-${file.name}`}>
                        {href ? (
                            <Anchor href={href} target="_blank" rel="noopener noreferrer" size="sm">{file.name}</Anchor>
                        ) : (
                            <>{file.name}{!file.available ? <Text span c="dimmed"> ({t('web.form_list.history_available_no')})</Text> : null}</>
                        )}
                    </span>
                );
            })}
        </Group>
    );
}

interface IFormListChangesProps {
    changes: readonly TFormListChange[];
    /** Where an available file of the earlier state can be downloaded; omitted when the changes span two versions. */
    fileHref?: (change: TFormListChange, file: IFormListHistoricalFile, side: 'before' | 'after') => string;
}

/**
 * What changed between two states of a record: one row per field, with the
 * value before and after. The server already left out fields and files the
 * viewer may not see; this draws what it sent.
 */
export function FormListChanges({ changes, fileHref }: IFormListChangesProps) {
    const t = useSystemText();
    if (changes.length === 0) {
        return <Text c="dimmed" size="sm">{t('web.form_list.nothing_changed')}</Text>;
    }

    return (
        <Stack gap="sm" component="ul" style={{ listStyle: 'none', margin: 0, padding: 0 }} data-testid="form-list-changes">
            {changes.map((change) => (
                <li key={`${change.field_key}-${change.language_id}-${change.kind}`}>
                    <Group gap="xs" wrap="wrap">
                        <Text fw={600} size="sm" className={styles.changeValue}>{change.field_label ?? change.field_key}</Text>
                        <Badge size="xs" variant="light" color={change.change === 'removed' ? 'red' : (change.change === 'added' ? 'green' : 'blue')}>
                            {changeWords(t)[change.change]}
                        </Badge>
                        {languageBadge(change.language_id, t)}
                    </Group>
                    {change.kind === 'file' ? (
                        <Stack gap={2} mt={4}>
                            <Group gap="xs" align="center" wrap="wrap">
                                <Text size="sm">{t('web.form_list.before')}</Text>
                                <FileNames
                                    files={change.before_files}
                                    hrefOf={fileHref ? (file) => fileHref(change, file, 'before') : undefined}
                                />
                            </Group>
                            <Group gap="xs" align="center" wrap="wrap">
                                <Text size="sm">{t('web.form_list.after')}</Text>
                                <FileNames
                                    files={change.after_files}
                                    hrefOf={fileHref ? (file) => fileHref(change, file, 'after') : undefined}
                                />
                            </Group>
                        </Stack>
                    ) : (
                        <Stack gap={2} mt={4}>
                            <Text size="sm" className={styles.changeValue}>
                                {t('web.form_list.before')} {change.before === null ? <Text span c="dimmed">{t('web.form_list.empty_2')}</Text> : (change.before_label ?? change.before)}
                            </Text>
                            <Text size="sm" className={styles.changeValue}>
                                {t('web.form_list.after')} {change.after === null ? <Text span c="dimmed">{t('web.form_list.empty_2')}</Text> : (change.after_label ?? change.after)}
                            </Text>
                            {change.truncated && <Text size="xs" c="dimmed">{t('web.form_list.value_shown_shortened')}</Text>}
                        </Stack>
                    )}
                </li>
            ))}
        </Stack>
    );
}
