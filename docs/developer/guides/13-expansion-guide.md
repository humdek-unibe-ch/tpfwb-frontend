/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# 13. Expansion Guide

Audience: Developers and technical operators.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-06-03.
Source of truth: Runtime code, configuration, and tests in this repository.

## Adding New Pages

1. **Create route file**:
```typescript
// src/app/new-feature/page.tsx
export default function NewFeaturePage() {
    return <NewFeatureComponent />;
}
```

2. **Add to navigation**:
```typescript
// Update navigation configuration
const routes = [
    { path: '/new-feature', label: 'New Feature', icon: <IconNew /> }
];
```

## Adding New API Endpoints

1. **Update API config**:
```typescript
// src/config/api.config.ts
ENDPOINTS: {
    NEW_FEATURE_GET_ALL: '/admin/new-feature',
    NEW_FEATURE_CREATE: '/admin/new-feature',
}
```

2. **Create API service**:
```typescript
// src/api/admin/new-feature.api.ts
export const NewFeatureApi = {
    async getAll(): Promise<INewFeatureResponse[]> {
        const response = await apiClient.get(
            API_CONFIG.ENDPOINTS.NEW_FEATURE_GET_ALL
        );
        return response.data;
    }
};
```

3. **Create React Query hook**:
```typescript
// src/hooks/useNewFeature.ts
export function useNewFeatures() {
    return useQuery({
        queryKey: ['new-features'],
        queryFn: () => NewFeatureApi.getAll(),
        staleTime: REACT_QUERY_CONFIG.CACHE.staleTime,
    });
}
```

## Adding New Style Components

1. **Create style component**:
```typescript
// src/app/components/styles/TpfwbStyles/NewStyle.tsx
export function NewStyle({ style }: { style: TStyle }) {
    const content = getFieldContent(style, 'content');

    return (
        <Box>
            <Text>{content}</Text>
        </Box>
    );
}
```

2. **Register in BasicStyle**:
```typescript
// src/app/components/styles/BasicStyle.tsx
switch (style.style_name) {
    case 'newStyle':
        return <NewStyle style={style} />;
    // ... other cases
}
```

## Adding New Permissions

Permission names are owned by the backend and published through `@tpfwb/shared`.
Do not type a new `'admin....'` string into the web app.

1. Add the permission in the backend (migration / ACL source of truth).
2. In `tpfwb-shared`, run `npm run generate:permissions` so the shared map and
   types include it, then publish that shared version.
3. Pin the new shared version in the frontend and import `PERMISSIONS` from
   `src/types/auth/jwt-payload.types.ts` (a re-export of `@tpfwb/shared`).

```typescript
import { PERMISSIONS } from '../../../types/auth/jwt-payload.types';

const hasCreatePermission = hasPermission(PERMISSIONS.ADMIN_WIDGET_CREATE);
```

---

**[← Previous: Development Guidelines](./12-development-guidelines.md)** | **[Back to Main Guide](../../archive/comprehensive-frontend-guide.md)**
