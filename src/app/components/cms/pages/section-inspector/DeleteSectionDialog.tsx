/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Anchor, Group, List, Loader, Stack, Text, TextInput } from '@mantine/core';
import { useDeleteSectionMutation } from '../../../../../hooks/mutations';
import { useSectionPages } from '../../../../../hooks/useSectionUtility';
import type { ISectionDetails } from '../../../../../types/responses/admin/admin.types';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface IDeleteSectionDialogProps {
    opened: boolean;
    onClose: () => void;
    section: ISectionDetails;
    pageId: number;
    onDeleted: () => void;
}

/** Deletes a section for good, after its name was typed; a reference says which other pages lose it too. */
export function DeleteSectionDialog({ opened, onClose, section, pageId, onDeleted }: IDeleteSectionDialogProps) {
    const [typedName, setTypedName] = useState('');
    const isRefContainer = section.style.name === 'ref-container';
    const { data: sectionPages, isLoading } = useSectionPages([section.id], opened && isRefContainer);
    const close = () => {
        setTypedName('');
        onClose();
    };
    const deleteSection = useDeleteSectionMutation({
        showNotifications: true,
        onSuccess: () => {
            close();
            onDeleted();
        },
    });

    return (
        <ModalWrapper
            opened={opened}
            onClose={close}
            title={`Delete ${section.name} for good?`}
            size="md"
            disableScroll
            closeOnEscape
            onCancel={close}
            onSave={() => deleteSection.mutate({ sectionId: section.id })}
            saveLabel="Delete section"
            saveColor="red"
            disabled={typedName !== section.name}
            isLoading={deleteSection.isPending}
        >
            <Stack gap="md">
                {!isRefContainer && (
                    <Alert color="red" title="Warning">
                        This action cannot be undone. The section and all its content will be permanently deleted.
                    </Alert>
                )}

                {isRefContainer && (
                    <>
                        {isLoading ? (
                            <Group justify="center" p="sm">
                                <Loader size="sm" />
                                <Text size="sm">Checking page usage...</Text>
                            </Group>
                        ) : sectionPages && sectionPages.length > 0 ? (
                            <>
                                {(() => {
                                    const otherPages = sectionPages.filter((p) => p.id !== pageId);
                                    const publishedOtherPages = otherPages.filter((p) => p.isPublished);
                                    return (
                                        <>
                                            <Alert color="red" title="Reference Container">
                                                <Stack gap="xs">
                                                    {otherPages.length > 0 ? (
                                                        <>
                                                            <Text size="sm">
                                                                Besides this page, this reference container is also used on the following page{otherPages.length > 1 ? 's' : ''}. Deleting it will remove it from all of them immediately and cannot be undone.
                                                            </Text>
                                                            <List size="sm" withPadding>
                                                                {otherPages.map((page) => (
                                                                    <List.Item key={page.id}>
                                                                        <Anchor
                                                                            size="sm"
                                                                            fw={500}
                                                                            href={`/admin/pages/${page.keyword}`}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                        >
                                                                            {page.keyword}
                                                                        </Anchor>
                                                                    </List.Item>
                                                                ))}
                                                            </List>
                                                        </>
                                                    ) : (
                                                        <Text size="sm">
                                                            This reference container is only used on this page. Deleting it will remove it permanently and cannot be undone.
                                                        </Text>
                                                    )}
                                                </Stack>
                                            </Alert>
                                            {publishedOtherPages.length > 0 && (
                                                <Alert color="yellow" title="Published pages affected">
                                                    <Stack gap="xs">
                                                        <Text size="sm">The following published pages will need to be republished for the change to be visible to end users:</Text>
                                                        <List size="sm" withPadding>
                                                            {publishedOtherPages.map((page) => (
                                                                <List.Item key={page.id}>
                                                                    <Anchor
                                                                        size="sm"
                                                                        fw={500}
                                                                        href={`/admin/pages/${page.keyword}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        {page.keyword}
                                                                    </Anchor>
                                                                </List.Item>
                                                            ))}
                                                        </List>
                                                    </Stack>
                                                </Alert>
                                            )}
                                        </>
                                    );
                                })()}
                            </>
                        ) : (
                            <Alert color="red" title="Warning">
                                This action cannot be undone. The section and all its content will be permanently deleted.
                            </Alert>
                        )}
                    </>
                )}

                <Text size="sm">
                    To confirm deletion, please type the section name: <strong>{section.name}</strong>
                </Text>

                <TextInput aria-label="Section name to confirm"
                    placeholder="Enter section name to confirm"
                    data-autofocus
                    value={typedName}
                    onChange={(e) => setTypedName(e.currentTarget.value)}
                />
            </Stack>
        </ModalWrapper>
    );
}
