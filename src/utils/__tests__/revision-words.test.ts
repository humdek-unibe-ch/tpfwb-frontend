/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { describeRevision, describeVisitorRevision, revisionActorPhrase, revisionOperationWord, type TRevisionText } from '../revision-words';

describe('revision words (contract C2)', () => {
    it('keeps the wording of an ordinary user change', () => {
        expect(describeRevision({ operation: 'update', source: 'plugin', actor_kind: 'user', actor: { id: 5, name: 'Ada' } })).toBe(
            'Updated by Ada via plugin',
        );
        expect(describeRevision({ operation: 'update', source: 'form', actor: { id: 5, name: null } })).toBe('Updated by user 5 via form');
    });

    it('says "on behalf by" for an entry typed for a participant, and who stood behind an impersonation', () => {
        expect(
            describeRevision({ operation: 'create', source: 'form', actor_kind: 'on_behalf', actor: { id: 9, name: 'Bob' } }),
        ).toBe('Created on behalf by Bob via form');
        expect(
            revisionActorPhrase({
                operation: 'update',
                source: 'admin',
                actor_kind: 'user',
                actor: { id: 5, name: 'Ada' },
                impersonated_by: { id: 1, name: 'Admin' },
            }),
        ).toBe('by Ada (impersonated by Admin)');
    });

    it('names a job, the system and a visitor, and a restore names the version it came from', () => {
        expect(revisionActorPhrase({ operation: 'update', source: 'job', actor_kind: 'job', job_id: 12 })).toBe('by scheduled job 12');
        expect(revisionActorPhrase({ operation: 'create', source: 'system', actor_kind: 'system' })).toBe('by the system');
        expect(revisionActorPhrase({ operation: 'create', source: 'form', actor_kind: 'visitor' })).toBe('by a visitor');
        expect(
            describeRevision({
                operation: 'restore',
                source: 'admin',
                actor_kind: 'user',
                actor: { id: 1, name: 'Admin' },
                restored_from_version: 3,
            }),
        ).toBe('Restored from version 3 by Admin via administration');
    });

    it('words every operation code the server writes, so none reads as a code', () => {
        const codes: Record<string, string> = {
            create: 'Created',
            update: 'Updated',
            delete: 'Deleted',
            mark_deleted: 'Marked deleted',
            restore: 'Restored',
            baseline: 'Earlier state',
            publish: 'Published',
            unpublish: 'Unpublished',
            exclude: 'Excluded from analysis',
            include: 'Included again',
        };
        for (const [operation, word] of Object.entries(codes)) {
            expect(revisionOperationWord(operation)).toBe(word);
        }
        expect(describeRevision({ operation: 'mark_deleted', source: 'admin', actor_kind: 'user', actor: { id: 1, name: 'Admin' } })).toBe(
            'Marked deleted by Admin via administration',
        );
    });

    it('describes a revision with the given texts', () => {
        const german: Record<string, string> = {
            'web.form_list.history_op_update': 'Aktualisiert',
            'web.form_list.history_op_restore': 'Wiederhergestellt',
            'web.form_list.history_by': 'von',
            'web.form_list.history_on_behalf_by': 'stellvertretend durch',
            'web.form_list.history_from_version': 'aus Version {{version}}',
            'web.form_list.history_via': 'über',
            'web.form_list.history_door_form': 'Formular',
            'web.form_list.history_actor_visitor': 'einem Gast',
        };
        const t: TRevisionText = (key, params) => {
            let text = german[key] ?? key;
            if (params) {
                for (const [name, value] of Object.entries(params)) {
                    text = text.replaceAll(`{{${name}}}`, String(value));
                }
            }
            return text;
        };
        expect(describeVisitorRevision({ operation: 'update', source: 'form', actor_kind: 'user', actor: { id: 5, name: 'Ada' } }, t)).toBe(
            'Aktualisiert von Ada über Formular',
        );
        expect(describeVisitorRevision({ operation: 'update', source: 'form', actor_kind: 'on_behalf', actor: { id: 5, name: 'Ada' } }, t)).toBe(
            'Aktualisiert stellvertretend durch Ada über Formular',
        );
        expect(describeVisitorRevision({
            operation: 'restore',
            source: 'form',
            actor_kind: 'user',
            actor: { id: 5, name: 'Ada' },
            restored_from_version: 3,
        }, t)).toBe('Wiederhergestellt aus Version 3 von Ada über Formular');
        expect(describeVisitorRevision({ operation: 'update', source: 'form', actor_kind: 'visitor' }, t)).toBe(
            'Aktualisiert von einem Gast über Formular',
        );
    });
});
