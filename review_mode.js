(function () {
  'use strict';

  // Single master flag: set window.JW_REVIEW_MODE_ENABLED = false before launch
  // (or remove the <script src="review_mode.js"></script> tag completely).
  if (window.JW_REVIEW_MODE_ENABLED === false) return;

  var STORAGE_KEY = 'jw_review_notes_v2';
  var PREFIX = 'jw-rm-';
  if (document.getElementById(PREFIX + 'root')) return;

  function loadNotes() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveNotes(notes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      // Ignore storage quota or private-mode errors
    }
  }

  function getContext() {
    var ctx = {};
    if (typeof window.JW_REVIEW_CONTEXT === 'function') {
      try {
        ctx = window.JW_REVIEW_CONTEXT() || {};
      } catch (e) {
        ctx = {};
      }
    } else if (window.JW_REVIEW_CONTEXT && typeof window.JW_REVIEW_CONTEXT === 'object') {
      ctx = window.JW_REVIEW_CONTEXT;
    }

    var theme = ctx.theme;
    if (!theme) {
      var b = document.body;
      var cls = (b && b.className ? b.className : '').toLowerCase();
      var attr = (document.documentElement.getAttribute('data-theme') || '').toLowerCase();
      theme = (cls.indexOf('dark') !== -1 || cls.indexOf('night') !== -1 || attr === 'dark' || attr === 'night')
        ? 'Night'
        : 'Day';
    }

    return {
      app: String(ctx.app || document.title || 'App').trim(),
      screen: String(ctx.screen || 'Main Screen').trim(),
      locationId: String(ctx.locationId || ctx.location || 'Screen 1').trim(),
      theme: String(theme).trim()
    };
  }

  function formatNotes(notes) {
    return notes.map(function (n) {
      return [
        n.app || 'App',
        n.screen || 'Main Screen',
        n.locationId || 'Screen 1',
        n.theme || 'Day',
        String(n.comment || '').replace(/\s+/g, ' ').trim()
      ].join(' | ');
    }).join('\n');
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        done(true);
      }).catch(function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(!!ok);
    } catch (e) {
      done(false);
    }
  }

  var style = document.createElement('style');
  style.id = PREFIX + 'styles';
  style.textContent = [
    '#' + PREFIX + 'root {',
    '  position: fixed;',
    '  inset: 0;',
    '  pointer-events: none;',
    '  z-index: 2147483000;',
    '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
    '}',
    '#' + PREFIX + 'fab {',
    '  position: fixed;',
    '  right: 12px;',
    '  bottom: max(14px, env(safe-area-inset-bottom));',
    '  pointer-events: auto;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 6px;',
    '  padding: 9px 13px;',
    '  border-radius: 999px;',
    '  border: 1px solid #92400e;',
    '  background: #f59e0b;',
    '  color: #111827;',
    '  font-size: 13px;',
    '  font-weight: 700;',
    '  line-height: 1;',
    '  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);',
    '  cursor: pointer;',
    '  -webkit-tap-highlight-color: transparent;',
    '}',
    '#' + PREFIX + 'badge {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  min-width: 18px;',
    '  height: 18px;',
    '  padding: 0 5px;',
    '  border-radius: 999px;',
    '  background: #111827;',
    '  color: #fef3c7;',
    '  font-size: 11px;',
    '  font-weight: 700;',
    '}',
    '#' + PREFIX + 'panel {',
    '  position: fixed;',
    '  left: 10px;',
    '  right: 10px;',
    '  bottom: max(10px, env(safe-area-inset-bottom));',
    '  margin: 0 auto;',
    '  max-width: 460px;',
    '  max-height: 44vh;',
    '  pointer-events: auto;',
    '  display: none;',
    '  flex-direction: column;',
    '  background: #ffffff;',
    '  color: #111827;',
    '  border: 1px solid #d1d5db;',
    '  border-radius: 14px;',
    '  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);',
    '  overflow: hidden;',
    '}',
    '#' + PREFIX + 'panel.open { display: flex; }',
    '.' + PREFIX + 'dragbar {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  padding: 6px 10px;',
    '  background: #f3f4f6;',
    '  border-bottom: 1px solid #d1d5db;',
    '  cursor: grab;',
    '  touch-action: none;',
    '  user-select: none;',
    '  -webkit-user-select: none;',
    '  flex: 0 0 auto;',
    '}',
    '.' + PREFIX + 'dragbar:active { cursor: grabbing; }',
    '.' + PREFIX + 'grip {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 6px;',
    '  font-size: 11px;',
    '  font-weight: 700;',
    '  color: #4b5563;',
    '  letter-spacing: 0.02em;',
    '}',
    '.' + PREFIX + 'grip-pill {',
    '  width: 24px;',
    '  height: 4px;',
    '  border-radius: 999px;',
    '  background: #9ca3af;',
    '  display: inline-block;',
    '}',
    '.' + PREFIX + 'close {',
    '  border: none;',
    '  background: #e5e7eb;',
    '  color: #111827;',
    '  border-radius: 6px;',
    '  padding: 4px 9px;',
    '  font-size: 12px;',
    '  font-weight: 700;',
    '  cursor: pointer;',
    '}',
    '.' + PREFIX + 'body {',
    '  padding: 8px 10px 9px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 6px;',
    '  overflow-y: auto;',
    '}',
    '.' + PREFIX + 'context {',
    '  font-size: 11px;',
    '  font-weight: 600;',
    '  color: #374151;',
    '  background: #fef3c7;',
    '  border: 1px solid #fcd34d;',
    '  border-radius: 7px;',
    '  padding: 4px 8px;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.' + PREFIX + 'textarea {',
    '  width: 100%;',
    '  box-sizing: border-box;',
    '  min-height: 58px;',
    '  max-height: 92px;',
    '  resize: vertical;',
    '  border: 1px solid #9ca3af;',
    '  border-radius: 8px;',
    '  padding: 7px 9px;',
    '  font-size: 16px;',
    '  line-height: 1.35;',
    '  color: #111827;',
    '  background: #ffffff;',
    '  -webkit-user-select: text;',
    '  user-select: text;',
    '}',
    '.' + PREFIX + 'textarea:focus {',
    '  outline: 2px solid #f59e0b;',
    '  border-color: #d97706;',
    '}',
    '.' + PREFIX + 'row {',
    '  display: flex;',
    '  gap: 6px;',
    '  flex-wrap: nowrap;',
    '}',
    '.' + PREFIX + 'btn {',
    '  flex: 1 1 0;',
    '  border: none;',
    '  border-radius: 8px;',
    '  padding: 8px 6px;',
    '  font: 700 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '}',
    '.' + PREFIX + 'btn-primary { background: #1d4ed8; color: #ffffff; }',
    '.' + PREFIX + 'btn-amber { background: #f59e0b; color: #111827; }',
    '.' + PREFIX + 'btn-neutral { background: #e5e7eb; color: #111827; }',
    '.' + PREFIX + 'btn-danger { background: #fee2e2; color: #991b1b; }',
    '.' + PREFIX + 'status {',
    '  font-size: 11px;',
    '  color: #065f46;',
    '  min-height: 14px;',
    '  font-weight: 600;',
    '}',
    '.' + PREFIX + 'list-wrap {',
    '  display: none;',
    '  border-top: 1px solid #e5e7eb;',
    '  padding-top: 6px;',
    '  max-height: 140px;',
    '  overflow-y: auto;',
    '}',
    '.' + PREFIX + 'list-wrap.open { display: block; }',
    '.' + PREFIX + 'list {',
    '  list-style: none;',
    '  margin: 0;',
    '  padding: 0;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 4px;',
    '}',
    '.' + PREFIX + 'group-head {',
    '  font-size: 11px;',
    '  font-weight: 700;',
    '  color: #6b7280;',
    '  padding: 2px 2px 0;',
    '}',
    '.' + PREFIX + 'item {',
    '  font-size: 11px;',
    '  line-height: 1.35;',
    '  color: #1f2937;',
    '  background: #f9fafb;',
    '  border: 1px solid #e5e7eb;',
    '  border-radius: 6px;',
    '  padding: 5px 7px;',
    '  word-break: break-word;',
    '}'
  ].join('\n');
  document.head.appendChild(style);

  var root = document.createElement('div');
  root.id = PREFIX + 'root';

  var fab = document.createElement('button');
  fab.id = PREFIX + 'fab';
  fab.type = 'button';
  fab.innerHTML = '<span>Notes</span><span id="' + PREFIX + 'badge">0</span>';

  var panel = document.createElement('div');
  panel.id = PREFIX + 'panel';
  panel.innerHTML = [
    '<div class="' + PREFIX + 'dragbar" id="' + PREFIX + 'dragbar">',
    '  <span class="' + PREFIX + 'grip"><span class="' + PREFIX + 'grip-pill"></span><span>Drag to move</span></span>',
    '  <button type="button" class="' + PREFIX + 'close" id="' + PREFIX + 'close">Close</button>',
    '</div>',
    '<div class="' + PREFIX + 'body">',
    '  <div class="' + PREFIX + 'context" id="' + PREFIX + 'context"></div>',
    '  <textarea class="' + PREFIX + 'textarea" id="' + PREFIX + 'text" placeholder="Input note: type or tap the iPhone keyboard mic..."></textarea>',
    '  <div class="' + PREFIX + 'row">',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-primary" id="' + PREFIX + 'save">Save</button>',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-amber" id="' + PREFIX + 'copy-all">Copy Page / All</button>',
    '  </div>',
    '  <div class="' + PREFIX + 'row">',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-neutral" id="' + PREFIX + 'toggle-list">Notes (0)</button>',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-danger" id="' + PREFIX + 'clear-all">Clear All</button>',
    '  </div>',
    '  <div class="' + PREFIX + 'status" id="' + PREFIX + 'status"></div>',
    '  <div class="' + PREFIX + 'list-wrap" id="' + PREFIX + 'list-wrap">',
    '    <ul class="' + PREFIX + 'list" id="' + PREFIX + 'list"></ul>',
    '  </div>',
    '</div>'
  ].join('\n');

  root.appendChild(fab);
  root.appendChild(panel);

  function mount() {
    document.body.appendChild(root);

    var badge = document.getElementById(PREFIX + 'badge');
    var dragbar = document.getElementById(PREFIX + 'dragbar');
    var closeBtn = document.getElementById(PREFIX + 'close');
    var contextEl = document.getElementById(PREFIX + 'context');
    var textArea = document.getElementById(PREFIX + 'text');
    var saveBtn = document.getElementById(PREFIX + 'save');
    var copyAllBtn = document.getElementById(PREFIX + 'copy-all');
    var toggleListBtn = document.getElementById(PREFIX + 'toggle-list');
    var clearAllBtn = document.getElementById(PREFIX + 'clear-all');
    var statusEl = document.getElementById(PREFIX + 'status');
    var listWrap = document.getElementById(PREFIX + 'list-wrap');
    var listEl = document.getElementById(PREFIX + 'list');

    var savedTopPx = null;

    function setStatus(msg) {
      statusEl.textContent = msg;
    }

    function clampTop(topPx) {
      var viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      var rect = panel.getBoundingClientRect();
      var minTop = 8;
      var maxTop = Math.max(minTop, viewH - rect.height - 8);
      return Math.min(maxTop, Math.max(minTop, topPx));
    }

    function keepAboveKeyboard() {
      if (!panel.classList.contains('open')) return;
      if (window.visualViewport) {
        var vv = window.visualViewport;
        var keyboardOffset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        if (keyboardOffset > 60) {
          // Sit cleanly just above the iPhone keyboard while keeping top area clear
          panel.style.top = 'auto';
          panel.style.bottom = (keyboardOffset + 8) + 'px';
          panel.style.maxHeight = Math.max(150, vv.height - 16) + 'px';
          return;
        }
      }
      panel.style.maxHeight = '44vh';
      if (savedTopPx !== null) {
        panel.style.bottom = 'auto';
        panel.style.top = clampTop(savedTopPx) + 'px';
      } else {
        panel.style.top = 'auto';
        panel.style.bottom = 'max(10px, env(safe-area-inset-bottom))';
      }
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', keepAboveKeyboard);
      window.visualViewport.addEventListener('scroll', keepAboveKeyboard);
    }
    textArea.addEventListener('focus', function () {
      setTimeout(keepAboveKeyboard, 250);
    });
    textArea.addEventListener('blur', function () {
      setTimeout(keepAboveKeyboard, 150);
    });

    // Touch and mouse vertical dragging
    var dragging = false;
    var startY = 0;
    var startTop = 0;

    function startDrag(clientY) {
      var rect = panel.getBoundingClientRect();
      dragging = true;
      startY = clientY;
      startTop = rect.top;
      panel.style.bottom = 'auto';
      panel.style.top = startTop + 'px';
    }

    function moveDrag(clientY) {
      if (!dragging) return;
      var nextTop = clampTop(startTop + (clientY - startY));
      panel.style.top = nextTop + 'px';
      savedTopPx = nextTop;
    }

    function endDrag() {
      dragging = false;
    }

    dragbar.addEventListener('touchstart', function (e) {
      if (e.target === closeBtn) return;
      if (e.touches && e.touches.length) {
        startDrag(e.touches[0].clientY);
      }
    }, { passive: true });

    dragbar.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      if (e.touches && e.touches.length) {
        e.preventDefault();
        moveDrag(e.touches[0].clientY);
      }
    }, { passive: false });

    dragbar.addEventListener('touchend', endDrag);
    dragbar.addEventListener('touchcancel', endDrag);

    dragbar.addEventListener('mousedown', function (e) {
      if (e.target === closeBtn) return;
      startDrag(e.clientY);
    });
    window.addEventListener('mousemove', function (e) {
      if (dragging) moveDrag(e.clientY);
    });
    window.addEventListener('mouseup', endDrag);

    function renderList() {
      var notes = loadNotes();
      badge.textContent = String(notes.length);
      toggleListBtn.textContent = 'Notes (' + notes.length + ')';
      listEl.innerHTML = '';

      if (!notes.length) {
        var empty = document.createElement('li');
        empty.className = PREFIX + 'item';
        empty.textContent = 'No notes saved yet.';
        listEl.appendChild(empty);
        return;
      }

      var groups = {};
      var order = [];
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        if (!groups[n.screen]) {
          groups[n.screen] = [];
          order.push(n.screen);
        }
        groups[n.screen].push(n);
      }

      for (var g = 0; g < order.length; g++) {
        var sName = order[g];
        var head = document.createElement('li');
        head.className = PREFIX + 'group-head';
        head.textContent = sName;
        listEl.appendChild(head);

        var items = groups[sName];
        for (var j = 0; j < items.length; j++) {
          var item = items[j];
          var li = document.createElement('li');
          li.className = PREFIX + 'item';
          li.textContent = [
            item.app,
            item.screen,
            item.locationId,
            item.theme,
            item.comment
          ].join(' | ');
          listEl.appendChild(li);
        }
      }
    }

    function openPanel() {
      var currentCtx = getContext();
      contextEl.textContent = [
        currentCtx.app,
        currentCtx.screen,
        currentCtx.locationId,
        currentCtx.theme
      ].join(' | ');
      setStatus('');
      renderList();
      panel.classList.add('open');
      keepAboveKeyboard();
    }

    function closePanel() {
      textArea.blur();
      panel.classList.remove('open');
    }

    fab.addEventListener('click', openPanel);
    closeBtn.addEventListener('click', closePanel);

    toggleListBtn.addEventListener('click', function () {
      listWrap.classList.toggle('open');
      keepAboveKeyboard();
    });

    saveBtn.addEventListener('click', function () {
      var comment = textArea.value.trim();
      if (!comment) {
        setStatus('Enter a note first.');
        return;
      }
      var fresh = getContext();
      var notes = loadNotes();
      notes.push({
        app: fresh.app,
        screen: fresh.screen,
        locationId: fresh.locationId,
        theme: fresh.theme,
        comment: comment
      });
      saveNotes(notes);
      textArea.value = '';
      textArea.blur();
      setStatus('Saved under ' + fresh.screen + '.');
      renderList();
      keepAboveKeyboard();
    });

    copyAllBtn.addEventListener('click', function () {
      var text = formatNotes(loadNotes());
      if (!text) {
        setStatus('No notes to copy yet.');
        return;
      }
      copyText(text, function (ok) {
        setStatus(ok ? 'Copied all notes.' : 'Copy failed. Select lines manually.');
      });
    });

    clearAllBtn.addEventListener('click', function () {
      if (!loadNotes().length) {
        setStatus('Already empty.');
        return;
      }
      if (window.confirm('Clear all saved review notes?')) {
        saveNotes([]);
        setStatus('All notes cleared.');
        renderList();
      }
    });

    renderList();
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount);
  }
})();
