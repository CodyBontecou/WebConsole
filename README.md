# Web Console - iOS Safari Web Extension

A Safari Web Extension for iOS that captures and displays console logs, errors, and network requests from any webpage loaded in Safari.

## Features

- **Console Logging**: Captures `console.log`, `console.warn`, `console.error`, `console.info`, `console.debug`, and `console.trace` calls
- **Error Tracking**: Catches uncaught exceptions and unhandled promise rejections
- **Network Monitoring**: Intercepts and logs `fetch` and `XMLHttpRequest` calls with full request/response details
- **Real-time Updates**: View logs as they happen in the extension popup
- **Safe Serialization**: Handles circular references, DOM nodes, and other complex JavaScript values
- **Multi-frame Support**: Captures logs from both main frames and iframes

## Project Structure

```
WebConsole/
├── WebConsole.xcodeproj/          # Xcode project file
├── WebConsole/                    # iOS Host App
│   ├── App/
│   │   ├── AppDelegate.swift
│   │   ├── SceneDelegate.swift
│   │   └── ViewController.swift
│   └── Resources/
│       ├── Info.plist
│       └── Assets.xcassets/
└── WebConsoleExtension/           # Safari Web Extension
    ├── SafariWebExtensionHandler.swift
    ├── Info.plist
    └── Resources/
        ├── manifest.json
        ├── content.js            # Injected into all pages
        ├── background.js         # Service worker for data management
        ├── popup.html            # Extension popup UI
        ├── popup.css
        ├── popup.js
        └── images/               # Extension icons
```

## Requirements

- macOS with Xcode 15.0 or later
- iOS 15.0 or later (device or simulator)
- Apple Developer account (for running on physical devices)

## Setup Instructions

### 1. Open the Project

```bash
cd WebConsole
open WebConsole.xcodeproj
```

### 2. Configure Signing

1. Select the **WebConsole** project in the Project Navigator
2. Select the **WebConsole** target
3. Go to **Signing & Capabilities**
4. Select your development team
5. Repeat for the **WebConsoleExtension** target

**Important**: The extension's bundle identifier must be a child of the app's bundle identifier:
- App: `com.yourteam.WebConsole`
- Extension: `com.yourteam.WebConsole.Extension`

### 3. Build and Run

1. Select your target device (iPhone/iPad or Simulator)
2. Press **Cmd+R** or click the Run button
3. The host app will launch on your device

### 4. Enable the Extension in Safari

1. Open **Settings** on your iOS device
2. Navigate to **Safari** > **Extensions**
3. Find **Web Console** and enable it
4. Grant **All Websites** permission when prompted

### 5. Using the Extension

1. Open Safari and navigate to any webpage
2. Tap the **AA** button in the address bar (or the puzzle piece icon)
3. Select **Web Console** from the extensions menu
4. The popup will display captured logs and network requests

## How It Works

### Content Script (`content.js`)

The content script is injected into every webpage at `document_start` (before any page scripts run). It:

1. **Overrides console methods**: Wraps `console.log`, `console.warn`, etc. to capture all output while preserving original functionality
2. **Listens for errors**: Attaches handlers for `window.onerror` and `unhandledrejection` events
3. **Intercepts network requests**: Wraps `fetch` and `XMLHttpRequest` to capture request/response data
4. **Safely serializes data**: Handles circular references, DOM nodes, functions, and other non-JSON-safe values

### Background Script (`background.js`)

The service worker manages data storage and communication:

1. **Per-tab storage**: Maintains separate log/network stores for each browser tab
2. **Message relay**: Coordinates communication between content scripts and popup
3. **Memory management**: Limits stored entries (500 logs, 200 network requests per tab)
4. **Cleanup**: Clears data when tabs close or navigate to new pages

### Popup UI (`popup.html/js/css`)

The popup provides a developer tools-like interface:

1. **Tabbed filtering**: View All, Logs, Warnings, Errors, or Network requests
2. **Log display**: Color-coded entries with timestamps and expandable details
3. **Network inspector**: View request/response headers and bodies
4. **Controls**: Clear all data, toggle auto-scroll

## Customization

### Icons

Replace the placeholder icons in `WebConsoleExtension/Resources/images/` with your own:
- `icon-48.png` (48x48 pixels)
- `icon-96.png` (96x96 pixels)
- `icon-128.png` (128x128 pixels)

### Popup Size

Modify the `body` dimensions in `popup.css`:

```css
body {
    width: 400px;   /* Adjust width */
    height: 500px;  /* Adjust height */
}
```

### Storage Limits

Adjust limits in `background.js`:

```javascript
const MAX_ENTRIES_PER_TAB = 500;   // Console entries
const MAX_NETWORK_ENTRIES = 200;   // Network requests
```

## Limitations

- **CSP Restrictions**: Some websites with strict Content Security Policy may block the content script. The extension uses manifest-based injection which helps, but may not work on all sites.
- **Binary Responses**: Binary response bodies (images, etc.) are not captured, only noted as `[Binary data: type]`
- **Large Payloads**: Very large request/response bodies are truncated to 10KB
- **Service Workers**: Cannot intercept requests made by service workers on the page

## Troubleshooting

### Extension not appearing in Safari

1. Make sure the app is installed and has been run at least once
2. Check Settings > Safari > Extensions to verify it's enabled
3. Try restarting Safari

### No logs appearing

1. Verify the extension has "All Websites" permission
2. Check that the content script is running by looking for "Web Console background script initialized" in Safari's debug console
3. Some pages may block script injection

### Build errors

1. Ensure you have the latest Xcode version
2. Clean the build folder: **Product** > **Clean Build Folder** (Cmd+Shift+K)
3. Check that both targets have valid signing configurations

## Development

### Debugging the Extension

1. In Safari, enable **Develop** menu: **Safari** > **Settings** > **Advanced** > **Show Develop menu**
2. Connect your iOS device via USB
3. In Safari on Mac: **Develop** > **[Your Device]** > **[Webpage]**
4. Use the Web Inspector to debug content scripts
5. For the popup: **Develop** > **[Your Device]** > **Web Extension Background Content**

### Testing

Test the extension with these console commands in Safari's Web Inspector:

```javascript
// Console methods
console.log('Test log', { key: 'value' });
console.warn('Warning message');
console.error('Error message');
console.info('Info message');
console.debug('Debug message');

// Errors
throw new Error('Test error');
Promise.reject('Unhandled rejection');

// Network
fetch('https://jsonplaceholder.typicode.com/todos/1');
```

## License

MIT License - feel free to use and modify for your projects.
