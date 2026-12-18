// 实战案例 02：首页左侧 Tab 菜单（instrument_meter_ui_tab_menu.c）实现原理与性能优化
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'case02-tab-menu',
    group: 'cases',
    num: 'C02',
    badge: '实战案例 02 · 首页导航动效',
    title: '首页左侧 Tab 菜单（tab_menu）：实现原理与 A8 预烘焙优化',
    shortDesc: 'CPU 水位线 · 单控件自绘 + 权重动画 · Android 类比与 API 表 · 耗时直降 59%',
    duration: '20 分钟',
    lead: '文件位置：<code>apps/instrument/views/chrome/instrument_meter_ui_tab_menu.c</code>。这是首页最左侧（<code>30×96</code>）的纵向旋钮导航栏：未选中项显示小灰圆点，选中项展开为白色单色图标，旋钮上下滚动时通过平滑权重过渡实现“圆点 ↔ 图标”的联动缩放与位移。本章先给出 F101 多动效 CPU 安全水位线，再以 <strong>Android 自定义 View 视角</strong>拆解它的代码实现原理与核心 API，最后详述如何将 60 次切换耗时从 <code>25.82 ms</code> 降至 <code>10.58 ms（-59%）</code> 并削平首次切换 60%+ 峰值。',
    goals: [
      '建立 F101 仪表在多动效并发场景下的 <strong>CPU 安全水位线标准</strong>（均值与峰值红线）',
      '理解为什么不用 6 个 <code>lv_image</code> 子控件，而是用<strong>单个自定义 <code>lv_obj_class_t</code> + <code>LV_EVENT_DRAW_MAIN</code> + 定点权重</strong>自绘',
      '掌握<strong>紧贴 A8 图标蒙版 + 复用缩放缓冲 + 内联 A8 圆点 + 空闲分帧预热</strong>的全套打法与资深嵌入式避坑经验',
    ],
    sections: [
      {
        id: 'case02-cpu-budget',
        heading: 'C2.1 先立工程标尺：F101 多动效并发时，CPU 多少以下才安全合理？',
        bodyHtml: `
          <p>在开始调优之前，资深嵌入式工程师一定会先定<strong>预算水位线（CPU Budget）</strong>。不同于手机 8 核处理器，F101 仪表主控在跑 LVGL UI 的同时，还要稳稳兜底 CAN 车辆报文解析、蓝牙通信、按键/旋钮采样、音频提示甚至投屏链路——<strong>UI 绝不能把 CPU 吃到接近 100%，否则会导致丢 CAN 帧、车速延迟或蓝牙断连</strong>。</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="F101 仪表 CPU 安全水位线参考">
            <table class="data-table">
              <thead>
                <tr>
                  <th>运行场景</th>
                  <th>建议平均 CPU</th>
                  <th>可接受瞬时峰值</th>
                  <th>工程判定与说明</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>静态待机 / 驻车无动效</strong></td>
                  <td><strong>≤ 15% ~ 20%</strong></td>
                  <td>≤ 25%</td>
                  <td>基础系统 + CAN/状态轮询底噪（F101 实测约 18%），LVGL 应处于 0 刷新静默态。</td>
                </tr>
                <tr>
                  <td><strong>单动效持续运行</strong><br>（如切 Tab 或连续翻设置菜单）</td>
                  <td><strong>≤ 30% ~ 35%</strong></td>
                  <td>≤ 45%</td>
                  <td>单动效持续运行压在 30%~35% 以内，手感才顺滑且不影响后台通信。</td>
                </tr>
                <tr>
                  <td><strong>多动效并发</strong><br>（车速/转速跳动 + 切 Tab/滚动 + 转向灯）</td>
                  <td><strong>≤ 45% ~ 55%</strong></td>
                  <td><strong>≤ 65%（偶发 &lt; 1s）</strong></td>
                  <td>留出至少 30%~40% 裕量给中断、通信协议栈与偶发高负载，防止掉帧与丢包。</td>
                </tr>
                <tr>
                  <td><strong>危险红线</strong></td>
                  <td><span class="badge-pill badge-off">&gt; 60% 持续</span></td>
                  <td><span class="badge-pill badge-off">≥ 70% 频繁</span></td>
                  <td>一旦进入红线（如首次切页飙到 60%~70%），极易出现肉眼可见卡顿或后台任务饥饿，必须排查削峰！</td>
                </tr>
              </tbody>
            </table>
          </div>
        `,
      },
      {
        id: 'case02-architecture',
        heading: 'C2.2 代码实现原理（单控件自绘 + 定点权重模型 + Android API 对照）',
        bodyHtml: `
          <p>如果你用 Android 写这样一个纵向 6 项导航栏，第一反应可能是放一个 <code>LinearLayout</code>，里面塞 6 个 <code>ImageView</code>，切 Tab 时用 <code>ValueAnimator</code> 改高度和透明度。但在嵌入式 LVGL 里，<code>tab_menu</code> 采用了<strong>性能更极致、内存更省的“单自定义 View 自绘模式”</strong>（完全等价于 Android 里的单个自定义 <code>View</code> 重写 <code>onDraw(Canvas)</code>）：</p>

          <h3>核心设计：定点权重模型（<code>ACTIVE_WEIGHT = 1024</code>）</h3>
          <ul>
            <li><strong>无子控件</strong>：整条菜单只有 <strong>1 个 <code>lv_obj_t</code> 对象</strong>（<code>tab_menu_t</code>），内部用静态数组 <code>slots[6]</code> 描述每个槽位的位置 <code>y</code>、当前边长 <code>size</code>、透明度 <code>opa</code>、动画权重 <code>weight</code> 与上一次紧贴包围盒 <code>box</code>。</li>
            <li><strong>权重守恒驱动联动</strong>：任意时刻，所有槽位的 <code>weight</code> 总和恒等于 <code>1024</code>（<code>ACTIVE_WEIGHT</code>）。静止时选中槽 <code>weight = 1024</code>（占 2 份高度 + 完整图标），其余槽 <code>weight = 0</code>（占 1 份高度 + 小圆点）。</li>
            <li><strong>快速连按无缝接续（不跳位）</strong>：按下方向键时，先调用 <code>lv_anim_delete(obj, animate_selection)</code> 终止旧动画，把当前帧每个槽位的实时 <code>weight</code> 存进 <code>slot-&gt;from</code>；随后 1 个 <code>lv_anim_t</code> 把 <code>progress</code> 从 <code>0 → 1024</code> 推进，旧槽权重按 <code>from * (1024 - progress) / 1024</code> 平滑归零，新选中槽吸收剩余全部权重 <code>1024 - weight_sum</code>。无论旋钮拧得多快，位置与透明度永远连续！</li>
          </ul>

          <div class="callout android">
            <div class="callout-title">Android 类比：为什么单控件自绘比 6 个子控件更香？</div>
            在 Android 里如果 <code>LinearLayout</code> 动画期每帧改 6 个子 <code>View</code> 的 <code>LayoutParams.height</code>，会触发 6 次 <code>requestLayout() → onMeasure() → onLayout()</code>；而写成一个自定义 <code>View</code>，在 <code>ValueAnimator.onAnimationUpdate</code> 里只算 6 个整数坐标、合并 1 个 <code>dirtyRect</code> 调 <code>invalidate(dirtyRect)</code>，最后在 <code>onDraw(Canvas)</code> 里 <code>canvas.drawBitmap()</code>，开销低了一个数量级！LVGL 的 <code>LV_EVENT_DRAW_MAIN</code> 正是这个思路。
          </div>

          <h3>核心 API 与 Android 对照表</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="tab_menu 核心 LVGL API 与 Android 对照表">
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
                  <td><code>lv_obj_class_t</code>（<code>.group_def = LV_OBJ_CLASS_GROUP_DEF_TRUE</code>）</td>
                  <td>注册自定义控件类 <code>tab_menu_class</code>，并声明支持加入 LVGL 焦点输入组以接收旋钮/方向键事件。</td>
                  <td>自定义 <code>View</code> 并在构造器里设置 <code>setFocusable(true)</code> 接收遥控器/旋钮按键。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_DRAW_MAIN</code> → <code>draw_slots()</code></td>
                  <td>渲染主绘制回调：遍历 <code>slots[0..count-1]</code>，先用 <code>lv_area_is_on(&amp;box, &amp;layer-&gt;_clip_area)</code> 剔除脏区外槽位，再绘制圆点与图标。</td>
                  <td>重写 <code>View.onDraw(Canvas)</code>，并通过 <code>canvas.quickReject(rect)</code> 跳过裁剪区外的子项。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_KEY</code> / <code>lv_obj_send_event(..., LV_EVENT_VALUE_CHANGED)</code></td>
                  <td>收到 <code>LV_KEY_UP/DOWN</code> 循环切换选中项，并发出值变化事件通知宿主（<code>home_v2.c</code>）切右侧卡片。</td>
                  <td>重写 <code>onKeyDown()</code> 响应按键，并回调 <code>OnTabSelectedListener.onTabChanged()</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_anim_t</code> + <code>lv_anim_path_ease_in_out</code> + <code>lv_anim_set_early_apply(&amp;a, false)</code></td>
                  <td>驱动 220ms 过渡动画（<code>0 → 1024</code>）；关闭 <code>early_apply</code> 避免启动瞬间多跑一帧无变化回调。</td>
                  <td><code>ValueAnimator.ofInt(0, 1024)</code> + <code>AccelerateDecelerateInterpolator</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_image_decoder_open(&amp;dsc, src, &amp;args)</code>（<code>no_cache = true</code>）</td>
                  <td>底层显式打开 PNG 解码器，一次性提取 Alpha 通道烘焙成紧贴 A8 蒙版后立刻关闭，不占用全局图片缓存。</td>
                  <td><code>BitmapFactory.decodeStream()</code> 解码后提取 <code>Bitmap.Config.ALPHA_8</code>，立刻 <code>recycle()</code> 原图。</td>
                </tr>
                <tr>
                  <td><code>lv_draw_image(layer, &amp;image, &amp;dst_area)</code>（<code>A8 + recolor</code>）</td>
                  <td>用单字节 A8 蒙版配合 <code>recolor = menu-&gt;icon_color</code>、<code>scale = LV_SCALE_NONE</code> 直走 LVGL 最快纯色混合路径。</td>
                  <td><code>canvas.drawBitmap(alphaMask, null, dstRect, tintPaint)</code>（带 <code>PorterDuffColorFilter</code>）。</td>
                </tr>
                <tr>
                  <td><code>lv_obj_invalidate_area(&amp;menu-&gt;obj, &amp;damage)</code></td>
                  <td>在 <code>layout_slots()</code> 中合并所有变化槽位的新旧紧贴包围盒，只提交 1 次精准局部脏区。</td>
                  <td><code>invalidate(damageRect)</code>（而不是全 View <code>invalidate()</code>）。</td>
                </tr>
                <tr>
                  <td><code>lv_timer_create(prewarm_cb, PREWARM_MS, menu)</code></td>
                  <td>首帧绘制完成（<code>menu-&gt;drawn = true</code>）后启动空闲分帧预热定时器，每 60ms 悄悄烘焙 1 个未显示槽位图标。</td>
                  <td><code>Looper.myQueue().addIdleHandler(...)</code> 或 <code>Handler.postDelayed()</code> 分批预加载资源。</td>
                </tr>
                <tr>
                  <td><code>inst_tab_menu_set_count / set_icon / set_selected / set_colors</code></td>
                  <td>对外组件 API：配置可见项数、替换自定义图标、以动画或直切方式选中目标项、更新主题配色。</td>
                  <td>自定义控件对外暴露的 <code>setTabCount()</code>、<code>setTabIcon()</code>、<code>selectTab(idx, anim)</code>。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">资深嵌入式工程师实现期经验提醒</div>
            1. <strong>构造期千万别急着解码默认 PNG！</strong> 看看 <code>tab_menu_constructor()</code>：它只把默认路径赋给 <code>slot-&gt;src</code> 并标为 <code>MASK_DIRTY</code>，直到首帧尺寸确定且宿主调用完 <code>inst_tab_menu_set_icon()</code> 后才按需解码——否则首页刚把第 4 槽换成音乐图标，构造期就已经白读了一遍默认 PNG！<br>
            2. <strong>自定义 <code>lv_obj_class_t</code> 析构函数（<code>destructor_cb</code>）必须成对清理 3 类资源</strong>：正在跑的动画（<code>lv_anim_delete</code>）、定时器（<code>lv_timer_delete</code>）、私有堆内存（<code>full_buf</code>/<code>anim_buf</code>/<code>owned_text</code>）。嵌入式 C 没有 GC，漏一个定时器就会在页面销毁后空指针崩溃（HardFault）！<br>
            3. <strong>能用 <code>uint8_t dot_inline[16*16]</code> 内联小数组就别 <code>malloc</code></strong>：256 字节直接嵌在结构体里，既零碎片又提高缓存局部性。
          </div>
        `,
      },
      {
        id: 'case02-opt',
        heading: 'C2.3 性能瓶颈排查与 6 项深度优化（25.82 ms → 10.58 ms，-59%）',
        bodyHtml: `
          <p><strong>优化前实机状态：</strong>经过初版重构后，切页平均 CPU 虽已从 45% 降到 34%、峰值 40%，但<strong>开机后前几次切页峰值仍冲到 60%+</strong>，且快速连按旋钮时菜单渲染耗时偏高。</p>

          <h3>排查出的 4 个深层瓶颈</h3>
          <ol>
            <li><strong>首次切换现场读 Flash 解码 PNG（60%+ 峰值的元凶）</strong>：图标 PNG（<code>64×64</code>）只有首次切到对应槽位时才触发文件系统读取 + PNG 解码，正好叠在切页动画第一帧里引爆峰值。</li>
            <li><strong>缩放 + 重着色命中 LVGL 最慢软渲染路径</strong>：动画过程中每个图标都在做尺寸缩放（<code>scale != 256</code>）且叠加 <code>recolor_opa = 255</code>，在 <code>lv_draw_sw_img.c</code> 里直接掉进 <code>transform_and_recolor()</code> 逐像素双线性采样 + 重着色慢路径！</li>
            <li><strong>未选中圆点走 <code>LV_RADIUS_CIRCLE</code> 软件圆角蒙版</strong>：哪怕只是几个 6~10 px 的小灰点，每帧都要分配圆角蒙版并按扫描行循环混合。</li>
            <li><strong>脏区含四周透明留白 + 快速连按残影未收敛 + <code>early_apply=1</code></strong>：快速连按旋钮时，4~6 个槽位同时带着极微弱透明度残影互相标脏，且动画启动瞬间多跑一次无变化首帧。</li>
          </ol>

          ${C.diagramCard(
            'assets/diagrams/tab_menu_a8_pipeline.svg',
            '图 C2-1：首页左侧 Tab 菜单优化全景 — 告别 64×64 PNG 慢路径与首次解码 60%+ 尖峰',
            '点击可放大。核心思想：纯单色图标不需要存 4 字节/像素的 ARGB8888，剥离出紧贴墨迹的 1 字节/像素 A8 蒙版即可通吃静止与动画！'
          )}

          <h3>落地的 6 项核心修改</h3>
          <ul>
            <li><strong>① 紧贴墨迹 A8 图标蒙版预烘焙（<code>ensure_slot_mask</code>）</strong>：解码 PNG 一次（<code>no_cache = true</code>），剥离无用 RGB 只提取 Alpha 通道，按面积盒滤波缩放到静止 <code>icon_size</code>（约 22px）并裁掉四周透明空白，生成紧贴 <code>ink_w × ink_h</code> 的 A8 蒙版。静止态以 <code>scale = LV_SCALE_NONE</code> 直走 <code>lv_draw_sw_img.c</code> 零变换 A8 快路径！</li>
            <li><strong>② 动画中间帧复用缩放缓冲（<code>slot-&gt;anim_buf</code>）</strong>：动画中缩放时直接用预分配的 <code>anim_buf</code> 做定点缩图，产出无变换 A8 贴图直出——彻底绕开 <code>transform_and_recolor()</code>，全程 0 次堆 <code>malloc/free</code>。</li>
            <li><strong>③ 预烘焙 4×4 超采样 A8 抗锯齿圆点</strong>：直径 ≤16 px 直接内联在结构体 <code>dot_inline[256]</code> 里（0 堆分配），用 1 次 A8 贴图取代 <code>LV_RADIUS_CIRCLE</code> 扫描行蒙版。</li>
            <li><strong>④ 首帧后空闲分帧预热定时器（<code>PREWARM_MS = 60</code>）</strong>：启动后每 60 ms 悄悄烘焙 1 个未显示的图标，全部烤完自动销毁定时器——彻底削平开机前几次切换 60%+ 峰值。</li>
            <li><strong>⑤ 紧贴墨迹包围盒精准标脏（<code>slot_tight_box</code>）</strong>：只标脏图标真实墨迹新旧并集，不再重绘图标四周透明留白。</li>
            <li><strong>⑥ 快速连按残余权重收敛（<code>RESIDUAL_SNAP = 64</code>）+ <code>early_apply = false</code> + <code>FRAME_MS = 50</code></strong>：快速连按时把低于 ~6% 透明度的残影槽直接归零收敛，避免 4~6 个槽位同时重绘；中间帧 50ms 限帧直接砍掉 F101 多余的 1.536 MB 整屏刷缓存次数。</li>
          </ul>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">Tab 菜单 60 次切换中位耗时</div>
              <div class="metric-value">-59.0%</div>
              <div class="metric-sub">25.82 ms → 10.58 ms</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">首次切换 60%+ 峰值</div>
              <div class="metric-value">已削平</div>
              <div class="metric-sub">空闲 60ms 分帧预烘焙取代现场读 Flash</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">动画期热路径堆分配</div>
              <div class="metric-value">0 次</div>
              <div class="metric-sub">复用 anim_buf + 内联 A8 圆点</div>
            </div>
          </div>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师优化经验提醒</div>
            1. <strong>看到“单色图标 + <code>recolor</code> + <code>scale != 256</code>”立刻亮红灯！</strong> 在无 GPU 硬件加速的 LVGL 9 板上，这三个属性同时出现一定会触发最慢的软件双线性重着色路径。只要图标是纯单色（细节全靠 Alpha 表达），转成紧贴 <code>A8</code> 蒙版永远是降维打击。<br>
            2. <strong>快速连按（Burst Input）一定要单独建压测用例！</strong> 单步切换看着很流畅的组件，旋钮一秒连拧 5 格时，很容易因为旧动画残留的微弱透明度让 4~6 个槽位同时标脏。像 <code>RESIDUAL_SNAP = 64</code> 这种极小阈值收敛，肉眼零感知，却能把连按期刷屏面积砍半。
          </div>
        `,
      },
    ],
    checklist: [
      '我记住了 F101 仪表在待机、单动效、多动效并发下的 CPU 均值与峰值安全水位线。',
      '我理解了 tab_menu 单自定义控件 + 1024 守恒权重模型的实现原理及对应的 LVGL / Android API 对照。',
      '我掌握了紧贴 A8 图标蒙版、anim_buf 复用、内联 A8 圆点、空闲分帧预热与快速连按残影收敛的优化套路。',
    ],
  });
})();
