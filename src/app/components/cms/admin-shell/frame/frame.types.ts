/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import type { IAdminMenuArea, TAdminMenuAreaId } from './adminMenu.types';

export interface IFrameProps {
    areas: IAdminMenuArea[];
    /** The menu is not built yet: grey bars stand in for it. */
    isBusy: boolean;
    /** What `aria-busy` of the menu says: also true until the browser has taken over the server's page. */
    ariaBusy: boolean;
    shownAreaId: TAdminMenuAreaId;
    /** The shown area has entries, so there is something to show beside or under the areas. */
    hasColumn: boolean;
    onShowArea: (id: TAdminMenuAreaId) => void;
    search: ReactNode;
    /** Opens the menu when it is collapsed and puts the cursor in the search. */
    onSearch: () => void;
    collapsed: boolean;
    onToggle: () => void;
    shadeBranch: boolean;
    /** Held by the shell: another layout draws the person's button anew, and their open list must stay open. */
    isPersonOpen: boolean;
    onPersonOpenChange: (isOpen: boolean) => void;
}

export const MENU_LABEL = 'Admin navigation';
