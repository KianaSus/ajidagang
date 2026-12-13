/**
 * HatiTiga Mobile Navigation System
 * mobile-nav.js — Shared logic for bottom nav, sticky header, and overflow panel
 * 
 * Usage:
 *   initMobileBottomNav({ items: [...], onSwitch: fn, overflowItems: [...] });
 *   updateMobileHeader({ title, breadcrumb, showBack, onBack });
 */

(function () {
    'use strict';

    // ── State ──
    let _bottomNavEl = null;
    let _headerEl = null;
    let _overflowPanelEl = null;
    let _overflowOverlayEl = null;
    let _currentActiveTab = null;
    let _config = {};

    /**
     * Initialize the mobile bottom navigation bar.
     * @param {Object} config
     * @param {Array} config.items — Array of { id, icon, label, onClick? }
     * @param {Function} config.onSwitch — Called with (tabId) when a tab is tapped
     * @param {Array} [config.overflowItems] — Items for the "Lainnya" overflow panel
     * @param {string} [config.defaultActive] — ID of the default active tab
     * @param {string} [config.containerId] — Custom container ID (default: 'mobile-bottom-nav')
     */
    window.initMobileBottomNav = function (config) {
        _config = config;

        // Don't render on desktop
        if (window.innerWidth >= 1024) return;

        // Build bottom nav
        _bottomNavEl = document.getElementById(config.containerId || 'mobile-bottom-nav');
        if (!_bottomNavEl) return;

        _bottomNavEl.innerHTML = '';
        _bottomNavEl.className = 'mobile-bottom-nav';

        config.items.forEach(function (item) {
            var btn = document.createElement('button');
            btn.className = 'mobile-bottom-nav-item' + (item.id === config.defaultActive ? ' active' : '');
            btn.setAttribute('data-tab', item.id);
            btn.setAttribute('aria-label', item.label);
            btn.innerHTML =
                '<i class="' + item.icon + '"></i>' +
                '<span>' + item.label + '</span>';

            btn.addEventListener('click', function () {
                if (item.id === '__overflow__') {
                    toggleOverflowPanel(true);
                } else {
                    setActiveBottomTab(item.id);
                    if (item.onClick) {
                        item.onClick();
                    } else if (config.onSwitch) {
                        config.onSwitch(item.id);
                    }
                    closeOverflowPanel();
                }
            });

            _bottomNavEl.appendChild(btn);
        });

        _currentActiveTab = config.defaultActive || (config.items[0] && config.items[0].id);

        // Build overflow panel if needed
        if (config.overflowItems && config.overflowItems.length > 0) {
            buildOverflowPanel(config.overflowItems, config.onSwitch);
        }
    };

    /**
     * Set the active tab in the bottom nav.
     */
    window.setActiveBottomTab = function (tabId) {
        if (!_bottomNavEl) return;
        _currentActiveTab = tabId;

        var items = _bottomNavEl.querySelectorAll('.mobile-bottom-nav-item');
        items.forEach(function (el) {
            if (el.getAttribute('data-tab') === tabId) {
                el.classList.add('active');
            } else {
                el.classList.remove('active');
            }
        });
    };

    /**
     * Initialize the mobile sticky header.
     * @param {Object} opts
     * @param {string} opts.title
     * @param {string} opts.breadcrumb
     * @param {boolean} opts.showBack
     * @param {Function} opts.onBack
     * @param {string} [opts.containerId] — Custom container ID (default: 'mobile-sticky-header')
     */
    window.initMobileHeader = function (opts) {
        _headerEl = document.getElementById(opts.containerId || 'mobile-sticky-header');
        if (!_headerEl) return;

        _headerEl.className = 'mobile-sticky-header';
        updateMobileHeaderContent(opts);
    };

    /**
     * Update the mobile sticky header content.
     */
    window.updateMobileHeader = function (opts) {
        if (!_headerEl) {
            _headerEl = document.getElementById((opts && opts.containerId) || 'mobile-sticky-header');
        }
        if (!_headerEl) return;
        updateMobileHeaderContent(opts);
    };

    function updateMobileHeaderContent(opts) {
        var backBtnHtml = '';
        if (opts.showBack) {
            backBtnHtml = '<button class="mobile-back-btn" id="mobile-back-btn" aria-label="Kembali">' +
                '<i class="fa-solid fa-arrow-left"></i></button>';
        }

        _headerEl.innerHTML =
            backBtnHtml +
            '<div class="mobile-header-content">' +
            (opts.breadcrumb ? '<div class="mobile-breadcrumb">' + opts.breadcrumb + '</div>' : '') +
            '<div class="mobile-page-title">' + (opts.title || '') + '</div>' +
            '</div>' +
            '<div class="mobile-header-actions">' +
            (opts.actionsHtml || '') +
            '</div>';

        // Attach back handler
        if (opts.showBack && opts.onBack) {
            var backBtn = _headerEl.querySelector('#mobile-back-btn');
            if (backBtn) {
                backBtn.addEventListener('click', opts.onBack);
            }
        }
    }

    /**
     * Build the overflow "Lainnya" bottom sheet panel.
     */
    function buildOverflowPanel(items, onSwitch) {
        // Overlay
        _overflowOverlayEl = document.createElement('div');
        _overflowOverlayEl.className = 'mobile-overflow-panel-overlay';
        _overflowOverlayEl.id = 'mobile-overflow-overlay';
        _overflowOverlayEl.addEventListener('click', function () {
            closeOverflowPanel();
        });
        document.body.appendChild(_overflowOverlayEl);

        // Panel
        _overflowPanelEl = document.createElement('div');
        _overflowPanelEl.className = 'mobile-overflow-panel';
        _overflowPanelEl.id = 'mobile-overflow-panel';

        var html = '<div class="mobile-overflow-panel-handle"></div>';
        html += '<div style="margin-bottom:8px;padding:0 4px;">' +
            '<span style="font-size:0.75rem;font-weight:800;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;">Menu Lainnya</span></div>';

        items.forEach(function (item) {
            html += '<button class="mobile-overflow-panel-item" data-tab="' + item.id + '">' +
                '<i class="' + item.icon + '" style="color:' + (item.iconColor || '#64748b') + '"></i>' +
                '<span>' + item.label + '</span></button>';
        });

        _overflowPanelEl.innerHTML = html;
        document.body.appendChild(_overflowPanelEl);

        // Attach click handlers
        _overflowPanelEl.querySelectorAll('.mobile-overflow-panel-item').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var tabId = btn.getAttribute('data-tab');
                var matchedItem = items.find(function (i) { return i.id === tabId; });
                if (matchedItem && matchedItem.onClick) {
                    matchedItem.onClick();
                } else if (onSwitch) {
                    onSwitch(tabId);
                }
                closeOverflowPanel();
                // Deactivate overflow tab highlight, show generic active
                setActiveBottomTab(tabId);
            });
        });
    }

    function toggleOverflowPanel(open) {
        if (open) {
            if (_overflowPanelEl) _overflowPanelEl.classList.add('open');
            if (_overflowOverlayEl) _overflowOverlayEl.classList.add('open');
            document.body.style.overflow = 'hidden';
        } else {
            closeOverflowPanel();
        }
    }

    function closeOverflowPanel() {
        if (_overflowPanelEl) _overflowPanelEl.classList.remove('open');
        if (_overflowOverlayEl) _overflowOverlayEl.classList.remove('open');
        document.body.style.overflow = '';
    }

    window.closeOverflowPanel = closeOverflowPanel;

    /**
     * Helper to sync mobile nav when desktop sidebar item is clicked.
     * Call this from the page's switchTab function.
     */
    window.syncMobileNavFromTab = function (tabId) {
        if (window.innerWidth >= 1024) return;

        // Check if tabId is a direct bottom nav item
        if (_bottomNavEl) {
            var directItem = _bottomNavEl.querySelector('[data-tab="' + tabId + '"]');
            if (directItem) {
                setActiveBottomTab(tabId);
            }
            // If it's an overflow item, don't highlight any bottom tab strongly
            // Just remove active from all except overflow
        }
    };

})();
