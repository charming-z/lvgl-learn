// 附录：嵌入式与 LVGL 核心术语词典（Android 类比 + F101 实战语境）
(function () {
  const C = window.LVGL_PERF_COURSE;

  const TERMS = [
    {
      term: '扩展区',
      en: 'ext_draw_size (Extended Draw Size)',
      analogy: 'Android 类比：类似 View 的 clipChildren="false" 加上自动往外多扩一圈的 invalidate 边界。',
      desc: 'LVGL 控件在自身宽高之外额外申请的一圈“绘制安全区”，用来画阴影、外描边或斜体溢出笔画。LVGL 9 的 <code>lv_label</code> 默认会自动申请 <code>font_h / 4</code> 的扩展区——140px 车速字会向四周多扩 52px，极易侵入旁边数字触发连带重绘。对无阴影/无斜体的标签必须显式清零。',
    },
    {
      term: '脏区 / 标脏',
      en: 'Dirty Area / Invalidation (lv_obj_invalidate)',
      analogy: 'Android 类比：View.invalidate(Rect dirty) 标记需要重新 onDraw() 的矩形区域。',
      desc: '屏幕中“内容发生变化、本帧必须重绘”的矩形区域。LVGL 局部刷新模式下，单帧 CPU 渲染和刷屏耗时几乎与脏区面积成正比。优化的核心永远是让脏区尽可能小、且不要擦边碰到未变化的邻居控件。',
    },
    {
      term: '数位 / 数位槽',
      en: 'Digit Slot（百位 / 十位 / 个位独立标签）',
      analogy: 'Android 类比：把一个显示 "120" 的 TextView 拆成 3 个固定宽度的独立 TextView 排成一行。',
      desc: '如果车速用单个 label 显示 <code>"120"</code>，从 <code>120</code> 变到 <code>121</code> 时整串 3 个字都要重画；拆成百/十/个三个独立数位槽后，只有个位槽标脏，百位和十位纹丝不动。配合前导空槽设 <code>HIDDEN</code>，收益最大化。',
    },
    {
      term: '堆分配与内存碎片',
      en: 'Heap Allocation (malloc / free) & Fragmentation',
      analogy: 'Android 类比：在 onDraw() 里疯狂 new 对象；但嵌入式 C 语言没有 GC 压缩整理，碎了就真拼不回去了！',
      desc: '调用 <code>malloc/free</code> 从动态内存池申请/释放空间。高频刷新路径里反复分配（如 <code>lv_label_set_text()</code> 拷贝字符串、LVGL 9 绘制大号 FreeType 字形临时申请 12~21KB 缓冲）不仅耗时，长期运行还可能把连续内存切碎，导致后续大块申请失败。应优先用静态缓冲区与 <code>lv_label_set_text_static()</code>。',
    },
    {
      term: 'A8 软混合',
      en: 'A8 Software Alpha Blending',
      analogy: 'Android 类比：没有 GPU 时，CPU 用 for 循环把带抗锯齿透明度的文字逐像素叠加到背景上。',
      desc: 'FreeType 渲染出的平滑抗锯齿文字是一张 8 位灰度透明度图（A8：每个像素 0~255 表示透明度）。在 F101 上没有 GPU 且无 SIMD 向量加速，CPU 必须对脏区内的每个像素逐一做 <code>dst = fg * alpha + bg * (255 - alpha)</code> 乘加运算，是车速大字刷新时最吃 CPU 的环节。',
    },
    {
      term: 'FreeType 字体与缓存',
      en: 'FreeType Vector Font / FT_Face / Glyph Cache / cache_node',
      analogy: 'Android 类比：加载 7.8MB 的 TTF Typeface + 系统字形 LruCache；不同的是 TTF 存在慢速 Flash 上。',
      desc: 'FreeType 能在运行时把矢量 TTF 字体（如 F101 上 7.8MB 的思源黑体）光栅化成任意字号的位图，并在内存里维护 <code>FT_Face</code>（字体文件句柄）和 <code>LV_FREETYPE_CACHE_FT_GLYPH_CNT=256</code> 个字形位图缓存。如果所有引用同一 TTF 的字号都被删光，共享的 <code>cache_node</code> 引用计数归零会被销毁，下次再建就得重新从 Flash 读 7.8MB 文件——所以必须“按态懒加载 + 先建后删”。',
    },
    {
      term: '状态分离管理',
      en: 'State Separation (Data Model vs UI Render State)',
      analogy: 'Android 类比：MVVM 中 LiveData/StateFlow 与生命周期绑定——界面不可见（STOPPED）时不刷 UI，只保留最新状态，恢复可见（RESUMED）时一次性 Diff 渲染。',
      desc: '把高频到达的底层业务数据（如 50Hz CAN 车速信号）先存入轻量 C 结构体并做相等去重（<code>dirty</code> 标志），与 LVGL 控件更新彻底解耦。当面板隐藏或处于驻车态时绝不碰 LVGL API；回到可见态时再一次性提交最新值，既省 CPU 又避免隐藏态产生幽灵脏区。',
    },
    {
      term: '局部刷新与双缓冲',
      en: 'Partial Refresh & Double Buffering',
      analogy: 'Android 类比：Surface 双缓冲防撕裂 + 只重绘 Dirty Rect 而不是整屏清屏重画。',
      desc: 'F101 使用 DISP2 双缓冲（一块屏幕正在显示，另一块在后台接收新画面，画完后交换指针防撕裂）搭配 LVGL <code>LV_DISPLAY_RENDER_MODE_PARTIAL</code>：每帧只把脏区画到 Draw Buffer，再由 <code>sunxifb_flush()</code> 搬运到后台显存。',
    },
    {
      term: 'D-Cache 刷回与作废',
      en: 'Data Cache Clean / Invalidate',
      analogy: 'Android 开发几乎接触不到，属于嵌入式 CPU 与硬件 DMA（如 G2D）协同的底层必修课。',
      desc: 'CPU 写像素先落在高速缓存（D-Cache）里，而 G2D 硬件直接读物理内存（DRAM）。在让 G2D 读取前必须把 D-Cache“刷回（Clean）”到 DRAM；在 G2D 写完让 CPU 读取前必须把 D-Cache“作废（Invalidate）”。全缓冲作废开销很大，这也是小脏区不适合频繁切 G2D 的核心原因。',
    },
    {
      term: 'G2D（2D 图形加速器）',
      en: 'Allwinner G2D 200 (Blit / Blend / Scale / Rotate)',
      analogy: 'Android 类比：阉割版 2D 专用硬件合成器——只会搬运/缩放/旋转矩形图片，不会画矢量文字和圆弧。',
      desc: '全志芯片内置的 2D DMA 硬件引擎。擅长大面积图片块搬运（Blit）、缩放（Scale）、旋转（Rotate）与纯色混合（Blend）；但完全不支持 FreeType 文字、圆弧、线条、圆角矩形，且在 F101 上仅 32bpp 刷屏生效，LVGL 绘图层默认关闭。',
    },
    {
      term: '样式缓存与样式链表',
      en: 'LV_OBJ_STYLE_CACHE = 0 & Style Linked List',
      analogy: 'Android 类比：每次读 View 的 padding/color 都要临时遍历整个 Theme + Style 继承链。',
      desc: '为了省 RAM，F101 关闭了 <code>LV_OBJ_STYLE_CACHE</code>。这意味着每次渲染读取控件的字体、颜色、边距时，LVGL 都要遍历该控件挂载的样式表。因此纯展示控件移除无用的默认主题样式（<code>lv_obj_remove_style_all</code>）、并对 <code>set_font</code>/<code>set_pad</code> 做值相等门控，能直接降低 CPU 开销。',
    },
    {
      term: '布局失效与重排',
      en: 'Layout Invalidation (layout_inv)',
      analogy: 'Android 类比：requestLayout() 触发整棵子树的 measure + layout。',
      desc: '调用 <code>lv_obj_set_pos/size/pad/font</code> 等 API 会把控件及其父容器标为 <code>layout_inv</code>，下一帧渲染前 LVGL 必须重算几何布局。对 <code>layout_panel(scale, left, top)</code> 加参数相等门控、不在初始化空参数阶段跑无效布局，可避免大量无谓重排。',
    },
    {
      term: '预烘焙紧贴 A8 蒙版',
      en: 'Pre-baked Tight-Ink A8 Mask / Bitmap',
      analogy: 'Android 类比：把复杂的 VectorDrawable 或 StaticLayout 提前离屏渲染成一张仅保留 Alpha 通道的紧贴小图，运行时只做 tint 着色贴图。',
      desc: '对纯单色图标、圆点、圆角半圆帽或高频滚动的静态中文条目，预先解码/光栅化为 1 字节/像素的 <code>LV_COLOR_FORMAT_A8</code> 缓冲并裁掉四周空白。绘制期直接走 <code>lv_draw_image(A8 + recolor)</code> 零变换快路径，0 解码、0 FreeType 查表、0 临时堆分配。',
    },
    {
      term: '冷启动尖峰与空闲削峰填谷',
      en: 'Cold-Start Spike & Idle Staggered Prewarm',
      analogy: 'Android 类比：首页 IdleHandler 在主线程空闲时分批预加载 View/Typeface，避免用户首次点进二级页时卡顿掉帧。',
      desc: '如果把控件懒创建、多字号 FreeType 建表、几十个冷中文光栅化和 PNG 解码全部塞进首次切页的同一个 1 秒 <code>LV_SYSMON</code> 采样窗口，CPU 会瞬间冲到 60%~70%。利用 <code>lv_anim_count_running() == 0</code> 检测全局空闲，以 <code>180ms</code> 步进静默分批预热（0 Flush），可彻底抹平尖峰。',
    },
    {
      term: '中间帧节流',
      en: 'Intermediate Frame Throttling (FRAME_MS)',
      analogy: 'Android 类比：给非核心过渡动画做主动降帧（例如 20 FPS），但保证首帧立刻响应、尾帧精准落位。',
      desc: '在 F101 <code>DOUBLE_BUFFER + PARTIAL</code> 整屏刷 Cache 模式下，每渲染 1 帧都有固定的 1.536 MB 缓存刷回与 G2D 双缓冲拷贝成本。对 190~220 ms 短动画按 <code>FRAME_MS = 50</code> 跳过多余中间帧（首尾帧不节流），视觉依旧顺滑，却能直接砍掉 33%~50% 的帧尾固定带宽开销。',
    },
    {
      term: '字形缓存抖动',
      en: 'FreeType Glyph Cache Thrashing',
      analogy: 'Android 类比：LruCache 容量太小，刚放进去的 Bitmap 还没复用就被挤出去，导致无限回源磁盘重载。',
      desc: 'F101 全局 <code>LV_FREETYPE_CACHE_FT_GLYPH_CNT = 256</code> 由全系统所有页面和所有字号共享，Key 为 <code>(glyph_index, size)</code>。滥建相近字号（如 <code>22/23/24px</code>）或做连续字号动画会瞬间打穿 256 槽，引发持续的 Flash TTF 重读与卡顿。',
    },
    {
      term: '脏区数量与面积权衡',
      en: 'Dirty Rect Count vs Area Tradeoff',
      analogy: 'Android 类比：RenderNode 合批与 DrawCall 次数权衡——拆得太碎虽然像素少，但 DrawCall 调度开销反超。',
      desc: '每多提交 1 个独立脏区，LVGL 就要多遍历一次整棵对象树，F101 还要多调一次 <code>sunxifb_g2d_blit_to_fb()</code> 硬件同步。在设置菜单中，5 个行级碎脏区虽比 1 个紧贴并集少 55% 像素，实测耗时反而慢 25%（<code>33.05 ms</code> vs <code>26.49 ms</code>）。',
    },
    {
      term: '自定义控件类',
      en: 'Custom Widget Class (lv_obj_class_t)',
      analogy: 'Android 类比：继承 View / ViewGroup 定义自定义控件，重写构造、onSizeChanged、onDraw 和 onDetachedFromWindow。',
      desc: 'LVGL 9 面向对象的 C 语言实现方式：把 <code>lv_obj_t obj</code> 作为私有结构体的第一个成员，通过 <code>lv_obj_class_t</code> 注册 <code>constructor_cb / destructor_cb / event_cb</code> 与 <code>instance_size</code>。高频定制控件（如 Tab 菜单、设置菜单、功率曲线、光晕）常用单对象自绘替代一堆子控件，内存与刷新效率均占绝对优势。',
    },
    {
      term: '保形三次 Hermite 插值',
      en: 'Monotone Cubic Hermite Interpolation',
      analogy: 'Android 类比：自定义折线图里的平滑 Path 算法，但严格禁止贝塞尔曲线在拐角“凸出过冲”。',
      desc: '在相邻采样点之间构造平滑三次曲线时，对极值点和平台区把切线斜率压为 0、同向段取调和平均，确保插值曲线严格单调且绝不超出相邻真实采样范围。非常适合车用功率/电流/车速曲线，避免画出“负功率”或虚假尖峰。',
    },
    {
      term: '胶囊有向距离场',
      en: 'Capsule Signed Distance Field (Capsule SDF)',
      analogy: 'Android 类比：用点到线段的精确距离公式手写抗锯齿画笔，自己产出 0~255 边缘灰度。',
      desc: '计算像素点到一条带圆帽线段的最短距离 <code>dist</code>：核心内部（<code>dist ≤ r_in</code>）填 255、外部（<code>dist ≥ r_out</code>）填 0、1px 过渡环带按距离线性插值。配合缓坡列扫特化路径，可一次性把整条平滑曲线光栅化进紧贴 A8 缓冲，取代数百次原生 <code>lv_draw_line</code>。',
    },
    {
      term: '色带与有序 Bayer 抖动',
      en: 'Color Banding & Ordered Bayer Dithering',
      analogy: 'Android 类比：开启 Paint.DITHER_FLAG，用棋盘式高频微扰把低色深屏幕的“一圈圈等高线”打散成丝滑渐变。',
      desc: '暗色低灰度渐变在 8-bit 源图与 RGB666 / RGB565 物理屏上会被量化成明显环状断层。叠加 8×8 有序 Bayer 矩阵偏移（纯整型查表，无随机噪点颗粒感），利用人眼空间低通平均特性即可在低色深屏上实现近似 10-bit 的连续过渡，且加载期一次性烘焙到 A8 蒙版后运行期 0 额外开销。',
    },
    {
      term: '分离盒式滤波',
      en: 'Separable Box Filter (Q4 Fixed-Point)',
      analogy: 'Android 类比：把二维高斯模糊拆成“先水平 1D 滑动平均、再垂直 1D 滑动平均”，跑 2 趟近似高斯核。',
      desc: '直接做 <code>(2r+1)×(2r+1)</code> 二维卷积每像素要算 49 次乘加；拆成水平 + 垂直滑动窗口和后，无论半径多大，每像素只需 1 次加新像素、1 次减旧像素（O(1) 复杂度）。配合 <code>Q4</code>（×16 亚灰度定点）跑 2 趟即可在几毫秒内彻底磨平光晕源图的阶梯与 <code>0→4</code> 断崖。',
    },
    {
      term: '离屏变换层',
      en: 'LV_LAYER_TYPE_TRANSFORM (Off-Screen Transform Layer)',
      analogy: 'Android 类比：对 View 开启软件离屏层（LAYER_TYPE_SOFTWARE）做实时缩放旋转再贴回主画布。',
      desc: '在 LVGL 9 中，只要给控件设置了 <code>transform_scale != 256</code> 或非零旋转/倾斜，渲染期就会强制创建临时 ARGB8888 离屏图层（<code>lv_malloc</code> → 渲染 → CPU 仿射缩放混合 → <code>lv_free</code>）。静态小字应直接切换原生匹配字号，彻底避开离屏变换层开销。',
    },
  ];

  C.registerChapter({
    id: 'ch99-glossary',
    group: 'appendix',
    num: '术语',
    badge: '附录 · 速查词典',
    title: '嵌入式与 LVGL 核心术语词典（Android 工程师速查版）',
    shortDesc: '扩展区 · 脏区 · 数位 · 堆分配 · A8 软混合 · FreeType · 状态分离 · D-Cache',
    duration: '随时查阅',
    lead: '把本教程和 F101 代码评审中高频出现的嵌入式/LVGL 专业名词集中收拢于此。每条都配有 <strong>Android 概念类比</strong> 与 <strong>F101 实机解释</strong>，也可以直接用左侧搜索框秒查。',
    goals: [
      '彻底扫清阅读 LVGL 性能排查报告和源码时的术语障碍',
      '在团队评审嵌入式 UI 代码时，能准确用“脏区 / 扩展区 / A8 软混合 / D-Cache”等专业词汇沟通',
    ],
    sections: [
      {
        id: 'glossary-list',
        heading: '核心术语详解（共 ' + TERMS.length + ' 条）',
        bodyHtml: `
          <div class="glossary-grid">
            ${TERMS.map((t) => `
              <div class="glossary-card">
                <div>
                  <div class="glossary-term">${t.term}</div>
                  <div class="glossary-en">${t.en}</div>
                </div>
                <div class="glossary-analogy">${t.analogy}</div>
                <p class="glossary-desc">${t.desc}</p>
              </div>
            `).join('')}
          </div>
        `,
      },
    ],
    checklist: [
      '我已经熟悉了扩展区、脏区、数位、堆分配、A8 软混合、FreeType 缓存、状态分离管理与 D-Cache 的核心含义。',
    ],
  });
})();
