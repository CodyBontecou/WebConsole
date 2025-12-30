/**
 * Web Console Popup Script
 * Displays captured logs and network requests from the current tab.
 */

(function() {
    'use strict';

    // Use browser API (Safari supports this)
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

    // State
    let currentTabId = null;
    let autoScroll = true;
    let currentFilter = 'all';
    let logs = [];
    let networkEntries = [];

    // DOM Elements
    const logContainer = document.getElementById('logContainer');
    const emptyState = document.getElementById('emptyState');
    const urlBar = document.getElementById('urlBar');
    const clearBtn = document.getElementById('clearBtn');
    const scrollToggle = document.getElementById('scrollToggle');
    const tabs = document.querySelectorAll('.tab');
    const logEntryTemplate = document.getElementById('logEntryTemplate');
    const networkEntryTemplate = document.getElementById('networkEntryTemplate');

    // ============================================
    // Initialization
    // ============================================

    async function init() {
        // Get current tab
        const response = await browserAPI.runtime.sendMessage({ type: 'getCurrentTab' });

        if (response.error) {
            showError('Could not get current tab: ' + response.error);
            return;
        }

        currentTabId = response.tabId;
        updateUrlBar(response.url, response.title);

        // Load existing data
        await loadTabData();

        // Set up event listeners
        setupEventListeners();

        // Listen for updates from background
        browserAPI.runtime.onMessage.addListener(handleBackgroundMessage);
    }

    async function loadTabData() {
        const response = await browserAPI.runtime.sendMessage({
            type: 'getTabData',
            tabId: currentTabId
        });

        logs = response.logs || [];
        networkEntries = response.network || [];

        updateUrlBar(response.url, response.title);
        renderAll();
    }

    function setupEventListeners() {
        // Clear button
        clearBtn.addEventListener('click', async () => {
            await browserAPI.runtime.sendMessage({
                type: 'clearTabData',
                tabId: currentTabId
            });
            logs = [];
            networkEntries = [];
            renderAll();
        });

        // Auto-scroll toggle
        scrollToggle.addEventListener('click', () => {
            autoScroll = !autoScroll;
            scrollToggle.classList.toggle('active', autoScroll);
            if (autoScroll) {
                scrollToBottom();
            }
        });

        // Tab filters
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentFilter = tab.dataset.filter;
                applyFilter();
            });
        });

        // Scroll detection for auto-scroll pause
        logContainer.addEventListener('scroll', () => {
            const isAtBottom = logContainer.scrollHeight - logContainer.scrollTop <= logContainer.clientHeight + 50;
            if (!isAtBottom && autoScroll) {
                // User scrolled up, pause auto-scroll
                autoScroll = false;
                scrollToggle.classList.remove('active');
            }
        });
    }

    // ============================================
    // Message Handling
    // ============================================

    function handleBackgroundMessage(message) {
        if (message.type !== 'update' || message.tabId !== currentTabId) {
            return;
        }

        switch (message.updateType) {
            case 'newLog':
                logs.push(message.data);
                renderLogEntry(message.data);
                break;

            case 'networkStart':
                networkEntries.push(message.data);
                renderNetworkEntry(message.data);
                break;

            case 'networkUpdate':
                const index = networkEntries.findIndex(e => e.id === message.data.id);
                if (index !== -1) {
                    networkEntries[index] = message.data;
                    updateNetworkEntry(message.data);
                }
                break;

            case 'cleared':
                logs = [];
                networkEntries = [];
                renderAll();
                break;
        }
    }

    // ============================================
    // Rendering
    // ============================================

    function renderAll() {
        // Clear container
        logContainer.innerHTML = '';

        // Check if empty
        if (logs.length === 0 && networkEntries.length === 0) {
            logContainer.appendChild(emptyState.cloneNode(true));
            return;
        }

        // Combine and sort by timestamp
        const allEntries = [
            ...logs.map(l => ({ ...l, entryType: 'log' })),
            ...networkEntries.map(n => ({ ...n, entryType: 'network' }))
        ].sort((a, b) => a.timestamp - b.timestamp);

        // Render entries
        for (const entry of allEntries) {
            if (entry.entryType === 'log') {
                renderLogEntry(entry, false);
            } else {
                renderNetworkEntry(entry, false);
            }
        }

        applyFilter();

        if (autoScroll) {
            scrollToBottom();
        }
    }

    function renderLogEntry(entry, shouldScroll = true) {
        // Remove empty state if present
        const existing = logContainer.querySelector('.empty-state');
        if (existing) {
            existing.remove();
        }

        const template = logEntryTemplate.content.cloneNode(true);
        const element = template.querySelector('.log-entry');

        element.dataset.id = entry.id;
        element.dataset.type = entry.level;

        // Level badge
        const levelEl = element.querySelector('.log-level');
        levelEl.textContent = entry.level;
        levelEl.classList.add(entry.level);

        // Timestamp
        const timeEl = element.querySelector('.log-time');
        timeEl.textContent = formatTime(entry.timestamp);

        // Content
        const contentEl = element.querySelector('.log-content');
        if (entry.args && entry.args.length > 0) {
            contentEl.innerHTML = formatArgs(entry.args);
        } else if (entry.message) {
            contentEl.textContent = entry.message;
        } else if (entry.reason) {
            contentEl.innerHTML = formatValue(entry.reason);
        }

        // Details (stack trace, error info)
        const detailsEl = element.querySelector('.log-details');
        if (entry.stack || entry.error || entry.filename) {
            let detailsContent = '';
            if (entry.filename) {
                detailsContent += `at ${entry.filename}:${entry.lineno}:${entry.colno}\n`;
            }
            if (entry.stack) {
                detailsContent += entry.stack;
            }
            if (entry.error && entry.error.stack) {
                detailsContent += entry.error.stack;
            }
            if (detailsContent) {
                const stackEl = document.createElement('pre');
                stackEl.className = 'log-stack';
                stackEl.textContent = detailsContent;
                detailsEl.appendChild(stackEl);
            }
        }

        // Click to expand
        element.addEventListener('click', () => {
            element.classList.toggle('expanded');
            detailsEl.classList.toggle('hidden');
        });

        logContainer.appendChild(element);
        applyFilterToEntry(element);

        if (shouldScroll && autoScroll) {
            scrollToBottom();
        }
    }

    function renderNetworkEntry(entry, shouldScroll = true) {
        // Remove empty state if present
        const existing = logContainer.querySelector('.empty-state');
        if (existing) {
            existing.remove();
        }

        const template = networkEntryTemplate.content.cloneNode(true);
        const element = template.querySelector('.network-entry');

        element.dataset.id = entry.id;
        element.dataset.type = 'network';

        // Method
        element.querySelector('.network-method').textContent = entry.method;

        // URL
        const urlEl = element.querySelector('.network-url');
        urlEl.textContent = entry.url;
        urlEl.title = entry.url;

        // Status
        updateNetworkStatus(element, entry);

        // Duration
        element.querySelector('.network-duration').textContent = entry.duration ? `${entry.duration}ms` : '';

        // Details
        const detailsEl = element.querySelector('.network-details');

        // Request headers
        element.querySelector('.request-headers').textContent = formatHeaders(entry.requestHeaders);

        // Request body
        const bodySection = element.querySelector('.request-body-section');
        if (entry.requestBody) {
            bodySection.classList.remove('hidden');
            element.querySelector('.request-body').textContent = entry.requestBody;
        }

        // Response headers
        element.querySelector('.response-headers').textContent = entry.responseHeaders ?
            formatHeaders(entry.responseHeaders) : 'Pending...';

        // Response body
        element.querySelector('.response-body').textContent = entry.responseBody || 'Pending...';

        // Click to expand
        element.addEventListener('click', () => {
            element.classList.toggle('expanded');
            detailsEl.classList.toggle('hidden');
        });

        logContainer.appendChild(element);
        applyFilterToEntry(element);

        if (shouldScroll && autoScroll) {
            scrollToBottom();
        }
    }

    function updateNetworkEntry(entry) {
        const element = logContainer.querySelector(`.network-entry[data-id="${entry.id}"]`);
        if (!element) return;

        updateNetworkStatus(element, entry);

        element.querySelector('.network-duration').textContent = entry.duration ? `${entry.duration}ms` : '';
        element.querySelector('.response-headers').textContent = entry.responseHeaders ?
            formatHeaders(entry.responseHeaders) : (entry.error || 'No response');
        element.querySelector('.response-body').textContent = entry.responseBody || entry.error || 'No response';
    }

    function updateNetworkStatus(element, entry) {
        const statusEl = element.querySelector('.network-status');

        if (entry.phase === 'complete') {
            statusEl.textContent = entry.status;
            statusEl.classList.remove('pending', 'error');
            statusEl.classList.add(entry.status >= 200 && entry.status < 400 ? 'success' : 'error');
        } else if (entry.phase === 'error' || entry.phase === 'timeout' || entry.phase === 'abort') {
            statusEl.textContent = entry.phase.toUpperCase();
            statusEl.classList.remove('pending', 'success');
            statusEl.classList.add('error');
        } else {
            statusEl.textContent = 'PENDING';
            statusEl.classList.remove('success', 'error');
            statusEl.classList.add('pending');
        }
    }

    // ============================================
    // Filtering
    // ============================================

    function applyFilter() {
        const entries = logContainer.querySelectorAll('.log-entry, .network-entry');
        entries.forEach(entry => applyFilterToEntry(entry));
    }

    function applyFilterToEntry(entry) {
        const type = entry.dataset.type;
        let show = false;

        if (currentFilter === 'all') {
            show = true;
        } else if (currentFilter === 'network') {
            show = type === 'network';
        } else if (currentFilter === 'log') {
            show = type === 'log' || type === 'info' || type === 'debug' || type === 'trace';
        } else if (currentFilter === 'warn') {
            show = type === 'warn';
        } else if (currentFilter === 'error') {
            show = type === 'error';
        }

        entry.classList.toggle('filtered', !show);
    }

    // ============================================
    // Formatting Utilities
    // ============================================

    function formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }) + '.' + String(date.getMilliseconds()).padStart(3, '0');
    }

    function formatArgs(args) {
        return args.map(arg => formatValue(arg)).join(' ');
    }

    function formatValue(value, depth = 0) {
        if (value === null) {
            return '<span class="null">null</span>';
        }
        if (value === undefined || (value && value.__type === 'undefined')) {
            return '<span class="null">undefined</span>';
        }

        // Handle special types
        if (value && value.__type) {
            switch (value.__type) {
                case 'function':
                    return `<span class="null">f ${value.name}()</span>`;
                case 'symbol':
                    return `<span class="null">${value.value}</span>`;
                case 'bigint':
                    return `<span class="number">${value.value}n</span>`;
                case 'error':
                    return `<span class="error">${escapeHtml(value.name)}: ${escapeHtml(value.message)}</span>`;
                case 'element':
                    return `<span class="null">&lt;${escapeHtml(value.value)}&gt;</span>`;
                case 'node':
                    return `<span class="null">${escapeHtml(value.value)}</span>`;
                case 'text':
                    return `<span class="null">#text "${escapeHtml(value.value)}"</span>`;
                case 'window':
                    return '<span class="null">Window</span>';
                case 'document':
                    return `<span class="null">Document(${escapeHtml(value.url)})</span>`;
                case 'date':
                    return `<span class="string">${escapeHtml(value.value)}</span>`;
                case 'regexp':
                    return `<span class="string">${escapeHtml(value.value)}</span>`;
                case 'map':
                    return `Map(${value.size})`;
                case 'set':
                    return `Set(${value.size})`;
                case 'arraybuffer':
                    return `ArrayBuffer(${value.byteLength})`;
                case 'typedarray':
                    return `${value.name}(${value.length})`;
                case 'promise':
                    return '<span class="null">Promise</span>';
                case 'circular':
                    return '<span class="null">[Circular]</span>';
                case 'maxDepth':
                    return `<span class="null">${escapeHtml(value.preview)}...</span>`;
                case 'truncated':
                    return `<span class="null">...${value.remaining} more</span>`;
            }
        }

        const type = typeof value;

        if (type === 'string') {
            return `<span class="string">"${escapeHtml(value)}"</span>`;
        }
        if (type === 'number') {
            return `<span class="number">${value}</span>`;
        }
        if (type === 'boolean') {
            return `<span class="boolean">${value}</span>`;
        }

        if (Array.isArray(value)) {
            if (depth > 2) {
                return `Array(${value.length})`;
            }
            const items = value.map(v => formatValue(v, depth + 1)).join(', ');
            return `[${items}]`;
        }

        if (type === 'object') {
            if (depth > 2) {
                return '{...}';
            }
            const entries = Object.entries(value)
                .filter(([k]) => !k.startsWith('__'))
                .map(([k, v]) => `<span class="key">${escapeHtml(k)}</span>: ${formatValue(v, depth + 1)}`);
            return `{${entries.join(', ')}}`;
        }

        return escapeHtml(String(value));
    }

    function formatHeaders(headers) {
        if (!headers || typeof headers !== 'object') {
            return 'None';
        }
        return Object.entries(headers)
            .map(([k, v]) => `${k}: ${v}`)
            .join('\n') || 'None';
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ============================================
    // Helpers
    // ============================================

    function updateUrlBar(url, title) {
        if (url) {
            urlBar.querySelector('.url-text').textContent = title || url;
            urlBar.title = url;
        }
    }

    function scrollToBottom() {
        requestAnimationFrame(() => {
            logContainer.scrollTop = logContainer.scrollHeight;
        });
    }

    function showError(message) {
        logContainer.innerHTML = `<div class="empty-state"><p>${escapeHtml(message)}</p></div>`;
    }

    // Start
    init();

})();
