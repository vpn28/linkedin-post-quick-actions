# LinkedIn Post Quick Actions

A Chrome extension that adds quick `Follow` / `Unfollow` and `Save` / `Unsave` buttons next to the `Send` action on LinkedIn posts.

The extension is designed for LinkedIn feed posts and keeps the extra buttons in the same action row as `Like`, `Comment`, `Repost`, and `Send`.

## Features

- Adds `Follow` and `Save` buttons next to `Send`.
- Converts buttons to `Unfollow` and `Unsave` when the current post is already followed or saved.
- Uses LinkedIn's own post menu actions instead of sending custom network requests.
- Lazily checks a post's current state only when you hover/focus the injected toolbar or click one of the buttons.
- Hides LinkedIn's post menu while the extension reads or triggers menu actions, reducing visible flicker.
- Works with dynamically loaded posts while scrolling.

## Permissions

This extension uses a Manifest V3 content script on:

```text
https://www.linkedin.com/*
```

It does not request background permissions, storage permissions, or broad host permissions.

## Privacy

The extension does not collect, store, or transmit user data. It only manipulates the LinkedIn page DOM in the active browser tab to expose existing LinkedIn post actions as quick buttons.

## Install From Source

1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable `Developer mode`.
4. Click `Load unpacked`.
5. Select the extension folder containing `manifest.json`.
6. Open or refresh `https://www.linkedin.com/feed/`.

## Package For Chrome Web Store

Create a ZIP that contains the extension files at the ZIP root:

```powershell
Compress-Archive -Path .\content.js,.\styles.css,.\manifest.json,.\README.md -DestinationPath .\linkedin-post-quick-actions.zip -Force
```

Run the command from inside the extension folder.

Before submitting to the Chrome Web Store, review:

- The extension name and description in `manifest.json`.
- The Chrome Web Store listing description and screenshots.
- Optional extension icons. If you add icons, include them in the package and add an `icons` field to `manifest.json`.
- LinkedIn DOM compatibility, because LinkedIn changes its page structure regularly.

## Project Structure

```text
.
|-- content.js
|-- manifest.json
|-- README.md
`-- styles.css
```

## Troubleshooting

If the buttons do not appear:

1. Reload the extension from `chrome://extensions`.
2. Refresh LinkedIn.
3. Confirm the loaded folder is the one containing `manifest.json`.
4. Open DevTools on LinkedIn and run:

```js
document.documentElement.getAttribute("data-lipqa-debug")
```

If an action does not behave as expected, run:

```js
document.documentElement.getAttribute("data-lipqa-last-action")
```

## Disclaimer

This project is not affiliated with, endorsed by, or sponsored by LinkedIn. LinkedIn is a trademark of its respective owner.
