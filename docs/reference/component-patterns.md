/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# Component Patterns Reference

Audience: Developers and integrators.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-12-29 (settings pattern).
Source of truth: Controllers, JSON schemas, route definitions, and exported types in this repository.

## Standard Component Structure

```typescript
// ComponentName.tsx
interface IComponentNameProps {
    // Props interface
}

export function ComponentName(props: IComponentNameProps) {
    // Component logic
    return (
        // JSX
    );
}
```

## Hook Patterns

```typescript
// Custom hook pattern
export function useCustomHook(param: string) {
    return useQuery({
        queryKey: ['custom', param],
        queryFn: () => apiCall(param),
        staleTime: REACT_QUERY_CONFIG.CACHE.staleTime,
    });
}

// Mutation hook pattern
export function useCustomMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: ICustomRequest) => apiCall(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['related-data'] });
        },
    });
}
```

## Form Component Pattern

```typescript
export function FormComponent({ onSubmit }: IFormComponentProps) {
    const [formData, setFormData] = useState(initialData);
    const mutation = useCustomMutation();

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate(formData);
    };

    return (
        <form onSubmit={handleSubmit}>
            {/* Form fields */}
            <Button type="submit" loading={mutation.isPending}>
                Submit
            </Button>
        </form>
    );
}
```

## Settings Component Pattern

The settings of an item in the page editor stand in `SettingsFrame`, their fields in `SettingsGroup`:

```tsx
<SettingsFrame icon={<IconFileSettings size={16} />} name="Page settings" isUnsaved={isUnsaved} isSaving={isSaving}
    canEdit={canUpdate} onSave={save} menu={[]}>
    {(query) => (
        <SettingsGroup inspectorType={INSPECTOR_TYPES.PAGE} name="content" title="Content" isOpenAtFirst isSearching={query !== ''}>
            <ReadOnlyFieldset readOnly={!canUpdate}>{/* fields that match `query` */}</ReadOnlyFieldset>
        </SettingsGroup>
    )}
</SettingsFrame>
```

See [the page editor](../developer/guides/08-admin-panel-inspector.md#the-page-editor).

---

**[Back to Main Guide](../archive/comprehensive-frontend-guide.md)**
