/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { UnsavedDialog } from '../../pages/page-editor/UnsavedDialog';

export interface IBuilderCloseArgs {
  /** What was changed, for example `the condition of pilot-note`. */
  name: string;
  isChanged: boolean;
  /** True = saved and closed. */
  save: () => Promise<boolean>;
  onClosed: () => void;
  onStayed?: () => void;
  /** Another number asks to close, as the cross does. */
  closeRequest?: number;
  /** While it saves nothing closes: the answer decides. */
  isSaving?: boolean;
}

/** Closes a builder, and asks first when something was changed and not saved (D420). */
export function useBuilderClose({
  name, isChanged, save, onClosed, onStayed, closeRequest, isSaving = false,
}: IBuilderCloseArgs): { askToClose: () => void; dialog: ReactNode } {
  const [isAsking, setIsAsking] = useState(false);

  const askToClose = () => {
    if (isSaving) return;
    if (isChanged) setIsAsking(true);
    else onClosed();
  };

  const seenRequest = useRef(closeRequest);
  const onRequest = useEffectEvent(askToClose);
  useEffect(() => {
    if (seenRequest.current === closeRequest) return;
    seenRequest.current = closeRequest;
    onRequest();
  }, [closeRequest]);

  const answer = async (chosen: 'save' | 'discard' | 'stay') => {
    setIsAsking(false);
    if (chosen === 'discard') onClosed();
    else if (chosen === 'stay' || !(await save())) onStayed?.();
  };

  return { askToClose, dialog: <UnsavedDialog opened={isAsking} name={name} onAnswer={(chosen) => void answer(chosen)} /> };
}
