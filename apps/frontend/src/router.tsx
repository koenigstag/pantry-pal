import { createBrowserRouter, Navigate } from 'react-router';

import { GuestOnly, RequireSession } from './features/auth/sessionRoutes';
import { SignInPage } from './features/auth/SignInPage';
import { SignUpPage } from './features/auth/SignUpPage';
import { WelcomePage } from './features/auth/WelcomePage';
import { ConsentPage } from './features/connect/ConsentPage';
import { ProfilePage } from './features/pages';
import { RecipePage } from './features/recipes/RecipePage';
import { RecipesPage } from './features/recipes/RecipesPage';
import { AppShell } from './features/shell/AppShell';
import { ROUTES } from './features/shell/navigation';
import { ShoppingPage } from './features/shopping/ShoppingPage';
import { ItemDetailsDialog } from './features/storage/ItemDetailsDialog';
import { StoragePage } from './features/storage/StoragePage';

/**
 * React Router 8, data mode. Created once, outside React, as the router docs
 * require. Data comes from the MobX stores rather than route loaders, so the
 * routes carry components only.
 *
 * Two branches: the sign-in pages, which a signed-in visitor skips (`GuestOnly`),
 * and everything else, which needs a session (`RequireSession`) and owns the
 * pantry's stores while it is mounted. Sign-up's onboarding step is in the
 * second branch, outside the app shell: the account exists by then. So is the
 * page where an assistant elsewhere asks for access over MCP (`/connect`).
 *
 * `/storage` alone redirects to the first location; an item's details are a
 * child of its location, rendered over the list. `/shopping` alone redirects to
 * the first shopping list, the same way.
 *
 * `basename` is Vite's `base` (`BASE_PATH` in `vite.config.ts`), so routes and
 * links resolve under `/<repo>/` when the app is served from GitHub Pages.
 */
export const router = createBrowserRouter(
  [
    {
      Component: GuestOnly,
      children: [
        { path: ROUTES.signIn, Component: SignInPage },
        { path: ROUTES.signUp, Component: SignUpPage },
      ],
    },
    {
      path: '/',
      Component: RequireSession,
      children: [
        { path: ROUTES.welcome, Component: WelcomePage },
        { path: ROUTES.connect, Component: ConsentPage },
        {
          Component: AppShell,
          children: [
            { index: true, element: <Navigate replace to={ROUTES.storage} /> },
            { path: ROUTES.storage, Component: StoragePage },
            {
              path: `${ROUTES.storage}/:locationId`,
              Component: StoragePage,
              children: [{ path: 'items/:itemId', Component: ItemDetailsDialog }],
            },
            { path: ROUTES.shopping, Component: ShoppingPage },
            { path: `${ROUTES.shopping}/:listId`, Component: ShoppingPage },
            { path: ROUTES.recipes, Component: RecipesPage },
            { path: `${ROUTES.recipes}/:recipeId`, Component: RecipePage },
            { path: ROUTES.cook, element: <Navigate replace to={ROUTES.recipes} /> },
            { path: ROUTES.profile, Component: ProfilePage },
            { path: '*', element: <Navigate replace to={ROUTES.storage} /> },
          ],
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);
