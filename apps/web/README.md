# KanjiHanzi Studio - Web Application

Next.js frontend for the KanjiHanzi Studio learning platform.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **State Management:** TanStack Query (server state), Zustand (client state)
- **Validation:** Zod

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Environment Variables

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (marketing)/       # Marketing pages
│   ├── (learning)/        # Learning pages (learn, characters, practice, dashboard, review)
│   ├── (auth)/            # Authentication pages (login, register)
│   ├── admin/             # Admin pages
│   └── profile/           # User profile
├── components/            # React components
│   └── layout/           # Layout components (Header, Footer, MobileNav)
├── lib/                  # Utilities and API client
│   └── api/             # API client and types
└── stores/              # Zustand stores
    ├── practice.store.ts
    └── learning.store.ts
```

## Route Groups

- `(marketing)` - Public marketing pages
- `(learning)` - Learning-related pages (learn, characters, practice, dashboard, review)
- `(auth)` - Authentication pages (login, register)
- `admin` - Admin CMS pages
- `profile` - User profile and settings

## Path Aliases

Use `@/*` to import from `src/*`:

```typescript
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';
```
