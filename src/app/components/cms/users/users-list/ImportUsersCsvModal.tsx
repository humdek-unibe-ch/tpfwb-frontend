/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Code, FileInput, Stack, Text } from '@mantine/core';
import { IconFileTypeCsv, IconInfoCircle } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { IUsersImportResult } from '../../../../../types/responses/admin/users.types';

interface IImportUsersCsvModalProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: (file: File) => void;
  isLoading: boolean;
  result?: IUsersImportResult | null;
}

/** Uploads a CSV of users. The expected columns are stated up front so the
 *  admin can fix the file before uploading rather than after a failed run. */
export function ImportUsersCsvModal({
  opened,
  onClose,
  onConfirm,
  isLoading,
  result = null,
}: IImportUsersCsvModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [seenResult, setSeenResult] = useState(result);
  const failed = (result?.errors.length ?? 0) > 0;

  if (result !== seenResult) {
    setSeenResult(result);
    if (failed) {
      setFile(null);
    }
  }

  const handleClose = () => {
    setFile(null);
    onClose();
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={handleClose}
      title="Import users from CSV"
      size="md"
      onSave={() => file && onConfirm(file)}
      onCancel={handleClose}
      saveLabel="Import"
      cancelLabel="Close"
      isLoading={isLoading}
      disabled={!file}
      disableScroll
    >
      <Stack gap="md">
        {failed && result ? (
          <Stack gap="xs">
            <Text size="sm">
              {`${result.imported} imported · ${result.skipped} already there · ${result.errors.length} failed`}
            </Text>
            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
              <Stack gap={4}>
                {result.errors.map((error) => (
                  <Text key={`${error.row}-${error.message}`} size="sm">
                    {`Row ${error.row}: ${error.message}`}
                  </Text>
                ))}
              </Stack>
            </div>
          </Stack>
        ) : null}

        <Alert color="blue" icon={<IconInfoCircle size={16} />}>
          <Text size="sm" mb={4}>
            The file needs a header row with these columns:
          </Text>
          <Code block>email,name,user_name,groups</Code>
          <Text size="sm" mt={8}>
            <Text span fw={600} inherit>
              email
            </Text>{' '}
            is required and must be unique; existing emails are skipped.{' '}
            <Text span fw={600} inherit>
              groups
            </Text>{' '}
            is an optional list of group names separated by semicolons.
          </Text>
          <Text size="sm" mt={8}>
            Imported users get the{' '}
            <Text span fw={600} inherit>
              Imported
            </Text>{' '}
            status and no activation e-mail. Use{' '}
            <Text span fw={600} inherit>
              Send activation
            </Text>{' '}
            to invite them.
          </Text>
        </Alert>

        <FileInput
          label={failed ? 'Corrected CSV file' : 'CSV file'}
          placeholder="Pick a .csv file"
          accept=".csv,text/csv"
          leftSection={<IconFileTypeCsv size={16} />}
          value={file}
          onChange={setFile}
          clearable
          data-autofocus
        />
      </Stack>
    </ModalWrapper>
  );
}
