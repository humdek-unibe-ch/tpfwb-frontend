/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Button, FileButton, Group, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import type { IFirebaseApp } from '../../../../shared';

export interface IFirebaseAppFormValues {
    app_id: string;
    label: string;
    service_account: string;
}

interface IFirebaseAppFormModalProps {
    opened: boolean;
    mode: 'create' | 'edit';
    app?: IFirebaseApp | null;
    saving?: boolean;
    onClose: () => void;
    onSubmit: (values: IFirebaseAppFormValues) => void;
}

function FirebaseAppFormBody({
    mode,
    app,
    saving,
    onClose,
    onSubmit,
}: {
    mode: 'create' | 'edit';
    app?: IFirebaseApp | null;
    saving: boolean;
    onClose: () => void;
    onSubmit: (values: IFirebaseAppFormValues) => void;
}) {
    const [appId, setAppId] = useState(app?.app_id ?? '');
    const [label, setLabel] = useState(app?.label ?? '');
    const [serviceAccount, setServiceAccount] = useState('');
    const [fileError, setFileError] = useState<string | null>(null);

    const handleFile = async (file: File | null) => {
        setFileError(null);
        if (!file) return;
        try {
            const text = await file.text();
            JSON.parse(text);
            setServiceAccount(text);
        } catch {
            setFileError('The file must be a JSON service-account key.');
        }
    };

    const canSubmit =
        label.trim() !== ''
        && (mode === 'edit' || (appId.trim() !== '' && serviceAccount.trim() !== ''))
        && (mode === 'create' || serviceAccount.trim() !== '' || label.trim() !== '');

    return (
        <Stack gap="md">
            <Alert color="gray" title="Key storage">
                The key is stored encrypted and is never shown again.
            </Alert>
            <TextInput
                label="App id"
                description="Bundle id or package name the app reports"
                value={appId}
                onChange={(e) => setAppId(e.currentTarget.value)}
                disabled={mode === 'edit'}
                required={mode === 'create'}
            />
            <TextInput
                label="Label"
                value={label}
                onChange={(e) => setLabel(e.currentTarget.value)}
                required
            />
            <Stack gap="xs">
                <Text size="sm" fw={500}>
                    Service-account key{mode === 'edit' ? ' (optional — leave empty to keep the current key)' : ''}
                </Text>
                <Group gap="sm">
                    <FileButton onChange={handleFile} accept=".json,application/json">
                        {(props) => <Button {...props} variant="light">Upload .json</Button>}
                    </FileButton>
                    <Text size="xs" c="dimmed">or paste the JSON below</Text>
                </Group>
                {fileError && <Text size="sm" c="red">{fileError}</Text>}
                <Textarea
                    value={serviceAccount}
                    onChange={(e) => setServiceAccount(e.currentTarget.value)}
                    minRows={6}
                    autosize
                    placeholder='{"project_id":"...","client_email":"...","private_key":"..."}'
                />
            </Stack>
            <Group justify="flex-end">
                <Button variant="default" onClick={onClose} disabled={saving}>Cancel</Button>
                <Button
                    loading={saving}
                    disabled={!canSubmit}
                    onClick={() =>
                        onSubmit({
                            app_id: appId.trim(),
                            label: label.trim(),
                            service_account: serviceAccount.trim(),
                        })
                    }
                >
                    {mode === 'create' ? 'Add' : 'Save'}
                </Button>
            </Group>
        </Stack>
    );
}

export function FirebaseAppFormModal({
    opened,
    mode,
    app,
    saving = false,
    onClose,
    onSubmit,
}: IFirebaseAppFormModalProps) {
    return (
        <ModalWrapper
            opened={opened}
            onClose={onClose}
            title={mode === 'create' ? 'Add push app' : `Edit ${app?.label ?? 'push app'}`}
            size="lg"
        >
            {opened && (
                <FirebaseAppFormBody
                    key={`${mode}-${app?.id ?? 'new'}-${opened ? '1' : '0'}`}
                    mode={mode}
                    app={app}
                    saving={saving}
                    onClose={onClose}
                    onSubmit={onSubmit}
                />
            )}
        </ModalWrapper>
    );
}
