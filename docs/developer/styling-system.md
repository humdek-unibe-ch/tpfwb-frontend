/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# Styling System Architecture

Audience: Developers and technical operators.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-12-30 (`SidePanel` and `SmallTable` are shared parts); 2026-12-30 (the gate also refuses an own table, side panel or dialog); 2026-12-28 (the two themes, the admin's scope and gate); 2026-12-24 (contrast of dimmed text, placeholders, links and the primary shade, D377).
Source of truth: Runtime code, configuration, and tests in this repository.

## Contrast (D377)

Filled controls use `primaryShade: { light: 8, dark: 8 }` in `theme.ts`. Dimmed text, placeholders and links are set in `src/globals.css`:

| Scheme | `--mantine-color-dimmed` | `--mantine-color-placeholder` | `--mantine-color-anchor` |
| --- | --- | --- | --- |
| light | `gray-7` | `gray-7` | `blue-8` |
| dark | `gray-5` | `gray-5` | `blue-4` |

In the light scheme the text of the `light` variant (`--mantine-color-<colour>-light-color`: buttons, badges, alerts) is shade 9 mixed with 5 to 30 % black, so it has at least 4.5:1 on its tint and on the hover tint. Gray, pink and grape reach it without the mix.

Notification descriptions use `--mantine-color-dimmed`. Switch track labels use `--mantine-color-text`. A colour an author chose on a section is left as the author set it.

## CSS Architecture Overview

### Styling Priority (Most to Least Preferred)
1. **Mantine Components**: Primary styling system
2. **Mantine Props**: Size, color, spacing props
3. **CSS Modules**: Component-specific styles
4. **Tailwind Utilities**: Layout and spacing only

## Mantine-First Approach

### Preferred: Mantine Components
```typescript
<Container size="xl">
    <Stack gap="lg">
        <Group justify="space-between" align="center">
            <Text size="xl" fw={700}>Title</Text>
            <Button variant="filled">Action</Button>
        </Group>
    </Stack>
</Container>
```

### Avoid: Custom Tailwind Classes
```typescript
<div className="max-w-7xl mx-auto">
    <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold">Title</h1>
            <button className="bg-blue-500 text-white px-4 py-2">Action</button>
        </div>
    </div>
</div>
```

## CSS Modules Pattern

### Component-Scoped Styling
```css
/* ComponentName.module.css */
.container {
    display: flex;
    flex-direction: column;
    gap: var(--mantine-spacing-md);
}

.title {
    color: var(--mantine-color-text);
    font-weight: 600;
}

@media (max-width: 768px) {
    .container {
        gap: var(--mantine-spacing-sm);
    }
}
```

### Usage in Components
```typescript
import styles from './ComponentName.module.css';

export function ComponentName() {
    return (
        <div className={styles.container}>
            <h1 className={styles.title}>Title</h1>
        </div>
    );
}
```

## Tailwind CSS Integration

### CMS User Customization System

The application uses a comprehensive safelist system that allows CMS users to apply Tailwind classes directly through the admin interface.

#### How Classes Are Applied
```typescript
// Every style component extracts CSS classes
const cssClass = getFieldContent(style, 'css');

// Classes are applied directly to components
<div className={cssClass}>           // ContainerStyle
<Card className={cssClass}>          // CardStyle
<Button className={cssClass}>        // ButtonStyle
```

#### Field Extraction System
```typescript
export const getFieldContent = (style: any, fieldName: string): string => {
    // Handles both direct properties and nested fields structure
    if (style[fieldName]?.content) {
        return String(style[fieldName].content || '');
    }

    // For CSS field, tries 'all' language (non-translatable)
    if (style.fields?.[fieldName]?.all?.content) {
        return String(style.fields[fieldName].all.content || '');
    }

    return '';
};
```

### Safelist Configuration

Tailwind v4 compiles CMS classes from `@source` in `src/globals.css`: `src/config/cms-tailwind-classes.json` (the backend dropdown catalogue) and `examples/**/*.json`.

## Theme System

There are two themes. A participant page has the root theme, the admin has its own (rule 12.7 of the workspace, D396 to D404).

| Theme | File | Holds for |
| --- | --- | --- |
| Website | `theme.ts` (repository root), contrast fixes in `src/globals.css` | every participant page, also one drawn inside the admin |
| Admin | `src/app/components/cms/admin-shell/theme/adminTheme.ts`, `AdminTheme.module.css`, `admin-theme.ts` (docked dropdowns, hue in dark) | everything under `AdminShell`, and the live preview's toolbar |

What the admin looks like is written in `DESIGN.md`.

### How the admin theme is applied

- `adminTheme(accent)` is the Mantine theme (component defaults, sizes, class names), `adminVariables(accent)` the colours for light and dark, and `adminThemeCss(accent)` the style sheet made of both. It holds only the variables that differ from the website's.
- `AdminThemeProvider` takes the accent from `useAdminLook()`. It wraps its children in a `MantineThemeProvider` and draws `<style data-admin-root>` with that style sheet. It is not a second `MantineProvider`, which would keep a light/dark state of its own.
- The variables hold for `ADMIN_SCOPE`, `html:has([data-admin-root])`: for the whole document while the style element is in it. So dialogs and lists that Mantine draws in `<body>` have them, the first HTML has them, and they end when the admin is left.
- Sizes are variables too (`--admin-control`, `--admin-row`, ...). They are bigger inside `@media (pointer: coarse)`.
- The font Inter comes from the package `@fontsource-variable/inter`, so from our own server.

`PublicThemeScope` (`src/app/components/cms/live-preview/PublicThemeScope.tsx`) gives a participant page drawn inside the admin the website's theme back.

### The gate

`src/app/components/cms/__tests__/admin-look.test.ts` runs in `npm test` and reads `src/config/admin-look-files.json`:

- `redesigned`: in these files a colour value, a font size, a corner or a shadow of their own fails the test. Widths, heights and distances may be numbers. A redesign round adds its files. In these files the test also refuses an own table, side panel or dialog; the shared parts are `AdminListTable`, `ItemView` with its frame `SidePanel` (`cms/shared/side-panel/`, with the foot `SaveFoot`), `ModalWrapper` and, for a few rows only to look at, `SmallTable` (`cms/shared/small-table/`).
- `blue_allowed`: the only files under `src/app/components/cms/` that may use blue, for a state or a kind. A file without blue must leave the list.
- `own_parts_allowed`: the only redesigned files that may use a named own part. An exception needs the user's yes. A file that no longer uses the named part must leave the list.

The folder `admin-shell/theme/` is the one place where the values stand.

### Dark/Light Mode Support

One `MantineProvider` in `src/providers/providers.tsx` holds the mode for website and admin; where it comes from is in [SSR and BFF architecture](./ssr-bff-architecture.md).

## Responsive Design

### Mobile-First Approach
All components are designed mobile-first with progressive enhancement:

```typescript
<Container size="xl">
    <SimpleGrid
        cols={{ base: 1, sm: 2, lg: 3 }}  // 1 col mobile, 2 tablet, 3 desktop
        spacing={{ base: 'sm', sm: 'md' }}
    >
        {items.map(item => (
            <Card key={item.id}>
                <Text size={{ base: 'sm', sm: 'md' }}>
                    {item.title}
                </Text>
            </Card>
        ))}
    </SimpleGrid>
</Container>
```

## CSS-in-JS Patterns

### Mantine Styles API
```typescript
// Component-level styling
<Container
    styles={{
        root: {
            backgroundColor: 'var(--mantine-color-blue-light)',
            borderRadius: 'var(--mantine-radius-md)',
        },
    }}
>
    Content
</Container>
```

### CSS Variables Usage
```css
/* Using Mantine CSS variables */
.myComponent {
    color: var(--mantine-color-text);
    background: var(--mantine-color-default-color);
    border-radius: var(--mantine-radius-md);
    padding: var(--mantine-spacing-md);
}
```

## Performance Considerations

### CSS Optimization
- **Tree Shaking**: Only used styles included in bundle
- **Purging**: Unused CSS automatically removed
- **Minification**: CSS compressed for production
- **Critical CSS**: Above-the-fold styles prioritized

### Bundle Size Management
- **Code Splitting**: CSS split by route/component
- **Lazy Loading**: Styles loaded on demand
- **Caching**: Long-term caching for static assets

---

**[Back to Main Guide](../archive/comprehensive-frontend-guide.md)**
