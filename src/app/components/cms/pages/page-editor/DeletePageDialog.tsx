/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Stack, Text, TextInput } from '@mantine/core';
import { useDeletePageMutation } from '../../../../../hooks/mutations/useDeletePageMutation';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { PAGE_CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';

interface IDeletePageDialogProps {
    pageId: number;
    keyword: string;
    onClose: () => void;
    onDeleted: () => void;
}

/** Marks the page deleted, after its keyword was typed. */
export function DeletePageDialog({ pageId, keyword, onClose, onDeleted }: IDeletePageDialogProps) {
    const [typedKeyword, setTypedKeyword] = useState('');
    const deletePage = useDeletePageMutation({ onSuccess: onDeleted });
    return (
        <ModalWrapper
            opened
            onClose={onClose}
            title={`Delete ${keyword}?`}
            size="md"
            disableScroll
            closeOnEscape
            onCancel={onClose}
            onSave={() => deletePage.mutate(pageId)}
            saveLabel="Delete page"
            saveColor="red"
            disabled={typedKeyword !== keyword}
            isLoading={deletePage.isPending}
        >
            <Stack gap="md">
                <Alert color="orange" title="Mark deleted">
                    {PAGE_CAN_BE_RESTORED_TEXT} The page keeps its draft, versions and history on the server.
                </Alert>
                <Text size="sm">
                    To confirm deletion, type the page keyword: <Text span fw={700}>{keyword}</Text>
                </Text>
                <TextInput
                    aria-label="Page keyword to confirm"
                    placeholder={`Type "${keyword}" to confirm`}
                    data-autofocus
                    value={typedKeyword}
                    onChange={(event) => setTypedKeyword(event.currentTarget.value)}
                />
            </Stack>
        </ModalWrapper>
    );
}
