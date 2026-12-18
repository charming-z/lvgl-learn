// 第 3 章：LVGL 文字渲染与 FreeType 深度解析（原理、暗坑、注意事项与优化指南）
(function () {
  const C = window.LVGL_PERF_COURSE;

  C.registerChapter({
    id: 'ch03-font-freetype',
    group: 'hardware',
    num: '03',
    badge: '第 03 章 · 字体与 FreeType 基础',
    title: 'LVGL 文字渲染与 FreeType 深度解析：原理、暗坑与优化实战',
    shortDesc: '点阵字体 vs 矢量字体 · FreeType 内部缓存 · LVGL 9 堆分配暗坑 · 资深嵌入式避坑清单',
    duration: '18 分钟',
    lead: '在 Android 里写一个 <code>TextView</code> 几乎是“零心智负担”的——Skia + GPU Glyph Atlas 早就帮你把字形缓存、合批和抗锯齿全包圆了。但到了 F101 这样的嵌入式平台，<strong>文字渲染往往是仅次于全屏背景刷新的第二大 CPU 杀手，更是“首次切页 CPU 冲上 70%”的头号元凶</strong>。本章用资深嵌入式工程师的视角，从 LVGL 底层绘制链路讲到 FreeType 缓存架构，把你以后一定会踩的坑提前排干净。',
    goals: [
      '彻底搞懂 LVGL 渲染文字的两种路线（<strong>内置点阵字体</strong> vs <strong>FreeType 动态矢量字体</strong>）及其底层执行链路',
      '看透 FreeType 在 F101 上的真实工作方式：<code>FT_Face</code>、<code>cache_node</code> 引用计数、<strong>256 槽全局共享 LRU 缓存</strong>与 Flash 读取代价',
      '掌握 LVGL 9 源码里极易忽略的 <strong>4 个隐蔽暗坑</strong>（含 <code>lv_draw_unit_draw_letter</code> 的“无效堆分配”陷阱）',
      '拿到一套可直接照抄的<strong>嵌入式文字渲染优化决策树</strong>与资深工程师经验提醒',
    ],
    sections: [
      {
        id: 'font-how-lvgl-renders',
        heading: '3.1 LVGL 是如何把一串 UTF-8 字符画到屏幕上的？',
        bodyHtml: `
          <p>在 Android 上，<code>Canvas.drawText()</code> 会经过 HarfBuzz 排版、FreeType/Skia 光栅化，把字形上传到 GPU 的 <strong>Glyph Atlas（字形纹理图集）</strong>，之后 GPU 每次贴字只是画几个带 UV 坐标的三角形，耗时微乎其微。</p>
          <p>而 <strong>F101 上的 LVGL 9 没有 GPU（且全志 G2D 也完全不支持文字渲染）</strong>，文字从字符串变成屏幕像素，必须 100% 由单核 CPU 跑完下面 4 步：</p>
          <ol>
            <li><strong>UTF-8 解码与行排版（<code>lv_draw_label_iterate_characters</code>）</strong>：逐字节把 UTF-8 字符串（例如 <code>"默认驾驶模式"</code> 占 18 字节、6 个汉字）解成 Unicode 码点，处理换行、对齐与省略号。</li>
            <li><strong>字形度量查询（<code>lv_font_get_glyph_dsc</code>）</strong>：拿到每个字的 <code>box_w</code>（墨迹宽）、<code>box_h</code>（墨迹高）、<code>ofs_x/ofs_y</code>（相对基线的偏移）与 <code>adv_w</code>（步进宽度），算出它在屏幕上的矩形坐标 <code>letter_coords</code>。若超出当前 <code>clip_area</code>，跳过该字。</li>
            <li><strong>字形位图获取（<code>lv_font_get_glyph_bitmap</code>）</strong>：拿到该字的灰度透明度图（通常是 <strong>A8 格式</strong>：每像素 1 字节，<code>0</code>=全透明，<code>255</code>=全实心，中间值=抗锯齿边缘）。</li>
            <li><strong>CPU 逐像素 A8 软混合（<code>lv_draw_sw_blend</code>）</strong>：把前景色按每个像素的 <code>alpha</code> 混合进 Draw Buffer：<code>dst = fg * alpha + bg * (255 - alpha)</code>。</li>
          </ol>

          ${C.diagramCard(
            'assets/diagrams/lvgl_font_pipeline.svg',
            '图 3-1：LVGL 9 文字渲染全链路 — 内置点阵字体 vs FreeType 矢量字体与 A8 预烘焙快路径',
            '点击可放大。请重点留意红色警示框里的 LVGL 9 _draw_buf 临时堆分配暗坑，以及底部的 A8 预烘焙快路径。'
          )}

          <h3>LVGL 两大字体阵营：内置点阵字体 vs FreeType 动态矢量字体</h3>
          <div class="table-wrapper" tabindex="0" role="region" aria-label="LVGL 内置点阵字体与 FreeType 矢量字体对比">
            <table class="data-table">
              <thead>
                <tr>
                  <th>对比维度</th>
                  <th>内置点阵字体（<code>lv_font_fmt_txt</code> / C 数组）</th>
                  <th>FreeType 动态矢量字体（<code>.ttf / .otf</code>）</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>原理</strong></td>
                  <td>编译期用 <code>lv_font_conv</code> 把指定字符集和字号预先渲染成 1/2/4/8bpp 位图数组，直接编进固件 ROM。</td>
                  <td>把矢量轮廓字体文件（如 F101 的 <code>7.8 MB</code> 思源黑体 TTF）放进 Flash 文件系统，运行时按需算贝塞尔曲线光栅化。</td>
                </tr>
                <tr>
                  <td><strong>首次绘制耗时</strong></td>
                  <td><strong>极快（微秒级）</strong>，直接按指针读 ROM 数组，0 文件 I/O、0 矢量计算。</td>
                  <td><strong>慢（毫秒级）</strong>，冷启动要读 Flash LittleFS + 解析字形表 + 光栅化 + 分配缓冲。</td>
                </tr>
                <tr>
                  <td><strong>字号灵活性</strong></td>
                  <td>死板：每个字号都要单独导出一份 C 数组，不支持任意缩放。</td>
                  <td>极灵活：一套 TTF 可在运行时生成任意像素大小（<code>15px</code> ~ <code>178px</code>）。</td>
                </tr>
                <tr>
                  <td><strong>中文支持代价</strong></td>
                  <td>极易爆 Flash：6763 个常用汉字 × 1 种 24px 4bpp 字号就要 ~2 MB，3 种字号就 ~6 MB。</td>
                  <td>一份 7.8 MB TTF 覆盖全量中日韩字符 + 所有字号，适合歌名、来电、导航、多语言设置。</td>
                </tr>
                <tr>
                  <td><strong>F101 最佳适用场景</strong></td>
                  <td>固定字号、极少字符集：纯数字 <code>0-9</code>、单位 <code>km/h / Wh</code>、固定符号/图标字体。</td>
                  <td>中文界面文案、动态外部文本（蓝牙歌名/歌手/来电人）、需要按分辨率动态缩放的文字。</td>
                </tr>
              </tbody>
            </table>
          </div>
        `,
      },
      {
        id: 'font-what-is-freetype',
        heading: '3.2 FreeType 是什么？它在 F101 上到底干了什么？',
        bodyHtml: `
          <p><strong>FreeType</strong> 是开源界最著名的 C 语言矢量字体光栅化引擎（Android 的 Skia、Linux 桌面、游戏引擎底层全都在用它）。TTF 文件里存的并不是图片，而是每个字由<strong>直线与二次贝塞尔曲线组成的数学轮廓</strong>。当你要求“给我一个 24px 的 <code>默</code> 字”时，FreeType 的工作是：</p>
          <ol>
            <li>在 TTF 的 <code>cmap</code> 表里把 Unicode <code>U+9ED8</code> 查成字体内部编号 <code>glyph_index</code>；</li>
            <li>从 Flash 文件系统 <code>fseek / fread</code> 读出该字形的轮廓指令；</li>
            <li>按目标字号（如 <code>24px</code>）做缩放和微调（Hinting）；</li>
            <li>用扫描线算法把封闭轮廓栅格化成一张带 256 级抗锯齿灰度的 <strong>A8 位图</strong>。</li>
          </ol>

          <h3>F101 当前实机配置核验（<code>products/polaris_instrument/config/lv_conf.h</code>）</h3>
          <div class="code-block">
            <div class="code-header"><span>products/polaris_instrument/config/lv_conf.h:969-976</span><span class="code-tag-good">F101 实机配置</span></div>
            <pre><code>#define LV_USE_FREETYPE 1
#if LV_USE_FREETYPE
    #define LV_FREETYPE_USE_LVGL_PORT 0          /* 直接走 POSIX/LittleFS 文件接口 */
    #define LV_FREETYPE_CACHE_FT_GLYPH_CNT 256   /* 全局共享仅 256 个字形位图槽位！ */
#endif</code></pre>
          </div>

          <h3>必须看懂 LVGL 9 FreeType 的两层缓存结构</h3>
          <ul>
            <li><strong>第 1 层：<code>cache_node</code>（按 TTF 路径 + 样式 + 渲染模式共享）</strong><br>
              当你对同一个 <code>SourceHanSansCN-Bold.ttf</code> 分别创建 22px、24px、140px 三个 <code>lv_font_t *</code> 时，LVGL <strong>不会</strong>打开 3 次 TTF 文件，而是共享同一个 <code>cache_node</code>（持有唯一的 <code>FT_Face</code> 句柄 + <code>glyph_cache</code> + <code>draw_data_cache</code>），用<strong>引用计数</strong>管理它的生死。</li>
            <li><strong>第 2 层：<code>draw_data_cache</code>（256 槽 RB-Tree LRU 缓存）</strong><br>
              源码见 <code>lv_freetype_image.c:67-114</code>。Key 是 <code>(glyph_index, size)</code>！注意：<strong>全系统所有页面、所有字号共用这 256 个槽位</strong>！同一个汉字 <code>"驾"</code> 在 22px 和 24px 下是两个不同的 Key，会占掉 2 个槽位。一旦总活跃字形超过 256，最久未用的字形位图就会被 <code>lv_draw_buf_destroy()</code> 淘汰掉，下次重画必须重新读 Flash + 重新光栅化。</li>
          </ul>

          <div class="callout info">
            <div class="callout-title">渲染模式怎么选？BITMAP vs OUTLINE</div>
            创建 FreeType 字体时必须传 <code>LV_FREETYPE_FONT_RENDER_MODE_BITMAP</code>（直接产出 A8 位图）。千万不要误用 <code>LV_FREETYPE_FONT_RENDER_MODE_OUTLINE</code>——那是给带矢量硬件加速或 ThorVG 矢量渲染器用的，在 F101 纯软件 CPU 上慢一个数量级且极耗内存。
          </div>
        `,
      },
      {
        id: 'font-lvgl9-pitfalls',
        heading: '3.3 实机源码核验出的 4 个 LVGL 9 + FreeType 隐蔽暗坑',
        bodyHtml: `
          <p>下面这 4 个坑，官方文档几乎不会写，Android 工程师光看 API 名字也完全猜不到——它们全部是我们在 F101 实机源码和性能排查里一个个抓出来的“真凶”：</p>

          <div class="callout warn">
            <div class="callout-title">暗坑 1：lv_draw_label 每次绘制都会对 FreeType 做“无用但昂贵”的堆分配！</div>
            打开 <code>lv_draw_label.c:601-613</code>（<code>lv_draw_unit_draw_letter</code>）和 <code>lv_freetype_image.c:87</code> 你会大吃一惊：<br>
            1. 每次进入 <code>lv_draw_label()</code>，临时缓冲 <code>dsc-&gt;_draw_buf</code> 都是 <code>NULL</code>；画第一个字时 LVGL 强制执行 <code>lv_draw_buf_create_ex(..., box_w, LV_ROUND_UP(box_h, 32), A8)</code>（一次堆 <code>malloc</code>）；如果后面的字更宽，还会销毁再重新 <code>malloc</code>；画完整个 label 再 <code>lv_draw_buf_destroy()</code>（一次 <code>free</code>）。<br>
            2. <strong>讽刺的是</strong>：FreeType 的位图回调 <code>freetype_get_glyph_bitmap_cb()</code> 第一行就写了 <code>LV_UNUSED(draw_buf);</code>——它直接返回自己缓存里的 <code>draw_buf</code>，<strong>从头到尾根本没用过 LVGL 刚申请的那块内存！</strong><br>
            <strong>后果：</strong>140px 车速字每次重画白白 <code>malloc/free</code> 一块 12.5 KB 内存；设置菜单如果一帧调用 20 次 <code>lv_draw_label()</code>，就会在 RTOS 堆上疯狂加锁 <code>malloc/free</code> 20~40 次！
          </div>

          <div class="callout warn">
            <div class="callout-title">暗坑 2：256 槽全局缓存极易被“多字号 + 中文多页”打穿（Cache Thrashing）</div>
            F101 首页同时存在状态栏、底栏时间电量、车速/里程、音乐歌名、设置菜单，如果每个控件都随手建 2~3 个字号（比如设置菜单原先建了 <code>22 / 23 / 24 px</code> 三套），光设置菜单 5 条中文 × 3 字号就要吃掉 <strong>72 个槽位（近 30% 全局配额）</strong>！一旦用户在音乐、设置、导航间来回切换，活跃字形轻松突破 256 槽，触发持续的缓存抖动与 Flash 读卡顿。
          </div>

          <div class="callout warn">
            <div class="callout-title">暗坑 3：lv_label 默认自带 ext_draw_size = line_height / 4 的隐形膨胀</div>
            LVGL 9 为防斜体出界，默认让每个 <code>lv_label</code> 的绘制脏区向四周各多扩 <code>1/4 行高</code>。小字看着不明显，但 <code>140px</code> 车速字会向四周狂扩 <code>52px</code>，直接伸进相邻数位和 <code>km/h</code> 单位里，每帧无辜多画好几个 FreeType 大字！
          </div>

          <div class="callout warn">
            <div class="callout-title">暗坑 4：先删旧字体再建新字体 = 亲手引爆 7.8 MB Flash 重读</div>
            如果某段代码先 <code>lv_freetype_font_delete(old)</code> 再 <code>lv_freetype_font_create(new)</code>，一旦当前没有其他地方引用同一个 TTF，<code>cache_node</code> 引用计数归零就会瞬间销毁 <code>FT_Face</code> 并清空整个 256 槽位图缓存。正确姿势永远是<strong>“先建新、再切换绑定、最后删旧”</strong>（见图 C1-3）。
          </div>
        `,
      },
      {
        id: 'font-optimization-playbook',
        heading: '3.4 文字渲染优化决策树：从入门到终极快路径',
        bodyHtml: `
          <p>遇到文字导致的掉帧、CPU 偏高或首次切页卡顿，按下面这张从轻量到重型的 6 级决策表逐级排查，99% 的问题都能立竿见影解决：</p>

          <div class="table-wrapper" tabindex="0" role="region" aria-label="LVGL 与 FreeType 文字渲染 6 级优化策略表">
            <table class="data-table">
              <thead>
                <tr>
                  <th>优化层级</th>
                  <th>具体手段</th>
                  <th>消灭了什么开销？</th>
                  <th>F101 落地案例</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>L1 · 零堆文本更新</strong></td>
                  <td>固定缓冲 + <code>lv_label_set_text_static()</code> + 值相等 Diff Guard</td>
                  <td>消灭高频 <code>lv_label_set_text()</code> 的 <code>strdup malloc/free</code> 与无变化标脏</td>
                  <td><code>drive_panel</code> 车速/单位、<code>music_card</code> 歌名去重</td>
                </tr>
                <tr>
                  <td><strong>L2 · 收紧文字脏区</strong></td>
                  <td>无斜体/阴影标签清零 <code>ext_draw_size</code>；按真实字形墨迹盒裁剪（ink-clipping）</td>
                  <td>消灭 <code>line_height/4</code> 邻居误伤与大号字体上下大片行高空白</td>
                  <td><code>drive_panel</code> 车速降 43%、档位降 69%</td>
                </tr>
                <tr>
                  <td><strong>L3 · 缓存度量与精简字号</strong></td>
                  <td>初始化/改文案时缓存 <code>text_w</code> 与 <code>ink_mid</code>；砍掉过渡期无感字号（如 <code>23px</code>）</td>
                  <td>消除动画每帧重复 UTF-8 解码与 <code>lv_font_get_glyph_dsc()</code>；立省 33% 缓存槽与冷字形</td>
                  <td><code>settings_menu</code> 字号 3→2，冷字形 72→48</td>
                </tr>
                <tr>
                  <td><strong>L4 · 字体生命周期管理</strong></td>
                  <td>按状态懒加载（用不到不建）+ “先建后删”保活 <code>cache_node</code> + 全工程复用公共字号</td>
                  <td>防止开机堆内存浪费、杜绝 7.8MB TTF 重复打开与缓存被清空</td>
                  <td><code>drive_panel</code> 骑行/驻车字号分离</td>
                </tr>
                <tr>
                  <td><strong>L5 · 空闲期分步预热</strong></td>
                  <td>首页稳定后在 <code>lv_anim_count_running() == 0</code> 时按 <code>180ms</code> 步进每次只预热 4~6 个字</td>
                  <td>彻底削平首次打开页面的 70% CPU 尖峰，且绝不干扰当前动画、0 额外刷屏</td>
                  <td><code>home_cards</code> + <code>settings_menu</code> 首开耗时直降 74.1%</td>
                </tr>
                <tr>
                  <td><strong>L6 · 整行预烘焙紧贴 A8 位图（终极杀招）</strong></td>
                  <td>对高频滚动/重绘的静态中文列表，一次性用 FreeType 烤成紧贴 A8 位图，运行时走 <code>lv_draw_image(A8 + recolor)</code></td>
                  <td><strong>100% 绕开 <code>lv_draw_label</code></strong>：0 UTF-8 解码、0 FreeType 查表、0 <code>_draw_buf</code> 堆分配、整行单次 A8 混合</td>
                  <td><code>settings_menu</code> 5 行 × 2 字号仅占 ~25 KB RAM，滚屏耗时暴降 61.7%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>代码模板：用 FreeType 烘焙整行紧贴 A8 位图的关键要点</h3>
          <div class="code-block">
            <div class="code-header"><span>settings_menu.c 实战提炼：两步告别 lv_draw_label 堆分配与重复查表</span><span class="code-tag-good">推荐模板</span></div>
            <pre><code>/* 1. Pass 1 栈上缓存 <=16 个字形描述，同时算出真实墨迹框 [min_x..max_x, min_y..max_y] */
lv_font_glyph_dsc_t stack_g[16];
int32_t stack_x[16];
/* ... 遍历 UTF-8 仅查一次 lv_font_get_glyph_dsc() ... */

/* 2. Pass 2 直接取 FreeType 内部缓存位图（传 NULL 避免无谓 lv_draw_buf_create!） */
const lv_draw_buf_t *glyph_buf = lv_font_get_glyph_bitmap(&stack_g[i], NULL);
/* 拷入紧贴墨迹的 ink_w * ink_h 的 A8 缓冲区（使用 LV_MAX 合并相邻字形抗锯齿边） */
lv_font_glyph_release_draw_data(&stack_g[i]);

/* 3. 滚动绘制期：单次 lv_draw_image 零变换快路径，改色只改 img.recolor，0 堆分配！ */
lv_draw_image_dsc_t img;
lv_draw_image_dsc_init(&img);
img.src = &cache->img;              /* LV_COLOR_FORMAT_A8, stride = ink_w */
img.recolor = is_selected ? lv_color_black() : lv_color_white();
img.recolor_opa = LV_OPA_COVER;
img.opa = row_opa;
lv_draw_image(layer, &img, &bounds);</code></pre>
          </div>
        `,
      },
      {
        id: 'font-senior-tips',
        heading: '3.5 资深嵌入式工程师给 Android 开发者的 5 条“保命提醒”',
        bodyHtml: `
          <div class="callout tip">
            <div class="callout-title">经验 1：不要用手机 UFS 的眼光看嵌入式 Flash 上的 TTF</div>
            Android 手机读一个字形只需要微秒级，文件早就在 Linux Page Cache 里热着了；而 F101 的 FreeRTOS + LittleFS 几乎没有大页缓存，<strong>同帧冷加载 24 个中文字符 = 几十次慢速 Flash 随机读 + CPU 轮廓计算</strong>。凡是一屏出现 &gt;10 个固定冷汉字的页面，上线前必须专门测一次“开机后第一次打开”的 CPU 峰值，而不是只测第二次打开！
          </div>

          <div class="callout tip">
            <div class="callout-title">经验 2：全工程统一字号规范，把 256 槽当“黄金地皮”来省</div>
            设计稿上经常出现 <code>21px / 22px / 23px / 24px</code> 这种肉眼几乎分不出的细微字号差。在嵌入式上，<strong>每多 1 个字号 = 多一套 FreeType 字体句柄 + 缓存槽位加倍消耗 + 额外冷启动延迟</strong>。务必在评审设计稿时推动合并相近字号（例如把 <code>22/23/24px</code> 合并为 <code>22/24px</code>），这是性价比最高的零风险优化。
          </div>

          <div class="callout tip">
            <div class="callout-title">经验 3：动效期间绝不做“字号连续渐变”</div>
            Android 工程师很习惯给文字做 <code>textSize</code> 动画（比如从 <code>18sp</code> 平滑放大到 <code>24sp</code>）。在 LVGL + FreeType 上这是<strong>绝对禁区</strong>——动画每一帧都在生成新字号、疯狂光栅化并把 256 槽缓存冲得一干二净！如果必须做缩放动效，要么离散为 2 档字号，要么把整行文字预烘焙成 A8 位图再做缩放。
          </div>

          <div class="callout tip">
            <div class="callout-title">经验 4：不要迷信“开了 G2D 文字就会变快”</div>
            正如第 2 章源码核验结果：全志 G2D200 <strong>完全不支持 A8 文字渲染</strong>。文字永远在 CPU 上做软混合。想要文字刷新省 CPU，只有两条正路：<strong>① 减少单帧需要重画的文字像素与次数（紧脏区 + 限帧 + A8 预烘焙）</strong>；<strong>② 纯数字/固定符号且极其高频的区域，评估改用内置点阵字体</strong>。
          </div>

          <div class="callout tip">
            <div class="callout-title">经验 5：看到 LV_SYSMON 峰值飙高，先查“1 秒窗口叠加效应”</div>
            <code>LV_SYSMON</code> 报出来的 CPU 是按 <strong>1 秒滚动窗口</strong>统计的。很多时候单次操作并不慢，但如果你把“懒创建 + 切页动画 + 首帧 24 个冷字形 + 60ms 后台预热 48 个冷字形”全塞进同一秒里，CPU 立刻飙到 70%。学会用 <code>lv_anim_count_running() == 0</code> 做<strong>空闲期削峰填谷</strong>，能把尖峰无痛抹平到 20% 以下。
          </div>
        `,
      },
    ],
    checklist: [
      '我能清楚说明 LVGL 内置点阵字体与 FreeType 动态矢量字体的底层差异及各自适用场景。',
      '我理解了 F101 上 FreeType 的 cache_node 引用计数、256 槽全局共享 LRU 缓存以及 lv_draw_label.c:601 的临时 _draw_buf 堆分配暗坑。',
      '我知道为什么动效期间绝不能做连续字号渐变，以及什么时候该用“整行预烘焙紧贴 A8 位图”替代 lv_draw_label。',
      '我掌握了用空闲增量预热（lv_anim_count_running() == 0）削平首次打开页面冷启动 CPU 峰值的方法。',
    ],
  });
})();
