/**
 * Web Console Background Script
 * Maintains per-tab storage of logs and network requests.
 * Relays messages between content scripts and popup.
 */

// Use browser API (Safari supports this)
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

// Configuration
const MAX_ENTRIES_PER_TAB = 500;
const MAX_NETWORK_ENTRIES = 200;

// Per-tab data storage
const tabData = new Map();

// Initialize tab data structure
function getTabData(tabId) {
    if (!tabData.has(tabId)) {
        tabData.set(tabId, {
            logs: [],
            network: new Map(), // keyed by request ID
            url: '',
            title: ''
        });
    }
    return tabData.get(tabId);
}

// Add a log entry
function addLogEntry(tabId, entry) {
    const data = getTabData(tabId);

    const logEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
        timestamp: entry.timestamp,
        level: entry.data.level || 'log',
        type: entry.data.type || 'console',
        args: entry.data.args,
        message: entry.data.message,
        stack: entry.data.stack,
        filename: entry.data.filename,
        lineno: entry.data.lineno,
        colno: entry.data.colno,
        error: entry.data.error,
        reason: entry.data.reason,
        frameId: entry.frameId,
        isMainFrame: entry.isMainFrame
    };

    data.logs.push(logEntry);

    // Limit entries
    if (data.logs.length > MAX_ENTRIES_PER_TAB) {
        data.logs = data.logs.slice(-MAX_ENTRIES_PER_TAB);
    }

    // Notify popup if it's listening
    notifyPopup(tabId, 'newLog', logEntry);
}

// Handle network request
function handleNetworkEntry(tabId, entry) {
    const data = getTabData(tabId);
    const requestId = entry.data.id;
    const phase = entry.data.phase;

    if (phase === 'start') {
        // Create new network entry
        const networkEntry = {
            id: requestId,
            timestamp: entry.timestamp,
            type: entry.data.type,
            method: entry.data.method,
            url: entry.data.url,
            requestHeaders: entry.data.requestHeaders,
            requestBody: entry.data.requestBody,
            status: null,
            statusText: null,
            responseHeaders: null,
            responseBody: null,
            duration: null,
            phase: 'pending',
            error: null,
            frameId: entry.frameId,
            isMainFrame: entry.isMainFrame
        };

        data.network.set(requestId, networkEntry);

        // Limit network entries
        if (data.network.size > MAX_NETWORK_ENTRIES) {
            const keys = Array.from(data.network.keys());
            for (let i = 0; i < keys.length - MAX_NETWORK_ENTRIES; i++) {
                data.network.delete(keys[i]);
            }
        }

        notifyPopup(tabId, 'networkStart', networkEntry);

    } else if (data.network.has(requestId)) {
        // Update existing entry
        const networkEntry = data.network.get(requestId);

        if (phase === 'complete') {
            networkEntry.status = entry.data.status;
            networkEntry.statusText = entry.data.statusText;
            networkEntry.responseHeaders = entry.data.responseHeaders;
            networkEntry.responseBody = entry.data.responseBody;
            networkEntry.duration = entry.data.duration;
            networkEntry.phase = 'complete';
        } else if (phase === 'error') {
            networkEntry.error = entry.data.error;
            networkEntry.duration = entry.data.duration;
            networkEntry.phase = 'error';
        } else if (phase === 'abort') {
            networkEntry.phase = 'abort';
            networkEntry.duration = entry.data.duration;
        } else if (phase === 'timeout') {
            networkEntry.phase = 'timeout';
            networkEntry.duration = entry.data.duration;
        }

        notifyPopup(tabId, 'networkUpdate', networkEntry);
    }
}

// Clear tab data
function clearTabData(tabId) {
    const data = getTabData(tabId);
    data.logs = [];
    data.network.clear();
    notifyPopup(tabId, 'cleared', {});
}

// Notify popup of updates
function notifyPopup(tabId, type, data) {
    browserAPI.runtime.sendMessage({
        type: 'update',
        updateType: type,
        tabId: tabId,
        data: data
    }).catch(() => {
        // Popup might not be open
    });
}

// Message handler
browserAPI.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const tabId = sender.tab?.id;

    // Messages from content script
    if (tabId !== undefined) {
        switch (message.type) {
            case 'console':
            case 'error':
                addLogEntry(tabId, message);
                break;

            case 'network':
                handleNetworkEntry(tabId, message);
                break;

            case 'init':
                const data = getTabData(tabId);
                data.url = message.url;
                data.title = message.data.title || message.url;
                break;

            case 'titleChange':
                const tData = getTabData(tabId);
                tData.title = message.data.title;
                break;

            case 'clear':
                clearTabData(tabId);
                break;
        }
    }

    // Messages from popup
    if (message.type === 'getTabData') {
        const requestedTabId = message.tabId;
        const tabInfo = getTabData(requestedTabId);

        sendResponse({
            logs: tabInfo.logs,
            network: Array.from(tabInfo.network.values()),
            url: tabInfo.url,
            title: tabInfo.title
        });
        return true;
    }

    if (message.type === 'clearTabData') {
        clearTabData(message.tabId);
        sendResponse({ success: true });
        return true;
    }

    if (message.type === 'getCurrentTab') {
        browserAPI.tabs.query({ active: true, currentWindow: true })
            .then(tabs => {
                if (tabs[0]) {
                    sendResponse({ tabId: tabs[0].id, url: tabs[0].url, title: tabs[0].title });
                } else {
                    sendResponse({ error: 'No active tab' });
                }
            })
            .catch(err => {
                sendResponse({ error: err.message });
            });
        return true;
    }

    return false;
});

// Clean up when tabs are closed
browserAPI.tabs.onRemoved.addListener((tabId) => {
    tabData.delete(tabId);
});

// Clear data when tab navigates to a new page
browserAPI.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'loading' && changeInfo.url) {
        // Clear existing data when navigating
        clearTabData(tabId);
        const data = getTabData(tabId);
        data.url = changeInfo.url;
        data.title = tab.title || changeInfo.url;
    }
});

// Log that background script is running
console.log('Web Console background script initialized');
