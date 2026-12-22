/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { Accordion, Progress, Tabs } from '@mantine/core';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IPlatformAbout } from '../../../../../shared';
import ButtonStyle from '../ButtonStyle';
import LinkStyle from '../LinkStyle';
import ImageStyle from '../ImageStyle';
import FigureStyle from '../FigureStyle';
import RegisterStyle from '../RegisterStyle';
import TwoFactorAuthStyle from '../TwoFactorAuthStyle';
import ValidateStyle from '../ValidateStyle';
import VersionStyle from '../VersionStyle';
import TimelineItemStyle from '../TimelineItemStyle';
import FormListStyle from '../form-list/FormListStyle';
import DividerStyle from '../mantine/DividerStyle';
import FieldsetStyle from '../mantine/FieldsetStyle';
import IndicatorStyle from '../mantine/IndicatorStyle';
import KbdStyle from '../mantine/KbdStyle';
import NotificationStyle from '../mantine/NotificationStyle';
import SpoilerStyle from '../mantine/SpoilerStyle';
import TimelineStyle from '../mantine/TimelineStyle';
import BadgeStyle from '../mantine/BadgeStyle';
import AccordionItemStyle from '../mantine/accordion/AccordionItemStyle';
import SelectStyle from '../SelectStyle';
import ColorInputStyle from '../mantine/inputs/ColorInputStyle';
import ColorPickerStyle from '../mantine/inputs/ColorPickerStyle';
import ComboboxStyle from '../mantine/inputs/ComboboxStyle';
import CheckboxStyle from '../mantine/inputs/CheckboxStyle';
import ChipStyle from '../mantine/inputs/ChipStyle';
import DatePickerStyle from '../mantine/inputs/DatePickerStyle';
import FileInputStyle from '../mantine/inputs/FileInputStyle';
import NumberInputStyle from '../mantine/inputs/NumberInputStyle';
import RadioStyle from '../mantine/inputs/RadioStyle';
import RangeSliderStyle from '../mantine/inputs/RangeSliderStyle';
import RatingStyle from '../mantine/inputs/RatingStyle';
import RichTextEditorStyle from '../mantine/inputs/rich-text-editor/RichTextEditorStyle';
import SegmentedControlStyle from '../mantine/inputs/SegmentedControlStyle';
import SliderStyle from '../mantine/inputs/SliderStyle';
import SwitchStyle from '../mantine/inputs/SwitchStyle';
import TextareaStyle from '../mantine/inputs/TextareaStyle';
import TextInputStyle from '../mantine/inputs/TextInputStyle';
import ProgressSectionStyle from '../mantine/progress/ProgressSectionStyle';
import TabStyle from '../mantine/tabs/TabStyle';

const MARKUP = '<p class="single-line-paragraph">Click A</p>';
const QA_MARKUP = '<p class="single-line-paragraph">QA one line</p>';
const TOKEN_OK = vi.hoisted(() => ({
  data: { data: { token_valid: true, name: 'Ada' } },
  isLoading: false,
  error: null,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('../../../contexts/PageContext', () => ({
  usePageContext: () => ({ pageId: 42 }),
}));
vi.mock('../../../../../hooks/mutations/useRegisterMutation', () => ({
  useRegisterMutation: () => ({ mutate: vi.fn(), isPending: false, isError: false, isSuccess: false, error: null }),
}));
vi.mock('../../../../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: false, isLoading: false }),
}));
vi.mock('../../../../../hooks/useTwoFactorAuth', () => ({
  useTwoFactorAuth: () => ({
    code: ['', '', '', '', '', ''],
    timer: 0,
    isLoading: false,
    errorMessage: null,
    inputsRef: { current: [] },
    handleInputChange: vi.fn(),
    handleKeyDown: vi.fn(),
    handlePaste: vi.fn(),
    submitCode: vi.fn(),
    goToLogin: vi.fn(),
  }),
}));
vi.mock('../../../../../hooks/usePageContentValue', () => ({
  usePageContentValue: () => ({ id: 1, route_params: { token: 'tok' } }),
}));
vi.mock('../../../../../hooks/useFormSubmission', () => ({
  useSubmitFormMutation: () => ({ mutateAsync: vi.fn() }),
  useUpdateFormMutation: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('../../../../../hooks/mutations/useValidationMutations', () => ({
  useTokenValidation: () => TOKEN_OK,
  useValidateTokenMutation: () => ({ mutateAsync: vi.fn() }),
  useCompleteValidationMutation: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguageContext: () => ({ currentLanguageId: 2, languages: [{ id: 2, locale: 'en' }] }),
}));
vi.mock('../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({ user: { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' } }),
}));
vi.mock('../../../../../hooks/useLanguages', () => ({
  usePublicLanguages: () => ({ languages: [], isLoading: false }),
}));
vi.mock('../../../../../api/frontend/form-list.api', () => ({
  FormListApi: {
    getState: vi.fn().mockResolvedValue(null),
    exportHref: () => '/api/lists/1/export',
    runQuickAction: vi.fn(),
    getHistory: vi.fn(),
    getVersion: vi.fn(),
    compare: vi.fn(),
    restore: vi.fn(),
    fileHref: () => '/files',
    versionFileHref: () => '/files/version',
  },
}));
vi.mock('../../../../../utils/web-libraries.utils', () => ({
  WEB_LIBRARIES: [{ name: 'next', version: '16.2.6', license: 'MIT' }],
}));

const ABOUT: IPlatformAbout = {
  detail: false,
  product: { name: 'TPF Workbench', version: '0.1.43' },
  frameworks: [{ name: 'PHP', version: null, license: 'PHP-3.01' }],
  plugins: [],
  libraries: [],
};

function styleOf<T>(overrides: Record<string, unknown>): T {
  return { id: 1, ...overrides } as unknown as T;
}

function assertPlainLabel(visible: string | null = 'Click A') {
  if (visible !== null) {
    expect(document.body.textContent).toContain(visible);
  }
  expect(document.body.textContent).not.toContain('<p');
  expect(document.body.textContent).not.toContain('single-line-paragraph');
}

function assertQaOneLine() {
  expect(document.body.textContent).toContain('QA one line');
  expect(document.body.textContent).not.toContain('<p');
}

describe('public styles draw a label without markup', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('ButtonStyle', () => {
    renderWithProviders(
      <ButtonStyle
        style={styleOf<ComponentProps<typeof ButtonStyle>['style']>({ style_name: 'button', label: { content: MARKUP } })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('LinkStyle', () => {
    renderWithProviders(
      <LinkStyle
        style={styleOf<ComponentProps<typeof LinkStyle>['style']>({
          style_name: 'link',
          label: { content: MARKUP },
          url: { content: 'https://docs.test' },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('ImageStyle', () => {
    renderWithProviders(
      <ImageStyle
        style={styleOf<ComponentProps<typeof ImageStyle>['style']>({
          style_name: 'image',
          img_src: { content: '/uploads/pic.png' },
          alt: { content: 'A picture' },
          title: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByRole('img', { name: 'A picture' })).toHaveAttribute('title', 'Click A');
    assertPlainLabel(null);
  });

  it('FigureStyle', () => {
    renderWithProviders(
      <FigureStyle
        style={styleOf<ComponentProps<typeof FigureStyle>['style']>({
          style_name: 'figure',
          caption_title: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('RegisterStyle', () => {
    renderWithProviders(
      <RegisterStyle
        style={styleOf<ComponentProps<typeof RegisterStyle>['style']>({ style_name: 'register', title: { content: MARKUP } })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('TwoFactorAuthStyle', () => {
    renderWithProviders(
      <TwoFactorAuthStyle
        style={styleOf<ComponentProps<typeof TwoFactorAuthStyle>['style']>({
          style_name: 'two-factor-auth',
          title: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('ValidateStyle', () => {
    renderWithProviders(
      <ValidateStyle
        style={styleOf<ComponentProps<typeof ValidateStyle>['style']>({ style_name: 'validate', title: { content: MARKUP } })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('VersionStyle', () => {
    renderWithProviders(
      <VersionStyle
        style={styleOf<ComponentProps<typeof VersionStyle>['style']>({
          style_name: 'version',
          title: { content: MARKUP },
          label_frameworks: { content: 'Frameworks' },
          about: ABOUT,
        })}
        cssClass=""
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('TimelineItemStyle', () => {
    renderWithProviders(
      <TimelineItemStyle
        style={styleOf<ComponentProps<typeof TimelineItemStyle>['style']>({
          style_name: 'timeline-item',
          title: { content: MARKUP },
        })}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('FormListStyle', async () => {
    renderWithProviders(
      <FormListStyle
        style={styleOf<ComponentProps<typeof FormListStyle>['style']>({
          style_name: 'entry-form-list',
          list_key: { content: 'list' },
          title: { content: MARKUP },
        })}
      />,
    );
    expect(await screen.findByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('DividerStyle', () => {
    renderWithProviders(
      <DividerStyle
        style={styleOf<ComponentProps<typeof DividerStyle>['style']>({
          style_name: 'divider',
          divider_label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('FieldsetStyle', () => {
    renderWithProviders(
      <FieldsetStyle
        style={styleOf<ComponentProps<typeof FieldsetStyle>['style']>({
          style_name: 'fieldset',
          label: { content: MARKUP },
          children: [],
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('IndicatorStyle', () => {
    renderWithProviders(
      <IndicatorStyle
        style={styleOf<ComponentProps<typeof IndicatorStyle>['style']>({
          style_name: 'indicator',
          label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('KbdStyle', () => {
    renderWithProviders(
      <KbdStyle
        style={styleOf<ComponentProps<typeof KbdStyle>['style']>({ style_name: 'kbd', label: { content: MARKUP } })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('NotificationStyle', () => {
    renderWithProviders(
      <NotificationStyle
        style={styleOf<ComponentProps<typeof NotificationStyle>['style']>({
          style_name: 'notification',
          title: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('SpoilerStyle', async () => {
    const OriginalObserver = globalThis.ResizeObserver;
    class TallResizeObserver {
      private readonly callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe(): void {
        this.callback(
          [
            {
              contentRect: {
                width: 400,
                height: 400,
                top: 0,
                left: 0,
                bottom: 400,
                right: 400,
                x: 0,
                y: 0,
                toJSON: () => ({}),
              },
              borderBoxSize: [{ inlineSize: 400, blockSize: 400 }],
              contentBoxSize: [{ inlineSize: 400, blockSize: 400 }],
            } as unknown as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        );
      }
      unobserve(): void {}
      disconnect(): void {}
    }
    globalThis.ResizeObserver = TallResizeObserver as unknown as typeof ResizeObserver;
    renderWithProviders(
      <SpoilerStyle
        style={styleOf<ComponentProps<typeof SpoilerStyle>['style']>({
          style_name: 'spoiler',
          spoiler_show_label: { content: MARKUP },
          children: [],
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Click A')).toBeInTheDocument();
    });
    globalThis.ResizeObserver = OriginalObserver;
    assertPlainLabel();
  });

  it('TimelineStyle', () => {
    renderWithProviders(
      <TimelineStyle
        style={styleOf<ComponentProps<typeof TimelineStyle>['style']>({
          style_name: 'timeline',
          children: [{ id: 2, style_name: 'timeline-item', title: { content: MARKUP }, children: [] }],
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('ColorInputStyle', () => {
    renderWithProviders(
      <ColorInputStyle
        style={styleOf<ComponentProps<typeof ColorInputStyle>['style']>({
          style_name: 'color-input',
          label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('FileInputStyle', () => {
    renderWithProviders(
      <FileInputStyle
        style={styleOf<ComponentProps<typeof FileInputStyle>['style']>({
          style_name: 'file-input',
          name: { content: 'portrait' },
          label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('NumberInputStyle', () => {
    renderWithProviders(
      <NumberInputStyle
        style={styleOf<ComponentProps<typeof NumberInputStyle>['style']>({
          style_name: 'number-input',
          label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('ProgressSectionStyle', () => {
    const section: ReactElement = (
      <ProgressSectionStyle
        style={styleOf<ComponentProps<typeof ProgressSectionStyle>['style']>({
          style_name: 'progress-section',
          value: { content: '40' },
          label: { content: MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />
    );
    renderWithProviders(<Progress.Root>{section}</Progress.Root>);
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('TabStyle', () => {
    renderWithProviders(
      <Tabs defaultValue="1">
        <Tabs.List>
          <TabStyle
            style={styleOf<ComponentProps<typeof TabStyle>['style']>({ style_name: 'tab', label: { content: MARKUP } })}
            styleProps={{}}
            cssClass="section-1"
          />
        </Tabs.List>
      </Tabs>,
    );
    expect(screen.getByText('Click A')).toBeInTheDocument();
    assertPlainLabel();
  });

  it('FigureStyle caption', () => {
    renderWithProviders(
      <FigureStyle
        style={styleOf<ComponentProps<typeof FigureStyle>['style']>({
          style_name: 'figure',
          caption: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('TwoFactorAuthStyle expiration', () => {
    renderWithProviders(
      <TwoFactorAuthStyle
        style={styleOf<ComponentProps<typeof TwoFactorAuthStyle>['style']>({
          style_name: 'two-factor-auth',
          label_expiration_2fa: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('ValidateStyle name description', () => {
    renderWithProviders(
      <ValidateStyle
        style={styleOf<ComponentProps<typeof ValidateStyle>['style']>({
          style_name: 'validate',
          name_description: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('ComboboxStyle', () => {
    renderWithProviders(
      <ComboboxStyle
        style={styleOf<ComponentProps<typeof ComboboxStyle>['style']>({
          style_name: 'combobox',
          label: { content: QA_MARKUP },
          combobox_options: { content: '[{"value":"a","label":"A"}]' },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('ColorPickerStyle', () => {
    renderWithProviders(
      <ColorPickerStyle
        style={styleOf<ComponentProps<typeof ColorPickerStyle>['style']>({
          style_name: 'color-picker',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('RangeSliderStyle', () => {
    renderWithProviders(
      <RangeSliderStyle
        style={styleOf<ComponentProps<typeof RangeSliderStyle>['style']>({
          style_name: 'range-slider',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('SwitchStyle', () => {
    renderWithProviders(
      <SwitchStyle
        style={styleOf<ComponentProps<typeof SwitchStyle>['style']>({
          style_name: 'switch',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('CheckboxStyle', () => {
    renderWithProviders(
      <CheckboxStyle
        style={styleOf<ComponentProps<typeof CheckboxStyle>['style']>({
          style_name: 'checkbox',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('RadioStyle', () => {
    renderWithProviders(
      <RadioStyle
        style={styleOf<ComponentProps<typeof RadioStyle>['style']>({
          style_name: 'radio',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('DatePickerStyle', () => {
    renderWithProviders(
      <DatePickerStyle
        style={styleOf<ComponentProps<typeof DatePickerStyle>['style']>({
          style_name: 'datepicker',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('RatingStyle', () => {
    renderWithProviders(
      <RatingStyle
        style={styleOf<ComponentProps<typeof RatingStyle>['style']>({
          style_name: 'rating',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('SegmentedControlStyle', () => {
    renderWithProviders(
      <SegmentedControlStyle
        style={styleOf<ComponentProps<typeof SegmentedControlStyle>['style']>({
          style_name: 'segmented-control',
          label: { content: QA_MARKUP },
          options: { content: '[{"value":"a","label":"A"}]' },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('SliderStyle', () => {
    renderWithProviders(
      <SliderStyle
        style={styleOf<ComponentProps<typeof SliderStyle>['style']>({
          style_name: 'slider',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('TextareaStyle', () => {
    renderWithProviders(
      <TextareaStyle
        style={styleOf<ComponentProps<typeof TextareaStyle>['style']>({
          style_name: 'textarea',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('TextInputStyle', () => {
    renderWithProviders(
      <TextInputStyle
        style={styleOf<ComponentProps<typeof TextInputStyle>['style']>({
          style_name: 'text-input',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('SelectStyle', () => {
    renderWithProviders(
      <SelectStyle
        style={styleOf<ComponentProps<typeof SelectStyle>['style']>({
          style_name: 'select',
          label: { content: QA_MARKUP },
          options: { content: '[{"value":"a","label":"A"}]' },
        })}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('ChipStyle', () => {
    renderWithProviders(
      <ChipStyle
        style={styleOf<ComponentProps<typeof ChipStyle>['style']>({
          style_name: 'chip',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('BadgeStyle', () => {
    renderWithProviders(
      <BadgeStyle
        style={styleOf<ComponentProps<typeof BadgeStyle>['style']>({
          style_name: 'badge',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    assertQaOneLine();
  });

  it('AccordionItemStyle', () => {
    renderWithProviders(
      <Accordion>
        <AccordionItemStyle
          style={styleOf<ComponentProps<typeof AccordionItemStyle>['style']>({
            style_name: 'accordion-item',
            label: { content: QA_MARKUP },
            children: [],
          })}
          styleProps={{}}
          cssClass="section-1"
        />
      </Accordion>,
    );
    assertQaOneLine();
  });

  it('RichTextEditorStyle', async () => {
    renderWithProviders(
      <RichTextEditorStyle
        style={styleOf<ComponentProps<typeof RichTextEditorStyle>['style']>({
          style_name: 'rich-text-editor',
          label: { content: QA_MARKUP },
        })}
        styleProps={{}}
        cssClass="section-1"
      />,
    );
    await waitFor(() => {
      expect(document.body.textContent).toContain('QA one line');
    });
    assertQaOneLine();
  });
});
