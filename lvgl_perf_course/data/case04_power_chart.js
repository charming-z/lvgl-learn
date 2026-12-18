// 实战案例 04：实时功率曲线组件（instrument_meter_ui_power_chart.c）实现原理与深度优化
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'case04-power-chart',
    group: 'cases',
    num: 'C04',
    badge: '实战案例 04 · 实时矢量曲线',
    title: '实时功率曲线（power_chart）：实现原理与 A8 光栅缓存优化',
    shortDesc: '96 点环形缓冲 · 保形 Hermite 插值 · 缓坡列扫 + 胶囊 SDF · 绘制耗时直降 66.9%',
    duration: '25 分钟',
    lead: '文件位置：<code>apps/instrument/views/dashboard/instrument_meter_ui_power_chart.c</code>。这是骑行二级页里的核心数据可视化控件：每 250ms 持续推入一条实时功率采样，同时渲染「曲线下方蓝色竖向渐变填充 + 4 条虚线网格与零轴 + 水平由蓝渐白的抗锯齿平滑曲线 + 右端发光亮心圆点」。本章先从 <strong>Android 自定义折线图视角</strong>完整拆解它的数学与代码实现原理（含 API 对照表），再详述如何把 60 帧实时采样耗时从 <code>79.40 ms</code> 压降至 <code>26.26 ms（-66.9%）</code>、并将同数据刷新降到 <code>0 Flush</code>。',
    goals: [
      '掌握单个自定义 <code>lv_obj_class_t</code> 如何用<strong>96 点环形缓冲 + 保形三次 Hermite 插值</strong>在无浮点下画出不过冲的平滑实时曲线',
      '看清 LVGL 原生矢量图元（~250 个渐变三角/矩形 + ~380 条圆帽线 + 524 次虚线点 + 软件阴影模糊）在 F101 纯软渲染下的真正瓶颈',
      '学会用<strong>单趟双产 A8 蒙版 + 缓坡列扫/陡坡胶囊 SDF + 16 段水平切片 + 静态 4×4 超采样精灵 + 紧贴脏区</strong>榨干无 GPU 平台的绘图性能',
    ],
    sections: [
      {
        id: 'case04-architecture',
        heading: 'C4.1 代码实现原理（4 层自绘管线 + 数学模型 + Android API 对照）',
        bodyHtml: `
          <p>Android 工程师写实时功率曲线，通常会自定义一个 <code>View</code>，用 <code>Path</code> + <code>LinearGradient</code> Shader + <code>DashPathEffect</code> + <code>BlurMaskFilter</code> 在 <code>onDraw(Canvas)</code> 里从底到顶分 4 层画完。<code>inst_power_chart</code> 的整体架构完全一致：<strong>弃用功能受限且难以控制渐变与局部脏区的内置 <code>lv_chart</code>，基于 <code>lv_obj_class_t</code> 在 <code>LV_EVENT_DRAW_MAIN</code> 中手写 4 层自绘管线</strong>。</p>

          <h3>4 层渲染顺序（从底到顶）</h3>
          <ol>
            <li><strong>Layer 1 — 曲线下方蓝色竖向渐变填充（<code>draw_fill_cached</code>）</strong>：顶边紧贴曲线（<code>#2B87FF</code>，高不透明度），向下线性衰减至零轴处 <code>alpha = 0</code>。</li>
            <li><strong>Layer 2 — 虚线网格与零轴（<code>draw_grid</code>）</strong>：将绘图区纵向 4 等分（<code>GRID_INTERVALS = 4</code>），绘制 4 条 <code>1px 实点 + 3px 透明间隔</code> 的水平虚线（<code>#7786AC</code>，60% 透明度）与底部 1 条实线零轴。</li>
            <li><strong>Layer 3 — 水平渐变平滑曲线（<code>draw_line_cached</code>）</strong>：4px 线宽抗锯齿曲线，颜色沿时间轴从左端基础蓝（<code>#1CB3FF</code>）平滑过渡到右端高亮白。</li>
            <li><strong>Layer 4 — 右端最新采样亮心光晕点（<code>draw_head_cached</code>）</strong>：位于最新采样点，包含外层淡蓝发光扩散（14px）+ 1px 外亮环 + 2px 内过渡边 + 亮白中心圆。</li>
          </ol>

          <h3>两大核心数据与数学机制</h3>
          <ul>
            <li><strong>96 点环形缓冲（Ring Buffer，<code>watts[96]</code> + <code>next</code> + <code>count</code>）</strong>：
              <ul>
                <li>每调用一次 <code>inst_power_chart_push_sample()</code>，直接覆盖 <code>watts[next]</code> 并让 <code>next = (next + 1) % 96</code>，<strong>O(1) 零内存搬移</strong>（绝不用 <code>memmove</code> 挪动整条数组！）。</li>
                <li>坐标投影 <code>project_samples_rel()</code> 按固定 96 槽时间窗把最右端锁定在 <code>x = span_x</code>，历史点自然向左滑动；采样未满 96 个时左侧留空。</li>
              </ul>
            </li>
            <li><strong>保形三次 Hermite 插值（Monotone Cubic Hermite，<code>smooth_segment()</code>）</strong>：
              <ul>
                <li><strong>为什么不用普通三次样条或贝塞尔曲线？</strong> 当功率从 <code>0 W</code> 瞬间飙到 <code>540 W</code> 并在平台保持时，普通样条会在拐角产生“过冲振铃（Overshoot）”，把曲线画成负数或超过真实峰值，误导骑手！</li>
                <li><code>monotone_tangent(before, after)</code> 在相邻斜率异号（极值点）或一侧为 0（平台区）时<strong>强制把切线斜率压为 0</strong>，同号时取调和平均 <code>2*a*b/(a+b)</code>，再把插值点 <code>LV_CLAMP</code> 在相邻两采样之间，100% 保证单调不过冲。</li>
                <li>同时跳过 <code>dx &lt; 4 || dy == 0 || 拐角极平缓</code> 的线段，仅对真正可见的弯折细分最多 <code>SMOOTH_STEPS = 4</code> 步，控制计算量。</li>
              </ul>
            </li>
          </ul>

          <h3>核心 API 与 Android 对照表</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="power_chart 核心 LVGL API 与 Android 对照表">
            <table class="data-table">
              <thead>
                <tr>
                  <th>LVGL / 组件 API</th>
                  <th>在代码中的具体作用</th>
                  <th>Android 开发类比</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>lv_obj_class_t</code> + <code>power_chart_destructor()</code></td>
                  <td>注册自定义图表控件 <code>power_chart_class</code>，默认 <code>549×218</code>；析构时统一释放 <code>dash_buf</code>、<code>col_y_q8</code>、<code>fill_buf</code>、<code>line_buf</code>。</td>
                  <td>继承 <code>View</code> 自定义 <code>PowerChartView</code>，在 <code>onDetachedFromWindow()</code> 回收离屏 <code>Bitmap</code>。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_SIZE_CHANGED</code> / <code>STYLE_CHANGED</code></td>
                  <td>不立刻重算像素，仅置 <code>chart-&gt;cache_dirty = true</code>，延迟到真正 <code>LV_EVENT_DRAW_MAIN</code> 时按需重建缓存（合并多次样式修改）。</td>
                  <td><code>onSizeChanged()</code> 置脏标志 <code>mPathDirty = true</code>，等到 <code>onDraw()</code> 再懒重建缓存。</td>
                </tr>
                <tr>
                  <td><code>lv_obj_get_content_coords(obj, &amp;plot)</code></td>
                  <td>获取扣除 <code>pad_left/right/top/bottom</code>（留给右端光晕和顶部留白）后的真实绘图区矩形 <code>plot</code>。</td>
                  <td>根据 <code>getPaddingLeft/Top/Right/Bottom()</code> 算出 <code>Rect plotBounds</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_draw_image(layer, &amp;img, &amp;area)</code></td>
                  <td>统一承接全部 4 个图层绘制：竖向渐变 A8、虚线行 A8、曲线 A8（配合 <code>recolor</code> 切片）与 49×49 ARGB8888 端点精灵。</td>
                  <td><code>canvas.drawBitmap(bitmap, null, dstRect, paint)</code>（带 <code>ColorFilter</code> 着色）。</td>
                </tr>
                <tr>
                  <td><code>layer-&gt;_clip_area</code> + <code>lv_area_intersect()</code></td>
                  <td>绘制水平渐变曲线时，对同一张曲线 A8 蒙版按 16 个紧贴水平切片依次裁剪并切换 <code>img.recolor</code>，实现平滑水平变色。</td>
                  <td>循环 <code>canvas.save(); canvas.clipRect(sliceBox); paint.setColorFilter(...); drawBitmap(); canvas.restore();</code></td>
                </tr>
                <tr>
                  <td><code>lv_sqrt32()</code></td>
                  <td>LVGL 内置纯整型开方，用于 4×4 端点精灵烘焙、缓坡法向 <code>cos_q8</code> 与陡坡胶囊 SDF 精确抗锯齿边缘计算（全路径零 <code>float</code>）。</td>
                  <td>替代 <code>Math.hypot()</code> 的纯整型定点数学函数，避免软浮点拖慢 MCU。</td>
                </tr>
                <tr>
                  <td><code>lv_area_join()</code> + <code>lv_obj_invalidate_area()</code></td>
                  <td>在 <code>push_sample()</code> 中精准求「曲线新旧窗口（仅外扩 4px）」∪「右端最新点（外扩 24px 光晕）」并集后局部标脏。</td>
                  <td><code>dirty.union(headDirty); invalidate(dirty);</code></td>
                </tr>
                <tr>
                  <td><code>inst_power_chart_create / set_max_power / set_samples / push_sample</code></td>
                  <td>对外业务 API：创建图表、设置纵轴量程、批量替换历史曲线（含全序列相等去重）、追加单条实时采样。</td>
                  <td>图表控件对外暴露的 <code>setMaxPower()</code>、<code>setHistory()</code>、<code>appendSample()</code>。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">资深嵌入式工程师实现期经验提醒</div>
            1. <strong>别迷信内置 <code>lv_chart</code>！</strong> 遇到“竖向渐变填充 + 水平渐变线条 + 发光端点 + 保形平滑曲线”这类高定制工业设计稿时，硬魔改 <code>lv_chart</code> 往往既难调样式又管不住脏区。直接用 <code>lv_obj_class_t</code> 自绘，数据、缓存、脏区 100% 掌握在自己手里。<br>
            2. <strong>绘图缓冲全部用“只增不缩（High-Water Mark）”复用（<code>ensure_byte_buf</code>）</strong>：<code>fill_buf</code>、<code>line_buf</code>、<code>col_y_q8</code> 随曲线高度变化时，只要已分配容量 <code>cap &gt;= needed</code> 就直接复用，绝不在 250ms 实时采样回调里反复 <code>malloc/free</code> 制造堆碎片！<br>
            3. <strong>环形缓冲追加采样标脏时，一定要把“将被覆盖的旧点峰值”也算进 <code>peak</code></strong>：看 <code>push_sample()</code> 第 834 行，必须在覆盖 <code>watts[next]</code> 之前遍历求 <code>peak</code>，否则如果最旧点恰好是历史最高峰，它移出窗口后峰顶会留下擦不掉的蓝线残影！
          </div>
        `,
      },
      {
        id: 'case04-optimization',
        heading: 'C4.2 5 大性能优化深度拆解（79.40 ms → 26.26 ms，-66.9%）',
        bodyHtml: `
          <p><strong>优化前为什么 CPU 飙高？</strong> 在旧版实现中，每一帧哪怕只推入 1 个新功率点，都要把整条曲线拆成 <strong>上千个独立的 LVGL 软件绘制任务</strong>，在无 GPU 的 F101 上 CPU 根本扛不住：</p>
          <ul>
            <li>曲线下方渐变：每对细分点拆 1 个渐变三角形 + 1 个渐变矩形 → <strong>每帧 ~250 个渐变 DrawTask</strong>，频繁触发软件梯度计算与边界掩码；</li>
            <li>平滑渐变曲线：每小段独立调用 <code>lv_draw_line</code> 且全开 <code>round_start = round_end = 1</code> → <strong>每帧 ~380 条圆帽线段</strong>，每段都要算复杂线条掩码且连接处反复重叠过绘；</li>
            <li>4 条虚线网格：<code>dash_width = 1, dash_gap = 3</code> → LVGL 逐个短点循环混合 <strong>~524 次 <code>1×1</code> 矩形</strong>；</li>
            <li>右端发光点：每帧用 <code>shadow_width = 14</code> 现场跑软件盒式高斯模糊 + 2 次圆角矩形蒙版；</li>
            <li>脏区暴扩 + 无去重：<code>push_sample()</code> 把整条 524px 曲线顶部都按 <code>HEAD_EXTENT(24px)</code> 向上暴扩，且驻车持续推入 <code>0 W</code> 或重复加载参考曲线时照样整图重绘！</li>
          </ul>

          ${C.diagramCard(
            'assets/diagrams/power_chart_pipeline.svg',
            '图 C4-1：功率曲线 4 层自绘管线优化全景 — 从上千个矢量 DrawTask 到 1 张填充 A8 + ≤16 曲线切片 + 1 张静态精灵',
            '点击可放大。注意所有重计算全部收口到数据变化时的 rebuild_curve_caches()，若仅被其他脏区擦边重绘（cache_dirty=false），直接 O(1) 复用已烘焙缓冲！'
          )}

          <h3>落地的 5 项核心优化</h3>
          <ol>
            <li><strong>① 曲线下方竖向渐变 → 1 张复用 A8 蒙版 + 最低点以下整行 <code>memset</code></strong>：
              <ul>
                <li>单趟遍历平滑折线时，顺手把每列曲线的 <code>Q8</code> 亚像素高度写进 <code>col_y_q8[col]</code>。</li>
                <li>按行填充 <code>fill_buf</code>：当前行 <code>y &gt; curve_max_y</code>（位于曲线最低点以下，整行必然全在曲线下方）时，直接一条 <code>lv_memset(dst, ga, fill_w)</code> 铺满，<strong>彻底免除逐列条件分支</strong>；跨越曲线边缘的像素行用 <code>Q8</code> 亚像素覆盖率做平滑抗锯齿。</li>
                <li>绘制期直接 <strong>1 次 <code>lv_draw_image(A8 + recolor = 0x2B87FF)</code></strong> 替代 ~250 个渐变三角/矩形！</li>
              </ul>
            </li>
            <li><strong>② 曲线本体 → 纯整型缓坡列扫 + 陡坡胶囊 SDF + 16 水平切片紧贴绘制</strong>：
              <ul>
                <li>在紧贴曲线外框 <code>[line_x1..line_x2, line_y1..line_y2]</code> 的复用 A8 缓冲 <code>line_buf</code> 中自己光栅化整条曲线：</li>
                <li><strong>缓坡段（<code>|dy| &lt;= dx</code>，占 90%+ 线段）</strong>：走 <code>raster_gentle_seg_a8()</code>，提前算好 <code>cos_q8</code> 与 <code>slope_q8</code>，内层循环<strong>只有 1 次乘法和 1 次移位（0 除法、0 开方！）</strong>，且按列推进无中间圆帽重叠过绘。</li>
                <li><strong>陡坡段（<code>|dy| &gt; dx</code>）与首尾 2 个端点</strong>：走 <code>raster_capsule_a8()</code>（胶囊有向距离场 SDF），只有落在 1px 抗锯齿环带内才调 <code>lv_sqrt32</code>，内外像素平方比较直接早退。</li>
                <li>光栅化同时顺带记录最多 <code>LINE_COLOR_SLICES = 16</code> 个水平切片各自的紧凑纵向范围 <code>[sl-&gt;y1, sl-&gt;y2]</code>；绘制时用 <code>layer-&gt;_clip_area</code> 裁剪每个切片并切换 <code>recolor</code>，<strong>将 ~380 次 <code>lv_draw_line</code> 压缩为 ≤16 次紧贴 A8 贴图！</strong></li>
              </ul>
            </li>
            <li><strong>③ 虚线网格 → 1 行 <code>width × 1</code> A8 蒙版 + <code>radius = 0</code> 实线零轴</strong>：
              <ul>
                <li>用 <code>ensure_dash_mask()</code> 仅分配 <code>width</code> 字节（约 388~524 B）填充 <code>(x &amp; 3) == 0 ? LV_OPA_60 : 0</code>，4 条虚线只需 <strong>4 次单行 A8 贴图</strong>（替代 524 次 <code>1×1</code> 混合）；零轴直接用 <code>lv_draw_rect(radius=0)</code> 走纯色快填。</li>
              </ul>
            </li>
            <li><strong>④ 右端发光亮心点 → 静态共享 <code>49×49</code> ARGB8888 精灵（<code>9.6 KB</code>）</strong>：
              <ul>
                <li>首次绘制时用 <code>ensure_head_sprite()</code> 按 <code>4×4</code> 超采样（1/8 像素网格）一次性把外发光三次衰减、1px 外环、2px 内边、亮心全部预烘焙进全局静态数组 <code>head_sprite_pixels</code>。</li>
                <li>运行期 <strong>1 次 <code>lv_draw_image</code> 直贴</strong>，彻底消灭每帧 <code>shadow_width = 14</code> 的软件模糊计算！</li>
              </ul>
            </li>
            <li><strong>⑤ 紧贴脏区拆分 + 满窗恒定值（<code>flat_run</code>）与重复采样去重</strong>：
              <ul>
                <li><code>push_sample()</code> 把曲线主体外扩从 <code>24px</code> 压回线宽 <code>line_pad ≈ 4px</code>，仅对最右端新旧端点区间按 <code>HEAD_EXTENT = 24px</code> 并入脏区，少刷大片顶部空白。</li>
                <li>引入 <code>flat_run</code> 计数：满窗 96 点全部相同（例如驻车持续 <code>0 W</code>）时再推入相同值，只推进环形指针、<strong>直接 <code>return</code>（0 重建、0 Flush）</strong>；<code>set_samples()</code> 对完全相同的采样序列同样直接跳过！</li>
              </ul>
            </li>
          </ol>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">实时采样 60 帧（LIVE_60）</div>
              <div class="metric-value">-66.9%</div>
              <div class="metric-sub">79.40 ms → 26.26 ms</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">参考曲线 60 次全绘（REF_60_FULL）</div>
              <div class="metric-value">-65.6%</div>
              <div class="metric-sub">87.86 ms → 30.21 ms</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">重复同序列 / 驻车恒定 0W</div>
              <div class="metric-value">0 Flushes</div>
              <div class="metric-sub">REF_60_SAME 仅 0.05 ms</div>
            </div>
          </div>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师优化心法提醒</div>
            1. <strong>千万别在高频刷新曲线上用 LVGL 原生 <code>shadow_width</code>！</strong> 哪怕是一个 20px 的小圆点，加个 <code>shadow_width = 14</code> 在无 GPU 的板子上每帧都要做可观的软件卷积模糊；把固定外观的发光端点预烘焙成静态精灵（49×49 仅 9.6 KB），画质还因为 4×4 超采样比原来更圆润！<br>
            2. <strong>拆解问题看本质：250 个渐变块 + 380 条圆帽线，本质都是在画一张单通道 Alpha 遮罩！</strong> 一旦看透“颜色简单、几何复杂”的特征，自己用几十行纯整型 C 代码把几何一次性光栅化进紧贴 <code>A8</code> 缓冲，再交给 LVGL 走极速 <code>A8 + recolor</code> 混合，在无 GPU 嵌入式芯片上往往能直接提速 3~5 倍！<br>
            3. <strong>一定要针对“90% 常见路径”写特化快路径</strong>：功率曲线绝大部分线段是平缓的（<code>|dy| &lt;= dx</code>），拆出零除法、零开方的列扫特化分支，只在少数陡跳段回退到通用胶囊 SDF，既保精度又把光栅化本身压到极致。
          </div>
        `,
      },
    ],
    checklist: [
      '我理解了 power_chart 的 4 层自绘顺序、96 点环形缓冲以及保形三次 Hermite 插值为何不会产生过冲。',
      '我掌握了用“单张 A8 竖向渐变 + 缓坡列扫/陡坡胶囊 SDF + 16 水平切片 + 49×49 静态光晕精灵”替代上千个原生 DrawTask 的优化方法。',
      '我记住了环形缓冲标脏前必先纳入旧峰值、以及用 flat_run 实现驻车恒定 0W 零刷屏的工程技巧。',
    ],
  });
})();
