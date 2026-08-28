/**
 * BigQuery Release Notes Dashboard & Tweet Assistant
 * Pure Vanilla JavaScript Application
 */

(function () {
  'use strict';

  // App State
  const state = {
    data: null,
    items: [],
    categories: [],
    selectedIds: new Set(),
    activeCategory: 'all',
    searchQuery: '',
    selectMode: false,
    isRefreshing: false,
    
    // Modal State
    modalActive: false,
    activeItem: null,
    activeTemplate: 'announcement',
    activeHashtags: new Set(['#BigQuery', '#GoogleCloud', '#GCP']),
  };

  // Category Icons & Emojis Map
  const CATEGORY_META = {
    'Feature': { emoji: '🚀', iconClass: 'badge-feature', tweetPrefix: '🚀 New BigQuery Feature:' },
    'Security': { emoji: '🛡️', iconClass: 'badge-security', tweetPrefix: '🛡️ BigQuery Security Update:' },
    'Change': { emoji: '🔄', iconClass: 'badge-change', tweetPrefix: '🔄 BigQuery Change:' },
    'Announcement': { emoji: '📢', iconClass: 'badge-announcement', tweetPrefix: '📢 BigQuery Announcement:' },
    'Deprecated': { emoji: '⚠️', iconClass: 'badge-deprecated', tweetPrefix: '⚠️ BigQuery Deprecation Notice:' },
    'Issue': { emoji: '🛠️', iconClass: 'badge-issue', tweetPrefix: '🛠️ BigQuery Issue Fix:' },
    'General': { emoji: '⚡', iconClass: 'badge-general', tweetPrefix: '⚡ BigQuery Update:' }
  };

  // DOM Element References
  const DOM = {
    refreshBtn: document.getElementById('refreshBtn'),
    refreshSpinner: document.getElementById('refreshSpinner'),
    refreshBtnText: document.getElementById('refreshBtnText'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    feedStatusPill: document.getElementById('feedStatusPill'),
    feedStatusText: document.getElementById('feedStatusText'),
    searchInput: document.getElementById('searchInput'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    categoryPillsContainer: document.getElementById('categoryPillsContainer'),
    countAll: document.getElementById('countAll'),
    statsSummary: document.getElementById('statsSummary'),
    toggleSelectModeBtn: document.getElementById('toggleSelectModeBtn'),
    selectModeText: document.getElementById('selectModeText'),
    
    // States & Feed
    feedLoadingState: document.getElementById('feedLoadingState'),
    feedErrorState: document.getElementById('feedErrorState'),
    errorMessage: document.getElementById('errorMessage'),
    feedEmptyState: document.getElementById('feedEmptyState'),
    feedTimeline: document.getElementById('feedTimeline'),

    // Floating Dock
    floatingSelectionBar: document.getElementById('floatingSelectionBar'),
    selectedCountBadge: document.getElementById('selectedCountBadge'),
    selectedCountText: document.getElementById('selectedCountText'),
    tweetSelectedBtn: document.getElementById('tweetSelectedBtn'),
    copySelectedBtn: document.getElementById('copySelectedBtn'),
    clearSelectionBtn: document.getElementById('clearSelectionBtn'),

    // Modal
    tweetModal: document.getElementById('tweetModal'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    modalCategoryTag: document.getElementById('modalCategoryTag'),
    modalDateTag: document.getElementById('modalDateTag'),
    modalSourceSnippet: document.getElementById('modalSourceSnippet'),
    tweetTextArea: document.getElementById('tweetTextArea'),
    charCounter: document.getElementById('charCounter'),
    charProgressFill: document.getElementById('charProgressFill'),
    hashtagChips: document.getElementById('hashtagChips'),
    modalCopyBtn: document.getElementById('modalCopyBtn'),
    modalPostTweetBtn: document.getElementById('modalPostTweetBtn'),

    // Toasts
    toastContainer: document.getElementById('toastContainer'),
  };

  // Initialize
  function init() {
    initTheme();
    bindEvents();
    fetchFeed(false);
  }

  // Theme Management (Light / Dark)
  function initTheme() {
    const savedTheme = localStorage.getItem('bq_theme') || 
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    setTheme(savedTheme);
  }

  function setTheme(theme) {
    if (theme === 'dark') {
      document.body.classList.remove('theme-light');
      document.body.classList.add('theme-dark');
      localStorage.setItem('bq_theme', 'dark');
    } else {
      document.body.classList.remove('theme-dark');
      document.body.classList.add('theme-light');
      localStorage.setItem('bq_theme', 'light');
    }
  }

  function toggleTheme() {
    const isDark = document.body.classList.contains('theme-dark');
    setTheme(isDark ? 'light' : 'dark');
  }

  // Fetch Feed Data from Flask Backend
  async function fetchFeed(forceRefresh = false) {
    if (state.isRefreshing) return;
    state.isRefreshing = true;
    setLoadingState(true, forceRefresh);

    try {
      const url = forceRefresh ? '/api/feed?refresh=1' : '/api/feed';
      const response = await fetch(url);
      const resData = await response.json();

      if (!response.ok || resData.status !== 'success') {
        throw new Error(resData.message || 'Failed to retrieve release notes feed');
      }

      state.data = resData.data;
      
      // Flatten all items with parent date info
      state.items = [];
      state.categories = state.data.categories || [];

      state.data.entries.forEach(entry => {
        if (entry.items && entry.items.length > 0) {
          entry.items.forEach(item => {
            state.items.push({
              ...item,
              parentDate: entry.date,
              parentLink: entry.link,
              parentUpdated: entry.updated,
              entryId: entry.id
            });
          });
        }
      });

      renderCategoryPills();
      renderFeed();
      updateStatusDisplay(true);

      if (forceRefresh) {
        showToast('BigQuery release notes refreshed successfully!', 'success');
      }
    } catch (err) {
      console.error('Feed fetch error:', err);
      showErrorState(err.message);
      updateStatusDisplay(false);
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      state.isRefreshing = false;
      setLoadingState(false, forceRefresh);
    }
  }

  // Set Loading UI Indicator
  function setLoadingState(isLoading, isForced) {
    if (isLoading) {
      DOM.refreshSpinner.classList.add('spinning');
      DOM.refreshBtn.disabled = true;
      DOM.refreshBtnText.textContent = isForced ? 'Fetching Live...' : 'Loading Feed...';
      if (!state.data) {
        DOM.feedLoadingState.style.display = 'block';
        DOM.feedTimeline.style.display = 'none';
        DOM.feedErrorState.style.display = 'none';
        DOM.feedEmptyState.style.display = 'none';
      }
    } else {
      DOM.refreshSpinner.classList.remove('spinning');
      DOM.refreshBtn.disabled = false;
      DOM.refreshBtnText.textContent = 'Refresh Feed';
      DOM.feedLoadingState.style.display = 'none';
    }
  }

  // Error State Display
  function showErrorState(msg) {
    if (!state.data) {
      DOM.feedLoadingState.style.display = 'none';
      DOM.feedTimeline.style.display = 'none';
      DOM.feedEmptyState.style.display = 'none';
      DOM.feedErrorState.style.display = 'block';
      DOM.errorMessage.textContent = msg || 'Could not connect to BigQuery feed.';
    }
  }

  // Update Status Pill in Header
  function updateStatusDisplay(isOnline) {
    if (isOnline && state.data) {
      DOM.feedStatusText.textContent = `${state.items.length} updates (${state.data.total_entries} releases)`;
      DOM.feedStatusPill.style.display = 'inline-flex';
    } else {
      DOM.feedStatusText.textContent = 'Connection Error';
    }
  }

  // Render Filter Pills with Counts
  function renderCategoryPills() {
    DOM.countAll.textContent = state.items.length;

    // Remove old dynamic pills
    const oldPills = DOM.categoryPillsContainer.querySelectorAll('.dynamic-pill');
    oldPills.forEach(p => p.remove());

    state.categories.forEach(cat => {
      const count = state.items.filter(item => item.category.toLowerCase() === cat.toLowerCase()).length;
      if (count === 0) return;

      const meta = CATEGORY_META[cat] || CATEGORY_META['General'];
      const pillBtn = document.createElement('button');
      pillBtn.className = `filter-pill dynamic-pill ${state.activeCategory.toLowerCase() === cat.toLowerCase() ? 'active' : ''}`;
      pillBtn.dataset.category = cat;
      pillBtn.innerHTML = `
        <span>${meta.emoji} ${cat}</span>
        <span class="pill-count">${count}</span>
      `;
      pillBtn.addEventListener('click', () => {
        setCategoryFilter(cat);
      });
      DOM.categoryPillsContainer.appendChild(pillBtn);
    });

    // Update active class on "All"
    const allPill = DOM.categoryPillsContainer.querySelector('[data-category="all"]');
    if (allPill) {
      if (state.activeCategory === 'all') {
        allPill.classList.add('active');
      } else {
        allPill.classList.remove('active');
      }
    }
  }

  function setCategoryFilter(category) {
    state.activeCategory = category;
    
    // Update active class on all pills
    const pills = DOM.categoryPillsContainer.querySelectorAll('.filter-pill');
    pills.forEach(p => {
      if (p.dataset.category.toLowerCase() === category.toLowerCase()) {
        p.classList.add('active');
      } else {
        p.classList.remove('active');
      }
    });

    renderFeed();
  }

  // Main Feed Rendering Logic
  function renderFeed() {
    if (!state.data || !state.data.entries) return;

    const query = state.searchQuery.trim().toLowerCase();
    const queryTokens = query.split(/\s+/).filter(Boolean);

    // Filter items
    const filteredItems = state.items.filter(item => {
      // Category Match
      if (state.activeCategory !== 'all') {
        if (item.category.toLowerCase() !== state.activeCategory.toLowerCase()) {
          return false;
        }
      }

      // Query Search Match (all tokens must match somewhere in text, category, or date)
      if (queryTokens.length > 0) {
        const fullContent = `${item.date} ${item.category} ${item.text}`.toLowerCase();
        const matchesAll = queryTokens.every(token => fullContent.includes(token));
        if (!matchesAll) return false;
      }

      return true;
    });

    // Update stats summary text
    DOM.statsSummary.textContent = `Showing ${filteredItems.length} of ${state.items.length} updates`;

    if (filteredItems.length === 0) {
      DOM.feedTimeline.style.display = 'none';
      DOM.feedEmptyState.style.display = 'block';
      return;
    }

    DOM.feedEmptyState.style.display = 'none';
    DOM.feedTimeline.style.display = 'flex';
    DOM.feedTimeline.innerHTML = '';

    // Group filtered items by date
    const dateGroups = {};
    filteredItems.forEach(item => {
      if (!dateGroups[item.parentDate]) {
        dateGroups[item.parentDate] = {
          date: item.parentDate,
          link: item.parentLink,
          items: []
        };
      }
      dateGroups[item.parentDate].items.push(item);
    });

    // Render each date group
    Object.values(dateGroups).forEach(group => {
      const groupEl = document.createElement('article');
      groupEl.className = 'date-group';

      const headerEl = document.createElement('div');
      headerEl.className = 'date-header';
      headerEl.innerHTML = `
        <div class="date-title-row date-title-group">
          <svg class="icon date-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <h2 class="date-heading">${escapeHtml(group.date)}</h2>
        </div>
        <a href="${escapeHtml(group.link)}" target="_blank" rel="noopener noreferrer" class="date-link" title="Open official documentation section">
          Official Docs
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
        </a>
      `;

      const gridEl = document.createElement('div');
      gridEl.className = 'updates-grid';

      group.items.forEach(item => {
        const isSelected = state.selectedIds.has(item.id);
        const meta = CATEGORY_META[item.category] || CATEGORY_META['General'];
        
        const cardEl = document.createElement('div');
        cardEl.className = `update-card ${isSelected ? 'selected' : ''}`;
        cardEl.dataset.id = item.id;

        cardEl.innerHTML = `
          <div class="card-header-row">
            <div class="card-meta-left">
              <input type="checkbox" class="card-select-checkbox" data-id="${item.id}" ${isSelected ? 'checked' : ''} aria-label="Select this update">
              <span class="category-badge ${meta.iconClass}">
                <span>${meta.emoji}</span>
                <span>${escapeHtml(item.category)}</span>
              </span>
            </div>
            <button class="btn btn-card-tweet js-card-tweet-btn" data-id="${item.id}" title="Compose and post tweet on X">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
              Tweet
            </button>
          </div>

          <div class="card-content">
            ${item.html}
          </div>

          <div class="card-actions-row">
            <div class="action-buttons-group">
              <button class="btn btn-outline btn-sm js-copy-item-btn" data-id="${item.id}" title="Copy plain text summary">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                Copy Text
              </button>
              <button class="btn btn-ghost btn-sm js-quick-tweet-btn" data-id="${item.id}" title="Quick launch tweet in new tab">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                Quick Tweet
              </button>
            </div>
            <a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="inline-link" style="font-size: 0.78rem;">
              Docs Anchor &rarr;
            </a>
          </div>
        `;

        gridEl.appendChild(cardEl);
      });

      groupEl.appendChild(headerEl);
      groupEl.appendChild(gridEl);
      DOM.feedTimeline.appendChild(groupEl);
    });

    updateSelectionBar();
  }

  // Multi-Selection Logic
  function toggleItemSelection(id, forcedState) {
    if (forcedState !== undefined) {
      if (forcedState) state.selectedIds.add(id);
      else state.selectedIds.delete(id);
    } else {
      if (state.selectedIds.has(id)) {
        state.selectedIds.delete(id);
      } else {
        state.selectedIds.add(id);
      }
    }

    // Update card styling directly without re-rendering whole feed for high performance
    const card = document.querySelector(`.update-card[data-id="${id}"]`);
    if (card) {
      const checkbox = card.querySelector('.card-select-checkbox');
      const isSelected = state.selectedIds.has(id);
      if (isSelected) {
        card.classList.add('selected');
        if (checkbox) checkbox.checked = true;
      } else {
        card.classList.remove('selected');
        if (checkbox) checkbox.checked = false;
      }
    }

    updateSelectionBar();
  }

  function updateSelectionBar() {
    const count = state.selectedIds.size;
    DOM.selectedCountBadge.textContent = count;
    DOM.selectedCountText.textContent = count === 1 ? 'update selected' : 'updates selected';

    if (count > 0) {
      DOM.floatingSelectionBar.classList.add('visible');
      DOM.floatingSelectionBar.setAttribute('aria-hidden', 'false');
    } else {
      DOM.floatingSelectionBar.classList.remove('visible');
      DOM.floatingSelectionBar.setAttribute('aria-hidden', 'true');
    }
  }

  function clearAllSelections() {
    state.selectedIds.clear();
    document.querySelectorAll('.update-card.selected').forEach(c => c.classList.remove('selected'));
    document.querySelectorAll('.card-select-checkbox:checked').forEach(cb => cb.checked = false);
    updateSelectionBar();
    showToast('Selection cleared', 'info');
  }

  // Tweet Generation & Composer Modal
  function openTweetComposer(itemOrItems) {
    let targetItem;

    if (Array.isArray(itemOrItems)) {
      if (itemOrItems.length === 1) {
        targetItem = itemOrItems[0];
      } else {
        // Combined multi-item synthesis
        targetItem = {
          id: 'multi_selection',
          category: 'Multiple Updates',
          date: itemOrItems[0].date,
          link: itemOrItems[0].link,
          summary: `${itemOrItems.length} new BigQuery updates (${itemOrItems.map(i => i.category).slice(0, 3).join(', ')})`,
          text: itemOrItems.map(i => `• [${i.category}] ${i.summary || i.text.slice(0, 80)}`).join('\n'),
          isMulti: true,
          multiItems: itemOrItems
        };
      }
    } else {
      targetItem = itemOrItems;
    }

    state.activeItem = targetItem;
    state.modalActive = true;

    // Fill preview box
    const meta = CATEGORY_META[targetItem.category] || CATEGORY_META['General'];
    DOM.modalCategoryTag.textContent = `${meta.emoji} ${targetItem.category}`;
    DOM.modalDateTag.textContent = targetItem.date;
    DOM.modalSourceSnippet.textContent = targetItem.summary || targetItem.text;

    // Generate initial tweet draft
    updateTweetDraft();

    // Show modal
    DOM.tweetModal.classList.add('active');
    DOM.tweetModal.setAttribute('aria-hidden', 'false');
    DOM.tweetTextArea.focus();
  }

  function closeTweetComposer() {
    state.modalActive = false;
    DOM.tweetModal.classList.remove('active');
    DOM.tweetModal.setAttribute('aria-hidden', 'true');
  }

  // Generate Tweet Text Based on Template & Options
  function buildTweetText(item, templateStyle, hashtagsSet) {
    if (!item) return '';

    const tags = Array.from(hashtagsSet).join(' ');
    const link = item.link || 'https://cloud.google.com/bigquery/docs/release-notes';
    const cat = item.category || 'Feature';
    const meta = CATEGORY_META[cat] || CATEGORY_META['General'];

    if (item.isMulti) {
      const header = `🚀 ${item.multiItems.length} New BigQuery Updates (${item.date}):\n\n`;
      const bullets = item.multiItems.slice(0, 3).map(i => {
        const iMeta = CATEGORY_META[i.category] || CATEGORY_META['General'];
        const line = `${iMeta.emoji} ${i.summary || i.text}`;
        return line.length > 70 ? line.slice(0, 67) + '...' : line;
      }).join('\n');
      return `${header}${bullets}\n\n🔗 ${link}\n${tags}`;
    }

    const cleanText = item.text || item.summary || '';
    
    if (templateStyle === 'concise') {
      // Short & Punchy
      let headline = item.summary || cleanText;
      if (headline.length > 130) {
        headline = headline.slice(0, 127) + '...';
      }
      return `${meta.emoji} ${headline}\n\n🔗 ${link}\n${tags}`;
    }

    if (templateStyle === 'detailed') {
      // In-Depth
      let bodyText = cleanText;
      if (bodyText.length > 160) {
        bodyText = bodyText.slice(0, 157) + '...';
      }
      return `📊 Google Cloud #BigQuery Update [${cat} - ${item.date}]\n\n${bodyText}\n\n🔗 Read documentation: ${link}\n${tags}`;
    }

    // Default: Announcement Style
    let summaryText = item.summary || cleanText;
    if (summaryText.length > 140) {
      summaryText = summaryText.slice(0, 137) + '...';
    }
    return `${meta.tweetPrefix}\n${summaryText}\n\n🔗 ${link}\n${tags}`;
  }

  function updateTweetDraft() {
    if (!state.activeItem) return;
    const text = buildTweetText(state.activeItem, state.activeTemplate, state.activeHashtags);
    DOM.tweetTextArea.value = text;
    updateCharCounter();
  }

  function updateCharCounter() {
    const text = DOM.tweetTextArea.value;
    const len = text.length;
    const maxLen = 280;
    const pct = Math.min(100, Math.round((len / maxLen) * 100));

    DOM.charCounter.textContent = `${len} / ${maxLen}`;
    DOM.charProgressFill.style.width = `${pct}%`;

    DOM.charCounter.classList.remove('warning', 'error');
    DOM.charProgressFill.classList.remove('warning', 'error');

    if (len > maxLen) {
      DOM.charCounter.classList.add('error');
      DOM.charProgressFill.classList.add('error');
    } else if (len >= 240) {
      DOM.charCounter.classList.add('warning');
      DOM.charProgressFill.classList.add('warning');
    }
  }

  // Direct Twitter Intent Launch
  function launchTwitterIntent(text) {
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    const win = window.open(intentUrl, '_blank', 'noopener,noreferrer');
    if (win) {
      showToast('Opening tweet composer on X...', 'success');
    } else {
      window.location.href = intentUrl;
    }
  }

  // Quick Direct Tweet without opening modal
  function quickTweetItem(item) {
    const defaultText = buildTweetText(item, 'announcement', state.activeHashtags);
    launchTwitterIntent(defaultText);
  }

  // Toast Notification System
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconSvg = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="16" x2="12" y2="12"/>
        <line x1="12" y1="8" x2="12.01" y2="8"/>
      </svg>
    `;

    if (type === 'success') {
      iconSvg = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
      `;
    } else if (type === 'error') {
      iconSvg = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="15" y1="9" x2="9" y2="15"/>
          <line x1="9" y1="9" x2="15" y2="15"/>
        </svg>
      `;
    }

    toast.innerHTML = `${iconSvg}<span>${escapeHtml(message)}</span>`;
    DOM.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      setTimeout(() => toast.remove(), 200);
    }, 3200);
  }

  // Helper: Copy Text to Clipboard
  async function copyToClipboard(text, successMsg = 'Copied to clipboard!') {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-999999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      showToast(successMsg, 'success');
    } catch (err) {
      console.error('Clipboard copy failed:', err);
      showToast('Could not copy to clipboard', 'error');
    }
  }

  // Helper: Escape HTML
  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  // Event Listeners Registration
  function bindEvents() {
    // Refresh Feed Button
    DOM.refreshBtn.addEventListener('click', () => fetchFeed(true));

    // Theme Toggle
    DOM.themeToggleBtn.addEventListener('click', toggleTheme);

    // Search Input Real-time Filtering
    DOM.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      DOM.searchClearBtn.style.display = state.searchQuery ? 'flex' : 'none';
      renderFeed();
    });

    DOM.searchClearBtn.addEventListener('click', () => {
      DOM.searchInput.value = '';
      state.searchQuery = '';
      DOM.searchClearBtn.style.display = 'none';
      DOM.searchInput.focus();
      renderFeed();
    });

    // All Category Pill
    const allPill = DOM.categoryPillsContainer.querySelector('[data-category="all"]');
    if (allPill) {
      allPill.addEventListener('click', () => setCategoryFilter('all'));
    }

    // Toggle Select Mode Button
    DOM.toggleSelectModeBtn.addEventListener('click', () => {
      state.selectMode = !state.selectMode;
      DOM.toggleSelectModeBtn.classList.toggle('active', state.selectMode);
      DOM.selectModeText.textContent = state.selectMode ? 'Done Selecting' : 'Select Mode';
      if (!state.selectMode && state.selectedIds.size === 0) {
        DOM.floatingSelectionBar.classList.remove('visible');
      }
    });

    // Clear Selection Button
    DOM.clearSelectionBtn.addEventListener('click', clearAllSelections);

    // Tweet Selected Button
    DOM.tweetSelectedBtn.addEventListener('click', () => {
      const selectedItems = state.items.filter(i => state.selectedIds.has(i.id));
      if (selectedItems.length === 0) {
        showToast('Please select at least one update to tweet.', 'error');
        return;
      }
      openTweetComposer(selectedItems);
    });

    // Copy Summary Selected Button
    DOM.copySelectedBtn.addEventListener('click', () => {
      const selectedItems = state.items.filter(i => state.selectedIds.has(i.id));
      if (selectedItems.length === 0) return;
      const textSummary = selectedItems.map(i => `[${i.date}] (${i.category}): ${i.text}\n${i.link}`).join('\n\n');
      copyToClipboard(textSummary, `Copied ${selectedItems.length} updates summary!`);
    });

    // Delegated Clicks on Feed Timeline (for cards, checkboxes, tweet buttons)
    DOM.feedTimeline.addEventListener('click', (e) => {
      // Checkbox Click
      const checkbox = e.target.closest('.card-select-checkbox');
      if (checkbox) {
        const id = checkbox.dataset.id;
        toggleItemSelection(id, checkbox.checked);
        return;
      }

      // Card Tweet Button Click
      const tweetBtn = e.target.closest('.js-card-tweet-btn');
      if (tweetBtn) {
        const id = tweetBtn.dataset.id;
        const item = state.items.find(i => i.id === id);
        if (item) openTweetComposer(item);
        return;
      }

      // Quick Tweet Button Click
      const quickTweetBtn = e.target.closest('.js-quick-tweet-btn');
      if (quickTweetBtn) {
        const id = quickTweetBtn.dataset.id;
        const item = state.items.find(i => i.id === id);
        if (item) quickTweetItem(item);
        return;
      }

      // Copy Item Text Button Click
      const copyBtn = e.target.closest('.js-copy-item-btn');
      if (copyBtn) {
        const id = copyBtn.dataset.id;
        const item = state.items.find(i => i.id === id);
        if (item) {
          copyToClipboard(`BigQuery [${item.category}] (${item.date}): ${item.text}\n${item.link}`, 'Update text copied!');
        }
        return;
      }
    });

    // Modal Events
    DOM.modalCloseBtn.addEventListener('click', closeTweetComposer);
    DOM.tweetModal.addEventListener('click', (e) => {
      if (e.target === DOM.tweetModal) closeTweetComposer();
    });

    // Template Style Chips
    document.querySelectorAll('.template-chip').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.template-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeTemplate = btn.dataset.style;
        updateTweetDraft();
      });
    });

    // Hashtag Chips Toggle
    DOM.hashtagChips.addEventListener('click', (e) => {
      const tagChip = e.target.closest('.tag-chip');
      if (!tagChip) return;
      const tag = tagChip.dataset.tag;
      if (state.activeHashtags.has(tag)) {
        state.activeHashtags.delete(tag);
        tagChip.classList.remove('active');
      } else {
        state.activeHashtags.add(tag);
        tagChip.classList.add('active');
      }
      updateTweetDraft();
    });

    // Tweet Textarea Input Event
    DOM.tweetTextArea.addEventListener('input', updateCharCounter);

    // Modal Copy Tweet Button
    DOM.modalCopyBtn.addEventListener('click', () => {
      const text = DOM.tweetTextArea.value;
      copyToClipboard(text, 'Tweet copied to clipboard!');
    });

    // Modal Post Tweet Button
    DOM.modalPostTweetBtn.addEventListener('click', () => {
      const text = DOM.tweetTextArea.value.trim();
      if (!text) {
        showToast('Tweet content cannot be empty', 'error');
        return;
      }
      launchTwitterIntent(text);
      closeTweetComposer();
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // Close Modal on Escape
      if (e.key === 'Escape') {
        if (state.modalActive) {
          closeTweetComposer();
          return;
        }
        if (state.searchQuery) {
          DOM.searchInput.value = '';
          state.searchQuery = '';
          DOM.searchClearBtn.style.display = 'none';
          renderFeed();
          return;
        }
      }

      // Cmd/Ctrl + Enter in Modal to Tweet
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (state.modalActive) {
          e.preventDefault();
          DOM.modalPostTweetBtn.click();
          return;
        }
      }

      // Ignore single key shortcuts when typing in inputs/textareas
      const isInput = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if (isInput) return;

      // 'R' or 'r' to Refresh
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        fetchFeed(true);
      }

      // '/' to Focus Search
      if (e.key === '/') {
        e.preventDefault();
        DOM.searchInput.focus();
      }
    });
  }

  // Public reset method for empty state
  window.app = {
    fetchFeed,
    resetFilters: () => {
      state.searchQuery = '';
      DOM.searchInput.value = '';
      DOM.searchClearBtn.style.display = 'none';
      setCategoryFilter('all');
    }
  };

  // Launch on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
