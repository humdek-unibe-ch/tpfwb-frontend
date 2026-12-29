/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Text } from '@mantine/core';
import { ConfirmActionModal } from '../../../shared/common/CustomModal/ConfirmActionModal';

interface IRemoveSectionsDialogProps {
    names: string[];
    isRemoving: boolean;
    onRemove: () => void;
    onClose: () => void;
}

/** Asks before sections leave the page. They stay among the unused ones, with everything inside them. */
export function RemoveSectionsDialog({ names, isRemoving, onRemove, onClose }: IRemoveSectionsDialogProps) {
    const isOne = names.length === 1;
    return (
        <ConfirmActionModal
            opened
            onClose={onClose}
            onConfirm={onRemove}
            title={isOne ? `Remove ${names[0]} from the page?` : `Remove ${names.length} sections from the page?`}
            confirmLabel="Remove"
            isLoading={isRemoving}
        >
            <Text size="sm">
                {isOne
                    ? 'It leaves this page with everything inside it. You find it under Unused sections and can add it again.'
                    : 'They leave this page with everything inside them. You find them under Unused sections and can add them again.'}
            </Text>
        </ConfirmActionModal>
    );
}
