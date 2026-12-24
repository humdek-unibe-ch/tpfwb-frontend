/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { type default as React, useState, Fragment } from 'react';
import {
    Paper,
    Title,
    Text,
    Stack,
    Group,
    TextInput,
    PasswordInput,
    Select,
    Button,
    Alert,
    Card,
    Modal,
    Accordion,
    Switch,
    SimpleGrid
} from '@mantine/core';
import { IconUser, IconKey, IconTrash, IconAlertTriangle, IconCheck, IconX, IconClock, IconBell } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useLogout } from '@refinedev/core';
import { notifications } from '@mantine/notifications';
import { ROUTES } from '../../../../config/routes.config';
import { useAuthUser } from '../../../../hooks/useUserData';
import {
    useUpdateNameMutation,
    useUpdatePasswordMutation,
    useUpdateTimezoneMutation,
    useUpdateCommunicationPreferencesMutation,
    useUpdateActivityPreferenceMutation,
    useDeleteAccountMutation,
} from '../../../../hooks/mutations/useProfileMutations';
import { useLookupsByType } from '../../../../hooks/useLookups';
import { type IProfileStyle } from '../../../../types/common/styles.types';
import { sanitizeHtmlForInline } from '../../../../utils/html-sanitizer.utils';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import { formatVisitorDate } from '../../../../utils/date-time.utils';
import { useSystemText } from '../../../../hooks/useSystemText';

/**
 * Helper component to render HTML content safely
 */
const HtmlContent: React.FC<{ html: string; className?: string }> = ({ html, className }) => {
    if (!html) return null;
    return (
        <div
            className={className}
            dangerouslySetInnerHTML={{ __html: sanitizeHtmlForInline(html) }}
        />
    );
};

/**
 * Props interface for ProfileStyle component
 */
/**
 * Props interface for IProfileStyle component
 */
interface IProfileStyleProps {
    style: IProfileStyle;
    styleProps: Record<string, unknown>;
    cssClass: string;
}

/**
 * ProfileStyle component renders a comprehensive user profile management interface
 * with sections for user information display, name change (the username cannot be changed), password reset, and account deletion
 */
const ProfileStyle: React.FC<IProfileStyleProps> = ({ style, styleProps, cssClass }) => {
    const t = useSystemText();
    const router = useRouter();
    const { mutateAsync: signOut } = useLogout();
    const { user, isLoading: userLoading } = useAuthUser();

    // Zone lookups
    const timezoneLookups = useLookupsByType('timezones');

    // Mutations
    const updateNameMutation = useUpdateNameMutation();
    const updatePasswordMutation = useUpdatePasswordMutation();
    const updateTimezoneMutation = useUpdateTimezoneMutation();
    const updateCommunicationPreferencesMutation = useUpdateCommunicationPreferencesMutation();
    const updateActivityPreferenceMutation = useUpdateActivityPreferenceMutation();
    const deleteAccountMutation = useDeleteAccountMutation();
    const [activityShareError, setActivityShareError] = useState('');

    // Form states
    const [nameForm, setNameForm] = useState({
        newName: '',
        isSubmitting: false,
        error: '',
        success: ''
    });

    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
        isSubmitting: false,
        error: '',
        success: ''
    });

    const [timezoneForm, setTimezoneForm] = useState({
        timezoneId: '',
        isSubmitting: false,
        error: '',
        success: ''
    });

    // Communication preferences (issue #29). Pending overrides default to null so
    // the displayed value is derived from the loaded user until the admin toggles
    // a switch — this avoids a setState-in-effect initialization.
    const [communicationPending, setCommunicationPending] = useState<{
        receivesNotifications: boolean | null;
        receivesEmails: boolean | null;
    }>({ receivesNotifications: null, receivesEmails: null });
    const [communicationMessage, setCommunicationMessage] = useState({ error: '', success: '' });

    const [deleteForm, setDeleteForm] = useState({
        email: '',
        isSubmitting: false,
        error: '',
        success: ''
    });

    // Modal states
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);

    // Initialize timezone form with user's current timezone. Render-phase
    // update: the `timezoneId === '' && !success` guard makes it run once,
    // replacing the previous effect.
    if (user?.timezoneId && timezoneForm.timezoneId === '' && !timezoneForm.success) {
        setTimezoneForm(prev => ({
            ...prev,
            timezoneId: user.timezoneId!.toString()
        }));
    }

    // Derived communication preference values: pending override, else the loaded
    // user's value, else a safe default.
    const receivesNotificationsValue = communicationPending.receivesNotifications ?? user?.receivesNotifications ?? true;
    const receivesEmailsValue = communicationPending.receivesEmails ?? user?.receivesEmails ?? true;

    // Extract field values
    const profileTitle = style.profile_title?.content || t('web.profile.my_profile');

    // User info labels
    const accountInfoTitle = style.profile_account_info_title?.content || t('web.profile.account_information');
    const labelEmail = style.profile_label_email?.content || t('web.profile.email');
    const labelUsername = style.profile_label_username?.content || t('web.profile.username');
    const labelName = style.profile_label_name?.content || t('web.profile.full_name');
    const labelCreated = style.profile_label_created?.content || t('web.profile.account_created');
    const labelLastLogin = style.profile_label_last_login?.content || t('web.profile.last_login');
    const labelTimezone = style.profile_label_timezone?.content || t('web.profile.timezone');

    // Name change fields
    const nameChangeTitle = style.profile_name_change_title?.content || t('web.profile.change_display_name');
    const nameChangeDescription = style.profile_name_change_description?.content || t('web.profile.p_update_display_name');
    const nameChangeLabel = style.profile_name_change_label?.content || t('web.profile.new_display_name');
    const nameChangePlaceholder = style.profile_name_change_placeholder?.content || t('web.profile.enter_new_display_name');
    const nameChangeButton = style.profile_name_change_button?.content || t('web.profile.update_display_name');

    // Name change messages
    const nameSuccess = style.profile_name_change_success?.content || t('web.profile.display_name_updated_successfully');
    const nameErrorRequired = style.profile_name_change_error_required?.content || t('web.profile.display_name_required');
    const _nameErrorInvalid = style.profile_name_change_error_invalid?.content || 'Display name contains invalid characters';
    const nameErrorGeneral = style.profile_name_change_error_general?.content || t('web.profile.failed_update_display_name');

    // Password reset fields
    const passwordResetTitle = style.profile_password_reset_title?.content || t('web.profile.change_password');
    const passwordResetDescription = style.profile_password_reset_description?.content || t('web.profile.p_set_new_password');
    const passwordResetLabelCurrent = style.profile_password_reset_label_current?.content || t('web.profile.current_password');
    const passwordResetLabelNew = style.profile_password_reset_label_new?.content || t('web.profile.new_password');
    const passwordResetLabelConfirm = style.profile_password_reset_label_confirm?.content || t('web.profile.confirm_new_password');
    const passwordResetPlaceholderCurrent = style.profile_password_reset_placeholder_current?.content || t('web.profile.enter_current_password');
    const passwordResetPlaceholderNew = style.profile_password_reset_placeholder_new?.content || t('web.profile.enter_new_password');
    const passwordResetPlaceholderConfirm = style.profile_password_reset_placeholder_confirm?.content || t('web.reset_password_style.reset_label_pw_confirm');
    const passwordResetButton = style.profile_password_reset_button?.content || t('web.profile.update_password');

    // Password reset messages
    const passwordErrorCurrentRequired = style.profile_password_reset_error_current_required?.content || t('web.profile.current_password_required');
    const passwordErrorCurrentWrong = style.profile_password_reset_error_current_wrong?.content || t('web.profile.current_password_incorrect');
    const passwordErrorNewRequired = style.profile_password_reset_error_new_required?.content || t('web.profile.new_password_required');
    const passwordErrorConfirmRequired = style.profile_password_reset_error_confirm_required?.content || t('web.profile.password_confirmation_required');
    const passwordErrorMismatch = style.profile_password_reset_error_mismatch?.content || t('web.profile.new_passwords_do_not');
    const passwordErrorWeak = style.profile_password_reset_error_weak?.content || t('web.profile.password_too_weak_please');
    const passwordErrorGeneral = style.profile_password_reset_error_general?.content || t('web.profile.failed_update_password_please');

    // Zone change fields
    const timezoneChangeTitle = style.profile_timezone_change_title?.content || t('web.profile.change_timezone');
    const timezoneChangeDescription = style.profile_timezone_change_description?.content || t('web.profile.p_select_preferred_timezone');
    const timezoneChangeLabel = style.profile_timezone_change_label?.content || t('web.profile.timezone');
    const timezoneChangePlaceholder = style.profile_timezone_change_placeholder?.content || t('web.profile.select_timezone');
    const timezoneChangeButton = style.profile_timezone_change_button?.content || t('web.profile.update_timezone');

    // Zone change messages
    const timezoneSuccess = style.profile_timezone_change_success?.content || t('web.profile.timezone_updated_successfully');
    const timezoneErrorRequired = style.profile_timezone_change_error_required?.content || t('web.profile.timezone_required');
    const timezoneErrorGeneral = style.profile_timezone_change_error_general?.content || t('web.profile.failed_update_timezone_please');

    // Communication preferences fields (issue #29)
    const communicationTitle = style.profile_communication_preferences_title?.content || t('web.profile.communication_preferences');
    const communicationDescription = style.profile_communication_preferences_description?.content || t('web.profile.p_choose_which_messages');
    const receiveNotificationsLabel = style.profile_receive_notifications_label?.content || t('web.profile.receive_notifications');
    const receiveNotificationsDescription = style.profile_receive_notifications_description?.content || t('web.profile.allow_scheduled_push_notifications');
    const receiveEmailsLabel = style.profile_receive_emails_label?.content || t('web.profile.receive_emails');
    const receiveEmailsDescription = style.profile_receive_emails_description?.content || t('web.profile.allow_scheduled_non_essential');
    const communicationButton = style.profile_communication_preferences_button?.content || t('web.profile.update_preferences');
    const communicationSuccess = style.profile_communication_preferences_success?.content || t('web.profile.communication_preferences_updated_successfully');
    const communicationErrorGeneral = style.profile_communication_preferences_error_general?.content || t('web.profile.failed_update_communication_preferences');

    const activityShareLabel = style.activity_share_label?.content || t('web.profile.share_my_activity');
    const activityShareDescription = style.activity_share_description?.content
        || t('web.profile.allow_researchers_see_which');
    const activityChoice = user?.activity?.choice;
    const showActivitySwitch = activityChoice === 'opt_in' || activityChoice === 'opt_out';
    const activityShareOn = user?.activity?.share === true;

    // Account deletion fields
    const deleteTitle = style.profile_delete_title?.content || t('web.profile.delete_account');
    const deleteDescription = style.profile_delete_description?.content || t('web.profile.p_permanently_delete_account');
    const deleteAlertText = style.profile_delete_alert_text?.content || t('web.profile.action_cannot_undone_all');
    const deleteModalWarning = style.profile_delete_modal_warning?.content || t('web.profile.p_deleting_account_will');
    const deleteLabelEmail = style.profile_delete_label_email?.content || t('web.profile.confirm_email');
    const deletePlaceholderEmail = style.profile_delete_placeholder_email?.content || t('web.profile.enter_email_confirm');
    const deleteButton = style.profile_delete_button?.content || t('web.profile.delete_account');

    // Account deletion messages
    const deleteSuccess = style.profile_delete_success?.content || t('web.profile.account_deleted_successfully');
    const deleteErrorEmailRequired = style.profile_delete_error_email_required?.content || t('web.profile.email_confirmation_required');
    const deleteErrorEmailMismatch = style.profile_delete_error_email_mismatch?.content || t('web.profile.email_does_not_match');
    const deleteErrorGeneral = style.profile_delete_error_general?.content || t('web.profile.failed_delete_account_please');

    // UI Configuration
    const gap = style.profile_gap?.content || 'md';
    const useAccordion = style.profile_use_accordion?.content === '1' || style.profile_use_accordion?.content === 'true';
    const accordionMultiple = style.profile_accordion_multiple?.content === '1' || style.profile_accordion_multiple?.content === 'true';
    const defaultOpenedSections = style.profile_accordion_default_opened?.content ?
        style.profile_accordion_default_opened.content.split(',').map(s => s.trim()) :
        ['user_info'];

    // Styling options
    const cardVariant = style.profile_variant?.content || 'default';
    const cardRadius = style.profile_radius?.content || 'sm';
    const cardShadow = style.profile_shadow?.content || 'sm';

    // Layout configuration
    const columns = parseInt(style.profile_columns?.content || '1');

    

    // Convert spacing values to CSS
    const _getSpacingValue = (value: string) => {
        if (value === 'none') return undefined;
        return value; // Mantine handles xs, sm, md, lg, xl
    };

    // Backend envelope `error` only — never HTTP reason phrases in `message`.
    const getBackendErrorMessage = (error: unknown) => getApiErrorText(error);

    // Name change handlers
    const handleNameChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setNameForm(prev => ({ ...prev, error: '', success: '' }));

        if (!nameForm.newName.trim()) {
            setNameForm(prev => ({ ...prev, error: nameErrorRequired }));
            return;
        }

        updateNameMutation.mutate(
            { newName: nameForm.newName },
            {
                onSuccess: () => {
                    setNameForm(prev => ({
                        ...prev,
                        success: nameSuccess,
                        newName: '',
                        isSubmitting: false
                    }));
                },
                onError: (error: unknown) => {
                    let errorMessage = nameErrorGeneral;

                    // Include backend error message if available
                    const backendError = getBackendErrorMessage(error);
                    if (backendError && backendError !== errorMessage) {
                        errorMessage = `${errorMessage} ${backendError}`;
                    }

                    setNameForm(prev => ({ ...prev, error: errorMessage, isSubmitting: false }));
                }
            }
        );
    };

    // Password change handlers
    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordForm(prev => ({ ...prev, error: '', success: '' }));

        if (!passwordForm.currentPassword) {
            setPasswordForm(prev => ({ ...prev, error: passwordErrorCurrentRequired }));
            return;
        }
        if (!passwordForm.newPassword) {
            setPasswordForm(prev => ({ ...prev, error: passwordErrorNewRequired }));
            return;
        }
        if (!passwordForm.confirmPassword) {
            setPasswordForm(prev => ({ ...prev, error: passwordErrorConfirmRequired }));
            return;
        }
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            setPasswordForm(prev => ({ ...prev, error: passwordErrorMismatch }));
            return;
        }

        updatePasswordMutation.mutate(
            {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            },
            {
                onSuccess: () => {
                    setPasswordForm(prev => ({
                        ...prev,
                        success: '',
                        currentPassword: '',
                        newPassword: '',
                        confirmPassword: '',
                        isSubmitting: false
                    }));
                    // The server ended every session. Sign out on this client too,
                    // then the sign-in page, with the text that says why.
                    void (async () => {
                        await signOut();
                        notifications.show({
                            message: t('web.profile.password_changed_sign_in'),
                            color: 'green',
                        });
                        router.push(ROUTES.LOGIN);
                    })();
                },
                onError: (error: unknown) => {
                    let errorMessage = passwordErrorGeneral;
                    const err = error as { response?: { status?: number } };
                    if (err?.response?.status === 401) {
                        errorMessage = passwordErrorCurrentWrong;
                    } else if (err?.response?.status === 400) {
                        errorMessage = passwordErrorWeak;
                    }

                    // Include backend error message if available
                    const backendError = getBackendErrorMessage(error);
                    if (backendError && backendError !== errorMessage) {
                        errorMessage = `${errorMessage} ${backendError}`;
                    }

                    setPasswordForm(prev => ({ ...prev, error: errorMessage, isSubmitting: false }));
                }
            }
        );
    };

    // Zone change handlers
    const handleTimezoneChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setTimezoneForm(prev => ({ ...prev, error: '', success: '' }));

        if (!timezoneForm.timezoneId) {
            setTimezoneForm(prev => ({ ...prev, error: timezoneErrorRequired }));
            return;
        }

        updateTimezoneMutation.mutate(
            { timezoneId: parseInt(timezoneForm.timezoneId) },
            {
                onSuccess: () => {
                    setTimezoneForm(prev => ({
                        ...prev,
                        success: timezoneSuccess,
                        isSubmitting: false
                    }));
                },
                onError: (error: unknown) => {
                    let errorMessage = timezoneErrorGeneral;

                    // Include backend error message if available
                    const backendError = getBackendErrorMessage(error);
                    if (backendError && backendError !== errorMessage) {
                        errorMessage = `${errorMessage} ${backendError}`;
                    }

                    setTimezoneForm(prev => ({ ...prev, error: errorMessage, isSubmitting: false }));
                }
            }
        );
    };

    // Communication preferences handler (issue #29)
    const handleCommunicationChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setCommunicationMessage({ error: '', success: '' });

        updateCommunicationPreferencesMutation.mutate(
            {
                receivesNotifications: receivesNotificationsValue,
                receivesEmails: receivesEmailsValue
            },
            {
                onSuccess: () => {
                    setCommunicationMessage({ error: '', success: communicationSuccess });
                },
                onError: (error: unknown) => {
                    let errorMessage = communicationErrorGeneral;

                    const backendError = getBackendErrorMessage(error);
                    if (backendError && backendError !== errorMessage) {
                        errorMessage = `${errorMessage} ${backendError}`;
                    }

                    setCommunicationMessage({ error: errorMessage, success: '' });
                }
            }
        );
    };

    // Account deletion handlers
    const handleDeleteAccount = async () => {
        setDeleteForm(prev => ({ ...prev, error: '', success: '' }));

        if (!deleteForm.email.trim()) {
            setDeleteForm(prev => ({ ...prev, error: deleteErrorEmailRequired }));
            return;
        }

        if (deleteForm.email !== user?.email) {
            setDeleteForm(prev => ({ ...prev, error: deleteErrorEmailMismatch }));
            return;
        }

        deleteAccountMutation.mutate(
            { emailConfirmation: deleteForm.email },
            {
                onSuccess: () => {
                    setDeleteForm(prev => ({
                        ...prev,
                        success: deleteSuccess,
                        email: '',
                        isSubmitting: false
                    }));
                    setDeleteModalOpen(false);
                },
                onError: (error: unknown) => {
                    let errorMessage = deleteErrorGeneral;

                    // Include backend error message if available
                    const backendError = getBackendErrorMessage(error);
                    if (backendError && backendError !== errorMessage) {
                        errorMessage = `${errorMessage} ${backendError}`;
                    }

                    setDeleteForm(prev => ({ ...prev, error: errorMessage, isSubmitting: false }));
                }
            }
        );
    };

    if (userLoading) {
        return <div>{t('web.profile.loading')}</div>;
    }

    if (!user) {
        return (
            <Alert color="red" title={t('web.profile.authentication_required')}>
                {t('web.profile.must_logged_view_profile')}
            </Alert>
        );
    }

    // Helper function to create card content
    const renderUserInfoCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="md" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{accountInfoTitle}</Title>
            )}
            <Stack gap="sm">
                <Group>
                    <Text fw={500} w={120}>{labelEmail}:</Text>
                    <Text>{user.email}</Text>
                </Group>
                <Group>
                    <Text fw={500} w={120}>{labelUsername}:</Text>
                    <Text>{user.user_name || '—'}</Text>
                </Group>
                <Group>
                    <Text fw={500} w={120}>{labelName}:</Text>
                    <Text>{user.name}</Text>
                </Group>
                <Group>
                    <Text fw={500} w={120}>{labelCreated}:</Text>
                    <Text>{formatVisitorDate(user.createdAt, { locale: user.languageLocale, timeZone: user.timezoneLookupCode, withTime: false }) ?? '—'}</Text>
                </Group>
                <Group>
                    <Text fw={500} w={120}>{labelLastLogin}:</Text>
                    <Text>{formatVisitorDate(user.lastLogin, { locale: user.languageLocale, timeZone: user.timezoneLookupCode, withTime: true }) ?? '—'}</Text>
                </Group>
                <Group>
                    <Text fw={500} w={120}>{labelTimezone}:</Text>
                    <Text>{user.timezoneLookupValue || '—'}</Text>
                </Group>
            </Stack>
        </Card>
    );

    const renderNameChangeCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="sm" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{nameChangeTitle}</Title>
            )}
            <HtmlContent html={nameChangeDescription} className="mb-md text-dimmed" />

            <form onSubmit={handleNameChange}>
                <Stack gap="md">
                    <TextInput
                        label={nameChangeLabel}
                        placeholder={nameChangePlaceholder}
                        value={nameForm.newName}
                        onChange={(e) => setNameForm(prev => ({ ...prev, newName: e.target.value }))}
                        error={nameForm.error}
                        disabled={nameForm.isSubmitting}
                    />

                    {nameForm.success && (
                        <Alert color="green" icon={<IconCheck size={16} />}>
                            {nameForm.success}
                        </Alert>
                    )}

                    <Button
                        type="submit"
                        loading={nameForm.isSubmitting}
                        leftSection={<IconUser size={16} />}
                    >
                        {nameChangeButton}
                    </Button>
                </Stack>
            </form>
        </Card>
    );

    const renderPasswordChangeCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="sm" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{passwordResetTitle}</Title>
            )}
            <HtmlContent html={passwordResetDescription} className="mb-md text-dimmed" />

            <form onSubmit={handlePasswordChange}>
                <Stack gap="md">
                    <PasswordInput
                        label={passwordResetLabelCurrent}
                        placeholder={passwordResetPlaceholderCurrent}
                        value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                        disabled={passwordForm.isSubmitting}
                    />

                    <PasswordInput
                        label={passwordResetLabelNew}
                        placeholder={passwordResetPlaceholderNew}
                        value={passwordForm.newPassword}
                        onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                        disabled={passwordForm.isSubmitting}
                    />

                    <PasswordInput
                        label={passwordResetLabelConfirm}
                        placeholder={passwordResetPlaceholderConfirm}
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        disabled={passwordForm.isSubmitting}
                    />

                    {passwordForm.error && (
                        <Alert color="red" icon={<IconX size={16} />}>
                            {passwordForm.error}
                        </Alert>
                    )}

                    {passwordForm.success && (
                        <Alert color="green" icon={<IconCheck size={16} />}>
                            {passwordForm.success}
                        </Alert>
                    )}

                    <Button
                        type="submit"
                        loading={passwordForm.isSubmitting}
                        leftSection={<IconKey size={16} />}
                    >
                        {passwordResetButton}
                    </Button>
                </Stack>
            </form>
        </Card>
    );

    const renderTimezoneChangeCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="sm" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{timezoneChangeTitle}</Title>
            )}
            <HtmlContent html={timezoneChangeDescription} className="mb-md text-dimmed" />

            <form onSubmit={handleTimezoneChange}>
                <Stack gap="md">
                    <Select
                        label={timezoneChangeLabel}
                        placeholder={timezoneChangePlaceholder}
                        data={timezoneLookups.map(tz => ({
                            value: tz.id.toString(),
                            label: `${tz.lookupCode} - ${tz.lookupDescription}`
                        }))}
                        value={timezoneForm.timezoneId}
                        onChange={(value) => setTimezoneForm(prev => ({ ...prev, timezoneId: value || '' }))}
                        searchable
                        required
                        error={timezoneForm.error}
                        disabled={timezoneForm.isSubmitting}
                    />

                    {timezoneForm.success && (
                        <Alert color="green" icon={<IconCheck size={16} />}>
                            {timezoneForm.success}
                        </Alert>
                    )}

                    <Button
                        type="submit"
                        loading={timezoneForm.isSubmitting}
                        leftSection={<IconClock size={16} />}
                    >
                        {timezoneChangeButton}
                    </Button>
                </Stack>
            </form>
        </Card>
    );

    const renderCommunicationPreferencesCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="sm" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{communicationTitle}</Title>
            )}
            <HtmlContent html={communicationDescription} className="mb-md text-dimmed" />

            <form onSubmit={handleCommunicationChange}>
                <Stack gap="md">
                    <Switch
                        label={receiveNotificationsLabel}
                        description={receiveNotificationsDescription}
                        checked={receivesNotificationsValue}
                        onChange={(e) => {
                            const checked = e.currentTarget.checked;
                            setCommunicationPending(prev => ({ ...prev, receivesNotifications: checked }));
                            setCommunicationMessage({ error: '', success: '' });
                        }}
                        disabled={updateCommunicationPreferencesMutation.isPending}
                    />

                    <Switch
                        label={receiveEmailsLabel}
                        description={receiveEmailsDescription}
                        checked={receivesEmailsValue}
                        onChange={(e) => {
                            const checked = e.currentTarget.checked;
                            setCommunicationPending(prev => ({ ...prev, receivesEmails: checked }));
                            setCommunicationMessage({ error: '', success: '' });
                        }}
                        disabled={updateCommunicationPreferencesMutation.isPending}
                    />

                    {communicationMessage.error && (
                        <Alert color="red" icon={<IconX size={16} />}>
                            {communicationMessage.error}
                        </Alert>
                    )}

                    {communicationMessage.success && (
                        <Alert color="green" icon={<IconCheck size={16} />}>
                            {communicationMessage.success}
                        </Alert>
                    )}

                    <Button
                        type="submit"
                        loading={updateCommunicationPreferencesMutation.isPending}
                        leftSection={<IconBell size={16} />}
                    >
                        {communicationButton}
                    </Button>
                </Stack>
            </form>
        </Card>
    );

    const renderActivityShareCard = () => {
        if (!showActivitySwitch) {
            return null;
        }
        return (
            <Card
                withBorder
                radius={cardRadius}
                p="lg"
                variant={cardVariant}
                shadow={cardShadow}
                data-testid="activity-share-switch"
            >
                <Stack gap="md">
                    <Switch
                        label={activityShareLabel}
                        description={activityShareDescription}
                        checked={activityShareOn}
                        onChange={(e) => {
                            const checked = e.currentTarget.checked;
                            setActivityShareError('');
                            updateActivityPreferenceMutation.mutate(
                                { share: checked },
                                {
                                    onError: (err: unknown) => {
                                        setActivityShareError(
                                            getApiErrorText(err) ?? t('web.profile.could_not_update_activity'),
                                        );
                                    },
                                },
                            );
                        }}
                        disabled={updateActivityPreferenceMutation.isPending}
                    />
                    {activityShareError && (
                        <Alert color="red" icon={<IconX size={16} />}>
                            {activityShareError}
                        </Alert>
                    )}
                </Stack>
            </Card>
        );
    };

    const renderAccountDeletionCard = () => (
        <Card
            withBorder
            radius={cardRadius}
            p="lg"
            variant={cardVariant}
            shadow={cardShadow}
        >
            {!useAccordion && (
            <Title order={3} mb="sm" c="red" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{deleteTitle}</Title>
            )}
            <HtmlContent html={deleteDescription} className="mb-md text-dimmed" />

            <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
                {deleteAlertText}
            </Alert>

            <Group mt="md">
                <Button
                    color="red"
                    variant="light"
                    leftSection={<IconTrash size={16} />}
                    onClick={() => setDeleteModalOpen(true)}
                >
                    {deleteButton}
                </Button>
            </Group>
        </Card>
    );

    // Create grid layout for non-accordion mode
    const renderGridLayout = () => {
        const activityCard = renderActivityShareCard();
        const cards = [
            <Fragment key="user-info">{renderUserInfoCard()}</Fragment>,
            <Fragment key="name-change">{renderNameChangeCard()}</Fragment>,
            <Fragment key="timezone-change">{renderTimezoneChangeCard()}</Fragment>,
            <Fragment key="communication-preferences">{renderCommunicationPreferencesCard()}</Fragment>,
            ...(activityCard ? [<Fragment key="activity-share">{activityCard}</Fragment>] : []),
            <Fragment key="password-change">{renderPasswordChangeCard()}</Fragment>,
            <Fragment key="account-delete">{renderAccountDeletionCard()}</Fragment>
        ];

        if (columns === 1) {
            return <Stack gap={gap}>{cards}</Stack>;
        }

        return (
            <SimpleGrid cols={{ base: 1, sm: columns }} spacing={gap}>
                {cards}
            </SimpleGrid>
        );
    };

    return (
        <Stack
            gap={gap}
            {...styleProps} className={cssClass}
        >
            {/* Profile Header */}
            {profileTitle && (
            <Paper p="lg" radius="md" withBorder>
                <Group>
                    <IconUser size={32} />
                        <Title order={2} style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>{profileTitle}</Title>
                    </Group>
                </Paper>
            )}

            {useAccordion ? (
                <Accordion
                    multiple={accordionMultiple}
                    defaultValue={defaultOpenedSections}
                    variant={cardVariant}
                    radius={cardRadius}
                >
                    <Accordion.Item value="user_info">
                        <Accordion.Control icon={<IconUser size={16} />}>
                            {accountInfoTitle}
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderUserInfoCard()}
                        </Accordion.Panel>
                    </Accordion.Item>

                    <Accordion.Item value="name_change">
                        <Accordion.Control icon={<IconUser size={16} />}>
                            {nameChangeTitle}
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderNameChangeCard()}
                        </Accordion.Panel>
                    </Accordion.Item>

                    <Accordion.Item value="timezone_change">
                        <Accordion.Control icon={<IconClock size={16} />}>
                            {timezoneChangeTitle}
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderTimezoneChangeCard()}
                        </Accordion.Panel>
                    </Accordion.Item>

                    <Accordion.Item value="communication_preferences">
                        <Accordion.Control icon={<IconBell size={16} />}>
                            {communicationTitle}
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderCommunicationPreferencesCard()}
                        </Accordion.Panel>
                    </Accordion.Item>

                    {showActivitySwitch && (
                        <Accordion.Item value="activity_share">
                            <Accordion.Control icon={<IconBell size={16} />}>
                                {activityShareLabel}
                            </Accordion.Control>
                            <Accordion.Panel>
                                {renderActivityShareCard()}
                            </Accordion.Panel>
                        </Accordion.Item>
                    )}

                    <Accordion.Item value="password_reset">
                        <Accordion.Control icon={<IconKey size={16} />}>
                            {passwordResetTitle}
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderPasswordChangeCard()}
                        </Accordion.Panel>
                    </Accordion.Item>

                    <Accordion.Item value="account_delete">
                        <Accordion.Control icon={<IconTrash size={16} />}>
                            <Text c="red">{deleteTitle}</Text>
                        </Accordion.Control>
                        <Accordion.Panel>
                            {renderAccountDeletionCard()}
                        </Accordion.Panel>
                    </Accordion.Item>
                </Accordion>
            ) : (
                renderGridLayout()
            )}

            {/* Account removal dialog */}
            <Modal
                opened={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                closeButtonProps={{ 'aria-label': t('web.form_list.close') }}
                title={deleteTitle}
                centered
            >
                <Stack gap="md">
                    <Alert color="red" icon={<IconAlertTriangle size={16} />}>
                        <Text fw={500}>{t('web.profile.warning_action_cannot_undone')}</Text>
                        <HtmlContent html={deleteModalWarning} className="mb-md text-dimmed" />
                    </Alert>

                    <TextInput
                        label={deleteLabelEmail}
                        placeholder={deletePlaceholderEmail}
                        value={deleteForm.email}
                        onChange={(e) => setDeleteForm(prev => ({ ...prev, email: e.target.value }))}
                        error={deleteForm.error}
                        disabled={deleteForm.isSubmitting}
                    />

                    {deleteForm.success && (
                        <Alert color="green" icon={<IconCheck size={16} />}>
                            {deleteForm.success}
                        </Alert>
                    )}

                    <Group>
                        <Button
                            color="red"
                            loading={deleteForm.isSubmitting}
                            onClick={handleDeleteAccount}
                        >
                            {deleteButton}
                        </Button>
                        <Button
                            variant="light"
                            onClick={() => setDeleteModalOpen(false)}
                        >
                            {t('web.form_list.cancel')}
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </Stack>
    );
};

export default ProfileStyle;
