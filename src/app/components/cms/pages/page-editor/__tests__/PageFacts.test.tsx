/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IPageFieldsData } from '../../../../../../types/common/pages.type';
import { toPageFacts } from '../fromServer';
import { PageFacts } from '../PageFacts';

const answer = (openAccess: boolean, groups: string[], platform = 'mobile_and_web') => ({
    page: { openAccess, pageAccessType: { lookupCode: platform } },
    seen_by: groups.map((name, id) => ({ id, name })),
}) as unknown as IPageFieldsData;

describe('PageFacts', () => {
    it('says who sees the page, and warns only when nobody does', () => {
        const show = (data: IPageFieldsData) => renderWithProviders(<PageFacts facts={toPageFacts(data, '/consent')} />).unmount;
        let done = show(answer(false, []));
        expect(screen.getByText('Nobody yet')).toHaveAttribute('data-warning', 'true');
        done();
        // A page open to everybody needs no group.
        done = show(answer(true, []));
        expect(screen.getByText('Everyone')).not.toHaveAttribute('data-warning');
        done();
        done = show(answer(false, ['Parents']));
        expect(screen.getByText('Parents')).toBeInTheDocument();
        done();
        show(answer(false, ['Parents', 'Team']));
        expect(screen.getByText('2 groups')).toBeInTheDocument();
    });

    it('knows where the page runs', () => {
        expect(toPageFacts(answer(false, [], 'web'), '/').platforms).toEqual(['web']);
        expect(toPageFacts(answer(false, [], 'mobile'), '/').platforms).toEqual(['app']);
        expect(toPageFacts(answer(false, []), '/').platforms).toEqual(['web', 'app']);
    });
});
