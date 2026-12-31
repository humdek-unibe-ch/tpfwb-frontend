/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState, type JSX } from 'react';
import { Group, Radio, Stack, Text } from '@mantine/core';
import { useQueryStates } from 'nuqs';
import { DASHBOARD_ADDRESS, dashboardSummaryParams } from '../../../../../config/admin-first-read';
import { DashboardView, type IDashboardRights, type IRead } from '../../dashboard/DashboardView';
import { BlockCard } from '../../shared/block-card';
import { demoAllStatuses, demoAttention, demoJobsOnly, demoSummary, demoToday, type TDemoDay } from './demoDashboard';

const DAYS: Record<TDemoDay, string> = {
    normal: 'Normal',
    calm: 'Nothing to do',
    new: 'New instance',
    loading: 'Loading',
    failed: 'Not loaded',
};
const RIGHTS_WORDS = { everything: 'Everything', jobs: 'Jobs only', numbers: 'Numbers only', neither: 'Neither' };
const NAMES = { short: 'Short', long: 'Long' };
const TEST_PEOPLE = { some: 'Some', none: 'None' };

type TDemoRights = keyof typeof RIGHTS_WORDS;

const RIGHTS: Record<TDemoRights, IDashboardRights> = {
    everything: { jobs: true, numbers: true, pages: true },
    jobs: { jobs: true, numbers: false, pages: false },
    numbers: { jobs: false, numbers: true, pages: false },
    neither: { jobs: false, numbers: false, pages: false },
};

function readOf<T>(day: TDemoDay, data: () => T): IRead<T> {
    if (day === 'loading') return {};
    if (day === 'failed') return { error: 'the server did not answer' };
    return { data: data() };
}

function Choice<T extends string>({
    label,
    words,
    value,
    onChange,
}: {
    label: string;
    words: Record<T, string>;
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <Radio.Group label={label} value={value} onChange={(next) => onChange(next as T)}>
            <Group gap="md">
                {(Object.keys(words) as T[]).map((key) => (
                    <Radio key={key} value={key} label={words[key]} />
                ))}
            </Group>
        </Radio.Group>
    );
}

/** The clickable Dashboard with made-up numbers. The real screen uses the same `DashboardView`. */
export function DashboardDemo({ today }: { today: string }): JSX.Element {
    const [address, setAddress] = useQueryStates(DASHBOARD_ADDRESS, { history: 'replace' });
    const [day, setDay] = useState<TDemoDay>('normal');
    const [rightsKey, setRightsKey] = useState<TDemoRights>('everything');
    const [names, setNames] = useState<keyof typeof NAMES>('short');
    const [testPeople, setTestPeople] = useState<keyof typeof TEST_PEOPLE>('some');

    const isJobsOnly = rightsKey === 'jobs';
    const isLong = names === 'long';
    const { platform, days } = address;

    const operations = readOf(day, () => {
        const numbers = demoToday(day, testPeople === 'some');
        const seen = isJobsOnly ? demoJobsOnly(numbers) : numbers;
        return isLong ? demoAllStatuses(seen) : seen;
    });
    const summary = useMemo(
        () => readOf(day, () => demoSummary(dashboardSummaryParams({ platform, days }, today), day, isLong)),
        [day, platform, days, today, isLong],
    );

    return (
        <Stack gap={48}>
            <DashboardView
                userName={isJobsOnly ? 'Jonas Widmer' : 'Mara Keller'}
                today={today}
                rights={RIGHTS[rightsKey]}
                attention={readOf(day, () => demoAttention(day))}
                operations={operations}
                summary={summary}
                address={address}
                onAddress={(change) => {
                    void setAddress(change);
                }}
            />
            <BlockCard title="Demo">
                <Text size="sm">Demo with made-up numbers. Nothing is saved.</Text>
                <Group gap="8px 40px" align="flex-start">
                    <Choice label="Day" words={DAYS} value={day} onChange={setDay} />
                    <Choice label="Rights" words={RIGHTS_WORDS} value={rightsKey} onChange={setRightsKey} />
                    <Choice label="Names" words={NAMES} value={names} onChange={setNames} />
                    <Choice label="Test participants" words={TEST_PEOPLE} value={testPeople} onChange={setTestPeople} />
                </Group>
            </BlockCard>
        </Stack>
    );
}
