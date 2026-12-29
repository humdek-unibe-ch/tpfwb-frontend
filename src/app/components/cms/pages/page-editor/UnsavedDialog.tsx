/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface IUnsavedDialogProps {
    opened: boolean;
    /** What was changed and not saved. */
    name: string;
    onAnswer: (answer: 'save' | 'discard' | 'stay') => void;
}

/** Asks before typed text would be lost. Esc and the cross stay. */
export function UnsavedDialog({ opened, name, onAnswer }: IUnsavedDialogProps) {
    return (
        <ModalWrapper
            opened={opened}
            onClose={() => onAnswer('stay')}
            title="Unsaved changes"
            size="sm"
            disableScroll
            closeOnEscape
            customActions={
                <>
                    <Button variant="default" onClick={() => onAnswer('stay')}>Stay</Button>
                    <Button variant="default" onClick={() => onAnswer('discard')}>Discard</Button>
                    <Button variant="filled" data-autofocus onClick={() => onAnswer('save')}>Save</Button>
                </>
            }
        >
            <Text size="sm">{`You changed ${name} and did not save it.`}</Text>
        </ModalWrapper>
    );
}
