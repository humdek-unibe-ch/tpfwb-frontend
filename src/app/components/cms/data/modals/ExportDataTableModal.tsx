/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { SegmentedControl, Stack, Switch, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { IDataExportTableParams, TDataExportFormat } from '../../../../../types/responses/admin/data.types';

export interface IExportDataTableModalProps {
  opened: boolean;
  onClose: () => void;
  displayName: string;
  baseParams: Omit<IDataExportTableParams, 'format' | 'include_test' | 'include_excluded'>;
  initialIncludeTest: boolean;
  initialIncludeExcluded: boolean;
  searchText?: string;
  loading?: boolean;
  onExport: (params: IDataExportTableParams) => Promise<void> | void;
}

export function ExportDataTableModal({
  opened,
  onClose,
  displayName,
  baseParams,
  initialIncludeTest,
  initialIncludeExcluded,
  searchText,
  loading = false,
  onExport,
}: IExportDataTableModalProps) {
  const [format, setFormat] = useState<TDataExportFormat>('csv');
  const [includeTest, setIncludeTest] = useState(initialIncludeTest);
  const [includeExcluded, setIncludeExcluded] = useState(initialIncludeExcluded);
  const [spreadsheetSafe, setSpreadsheetSafe] = useState(false);
  const [withoutNames, setWithoutNames] = useState(false);
  const [wasOpen, setWasOpen] = useState(opened);
  if (opened !== wasOpen) {
    setWasOpen(opened);
    if (opened) {
      setIncludeTest(initialIncludeTest);
      setIncludeExcluded(initialIncludeExcluded);
      setSpreadsheetSafe(false);
      setWithoutNames(false);
    }
  }

  const handleExport = async () => {
    await onExport({
      ...baseParams,
      format,
      include_test: includeTest || undefined,
      include_excluded: includeExcluded || undefined,
      spreadsheet_safe: format === 'csv' && spreadsheetSafe ? true : undefined,
      without_names: withoutNames || undefined,
    });
    onClose();
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={onClose}
      title={`Export ${displayName}`}
      onSave={handleExport}
      saveLabel="Download"
      onCancel={onClose}
      isLoading={loading}
    >
      <Stack>
        <Text size="sm" c="dimmed">
          Choose a format. Test participants and excluded records are left out unless you include them below.
        </Text>
        {searchText ? (
          <Text size="sm">Your search is not applied: the export holds all records of this table.</Text>
        ) : null}
        <Switch
          label="Include test participants"
          checked={includeTest}
          onChange={(event) => setIncludeTest(event.currentTarget.checked)}
        />
        <Switch
          label="Include excluded records"
          checked={includeExcluded}
          onChange={(event) => setIncludeExcluded(event.currentTarget.checked)}
        />
        {format === 'csv' ? (
          <Switch
            label="Safe for Excel"
            description="Adds a ' before cells that Excel would run as a formula. Leave it off for analysis."
            checked={spreadsheetSafe}
            onChange={(event) => setSpreadsheetSafe(event.currentTarget.checked)}
          />
        ) : null}
        <Switch
          label="Leave out names"
          description="Removes the name, the access code and the user number. A random id per person stays, so the answers of one person can be linked. What people typed is not changed."
          checked={withoutNames}
          onChange={(event) => setWithoutNames(event.currentTarget.checked)}
        />
        <SegmentedControl
          value={format}
          onChange={(value) => setFormat(value as TDataExportFormat)}
          data={[
            { label: 'CSV', value: 'csv' },
            { label: 'Excel', value: 'xlsx' },
            { label: 'JSON', value: 'json' },
          ]}
        />
      </Stack>
    </ModalWrapper>
  );
}
