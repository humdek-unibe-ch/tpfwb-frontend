/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Container, Paper, ThemeIcon, Title, Text, Button } from '@mantine/core';
import { IconCompass, IconHome } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { type IMissingStyle } from '../../../../shared';
import { ROUTES } from '../../../../config/routes.config';
import { stripHtmlTags } from '../../../../utils/html-sanitizer.utils';
import { useSystemText } from '../../../../hooks/useSystemText';

interface IMissingStyleProps {
    style: Partial<IMissingStyle>;
    styleProps: Record<string, string>;
    cssClass: string;
}

const MissingStyle: React.FC<IMissingStyleProps> = ({ style, styleProps, cssClass }) => {
    const t = useSystemText();
    const router = useRouter();

    const title = style.title?.content || t('web.not_found_style.title');
    const message = style.message?.content || t('web.missing.page_looking_does_not');
    const buttonLabel = stripHtmlTags(style.button_label?.content || t('web.not_found_style.button_label'));
    const color = style.color?.content || 'gray';
    const radius = style.radius?.content || 'md';
    const shadow = style.web_shadow?.content || undefined;
    const buttonVariant = style.variant?.content || 'filled';
    const showIcon = style.show_icon?.content !== '0';

    return (
        <Container size="sm" py="xl">
            <Paper withBorder radius={radius} shadow={shadow} px="xl" py="xl" {...styleProps} className={`max-w-xl mx-auto my-16 ${cssClass}`}>
                {showIcon && (
                    <div className="flex justify-center mb-4">
                        <ThemeIcon variant="light" color={color} size={64} radius="xl">
                            <IconCompass size={32} />
                        </ThemeIcon>
                    </div>
                )}
                <Title order={2} ta="center" mb="sm">{title}</Title>
                <Text ta="center" c="dimmed" mb="xl">{message}</Text>
                <div className="flex justify-center">
                    <Button
                        variant={buttonVariant}
                        color={color}
                        size="md"
                        leftSection={<IconHome size={16} />}
                        onClick={() => router.push(ROUTES.HOME)}
                    >
                        {buttonLabel}
                    </Button>
                </div>
            </Paper>
        </Container>
    );
};

export default MissingStyle;
