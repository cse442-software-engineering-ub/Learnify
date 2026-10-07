# Learnify

## Shared page layout

`src/components/layout/page/PageLayout.jsx` combines the navbar, responsive sidebar,
and a main content area. With no children it renders an empty page shell; `App.jsx`
shows this shell for task 89. `Home.jsx` uses the same layout for its dashboard.

```jsx
import PageLayout from './components/layout/page/PageLayout'

<PageLayout
  isAuthenticated={isAuthenticated}
  onLogout={handleLogout}
  sidebarProps={{ activePage: 'notes', onNavigate: handleNavigate }}
>
  <h1>Notes</h1>
</PageLayout>
```

Supply authentication state and a logout handler from the app. Use `navbarProps` to
customize link destinations and `sidebarProps` to customize sidebar items or routing.
The sidebar sits on the left on desktop and becomes bottom navigation on mobile.
Layout spacing reserves room for the mobile navigation and device safe areas.
