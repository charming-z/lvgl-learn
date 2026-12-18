// 实战案例 03：设置循环菜单（instrument_meter_ui_settings_menu.c）实现原理与全链路优化
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'case03-settings-menu',
    group: 'cases',
    num: 'C03',
    badge: '实战案例 03 · 扇形循环列表',
    title: '设置循环菜单（settings_menu）：实现原理、A/B 实测与冷启动削峰',
    shortDesc: '单控件环形相位自绘 · 裁剪局部变色 · 稳态翻页 -61.7% · 首开 70% 削峰 -74.1%',
    duration: '25 分钟',
    lead: '文件位置：<code>apps/instrument/views/widgets/instrument_meter_ui_settings_menu.c</code> + <code>apps/instrument/views/shell/instrument_meter_ui_home_cards.c</code>。这是一个极具设计感的摩托车仪表交互控件：左侧 22 根弧形刻度、右侧 5 行扇形排布的中文选项无限循环滚动、中间白色圆角胶囊 + 红色三角指示器，且文字滑入白色胶囊时按边界精确呈现“胶囊外白色、胶囊内黑色”的局部变色效果。本章先完整剖析其代码实现原理与 Android API 对照，再通过真实 A/B 实验破除性能误区，完整复盘稳态翻页（-61.7%）与首次打开 70% 削峰（-74.1%）两大攻坚战。',
    goals: [
      '从 Android 自定义滚动 View 视角掌握<strong>环形相位 <code>position</code> + 抛物线扇形排版 + <code>_clip_area</code> 裁剪变色</strong>的完整实现原理',
      '用真实 A/B 实验数据拆穿直觉误区：为什么“局部变色”仅占 ~6%，真正的大头在 30FPS 整屏刷缓存、6 字长文案扫描行爆炸与 FreeType 重复绘制',
      '理解“单紧贴并集脏区”为何比“5 行独立碎脏区”更快，并掌握首页空闲期分步预热彻底削平首开 70% CPU 尖峰的工程方案',
    ],
    sections: [
      {
        id: 'case03-architecture',
        heading: 'C3.1 代码实现原理（扇形无限循环 + 裁剪局部变色 + Android API 对照）',
        bodyHtml: `
          <p>Android 工程师看到这个效果，可能会想到用 <code>RecyclerView</code> 自定义 <code>LayoutManager</code>（或者 <code>NumberPicker</code>），再叠一个混合模式遮罩实现局部变色。但在 F101 嵌入式 LVGL 上，创建一大堆循环复用的 <code>lv_label</code> 子控件和滚动容器开销极高——因此 <code>settings_menu</code> 同样采用<strong>“1 个自定义控件 + 仅 1 个静态子图标（红色三角 <code>indicator</code>）+ <code>LV_EVENT_DRAW_MAIN</code> 全自绘”</strong>的极简架构！</p>

          <h3>4 个核心实现机制</h3>
          <ol>
            <li><strong>环形连续相位（<code>SCROLL_UNIT = 256</code>）实现无限循环</strong>：
              <ul>
                <li>菜单共有 <code>count</code> 个条目，每相邻两项间隔 <code>256</code> 个逻辑相位单位，整个循环周期 <code>period = count * 256</code>。</li>
                <li><code>menu-&gt;position</code> 表示当前渲染帧的连续相位（如 <code>128</code> 代表刚好滑到第 0 项与第 1 项正中间），<code>menu-&gt;destination</code> 表示目标选中项相位。</li>
                <li>向上/向下翻页时，通过 <code>wrap(val, period)</code> 处理负数取余，确保首项与尾项无缝首尾相连，且任意跳转永远走最短弧（<code>delta ∈ [-period/2, +period/2]</code>）。</li>
              </ul>
            </li>
            <li><strong>抛物线扇形排版（只算可见的 5 行！）</strong>：
              <ul>
                <li>无论菜单总共有多少项，绘制期只遍历 <code>center - 2 .. center + 2</code> 这最多 <strong>5 个可见行</strong>（<code>offset = row * 256 - position</code>）。</li>
                <li>纵向位置线性分布：<code>y = DESIGN_HEIGHT/2 + ROW_STEP * offset / 256</code>；横向位置用纯整型抛物线模拟弧形轨迹：<code>x = TEXT_LEFT + 12 * offset² / 256²</code>（离中心越远，越向右弯曲，完美贴合左侧 22 根弧形刻度！）；透明度随 <code>|offset|</code> 从 <code>255 → 127 → 0</code> 渐隐。</li>
              </ul>
            </li>
            <li><strong>4 层自绘顺序（<code>draw_menu()</code>）</strong>：
              ① 左侧 22 根弧形刻度（<code>draw_dial</code>） → ② 中间白色选中胶囊（<code>draw_pill</code>） → ③ 5 行文字（<code>draw_row</code>） → ④ 左侧红色三角 <code>indicator</code>（唯一子控件，静止不动，LVGL 在主绘制之后自动叠画）。
            </li>
            <li><strong>零离屏图层实现“滑入胶囊局部变色”</strong>：
              <ul>
                <li>没有用昂贵的 <code>PorterDuff.Mode.SRC_IN</code> 离屏混合，而是利用 LVGL 的<strong>矩形裁剪区（<code>layer-&gt;_clip_area</code>）</strong>把同一行文字按边界拆成「胶囊上方（白色）」「胶囊下方（白色）」「胶囊内（黑色）」分别绘制！</li>
                <li>就像 Android 里的 <code>canvas.save() → canvas.clipRect(band) → drawBitmap(blackPaint) → canvas.restore()</code>，纯 2D 裁剪零额外图层内存！</li>
              </ul>
            </li>
          </ol>

          <h3>核心 API 与 Android 对照表</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="settings_menu 核心 LVGL API 与 Android 对照表">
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
                  <td><code>lv_obj_class_t</code> + <code>lv_image_create(obj)</code></td>
                  <td>注册自定义控件 <code>menu_class</code>，内部只挂 1 个静态子对象 <code>menu-&gt;indicator</code>（红色小三角），其余刻度/胶囊/文字全部自绘。</td>
                  <td>自定义 <code>ViewGroup</code>，仅 <code>addView(arrowImageView)</code>，其余全部在 <code>dispatchDraw()</code> / <code>onDraw()</code> 自绘。</td>
                </tr>
                <tr>
                  <td><code>layer-&gt;_clip_area</code> + <code>lv_area_intersect()</code></td>
                  <td>保存旧裁剪区 <code>saved</code>，与目标条带求交设为临时裁剪区，绘制完立即恢复 <code>layer-&gt;_clip_area = saved</code>——局部变色的核心基石。</td>
                  <td><code>canvas.save(); canvas.clipRect(rect); ...; canvas.restore();</code></td>
                </tr>
                <tr>
                  <td><code>lv_font_get_glyph_dsc()</code> + <code>lv_font_get_glyph_bitmap()</code></td>
                  <td>直接向 FreeType 拉取每个汉字的 A8 灰度位图并拼装到整行紧凑 <code>uint8_t *alpha</code> 缓冲中（FreeType 模式传 <code>NULL</code> 避开多余 <code>draw_buf</code> 分配）。</td>
                  <td>把整行中文提前画进一张 <code>Bitmap.Config.ALPHA_8</code> 缓存，避免每帧重新 <code>StaticLayout.draw()</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_anim_t</code> + <code>lv_anim_path_ease_out</code></td>
                  <td>190ms 减速缓动推动 <code>position → destination</code>；连续快速翻页时取消旧动画，从当前 <code>position</code> 丝滑衔接新目标。</td>
                  <td><code>ValueAnimator</code> + <code>DecelerateInterpolator</code>，重按时 <code>cancel()</code> 并从当前 <code>animatedValue</code> 续播。</td>
                </tr>
                <tr>
                  <td><code>lv_anim_count_running()</code> + <code>lv_timer_create()</code></td>
                  <td>空闲预热定时器每次触发先检查全局是否正在播动画，有动画立刻让路，真正空闲时才执行 1 步 <code>inst_settings_menu_prewarm_step()</code>。</td>
                  <td><code>MessageQueue.IdleHandler</code> 在 UI 线程无动画/无渲染压力时分批预热缓存。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_KEY</code> / <code>LV_EVENT_VALUE_CHANGED</code> / <code>LV_EVENT_READY</code></td>
                  <td>上下键调用 <code>inst_settings_menu_move()</code> 触发值变化事件；Enter 键发出 <code>LV_EVENT_READY</code> 通知业务确认当前项。</td>
                  <td><code>onKeyDown()</code> 驱动滚动，分别触发 <code>OnSelectionChanged</code> 与 <code>OnItemClickListener</code>。</td>
                </tr>
                <tr>
                  <td><code>inst_settings_menu_set_items / move / set_color_mode / prewarm_step</code></td>
                  <td>对外组件 API：深拷贝 UTF-8 菜单文案、步进循环滚动、动态切换局部/整行变色模式（供 A/B 测）、供宿主调用的单步空闲预热。</td>
                  <td>自定义滚轮控件的 <code>setAdapterItems()</code>、<code>smoothScrollByStep()</code>、<code>setColorMode()</code> 与 <code>prewarmStep()</code>。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">资深嵌入式工程师实现期经验提醒</div>
            1. <strong>修改 <code>layer-&gt;_clip_area</code> 后必须 100% 恢复！</strong> 哪怕提前 <code>return</code> 也绝不能忘写 <code>layer-&gt;_clip_area = saved;</code>——LVGL 全屏共用同一个 <code>layer</code> 对象，如果某分支漏了恢复，会导致本帧后续所有同级控件被意外裁掉消失！<br>
            2. <strong>C 语言的 <code>%</code> 运算对负数返回负值！</strong> 向上循环滚动 <code>position</code> 减成负数时，直接写 <code>row % count</code> 会拿到负数组下标直接越界崩溃。凡是环形列表/环形缓冲，必须封装 <code>wrap(v, period)</code> 修正负数。<br>
            3. <strong>菜单文案必须在组件内部深拷贝（<code>lv_strdup</code>）</strong>：嵌入式调用方常把临时栈数组传给 <code>set_items()</code>，函数返回后栈内存失效，深拷贝 + 失败原子回滚（<code>release_items</code> 保留原配置）是生产级控件的基本底线。
          </div>
        `,
      },
      {
        id: 'case03-steady',
        heading: 'C3.2 稳态翻页优化（-61.7%）：用 A/B 实测破解“局部变色”迷思',
        bodyHtml: `
          <p><strong>优化前实机现象：</strong>设置循环菜单翻页时平均 CPU 冲到 <strong>50%</strong>，一停止翻页立刻掉回 <strong>18%</strong>（净增 <strong>+32% CPU</strong>）。排查时有一个非常自然的问题：<strong>“文字滑进白色选中胶囊时跟随进度局部变色（上半白、下半黑），这个效果是不是把 CPU 拖垮的罪魁祸首？”</strong></p>

          <h3>先做对照实验：用数据说话，绝不靠猜！</h3>
          <p>我们在完全相同的 70 次循环翻页（含 6 字长项 <code>默认驾驶模式</code>、<code>大灯延时关闭</code>）下，对<strong>局部变色（PARTIAL）</strong>与<strong>整行变色（WHOLE：文字中心进胶囊整行变黑、退出整行变白）</strong>做了严格 A/B 实测：</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="局部变色 vs 整行变色 A/B 实测对比">
            <table class="data-table">
              <thead>
                <tr>
                  <th>测试阶段（70 次循环翻页）</th>
                  <th>局部变色（<code>PARTIAL</code>）</th>
                  <th>整行变色（<code>WHOLE</code>）</th>
                  <th>局部变色净增加开销</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>优化前（原始 <code>lv_draw_label</code>）</strong></td>
                  <td><code>65.51 ms</code></td>
                  <td><code>61.46 ms</code></td>
                  <td><strong>仅 +4.05 ms（+6.2%）</strong></td>
                </tr>
                <tr>
                  <td><strong>优化后（A8 预烘焙 + 窄条拆分）</strong></td>
                  <td><code>28.05 ms</code></td>
                  <td><code>27.49 ms</code></td>
                  <td><strong>仅 +0.56 ms（+2.0%）</strong></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout info">
            <div class="callout-title">破除直觉误区：为什么局部变色只占 6%，真正吃掉 90%+ CPU 的是谁？</div>
            因为局部变色只影响正在跨越胶囊边界的那 <strong>1~2 行</strong>；而未优化时真正的性能大头是：<br>
            1. <strong>30 FPS 无节流 × F101 双缓冲整屏固定成本</strong>：F101 <code>DOUBLE_BUFFER=y</code>、<code>DIRECT_MODE=n</code>、<code>LV_DEF_REFR_PERIOD=33</code>。只要每 33ms 有一点脏区，<code>sunxifb_flush()</code> 帧尾就会刷整屏 <strong>1.536 MB</strong> D-Cache + <code>pan_display</code> + 整屏 G2D 双缓冲拷贝！<br>
            2. <strong>每帧全区域 <code>194×264</code>（<code>51,216 px</code>）背景重绘 + 全部 5 行 FreeType 重复测量与 <code>_draw_buf</code> 堆分配</strong>。<br>
            3. <strong>局部变色里确实藏了一个 6 字长文案陷阱</strong>：<code>默认驾驶模式</code>（宽 <code>144 px</code>）超过胶囊直边（<code>137 px</code>），导致原 <code>while (first &lt;= last)</code> 扫描行循环把前 5 个明明在直边内的字也连坐重画了 <strong>10~28 次 <code>lv_draw_label()</code></strong>！
          </div>

          ${C.diagramCard(
            'assets/diagrams/settings_menu_partial_and_dirty.svg',
            '图 C3-1：设置循环菜单两大核心优化 — ① 6 字长文案直边/右帽拆分；② 单紧贴并集脏区 vs 5 行碎脏区权衡',
            '点击可放大。请重点看右图：5 行独立脏区虽然像素少了 55%，但因为 Flush 次数翻了 2.6 倍，反而比单紧贴并集更慢！'
          )}

          <h3>稳态翻页 6 项优化 + 可切换 A/B 对比 API</h3>
          <ol>
            <li><strong>每条文案预烘焙紧贴 A8 位图 + 缓存 <code>text_w / ink_mid_twice</code></strong>：翻页期 0 次 <code>lv_draw_label</code>、0 次 FreeType 查表、0 次 <code>_draw_buf</code> 堆分配。</li>
            <li><strong>修复 6 字长文案右半圆扫描行爆炸 + 预计算 <code>pill_right_lut[]</code></strong>：直边主体 <code>[x1..pill.x2-r]</code> 一次性 1 次 A8 画完，仅对右侧溢出的 ~6~10 px 窄条查表裁剪（消除 <code>lv_sqrt32</code>）。</li>
            <li><strong>新增整行变色模式 API（供板端 A/B 对比）</strong>：提供 <code>inst_settings_menu_set_color_mode(obj, INST_SETTINGS_COLOR_WHOLE / PARTIAL)</code>，并在 Web 预览页增加「变色模式」切换按钮。</li>
            <li><strong>预烘焙白色胶囊左右 <code>22×44</code> 半圆 A8 帽 + 中段 <code>radius = 0</code> 纯色快填</strong>：翻页时左半圆在裁剪区外完全跳过，告别 44 行 <code>LV_RADIUS_CIRCLE</code> 软件蒙版。</li>
            <li><strong>预计算左侧 22 根弧形刻度与外包围盒</strong>：绘制期 0 次三角函数，且先做整体包围盒裁剪早退（翻页脏区 <code>minX &gt;= 159</code>，整块左侧刻度 0 重绘）。</li>
            <li><strong>单紧贴并集脏区 + 中间帧节流（<code>FRAME_MS = 50</code>）+ 尾段吸附（<code>DEST_SNAP = 6</code>）+ <code>early_apply = false</code></strong>：只提交 <strong>1 个紧贴并集脏区</strong>（兼顾像素削减 -43.2% 与单帧仅 1 次 F101 G2D 同步），同时把每步有效刷新帧数从 6 帧压到 4 帧，直接省下 33%~50% 的 1.536 MB 整屏刷缓存开销！</li>
          </ol>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">首页设置菜单 60 次翻页耗时</div>
              <div class="metric-value">-61.7%</div>
              <div class="metric-sub">69.13 ms → 26.49 ms</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">累计重绘像素面积</div>
              <div class="metric-value">-43.2%</div>
              <div class="metric-sub">18,437,760 px → 10,478,088 px</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">累计 Flush 条带次数</div>
              <div class="metric-value">-55.6%</div>
              <div class="metric-sub">1,080 次 → 480 次（消灭 2px 尾条）</div>
            </div>
          </div>
        `,
      },
      {
        id: 'case03-coldstart',
        heading: 'C3.3 冷启动峰值优化（-74.1%）：为什么第一次打开飙到 70%？',
        bodyHtml: `
          <p><strong>真机新问题：</strong>稳态翻页降下来之后，实机测出另一个经典现象——<strong>“开机后第一次打开设置循环菜单页面，CPU 峰值可达 70%；后续再次打开就处于正常状态。”</strong></p>
          <p>用独立冷启动进程逐帧抓取首次打开 1 秒窗口，立刻锁定了 5 个叠加在一起的“冷启动炸弹”：</p>
          <ul>
            <li><strong>炸弹 1</strong>：<code>home_cards.c</code> 首次切到 <code>CARD_SETTINGS</code> 时才现场懒创建控件 + 建 3 套 FreeType 字体（<code>22/23/24px</code>）+ 跑 15,488 次 64 位半圆超采样。</li>
            <li><strong>炸弹 2</strong>：首帧 <code>tick 0</code> 同步光栅化全部 5 行 = <strong>24 个冷中文字形</strong>（且 <code>ensure_row_cache</code> 查了两次字形表、多申请了无用 <code>scratch</code>）。</li>
            <li><strong>炸弹 3</strong>：首帧后仅 <code>60 ms</code>，<code>prewarm_cb</code> 就立刻在 <code>66~693 ms</code> 内连跑 10 次，把剩余 <strong>48 个冷字形（含无用 23px）</strong> 全部塞进和 <code>tick 0</code>、<code>tab_menu</code> 220ms 动画<strong>同一个 1 秒 <code>sysmon</code> 采样窗口</strong>里——<strong>700 ms 狂啃 72 个冷汉字！</strong></li>
            <li><strong>炸弹 4</strong>：首帧同步读 Flash 解码 <code>settings_polygon.png</code>（<code>18×20</code> 红色三角）。</li>
            <li><strong>炸弹 5</strong>：<code>create_card()</code> 创建时在 <code>(0,0)</code> 标脏一次、<code>lv_obj_center()</code> 移到 <code>(32,0)</code> 又标脏一次，多刷了 <code>8,448 px</code>（<code>74,976 px</code> vs <code>66,528 px</code>）。</li>
          </ul>

          ${C.diagramCard(
            'assets/diagrams/settings_cold_start_timeline.svg',
            '图 C3-2：首次打开设置页 70% CPU 尖峰时间轴 vs 空闲期削峰填谷优化后时间轴',
            '点击可放大。将 700ms 内扎堆的 72 个冷字形削减到 48 个，并均匀铺平到开机空闲期（遇动画自动让路、0 Flush）。'
          )}

          <h3>落地的 5 项冷启动削峰改造</h3>
          <ol>
            <li><strong>砍掉肉眼无感的 <code>23 px</code> 中间字号（<code>FONT_COUNT: 3 → 2</code>）</strong>：只留 <code>22 px</code>（未选中）与 <code>24 px</code>（选中），静止视觉 100% 不变，直接砍掉 1 次建字体、<strong>24 个冷字形（-33%）</strong> 和 1/3 位图内存。</li>
            <li><strong>优化 <code>ensure_row_cache()</code> 与 <code>bake_pill_geometry()</code></strong>：Pass 1 栈缓存 16 个字形描述去重查表 + FreeType 传 <code>NULL</code> 消除无效 <code>lv_draw_buf_create</code>；半圆蒙版利用上下对称 + 内外快判 + 32 位运算提速 <strong>38 倍</strong>。</li>
            <li><strong>预解码 <code>settings_polygon.png</code> 为 1.4 KB 常驻 RAM 位图</strong>：静默替换 <code>menu-&gt;indicator</code> 图片源（暂停标脏），打开页面 0 Flash I/O、0 PNG 解码。</li>
            <li><strong><code>create_card()</code> 暂停标脏消除双倍脏区</strong>：创建、隐藏、设尺寸、居中全程包在 <code>lv_display_enable_invalidation(disp, false/true)</code> 内，既消除 <code>8,448 px</code> 幽灵脏区，又保证隐藏预创建产生 <strong>0 次 Flush</strong>。</li>
            <li><strong>首页空闲期渐进预热 + 全局动画避让（<code>lv_anim_count_running() == 0</code>）</strong>：首页稳定 <code>500 ms</code> 后隐藏预创建设置卡片，每 <code>180 ms</code> 调用 <code>inst_settings_menu_prewarm_step()</code> 仅预热 1 项（优先级：图标 → 首屏可见 5 行 → 其余 5 项，遇任何动画自动让路，完成后销毁定时器）。即便开机秒切抢跑，组件内预热也延后 <code>350 ms</code> 再按 <code>180 ms</code> 步进，不再撞车切页动画！</li>
          </ol>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">首次打开 1 秒窗口总耗时</div>
              <div class="metric-value">-74.1%</div>
              <div class="metric-sub">2.713 ms → 0.704 ms（接近二次打开 0.415 ms）</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">首帧 tick 0 耗时与脏区</div>
              <div class="metric-value">-64.5%</div>
              <div class="metric-sub">1.506 ms → 0.535 ms · 74,976 → 66,528 px</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">开机空闲预热刷屏干扰</div>
              <div class="metric-value">0 Flushes</div>
              <div class="metric-sub">静默内存预热，遇动画自动让路</div>
            </div>
          </div>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师优化经验提醒</div>
            1. <strong>脏区绝不是拆得越碎越好！</strong> 把 5 行拆成 5 个小脏区虽少画了 55% 像素，却让耗时反而从 <code>26.49 ms</code> 恶化到 <code>33.05 ms</code>——因为每多 1 个脏区就要多遍历一次首页对象树 + 多调一次 F101 G2D 同步。永远看真实耗时，别只看理论像素。<br>
            2. <strong>治理“首开 70% 尖峰”的关键是别把预热塞回同一个 1 秒采样窗！</strong> 首帧后 60ms 疯狂连烤 10 项只是把尖峰拉成长达 1 秒的 70% 高原；正确做法是<strong>等开机稳定 + 遇动画让路（<code>lv_anim_count_running() == 0</code>）+ 拉开 180ms 步进 + 隐藏静默 0 Flush</strong>。<br>
            3. <strong>优化前一定先做最小 A/B 对照</strong>：5 分钟实测就证明局部变色只占 6.2%，既保住了设计师最核心的视觉亮点，又集中火力把真正占 90% 的大头砍掉 61%~74%！
          </div>
        `,
      },
    ],
    checklist: [
      '我理解了 settings_menu 如何用环形相位 + 抛物线排版 + _clip_area 裁剪实现无限循环与局部变色，并牢记恢复裁剪区与负数取余规则。',
      '我明白了局部变色仅占 6.2% 的 A/B 实测结论，以及“单紧贴并集脏区”为何比“5 行独立脏区”更快。',
      '我掌握了砍掉无感字号 + 静默隐藏预创建 + 全局动画避让增量预热的冷启动削峰完整打法。',
    ],
  });
})();
