/**
 * Web Console Content Script
 * Captures console logs, errors, and network requests from the page.
 * Runs at document_start to intercept all activity.
 */

(function() {
    'use strict';

    // Prevent multiple injections
    if (window.__webConsoleInjected) return;
    window.__webConsoleInjected = true;

    // Use browser API (Safari supports this)
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

    // Frame identifier for multi-frame support
    const frameId = window === window.top ? 'main' : Math.random().toString(36).substr(2, 9);
    const isMainFrame = window === window.top;

    // ============================================
    // Safe Serialization Utility
    // ============================================

    const MAX_STRING_LENGTH = 10000;
    const MAX_OBJECT_DEPTH = 5;
    const MAX_ARRAY_LENGTH = 100;
    const MAX_OBJECT_KEYS = 50;

    function safeSerialize(value, depth = 0, seen = new WeakSet()) {
        // Handle null and undefined
        if (value === null) return null;
        if (value === undefined) return { __type: 'undefined' };

        // Handle primitives
        const type = typeof value;
        if (type === 'string') {
            if (value.length > MAX_STRING_LENGTH) {
                return value.substring(0, MAX_STRING_LENGTH) + `... [truncated ${value.length - MAX_STRING_LENGTH} chars]`;
            }
            return value;
        }
        if (type === 'number' || type === 'boolean') {
            return value;
        }
        if (type === 'bigint') {
            return { __type: 'bigint', value: value.toString() };
        }
        if (type === 'symbol') {
            return { __type: 'symbol', value: value.toString() };
        }
        if (type === 'function') {
            return { __type: 'function', name: value.name || 'anonymous' };
        }

        // Depth limit check
        if (depth >= MAX_OBJECT_DEPTH) {
            return { __type: 'maxDepth', preview: String(value).substring(0, 100) };
        }

        // Handle objects
        if (type === 'object') {
            // Circular reference check
            if (seen.has(value)) {
                return { __type: 'circular' };
            }
            seen.add(value);

            // Handle Error objects
            if (value instanceof Error) {
                return {
                    __type: 'error',
                    name: value.name,
                    message: value.message,
                    stack: value.stack
                };
            }

            // Handle DOM nodes
            if (value instanceof Node) {
                if (value instanceof Element) {
                    let descriptor = value.tagName.toLowerCase();
                    if (value.id) descriptor += `#${value.id}`;
                    if (value.className && typeof value.className === 'string') {
                        descriptor += '.' + value.className.split(' ').join('.');
                    }
                    return { __type: 'element', value: descriptor, outerHTML: value.outerHTML.substring(0, 200) };
                }
                if (value instanceof Text) {
                    return { __type: 'text', value: value.textContent?.substring(0, 100) };
                }
                return { __type: 'node', value: value.nodeName };
            }

            // Handle Window
            if (value === window) {
                return { __type: 'window' };
            }

            // Handle Document
            if (value instanceof Document) {
                return { __type: 'document', url: value.URL };
            }

            // Handle Date
            if (value instanceof Date) {
                return { __type: 'date', value: value.toISOString() };
            }

            // Handle RegExp
            if (value instanceof RegExp) {
                return { __type: 'regexp', value: value.toString() };
            }

            // Handle Map
            if (value instanceof Map) {
                const entries = [];
                let count = 0;
                for (const [k, v] of value) {
                    if (count >= MAX_ARRAY_LENGTH) break;
                    entries.push([safeSerialize(k, depth + 1, seen), safeSerialize(v, depth + 1, seen)]);
                    count++;
                }
                return { __type: 'map', entries, size: value.size };
            }

            // Handle Set
            if (value instanceof Set) {
                const entries = [];
                let count = 0;
                for (const v of value) {
                    if (count >= MAX_ARRAY_LENGTH) break;
                    entries.push(safeSerialize(v, depth + 1, seen));
                    count++;
                }
                return { __type: 'set', entries, size: value.size };
            }

            // Handle ArrayBuffer and TypedArrays
            if (value instanceof ArrayBuffer) {
                return { __type: 'arraybuffer', byteLength: value.byteLength };
            }
            if (ArrayBuffer.isView(value)) {
                return { __type: 'typedarray', name: value.constructor.name, length: value.length };
            }

            // Handle Promise
            if (value instanceof Promise) {
                return { __type: 'promise' };
            }

            // Handle Arrays
            if (Array.isArray(value)) {
                const result = [];
                const len = Math.min(value.length, MAX_ARRAY_LENGTH);
                for (let i = 0; i < len; i++) {
                    result.push(safeSerialize(value[i], depth + 1, seen));
                }
                if (value.length > MAX_ARRAY_LENGTH) {
                    result.push({ __type: 'truncated', remaining: value.length - MAX_ARRAY_LENGTH });
                }
                return result;
            }

            // Handle plain objects
            try {
                const result = {};
                const keys = Object.keys(value);
                const len = Math.min(keys.length, MAX_OBJECT_KEYS);
                for (let i = 0; i < len; i++) {
                    const key = keys[i];
                    try {
                        result[key] = safeSerialize(value[key], depth + 1, seen);
                    } catch (e) {
                        result[key] = { __type: 'error', message: 'Failed to serialize' };
                    }
                }
                if (keys.length > MAX_OBJECT_KEYS) {
                    result.__truncated = keys.length - MAX_OBJECT_KEYS + ' more keys';
                }
                return result;
            } catch (e) {
                return { __type: 'object', preview: String(value).substring(0, 100) };
            }
        }

        return { __type: 'unknown', preview: String(value).substring(0, 100) };
    }

    function serializeArgs(args) {
        return Array.from(args).map(arg => safeSerialize(arg));
    }

    // ============================================
    // Message Sending
    // ============================================

    function sendToBackground(type, data) {
        try {
            browserAPI.runtime.sendMessage({
                type: type,
                data: data,
                frameId: frameId,
                isMainFrame: isMainFrame,
                url: window.location.href,
                timestamp: Date.now()
            }).catch(() => {
                // Extension context might be invalidated
            });
        } catch (e) {
            // Ignore errors when extension is not available
        }
    }

    // ============================================
    // Console Interception
    // ============================================

    const originalConsole = {
        log: console.log,
        warn: console.warn,
        error: console.error,
        info: console.info,
        debug: console.debug,
        trace: console.trace,
        clear: console.clear
    };

    function getStackTrace() {
        const error = new Error();
        const stack = error.stack || '';
        // Remove the first few lines (getStackTrace, wrapper function, etc.)
        const lines = stack.split('\n').slice(3);
        return lines.join('\n');
    }

    function createConsoleWrapper(level) {
        return function(...args) {
            // Call original console method
            originalConsole[level].apply(console, args);

            // Capture and send to background
            const entry = {
                level: level,
                args: serializeArgs(args),
                stack: level === 'error' || level === 'trace' ? getStackTrace() : null
            };

            sendToBackground('console', entry);
        };
    }

    // Override console methods
    console.log = createConsoleWrapper('log');
    console.warn = createConsoleWrapper('warn');
    console.error = createConsoleWrapper('error');
    console.info = createConsoleWrapper('info');
    console.debug = createConsoleWrapper('debug');
    console.trace = createConsoleWrapper('trace');

    console.clear = function() {
        originalConsole.clear.apply(console, arguments);
        sendToBackground('clear', {});
    };

    // ============================================
    // Error Handling
    // ============================================

    // Capture uncaught errors
    window.addEventListener('error', function(event) {
        const entry = {
            level: 'error',
            type: 'uncaught',
            message: event.message,
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
            error: event.error ? safeSerialize(event.error) : null
        };

        sendToBackground('error', entry);
    }, true);

    // Capture unhandled promise rejections
    window.addEventListener('unhandledrejection', function(event) {
        const entry = {
            level: 'error',
            type: 'unhandledrejection',
            reason: safeSerialize(event.reason)
        };

        sendToBackground('error', entry);
    }, true);

    // ============================================
    // Network Request Interception
    // ============================================

    // Fetch interception
    const originalFetch = window.fetch;

    window.fetch = async function(input, init = {}) {
        const requestId = Math.random().toString(36).substr(2, 9);
        const startTime = performance.now();

        // Parse request details
        let url, method, headers, body;

        if (input instanceof Request) {
            url = input.url;
            method = input.method;
            headers = {};
            input.headers.forEach((value, key) => {
                headers[key] = value;
            });
            // Clone to read body
            try {
                body = await input.clone().text();
            } catch (e) {
                body = '[Could not read body]';
            }
        } else {
            url = String(input);
            method = init.method || 'GET';
            headers = init.headers || {};
            if (headers instanceof Headers) {
                const h = {};
                headers.forEach((value, key) => {
                    h[key] = value;
                });
                headers = h;
            }
            body = init.body ? String(init.body).substring(0, 5000) : null;
        }

        // Send request start event
        sendToBackground('network', {
            id: requestId,
            phase: 'start',
            type: 'fetch',
            method: method.toUpperCase(),
            url: url,
            requestHeaders: safeSerialize(headers),
            requestBody: body
        });

        try {
            const response = await originalFetch.apply(this, arguments);
            const endTime = performance.now();
            const duration = Math.round(endTime - startTime);

            // Clone response to read body
            const clonedResponse = response.clone();
            let responseBody = null;
            let responseHeaders = {};

            response.headers.forEach((value, key) => {
                responseHeaders[key] = value;
            });

            // Try to read response body
            try {
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('application/json') ||
                    contentType.includes('text/') ||
                    contentType.includes('application/javascript') ||
                    contentType.includes('application/xml')) {
                    responseBody = await clonedResponse.text();
                    if (responseBody.length > 10000) {
                        responseBody = responseBody.substring(0, 10000) + '... [truncated]';
                    }
                } else {
                    responseBody = `[Binary data: ${contentType}]`;
                }
            } catch (e) {
                responseBody = '[Could not read response body]';
            }

            // Send response event
            sendToBackground('network', {
                id: requestId,
                phase: 'complete',
                type: 'fetch',
                status: response.status,
                statusText: response.statusText,
                responseHeaders: responseHeaders,
                responseBody: responseBody,
                duration: duration
            });

            return response;
        } catch (error) {
            const endTime = performance.now();
            const duration = Math.round(endTime - startTime);

            // Send error event
            sendToBackground('network', {
                id: requestId,
                phase: 'error',
                type: 'fetch',
                error: error.message,
                duration: duration
            });

            throw error;
        }
    };

    // XMLHttpRequest interception
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    const originalXHRSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;

    XMLHttpRequest.prototype.open = function(method, url, async, user, password) {
        this.__webConsole = {
            id: Math.random().toString(36).substr(2, 9),
            method: method.toUpperCase(),
            url: String(url),
            headers: {},
            startTime: null
        };
        return originalXHROpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
        if (this.__webConsole) {
            this.__webConsole.headers[name] = value;
        }
        return originalXHRSetRequestHeader.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function(body) {
        if (this.__webConsole) {
            const info = this.__webConsole;
            info.startTime = performance.now();
            info.body = body ? String(body).substring(0, 5000) : null;

            // Send request start event
            sendToBackground('network', {
                id: info.id,
                phase: 'start',
                type: 'xhr',
                method: info.method,
                url: info.url,
                requestHeaders: info.headers,
                requestBody: info.body
            });

            // Add event listeners
            this.addEventListener('load', function() {
                const endTime = performance.now();
                const duration = Math.round(endTime - info.startTime);

                let responseBody = null;
                try {
                    if (this.responseType === '' || this.responseType === 'text') {
                        responseBody = this.responseText;
                        if (responseBody && responseBody.length > 10000) {
                            responseBody = responseBody.substring(0, 10000) + '... [truncated]';
                        }
                    } else if (this.responseType === 'json') {
                        responseBody = JSON.stringify(this.response);
                        if (responseBody && responseBody.length > 10000) {
                            responseBody = responseBody.substring(0, 10000) + '... [truncated]';
                        }
                    } else {
                        responseBody = `[${this.responseType} data]`;
                    }
                } catch (e) {
                    responseBody = '[Could not read response]';
                }

                // Parse response headers
                const responseHeaders = {};
                const headerLines = this.getAllResponseHeaders().split('\r\n');
                for (const line of headerLines) {
                    const idx = line.indexOf(':');
                    if (idx > 0) {
                        responseHeaders[line.substring(0, idx).trim()] = line.substring(idx + 1).trim();
                    }
                }

                sendToBackground('network', {
                    id: info.id,
                    phase: 'complete',
                    type: 'xhr',
                    status: this.status,
                    statusText: this.statusText,
                    responseHeaders: responseHeaders,
                    responseBody: responseBody,
                    duration: duration
                });
            });

            this.addEventListener('error', function() {
                const endTime = performance.now();
                const duration = Math.round(endTime - info.startTime);

                sendToBackground('network', {
                    id: info.id,
                    phase: 'error',
                    type: 'xhr',
                    error: 'Network error',
                    duration: duration
                });
            });

            this.addEventListener('abort', function() {
                const endTime = performance.now();
                const duration = Math.round(endTime - info.startTime);

                sendToBackground('network', {
                    id: info.id,
                    phase: 'abort',
                    type: 'xhr',
                    duration: duration
                });
            });

            this.addEventListener('timeout', function() {
                const endTime = performance.now();
                const duration = Math.round(endTime - info.startTime);

                sendToBackground('network', {
                    id: info.id,
                    phase: 'timeout',
                    type: 'xhr',
                    duration: duration
                });
            });
        }

        return originalXHRSend.apply(this, arguments);
    };

    // ============================================
    // Initialization
    // ============================================

    // Notify background that content script is loaded
    sendToBackground('init', {
        title: document.title || window.location.href,
        readyState: document.readyState
    });

    // Update title when it changes
    const observer = new MutationObserver(function(mutations) {
        for (const mutation of mutations) {
            if (mutation.type === 'childList' && mutation.target === document.head) {
                sendToBackground('titleChange', { title: document.title });
            }
        }
    });

    if (document.head) {
        observer.observe(document.head, { childList: true, subtree: true });
    } else {
        document.addEventListener('DOMContentLoaded', function() {
            if (document.head) {
                observer.observe(document.head, { childList: true, subtree: true });
            }
        });
    }

})();
