/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { useAuthUser } from '../../../../../hooks/useUserData';
import type { IPageEditLock } from '../../../../../hooks/usePageEditLock';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { TakeOverDialog, holderName, usePageEditRights } from '../page-rights/PageRightsContext';
import { EditorBanner } from './EditorBanner';

interface ILockWords {
    words: string;
    tip: string;
    action?: 'Take over' | 'Continue editing' | 'Start editing';
}

function lockWords(lock: IPageEditLock): ILockWords {
    const name = holderName(lock);
    if (lock.watchOnly) {
        return { words: `${name} is editing this page.`, tip: 'Publishing and deleting are paused until they are done.' };
    }
    switch (lock.reason) {
        case 'taken_over':
            return {
                words: `${name} took over editing this page.`,
                tip: 'Your editing of this page ended. The page is read-only for you now.',
                action: 'Take over',
            };
        case 'idle':
            return {
                words: 'Your editing session ended.',
                tip: 'The page was not changed for a while, so others may edit it. It is read-only until you continue.',
                action: 'Continue editing',
            };
        case 'free':
            return {
                words: 'Nobody is editing this page now.',
                tip: 'The page is read-only until you start editing it.',
                action: 'Start editing',
            };
        default:
            return {
                words: `${name} is editing this page.`,
                tip: 'You can look at the page, but not change it while they are editing.',
                action: 'Take over',
            };
    }
}

/** Why the page cannot be changed now, under the bar of the tree; nothing while it can. */
export function PageEditorBanner() {
    const { canUpdate, isKnown, lock } = usePageEditRights();
    const { permissionChecker } = useAuthUser();
    const [isAsking, setIsAsking] = useState(false);
    if (!isKnown || lock.phase === 'checking') return null;

    if (lock.phase === 'blocked') {
        const { words, tip, action } = lockWords(lock);
        const act = () => {
            if (action === 'Take over') setIsAsking(true);
            else void (action === 'Start editing' ? lock.retry() : lock.takeOver());
        };
        return (
            <>
                <EditorBanner kind="locked" words={words} tip={tip} action={action && { word: action, onClick: act, isWorking: lock.isWorking }} />
                <TakeOverDialog opened={isAsking} onClose={() => setIsAsking(false)} lock={lock} />
            </>
        );
    }

    if (canUpdate || lock.watchOnly) return null;
    const holdsUpdate = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_UPDATE) ?? false;
    return (
        <EditorBanner
            kind="reader"
            words="Read only. You may look at this page but not change it."
            tip={holdsUpdate
                ? 'Your roles have no update grant on this page (Roles, Page access).'
                : 'Changing pages needs the permission admin.page.update.'}
        />
    );
}
