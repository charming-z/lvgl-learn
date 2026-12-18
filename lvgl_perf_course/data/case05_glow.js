// 实战案例 05：右上角光晕组件（instrument_meter_ui_glow.c）实现原理、去色带与性能优化
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'case05-glow',
    group: 'cases',
    num: 'C05',
    badge: '实战案例 05 · 氛围光晕与画质优化',
    title: '右上角光晕（glow）：实现原理、消除同心色带与零增耗优化',
    shortDesc: '离线 A8 蒙版动态染色 · Q4 双趟分离滤波 + 8×8 Bayer 抖动 · 5 条带紧贴标脏 · 0 额外常驻内存',
    duration: '20 分钟',
    lead: '文件位置：<code>apps/instrument/views/widgets/instrument_meter_ui_glow.c</code> + <code>instrument_meter_ui_glow_mask.h</code>。这是二级页面右上角的氛围光晕层（<code>396×320</code>），贴在背景与前景内容之间，随驾驶模式在蓝（舒适）、绿（省电）、红（运动）之间平滑渐变。本案例极有代表性：它展示了一个典型的嵌入式视觉难题——<strong>“屏幕上光晕出现明显的一圈一圈同心色带（Color Banding），如何在不拖垮 F101 CPU、不增加常驻 RAM 的前提下让过渡变得丝滑？”</strong>',
    goals: [
      '从 Android 视角理解<strong>离线单通道 A8 蒙版 + 运行期 <code>recolor</code> 动态染色 + 5 条带阶梯脏区</strong>为什么比 3 张彩色 PNG 省 92% 内存',
      '彻底看懂嵌入式暗色渐变出现“一圈圈硬色带”的 3 重物理与数字根源（8-bit 源图阶跃 + 阈值断崖 + 物理屏 RGB666/RGB565 量化）',
      '掌握<strong>加载期一次性 Q4 双趟分离盒式滤波 + 8×8 有序 Bayer 抖动 + 边界 4px 软羽化 + <code>no_cache=true</code> 零增 RAM</strong> 的工业级解法',
    ],
    sections: [
      {
        id: 'case05-architecture',
        heading: 'C5.1 代码实现原理（A8 蒙版染色 + 5 条带标脏 + Android API 对照）',
        bodyHtml: `
          <p>Android 工程师要做右上角随主题变色的柔和光晕，常见做法是用 <code>RadialGradient</code> 实时画，或者放 3 张不同颜色的半透明 PNG。但在无 GPU 的 F101 板上：<strong>实时算 <code>396×320</code> 径向渐变（12.6 万次开方）每帧会把 CPU 打满；放 3 张 ARGB8888 PNG 则要吃掉 <code>396×320×4×3 ≈ 1.52 MB</code> 内存！</strong></p>
          <p><code>inst_glow</code> 采用了最经典的嵌入式图形解法——<strong>“离线 A8 灰度透明度蒙版 + 运行期硬件/软件纯色 <code>recolor</code> + 离线预计算 5 条阶梯有效区域”</strong>：</p>

          <h3>3 个核心实现要点</h3>
          <ol>
            <li><strong>1 张 126 KB 的 A8 蒙版（<code>bg_glow.bin</code>）通吃任意颜色</strong>：
              <ul>
                <li>通过离线脚本 <code>tools/convert_glow.py</code> 把设计师的光晕图转成单通道 <code>396×320</code> 的 <code>LV_COLOR_FORMAT_A8</code> 文件（仅 1 字节/像素 = <code>126,720 B</code>，且只保留 Alpha 衰减形状）。</li>
                <li>运行时在 <code>LV_EVENT_DRAW_MAIN</code> 中以 <code>recolor = glow-&gt;color</code>、<code>recolor_opa = LV_OPA_COVER</code> 贴图——只需换一个 24 位 RGB 颜色值，就能瞬间变成蓝/绿/红或任意中间过渡色，相比 3 张彩色 ARGB 图狂省 <strong>92% RAM</strong>！</li>
              </ul>
            </li>
            <li><strong>放在背景与前景之间 + 静止 0 定时器</strong>：
              <ul>
                <li>在 <code>home_v2.c</code> 中，<code>home-&gt;glow</code> 创建在 <code>home-&gt;bg</code> 之后、<code>home-&gt;frame</code>（顶栏/卡片/车速面板）之前，使用 <code>LV_ALIGN_TOP_RIGHT</code> 紧贴屏幕右上角。</li>
                <li>颜色静止时<strong>不创建任何定时器、不触发任何重绘</strong>；仅当驾驶模式变化调用 <code>inst_glow_set_color(..., LV_ANIM_ON)</code> 时启动一段 400ms 动画，并在结束时发出 <code>LV_EVENT_READY</code>。</li>
              </ul>
            </li>
            <li><strong>阶梯 5 条带局部标脏（<code>glow_regions[]</code>）+ 10 FPS 限帧</strong>：
              <ul>
                <li>因为光晕呈右上角扇形扩散，<code>396×320</code> 矩形的左下角有 <strong>33.8% 的像素全是透明零值</strong>。离线脚本同步在 <code>instrument_meter_ui_glow_mask.h</code> 生成了 5 条自上而下逐渐收窄的水平条带（总面积 <code>83,840 px</code> vs 整框 <code>126,720 px</code>）。</li>
                <li>换色（<code>apply_color</code>）和切页显隐（<code>inst_glow_set_visible</code>）都只标脏这 5 条带；且 <code>home_v2.c</code> 通过 <code>inst_glow_set_fps(home-&gt;glow, 10)</code> 把变色帧率限制在 10 FPS（<code>interval_ms = 100ms</code>），防止大面积半透明混合打满 CPU。</li>
              </ul>
            </li>
          </ol>

          <h3>核心 API 与 Android 对照表</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="glow 核心 LVGL API 与 Android 对照表">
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
                  <td><code>lv_obj_class_t</code> + <code>lv_obj_set_align(..., LV_ALIGN_TOP_RIGHT)</code></td>
                  <td>注册自定义控件 <code>glow_class</code>（默认 <code>396×320</code>），贴父容器右上角；析构时递减引用计数 <code>shared_mask_refs</code>，归零才释放共享蒙版。</td>
                  <td>自定义 <code>View</code>（<code>layout_gravity="top|end"</code>），使用静态引用计数缓存共享 <code>Bitmap</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_image_decoder_open(&amp;dsc, path, &amp;args)</code>（<code>no_cache = true</code>）</td>
                  <td>直接解码 <code>bg_glow.bin</code> 到临时缓冲但不写进 LVGL 全局图片缓存，完成滤波/抖动后立刻 <code>lv_image_decoder_close(&amp;dsc)</code> 释放。</td>
                  <td><code>BitmapFactory.decodeStream()</code> 临时解码并手动处理像素，处理完立刻 <code>recycle()</code>，避免 Glide/LruCache 存双份。</td>
                </tr>
                <tr>
                  <td><code>lv_draw_image(layer, &amp;image, &amp;bounds)</code>（<code>A8 + recolor</code>）</td>
                  <td>在 <code>glow_event(LV_EVENT_DRAW_MAIN)</code> 中将共享 A8 蒙版按 <code>glow-&gt;color</code> 实时着色混合到背景上。</td>
                  <td><code>paint.setColorFilter(new PorterDuffColorFilter(color, SRC_IN)); canvas.drawBitmap(alphaMask, x, y, paint);</code></td>
                </tr>
                <tr>
                  <td><code>lv_color_mix(target, from, value)</code> + <code>lv_anim_t</code></td>
                  <td>动画回调里按 <code>0..255</code> 进度线性混合起止 RGB 颜色，并用 <code>lv_tick_elaps() &lt; glow-&gt;interval_ms</code> 限制最大 10 FPS。</td>
                  <td><code>ArgbEvaluator</code> + <code>ValueAnimator</code>，配合时间节流控制重绘帧率。</td>
                </tr>
                <tr>
                  <td><code>lv_obj_invalidate_area(obj, &amp;band)</code></td>
                  <td>循环提交 <code>glow_regions[0..4]</code> 5 条紧贴条带，跳过左下角 34% 透明区域，既省绘制面积又避免与左侧卡片合并误伤顶栏。</td>
                  <td>对 5 个精确子矩形分别调用 <code>invalidate(bandRect)</code>，避开左下角透明死区。</td>
                </tr>
                <tr>
                  <td><code>inst_glow_set_visible(obj, visible)</code></td>
                  <td>首页 ↔ 二级页切页专用显隐接口：隐藏前先停动画并只按 5 条带标脏，再用 <code>lv_display_enable_invalidation(false/true)</code> 静默切 <code>HIDDEN</code> 标志。</td>
                  <td>先 <code>invalidate(5 bands)</code> 再静默切 <code>View.GONE/VISIBLE</code>，防止整块 <code>396×320</code> 边界吞并邻居脏区。</td>
                </tr>
                <tr>
                  <td><code>inst_glow_prewarm(obj)</code></td>
                  <td>供首页空闲定时器静默调用，提前完成 <code>bg_glow.bin</code> 读取、Q4 滤波与 Bayer 抖动，消除首次进二级页时的解码尖峰。</td>
                  <td>首页 <code>IdleHandler</code> 提前把光晕 <code>Bitmap</code> 预处理就绪。</td>
                </tr>
                <tr>
                  <td><code>inst_glow_set_color / set_duration / set_fps</code></td>
                  <td>对外组件 API：触发变色（支持 <code>LV_ANIM_ON/OFF</code>）、设置渐变时长、配置最高刷新帧率（1~60 FPS）。</td>
                  <td><code>animateToColor(color)</code>、<code>setDuration(ms)</code>、<code>setMaxFps(fps)</code>。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">资深嵌入式工程师实现期经验提醒</div>
            1. <strong>半透明氛围层绝不能放在前景控件之后（或让前景控件的脏区频繁穿越它）！</strong> 光晕放在最底层背景与前景之间，且静止时 0 刷新；在首页不显示时直接 <code>HIDDEN</code>，保证高频跳动的车速、双表、音乐卡片绝不额外叠加一层全屏光晕混合。<br>
            2. <strong>用 <code>no_cache = true</code> 防止“内存翻倍刺客”！</strong> 如果你既用 LVGL 默认解码缓存打开 <code>bg_glow.bin</code>（缓存一份 126 KB），自己又拷贝出一份处理后的 <code>shared_mask_buf</code>（再占 126 KB），内存就会凭空多吃一倍！传 <code>args.no_cache = true</code> 并在拷贝完立刻 <code>close</code>，就能做到<strong>零额外常驻内存</strong>。
          </div>
        `,
      },
      {
        id: 'case05-optimization',
        heading: 'C5.2 画质与性能双优化：彻底消除“一圈一圈”同心色带（0 增 RAM、0 增 CPU）',
        bodyHtml: `
          <p><strong>真机痛点：</strong>光晕在实际 F101 屏幕上显示时，呈现出非常明显的<strong>一圈一圈同心环状色带（Color Banding）</strong>，边缘过渡非常生硬。为什么在电脑设计稿里很柔和的光晕，一上嵌入式屏幕就变成“等高线”？</p>

          <h3>深挖根源：3 重叠加导致的“等高线效应”</h3>
          <ol>
            <li><strong>8-bit 源蒙版的低灰度整数阶梯 + <code>0 → 4</code> 断崖</strong>：暗色光晕外围 Alpha 值分布在 <code>0..60</code> 的窄区间，跨度超过 200 px，意味着每隔十几像素 Alpha 只能跳 1 个整数；更糟的是离线源图在最外沿存在从 <code>4</code> 直接掉到 <code>0</code> 的阈值断崖，形成肉眼极敏感的硬边界圈。</li>
            <li><strong>暗底 RGB 乘法二次压缩</strong>：当光晕主色（如蓝 <code>#336DE0</code>）的红绿通道本身只有几十时，乘以低 Alpha 后有效色阶被进一步压扁。</li>
            <li><strong>嵌入式物理屏显量化放大（RGB666 / RGB565）</strong>：很多车规/工控 TFT 屏接口或颜色通道实际只有 6-bit（64 级）甚至 5-bit（32 级），把原本微小的 1~2 级灰度差彻底放大成刺眼的同心环！</li>
          </ol>

          ${C.diagramCard(
            'assets/diagrams/glow_banding_dither.svg',
            '图 C5-1：同心色带成因剖面 + 加载期一次性 Q4 双趟滤波 & 8×8 Bayer 有序抖动 + 5 条带紧贴标脏',
            '点击可放大。所有算法全部在 ensure_glow_mask() 加载时执行一次，渲染期仍旧是 1 次纯 A8 贴图，0 运行期性能损耗！'
          )}

          <h3>核心解法：加载期一次性预处理（纯整型、零浮点、零运行期增耗）</h3>
          <ol>
            <li><strong>① 升精度到 <code>Q4</code>（×16 亚灰度）+ 2 趟分离盒式滤波（<code>smooth_q4_separable</code>）</strong>：
              <ul>
                <li>先把 8-bit 蒙版左移 4 位升到 <code>uint16_t</code>（<code>Q4</code> 定点），再用半径 <code>BLUR_RADIUS = 3</code>（7×7 窗口）做 <strong>2 趟“先水平、后垂直”的分离滑动窗口平均</strong>（根据中心极限定理，2 趟盒式滤波即形成柔和近似高斯核，且每个像素仅 1 次加减 + 1 次除法，复杂度与半径无关 <strong>O(1)/像素</strong>！）。</li>
                <li><strong>边界策略非常讲究</strong>：屏幕右侧与顶边贴屏夹紧（Clamp），保持右上角光源中心亮度不衰减；左侧与底边外缘补 0，自然磨平外围 <code>0 → 4</code> 断崖！</li>
              </ul>
            </li>
            <li><strong>② 8×8 有序 Bayer 抖动（<code>bayer8[8][8]</code>，<code>DITHER_SPAN = 8</code>，±4 Alpha）</strong>：
              <ul>
                <li>把 <code>Q4</code> 亚灰度量化回 8-bit 之前，叠加 8×8 有序 Bayer 抖动偏移：<code>delta_q4 = ((2 * bayer8[y&amp;7][x&amp;7] - 63) * DITHER_SPAN) / 8</code>。</li>
                <li><strong>为什么选 8×8 有序 Bayer，而不是随机噪声（White Noise）？</strong> 随机噪声在暗背景上会产生明显的“沙粒脏点”；而 8×8 有序 Bayer 具有最高空间频率分布，经人眼空间低通平均后呈现丝滑连续渐变，且 <code>±4</code> Alpha 幅度刚好足以同时击碎 <strong>8-bit、6-bit（RGB666）和 RGB565</strong> 三种色深下的同心色带！</li>
              </ul>
            </li>
            <li><strong>③ <code>glow_regions[]</code> 严格零值守卫 + 4px 内缘软羽化</strong>：
              <ul>
                <li>滤波会向外扩散几像素，如果不加约束，一旦溢出 <code>glow_regions[]</code> 之外，换色时这几像素不会被标脏就会留下<strong>永久残影</strong>！</li>
                <li>因此回写 <code>out[]</code> 时严格判断 <code>if (x &lt; rx1 || x &gt; rx2) drow[x] = 0</code>，并对紧贴分区左缘和底缘的 4 像素做线性软羽化（<code>vq4 = vq4 * dist / 4</code>），既保证 <strong>0 残影</strong> 又杜绝硬切线。</li>
              </ul>
            </li>
            <li><strong>④ 极低内存安全回退 + 切页紧贴显隐与空闲预热</strong>：
              <ul>
                <li>临时 <code>work_q4</code>（253 KB）在预处理结束立刻 <code>lv_free()</code> 释放；若极端低内存申请失败，自动优雅降级为“原地 8×8 Bayer 抖动”绝不崩溃。</li>
                <li>配合 <code>inst_glow_set_visible()</code>（仅标脏 5 条带，不把左下空白和顶部左半状态栏拖进脏区）与首页空闲期 <code>inst_glow_prewarm()</code>（首次进二级页 0 解码尖峰），把交互切换期的性能开销压到最低。</li>
              </ul>
            </li>
          </ol>

          <div class="code-block">
            <div class="code-header"><span>instrument_meter_ui_glow.c — 边界守卫 + 4px 软羽化 + 8×8 有序 Bayer 抖动核心循环</span><span class="code-tag-good">纯整型零浮点</span></div>
            <pre><code>/* 严格保持 glow_regions 之外为 0，并对分区左缘/底缘做 4px 软羽化，杜绝断层与换色残影。 */
if (x &lt; rx1 || x &gt; rx2 || srow[x] == 0) {
    drow[x] = 0;
    continue;
}
int32_t vq4 = (int32_t)srow[x];
if (x - rx1 &lt; 4)
    vq4 = vq4 * (x - rx1) / 4;
if (MASK_H - 1 - y &lt; 4)
    vq4 = vq4 * (MASK_H - 1 - y) / 4;
int32_t delta_q4 = ((2 * (int32_t)brow[x &amp; 7] - 63) * DITHER_SPAN) / 8;
int32_t val = (vq4 + delta_q4 + 8) &gt;&gt; 4;
drow[x] = (uint8_t)LV_CLAMP(0, val, 255);</code></pre>
          </div>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">5 色渐变动画渲染耗时</div>
              <div class="metric-value">0 增耗</div>
              <div class="metric-sub">21.33 ms → 20.84 ms（完全一致）</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">净增常驻 RAM</div>
              <div class="metric-value">0 Bytes</div>
              <div class="metric-sub">no_cache 替代 LVGL 缓存副本（共享 126 KB）</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">色带消除 &amp; 换色残影</div>
              <div class="metric-value">0 残影</div>
              <div class="metric-sub">8-bit / RGB666 / RGB565 全色深丝滑过渡</div>
            </div>
          </div>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师画质与性能双赢心法</div>
            1. <strong>在嵌入式暗色 UI 上遇到色带，第一反应不是要求硬件换 10-bit 屏，而是上“有序 Bayer 抖动”！</strong> 几乎所有车载/仪表暗色渐变背景（包括本工程 <code>home_v2.c</code> 的 <code>rasterize_background</code>）都用 Bayer 抖动在低色深屏幕上“骗过人眼”实现类 10-bit 顺滑过渡，成本只是加载时的一小段整型查表循环。<br>
            2. <strong>画质增强必须追求“离线/加载期一次性算完，运行期 0 额外开销”</strong>：把滤波和抖动烘焙进 A8 蒙版后，每帧渲染仍然是一条极速 <code>lv_draw_image</code>，绝不给 30FPS 渲染主循环加哪怕 1 微秒负担。<br>
            3. <strong>任何滤波/膨胀操作碰上“局部标脏区域表”时，必须加硬边界守卫！</strong> 这是嵌入式老手最容易救命的一条经验：模糊半径 <code>BLUR_RADIUS = 3</code> 跑两趟会把非零像素外扩 6px，如果不严格截断在 <code>glow_regions[]</code> 内并做内缩软羽化，动画换色后必然在边缘留下一圈擦不掉的彩色残影！
          </div>
        `,
      },
    ],
    checklist: [
      '我理解了 glow 为何用 1 张 126KB A8 蒙版 + 动态 recolor + 5 条带标脏，而不是 3 张彩色 PNG 或实时径向渐变。',
      '我明白了暗色同心色带的 3 重成因，以及加载期一次性 Q4 双趟分离盒式滤波 + 8×8 有序 Bayer 抖动为何能做到 0 增 RAM、0 增运行期 CPU。',
      '我记住了滤波后必须严格守卫 glow_regions[] 边界 + 内缘羽化以杜绝换色残影，并用 no_cache=true 避免内存双份占用。',
    ],
  });
})();
