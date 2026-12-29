/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { IAdminMenuArea, TAdminMenuAreaId } from './adminMenu.types';
import { hasList } from './adminMenu.utils';
import { AreaActions } from './AreaActions';
import { EntryTree } from './EntryTree';
import { HolderRow } from './HolderRow';
import type { IOpenItem } from './openItems';
import { useFolding } from './useFolding';
import classes from './AdminFrame.module.css';

/** The areas a new person finds unfolded. */
const STARTS_OPEN: TAdminMenuAreaId[] = ['pages', 'users'];

const areaItem = (id: TAdminMenuAreaId): IOpenItem => ({ id: `area:${id}`, startsClosed: !STARTS_OPEN.includes(id) });

interface IAreaAccordionProps {
    areas: IAdminMenuArea[];
    shownAreaId: TAdminMenuAreaId;
    shadeBranch: boolean;
    /** An entry was opened, or an action started: a drawer or list around it closes. */
    onOpen: () => void;
}

/** Every area folds in place: the one-menu layout, the phone, and what stands behind `More`. */
export function AreaAccordion({ areas, shownAreaId, shadeBranch, onOpen }: IAreaAccordionProps) {
    const { isOpen, toggle } = useFolding(shownAreaId, [areaItem(shownAreaId)]);
    return (
        <ul className={classes.list}>
            {areas.map((area) => {
                const isUnfolded = hasList(area) && isOpen(areaItem(area.id));
                return (
                    <li key={area.id}>
                        {hasList(area) ? (
                            <HolderRow
                                size="area"
                                icon={area.icon}
                                label={area.label}
                                isOpen={isUnfolded}
                                isCurrent={area.id === shownAreaId}
                                actions={area.actions.length > 0 && <AreaActions area={area} form="icons" onStart={onOpen} />}
                                onClick={() => toggle(areaItem(area.id))}
                            />
                        ) : (
                            <HolderRow
                                size="area"
                                icon={area.icon}
                                label={area.label}
                                isCurrent={area.id === shownAreaId}
                                href={area.href ?? undefined}
                                onClick={onOpen}
                            />
                        )}
                        {isUnfolded && (
                            <div className={classes.inArea}>
                                <EntryTree area={area} shadeBranch={shadeBranch} onOpen={onOpen} />
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
