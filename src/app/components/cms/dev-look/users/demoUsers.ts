/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IUserBasic, IUserDetails } from '../../../../../types/responses/admin/users.types';

export const DEMO_GROUPS = [
  { id: 1, name: 'Intervention group' },
  { id: 2, name: 'Control group' },
  { id: 3, name: 'Study team' },
  { id: 4, name: 'Waiting list' },
  { id: 5, name: 'Diary pilot' },
  { id: 6, name: 'Relatives' },
  { id: 7, name: 'Night clinic' },
  { id: 8, name: 'Sleep lab' },
  { id: 9, name: 'Family circle' },
  { id: 10, name: 'Follow-up' },
];

export const DEMO_ROLES = [
  { id: 1, name: 'Study assistant' },
  { id: 2, name: 'Study lead' },
  { id: 3, name: 'Data manager' },
];

const FIRST = [
  'Ada', 'Bruno', 'Clara', 'Diego', 'Elena', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jonas',
  'Klara', 'Lars', 'Mila', 'Nico', 'Olga', 'Pavel', 'Rita', 'Soren', 'Tina', 'Uwe',
];
const LAST = [
  'Keller', 'Meier', 'Schmid', 'Weber', 'Fischer', 'Bauer', 'Hoffmann', 'Wagner', 'Becker', 'Schulz',
];

function person(over: Partial<IUserBasic> & Pick<IUserBasic, 'id' | 'email' | 'name'>): IUserBasic {
  return {
    user_name: over.user_name ?? over.email.split('@')[0],
    last_login: over.last_login ?? null,
    created_at: over.created_at ?? '2026-11-02T09:15:00Z',
    activated_at: over.activated_at ?? '2026-11-02T09:41:00Z',
    public_id: over.public_id ?? `demo-${over.id}`,
    status: over.status ?? 'active',
    blocked: over.blocked ?? false,
    is_system: over.is_system ?? false,
    receives_notifications: over.receives_notifications ?? true,
    receives_emails: over.receives_emails ?? true,
    code: over.code ?? null,
    validation_code: null,
    groups: over.groups ?? '',
    roles: over.roles ?? '',
    user_activity: over.user_activity ?? 0,
    user_type_code: over.user_type_code ?? 'user',
    user_type: over.user_type ?? 'User',
    is_test: over.is_test ?? false,
    test_clock_offset_seconds: over.test_clock_offset_seconds ?? 0,
    ...over,
  };
}

const NAMED: IUserBasic[] = [
  person({
    id: 112,
    name: 'Alexandra Konstantinopoulou-Meierhofer',
    email: 'alexandra.konstantinopoulou@example.org',
    last_login: '2026-12-29T08:12:00Z',
    groups: 'Intervention group, Diary pilot, Relatives',
  }),
  person({
    id: 87,
    name: 'Ben Fischer',
    email: 'ben.fischer@example.org',
    last_login: '2026-12-28T21:40:00Z',
    groups: 'Control group',
  }),
  person({
    id: 140,
    name: 'Carla Rossi',
    email: 'carla.rossi@example.org',
    status: 'invited',
    last_login: null,
    activated_at: null,
    groups: 'Intervention group',
  }),
  person({
    id: 141,
    name: 'David Okafor',
    email: 'david.okafor@example.org',
    status: 'imported',
    last_login: null,
    activated_at: null,
    groups: 'Waiting list',
  }),
  person({
    id: 9,
    name: 'Eva Lindqvist',
    email: 'eva.lindqvist@example.org',
    last_login: '2026-12-29T09:31:00Z',
    groups: 'Study team',
    roles: 'Study assistant',
  }),
  person({
    id: 63,
    name: 'Farid Haddad',
    email: 'farid.haddad@example.org',
    blocked: true,
    last_login: '2026-12-03T12:47:00Z',
    groups: 'Control group',
  }),
  person({
    id: 95,
    name: 'Lena Brunner',
    email: 'lena.brunner@example.org',
    user_name: 'lena.b',
    code: 'LB-0095',
    last_login: '2026-12-28T07:58:00Z',
    groups: 'Intervention group, Diary pilot',
  }),
  person({
    id: 4,
    name: 'Marco Silva',
    email: 'marco.silva@example.org',
    last_login: '2026-12-29T10:02:00Z',
    groups: 'Study team',
    roles: 'Study lead, Data manager',
  }),
  person({
    id: 118,
    name: 'Nora Weiss',
    email: 'nora.weiss@example.org',
    last_login: '2026-12-20T18:22:00Z',
    groups: 'Waiting list',
  }),
  person({
    id: 1,
    name: 'TPF',
    email: 'tpf@example.org',
    user_name: 'tpf',
    is_system: true,
    last_login: '2026-12-29T07:00:00Z',
    groups: 'Study team',
    roles: 'Study lead',
    user_type_code: 'admin',
    user_type: 'Admin',
  }),
];

const NAMED_IDS = new Set(NAMED.map((user) => user.id));
const TEN_GROUPS = DEMO_GROUPS.map((group) => group.name).join(', ');

function generatedPeople(): IUserBasic[] {
  const people: IUserBasic[] = [];
  let id = 2;
  while (people.length + NAMED.length < 245) {
    if (!NAMED_IDS.has(id) && id !== 201 && id !== 202 && id !== 203) {
      const first = FIRST[people.length % FIRST.length];
      const last = LAST[Math.floor(people.length / FIRST.length) % LAST.length];
      people.push(
        person({
          id,
          name: `${first} ${last}`,
          email: `${first.toLowerCase()}.${last.toLowerCase()}.${id}@example.org`,
          last_login: people.length % 5 === 0 ? null : '2026-12-15T11:00:00Z',
          groups: people.length === 0 ? TEN_GROUPS : DEMO_GROUPS[people.length % DEMO_GROUPS.length].name,
          status: people.length % 17 === 0 ? 'invited' : 'active',
        }),
      );
    }
    id += 1;
  }
  return people;
}

const TESTS: IUserBasic[] = [
  person({
    id: 201,
    name: 'Test Participant 1',
    email: 'test.one@example.org',
    last_login: '2026-12-12T10:05:00Z',
    groups: 'Intervention group',
    is_test: true,
    test_clock_offset_seconds: 3 * 86_400,
  }),
  person({
    id: 202,
    name: 'Test Participant 2',
    email: 'test.two@example.org',
    last_login: '2026-12-14T09:20:00Z',
    groups: 'Control group',
    is_test: true,
  }),
  person({
    id: 203,
    name: 'Test Participant 3',
    email: 'test.three@example.org',
    status: 'invited',
    last_login: null,
    activated_at: null,
    groups: 'Waiting list',
    is_test: true,
  }),
];

export const DEMO_USERS: IUserBasic[] = [...NAMED, ...generatedPeople(), ...TESTS];

export function demoDetails(user: IUserBasic): IUserDetails {
  const groupNames = (user.groups ?? '').split(/[,;]/).map((name: string) => name.trim()).filter(Boolean);
  const roleNames = (user.roles ?? '').split(/[,;]/).map((name: string) => name.trim()).filter(Boolean);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    user_name: user.user_name,
    code: user.code,
    validation_code: user.validation_code,
    id_languages: 2,
    id_userTypes: 1,
    blocked: user.blocked,
    is_system: user.is_system,
    receives_notifications: user.receives_notifications,
    receives_emails: user.receives_emails,
    status: user.status,
    groups: groupNames.map((name: string) => ({
      id: DEMO_GROUPS.find((group) => group.name === name)?.id ?? 0,
      name,
      description: null,
    })),
    roles: roleNames.map((name: string) => ({
      id: DEMO_ROLES.find((role) => role.name === name)?.id ?? 0,
      name,
      description: null,
      is_superuser: false,
    })),
    created_at: user.created_at ?? '2026-11-02T09:15:00Z',
    updated_at: user.activated_at ?? '2026-11-02T09:41:00Z',
    is_test: user.is_test,
    test_clock_offset_seconds: user.test_clock_offset_seconds,
  };
}

export interface IDemoFilterParams {
  search?: string;
  status?: string;
  id_groups?: number;
  id_roles?: number;
  test_users?: 'hide' | 'show' | 'only';
  page?: number;
  pageSize?: number;
  sort?: string;
  sortDirection?: 'asc' | 'desc';
}

function matchesSearch(user: IUserBasic, search: string): boolean {
  const hay = `${user.name ?? ''} ${user.email} ${user.user_name ?? ''} ${user.code ?? ''} ${user.id}`.toLowerCase();
  return hay.includes(search.toLowerCase());
}

function matchesFilters(user: IUserBasic, params: IDemoFilterParams): boolean {
  if (params.search && !matchesSearch(user, params.search)) return false;
  if (params.status === 'blocked' && !user.blocked) return false;
  if (params.status && params.status !== 'blocked' && (user.blocked || user.status !== params.status)) return false;
  if (params.id_groups) {
    const name = DEMO_GROUPS.find((group) => group.id === params.id_groups)?.name;
    if (!name || !(user.groups ?? '').includes(name)) return false;
  }
  if (params.id_roles) {
    const name = DEMO_ROLES.find((role) => role.id === params.id_roles)?.name;
    if (!name || !(user.roles ?? '').includes(name)) return false;
  }
  return true;
}

function sortUsers(users: IUserBasic[], sort = 'email', direction: 'asc' | 'desc' = 'asc'): IUserBasic[] {
  const copy = [...users];
  copy.sort((a, b) => {
    const left = String((a as unknown as Record<string, unknown>)[sort] ?? '');
    const right = String((b as unknown as Record<string, unknown>)[sort] ?? '');
    return left.localeCompare(right, undefined, { numeric: true });
  });
  return direction === 'desc' ? copy.reverse() : copy;
}

export function filterDemoUsers(
  params: IDemoFilterParams,
  pool: IUserBasic[] = DEMO_USERS,
): {
  users: IUserBasic[];
  totalCount: number;
  hiddenTestUsers: number;
} {
  const testUsers = params.test_users ?? 'hide';
  const matched = pool.filter((user) => matchesFilters(user, params));
  const hiddenTestUsers = testUsers === 'hide' ? matched.filter((user) => user.is_test).length : 0;
  const visible = matched.filter((user) => {
    if (testUsers === 'hide') return !user.is_test;
    if (testUsers === 'only') return Boolean(user.is_test);
    return true;
  });
  const sorted = sortUsers(visible, params.sort, params.sortDirection);
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  return {
    users: sorted.slice(start, start + pageSize),
    totalCount: sorted.length,
    hiddenTestUsers,
  };
}

export function demoStats(
  testUsers: 'hide' | 'show' | 'only' = 'hide',
  source: IUserBasic[] = DEMO_USERS,
): {
  total: number;
  active: number;
  invited: number;
  imported: number;
  blocked: number;
} {
  const pool = source.filter((user) => {
    if (testUsers === 'hide') return !user.is_test;
    if (testUsers === 'only') return Boolean(user.is_test);
    return true;
  });
  return {
    total: pool.length,
    active: pool.filter((user) => !user.blocked && user.status === 'active').length,
    invited: pool.filter((user) => !user.blocked && user.status === 'invited').length,
    imported: pool.filter((user) => !user.blocked && user.status === 'imported').length,
    blocked: pool.filter((user) => user.blocked).length,
  };
}
