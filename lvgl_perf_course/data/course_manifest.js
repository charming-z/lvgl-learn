// F101 LVGL 9 性能优化教程 — 课程清单与章节注册机制
// 后续新增优化案例时，只需在 data/ 下新建 caseXX_xxx.js，调用 window.LVGL_PERF_COURSE.registerChapter(...)，
// 并在 index.html 中添加一行 <script src="data/caseXX_xxx.js"></script> 即可。
window.LVGL_PERF_COURSE = {
  title: 'F101 LVGL 9 性能优化实战教程',
  groups: [
    { id: 'foundation', label: '一、基础与通用方法论' },
    { id: 'hardware', label: '二、底层专题：硬件 G2D 与字体 FreeType' },
    { id: 'cases', label: '三、实战优化案例集（持续扩充）' },
    { id: 'appendix', label: '四、嵌入式与 LVGL 术语词典' },
  ],
  chapters: [],
  registerChapter: function (chapter) {
    this.chapters.push(chapter);
  },
  /**
   * 辅助函数：生成带灯箱缩放能力的原理图卡片 HTML
   */
  diagramCard: function (src, title, caption) {
    return `
      <figure class="diagram-card">
        <div class="diagram-head">
          <span class="diagram-title">${title}</span>
          <button type="button" class="diagram-zoom-btn"
                  data-lightbox-src="${src}"
                  data-lightbox-title="${title}"
                  data-lightbox-caption="${caption}">放大查看</button>
        </div>
        <div class="diagram-frame"
             data-lightbox-src="${src}"
             data-lightbox-title="${title}"
             data-lightbox-caption="${caption}">
          <img src="${src}" alt="${title}" loading="lazy">
        </div>
        <figcaption class="diagram-caption">${caption}</figcaption>
      </figure>
    `;
  },
};
