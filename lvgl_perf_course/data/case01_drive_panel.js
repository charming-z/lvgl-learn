// 实战案例 01：行驶信息面板（instrument_meter_ui_drive_panel.c）代码实现原理与深度性能优化
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'case01-drive-panel',
    group: 'cases',
    num: 'C01',
    badge: '实战案例 01 · 核心高频页',
    title: '行驶信息面板（drive_panel）：代码实现原理与深度优化',
    shortDesc: '组合自定义控件 · Android 类比与 API 表 · 刷屏直降 43%~69% · 双比例字体槽位缓存',
    duration: '25 分钟',
    lead: '文件位置：<code>apps/instrument/views/dashboard/instrument_meter_ui_drive_panel.c</code>。这是整车仪表盘刷新频率最高的核心视觉区——骑行态每秒频繁跳动 140px 大号车速数字（百/十/个位 + km/h 单位）及双圆弧仪表（功率 W%、转速 rpm），驻车态展示 178px 超大档位字母（P / R / --），进入二级页后切换为 176×115 精简模式。本章先从 <strong>Android 视角</strong>拆解它的代码实现原理与核心 API，再逐项复盘在“逐像素视觉 100% 一致”前提下落地的深度性能优化。',
    goals: [
      '从 Android 自定义 <code>ViewGroup</code> 视角看懂 LVGL <code>lv_obj_class_t</code> 组合控件的构造、布局、事件与销毁全链路',
      '掌握 <code>lv_label</code> 默认 <code>ext_draw_size</code>（扩展区）如何膨胀脏区并误伤邻居，以及如何用<strong>墨迹盒并集标脏 + 紧贴裁剪容器</strong>把刷屏直降 43%~69%',
      '掌握 <strong>FreeType 按态懒加载 + 双比例槽位缓存 + 先建后删</strong> 与 <strong>状态分离管理（Diff Guard + 隐藏态延后）</strong> 的嵌入式实战模板',
    ],
    sections: [
      {
        id: 'case01-architecture',
        heading: 'C1.1 代码实现原理（控件树架构 + Android 类比 + 核心 API 表）',
        bodyHtml: `
          <p>对于熟悉 Android 的工程师来说，<code>inst_drive_panel</code> 最容易理解的定位就是<strong>一个自定义的组合式 <code>ViewGroup</code>（类似自定义 <code>FrameLayout</code> / <code>ConstraintLayout</code>）</strong>：它内部不自己手画像素，而是组装了 4 组 LVGL 子控件，由父容器在 <code>LV_EVENT_SIZE_CHANGED</code> 时按设计基准 <code>352×230</code> 等比算出所有子控件的像素坐标与字号。</p>

          ${C.diagramCard(
            'assets/diagrams/drive_panel_architecture.svg',
            '图 C1-0：行驶信息面板（drive_panel）控件树架构、状态分离与双比例 FreeType 槽位缓存',
            '点击可放大。左图展示组合控件的父子层级与裁剪分工，右图展示数据/渲染分离以及首页 ↔ 二级页的双比例字体缓存机制。'
          )}

          <h3>为什么拆成这 4 组子控件？</h3>
          <ul>
            <li><strong><code>speed_area</code> + <code>digits[3]</code>（3 个独立数位槽）</strong>：而不是 1 个 <code>lv_label</code> 显示 <code>"120"</code>。拆成百/十/个位固定宽槽位后，<code>120 → 121</code> 只会刷新个位，百位和十位纹丝不动；外层 <code>speed_area</code> 负责裁掉 140px 字体上下多余的透明行高。</li>
            <li><strong><code>gear_area</code> + <code>gear_label</code></strong>：178px 超大档位文字（<code>P</code> / <code>R</code> / <code>--</code>）同样包一层紧贴墨迹的裁剪窗口，骑行态整块 <code>HIDDEN</code>，驻车/倒档/未知态才显示。</li>
            <li><strong><code>unit</code>（<code>km/h</code>）</strong>：独立于速度区下方，支持通过 <code>inst_drive_panel_set_unit()</code> 切换单位而不触发车速数字重绘。</li>
            <li><strong><code>power.gauge</code> &amp; <code>rpm.gauge</code></strong>：复用两个 <code>inst_live_gauge</code> 自定义圆弧子组件；仅在「骑行态 &amp;&amp; 非精简模式」可见，且与 <code>unit</code> 共享同一份 FreeType 字体句柄。</li>
          </ul>

          <h3>核心 API 与 Android 对照表</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="drive_panel 核心 LVGL API 与 Android 类比表">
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
                  <td><code>lv_obj_class_t</code> +<br><code>lv_obj_class_create_obj()</code> / <code>init_obj()</code></td>
                  <td>声明自定义类 <code>panel_class</code>（指定 <code>instance_size = sizeof(drive_panel_t)</code>、构造/析构/事件回调），一次性分配含私有字段的控件实例。</td>
                  <td>继承 <code>ViewGroup</code> 定义自定义 View 类，并重写构造函数、<code>onDetachedFromWindow()</code>。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_SIZE_CHANGED</code> → <code>layout_panel()</code></td>
                  <td>父容器尺寸变化（如首次布局、分辨率切换或切入二级页缩至 <code>176×115</code>）时重算等比缩放 <code>scale</code> 与子控件位置。</td>
                  <td>重写 <code>ViewGroup.onSizeChanged(w, h, oldw, oldh)</code> 触发 <code>onLayout()</code>。</td>
                </tr>
                <tr>
                  <td><code>LV_EVENT_REFR_EXT_DRAW_SIZE</code></td>
                  <td>在 LVGL 询问“控件需要在外框外额外扩多少绘制区”时将 <code>*size = 0</code> 清零，消除 <code>lv_label</code> 默认 <code>font_h/4</code> 外溢。</td>
                  <td>类似禁止 View 超出边界绘制，把 <code>invalidate</code> 的扩张边距强制归零。</td>
                </tr>
                <tr>
                  <td><code>lv_font_get_glyph_dsc()</code></td>
                  <td>只查字形度量（<code>box_w/h</code>、<code>ofs_x/y</code>、<code>adv_w</code>）不取像素，用来一次性预计算 <code>'0'..'9','-'</code> 的真实墨迹框 <code>digit_boxes[]</code>。</td>
                  <td><code>Paint.getTextBounds(text, 0, len, rect)</code> 测量文字紧贴墨迹边界。</td>
                </tr>
                <tr>
                  <td><code>lv_display_enable_invalidation(disp, false/true)</code> + <code>lv_obj_invalidate_area()</code></td>
                  <td>修改单个数字文本前先暂停默认整槽标脏，改完后只手动提交「旧字形墨迹 ∪ 新字形墨迹」的精确矩形。</td>
                  <td>跳过默认 <code>TextView.setText()</code> 引起的整控件 <code>invalidate()</code>，改用精确 <code>invalidate(dirtyRect)</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_label_set_text_static()</code></td>
                  <td>让标签直接引用静态常量 <code>"0".."9"</code> 或内置数组 <code>panel-&gt;unit_text</code>，避免每次改文本都 <code>malloc/free</code>。</td>
                  <td>复用意图池里的常量 <code>CharSequence</code>，不在 <code>onDraw</code> / 高频回调里 <code>new String()</code>。</td>
                </tr>
                <tr>
                  <td><code>lv_obj_add_flag(..., LV_OBJ_FLAG_HIDDEN)</code></td>
                  <td>隐藏前导空数位、非当前态的档位/速度区以及精简模式下的双表，让 LVGL 渲染遍历直接跳过。</td>
                  <td><code>view.setVisibility(View.GONE)</code>。</td>
                </tr>
                <tr>
                  <td><code>inst_drive_panel_set_speed / set_state / set_compact / set_power / set_rpm</code></td>
                  <td>对外业务 API：分别设置车速、行驶态（D/P/R/未知）、二级页精简态与功率/转速采样，内部做 Diff 去重与脏态分离。</td>
                  <td>自定义 View 暴露的 <code>setSpeed()</code>、<code>setState()</code>、<code>setCompactMode()</code> 数据绑定方法。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">资深嵌入式工程师实现期经验提醒</div>
            1. <strong>千万别在嵌入式仪表上为了省事只放 1 个车速 <code>lv_label</code></strong>：Android 上一个 <code>TextView</code> 改文字有 GPU 兜底根本无感，但 F101 纯软渲染下 140px 三位数重画一次要混合 25,000+ 像素并申请 3 次 12.5KB 临时缓冲。高频大数字必须<strong>按数位拆槽 + 固定基线与步进</strong>。<br>
            2. <strong>纯展示子控件创建后第一时间“清样式、去交互”</strong>：立刻调用 <code>lv_obj_remove_style_all()</code> 并去掉 <code>LV_OBJ_FLAG_SCROLLABLE | LV_OBJ_FLAG_CLICKABLE</code>。F101 关掉了 <code>LV_OBJ_STYLE_CACHE</code>，默认主题样式表越干净，每帧样式查表越快。<br>
            3. <strong>能用整数定点缩放（<code>scale = 256</code> 为 1×）就别在布局公式里用 <code>float</code></strong>：<code>(value * scale + 128) / 256</code> 既避免浮点精度抖动，在无硬浮点或轻量 MCU 上也更高效。
          </div>
        `,
      },
      {
        id: 'case01-metrics',
        heading: 'C1.2 优化战果总览（实测数据 + 像素级回归验证）',
        bodyHtml: `
          <p>在 <code>1024×600</code>（及 <code>800×480</code> / <code>640×384</code> 多分辨率）下，我们抓取了优化前后所有状态与车速跳变的真实 Flush 脏区像素数，并对比了整屏帧缓冲区的 <strong>SHA-256 哈希值——结果 100% 逐像素一致（0 像素偏差）</strong>：</p>

          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">个位数字跳变（0 → 9）</div>
              <div class="metric-value">-43.4%</div>
              <div class="metric-sub">16,416 px → 9,288 px</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">3 位数归零（120 → 0）</div>
              <div class="metric-value">-33.2%</div>
              <div class="metric-sub">24,732 px → 16,516 px（未变位跳过）</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">档位切换（P → --）</div>
              <div class="metric-value">-69.4%</div>
              <div class="metric-sub">55,200 px → 16,884 px</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">首页 ↔ 二级页字体重建</div>
              <div class="metric-value">0 次</div>
              <div class="metric-sub">font_slots[2] 双比例常驻缓存</div>
            </div>
          </div>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="drive_panel 优化前后刷屏像素对比表">
            <table class="data-table">
              <thead>
                <tr>
                  <th>实测刷新场景</th>
                  <th>优化前 Flush 像素</th>
                  <th>优化后 Flush 像素</th>
                  <th>像素降幅</th>
                  <th>核心原因</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>车速个位变化 <code>0 → 9</code></td>
                  <td><code>16,416 px</code>（152×108）</td>
                  <td><code>9,288 px</code>（86×108）</td>
                  <td><strong>-43.4%</strong></td>
                  <td>清零 <code>ext_draw_size</code>，不再向左误伤十位、不再向下误伤单位</td>
                </tr>
                <tr>
                  <td>车速两位变化 <code>34 → 99</code> / <code>9 → 34</code></td>
                  <td><code>24,732 px</code>（229×108）</td>
                  <td><code>17,928 px</code>（166×108）</td>
                  <td><strong>-27.5%</strong></td>
                  <td>消除左右扩展区外溢与前导空槽重绘</td>
                </tr>
                <tr>
                  <td>车速 <code>120 → 0</code></td>
                  <td><code>24,732 px</code></td>
                  <td><code>16,516 px</code>（86×107 + 69×106）</td>
                  <td><strong>-33.2%</strong></td>
                  <td>个位 <code>'0'</code> 未变化完全跳过，只刷消失的百位和十位</td>
                </tr>
                <tr>
                  <td>车速 <code>99 → 120</code></td>
                  <td><code>27,432 px</code></td>
                  <td><code>25,242 px</code></td>
                  <td><strong>-8.0%</strong></td>
                  <td>紧贴真实字形墨迹盒，去除多余留白</td>
                </tr>
                <tr>
                  <td>档位 <code>P → --</code></td>
                  <td><code>55,200 px</code>（240×230）</td>
                  <td><code>16,884 px</code>（126×134）</td>
                  <td><strong>-69.4%</strong></td>
                  <td><code>gear_area</code> 裁剪 178px 字体上下大片空白行高</td>
                </tr>
                <tr>
                  <td>档位 <code>-- → P</code></td>
                  <td><code>55,200 px</code>（240×230）</td>
                  <td><code>17,286 px</code>（129×134）</td>
                  <td><strong>-68.7%</strong></td>
                  <td>同上，仅重绘 <code>P</code> 与 <code>--</code> 联合墨迹区</td>
                </tr>
                <tr>
                  <td>状态切换 <code>driving ↔ parked</code></td>
                  <td><code>80,960 px</code>（352×230）</td>
                  <td><code>62,380 px</code></td>
                  <td><strong>-23.0%</strong></td>
                  <td>裁剪档位盒 + <code>apply_hidden_box()</code> 消除首显 <code>(0,0)</code> 脏区</td>
                </tr>
              </tbody>
            </table>
          </div>
        `,
      },
      {
        id: 'case01-opt1',
        heading: 'C1.3 优化点 1：清零 lv_label 默认扩展区（ext_draw_size）并消除单位重叠',
        bodyHtml: `
          <p><strong>问题现象：</strong>车速 <code>0 → 9</code> 明明只改了个位一个数字，为什么 LVGL 每次刷屏却画了一个 <code>152×108</code> 的大矩形，还把没变的十位和下面的 <code>km/h</code> 单位都拖下水重画？</p>
          <p><strong>底层原理：</strong>LVGL 9 源码为了防止某些斜体字或带长尾巴的字母超出标签边界，在 <code>lv_label</code> 内部默认设置了 <strong><code>ext_draw_size = font_line_height / 4</code></strong>。对于 140px 车速大字，行高约 208px，意味着每个数字标签的“隐形绘制边界”会自动向<strong>上下左右各膨胀 52px</strong>！</p>
          <ul>
            <li>个位向左膨胀 52px → 直接伸进了十位数字的领地 → 触发十位无辜重绘。</li>
            <li>更致命的是：F101 用的 LVGL 9 在绘制 FreeType A8 字形时（<code>lv_draw_label.c:601</code>），每画一个 140px 数字都会临时 <code>malloc/free</code> 一块约 <strong>12.5 KB</strong> 的 <code>lv_draw_buf_t</code>！误伤一个邻居，就白白多一次 12.5 KB 堆分配 + 几千像素的 A8 软混合。</li>
            <li>底部的 <code>km/h</code> 单位标签也紧贴 <code>speed_area</code>，同样因扩展区重叠被连带重绘。</li>
          </ul>

          ${C.diagramCard(
            'assets/diagrams/ext_draw_size_bloat.svg',
            '图 C1-1：扩展区膨胀与单位越界重叠（左） vs 清零扩展区 + 字形墨迹并集失效（右）',
            '点击可放大。注意右侧十位数字“3”和底部“km/h”完全落在绿色脏区之外，实现零误伤。'
          )}

          <p><strong>修改方案：</strong></p>
          <ol>
            <li>给纯数字、档位、单位标签注册 <code>LV_EVENT_REFR_EXT_DRAW_SIZE</code> 回调，将 <code>*ext_size = 0</code> 显式清零，并显式调用一次 <code>lv_obj_refresh_ext_draw_size()</code> 使其立即生效。</li>
            <li>对于 <code>unit</code> 标签（<code>km/h</code> 中的斜杠下伸），清零扩展区后补少量 <code>pad_bottom</code> 保护底部笔画不被截断，同时保证包围盒不侵入上方 <code>speed_area</code>。</li>
          </ol>

          <div class="code-block">
            <div class="code-header"><span>instrument_meter_ui_drive_panel.c — 清零扩展区回调</span><span class="code-tag-good">优化后核心片段</span></div>
            <pre><code>static void clear_ext_draw_size(lv_event_t *event)
{
    int32_t *size = lv_event_get_param(event);
    *size = 0; /* 速度数位、档位和单位均由外层或内边距覆盖完整墨迹，清掉 font_h/4 扩展脏区 */
}</code></pre>
          </div>
        `,
      },
      {
        id: 'case01-opt2',
        heading: 'C1.4 优化点 2：数位墨迹盒预缓存（digit_boxes）+ 并集精准标脏 + 隐藏空槽',
        bodyHtml: `
          <p><strong>问题现象：</strong>车速有 3 个独立数位槽（百位、十位、个位）。即便清零了扩展区，还有两个浪费：</p>
          <ol>
            <li>当车速是 <code>9</code> 时，百位和十位是空字符串 <code>""</code>，但未设 <code>LV_OBJ_FLAG_HIDDEN</code>，LVGL 每帧仍要遍历检查它们。</li>
            <li>普通调用 <code>lv_label_set_text_static(slot, "1")</code> 会把整个槽位容器标脏——而数字 <code>'1'</code> 实际墨迹很窄，周围大片纯黑区域根本没变。</li>
          </ol>
          <p><strong>修改方案：</strong></p>
          <ul>
            <li><strong>字形墨迹预缓存</strong>：在 <code>update_digit_metrics()</code> 中一次性测出 <code>'0'..'9'</code> 和 <code>'-'</code> 这 11 个字符的真实墨迹框（<code>digit_boxes[]</code>），运行期 O(1) 查表。</li>
            <li><strong>空槽自动隐藏</strong>：前导空槽直接加 <code>LV_OBJ_FLAG_HIDDEN</code>，LVGL 遍历控件树时直接跳过。</li>
            <li><strong>精准墨迹并集标脏</strong>：切换某一位数字时，先用 <code>lv_display_enable_invalidation(disp, false)</code> 暂停默认整槽标脏，改完文字/显隐后恢复开关，只对 <strong>“旧数字墨迹框 ∪ 新数字墨迹框”（外扩 1px 防抗锯齿残边）</strong> 调用一次 <code>lv_obj_invalidate_area()</code>！</li>
          </ul>
          <div class="callout android">
            <div class="callout-title">Android 类比</div>
            这相当于在自定义 View 里不再无脑调用 <code>invalidate()</code> 重绘整个 View，而是精确算出旧文字和新文字的 <code>Rect.union()</code>，再调用 <code>invalidate(dirtyRect)</code>。
          </div>
        `,
      },
      {
        id: 'case01-opt3',
        heading: 'C1.5 优化点 3：178px 档位标签紧贴裁剪容器（gear_area）+ 消除首显脏区',
        bodyHtml: `
          <p><strong>问题现象：</strong>驻车态的档位文字（<code>P</code> 或 <code>--</code>）字号高达 <strong>178px</strong>。思源黑体为了容纳所有中文字形和上下标，行高盒子高达约 <code>240×230 = 55,200 px</code>，而大写字母 <code>P</code> 或 <code>--</code> 真正有白色墨迹的区域只有 <code>126×134 = 16,884 px</code>——<strong>超过 69% 的面积是纯黑空气！</strong></p>

          ${C.diagramCard(
            'assets/diagrams/gear_area_clip.svg',
            '图 C1-2：178px 档位标签整盒重绘（55,200 px） vs gear_area 紧贴裁剪（16,884 px，-69.4%）',
            '点击可放大。通过无边框父容器精准裁剪掉上下多余行高留白，换挡刷新像素直降近七成。'
          )}

          <p><strong>修改方案与一个极易踩的暗坑：</strong></p>
          <ul>
            <li>给 <code>gear_label</code> 外面包一层无边框裁剪容器 <code>gear_area</code>，其宽高严格等于 <code>P</code> 与 <code>--</code> 联合墨迹框，内部 <code>gear_label</code> 用负坐标偏移把文字墨迹精准对齐进裁剪窗口。</li>
            <li><strong>暗坑修复（<code>apply_hidden_box()</code>）</strong>：当 <code>gear_area</code> 处于 <code>HIDDEN</code> 状态时修改它的位置/尺寸，LVGL 不会立刻更新它的屏幕坐标缓存（默认还停在 <code>(0, 0)</code>）。等到第一次从骑行切到驻车并取消隐藏时，LVGL 会把旧的 <code>(0, 0)</code> 和新位置一起标脏！通过在布局前记录 <code>parent_ready</code> 并在隐藏态调用 <code>lv_obj_refr_size/pos()</code> 安全同步坐标，首次 <code>driving → parked</code> 切换刷屏从 <code>77,054 px</code> 又砍到了 <code>62,380 px</code>。</li>
          </ul>
        `,
      },
      {
        id: 'case01-opt4',
        heading: 'C1.6 优化点 4：FreeType 按态懒加载 + 双比例槽位缓存（font_slots[2]）+ 先建后删',
        bodyHtml: `
          <p><strong>问题现象：</strong>F101 使用 7.8 MB 的 <code>SourceHanSansCN-Bold.ttf</code>（存于 Flash LittleFS）。有两个极易踩的 FreeType 大坑：</p>
          <ol>
            <li><strong>先删后建打断 <code>cache_node</code></strong>：分辨率变化时若先 <code>delete</code> 旧字体再 <code>create</code> 新字体，共享 <code>cache_node</code> 引用计数归零会被销毁，被迫重读 7.8MB TTF。</li>
            <li><strong>首页 ↔ 二级页反复销毁/重建字体</strong>：进入二级页时 <code>home-&gt;drive</code> 从 <code>352×230</code>（<code>scale=256</code>）缩至 <code>176×115</code>（<code>scale=128</code>），返回首页再扩回 <code>352×230</code>。单槽位字体设计会导致<strong>每次进出二级页都删掉 140px/34px/14px 字体、清空该字号所有已缓存数字位图</strong>，返回首页又从头光栅化一遍！</li>
          </ol>

          ${C.diagramCard(
            'assets/diagrams/freetype_lifecycle.svg',
            '图 C1-3：FreeType cache_node 生命周期对比 — 先删后建（触发 Flash 重读） vs 懒加载 + 先建后删',
            '点击可放大。结合双比例槽位缓存 font_slots[2]，首页与二级页互切彻底实现 0 次字体重建。'
          )}

          <p><strong>修改方案：</strong></p>
          <ul>
            <li><strong>按态懒加载</strong>：拆分 <code>sync_unit_fonts</code> / <code>sync_speed_font</code> / <code>sync_gear_font</code>。骑行态不建 178px 档位字；精简模式双表隐藏，绝不创建无用的 <code>7px</code> <code>gauge_unit</code> 字体。</li>
            <li><strong>双比例槽位缓存（<code>font_slots[2]</code>）</strong>：Slot 0 缓存首页 <code>scale=256</code>（140px/34px/14px），Slot 1 缓存二级页 <code>scale=128</code>（70px/17px）。首页 ↔ 二级页往返直接复用槽位，<strong>0 次创建/销毁、0 次字形缓存清空</strong>；仅在真实屏幕分辨率变化淘汰旧槽时，严格执行“先建新槽绑定标签 → 再 <code>detach_font_slot()</code> 脱离引用 → 最后删除旧槽”。</li>
            <li><strong>样式写入门控</strong>：封装 <code>set_font_if_changed()</code>、<code>set_pad_*_if_changed()</code> 及 <code>gauges_val_font/unit_font</code> 比对，避免在 <code>LV_OBJ_STYLE_CACHE=0</code> 下重复触发布局失效。</li>
          </ul>
        `,
      },
      {
        id: 'case01-opt5',
        heading: 'C1.7 优化点 5 & 6：状态分离管理、零堆分配与资深工程师总结提醒',
        bodyHtml: `
          <div class="code-diff-grid">
            <div class="code-block">
              <div class="code-header"><span>优化前常见浪费</span><span class="code-tag-bad">Before</span></div>
              <pre><code>/* 1. 每次设单位都堆拷贝 */
lv_label_set_text(panel->unit, unit_str);

/* 2. 不管值变没变、隐藏与否都直接刷 */
inst_live_gauge_set_sample(gauge, progress, value);

/* 3. 每次进出二级页删旧字号建新字号 */
lv_freetype_font_delete(old_speed);
panel->speed_font = lv_freetype_font_create(...);</code></pre>
            </div>
            <div class="code-block">
              <div class="code-header"><span>优化后零浪费写法</span><span class="code-tag-good">After</span></div>
              <pre><code>/* 1. 静态缓冲区 + 零堆分配 */
lv_strcpy(panel->unit_text, unit);
lv_label_set_text_static(panel->unit, panel->unit_text);

/* 2. 状态分离：NaN 归一化 + 隐藏态仅标 dirty */
if (panel->compact || panel->state != DRIVING || sample->hidden)
    return; /* 等切回骑行态再一次性提交 */

/* 3. 双比例槽位直接复用，0 建删、0 缓存清空 */
drive_font_slot_t *slot = active_font_slot(panel);</code></pre>
            </div>
          </div>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师优化心法提醒</div>
            1. <strong>改完脏区优化后，必须做“像素级 SHA-256 回归”</strong>：清零 <code>ext_draw_size</code> 和手动 <code>invalidate_area</code> 是威力极大但也最容易留残影（Ghost Pixels）的手术刀。务必把 <code>0→9→99→120→0</code>、<code>P↔R↔--</code> 全链路跑一遍，确认 0 残影、0 截断。<br>
            2. <strong>隐藏态（<code>HIDDEN</code>）下的坐标陷阱</strong>：LVGL 对隐藏控件会跳过自动重算屏幕坐标，首次取消隐藏时很容易把 <code>(0,0)</code> 老位置一起标脏。要么像 <code>drive_panel</code> 用 <code>apply_hidden_box()</code>，要么在创建与居中期间包裹 <code>lv_display_enable_invalidation(disp, false/true)</code>。<br>
            3. <strong>字体句柄不要跨两种高频尺寸反复 delete/create</strong>：哪怕只多留 1 份小字号槽位（只占几 KB 元数据与十几个数字字形），换来的是每次进出二级页 0 Flash I/O、0 CPU 光栅化尖峰，这笔内存换 CPU 买卖稳赚不赔！
          </div>
        `,
      },
    ],
    checklist: [
      '我能对照 Android ViewGroup 说清楚 drive_panel 的控件树分工、事件回调和核心 LVGL API 作用。',
      '我明白 140px 车速字号的 ext_draw_size 为何会误伤邻居并触发 12.5KB 临时堆分配，以及墨迹并集失效 + gear_area 裁剪的原理。',
      '我掌握了 FreeType “按态懒加载 + font_slots[2] 双比例槽位缓存 + 先建后删”与“数据态/渲染态分离”的通用工程模式。',
    ],
  });
})();
