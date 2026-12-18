// 第 2 章：F101 硬件加速专题 — G2D 是否开启？开启后对哪些性能有影响？
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'ch02-g2d-hardware',
    group: 'hardware',
    num: '02',
    badge: '第 02 章 · F101 硬件专题',
    title: 'F101 上的 G2D 硬件加速：现在开了吗？开了影响什么性能？',
    shortDesc: '三层开关实机核验 · 24bpp vs 32bpp · 能力边界与阈值 · D-Cache 代价',
    duration: '12 分钟',
    lead: '做 Android 开发的同学看到卡顿，第一反应往往是：“是不是没开硬件加速？”在全志 F101 芯片上，确实有一颗叫 G2D（2D Graphics Accelerator）的硬件加速模块。但它不像手机 GPU 那样无所不能。本章直接核验 F101 当前代码仓里的每一层开关，把 G2D 的现状、能加速什么、不能加速什么以及隐藏代价彻底讲透。',
    goals: [
      '明确回答“F101 当前 G2D 到底有没有开启”——精确到<strong>驱动层、刷屏层、LVGL 绘图层</strong>三层开关',
      '搞懂 <code>LV_COLOR_DEPTH</code> 为 24 位与 32 位时，<code>sunxifb_flush()</code> 刷屏路径的巨大差异',
      '掌握开启 <code>CONFIG_LVGL9_USE_SUNXIFB_G2D_DRAW</code> 后的<strong>能力边界、像素阈值与 D-Cache 代价</strong>，知道为什么仪表车速文字开了 G2D 也吃不到加速',
    ],
    sections: [
      {
        id: 'g2d-status-now',
        heading: '2.1 直接给结论：F101 当前 G2D 开启了吗？',
        bodyHtml: `
          <p><strong>一句话结论：G2D 在 F101 上处于“底层驱动已开、刷屏层仅 32 位色模式生效、LVGL 2D 绘图加速未开”的半开启状态。</strong></p>
          <p>很多新人容易被某一个宏名误导（比如看到 <code>CONFIG_LVGL9_USE_SUNXIFB_G2D=y</code> 就以为全局开了硬件渲染）。实际上在 F101 工程中，G2D 的接入分为<strong>三个独立层级</strong>，缺一不可：</p>

          ${C.diagramCard(
            'assets/diagrams/g2d_architecture_f101.svg',
            '图 2-1：F101 平台 G2D 三层开关现状与 24bpp / 32bpp 刷屏分流路径',
            '基于 polaris_evt02/defconfig、lv_conf.h、sunxifb.c 与 lv_draw_g2d.c 实机源码核验。'
          )}

          <div class="table-wrapper" tabindex="0" role="region" aria-label="F101 G2D 三层配置开关核验表">
            <table class="data-table">
              <thead>
                <tr>
                  <th>层级</th>
                  <th>配置宏 / 源码位置</th>
                  <th>当前状态</th>
                  <th>实际含义</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>第 1 层：RTOS 内核驱动</strong></td>
                  <td><code>CONFIG_DRIVER_G2D_200=y</code><br><code>CONFIG_G2D_MIXER=y</code> / <code>ROTATE=y</code><br><small>polaris_evt02/defconfig:589</small></td>
                  <td><span class="badge-pill badge-on">已开启 ON</span></td>
                  <td>F101S4 硬件 G2D200 模块驱动已编译进系统，提供硬件 DMA 块搬运、混叠、缩放、旋转接口。</td>
                </tr>
                <tr>
                  <td><strong>第 2 层：LVGL 刷屏搬运（Flush）</strong></td>
                  <td><code>CONFIG_LVGL9_USE_SUNXIFB_G2D=y</code><br><code>CONFIG_LVGL9_USE_SUNXIFB_G2D_ROTATE</code> 未设<br><small>sunxifb.c:516-570</small></td>
                  <td><span class="badge-pill badge-partial">条件开启 PARTIAL</span></td>
                  <td><strong>关键细节</strong>：源码中写了 <code>if (vinfo.bits_per_pixel == 32)</code> 才调用 <code>sunxifb_g2d_blit_to_fb()</code>！<br>• <strong>32bpp 模式</strong>（开启视频投屏 <code>INSTRUMENT_CAST_SCHEME_VIDEO</code>）：刷屏走 G2D DMA。<br>• <strong>24bpp 模式</strong>（默认仪表 <code>LV_COLOR_DEPTH=24</code>）：<strong>自动退化为 CPU 逐行 <code>memcpy</code></strong>！</td>
                </tr>
                <tr>
                  <td><strong>第 3 层：LVGL 2D 绘图单元（Draw Unit）</strong></td>
                  <td><code># CONFIG_LVGL9_USE_SUNXIFB_G2D_DRAW is not set</code><br><small>defconfig:1360 · lv_draw_g2d.c</small></td>
                  <td><span class="badge-pill badge-off">未开启 OFF</span></td>
                  <td>LVGL 内部完全没有注册 Sunxi G2D 绘图单元。<strong>所有控件（背景、图片、文字、圆弧、线条）100% 由单核 CPU 软件绘制（<code>lv_draw_sw</code>）</strong>。</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="callout warn">
            <div class="callout-title">避坑提示：不要去改 lv_conf.h 里的 LV_USE_DRAW_G2D！</div>
            在 <code>products/polaris_instrument/config/lv_conf.h:312</code> 里你可能会看到 <code>#define LV_USE_DRAW_G2D 0</code>。那是 <strong>LVGL 上游给 NXP（恩智浦）芯片写的 G2D 驱动</strong>，与全志 Sunxi G2D 毫无关系且会引发符号冲突，<strong>必须保持为 0</strong>。全志的开关是 Kconfig 里的 <code>CONFIG_LVGL9_USE_SUNXIFB_G2D_DRAW</code>。
          </div>
        `,
      },
      {
        id: 'g2d-impact',
        heading: '2.2 如果把 G2D 绘图加速全打开，对哪些性能有影响？',
        bodyHtml: `
          <p>既然芯片带了 G2D，那把 <code>CONFIG_LVGL9_USE_SUNXIFB_G2D_DRAW</code> 打开，是不是仪表盘就直接起飞了？<strong>答案可能会颠覆 Android 工程师的直觉：不一定，甚至在纯数字/矢量仪表场景下可能更慢！</strong></p>
          <p>我们直接看全志 LVGL 9 适配源码（<code>lv_draw_g2d.c</code> 与 <code>sunxig2d.c:565-586</code>）里白纸黑字的派发规则：</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="Sunxi G2D 硬件加速能力与像素阈值表">
            <table class="data-table">
              <thead>
                <tr>
                  <th>LVGL 绘图任务类型</th>
                  <th>G2D 能否加速？</th>
                  <th>生效门槛（硬编码像素阈值）</th>
                  <th>在 F101 仪表上的实际收益</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>文字 / FreeType 抗锯齿标签</strong><br>（车速、档位、里程、单位）</td>
                  <td><span class="badge-pill badge-off">完全不支持</span></td>
                  <td>永远回退 CPU <code>lv_draw_sw</code></td>
                  <td><strong>0 收益</strong>。车速大字 A8 软混合依然 100% 吃 CPU。</td>
                </tr>
                <tr>
                  <td><strong>圆弧 / 线条 / 仪表指针</strong><br>（<code>lv_draw_arc</code> / <code>lv_draw_line</code>）</td>
                  <td><span class="badge-pill badge-off">完全不支持</span></td>
                  <td>永远回退 CPU <code>lv_draw_sw</code></td>
                  <td><strong>0 收益</strong>。</td>
                </tr>
                <tr>
                  <td><strong>圆角矩形 / 渐变 / 阴影 / 边框</strong></td>
                  <td><span class="badge-pill badge-off">完全不支持</span></td>
                  <td>只要 <code>radius &gt; 0</code> 或有渐变即回退 CPU</td>
                  <td><strong>0 收益</strong>。现代卡片 UI 几乎都有圆角。</td>
                </tr>
                <tr>
                  <td><strong>纯色直角矩形填充（FILL）</strong></td>
                  <td><span class="badge-pill badge-partial">极难触发</span></td>
                  <td>不透明：<code>≥ 2,073,600 px</code>（1920×1080！）<br>半透明（OPA_FILL）：<code>≥ 12,100 px</code>（约 110×110）</td>
                  <td>800×480 整屏才 384,000 px，不透明填充<strong>永远不会触发 G2D</strong>；仅大面积半透明蒙层可受益。</td>
                </tr>
                <tr>
                  <td><strong>图片贴图 / 缩放 / 混合（IMAGE）</strong></td>
                  <td><span class="badge-pill badge-on">支持（有条件）</span></td>
                  <td>BLIT <code>≥ 48,400 px</code>（220×220）<br>BLEND <code>≥ 10,000 px</code>（100×100）<br>SCALE <code>≥ 2,500 px</code>（50×50）<br>且<strong>不能旋转、不能 recolor、不能圆角裁剪</strong></td>
                  <td><strong>高收益场景</strong>：全屏背景大图、大尺寸 PNG/RGB 贴图、带缩放的图片动效、视频投屏叠加。</td>
                </tr>
                <tr>
                  <td><strong>刷屏搬运（<code>sunxifb_flush</code>）</strong></td>
                  <td><span class="badge-pill badge-on">支持（仅 32bpp）</span></td>
                  <td>需 32 位色深 + 连续物理内存</td>
                  <td>大面积整屏刷新（切页、滚动）能把 CPU 从 <code>memcpy</code> 中解放出来；若需软件旋转（90°/270°），开启 G2D 旋转收益巨大。</td>
                </tr>
              </tbody>
            </table>
          </div>
        `,
      },
      {
        id: 'g2d-cost',
        heading: '2.3 开启 G2D 绘图加速的隐藏成本（为什么不能无脑开？）',
        bodyHtml: `
          <p>在嵌入式芯片上，硬件外设不是免费的。打开 <code>CONFIG_LVGL9_USE_SUNXIFB_G2D_DRAW</code> 会立刻引入四笔硬成本：</p>
          <ol>
            <li><strong>整块 Draw Buffer 的 D-Cache 作废代价（最大痛点）</strong>：CPU 读写内存走高速缓存（D-Cache），而 G2D 作为 DMA 外设直接读写物理内存（DRAM）。为了让 CPU 和 G2D 看到一致的数据，<code>lv_draw_g2d.c:305</code> 在执行 G2D 绘图任务前会调用 <code>lv_draw_buf_invalidate_cache(draw_buf, NULL)</code>——注意第二个参数是 <code>NULL</code>，这意味着<strong>把整块显存绘制缓冲区的 CPU Cache 全部作废/刷回</strong>！如果页面里主要是小区域高频局部刷新（比如 100×100 的数字），Cache 维护的开销很容易抵消甚至超过 G2D 省下来的时间。</li>
            <li><strong>额外常驻线程与栈内存</strong>：开启后会常驻一个 <code>g2ddraw</code> 后台线程，额外吃掉 <strong>32 KB 栈空间</strong>，并在每次派发任务时增加线程同步（信号量唤醒 + 上下文切换）开销。</li>
            <li><strong>物理连续内存要求</strong>：G2D 硬件只能访问物理地址连续的 DMA 内存（需通过 <code>sunximem</code> 分配），图片资源如果不满足对齐或物理连续约束，仍会退回 CPU 拷贝或失败。</li>
            <li><strong>24bpp 下刷屏层不生效</strong>：如果产品最终以 <code>LV_COLOR_DEPTH = 24</code> 出货，<code>sunxifb_flush()</code> 依然走 CPU <code>memcpy</code>；只有切到 32bpp（多占 33% 显存与带宽）才会走 G2D Blit。</li>
          </ol>

          <div class="callout tip">
            <div class="callout-title">资深嵌入式工程师的工程决策建议</div>
            <ul>
              <li><strong>什么时候必须先做软件层（LVGL 脏区/资源）优化？</strong> 永远是第一步！因为像 <code>drive_panel</code> 这种以<strong>大号车速数字、档位文字、小图标</strong>为主的页面，G2D 对文字和圆弧根本无能为力，缩小脏区面积才是 100% 通吃的硬收益。</li>
              <li><strong>什么时候值得评估开启 <code>G2D_DRAW</code> 或 <code>32bpp + G2D Flush</code>？</strong> 当界面出现<strong>全屏大图切换、大面积半透明弹窗蒙层、需要整屏硬件旋转、或视频投屏与仪表 UI 叠加合成</strong>时，开启 G2D 并在真机上对比帧耗时与内存峰值，用实测数据拍板。</li>
            </ul>
          </div>
        `,
      },
    ],
    checklist: [
      '我能准确说出 F101 上 G2D 在驱动层（ON）、刷屏层（仅 32bpp ON）、绘图层（OFF）三层的真实状态。',
      '我知道为什么车速数字、档位文字和圆弧进度条即使开了 G2D 也吃不到硬件加速。',
      '我理解了 D-Cache 一致性维护（全缓冲作废）和像素阈值为什么会让“小脏区频繁开 G2D”得不偿失。',
    ],
  });
})();
