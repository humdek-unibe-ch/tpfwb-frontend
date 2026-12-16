/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { serializeLoopTable, type ILoopTable } from '@tpfwb/shared';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { cellTextKey, LoopTableEditor } from '../LoopTableEditor';
import { itemTextKey } from '../../../../../store/sectionFormStore';

beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
});

const EXAMPLE: ILoopTable = {
    columns: [
        { key: 'name', type: 'plain' },
        { key: 'role', type: 'text' },
    ],
    rows: [
        { id: 'r1', values: { name: 'Ada' }, cells: [{ column: 'role' }] },
    ],
};

const LANG = { id: 1, language: 'Deutsch', locale: 'de-CH' };
const LANG_EN = { id: 2, language: 'English', locale: 'en-GB' };

describe('LoopTableEditor', () => {
    it('writes values and texts apart', async () => {
        const onChange = vi.fn();
        const onTextsChange = vi.fn();
        const texts = { [cellTextKey('r1', 'role')]: { 1: 'Mathematikerin', 2: 'Mathematician' } };

        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(EXAMPLE)}
                texts={texts}
                savedColumnKeys={['name', 'role']}
                language={LANG}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={onTextsChange}
            />,
        );

        const nameInput = screen.getByLabelText('name');
        fireEvent.change(nameInput, { target: { value: 'Ada Lovelace' } });
        expect(onChange).toHaveBeenCalled();
        const written = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string) as ILoopTable;
        expect(written.rows[0]?.values.name).toBe('Ada Lovelace');
        expect(written.rows[0]?.cells).toEqual([{ column: 'role' }]);

        const roleInput = screen.getByLabelText('role');
        fireEvent.change(roleInput, { target: { value: 'Analystin' } });
        expect(onTextsChange).toHaveBeenCalled();
        const nextTexts = onTextsChange.mock.calls.at(-1)?.[0] as Record<string, Record<number, string>>;
        expect(nextTexts[cellTextKey('r1', 'role')]?.[1]).toBe('Analystin');
        expect(nextTexts[cellTextKey('r1', 'role')]?.[2]).toBe('Mathematician');
    });

    it('keeps row ids when reordering', async () => {
        const onChange = vi.fn();
        const twoRows: ILoopTable = {
            columns: [{ key: 'name', type: 'plain' }],
            rows: [
                { id: 'r1', values: { name: 'Ada' }, cells: [] },
                { id: 'r2', values: { name: 'Grace' }, cells: [] },
            ],
        };
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(twoRows)}
                texts={{}}
                savedColumnKeys={['name']}
                language={LANG}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={vi.fn()}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Move item 2 up' }));
        const written = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string) as ILoopTable;
        expect(written.rows.map((row) => row.id)).toEqual(['r2', 'r1']);
        expect(written.rows.map((row) => row.values.name)).toEqual(['Grace', 'Ada']);
    });

    it('copies a row with its texts', async () => {
        const onChange = vi.fn();
        const onTextsChange = vi.fn();
        const texts = {
            [cellTextKey('r1', 'role')]: { 1: 'Mathematikerin', 2: 'Mathematician' },
        };
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(EXAMPLE)}
                texts={texts}
                savedColumnKeys={['name', 'role']}
                language={LANG}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={onTextsChange}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Copy item 1' }));
        const written = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string) as ILoopTable;
        expect(written.rows).toHaveLength(2);
        expect(written.rows[0]?.id).toBe('r1');
        expect(written.rows[1]?.id).not.toBe('r1');
        expect(written.rows[1]?.values.name).toBe('Ada');
        const nextTexts = onTextsChange.mock.calls.at(-1)?.[0] as Record<string, Record<number, string>>;
        const newId = written.rows[1]!.id;
        expect(nextTexts[cellTextKey(newId, 'role')]).toEqual({ 1: 'Mathematikerin', 2: 'Mathematician' });
        expect(cellTextKey(newId, 'role')).toBe(itemTextKey(newId, null, 'role'));
    });

    it('does not rename a saved column', () => {
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(EXAMPLE)}
                texts={{}}
                savedColumnKeys={['name', 'role']}
                language={LANG}
                defaultLanguage={LANG}
                onChange={vi.fn()}
                onTextsChange={vi.fn()}
            />,
        );

        const nameInputs = screen.getAllByLabelText('Name');
        expect(nameInputs[0]).toHaveAttribute('readonly');
    });

    it('moves values when a column becomes text', async () => {
        const onChange = vi.fn();
        const onTextsChange = vi.fn();
        const plainOnly: ILoopTable = {
            columns: [{ key: 'name', type: 'plain' }],
            rows: [{ id: 'r1', values: { name: 'Ada' }, cells: [] }],
        };
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(plainOnly)}
                texts={{}}
                savedColumnKeys={['name', 'role']}
                language={LANG_EN}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={onTextsChange}
            />,
        );

        await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
        await userEvent.click(await screen.findByRole('option', { name: 'Translated text', hidden: true }));

        const written = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string) as ILoopTable;
        expect(written.columns[0]?.type).toBe('text');
        expect(written.rows[0]?.values).toEqual({});
        const nextTexts = onTextsChange.mock.calls.at(-1)?.[0] as Record<string, Record<number, string>>;
        expect(nextTexts[cellTextKey('r1', 'name')]?.[1]).toBe('Ada');
    });

    it('keeps what was typed when a new column gets its name', () => {
        const onChange = vi.fn();
        const onTextsChange = vi.fn();
        const table: ILoopTable = {
            columns: [{ key: 'column_1', type: 'plain' }, { key: 'column_2', type: 'text' }],
            rows: [{ id: 'r1', values: { column_1: 'Ada' }, cells: [{ column: 'column_2' }] }],
        };
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(table)}
                texts={{ [cellTextKey('r1', 'column_2')]: { 1: 'Mathematikerin', 2: 'Mathematician' } }}
                savedColumnKeys={[]}
                language={LANG}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={onTextsChange}
            />,
        );
        const inputs = screen.getAllByRole('textbox');

        fireEvent.change(inputs[0]!, { target: { value: 'name' } });
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.blur(inputs[0]!);
        const renamed = JSON.parse(onChange.mock.calls.at(-1)?.[0] as string) as ILoopTable;
        expect(renamed.columns[0]).toEqual({ key: 'name', type: 'plain' });
        expect(renamed.rows[0]?.values).toEqual({ name: 'Ada' });

        fireEvent.change(inputs[1]!, { target: { value: 'role' } });
        fireEvent.blur(inputs[1]!);
        const texts = onTextsChange.mock.calls.at(-1)?.[0] as Record<string, Record<number, string>>;
        expect(texts).toEqual({ [cellTextKey('r1', 'role')]: { 1: 'Mathematikerin', 2: 'Mathematician' } });
    });

    it('does not store a name that is not allowed or taken', () => {
        const onChange = vi.fn();
        renderWithProviders(
            <LoopTableEditor
                value={serializeLoopTable(EXAMPLE)}
                texts={{}}
                savedColumnKeys={['name']}
                language={LANG}
                defaultLanguage={LANG}
                onChange={onChange}
                onTextsChange={vi.fn()}
            />,
        );
        const role = screen.getAllByRole('textbox')[1]!;
        for (const [name, error] of [['name', 'Each column needs its own name.'], ['Role 1', /lowercase letter/], ['route', 'This name is reserved.']] as const) {
            fireEvent.change(role, { target: { value: name } });
            expect(screen.getByText(error)).toBeInTheDocument();
            fireEvent.blur(role);
        }
        expect(onChange).not.toHaveBeenCalled();
    });

    it('fixes the name of a column once it is saved, without opening the section again', () => {
        const props = {
            value: serializeLoopTable(EXAMPLE), texts: {}, language: LANG, defaultLanguage: LANG, onChange: vi.fn(), onTextsChange: vi.fn(),
        };
        const { rerender } = renderWithProviders(<LoopTableEditor {...props} savedColumnKeys={['name']} />);
        expect(screen.getAllByRole('textbox')[1]).not.toHaveAttribute('readonly');
        rerender(<LoopTableEditor {...props} savedColumnKeys={['name', 'role']} />);
        expect(screen.getAllByRole('textbox')[1]).toHaveAttribute('readonly');
    });
});
