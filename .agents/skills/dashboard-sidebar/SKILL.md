---
name: dashboard-sidebar
description: Build or update navigation sidebars and app shells in this Solid 2 project using the local Sidebar, ui-sdk Drawer and Button, and UnoCSS shadcn Neutral tokens.
---

# Dashboard Sidebar

Follow the project’s [ui-sdk instructions](../../../AGENTS.md#ui-sdk) when changing interaction behavior. The layout follows the shadcn Base Sidebar composition of a header, a scrollable navigation area and a trigger. [Sidebar reference](https://ui.shadcn.com/docs/components/base/sidebar)

## Compose the sidebar

- Import `Sidebar` from `src/components/sidebar/Sidebar.tsx`. Pass `navigationLabel`, a `brand` link, an `account` menu and navigation `groups`. Each link has `href`, `label` and an `icon` renderer. Brand and account entries also have a `detail` line. The account menu takes an async `onLogout` callback and uses `href` for the profile link. Pass the page’s `main` as the child.
- Define routes and icons at the app boundary. Render the icon separately for each mounted sidebar. Use the same item data for desktop and mobile.
- Use static UnoCSS `i-lucide-*` classes for icons. Hide decorative icons from assistive technology and name icon-only controls.
- Use `gap-1` between menu items, `gap-4` between groups, and `h-8` for group labels. The group spacing matches the combined vertical padding in the shadcn Base Sidebar example.
- Render destinations as real anchors. Let Solid Router apply `aria-current` and `data-active`. Keep the link labels accessible in the desktop icon rail.
- Keep the desktop collapse Button in the content toolbar and the account menu trigger at the bottom of the rail. The mobile sheet uses SDK Drawer parts for its title, trigger, backdrop, focus and dismissal. Close the drawer on ordinary link activation and preserve native modified-click behavior.
- Transition the desktop grid columns together so the main content follows the rail. Let single-line label containers flex and clip with the rail width, keeping icons fixed in size. Slide group headings out of view in sync with the rail. Apply transitions only when the user allows motion.
- Keep the server-rendered links reachable before hydration. Use UnoCSS for sizing and spacing and the shadcn `sidebar-*` tokens for colors. Put breakpoint rules and compound states in `src/components/sidebar/sidebar.css`.

## Verify changes

Run `pnpm check` and `pnpm build`. In Chromium, verify desktop collapse and expansion, the active route, mobile open and Escape with focus returned, link navigation from the drawer, and navigation with JavaScript disabled.
