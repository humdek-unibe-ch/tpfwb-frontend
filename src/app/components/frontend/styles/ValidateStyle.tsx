/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';
import { type default as React, useState, useCallback, useRef } from 'react';
import { Box, Card, Title, TextInput, Button, Group, Alert, Text, LoadingOverlay } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { ROUTES } from '../../../../config/routes.config';
import { type IValidateStyle } from '../../../../types/common/styles.types';
import { usePageContentValue } from '../../../../hooks/usePageContentValue';
import { useRouter } from 'next/navigation';
import { useValidateTokenMutation, useCompleteValidationMutation, useTokenValidation } from '../../../../hooks/mutations/useValidationMutations';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import { renderRichInline } from '../../../../utils/html-sanitizer.utils';
import { useSystemText } from '../../../../hooks/useSystemText';

/**
 * Props interface for IValidateStyle component
 */
interface IValidateStyleProps {
    style: IValidateStyle;
    styleProps: Record<string, unknown>;
    cssClass: string;
}

const ValidateStyle: React.FC<IValidateStyleProps> = ({ style, styleProps, cssClass }) => {
    const t = useSystemText();
    const router = useRouter();
    const pageContent = usePageContentValue();
    const [formKey, _setFormKey] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const formRef = useRef<HTMLFormElement | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        password: '',
        passwordConfirm: ''
    });
    const [errors, setErrors] = useState<string[]>([]);
    const [_success, _setSuccess] = useState(false);
    const [passwordError, setPasswordError] = useState<string>('');
    const [redirectCountdown, setRedirectCountdown] = useState(3);

    // DB-driven routing (issue #30): the token comes from the resolved
    // page's snake_case `route_params` (`/validate/{token}`), not from
    // re-parsing the URL. Works for any public path the CMS maps to this page.
    const token = pageContent?.route_params?.token ?? '';

    // Token validation hooks
    const { data: tokenValidation, isLoading: isValidatingToken, error: tokenValidationError } = useTokenValidation(token);
    const _validateTokenMutation = useValidateTokenMutation();
    const completeValidationMutation = useCompleteValidationMutation();

    // Extract form configuration from style
    const title = style.title?.content || t('web.validate.title');
    const subtitle = style.subtitle?.content || t('web.validate.subtitle');
    const labelName = style.label_name?.content || t('web.validate.name');
    const labelPw = style.label_pw?.content || t('web.login_style.label_password');
    const labelPwConfirm = style.label_pw_confirm?.content || t('web.validate.confirm_password');
    const labelActivate = style.label_activate?.content || t('web.validate.activate');
    const alertFail = style.alert_fail?.content || t('web.validate.validation_failed');
    const alertSuccess = style.alert_success?.content || t('web.validate.validation_successful');
    const namePlaceholder = style.name_placeholder?.content || t('web.validate.name_placeholder');
    const nameDescription = style.name_description?.content;
    const pwPlaceholder = style.pw_placeholder?.content || t('web.validate.password_placeholder');
    const anonymousUserNameDescription = style.anonymous_user_name_description?.content || t('web.validate.name_visible');

    // Activation lifecycle status text users see after the registration email
    // (CMS-managed; fall back to the previous hardcoded English copy). The
    // dynamically typed `fields` bag fallback is narrowed to a string.
    const loadingTitle = style.loading_title?.content || (style.fields?.loading_title?.content as string | undefined) || t('web.validate.validating_link');
    const loadingText = style.loading_text?.content || (style.fields?.loading_text?.content as string | undefined) || t('web.validate.please_wait_while_we');
    const errorTitle = style.error_title?.content || (style.fields?.error_title?.content as string | undefined) || t('web.validate.invalid_validation_link');
    const errorHeading = style.error_heading?.content || (style.fields?.error_heading?.content as string | undefined) || t('web.validate.account_validation_failed');
    const errorText = style.error_text?.content || (style.fields?.error_text?.content as string | undefined) || t('web.validate.validation_link_invalid_has');
    const successTitle = style.success_title?.content || (style.fields?.success_title?.content as string | undefined) || t('web.form_style.alert_success_title');
    const redirectText = style.redirect_text?.content || (style.fields?.redirect_text?.content as string | undefined) || t('web.validate.redirecting_login_s', { seconds: redirectCountdown });

    // Form configuration fields
    const _formName = style.name?.content || 'validate_form';
    const alertSuccessConfig = style.alert_success?.content || alertSuccess;
    const cancelUrl = style.btn_cancel_url?.content;
    const saveLabel = style.label_save?.content || t('web.form_style.save');
    const cancelLabel = style.label_cancel?.content || t('web.form_list.cancel');

    // Button styling
    const buttonSize = style.buttons_size?.content || 'sm';
    const buttonRadius = style.buttons_radius?.content || 'sm';
    const buttonVariant = style.buttons_variant?.content || 'filled';
    const buttonPosition = style.buttons_position?.content || 'space-between';
    const buttonOrder = style.buttons_order?.content || 'save-cancel';
    const activateColor = style.btn_save_color?.content || 'blue';
    const cancelColor = style.btn_cancel_color?.content || 'gray';

    // Card styling
    const cardShadow = style.web_card_shadow?.content || 'sm';
    const cardPadding = style.web_card_padding?.content || 'lg';
    const cardRadius = style.radius?.content || 'sm';
    const withBorder = style.web_border?.content === '1';

    // Get form ID from style - now directly available as number
    const sectionId = style.id;

    // Get current page ID from context
    const pageId = pageContent?.id;

    // Pre-populate form data when token validation succeeds. Render-phase
    // update that runs the body only when `tokenValidation` changes (matching
    // the previous effect's [tokenValidation] dependency), replacing the effect.
    const [prevTokenValidation, setPrevTokenValidation] = useState<unknown>(() => ({}));
    if (prevTokenValidation !== tokenValidation) {
        setPrevTokenValidation(tokenValidation);
        if (tokenValidation?.data?.token_valid && tokenValidation?.data) {
            const userData = tokenValidation.data;
            setFormData(prev => ({
                ...prev,
                name: userData.name || prev.name,
                // Don't pre-populate password for security
            }));
        }
    }

    const validateForm = useCallback((formElement: HTMLFormElement): string | null => {
        const requiredFields = formElement.querySelectorAll('[required]');
        const missingFields: string[] = [];

        requiredFields.forEach((field) => {
            const input = field as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
            if (!input.value.trim()) {
                const label = input.getAttribute('placeholder') || input.name || t('web.form_style.field');
                missingFields.push(label);
            }
        });

        if (missingFields.length > 0) {
            return t('web.form_style.missing_required', { fields: missingFields.join(', ') });
        }

        // Additional validation for email fields
        const emailFields = formElement.querySelectorAll('input[type="email"]');
        const invalidEmails: string[] = [];

        emailFields.forEach((field) => {
            const input = field as HTMLInputElement;
            if (input.value && !input.checkValidity()) {
                const label = input.getAttribute('placeholder') || input.name || t('web.validate.email');
                invalidEmails.push(label);
            }
        });

        if (invalidEmails.length > 0) {
            return t('web.form_style.invalid_emails', { fields: invalidEmails.join(', ') });
        }

        // Matching of the two secret fields
        const passwordField = formElement.querySelector('input[name="password"]') as HTMLInputElement;
        const passwordConfirmField = formElement.querySelector('input[name="passwordConfirm"]') as HTMLInputElement;

        if (passwordField && passwordConfirmField) {
            const password = passwordField.value;
            const passwordConfirm = passwordConfirmField.value;

            if (password && passwordConfirm && password !== passwordConfirm) {
                return t('web.validate.passwords_do_not_match');
            }
        }

        return null;
    }, [t]);

    const handleSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();

        const formElement = e.target as HTMLFormElement;

        // Validate form
        const validationError = validateForm(formElement);
        if (validationError) {
            setSubmitError(validationError);
            return;
        }

        if (!token) {
            setSubmitError(t('web.validate.invalid_validation_link_missing'));
            return;
        }

        setIsSubmitting(true);
        setSubmitError(null);
        setSubmitSuccess(false);
        setPasswordError('');

        const formDataObj = new FormData(formElement);

        // Create clean FormData with only user-defined fields
        const cleanFormData = new FormData();

        // Add only non-internal fields from the original form
        for (const [key, value] of formDataObj.entries()) {
            // Skip internal fields and section-* fields
            if (key === '__id_sections' ||
                key === 'section_id' ||
                key === 'page_id' ||
                key === 'record_id' ||
                key.startsWith('section-')) {
                continue;
            }

            // Add user-defined fields
            cleanFormData.append(key, value);
        }

        const formDataObject = Object.fromEntries(cleanFormData.entries());

        // Convert empty strings to null for better data handling
        const processedFormData: Record<string, unknown> = {};
        Object.keys(formDataObject).forEach(key => {
            const value = formDataObject[key];
            processedFormData[key] = value === '' ? null : value;
        });

        try {
            // Prepare validation data
            const validationData = {
                password: formData.password,
                name: formData.name || undefined,
                section_id: sectionId,
                form_inputs: processedFormData
            };

            // Use complete validation endpoint
            await completeValidationMutation.mutateAsync({
                token,
                data: validationData
            });

            setSubmitSuccess(true);

            // Redirect to login after countdown regardless of CMS redirectUrl —
            // the token is now consumed so any validate page revisit would 404.
            let count = 3;
            setRedirectCountdown(count);
            const interval = setInterval(() => {
                count -= 1;
                setRedirectCountdown(count);
                if (count <= 0) {
                    clearInterval(interval);
                    router.push(ROUTES.LOGIN);
                }
            }, 1000);

        } catch (error) {
            // Prefer validation field errors from the backend envelope
            const err = error as { response?: { data?: { validation?: { errors?: string[] } } } };
            const validationErrors = err?.response?.data?.validation?.errors;
            let errorMessage = t('web.validate.failed_complete_validation_please');
            if (validationErrors && validationErrors.length > 0) {
                errorMessage = validationErrors.join('\n');
            } else {
                errorMessage = getApiErrorText(error) ?? errorMessage;
            }

            setSubmitError(errorMessage);
        } finally {
            setIsSubmitting(false);
        }
    }, [
        validateForm,
        token,
        sectionId,
        formData,
        completeValidationMutation,
        router,
        t
    ]);

    const handleInputChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));

        // Clear general errors
        if (errors.length > 0) {
            setErrors([]);
        }

        // Real-time password matching validation
        if (field === 'password' || field === 'passwordConfirm') {
            const newFormData = { ...formData, [field]: value };
            if (newFormData.password && newFormData.passwordConfirm) {
                if (newFormData.password !== newFormData.passwordConfirm) {
                    setPasswordError(t('web.validate.passwords_do_not_match_2'));
                } else {
                    setPasswordError('');
                }
            } else {
                setPasswordError('');
            }
        }
    };

    const handleCancel = useCallback(() => {
        if (cancelUrl) {
            window.location.href = cancelUrl;
        } else {
            // Default cancel behavior - could go back or stay on page
            window.history.back();
        }
    }, [cancelUrl]);

    // Show loading while validating token
    if (isValidatingToken) {
        return (
            <Box {...styleProps} className={cssClass}>
                <Card
                    shadow={cardShadow}
                    padding={cardPadding}
                    radius={cardRadius}
                    withBorder={withBorder}
                >
                    <LoadingOverlay visible={true} />
                    <Title order={2} mb="md">
                        {loadingTitle}
                    </Title>
                    <Text size="md" c="dimmed">
                        {loadingText}
                    </Text>
                </Card>
            </Box>
        );
    }

    // Show error if token validation failed or token is invalid
    if (tokenValidationError || tokenValidation?.data?.token_valid === false) {
        return (
            <Box {...styleProps} className={cssClass}>
                <Card
                    shadow={cardShadow}
                    padding={cardPadding}
                    radius={cardRadius}
                    withBorder={withBorder}
                >
                    <Alert icon={<IconX size={16} />} color="red" title={errorTitle}>
                        <Text size="md" fw={500} mb="sm">
                            {errorHeading}
                        </Text>
                        <Text size="sm">
                            {tokenValidation?.data?.message ||
                             tokenValidationError?.message ||
                             errorText}
                        </Text>
                    </Alert>
                </Card>
            </Box>
        );
    }

    // Don't show validation form until token is confirmed valid
    if (!tokenValidation?.data?.token_valid) {
        return null;
    }

    // Show validation form if token is valid
    return (
        <>
            <LoadingOverlay visible={isSubmitting} />

            <Box {...styleProps} className={cssClass}>
                <Card
                    shadow={cardShadow}
                    padding={cardPadding}
                    radius={cardRadius}
                    withBorder={withBorder}
                >
                    {title && (
                        <Title order={2} mb="md">
                            {renderRichInline(title)}
                        </Title>
                    )}

                    {subtitle && (
                        <Text size="md" c="dimmed" mb="lg">
                            {subtitle}
                        </Text>
                    )}

                    {submitSuccess ? (
                        <Alert icon={<IconCheck size={16} />} color="green" title={successTitle}>
                            {alertSuccessConfig}
                            <Text size="sm" mt="xs">
                                {redirectText.replace('{seconds}', String(redirectCountdown))}
                            </Text>
                        </Alert>
                    ) : (
                        <form ref={formRef} key={formKey} onSubmit={handleSubmit}>
                            <input type="hidden" name="__id_sections" value={style.id} />

                            {submitError && (
                                <Alert icon={<IconX size={16} />} color="red" title={alertFail} mb="md" onClose={() => setSubmitError(null)} withCloseButton>
                                    {submitError.includes('\n') ? (
                                        <ul style={{ margin: 0, paddingLeft: '1rem' }}>
                                            {submitError.split('\n').map((msg, i) => <li key={i}>{msg}</li>)}
                                        </ul>
                                    ) : submitError}
                                </Alert>
                            )}

                            {errors.length > 0 && (
                                <Alert icon={<IconX size={16} />} color="red" title={alertFail} mb="md">
                                    <ul style={{ margin: 0, paddingLeft: '1rem' }}>
                                        {errors.map((error, index) => (
                                            <li key={index}>{error}</li>
                                        ))}
                                    </ul>
                                </Alert>
                            )}

                            <TextInput
                                label={labelName}
                                placeholder={namePlaceholder}
                                description={nameDescription ? renderRichInline(nameDescription) : (anonymousUserNameDescription ? renderRichInline(anonymousUserNameDescription) : undefined)}
                                value={formData.name}
                                onChange={(e) => handleInputChange('name', e.target.value)}
                                required
                                mb="md"
                            />

                            <TextInput
                                label={labelPw}
                                placeholder={pwPlaceholder}
                                type="password"
                                value={formData.password}
                                onChange={(e) => handleInputChange('password', e.target.value)}
                                required
                                mb="md"
                            />

                            <TextInput
                                label={labelPwConfirm}
                                type="password"
                                value={formData.passwordConfirm}
                                onChange={(e) => handleInputChange('passwordConfirm', e.target.value)}
                                error={passwordError}
                                required
                                mb="md"
                            />


                            <Group justify={cancelUrl || cancelLabel ? buttonPosition as React.ComponentProps<typeof Group>['justify'] : "center"} mt="xl">
                                {buttonOrder === 'cancel-save' && (cancelUrl || cancelLabel) && (
                                    <Button
                                        type="button"
                                        onClick={handleCancel}
                                        size={buttonSize}
                                        radius={buttonRadius}
                                        color={cancelColor}
                                        variant="light"
                                        disabled={isSubmitting}
                                        mr={buttonPosition === 'space-between' ? 'auto' : undefined}
                                    >
                                        {cancelLabel}
                                    </Button>
                                )}

                                <Button
                                    type="submit"
                                    loading={isSubmitting}
                                    disabled={!pageId}
                                    size={buttonSize}
                                    radius={buttonRadius}
                                    color={activateColor}
                                    variant={buttonVariant}
                                    ml={buttonOrder === 'cancel-save' && buttonPosition === 'space-between' ? 'auto' : undefined}
                                >
                                    {labelActivate || saveLabel}
                                </Button>

                                {buttonOrder === 'save-cancel' && (cancelUrl || cancelLabel) && (
                                    <Button
                                        type="button"
                                        onClick={handleCancel}
                                        size={buttonSize}
                                        radius={buttonRadius}
                                        color={cancelColor}
                                        variant="light"
                                        disabled={isSubmitting}
                                        ml={buttonPosition === 'space-between' ? 'auto' : undefined}
                                    >
                                        {cancelLabel}
                                    </Button>
                                )}
                            </Group>
                        </form>
                    )}
                </Card>
            </Box>
        </>
    );
};

export default ValidateStyle; 