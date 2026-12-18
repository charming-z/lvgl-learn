// F101 LVGL 9 性能优化教程 — 主逻辑（路由、分组目录、检索、进度持久化、灯箱缩放）
(function () {
  'use strict';

  const COURSE = window.LVGL_PERF_COURSE;
  if (!COURSE || !Array.isArray(COURSE.chapters) || COURSE.chapters.length === 0) {
    document.getElementById('chapterRoot').innerHTML =
      '<div class="chapter-section"><p>课程数据未加载，请检查 <code>data/*.js</code> 文件是否存在。</p></div>';
    return;
  }

  const STORAGE_KEY = 'f101_lvgl_perf_course_progress_v1';
  const SCHEME_KEY = 'f101_lvgl_perf_color_scheme';

  let state = loadState();
  let activeChapterId = null;
  let currentZoom = 100;

  const els = {
    toc: document.getElementById('toc'),
    chapterRoot: document.getElementById('chapterRoot'),
    contentPane: document.getElementById('contentPane'),
    progressText: document.getElementById('progressText'),
    progressFill: document.getElementById('progressFill'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    searchBanner: document.getElementById('searchBanner'),
    themeBtn: document.getElementById('themeBtn'),
    mobileThemeBtn: document.getElementById('mobileThemeBtn'),
    menuBtn: document.getElementById('menuBtn'),
    sidebar: document.getElementById('sidebar'),
    sidebarScrim: document.getElementById('sidebarScrim'),
    resetProgressBtn: document.getElementById('resetProgressBtn'),
    lightbox: document.getElementById('lightbox'),
    lightboxTitle: document.getElementById('lightboxTitle'),
    lightboxCaption: document.getElementById('lightboxCaption'),
    lightboxImg: document.getElementById('lightboxImg'),
    zoomOutBtn: document.getElementById('zoomOutBtn'),
    zoomInBtn: document.getElementById('zoomInBtn'),
    zoomResetBtn: document.getElementById('zoomResetBtn'),
    zoomLabel: document.getElementById('zoomLabel'),
    openRawLink: document.getElementById('openRawLink'),
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          doneChapters: parsed.doneChapters || {},
          checks: parsed.checks || {},
        };
      }
    } catch (e) {}
    return { doneChapters: {}, checks: {} };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // 遵循 Modern Web Guidance 的双态深浅色切换：与系统相同时移除存储键以恢复自动跟随
  function getSystemScheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function getStoredScheme() {
    try {
      const v = localStorage.getItem(SCHEME_KEY);
      return (v === 'light' || v === 'dark') ? v : null;
    } catch (e) {
      return null;
    }
  }

  function applySchemeMeta(scheme) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = scheme || 'light dark';
    }
  }

  function toggleTheme() {
    const rendered = getStoredScheme() || getSystemScheme();
    const target = rendered === 'dark' ? 'light' : 'dark';
    const system = getSystemScheme();
    try {
      if (target === system) {
        localStorage.removeItem(SCHEME_KEY);
        applySchemeMeta(null);
      } else {
        localStorage.setItem(SCHEME_KEY, target);
        applySchemeMeta(target);
      }
    } catch (e) {
      applySchemeMeta(target);
    }
  }

  window.addEventListener('storage', (e) => {
    if (e.key === SCHEME_KEY) {
      applySchemeMeta(getStoredScheme());
    }
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function stripHtml(html) {
    return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function updateProgress() {
    const total = COURSE.chapters.length;
    const doneCount = COURSE.chapters.filter((ch) => state.doneChapters[ch.id]).length;
    els.progressText.textContent = `${doneCount} / ${total}`;
    els.progressFill.style.width = `${total ? Math.round((doneCount / total) * 100) : 0}%`;
  }

  function renderToc() {
    const groups = COURSE.groups || [];
    const grouped = new Map();
    groups.forEach((g) => grouped.set(g.id, { label: g.label, items: [] }));

    COURSE.chapters.forEach((ch) => {
      const gKey = ch.group || 'misc';
      if (!grouped.has(gKey)) {
        grouped.set(gKey, { label: '其他章节', items: [] });
      }
      grouped.get(gKey).items.push(ch);
    });

    const parts = [];
    grouped.forEach((group) => {
      if (group.items.length === 0) return;
      parts.push(`<div class="toc-group-label">${escapeHtml(group.label)}</div>`);
      group.items.forEach((ch) => {
        const isActive = ch.id === activeChapterId;
        const isDone = !!state.doneChapters[ch.id];
        parts.push(`
          <button type="button"
                  class="toc-item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}"
                  data-ch="${escapeHtml(ch.id)}">
            <span class="toc-num">${isDone ? '✓' : escapeHtml(ch.num)}</span>
            <span class="toc-text">
              <span class="toc-title">${escapeHtml(ch.title)}</span>
              <span class="toc-sub">${escapeHtml(ch.shortDesc || '')}</span>
            </span>
          </button>
        `);
      });
    });

    els.toc.innerHTML = parts.join('');
    els.toc.querySelectorAll('.toc-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateTo(btn.dataset.ch);
        closeMobileSidebar();
      });
    });
  }

  function renderChapter(chapterId) {
    const idx = COURSE.chapters.findIndex((c) => c.id === chapterId);
    const ch = idx >= 0 ? COURSE.chapters[idx] : COURSE.chapters[0];
    activeChapterId = ch.id;
    const isDone = !!state.doneChapters[ch.id];

    const goalsHtml = (ch.goals && ch.goals.length)
      ? `<div class="goals-box">
           <div class="goals-box-title">本章学习目标</div>
           <ul class="goals-list">${ch.goals.map((g) => `<li>${g}</li>`).join('')}</ul>
         </div>`
      : '';

    const sectionsHtml = (ch.sections || []).map((sec) => {
      return `
        <section class="chapter-section" id="${escapeHtml(sec.id || '')}">
          <h2 class="section-heading">${escapeHtml(sec.heading)}</h2>
          ${sec.bodyHtml || ''}
        </section>
      `;
    }).join('');

    let checklistHtml = '';
    if (ch.checklist && ch.checklist.length) {
      checklistHtml = `
        <section class="chapter-section">
          <h2 class="section-heading">本章掌握自检</h2>
          <p>读完本章后勾选以下要点，进度将自动保存在浏览器本地：</p>
          <ul class="checklist">
            ${ch.checklist.map((item, i) => {
              const key = `${ch.id}::${i}`;
              const checked = !!state.checks[key];
              return `
                <li>
                  <label class="check-item ${checked ? 'checked' : ''}">
                    <input type="checkbox" data-check-key="${escapeHtml(key)}" ${checked ? 'checked' : ''}>
                    <span>${item}</span>
                  </label>
                </li>
              `;
            }).join('')}
          </ul>
        </section>
      `;
    }

    const prev = idx > 0 ? COURSE.chapters[idx - 1] : null;
    const next = idx < COURSE.chapters.length - 1 ? COURSE.chapters[idx + 1] : null;
    const pagerHtml = `
      <nav class="chapter-pager" aria-label="章节翻页">
        ${prev ? `<button type="button" class="pager-btn prev" data-nav="${escapeHtml(prev.id)}">
          <span class="pager-dir">← 上一章</span>
          <span class="pager-name">${escapeHtml(prev.num)} · ${escapeHtml(prev.title)}</span>
        </button>` : '<span></span>'}
        ${next ? `<button type="button" class="pager-btn next" data-nav="${escapeHtml(next.id)}">
          <span class="pager-dir">下一章 →</span>
          <span class="pager-name">${escapeHtml(next.num)} · ${escapeHtml(next.title)}</span>
        </button>` : ''}
      </nav>
    `;

    els.chapterRoot.innerHTML = `
      <header class="chapter-hero">
        <div class="hero-top">
          <span class="chapter-badge ${ch.group === 'cases' ? 'case-badge' : ''}">${escapeHtml(ch.badge || ch.num)}</span>
          <div class="hero-meta">
            <span>预计阅读 ${escapeHtml(ch.duration || '15 分钟')}</span>
            <button type="button" id="doneToggleBtn" class="done-toggle ${isDone ? 'is-done' : ''}">
              ${isDone ? '✓ 已学完本章' : '标记本章已学完'}
            </button>
          </div>
        </div>
        <h1 class="chapter-title">${escapeHtml(ch.title)}</h1>
        <p class="chapter-lead">${ch.lead || ''}</p>
        ${goalsHtml}
      </header>
      ${sectionsHtml}
      ${checklistHtml}
      ${pagerHtml}
    `;

    bindChapterInteractions(ch);
    renderToc();
    updateProgress();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function bindChapterInteractions(ch) {
    const doneBtn = document.getElementById('doneToggleBtn');
    if (doneBtn) {
      doneBtn.addEventListener('click', () => {
        state.doneChapters[ch.id] = !state.doneChapters[ch.id];
        saveState();
        doneBtn.classList.toggle('is-done', !!state.doneChapters[ch.id]);
        doneBtn.textContent = state.doneChapters[ch.id] ? '✓ 已学完本章' : '标记本章已学完';
        renderToc();
        updateProgress();
      });
    }

    els.chapterRoot.querySelectorAll('input[data-check-key]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.checks[cb.dataset.checkKey] = cb.checked;
        cb.closest('.check-item').classList.toggle('checked', cb.checked);
        saveState();
      });
    });

    els.chapterRoot.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
    });

    // 原理图灯箱点击缩放
    els.chapterRoot.querySelectorAll('[data-lightbox-src]').forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(el.dataset.lightboxSrc, el.dataset.lightboxTitle, el.dataset.lightboxCaption);
      });
    });
  }

  function navigateTo(chapterId, sectionAnchor) {
    const hash = sectionAnchor ? `#${chapterId}/${sectionAnchor}` : `#${chapterId}`;
    if (location.hash !== hash) {
      location.hash = hash;
    } else {
      handleHash();
    }
  }

  function handleHash() {
    const raw = location.hash.replace(/^#/, '');
    const [chId, secId] = raw.split('/');
    const valid = COURSE.chapters.some((c) => c.id === chId) ? chId : COURSE.chapters[0].id;
    renderChapter(valid);
    if (secId) {
      const target = document.getElementById(secId);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
      }
    }
  }

  // 全文检索
  function runSearch(query) {
    const q = query.trim().toLowerCase();
    els.clearSearchBtn.hidden = !q;
    if (!q) {
      els.searchBanner.hidden = true;
      els.searchBanner.innerHTML = '';
      return;
    }

    const hits = [];
    COURSE.chapters.forEach((ch) => {
      (ch.sections || []).forEach((sec) => {
        const plain = `${ch.title} ${sec.heading} ${stripHtml(sec.bodyHtml)}`;
        const pos = plain.toLowerCase().indexOf(q);
        if (pos >= 0) {
          const start = Math.max(0, pos - 36);
          const end = Math.min(plain.length, pos + q.length + 76);
          hits.push({
            chId: ch.id,
            secId: sec.id || '',
            chNum: ch.num,
            chTitle: ch.title,
            heading: sec.heading,
            snippet: (start > 0 ? '…' : '') + plain.slice(start, end) + (end < plain.length ? '…' : ''),
          });
        }
      });
    });

    els.searchBanner.hidden = false;
    if (hits.length === 0) {
      els.searchBanner.innerHTML = `<h3>搜索“${escapeHtml(query)}”无匹配结果</h3><p style="margin:0;color:var(--text-muted)">可尝试关键词：脏区、扩展区、G2D、FreeType、A8、数位、堆分配、D-Cache、Android</p>`;
      return;
    }

    els.searchBanner.innerHTML = `
      <h3>搜索“${escapeHtml(query)}”共命中 ${hits.length} 处</h3>
      ${hits.slice(0, 12).map((h) => `
        <div class="search-hit" data-hit-ch="${escapeHtml(h.chId)}" data-hit-sec="${escapeHtml(h.secId)}">
          <div class="search-hit-title">${escapeHtml(h.chNum)} · ${escapeHtml(h.chTitle)} → ${escapeHtml(h.heading)}</div>
          <div class="search-hit-snippet">${escapeHtml(h.snippet)}</div>
        </div>
      `).join('')}
    `;

    els.searchBanner.querySelectorAll('.search-hit').forEach((node) => {
      node.addEventListener('click', () => {
        navigateTo(node.dataset.hitCh, node.dataset.hitSec);
      });
    });
  }

  // 灯箱缩放
  function setZoom(pct) {
    currentZoom = Math.max(50, Math.min(260, pct));
    els.zoomLabel.textContent = `${currentZoom}%`;
    if (currentZoom === 100) {
      els.lightboxImg.style.width = '';
      els.lightboxImg.style.maxWidth = '100%';
    } else {
      els.lightboxImg.style.maxWidth = 'none';
      els.lightboxImg.style.width = `${currentZoom}%`;
    }
  }

  function openLightbox(src, title, caption) {
    els.lightboxTitle.textContent = title || '原理图预览';
    els.lightboxCaption.textContent = caption || '';
    els.lightboxImg.src = src;
    els.lightboxImg.alt = title || '原理图';
    els.openRawLink.href = src;
    setZoom(100);
    els.lightbox.showModal();
  }

  // 遵循 Modern Web Guidance：对不支持 closedby 的浏览器（如 Safari）提供点击遮罩关闭回退
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    els.lightbox.addEventListener('click', (event) => {
      if (event.target !== els.lightbox) return;
      const rect = els.lightbox.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        els.lightbox.close();
      }
    });
  }

  els.zoomOutBtn.addEventListener('click', () => setZoom(currentZoom - 25));
  els.zoomInBtn.addEventListener('click', () => setZoom(currentZoom + 25));
  els.zoomResetBtn.addEventListener('click', () => setZoom(100));

  function openMobileSidebar() {
    els.sidebar.classList.add('open');
    els.sidebarScrim.hidden = false;
    els.menuBtn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove('open');
    els.sidebarScrim.hidden = true;
    els.menuBtn.setAttribute('aria-expanded', 'false');
  }

  els.menuBtn.addEventListener('click', () => {
    if (els.sidebar.classList.contains('open')) closeMobileSidebar();
    else openMobileSidebar();
  });
  els.sidebarScrim.addEventListener('click', closeMobileSidebar);

  els.themeBtn.addEventListener('click', toggleTheme);
  els.mobileThemeBtn.addEventListener('click', toggleTheme);

  els.searchInput.addEventListener('input', (e) => runSearch(e.target.value));
  els.clearSearchBtn.addEventListener('click', () => {
    els.searchInput.value = '';
    runSearch('');
  });

  els.resetProgressBtn.addEventListener('click', () => {
    if (confirm('确定清空本地保存的学习进度和自检勾选记录吗？')) {
      state = { doneChapters: {}, checks: {} };
      saveState();
      renderChapter(activeChapterId || COURSE.chapters[0].id);
    }
  });

  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
