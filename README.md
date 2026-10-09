# Learnify

React and Vite frontend for Learnify.

## Development

```sh
npm install
npm run dev
```

Open the local Vite URL. The account settings screen is available at `/` and `/account-settings`; the existing notes demo is available at `/notes`.

## Checks

```sh
npm run build
npm run lint
```

The account settings layout follows the supplied reference, with a responsive mobile layout. Save Changes persists the profile in local browser storage; Cancel restores the last saved values. The Security tab opens the password recovery flow. Password recovery and account-wide profile updates still require backend integration. Other navigation links are integration targets for future pages.
