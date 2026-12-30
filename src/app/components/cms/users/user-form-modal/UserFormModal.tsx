/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useEffect, useRef, useState } from 'react';
import { useForm } from '@mantine/form';
import {
    Stack,
    TextInput,
    Switch,
    Group,
    Grid,
    MultiSelect,
    Select,
    Text,
    Divider,
    LoadingOverlay,
    Button,
} from '@mantine/core';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { USER_QUERY_KEYS, useCreateUser, useUpdateUser, useUser } from '../../../../../hooks/useUsers';
import { showErrorNotification } from '../../../../../utils/mutation-error-handler';
import type { ICreateUserRequest, IUpdateUserRequest } from '../../../../../types/requests/admin/users.types';
import { useAllGroups } from '../../../../../hooks/useGroups';
import { useAllRoles } from '../../../../../hooks/useRoles';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { validateName, validateValidationCode } from '../../../../../utils/name-validation.utils';
import { formatClockOffset } from '../../../../../hooks/useUserTimeline';
import { ModalWrapper } from '../../../shared';
import { HistoryActionIcon, RevisionHistoryModal } from '../../../shared/history';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';

interface IUserFormModalProps {
    opened: boolean;
    onClose: () => void;
    userId?: number | null;
    mode: 'create' | 'edit';
}

interface IUserFormValues {
    email: string;
    name: string;
    user_name: string;
    validation_code: string;
    blocked: boolean;
    receivesNotifications: boolean;
    receivesEmails: boolean;
    isTest: boolean;
    groupIds: string[];
    roleIds: string[];
    languageId: string;
}

export function UserFormModal({ opened, onClose, userId, mode }: IUserFormModalProps) {
    // Hooks
    const queryClient = useQueryClient();
    const createUserMutation = useCreateUser();
    const updateUserMutation = useUpdateUser();
    const { data: userDetails, isLoading: isLoadingUser } = useUser(userId || 0);
    const { data: groups, isLoading: isLoadingGroups } = useAllGroups();
    const { data: roles, isLoading: isLoadingRoles } = useAllRoles();
    const { languages, defaultLanguage, isLoading: isLoadingLanguages } = usePublicLanguages();
    const { permissionChecker } = useAuthUser();
    const canReadHistory = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_USER_READ) ?? false;
    const [historyOpen, setHistoryOpen] = useState(false);
    const languageChosenRef = useRef(false);
    const loadedLanguageIdRef = useRef('');

    // Form
    const form = useForm<IUserFormValues>({
        initialValues: {
            email: '',
            name: '',
            user_name: '',
            validation_code: '',
            blocked: false,
            receivesNotifications: true,
            receivesEmails: true,
            isTest: false,
            groupIds: [],
            roleIds: [],
            languageId: '',
        },
        validate: {
            email: (value) => {
                if (mode === 'edit') return null; // Skip validation in edit mode
                if (!value) return 'Email is required';
                if (!/^\S+@\S+$/.test(value)) return 'Invalid email format';
                return null;
            },
            name: (value) => (!value ? 'Name is required' : null),
            user_name: (value) => {
                if (mode === 'edit') return null; // Skip validation in edit mode
                if (!value) return 'Username is required';
                const validation = validateName(value);
                return validation.isValid ? null : validation.error;
            },
            validation_code: (value) => {
                if (mode === 'create' && !value) return 'Validation code is required';
                if (value) {
                    const validation = validateValidationCode(value);
                    return validation.isValid ? null : validation.error;
                }
                return null;
            },
        },
    });

    // Load user data for editing
    useEffect(() => {
        if (mode === 'edit' && userDetails) {
            const storedLanguageId =
                userDetails.id_languages != null
                    ? userDetails.id_languages.toString()
                    : (defaultLanguage?.id.toString() ?? '');
            form.setValues({
                email: userDetails.email,
                name: userDetails.name || '',
                user_name: userDetails.user_name || '',
                validation_code: userDetails.validation_code || '',
                blocked: userDetails.blocked,
                receivesNotifications: userDetails.receives_notifications,
                receivesEmails: userDetails.receives_emails,
                isTest: userDetails.is_test ?? false,
                groupIds: userDetails.groups?.map((g) => g.id.toString()) || [],
                roleIds: userDetails.roles?.map((r) => r.id.toString()) || [],
                languageId: storedLanguageId,
            });
            loadedLanguageIdRef.current = storedLanguageId;
            languageChosenRef.current = false;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional init-on-edit; `form` is a fresh object each render, so depending on it would re-run every render and clobber edits. `form.setValues` is stable.
    }, [mode, userDetails]);

    // Fill the default language once the public list is there, unless the person already chose.
    useEffect(() => {
        if (!opened || !defaultLanguage || languageChosenRef.current) {
            return;
        }
        const defaultId = defaultLanguage.id.toString();
        if (mode === 'create') {
            if (!form.values.languageId) {
                form.setFieldValue('languageId', defaultId);
            }
            return;
        }
        if (mode === 'edit' && userDetails && userDetails.id_languages == null && !form.values.languageId) {
            form.setFieldValue('languageId', defaultId);
            loadedLanguageIdRef.current = defaultId;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- fill the default once; `form` is a fresh object each render.
    }, [opened, mode, defaultLanguage, userDetails]);

    // Reset form when modal closes and invalidate user query on edit
    useEffect(() => {
        if (!opened) {
            form.reset();
            languageChosenRef.current = false;
            loadedLanguageIdRef.current = '';
        } else if (mode === 'edit' && userId) {
            // Invalidate the user's details (the key `useUser` reads) so the form
            // never prefills from a cached copy that a bulk action has outdated:
            // saving would then overwrite the new group membership.
            void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.detail(userId) });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional reset/invalidate on open-close; `form` is a fresh object each render, so depending on it would re-run every render. `form.reset` is stable.
    }, [opened, mode, userId, queryClient]);

    // Handle form submission
    const handleSubmit = async (values: IUserFormValues) => {
        try {
            if (mode === 'create') {
                const createData: ICreateUserRequest = {
                    email: values.email,
                    name: values.name || undefined,
                    user_name: values.user_name,
                    validation_code: values.validation_code,
                    blocked: values.blocked,
                    receives_notifications: values.receivesNotifications,
                    receives_emails: values.receivesEmails,
                    group_ids: values.groupIds.map(id => parseInt(id, 10)),
                    role_ids: values.roleIds.map(id => parseInt(id, 10)),
                    is_test: values.isTest,
                    id_languages: Number(values.languageId),
                };
                await createUserMutation.mutateAsync(createData);
            } else if (userId) {
                const updateData: IUpdateUserRequest = {
                    name: values.name || undefined,
                    blocked: values.blocked,
                    receives_notifications: values.receivesNotifications,
                    receives_emails: values.receivesEmails,
                    group_ids: values.groupIds.map(id => parseInt(id, 10)),
                    role_ids: values.roleIds.map(id => parseInt(id, 10)),
                    is_test: values.isTest,
                };
                if (values.languageId && values.languageId !== loadedLanguageIdRef.current) {
                    updateData.id_languages = Number(values.languageId);
                }
                await updateUserMutation.mutateAsync({ userId, userData: updateData });
            }

            onClose();
        } catch (error) {
            showErrorNotification(
                error,
                'Operation Failed',
                `Failed to ${mode} user`
            );
        }
    };

    const isLoading = isLoadingUser || isLoadingGroups || isLoadingRoles || isLoadingLanguages;
    const isSubmitting = createUserMutation.isPending || updateUserMutation.isPending;

    // Prepare select data
    const groupOptions = groups?.groups?.map((group) => ({
        value: group.id.toString(),
        label: group.name,
    })) || [];

    const roleOptions = roles?.roles?.map((role) => ({
        value: role.id.toString(),
        label: role.name,
    })) || [];

    const languageOptions = languages.map((language) => ({
        value: language.id.toString(),
        label: language.language,
    }));

    const handleSave = () => {
        form.onSubmit(handleSubmit)();
    };

    const clockOffset = userDetails?.test_clock_offset_seconds ?? 0;
    const showClockReadout =
        mode === 'edit' && (userDetails?.is_test || form.values.isTest) && clockOffset > 0;
    const showTestOffNote =
        mode === 'edit' &&
        userDetails?.is_test &&
        !form.values.isTest;

    return (
        <ModalWrapper
            opened={opened}
            onClose={onClose}
            title={mode === 'create' ? 'Create New User' : 'Edit User'}
            size="xl"
            disableScroll
            onSave={handleSave}
            onCancel={onClose}
            isLoading={isSubmitting}
            saveLabel={mode === 'create' ? 'Create User' : 'Update User'}
            cancelLabel="Cancel"
            customActions={
                mode === 'edit' && userId ? (
                    <Group gap="xs">
                        {canReadHistory && (
                            <HistoryActionIcon
                                itemLabel={userDetails?.name || userDetails?.email || 'user'}
                                onOpen={() => setHistoryOpen(true)}
                            />
                        )}
                        <Button component={Link} href={`/admin/users/${userId}/timeline`} variant="light" size="sm">
                            Open timeline
                        </Button>
                    </Group>
                ) : undefined
            }
        >
            {mode === 'edit' && userId && canReadHistory && (
                <RevisionHistoryModal
                    opened={historyOpen}
                    onClose={() => setHistoryOpen(false)}
                    kind="user"
                    itemId={userId}
                    title={`History · user ${userDetails?.name || userDetails?.email || userId}`}
                />
            )}
            <LoadingOverlay visible={isLoading} />

            {/* Two columns: identity on the left, access + preferences on the
                right — the whole form fits without an inner scrollbar. */}
            <form
                onSubmit={(event) => {
                    form.onSubmit(handleSubmit)(event);
                }}
                style={{ maxHeight: 'none', overflow: 'visible' }}
            >
                <Grid gap="xl">
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <Stack gap="md">
                            {mode === 'edit' && userDetails && (
                                <div>
                                    <Text size="sm" fw={500} mb="xs">
                                        User Information
                                    </Text>
                                    <Stack gap="xs">
                                        <Group>
                                            <Text size="sm" fw={500} c="dimmed" className="min-w-[80px]">
                                                Email:
                                            </Text>
                                            <Text size="sm">
                                                {userDetails.email}
                                            </Text>
                                        </Group>
                                        <Group>
                                            <Text size="sm" fw={500} c="dimmed" className="min-w-[80px]">
                                                Username:
                                            </Text>
                                            <Text size="sm">
                                                {userDetails.user_name || '-'}
                                            </Text>
                                        </Group>
                                    </Stack>
                                </div>
                            )}

                            <div>
                                <Text size="sm" fw={500} mb="xs">
                                    {mode === 'create' ? 'Basic Information' : 'Editable Information'}
                                </Text>
                                <Stack gap="sm">
                                    {mode === 'create' && (
                                        <>
                                            <TextInput
                                                label="Email"
                                                placeholder="user@example.com"
                                                required
                                                autoComplete="off"
                                                {...form.getInputProps('email')}
                                            />

                                            <TextInput
                                                label="Full Name"
                                                placeholder="John Doe"
                                                required
                                                autoComplete="off"
                                                {...form.getInputProps('name')}
                                            />
                                            <TextInput
                                                label="Username"
                                                placeholder="johndoe"
                                                required
                                                autoComplete="off"
                                                description="Only letters, numbers, hyphens, underscores, and dots allowed"
                                                {...form.getInputProps('user_name')}
                                            />

                                            <TextInput
                                                label="Validation Code"
                                                placeholder="Enter validation code"
                                                required
                                                autoComplete="off"
                                                description="Max 16 characters. Only letters, numbers, hyphens, underscores, and dots allowed"
                                                {...form.getInputProps('validation_code')}
                                            />
                                        </>
                                    )}

                                    {mode === 'edit' && (
                                        <TextInput
                                            label="Full Name"
                                            placeholder="John Doe"
                                            required
                                            autoComplete="off"
                                            {...form.getInputProps('name')}
                                        />
                                    )}
                                </Stack>
                            </div>

                            <Divider />

                            <div>
                                <Text size="sm" fw={500} mb="xs">
                                    Status
                                </Text>
                                <Stack gap="sm">
                                    <Switch
                                        label="Block User"
                                        description="Blocked users cannot log in to the system"
                                        {...form.getInputProps('blocked', { type: 'checkbox' })}
                                    />
                                    <Switch
                                        label="Test participant"
                                        description="A test participant takes part like everyone else, but its records stay out of the data browser and the exports unless you ask for them, and its clock can be moved forward on its timeline to see jobs run."
                                        {...form.getInputProps('isTest', { type: 'checkbox' })}
                                    />
                                    {showClockReadout && (
                                        <Text size="sm" c="dimmed">
                                            Clock: {formatClockOffset(clockOffset)} ahead
                                        </Text>
                                    )}
                                    {showTestOffNote && (
                                        <Text size="sm" c="orange">
                                            Turning this off puts the clock back to real time.
                                        </Text>
                                    )}
                                </Stack>
                            </div>
                        </Stack>
                    </Grid.Col>

                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <Stack gap="md">
                            <div>
                                <Text size="sm" fw={500} mb="xs">
                                    Groups and Roles
                                </Text>
                                <Stack gap="sm">
                                    <MultiSelect
                                        label="User Groups"
                                        placeholder="Select groups"
                                        data={groupOptions}
                                        searchable
                                        clearable
                                        {...form.getInputProps('groupIds')}
                                    />

                                    <MultiSelect
                                        label="User Roles"
                                        placeholder="Select roles"
                                        data={roleOptions}
                                        searchable
                                        clearable
                                        {...form.getInputProps('roleIds')}
                                    />

                                    <Select
                                        label="Language"
                                        placeholder="Select language"
                                        data={languageOptions}
                                        allowDeselect={false}
                                        value={form.values.languageId || null}
                                        onChange={(value) => {
                                            languageChosenRef.current = true;
                                            form.setFieldValue('languageId', value ?? '');
                                        }}
                                    />
                                </Stack>
                            </div>

                            <Divider />

                            {/* Communication preferences (issue #29) */}
                            <div>
                                <Text size="sm" fw={500} mb="xs">
                                    Communication Preferences
                                </Text>
                                <Stack gap="sm">
                                    <Switch
                                        label="Receives notifications"
                                        description="Allow scheduled push notifications. Account/security messages are always delivered."
                                        {...form.getInputProps('receivesNotifications', { type: 'checkbox' })}
                                    />
                                    <Switch
                                        label="Receives emails"
                                        description="Allow scheduled (non-essential) emails. Required system emails are always sent."
                                        {...form.getInputProps('receivesEmails', { type: 'checkbox' })}
                                    />
                                </Stack>
                            </div>
                        </Stack>
                    </Grid.Col>
                </Grid>
            </form>
        </ModalWrapper>
    );
} 
