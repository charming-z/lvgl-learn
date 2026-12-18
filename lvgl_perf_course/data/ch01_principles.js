// 第 1 章：从 Android 到嵌入式 LVGL — 性能优化通用原则、渲染原理与五大方向
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'ch01-principles',
    group: 'foundation',
    num: '01',
    badge: '第 01 章 · 方法论总纲',
    title: '从 Android 到嵌入式 LVGL：通用原则、渲染原理与优化方向',
    shortDesc: '硬件约束认知 · 通用原则 · 渲染流水线 · 五大优化方向',
    duration: '15 分钟',
    lead: '如果你习惯了 Android 上多核 CPU + 独立 GPU（HWUI / Skia）+ 动辄 8GB 内存的开发环境，刚切到 F101 这类 RTOS 嵌入式仪表板时会觉得“处处都在抠像素”。本章帮你把 Android 的直觉精准映射到 LVGL 9 的底层机制，建立资深嵌入式工程师的性能优化心智模型。',
    goals: [
      '理解 F101（RISC-V 单核 + FreeRTOS + 纯软件渲染）与 Android 手机在图形管线上的本质差异',
      '掌握嵌入式 LVGL 性能优化的 <strong>四大通用原则</strong> 与 <strong>单帧渲染原理</strong>',
      '建立系统性的 <strong>五大通用优化方向</strong>，以后拿到任何 LVGL 页面都能一眼看出瓶颈在哪',
    ],
    sections: [
      {
        id: 'mindset-shift',
        heading: '1.1 视角切换：为什么 Android 的“小事”在 F101 上是“大事”？',
        bodyHtml: `
          <p>在 Android 上，即便你在 <code>onDraw()</code> 里多画了半个屏幕的半透明文字、或者每秒 <code>new String()</code> 几十次，强大的 GPU 硬件加速管线（RenderThread + Skia + GPU）和 ART 并发垃圾回收（GC）也能轻松兜底，用户几乎感知不到卡顿。</p>
          <p>但在 <strong>F101 仪表板（全志 F101S4，RISC-V C907 单核，FreeRTOS）</strong> 上，情况完全不同：</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="Android 与 F101 LVGL 图形管线对比">
            <table class="data-table">
              <thead>
                <tr>
                  <th>维度</th>
                  <th>Android（现代手机）</th>
                  <th>F101 仪表（LVGL 9 + FreeRTOS）</th>
                  <th>对性能的直接影响</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>渲染算力</strong></td>
                  <td>多核大核 CPU + 独立 GPU（并行算几百万像素）</td>
                  <td>单核 RISC-V CPU，<strong>无 GPU</strong>，且 <code>LV_USE_DRAW_SW_ASM = NONE</code>（无向量指令 SIMD 加速）</td>
                  <td>每一个像素的 Alpha 混合都由 CPU 串行循环逐点算出来，<strong>多画 1 万像素就是实打实的 CPU 毫秒级耗时</strong></td>
                </tr>
                <tr>
                  <td><strong>内存与 GC</strong></td>
                  <td>GB 级 RAM + 分代压缩 GC（自动整理碎片）</td>
                  <td>MB 级紧缺 RAM + C 语言 <code>malloc/free</code>（无碎片整理）</td>
                  <td>高频动态分配大块临时内存既拖慢帧率，又会在长期运行（例如连续骑行 8 小时）后引发<strong>堆碎片</strong></td>
                </tr>
                <tr>
                  <td><strong>字体光栅化</strong></td>
                  <td>系统全局字形纹理图集（GPU Atlas），一次上传反复贴图</td>
                  <td>7.8MB 思源黑体 TTF 存在 Flash LittleFS 上；FreeType 缓存 256 个字形；LVGL 9 绘制大字还会临时 <code>malloc</code> 位图缓冲</td>
                  <td>重读 TTF 极慢；大号文字（140px / 178px）重绘一次的代价远超普通矩形</td>
                </tr>
                <tr>
                  <td><strong>样式与布局</strong></td>
                  <td>View 属性直接存在 Java 对象字段里，读取 O(1)</td>
                  <td>F101 配置 <code>LV_OBJ_STYLE_CACHE = 0</code>，每次查询样式都要<strong>遍历控件的样式链表</strong></td>
                  <td>重复调用 <code>lv_obj_set_style_*</code> 或保留无用默认主题样式，会拉长每次渲染的查找链路</td>
                </tr>
                <tr>
                  <td><strong>刷屏机制</strong></td>
                  <td>VSync 三缓冲 + GPU 整帧合成（SurfaceFlinger）</td>
                  <td>DISP2 双缓冲 + <strong>局部刷新（Partial Refresh）</strong>，只重绘并搬运“脏矩形”</td>
                  <td><strong>“脏区面积”几乎直接决定了单帧耗时</strong>！把脏区缩一半，帧耗时通常就能降一半</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout android">
            <div class="callout-title">给 Android 工程师的一句话心法</div>
            把 F101 上的 LVGL 想象成<strong>“没有 GPU、必须靠主线程 CPU 逐像素画 Canvas，且没有 GC 的早期 Android 软件绘制模式”</strong>。一切优化手段，本质上都是在替这颗单核 CPU 省算力、省内存带宽、省 Flash I/O。
          </div>
        `,
      },
      {
        id: 'general-principles',
        heading: '1.2 嵌入式 LVGL 性能优化的四大通用原则',
        bodyHtml: `
          <p>动手改代码之前，资深嵌入式工程师永远先守住四条铁律，避免“凭感觉瞎改”或“越改越复杂”：</p>
          <ol>
            <li><strong>先量化，再动手（Measure First）</strong>：没有数据支撑的优化叫“猜谜”。优化前必须拿到基准指标——在 LVGL 里最核心的三个硬指标是：<strong>单帧刷屏脏区像素数（Flush Pixels）</strong>、<strong>单帧渲染耗时（Render ms）</strong>、<strong>堆分配次数与峰值（Heap Alloc）</strong>。</li>
            <li><strong>像素等价优先（Bit-Identical Visuals）</strong>：除非产品明确允许视觉降级，否则第一阶段优化应该追求<strong>“肉眼乃至逐像素（SHA-256 哈希）100% 与优化前一致”</strong>。这样既不会引起 UI 验收扯皮，也能用自动化截图哈希回归锁死正确性。</li>
            <li><strong>抓高频热路径，放过冷路径（Hot Path First）</strong>：仪表盘上<strong>每秒刷 10~60 次的车速数字、进度条、指针</strong>是绝对热路径；开机只跑一次的初始化或用户偶尔点一下的二级菜单是冷路径。80% 的性能收益来自 20% 的高频刷新控件。</li>
            <li><strong>“少做”永远快于“做快”（Avoid Work &gt; Fast Work）</strong>：把一个 A8 软混合函数汇编优化提速 20% 很难，但通过消除脏区膨胀让<strong>没变化的邻居数字干脆不重画</strong>，直接就能省掉 40%~70% 的工作量，而且代码更干净、跨平台通用。</li>
          </ol>
        `,
      },
      {
        id: 'render-pipeline',
        heading: '1.3 优化的通用原理：LVGL 9 一帧画面是如何诞生的？',
        bodyHtml: `
          <p>要看懂为什么要做“清扩展区”、“藏空槽”、“墨迹裁剪”，必须先看清 LVGL 9 在 F101 上从“业务改了一个数字”到“屏幕亮起新画面”的完整 5 步流水线：</p>

          ${C.diagramCard(
            'assets/diagrams/lvgl_render_pipeline.svg',
            '图 1-1：LVGL 9 单帧局部刷新流水线与性能瓶颈热区',
            '点击可放大查看。红色边框的第 3、4 步是 F101 上 CPU 耗时最集中的区域，而它们的计算量与第 1 步产生的“脏区面积”成正比。'
          )}

          <p>我们可以用一个简单的性能耗时公式来理解这 5 步的数学关系：</p>
          <div class="callout copper">
            <div class="callout-title">单帧 CPU 耗时核心模型</div>
            <code>T_frame ≈ T_layout(变化控件数) + T_traverse(与脏区相交的控件数 × 样式链表长度) + T_raster(脏区像素面积 × 叠层数 × 像素复杂度) + T_flush(脏区像素面积 / 搬运带宽)</code>
          </div>
          <p>盯住这个公式，你会瞬间豁然开朗——几乎所有卡顿都逃不出这四个因子的放大：</p>
          <ul>
            <li><strong>脏区面积（Dirty Area）被莫名放大</strong>：比如某个控件默认带了很大的扩展区（<code>ext_draw_size</code>），或者文字上下留了大片透明行高，导致只改一个小数字却把周围一大片都标脏了。</li>
            <li><strong>相交控件数暴增（误伤邻居）</strong>：LVGL 局部刷新时，只要某控件的包围盒（含扩展区）与脏区<strong>哪怕擦边重叠了 1 个像素</strong>，整个控件就必须重新走一遍绘制流程！</li>
            <li><strong>像素复杂度过高</strong>：纯色矩形填充很快，但大号 FreeType 抗锯齿文字（A8 软混合）、带圆角/阴影/渐变的控件、半透明叠层，每像素计算量高出数倍。</li>
            <li><strong>无意义的重复触发</strong>：传感器 50Hz 上报车速，即使车速一直是 <code>0 km/h</code>，如果代码没做“值变化过滤（Diff Guard）”就无脑调 <code>lv_label_set_text()</code>，LVGL 就会每秒傻傻重画 50 次一模一样的画面。</li>
          </ul>
        `,
      },
      {
        id: 'five-directions',
        heading: '1.4 优化的五大通用方向（Checklist 武器库）',
        bodyHtml: `
          <p>基于上面的耗时模型，我们在排查任何 F101 LVGL 页面时，都可以按以下五大方向逐项“扫雷”：</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="LVGL 性能优化五大通用方向">
            <table class="data-table">
              <thead>
                <tr>
                  <th>方向</th>
                  <th>核心思路</th>
                  <th>典型落地手段</th>
                  <th>Android 对应概念</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>① 脏区精准化</strong></td>
                  <td>把每帧需要重绘的矩形缩到“物理最小极限”</td>
                  <td>清零不需要的 <code>ext_draw_size</code>；用裁剪容器紧贴可见墨迹；按旧/新字形墨迹并集手动标脏；拆分高频变化位（如车速百/十/个位独立槽位）</td>
                  <td><code>invalidate(Rect)</code> 精准局部重绘、避免过度绘制（Overdraw）</td>
                </tr>
                <tr>
                  <td><strong>② 无效更新拦截</strong></td>
                  <td>状态没变、或控件当前不可见时，坚决不做任何 LVGL API 调用</td>
                  <td>业务层缓存上次值（Diff Guard）；隐藏/切页时只记 <code>dirty</code> 标记延后提交；<code>layout</code> / <code>set_font</code> / <code>set_pad</code> 加相等跳过</td>
                  <td><code>DiffUtil</code>、Compose Recomposition Skipping、<code>View.GONE</code> 暂停刷新</td>
                </tr>
                <tr>
                  <td><strong>③ 内存与热路径零分配</strong></td>
                  <td>把刷新循环里的 <code>malloc/free</code> 降到零</td>
                  <td>静态字符串/常驻缓冲区改用 <code>lv_label_set_text_static()</code>；隐藏空文字控件跳过绘制；避免在 <code>tick</code> 回调里创建/销毁控件</td>
                  <td>避免在 <code>onDraw()</code> 中 <code>new</code> 对象触发 GC 抖动</td>
                </tr>
                <tr>
                  <td><strong>④ 字体与图片资源治理</strong></td>
                  <td>减少 Flash I/O、避免缓存失效、控制大资源常驻内存</td>
                  <td>FreeType 字体按需懒加载；切换字号时<strong>先建后删</strong>保活 <code>cache_node</code>；小图标用位图/固定字库替代大 TTF</td>
                  <td><code>Typeface</code> 复用、Bitmap LruCache 命中率保护、懒加载</td>
                </tr>
                <tr>
                  <td><strong>⑤ 控件树与样式瘦身</strong></td>
                  <td>让 LVGL 遍历控件树和查样式链表尽可能短</td>
                  <td>纯展示控件移除默认主题样式（<code>lv_obj_remove_style_all</code>）；关闭 <code>SCROLLABLE</code> / <code>CLICKABLE</code> 标志；用状态分离避免把隐藏元素留在活跃布局中</td>
                  <td>扁平化 View 层级（ConstraintLayout）、关闭不需要的点击/焦点分发</td>
                </tr>
              </tbody>
            </table>
          </div>
        `,
      },
    ],
    checklist: [
      '我理解了 F101 单核无 GPU 纯软绘的约束，以及为什么“脏区面积”几乎直接决定单帧耗时。',
      '我记住了四大通用原则：先量化、像素等价优先、抓高频热路径、“少做”快于“做快”。',
      '我能复述 LVGL 9 局部刷新的 5 个阶段，并说出五大通用优化方向。',
    ],
  });
})();
