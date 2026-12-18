(function () {
  "use strict";

  const DATA = window.COURSE_DATA;
  if (!DATA) return;

  const STORAGE_KEY = "f101_sch_course_state_v1";
  const state = loadState();

  // DOM 引用
  const tocListEl = document.getElementById("toc-list");
  const tocSearchEl = document.getElementById("toc-search");
  const chapterContainerEl = document.getElementById("chapter-container");
  const mainContentEl = document.getElementById("main-content");
  const progressTextEl = document.getElementById("progress-text");
  const progressFillEl = document.getElementById("progress-fill");
  const sidebarEl = document.getElementById("sidebar");
  const scrimEl = document.getElementById("sidebar-scrim");
  const menuToggleEl = document.getElementById("menu-toggle");
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeToggleMobileEl = document.getElementById("theme-toggle-mobile");
  const openPageBrowserBtn = document.getElementById("open-page-browser");

  // 灯箱 DOM
  const lightbox = document.getElementById("lightbox");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxStage = document.getElementById("lightbox-stage");
  const zoomLabel = document.getElementById("zoom-label");
  const zoomInBtn = document.getElementById("zoom-in");
  const zoomOutBtn = document.getElementById("zoom-out");
  const zoomResetBtn = document.getElementById("zoom-reset");
  const toggleFullPageBtn = document.getElementById("toggle-full-page");
  const lightboxPageNav = document.getElementById("lightbox-page-nav");
  const prevPdfPageBtn = document.getElementById("prev-pdf-page");
  const nextPdfPageBtn = document.getElementById("next-pdf-page");
  const pdfPageIndicator = document.getElementById("pdf-page-indicator");

  let currentChapterId = getInitialChapterId();
  let currentZoom = 100;
  let lightboxState = {
    mode: "crop", // "crop" | "page"
    cropSrc: "",
    cropTitle: "",
    cropCaption: "",
    pageNum: 1,
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completed: parsed.completed || {},
          checks: parsed.checks || {},
          theme: parsed.theme || "light",
        };
      }
    } catch (_) {}
    return { completed: {}, checks: {}, theme: "light" };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const icon = theme === "dark" ? "☀" : "☾";
    if (themeToggleEl) themeToggleEl.textContent = icon;
    if (themeToggleMobileEl) themeToggleMobileEl.textContent = icon;
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme(state.theme);
    saveState();
  }

  function getInitialChapterId() {
    const hash = window.location.hash.replace(/^#/, "").trim();
    if (hash && DATA.chapters.some((c) => c.id === hash)) {
      return hash;
    }
    return DATA.chapters[0].id;
  }

  function padPage(num) {
    return String(num).padStart(2, "0");
  }

  function getPageInfo(num) {
    return DATA.pageIndex.find((p) => p.page === num) || { page: num, name: `第 ${num} 页`, role: "" };
  }

  function updateProgress() {
    const trackable = DATA.chapters.filter((c) => c.id !== "resources" && c.id !== "glossary");
    const doneCount = trackable.filter((c) => state.completed[c.id]).length;
    const pct = Math.round((doneCount / trackable.length) * 100);
    progressTextEl.textContent = `${doneCount} / ${trackable.length} 章`;
    progressFillEl.style.width = `${pct}%`;
  }

  function renderTOC(filterText = "") {
    const q = filterText.trim().toLowerCase();
    tocListEl.innerHTML = "";

    const matched = DATA.chapters.filter((ch) => {
      if (!q) return true;
      const blob = [
        ch.badge,
        ch.title,
        ch.subtitle,
        ch.summary,
        ...ch.sections.map((s) => s.heading + " " + s.body),
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });

    if (matched.length === 0) {
      const empty = document.createElement("p");
      empty.style.padding = "12px";
      empty.style.fontSize = "13px";
      empty.style.color = "var(--text-muted)";
      empty.textContent = "未找到匹配的章节";
      tocListEl.appendChild(empty);
      return;
    }

    for (const ch of matched) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toc-item" + (ch.id === currentChapterId ? " active" : "");
      btn.setAttribute("aria-current", ch.id === currentChapterId ? "page" : "false");

      const pageHint =
        ch.pages && ch.pages.length
          ? `PDF 第 ${ch.pages.join("、")} 页`
          : "工具书索引";

      btn.innerHTML = `
        <span class="toc-badge">${ch.badge}</span>
        <span class="toc-text">
          <span class="toc-title">${ch.title}</span>
          <span class="toc-pages">${pageHint}</span>
        </span>
        ${state.completed[ch.id] ? '<span class="toc-done-mark" title="已完成">✓</span>' : ""}
      `;

      btn.addEventListener("click", () => {
        navigateTo(ch.id);
        closeMobileSidebar();
      });

      tocListEl.appendChild(btn);
    }
  }

  function navigateTo(chapterId, pushHash = true) {
    if (!DATA.chapters.some((c) => c.id === chapterId)) return;
    currentChapterId = chapterId;
    if (pushHash && window.location.hash !== `#${chapterId}`) {
      history.pushState(null, "", `#${chapterId}`);
    }
    renderTOC(tocSearchEl.value);
    renderChapter(chapterId);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function renderChapter(chapterId) {
    const idx = DATA.chapters.findIndex((c) => c.id === chapterId);
    const ch = DATA.chapters[idx];
    if (!ch) return;

    const isDone = Boolean(state.completed[ch.id]);
    const pagePillsHtml =
      ch.pages && ch.pages.length
        ? `
          <div class="page-pills">
            <span class="page-pills-label">本章涉及原理图页：</span>
            ${ch.pages
              .map((p) => {
                const info = getPageInfo(p);
                return `<button type="button" class="page-pill" data-open-page="${p}">第 ${p} 页 · ${info.name}</button>`;
              })
              .join("")}
          </div>
        `
        : "";

    const sectionsHtml = ch.sections
      .map((sec) => {
        const figsHtml = (sec.figures || [])
          .map(
            (fig, fIdx) => `
            <figure class="figure-card">
              <div class="figure-bar">
                <span class="figure-title">${fig.title}</span>
                <div class="figure-actions">
                  <button type="button" class="fig-btn" data-zoom-fig="${fig.src}" data-fig-title="${escapeAttr(fig.title)}" data-fig-caption="${escapeAttr(fig.caption)}" data-fig-page="${fig.fullPage}">🔍 放大细节</button>
                  <button type="button" class="fig-btn" data-open-page="${fig.fullPage}">📄 第 ${fig.fullPage} 页整图</button>
                </div>
              </div>
              <button type="button" class="figure-img-btn" data-zoom-fig="${fig.src}" data-fig-title="${escapeAttr(fig.title)}" data-fig-caption="${escapeAttr(fig.caption)}" data-fig-page="${fig.fullPage}" aria-label="点击放大查看：${escapeAttr(fig.title)}">
                <img src="${fig.src}" alt="${escapeAttr(fig.title)}" loading="${fIdx === 0 ? "eager" : "lazy"}" />
              </button>
              <figcaption class="figure-caption">${fig.caption}</figcaption>
            </figure>
          `
          )
          .join("");

        return `
          <section class="chapter-section">
            <h2>${sec.heading}</h2>
            ${sec.body}
            ${figsHtml}
          </section>
        `;
      })
      .join("");

    const checklistHtml =
      ch.checklist && ch.checklist.length
        ? `
          <section class="checklist-card">
            <h2>✅ 本章实操验收清单</h2>
            <ul class="checklist-items">
              ${ch.checklist
                .map((item, i) => {
                  const key = `${ch.id}:${i}`;
                  const checked = Boolean(state.checks[key]);
                  return `
                    <li>
                      <label class="checklist-label ${checked ? "checked" : ""}">
                        <input type="checkbox" data-check-key="${key}" ${checked ? "checked" : ""} />
                        <span>${item}</span>
                      </label>
                    </li>
                  `;
                })
                .join("")}
            </ul>
          </section>
        `
        : "";

    const refsHtml =
      ch.references && ch.references.length
        ? `
          <section class="references-card" aria-label="本章参考与引用">
            <h2>📚 本章关键知识点引用与延伸阅读</h2>
            <ol class="ref-list">
              ${ch.references
                .map(
                  (ref, i) => `
                  <li class="ref-item" id="${ref.id}">
                    <span class="ref-num">[${i + 1}]</span>
                    <a href="${ref.url}" target="_blank" rel="noopener">${ref.title} ↗</a>
                    <span class="ref-note">${ref.note}</span>
                  </li>
                `
                )
                .join("")}
            </ol>
          </section>
        `
        : "";

    const prevCh = idx > 0 ? DATA.chapters[idx - 1] : null;
    const nextCh = idx < DATA.chapters.length - 1 ? DATA.chapters[idx + 1] : null;
    const pagerHtml = `
      <nav class="chapter-pager" aria-label="章节切换">
        ${
          prevCh
            ? `<button type="button" class="pager-btn prev" data-nav="${prevCh.id}">
                <span class="pager-dir">← 上一章</span>
                <span class="pager-name">${prevCh.badge} · ${prevCh.title}</span>
              </button>`
            : "<span></span>"
        }
        ${
          nextCh
            ? `<button type="button" class="pager-btn next" data-nav="${nextCh.id}">
                <span class="pager-dir">下一章 →</span>
                <span class="pager-name">${nextCh.badge} · ${nextCh.title}</span>
              </button>`
            : ""
        }
      </nav>
    `;

    chapterContainerEl.innerHTML = `
      <header class="chapter-hero">
        <div class="hero-top">
          <div class="hero-badges">
            <span class="badge-primary">${ch.badge}</span>
            <span class="badge-muted">⏱ ${ch.studyTime}</span>
          </div>
          ${
            ch.id !== "resources" && ch.id !== "glossary"
              ? `<button type="button" class="complete-toggle ${isDone ? "completed" : ""}" id="toggle-complete">
                  ${isDone ? "✓ 已学完本章" : "○ 标记本章已学完"}
                </button>`
              : ""
          }
        </div>
        <h1 class="chapter-title">${ch.title}</h1>
        <p class="chapter-subtitle">${ch.subtitle}</p>
        <p class="chapter-summary">${ch.summary}</p>
        ${pagePillsHtml}
      </header>
      ${sectionsHtml}
      ${checklistHtml}
      ${refsHtml}
      ${pagerHtml}
    `;

    // 导读页渲染 16 页索引卡片
    const pageGridEl = document.getElementById("overview-page-grid");
    if (pageGridEl) {
      pageGridEl.innerHTML = DATA.pageIndex
        .map(
          (p) => `
          <div class="page-card">
            <div class="page-card-head">
              <span class="page-num-tag">PAGE ${padPage(p.page)}</span>
              <button type="button" class="fig-btn" data-open-page="${p.page}">查看整页</button>
            </div>
            <div class="page-card-title">${p.name}</div>
            <div class="page-card-role">${p.role}</div>
          </div>
        `
        )
        .join("");
    }

    bindChapterEvents(ch.id);
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function bindChapterEvents(chapterId) {
    const completeBtn = document.getElementById("toggle-complete");
    if (completeBtn) {
      completeBtn.addEventListener("click", () => {
        state.completed[chapterId] = !state.completed[chapterId];
        saveState();
        updateProgress();
        renderTOC(tocSearchEl.value);
        renderChapter(chapterId);
      });
    }

    chapterContainerEl.querySelectorAll("[data-check-key]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        const key = e.target.getAttribute("data-check-key");
        state.checks[key] = e.target.checked;
        e.target.closest("label").classList.toggle("checked", e.target.checked);
        saveState();
      });
    });

    chapterContainerEl.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigateTo(btn.getAttribute("data-nav"));
      });
    });

    chapterContainerEl.querySelectorAll("[data-open-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openFullPageLightbox(Number(btn.getAttribute("data-open-page")));
      });
    });

    chapterContainerEl.querySelectorAll("[data-zoom-fig]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openCropLightbox(
          btn.getAttribute("data-zoom-fig"),
          btn.getAttribute("data-fig-title"),
          btn.getAttribute("data-fig-caption"),
          Number(btn.getAttribute("data-fig-page"))
        );
      });
    });

    // 文内引用编号点击平滑滚动并高亮对应条目（避免改写 hash 导致章节切换）
    chapterContainerEl.querySelectorAll('a[href^="#ref-"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const targetId = link.getAttribute("href").slice(1);
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
          targetEl.classList.add("highlight");
          setTimeout(() => targetEl.classList.remove("highlight"), 1800);
        }
      });
    });
  }

  // ===== 灯箱控制 =====
  function applyZoom(pct) {
    currentZoom = Math.max(50, Math.min(300, pct));
    zoomLabel.textContent = `${currentZoom}%`;
    if (currentZoom === 100) {
      lightboxImg.style.width = "";
      lightboxImg.style.maxWidth = "100%";
    } else {
      lightboxImg.style.maxWidth = "none";
      lightboxImg.style.width = `${currentZoom}%`;
    }
  }

  function openCropLightbox(src, title, caption, pageNum) {
    lightboxState = {
      mode: "crop",
      cropSrc: src,
      cropTitle: title,
      cropCaption: caption,
      pageNum: pageNum || 1,
    };
    lightboxTitle.textContent = title;
    lightboxCaption.textContent = caption;
    lightboxImg.src = src;
    lightboxImg.alt = title;
    toggleFullPageBtn.hidden = false;
    toggleFullPageBtn.textContent = `查看第 ${pageNum} 页整图`;
    lightboxPageNav.hidden = true;
    applyZoom(100);
    lightboxStage.scrollTo(0, 0);
    if (!lightbox.open) lightbox.showModal();
  }

  function openFullPageLightbox(pageNum, fromCrop = false) {
    const safePage = Math.max(1, Math.min(DATA.meta.totalPages, pageNum));
    const info = getPageInfo(safePage);
    lightboxState.mode = "page";
    lightboxState.pageNum = safePage;
    if (!fromCrop) {
      lightboxState.cropSrc = "";
    }
    lightboxTitle.textContent = `原理图第 ${safePage} 页 · ${info.name}`;
    lightboxCaption.textContent = info.role;
    lightboxImg.src = `assets/pages/page_${padPage(safePage)}.png`;
    lightboxImg.alt = `原理图第 ${safePage} 页 ${info.name}`;
    toggleFullPageBtn.hidden = !lightboxState.cropSrc;
    toggleFullPageBtn.textContent = "返回局部放大图";
    lightboxPageNav.hidden = false;
    pdfPageIndicator.textContent = `第 ${safePage} / ${DATA.meta.totalPages} 页`;
    prevPdfPageBtn.disabled = safePage <= 1;
    nextPdfPageBtn.disabled = safePage >= DATA.meta.totalPages;
    applyZoom(100);
    lightboxStage.scrollTo(0, 0);
    if (!lightbox.open) lightbox.showModal();
  }

  zoomInBtn.addEventListener("click", () => applyZoom(currentZoom + 35));
  zoomOutBtn.addEventListener("click", () => applyZoom(currentZoom - 35));
  zoomResetBtn.addEventListener("click", () => applyZoom(100));

  toggleFullPageBtn.addEventListener("click", () => {
    if (lightboxState.mode === "crop") {
      openFullPageLightbox(lightboxState.pageNum, true);
    } else if (lightboxState.cropSrc) {
      openCropLightbox(
        lightboxState.cropSrc,
        lightboxState.cropTitle,
        lightboxState.cropCaption,
        lightboxState.pageNum
      );
    }
  });

  prevPdfPageBtn.addEventListener("click", () => {
    if (lightboxState.pageNum > 1) {
      openFullPageLightbox(lightboxState.pageNum - 1, Boolean(lightboxState.cropSrc));
    }
  });

  nextPdfPageBtn.addEventListener("click", () => {
    if (lightboxState.pageNum < DATA.meta.totalPages) {
      openFullPageLightbox(lightboxState.pageNum + 1, Boolean(lightboxState.cropSrc));
    }
  });

  openPageBrowserBtn.addEventListener("click", () => {
    openFullPageLightbox(1, false);
  });

  // Safari 等不支持 closedby="any" 的浏览器点击遮罩轻退回退实现（遵循 Modern Web Guidance）
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    lightbox.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e, lightbox);
    });
    lightbox.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e, lightbox)) {
        lightbox.close();
      }
    });
  }

  // 移动端侧边栏开关
  function openMobileSidebar() {
    sidebarEl.classList.add("open");
    scrimEl.hidden = false;
    menuToggleEl.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    sidebarEl.classList.remove("open");
    scrimEl.hidden = true;
    menuToggleEl.setAttribute("aria-expanded", "false");
  }

  menuToggleEl.addEventListener("click", () => {
    if (sidebarEl.classList.contains("open")) {
      closeMobileSidebar();
    } else {
      openMobileSidebar();
    }
  });
  scrimEl.addEventListener("click", closeMobileSidebar);

  // 搜索筛选
  tocSearchEl.addEventListener("input", () => {
    renderTOC(tocSearchEl.value);
  });

  // 主题切换
  themeToggleEl.addEventListener("click", toggleTheme);
  themeToggleMobileEl.addEventListener("click", toggleTheme);

  // 浏览器前进后退
  window.addEventListener("hashchange", () => {
    const id = getInitialChapterId();
    if (id !== currentChapterId) {
      navigateTo(id, false);
    }
  });

  // 初始化
  applyTheme(state.theme);
  updateProgress();
  renderTOC();
  renderChapter(currentChapterId);
})();
