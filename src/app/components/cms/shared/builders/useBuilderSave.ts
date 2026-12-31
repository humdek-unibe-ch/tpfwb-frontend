/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { notifications } from '@mantine/notifications';

/** Saves a builder: a refusal stays to be read, a success says `Saved` and closes. */
export function useBuilderSave(onClosed: () => void) {
  const [isSaving, setIsSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  /** `send` answers null = saved, or why not. */
  const save = async (send: () => Promise<string | null>): Promise<boolean> => {
    setIsSaving(true);
    setRefusal(null);
    try {
      const why = await send();
      if (why !== null) {
        setRefusal(why);
        return false;
      }
    } finally {
      setIsSaving(false);
    }
    notifications.show({ message: 'Saved', color: 'green' });
    onClosed();
    return true;
  };
  return { isSaving, refusal, save };
}
