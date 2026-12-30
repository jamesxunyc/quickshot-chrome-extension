# QuickShot

**Version 1.0**

A lightweight, ultra-fast Chrome extension (Manifest V3) for capturing a selected region of your screen—designed for speed with **only Save and Copy**. No annotation toolbars, no cloud uploads, no external libraries.

## What It Does

QuickShot works like Lightshot, stripped down to the essentials so it opens and responds almost instantly:

1. **Freezes the current tab** the moment you trigger it (so dynamic pages and animations stay still while you drag).
2. **Lets you drag a rectangle** over the exact region you want, with a live pixel size readout.
3. **Gives you only two actions**:
   - **Copy** — copies the cropped region straight to your clipboard as a PNG.
   - **Save** — saves the cropped region as a timestamped PNG file.

## Features

- **Zero bloat:** Pure vanilla HTML/CSS/JS with no frameworks, analytics, or network calls.
- **Fast trigger:** Runs tab capture and overlay injection in parallel for minimal delay.
- **Isolated UI:** Renders inside a closed Shadow DOM so webpage styles never interfere with the selection overlay.
- **HiDPI / zoom aware:** Crops accurately at native resolution on scaled or zoomed displays.
- **100% local & private:** Screenshots never leave your browser.

## Installation (Developer Mode)

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select this folder.

## Usage

Click the **QuickShot** icon in Chrome's toolbar, or press **`Alt+Shift+S`**, then drag to select an area:

| Action | Button | Shortcut |
| --- | --- | --- |
| Copy to clipboard (PNG) | **Copy** | `Enter` or `Ctrl+C` (`Cmd+C` on macOS) |
| Save to file (PNG) | **Save** | `Ctrl+S` (`Cmd+S` on macOS) |
| Cancel | **✕** | `Esc` or right-click |

You can customize the keyboard shortcut anytime at `chrome://extensions/shortcuts`.

## Permissions

QuickShot requests only the minimal permissions required to function:

- **`activeTab`** — Captures the visible area of the current tab only when triggered by the user.
- **`scripting`** — Injects the selection overlay on demand (nothing runs in the background while browsing).
- **`downloads`** — Saves the cropped PNG file when you click **Save**.

## Project Structure

```text
├── manifest.json       # Chrome Extension Manifest V3 configuration (v1.0.0)
├── background.js       # Service worker: triggers capture & handles PNG downloads
├── content.js          # Shadow DOM overlay: drag selection, crop, Copy & Save
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Limitations

Like all Chrome extensions, QuickShot captures the visible viewport of standard web pages and cannot run on restricted browser pages (`chrome://`, `edge://`, `about:`, or the Chrome Web Store).

## Changelog

### v1.0
- Initial release with freeze-on-trigger region capture, clipboard copy, and PNG file save.
