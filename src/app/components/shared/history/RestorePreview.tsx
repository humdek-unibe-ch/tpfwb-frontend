/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Badge, Group, Stack, Text } from '@mantine/core';
import type {
    IFormListHistoricalFile,
    IFormListRestoreBlocker,
    IFormListRestoreChange,
} from '../../../../shared';
import { ENGLISH_RESTORE_WORDS, restoreBlockerKey, type IRestoreWords } from './restore-preview';
import styles from './RestorePreview.module.css';

/** A cell without a language (id 0) names none. */
function languageBadge(languageId: number, words: IRestoreWords) {
    return languageId > 0
        ? <Badge size="xs" variant="outline">{words.language} {languageId}</Badge>
        : null;
}

function emptyPlaceholder(words: IRestoreWords) {
    return <Text span c="dimmed">{words.empty}</Text>;
}

function valueOrEmpty(value: string | null, label: string | undefined, words: IRestoreWords) {
    const shown = label ?? value;
    if (shown === null || shown === '') {
        return emptyPlaceholder(words);
    }
    return shown;
}

function FileNames({ files, words }: { files: readonly IFormListHistoricalFile[] | undefined; words: IRestoreWords }) {
    const list = files ?? [];
    if (list.length === 0) {
        return <Text span c="dimmed">{words.noFile}</Text>;
    }
    return (
        <Group gap="xs" wrap="wrap" align="center" component="span">
            {list.map((file) => (
                <Text span key={`${file.index}-${file.name}`} size="sm">
                    {file.name}
                    {!file.available ? (
                        <Text span c="dimmed"> ({words.fileUnavailable})</Text>
                    ) : null}
                </Text>
            ))}
        </Group>
    );
}

interface IRestoreChangesProps {
    changes: readonly IFormListRestoreChange[];
    words?: IRestoreWords;
    'data-testid'?: string;
}

/**
 * What a restore would change: current (before) and value after restore (after),
 * one row per field the dry-run already returned as a diff.
 */
export function RestoreChanges({ changes, words = ENGLISH_RESTORE_WORDS, 'data-testid': testId }: IRestoreChangesProps) {
    if (changes.length === 0) {
        return null;
    }

    return (
        <Stack
            gap="sm"
            component="ul"
            style={{ listStyle: 'none', margin: 0, padding: 0 }}
            data-testid={testId}
        >
            {changes.map((change) => (
                <li key={`${change.field_key}-${change.language_id}-${change.kind}`}>
                    <Group gap="xs" wrap="wrap">
                        <Text fw={600} size="sm" className={styles.value}>
                            {change.field_label ?? change.field_key}
                        </Text>
                        <Badge
                            size="xs"
                            variant="light"
                            color={change.action === 'remove' ? 'red' : 'blue'}
                        >
                            {change.action === 'remove' ? words.remove : words.set}
                        </Badge>
                        {languageBadge(change.language_id, words)}
                    </Group>
                    {change.kind === 'file' ? (
                        <Stack gap={2} mt={4}>
                            <Group gap="xs" align="center" wrap="wrap">
                                <Text size="sm">{words.before}</Text>
                                <FileNames files={change.before_files} words={words} />
                            </Group>
                            <Group gap="xs" align="center" wrap="wrap">
                                <Text size="sm">{words.after}</Text>
                                <FileNames files={change.after_files} words={words} />
                            </Group>
                        </Stack>
                    ) : (
                        <Stack gap={2} mt={4}>
                            <Text size="sm" className={styles.value}>
                                {words.before} {valueOrEmpty(change.before, change.before_label, words)}
                            </Text>
                            <Text size="sm" className={styles.value}>
                                {words.after} {valueOrEmpty(change.after, change.after_label, words)}
                            </Text>
                        </Stack>
                    )}
                </li>
            ))}
        </Stack>
    );
}

interface IRestoreBlockersProps {
    blockers: readonly IFormListRestoreBlocker[];
    words?: IRestoreWords;
    'data-testid'?: string;
}

/** The fields a restore cannot bring back, with the reason the server gave. */
export function RestoreBlockers({ blockers, words = ENGLISH_RESTORE_WORDS, 'data-testid': testId }: IRestoreBlockersProps) {
    if (blockers.length === 0) {
        return null;
    }
    return (
        <Alert color="orange" title={words.blockedTitle} data-testid={testId}>
            <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
                {blockers.map((blocker) => (
                    <li key={restoreBlockerKey(blocker.field_key, blocker.language_id)}>
                        {blocker.field_label ?? blocker.field_key}: {words.reasons[blocker.reason]}
                    </li>
                ))}
            </ul>
        </Alert>
    );
}
