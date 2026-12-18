// F101 5寸TFT + VCU 硬件原理图实战教程数据
// 挂载到 window.COURSE_DATA，支持 file:// 直接打开与本地 HTTP 服务访问

window.COURSE_DATA = {
  meta: {
    title: "F101 5寸TFT + VCU 硬件原理图实战教程",
    subtitle: "面向嵌入式软件工程师的 6 周读图与排障指南",
    pdfName: "SCH_5寸tft+VCU_2026-09-30.pdf",
    totalPages: 16,
    weeklyHours: "每周 4–6 小时 · 共 6 周",
  },

  pageIndex: [
    { page: 1, name: "方案评估与框图", role: "系统架构对比（匠芯创 D125 / F101 + VCU N32G435 + TBOX）与 BOM 粗估" },
    { page: 2, name: "CN-接口", role: "外部线束连接器 CN1/CN2/CN3/CN4 与端口 ESD/TVS 保护" },
    { page: 3, name: "MCU-N32", role: "车控主控 N32G435RBL7 最小系统、引脚分配、8MHz 晶振、复位与 SWD" },
    { page: 4, name: "DRIVE", role: "车灯高边 P-MOSFET 驱动、铁喇叭、手把加热 PWM、锁电机与 ACC 控制" },
    { page: 5, name: "I/O-IN", role: "远光/近光/转向/双闪按键输入、旋转编码器、电门锁、NTC 测温与充电器检测" },
    { page: 6, name: "common", role: "系统 CAN (TCAN1042)、RS-485 (TP8485E)、一线通通信、WS2812 灯带与 5V PWM" },
    { page: 7, name: "MCU_F101", role: "仪表 SoC F101 引脚复用、SPI0/RGB/SDIO/USB、24MHz 晶振与 PCF8563 RTC" },
    { page: 8, name: "POWER", role: "电源树（ACC12V/BAT+ → 5V → 3V3/1V2/0V9/MCU_3V3）、USB Device 与上电时序注释" },
    { page: 9, name: "FLASH", role: "256Mb SPI NOR Flash (BY25FQ256) 与 TF 卡槽（未贴装）及等长/阻抗约束" },
    { page: 10, name: "WIFI-BT", role: "CDW-20800-D4 Wi-Fi/BT 模块（SDIO + UART3）、TL8733BLSC（未贴装）与天线匹配" },
    { page: 11, name: "Audio", role: "音频功放 TC2018 与扬声器输出 CN7 滤波网络" },
    { page: 12, name: "车把振动", role: "左右车把振动驱动与 JTAG/SDC1 复用接口" },
    { page: 13, name: "LCD_RGB", role: "LCD 逻辑供电开关 (AO3401A)、RY3730 背光升压恒流与 40-pin RGB565 接口" },
    { page: 14, name: "COMM", role: "雷达 CAN 收发器 (TCAN1042) 与外置音频 2N7002 电平转换" },
    { page: 15, name: "LED_DRV", role: "AP3012 升压与指示灯/氛围灯 LED 恒流驱动" },
    { page: 16, name: "USB", role: "FE1.1S 4 口 USB 2.0 Hub（上行接 F101，下行接 4G 与记录仪）及 90Ω 差分约束" },
  ],

  chapters: [
    {
      id: "overview",
      badge: "导读",
      title: "课程总览与读图顺序",
      subtitle: "为什么不要从第 1 页逐页硬啃？先建立全局地图与 6 周验收目标。",
      studyTime: "30 分钟",
      pages: [1, 2, 3, 7],
      summary:
        "这份 16 页原理图（TFT_VCU_V0.1）包含两颗核心芯片：第 3 页是负责车身控制的 N32G435 MCU（微控制器），第 7 页是负责 5 寸 TFT（薄膜晶体管液晶屏）仪表显示的 F101 SoC（片上系统）。建议按「连接器和按键 → 电源 → 两颗主控 → 通信接口 → 显示与驱动 → 实板排查」的顺序学习，从最直观的外部信号切入，逐步建立跨页追线和实板定位能力。",
      sections: [
        {
          heading: "一、为什么推荐按功能链路读图？",
          body: `
            <p>很多软件工程师第一次打开多页原理图时，习惯从第 1 页翻到第 16 页，结果在第 1 页的方案评估框图和第 3 页密密麻麻的 MCU 引脚表里迅速迷失。工程上读原理图应该<strong>带着信号路径去追</strong>：先从第 2 页连接器和第 5 页按键电路入手，掌握网络标号（Net Label）与跨页端口（Off-Sheet Port）的追踪方法，再回来看电源和主控，效率会高得多。<sup><a href="#ref-overview-1">[1]</a></sup></p>
            <div class="callout info">
              <strong>第一课小闭环目标：</strong>读完 SparkFun 原理图符号与连线章节后，直接打开本图第 2 → 5 → 3 页，亲手画出「远光按键 → KHIGH → N32 PC5」的完整链路，并标出每段网名、电压和器件作用。一旦跑通这条闭环，你就能用完全相同的方法独立读懂 Wi-Fi、USB 4G 和 RGB LCD。
            </div>
          `,
        },
        {
          heading: "二、6 周学习路线图",
          body: `
            <p>按每周 <strong>4–6 小时</strong>节奏安排，验收标准不是背下公式，而是<strong>能跨页追踪一条完整电路，说清正常时应该测到什么电平/波形，以及异常时第一步该查哪里</strong>。</p>
            <div tabindex="0" role="region" aria-labelledby="roadmap-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="roadmap-caption">F101 + VCU 原理图 6 周学习路线图</caption>
                <thead>
                  <tr>
                    <th>阶段</th>
                    <th>核心知识点</th>
                    <th>本图实战练习</th>
                    <th>涉及页码</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>第 1 周 · 基础电路</th>
                    <td>位号、引脚号、网名、测试点、NC/选装件；欧姆定律、分压、上下拉、RC 滤波、TVS</td>
                    <td>从远光按键追到 KHIGH 与 N32 输入，推导高/低有效两种装配下的电平</td>
                    <td>P2 → P5 → P3</td>
                  </tr>
                  <tr>
                    <th>第 2 周 · 电源树</th>
                    <td>LDO / Buck / Boost 拓扑、VIN/EN/SW/FB、反馈分压、去耦、电源域、上电时序</td>
                    <td>绘制 5V / 3V3 / 1V2 / 0V9 / Wi-Fi 电源树，将 F101 上电时序转成待测清单</td>
                    <td>P8 → P7, P10</td>
                  </tr>
                  <tr>
                    <th>第 3 周 · 最小系统</th>
                    <td>GPIO 电压域、引脚复用、复位、BOOT 启动脚、晶振、SWD、SPI NOR Flash</td>
                    <td>制作 N32G435 与 F101 五要素对比表；对比 SPI Flash 与 TF-Card 信号</td>
                    <td>P3, P7, P9</td>
                  </tr>
                  <tr>
                    <th>第 4 周 · 通信接口</th>
                    <td>UART/I²C/SPI/SDIO 电气特性；CAN/RS-485 差分与端接；USB Host/Hub/VBUS</td>
                    <td>追通系统 CAN、雷达 CAN、RS-485、SDIO Wi-Fi 与 USB 4G 全链路</td>
                    <td>P6, P14, P7, P10, P16, P2</td>
                  </tr>
                  <tr>
                    <th>第 5 周 · 驱动与显示</th>
                    <td>MOSFET 高低边开关、感性负载保护、PWM、LED 恒流、RGB LCD 时序、音频功放</td>
                    <td>区分车灯控制路径与负载电流路径；拆解 LCD 逻辑供电、RGB 时序与背光升压</td>
                    <td>P4, P11, P13, P15</td>
                  </tr>
                  <tr>
                    <th>第 6 周 · SI 与排障</th>
                    <td>传输线、单端/差分阻抗、等长、ESD/EMC；万用表与示波器实板排查法</td>
                    <td>对比 P9/P10 单端 50Ω 与 P16 差分 90Ω 约束；建立软硬件对照排障表</td>
                    <td>P9, P10, P13, P16</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "三、16 页原理图全图索引",
          body: `
            <p>点击任意页码的「查看整页」按钮，可随时在高清灯箱中浏览对应原图（支持放大与拖拽/滚动查看细节）。</p>
            <div class="page-grid" id="overview-page-grid"></div>
          `,
        },
      ],
      references: [
        {
          id: "ref-overview-1",
          title: "SparkFun: How to Read a Schematic",
          url: "https://learn.sparkfun.com/tutorials/how-to-read-a-schematic/overview",
          note: "最佳英文入门教程，讲解符号、节点、网名与跨页阅读方法。",
        },
        {
          id: "ref-overview-2",
          title: "嘉立创 EDA 官方快速入门教程",
          url: "https://prodocs.lceda.cn/cn/quick-start.html",
          note: "本份原理图即由嘉立创 EDA 绘制，熟悉其网络标签、NC 灰显与图框规范很有帮助。",
        },
      ],
    },

    {
      id: "week1",
      badge: "第 1 周",
      title: "符号、网络和基础电路",
      subtitle: "从远光按键追到 N32 输入：掌握跨页追线、上下拉、分压、RC 滤波、TVS 与 NC 选装件。",
      studyTime: "4–6 小时",
      pages: [2, 5, 3],
      summary:
        "本周完成学习路线图的「第一课小闭环」。我们以远光灯按键为线索，从第 2 页外部连接器 CN2 出发，经过第 5 页输入调理与保护电路，最终抵达第 3 页 N32G435 的 PC5 引脚，彻底搞懂每一个电阻、电容、TVS 管和 NC 选装件的作用。",
      sections: [
        {
          heading: "一、关键知识点与符号规范",
          body: `
            <ul class="kp-list">
              <li><strong>位号（Designator）与引脚号：</strong>如 <code>R70</code>（电阻）、<code>C72</code>（电容）、<code>D48</code>（二极管/TVS）、<code>TP51</code>（Test Point，测试点）、<code>CN2</code>（Connector，连接器）、<code>U9</code>（集成电路）。同一张图里位号全局唯一，是原理图、PCB（印制电路板）和 BOM（Bill of Materials，物料清单）三者一一对应的桥梁。<sup><a href="#ref-w1-1">[1]</a></sup></li>
              <li><strong>网名（Net Name）与跨页连接：</strong>只要网络标号完全一致（如 <code>远光灯按键检测</code>、<code>KHIGH</code>、<code>MCU_3V3</code>），即使不在同一页，在 PCB 上也是电气连通的。注意区分「十字交叉无圆点（不相连）」与「T 形或带红/绿节点（相连）」。<sup><a href="#ref-w1-1">[1]</a></sup></li>
              <li><strong>NC 与选装件（Not Connected / DNP，Do Not Populate）：</strong>嘉立创 EDA（电子设计自动化软件）中带 <code>_NC</code> 后缀或整块灰显的器件（如 <code>R60 2.2kΩ_NC</code>）表示<strong>PCB 上留了焊盘，但默认 BOM 不贴装</strong>，用于兼容不同硬件版本或高/低有效配置。<sup><a href="#ref-w1-2">[2]</a></sup></li>
              <li><strong>欧姆定律与基础模拟电路：</strong>读懂数字输入口，核心靠四大基础工具——欧姆定律（<span class="formula">U = I × R</span>）、<strong>电阻分压</strong>、<strong>上拉/下拉电阻</strong>与 <strong>RC（阻容）低通滤波</strong>，下一节结合本板实例逐一拆解。<sup><a href="#ref-w1-3">[3]</a></sup><sup><a href="#ref-w1-4">[4]</a></sup></li>
              <li><strong>ESD / TVS 瞬态抑制二极管：</strong>ESD（Electrostatic Discharge，静电放电）防护常用 TVS（Transient Voltage Suppressor，瞬态电压抑制二极管），并联在信号线与 GND（参考地）之间（如 <code>D48 CESD3V3D3</code>）。正常工作时呈高阻态不影响信号；当线束引入静电或浪涌脉冲超过击穿电压时迅速导通泄放到 GND，保护后端 MCU IO（输入输出）口。<sup><a href="#ref-w1-5">[5]</a></sup></li>
            </ul>
          `,
        },
        {
          heading: "二、基础电路精讲：欧姆定律、分压、上下拉、RC 滤波与保护器件",
          body: `
            <p>很多软件工程师看按键或传感器输入电路时，面对三四个电阻、电容和二极管容易发懵。其实它们各自职责非常明确，下面结合本板真实电路逐一讲透：</p>

            <h3>1. 欧姆定律、串并联、电流回路与 0Ω 电阻</h3>
            <p>硬件电路最底层的规则只有两条：<strong>欧姆定律</strong>（<span class="formula">U = I × R</span>，电压 = 电流 × 电阻）和<strong>电流必须形成闭合回路</strong>（电流从电源正极出发，经过器件做功后，一定要流回 GND 参考地，GND 不是“垃圾桶”，而是回路的终点和 0V 基准）。<sup><a href="#ref-w1-3">[3]</a></sup></p>
            <ul class="kp-list">
              <li><strong>串联与并联直觉：</strong>电阻串联时电流处处相等、总阻值相加（<span class="formula">R<sub>总</sub> = R1 + R2</span>），用来<strong>限流或分压</strong>；电阻并联时两端电压相等、总阻值变小（<span class="formula">1/R<sub>总</sub> = 1/R1 + 1/R2</span>），用来分流或增大功率。</li>
              <li><strong>为什么原理图里到处是「0Ω 电阻」？</strong>（如第 8 页 <code>R109/R111</code>、第 10 页 <code>R76</code>、第 7 页 <code>R219/R142</code>）：0Ω 电阻在工程上相当于「可控跳线」，用来①兼容不同硬件配置（贴 <code>R219</code> 供 1.2V，贴 <code>R142</code> 供 1.8V）；②调试时方便拆掉断开后级、或串万用表测单路功耗电流；③隔离不同网络名便于 PCB 布局。</li>
            </ul>

            <h3>2. 电阻分压（Voltage Divider）</h3>
            <p>两个电阻 <code>R1</code>（上臂）和 <code>R2</code>（下臂）串联接在输入电压 V<sub>in</sub> 与 GND 之间，流过两者的电流相等（<span class="formula">I = V<sub>in</sub> / (R1 + R2)</span>），因此中间节点输出电压 V<sub>out</sub> 按电阻比例分配：<sup><a href="#ref-w1-3">[3]</a></sup><sup><a href="#ref-w1-4">[4]</a></sup></p>
            <div class="formula-block">V<sub>out</sub> = V<sub>in</sub> × R2 / (R1 + R2)</div>
            <ul class="kp-list">
              <li><strong>作用：</strong>把高于芯片耐压的外部电压（如 5V、12V）按比例降到 3.3V MCU 可安全识别的电平，或者为电源芯片 FB（反馈）脚提供采样比例。</li>
              <li><strong>本板实例 A（远光高有效按键分压，第 5 页）：</strong>若改成高有效按键（按下时输入 +5V）并贴装虚线框内的 <code>R60 (2.2kΩ)</code>、撤除上拉 <code>R69</code>，则串联电阻 <code>R70 (2.2kΩ)</code> 作为上臂、<code>R60 (2.2kΩ)</code> 作为下臂，中间节点电压为 <span class="formula">5V × 2.2 / (2.2 + 2.2) = 2.5V</span>，刚好落在 3.3V MCU 的高电平识别区间（高于 V<sub>IH</sub> ≈ 2.0V，且低于 3.3V 上限）。</li>
              <li><strong>本板实例 B（电门锁 12V 检测分压，第 5 页左下）：</strong>整车电门锁送来约 12V 信号，不能直接进 N32 引脚。图中用 <code>R204 (100kΩ) + R209 (100kΩ) = 200kΩ</code> 作上臂、<code>R210 (100kΩ)</code> 作下臂分压：<span class="formula">12V × 100 / (200 + 100) = 4.0V</span>，再由并联的 3.3V 稳压管 <code>D6 (BZT52C3V3)</code> 钳位在 3.3V，安全送给 MCU <code>12_PWR_EN_MCU</code>。</li>
            </ul>

            <h3>3. 上拉电阻（Pull-up）与下拉电阻（Pull-down）</h3>
            <p>数字芯片的输入引脚阻抗极高，如果既不接电源也不接地（称为<strong>悬空 / Floating</strong>），引脚会像天线一样拾取周围电磁噪声，导致固件读到的电平在 <code>0</code> 和 <code>1</code> 之间随机跳变。上拉与下拉电阻就是用来给信号设定<strong>「无输入时的确定默认态」</strong>：</p>
            <div tabindex="0" role="region" aria-labelledby="pull-table-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="pull-table-caption">上拉电阻 vs 下拉电阻原理与本板实例对比</caption>
                <thead>
                  <tr>
                    <th>类型</th>
                    <th>接法与默认电平</th>
                    <th>外部触发方式</th>
                    <th>本板真实电路实例</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>上拉电阻<br>（Pull-up）</th>
                    <td>电阻一端接信号线，另一端接正电源（如 <code>MCU_3V3</code>）→ 空闲时默认<strong>高电平（1）</strong></td>
                    <td>外部开关闭合将信号线拉到 GND（<strong>低有效</strong>）</td>
                    <td>第 5 页远光按键 <code>R69 (20kΩ)</code> 上拉到 <code>MCU_3V3</code>：松开时 <code>KHIGH = 3.3V</code>；按下接地时与 <code>R70 (2.2kΩ)</code> 分压变为 <code>0.33V</code>（逻辑 0）。</td>
                  </tr>
                  <tr>
                    <th>下拉电阻<br>（Pull-down）</th>
                    <td>电阻一端接信号线，另一端接 <code>GND</code> → 空闲时默认<strong>低电平（0）</strong></td>
                    <td>外部接入高电平（<strong>高有效</strong>），或由 MCU 主动输出高电平唤醒</td>
                    <td>
                      ① 第 5 页 <code>R60 (2.2kΩ_NC)</code>：高有效装配时把空闲态下拉到 0V；<br>
                      ② 第 4 页远光驱动 <code>R24 (10kΩ)</code>：防止 N32 复位期间 IO 悬空导致车灯误亮；<br>
                      ③ 第 10 页 Wi-Fi <code>R304 (10kΩ)</code>：把 <code>WIFI_ON</code> 默认拉低关断，等固件初始化完再拉高开启。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout info">
              <strong>阻值怎么选的直觉？</strong>常见上下拉阻值在 <strong>4.7kΩ – 20kΩ</strong> 之间：阻值太小（如 100Ω）时，按键按下电流过大白白耗电（<span class="formula">3.3V / 100Ω = 33mA</span>）；阻值太大（如 1MΩ）时，驱动能力太弱，线束容易受干扰误触发（称为「弱上拉」）。
            </div>

            <h3>4. RC 低通滤波（RC Low-Pass Filter）</h3>
            <p>电阻 <code>R</code> 串联在信号路径上，电容 <code>C</code> 并联在信号线与 <code>GND</code> 之间，就组成最经典的一阶 <strong>RC 低通滤波器</strong>。理解它只需要记住电容的物理特性——<strong>「隔直流、阻低频、通高频」</strong>：<sup><a href="#ref-w1-3">[3]</a></sup><sup><a href="#ref-w1-4">[4]</a></sup></p>
            <div class="formula-block">时间常数 τ = R × C &nbsp;&nbsp;|&nbsp;&nbsp; 截止频率 f<sub>c</sub> = 1 / (2πRC)</div>
            <ul class="kp-list">
              <li><strong>为什么叫「低通」？</strong>当信号变化很慢（直流或低频，如人手按按键，每秒几次）时，电容近似开路，信号几乎无衰减地通过 <code>R</code> 到达 MCU；当车上电机、继电器或开关电源串进来 MHz 级高频干扰尖峰时，电容对高频呈现极低阻抗，直接把高频噪声「短路」泄放到 GND。</li>
              <li><strong>本板实例 A（远光按键滤波，第 5 页）：</strong><code>R67 (120Ω)</code> 与 <code>C72 (10nF)</code> 构成 RC 低通滤波，时间常数 <span class="formula">τ = 120Ω × 10nF = 1.2µs</span>，截止频率 <span class="formula">f<sub>c</sub> ≈ 133kHz</span>。按键状态切换（几十毫秒级）不受任何影响，而微秒级以下的电磁毛刺会被显著削平。</li>
              <li><strong>硬件 RC 滤波 vs 软件消抖的分工：</strong>机械按键按下瞬间会产生 5–20ms 的金属弹片抖动（属于几十 Hz 的低频），<code>1.2µs</code> 的 RC 滤不掉机械抖动——因此工程上通常由<strong>硬件 RC 滤除高频电磁干扰 + 软件延时 10–20ms 消除机械抖动</strong>配合完成。</li>
              <li><strong>延伸实例 B（RC 充电延时，第 8 页）：</strong>RC 不仅能滤波，还能做定时延时！电容两端电压不能突变，从 0 充到 63.2% 目标电压需要 1 个 τ。第 8 页 <code>U25 (0.9V)</code> 的 EN 脚用 <code>R217/R218 (100kΩ)</code> 给 <code>C17 (100nF)</code> 充电（等效 τ ≈ 5ms），就是利用 RC 充电缓慢爬升的特性，让内核 0.9V 晚于 3.3V 至少 2ms 上电！</li>
            </ul>

            <h3>5. 二极管、稳压管与 TVS 保护器件</h3>
            <p>原理图里常见的三角形加竖杠符号是二极管家族，核心特性都是<strong>单向导电</strong>，但不同型号分工完全不同：<sup><a href="#ref-w1-5">[5]</a></sup></p>
            <ul class="kp-list">
              <li><strong>肖特基二极管（Schottky）：</strong>正向导通压降低（约 <code>0.2–0.4V</code>，普通硅管约 <code>0.7V</code>）、开关速度快。本板用它做<strong>防反接与电源或逻辑</strong>（如第 8 页 <code>D59 SS34</code> 防止 12V 接反烧板，<code>U26 SS13</code> 合并两路 5V 给 MCU 供电）以及 Boost 升压续流（第 13 页 <code>D79 DSS24</code>）。</li>
              <li><strong>齐纳稳压管（Zener）：</strong>反向接入电路，超过击穿电压后把电压稳定钳位在标称值（如第 5 页 <code>D6 BZT52C3V3</code> 把电门锁分压后的 4.0V 稳在 3.3V，保护 MCU）。</li>
              <li><strong>TVS / ESD 保护管：</strong>专为纳秒级高压静电/浪涌设计（如第 5 页 <code>D48 CESD3V3D3</code>、第 2 页 <code>D16/D18 ESD9B5VL</code>、第 8 页 <code>D60 SMAJ15A</code>）。正常工作时漏电流极小近乎断路；一旦外部线束打来几千伏静电，它瞬间导通把能量导到 GND，保护脆弱的 MCU/USB 芯片。高速线（如 USB）必须选<strong>超低结电容</strong>型号（如 <code>ESD9B5VL</code>），否则电容太大把高速方波磨圆导致通信失败。</li>
            </ul>
          `,
        },
        {
          heading: "三、PDF 实战追线：第 2 页 → 第 5 页 → 第 3 页",
          body: `
            <p><strong>步骤 1（第 2 页 CN-接口）：</strong>在右上角 <code>CN2</code>（8-pin 连接器）的第 7 脚找到网络 <code>远光灯按键检测</code>（第 5 脚为 <code>近光灯按键检测</code>）。这就是车身线束进入主板的第一站。</p>
          `,
          figures: [
            {
              src: "assets/crops/w1_cn2_key.png",
              fullPage: 2,
              title: "图 1-1：第 2 页 CN2 连接器——远光灯按键检测（Pin 7）入口",
              caption: "外部按键线束从 CN2 Pin 7 进入板卡，赋予网络名「远光灯按键检测」，随后跨页连接到第 5 页。",
            },
          ],
        },
        {
          heading: "四、核心电路拆解：第 5 页 远光按键调理电路",
          body: `
            <p><strong>步骤 2（第 5 页 I/O-IN）：</strong>在左上角「远光」模块中，网络 <code>远光灯按键检测</code> 从左向右依次经过以下器件，最终输出 <code>KHIGH</code>：</p>
            <ol class="trace-steps">
              <li><code>TP51</code>：输入侧测试点，可在实板上直接用万用表测量外部按键线束进板后的电压。</li>
              <li><code>R70 (2.2kΩ)</code>：<strong>串联限流电阻</strong>。当外部引入高于 3.3V 的电压或静电浪涌时，限制流入 TVS 与 MCU 钳位二极管的电流。</li>
              <li><code>R69 (20kΩ)</code>：<strong>上拉电阻</strong>，接到 <code>MCU_3V3</code>。在默认低有效配置下，按键松开（外部悬空）时把节点稳定拉到 3.3V。</li>
              <li><code>D48 (CESD3V3D3)</code>：<strong>3.3V ESD/TVS 保护管</strong>，将节点电压钳位在安全范围内，防止线束静电打坏 N32 引脚。</li>
              <li><code>R60 (2.2kΩ_NC)</code>：虚线框内标注<strong>「按键为高有效的时候焊接框中器件」</strong>。默认不贴装（NC）；若改成高有效按键（如按下接 12V 或高电平），则贴装 <code>R60</code>（并按需去掉上拉 <code>R69</code> 或调整分压比），让 <code>R70</code> 与 <code>R60</code> 构成电阻分压网络。</li>
              <li><code>R67 (120Ω) + C72 (10nF)</code>：<strong>RC 低通滤波</strong>，时间常数 <span class="formula">τ = 120Ω × 10nF = 1.2µs</span>（<span class="formula">f<sub>c</sub> ≈ 133kHz</span>），滤除高频毛刺（低频机械抖动仍由软件消抖处理）。</li>
              <li><code>TP52</code> 与网名 <code>KHIGH</code>：滤波后的 MCU 侧测试点与跨页网络名。</li>
            </ol>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么 <code>R70 (2.2kΩ)</code> 必须放在 <code>D48 (TVS)</code> 左边，而不是直接把线束接到 TVS 和引脚？</strong>两轮车线束暴露在户外且长达 1–2 米，容易引入 ±8kV 人体静电甚至线束破皮误碰 12V。把 <code>R70</code> 放在最前端，既能在静电冲击时和 TVS 共同分压限流（避免 TVS 被大能量烧成短路），又能在误碰 12V 时把电流死死限在 <span class="formula">(12V − 3.3V) / 2.2kΩ ≈ 4mA</span> 以内，救下 MCU 内部钳位二极管。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么上拉电阻 <code>R69</code> 选 <code>20kΩ</code>，而不是 <code>100Ω</code> 或 <code>1MΩ</code>？</strong>阻值太小（如 100Ω），按键按住时白白消耗 33mA 发热；阻值太大（如 1MΩ），雨天线束受潮漏电或电机电磁干扰就能把电平拉偏导致误触发。车载低速开关常用 <code>4.7kΩ–20kΩ</code>，兼顾低功耗与抗干扰能力。</li>
                <li><span class="pro-tag tip">实战技巧</span>实板排查「按键失灵」时，优先用万用表测 <code>TP51</code> 和 <code>TP52</code> 两点电压差：如果 <code>TP51</code> 正常变低而 <code>TP52</code> 不变，多半是 <code>R70/R67</code> 虚焊或 <code>D48/C72</code> 短路；若 <code>TP52</code> 正常变化但软件没反应，直接查 N32 的 <code>PC5</code> 引脚配置和软件消抖。</li>
                <li><span class="pro-tag improve">原图完善建议</span>虚线框标注「按键为高有效的时候焊接框中器件（<code>R60 2.2kΩ_NC</code>）」，但若真改为高有效，<strong>必须同步把上拉电阻 <code>R69 (20kΩ)</code> 改成 NC 不贴</strong>（否则释放时节点会被抬高约 0.33V），且若外部高有效是 12V，需把 <code>R70</code> 调大到如 <code>10kΩ</code> 做安全分压，避免长期靠 <code>D48</code> 钳位发热。建议在原理图 <code>R69</code> 旁补充「高有效时 NC」注释，防止产线贴错。</li>
              </ul>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w1_key_highbeam.png",
              fullPage: 5,
              title: "图 1-2：第 5 页 远光与近光/行车灯按键输入调理电路",
              caption: "注意虚线框内的 R60 (2.2kΩ_NC) 选装件注释，以及 TP51（输入侧）与 TP52（MCU 侧）两个测试点的位置。",
            },
          ],
        },
        {
          heading: "五、抵达主控：第 3 页 N32G435 输入引脚",
          body: `
            <p><strong>步骤 3（第 3 页 MCU-N32）：</strong>在第 3 页 <code>U9 (N32G435RBL7)</code> 左侧引脚列中找到 <strong>Pin 25 (PC5)</strong>，其网络名正是 <code>KHIGH</code>，旁边有中文注释「远光按键检测」。相邻的 <code>PC4</code> 是 <code>KRIGHT</code>，<code>PA7</code> 是 <code>KHAZARD</code>，<code>PB2</code> 是 <code>KLOW/OUT</code>。</p>
          `,
          figures: [
            {
              src: "assets/crops/w1_n32_khigh.png",
              fullPage: 3,
              title: "图 1-3：第 3 页 N32G435RBL7 左侧引脚——KHIGH 接入 Pin 25 (PC5)",
              caption: "跨页追线终点：KHIGH 接入 U9 Pin 25 (PC5)。固件需将 PC5 配置为浮空输入或上拉输入（外部已有 R69 上拉）。",
            },
          ],
        },
        {
          heading: "六、练习与自测：高有效 vs 低有效装配下的 MCU 电平",
          body: `
            <p>按图中注释，分别推演<strong>默认低有效装配（R69 贴装、R60 不贴）</strong>与<strong>高有效装配（贴装 R60、按键按下接入高电平如 5V/12V，通常不贴 R69 或调整分压比）</strong>时，按下和释放瞬间 <code>KHIGH (TP52)</code> 应该测到什么电平？</p>
            <details class="quiz-box">
              <summary>点击查看参考推演与真值表</summary>
              <div class="quiz-content">
                <div tabindex="0" role="region" aria-labelledby="w1-truth-caption" class="table-wrapper">
                  <table class="data-table">
                    <caption id="w1-truth-caption">远光按键不同装配方式下的 KHIGH 预期电平</caption>
                    <thead>
                      <tr>
                        <th>装配方式</th>
                        <th>按键释放（悬空）</th>
                        <th>按键按下</th>
                        <th>固件 GPIO 判定</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th>低有效（默认：R69=20kΩ，R60=NC，按下接 GND）</th>
                        <td>外部开路，<code>R69</code> 上拉到 <code>MCU_3V3</code> → <strong>≈ 3.3V（逻辑 1）</strong></td>
                        <td><code>R69 (20kΩ)</code> 与 <code>R70 (2.2kΩ)</code> 分压：<span class="formula">3.3V × 2.2 / (20 + 2.2) ≈ <strong>0.33V</strong></span>（远低于 V<sub>IL</sub> 输入低电平门限 → <strong>逻辑 0</strong>）</td>
                        <td>读到 <code>0</code> 表示远光按下</td>
                      </tr>
                      <tr>
                        <th>高有效（贴装 R60=2.2kΩ，撤除 R69，按下接 +5V）</th>
                        <td><code>R60</code> 下拉到 GND → <strong>0V（逻辑 0）</strong></td>
                        <td><code>R70 (2.2kΩ)</code> 与 <code>R60 (2.2kΩ)</code> 等比分压：<span class="formula">5V × 2.2 / (2.2 + 2.2) = <strong>2.5V</strong></span>（高于 V<sub>IH</sub> 输入高电平门限 → <strong>逻辑 1</strong>；若接 12V 需按注释增大 R70 调整分压，避免靠 D48 长期钳位）</td>
                        <td>读到 <code>1</code> 表示远光按下</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          `,
        },
      ],
      checklist: [
        "在 PDF 第 2、5、3 页独立找到 CN2 Pin 7 → R70/R69/D48/R67/C72 → U9 Pin 25 (PC5)",
        "算清默认低有效模式下按键按下时 KHIGH 的分压值（约 0.33V）",
        "理解 R60 标注 _NC 的工程含义，以及 D48 TVS 的保护机制",
      ],
      references: [
        {
          id: "ref-w1-1",
          title: "SparkFun: How to Read a Schematic",
          url: "https://learn.sparkfun.com/tutorials/how-to-read-a-schematic/overview",
          note: "符号、连接点、网络标签与跨页追线基础。",
        },
        {
          id: "ref-w1-2",
          title: "嘉立创 EDA 官方教程",
          url: "https://prodocs.lceda.cn/cn/quick-start.html",
          note: "NC 选装件、网络标号与测试点规范。",
        },
        {
          id: "ref-w1-3",
          title: "清华大学《电路原理》（国家智慧教育平台）",
          url: "https://higher.smartedu.cn/course/62354cad9906eace048d1b4e",
          note: "电阻网络、分压、基尔霍夫定律与一阶 RC 电路。",
        },
        {
          id: "ref-w1-4",
          title: "邱关源、罗先觉《电路》第 6 版",
          url: "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=60f7238badb85dae6a2f4523",
          note: "重点阅读电阻电路、分压、戴维南等效与一阶 RC 响应。",
        },
        {
          id: "ref-w1-5",
          title: "All About Circuits: Diodes & Input Protection",
          url: "https://www.allaboutcircuits.com/textbook/",
          note: "在线免费教材，查阅二极管、TVS 钳位与上下拉电路。",
        },
      ],
    },

    {
      id: "week2",
      badge: "第 2 周",
      title: "电源树与上电时序",
      subtitle: "读懂 Buck、LDO、EN 使能、FB 反馈分压与 F101 上电时序要求，建立全板供电地图。",
      studyTime: "4–6 小时",
      pages: [8, 7, 10],
      summary:
        "硬件排障的第一原则是「先查电，再查时钟和复位，最后查数据」。本周聚焦第 8 页 POWER，把两路输入（ACC12V 与 BAT+）如何逐级转换成 VCC_5V、MCU_3V3、VCC_3V3、VCC_1V2、VCC_0V9 和 Wi-Fi 电源梳理成一张清晰的电源树，并把 F101 上电时序注释转化为示波器实测项目。",
      sections: [
        {
          heading: "一、关键知识点：Buck / LDO 与典型引脚",
          body: `
            <ul class="kp-list">
              <li><strong>Buck（降压型 DC-DC）：</strong>效率高（通常 85%–95%），适合压差大或电流大的场景（如 12V→5V、5V→3.3V/1.5A）。核心外围器件是<strong>电感（L）+ 输入/输出滤波电容</strong>，关键引脚为 <code>IN/VIN</code>（输入）、<code>EN</code>（使能）、<code>LX/SW</code>（开关节点，接电感）、<code>FB</code>（反馈）。<sup><a href="#ref-w2-1">[1]</a></sup><sup><a href="#ref-w2-2">[2]</a></sup></li>
              <li><strong>LDO（低压差线性稳压器）：</strong>外围极简、纹波小、静态功耗低，但效率 <span class="formula">η ≈ V<sub>out</sub> / V<sub>in</sub></span>，压差大时发热严重。本板用 <code>U27 ME6811C33M5G</code>（空载仅 350µA）为待机/车控 <code>MCU_3V3</code> 单独供电。<sup><a href="#ref-w2-2">[2]</a></sup></li>
              <li><strong>反馈分压公式（FB）：</strong>常见同步 Buck（如 SY8088、RY3408）内部参考电压 <span class="formula">V<sub>REF</sub> = 0.6V</span>，输出电压由上拉反馈电阻 R<sub>top</sub> 与下拉电阻 R<sub>bot</sub> 决定：<div class="formula-block">V<sub>out</sub> = V<sub>REF</sub> × (1 + R<sub>top</sub> / R<sub>bot</sub>)</div><sup><a href="#ref-w2-3">[3]</a></sup></li>
              <li><strong>去耦电容（Decoupling）：</strong>通常采用「大容值（10µF/22µF）滤低频 + 小容值（100nF）滤高频」并紧贴芯片电源脚放置，为瞬态切换电流提供就近低阻抗回流路径。<sup><a href="#ref-w2-4">[4]</a></sup></li>
              <li><strong>电源域与上电时序：</strong>SoC 内部通常把 I/O 电源（3.3V）、DRAM 电源（1.2V/1.8V）和内核电源（0.9V）分开。通过把前级输出接到后级 DC-DC 的 <code>EN</code> 脚（甚至加 RC 延时）即可用纯硬件实现上电先后顺序。</li>
            </ul>
          `,
        },
        {
          heading: "二、基础电路精讲：LDO、Buck 开关原理、去耦电容与上电时序",
          body: `
            <p>软件工程师看电源页最常困惑三个问题：为什么同样是降压有的用 LDO 有的用 Buck？芯片旁边为什么总要贴一堆 10µF 和 100nF 电容？上电先后差 2ms 真的重要吗？</p>

            <h3>1. LDO 的本质：自动调节阻值的“可变电阻”</h3>
            <p>LDO（低压差线性稳压器）内部可以理解成一颗自动调阻值的功率管：多余的电压 <span class="formula">(V<sub>in</sub> − V<sub>out</sub>)</span> 全部变成热量散掉，因此发热功率为 <span class="formula">P<sub>热</sub> = (V<sub>in</sub> − V<sub>out</sub>) × I<sub>out</sub></span>。<sup><a href="#ref-w2-2">[2]</a></sup></p>
            <ul class="kp-list">
              <li><strong>算笔账就懂为什么不能全用 LDO：</strong>如果把 12V 直接用 LDO 降到 3.3V 给 1.5A 的 F101 供电，LDO 自己白白发热 <span class="formula">(12 − 3.3) × 1.5 = 13.05W</span>，瞬间烫冒烟！</li>
              <li><strong>什么时候最适合用 LDO？</strong>压差小、电流小、或者要求极低噪声/极低待机功耗的场景。比如第 8 页 <code>U27 (ME6811C33M5G)</code> 从 5V 降到 3.3V 只给车控 N32 供电（空载静态电流仅 350µA，正常工作仅几十 mA，发热不到 0.1W，且电源非常干净）。</li>
            </ul>

            <h3>2. Buck（降压 DC-DC）的本质：高频开关 + 电感储能</h3>
            <p>为了避免像 LDO 那样把多余能量烧成热量，Buck 芯片内部用 MOS 管以几百 kHz 到 1.5MHz 的频率高速“切通—切断”输入电压，再靠<strong>电感 L（电流不能突变，像飞轮平滑电流）</strong>和<strong>输出电容 C（电压不能突变，像水池平滑电压）</strong>把高压脉冲平顺成低压直流，效率可达 85%–95%。<sup><a href="#ref-w2-1">[1]</a></sup></p>
            <ul class="kp-list">
              <li><strong>闭环稳压直觉：</strong>芯片内部有一个精确基准源（如 <code>0.6V</code>），它时刻盯着 <code>FB</code> 脚——一旦负载变重导致输出掉了一点点，<code>FB</code> 低于 0.6V，芯片立刻拉长开关导通时间（增大占空比）把电压拉回目标值；反之则缩短导通时间。</li>
              <li><strong>实板测量提醒：</strong>用示波器点 <code>LX/SW</code> 脚（如 <code>U5</code> Pin 3）看到的是高速方波，点<strong>电感另一端</strong>（如 <code>C27</code> 处）才是平滑的 3.3V 直流！</li>
            </ul>

            <h3>3. 为什么电源脚旁永远要并联「10µF + 100nF」去耦电容？</h3>
            <p>芯片内部百万级晶体管在时钟沿同时翻转，会在纳秒级瞬间抽取尖峰电流。PCB 走线有寄生电感，远处电源来不及送电，电压就会瞬间跌落导致芯片死机或复位。<sup><a href="#ref-w2-4">[4]</a></sup></p>
            <ul class="kp-list">
              <li><strong>大电容（10µF/22µF）像水库：</strong>储电量足，负责应对毫秒级的低频负载波动，但自身寄生电感较大，高频响应慢。</li>
              <li><strong>小电容（100nF/0.1µF）像桌边水杯：</strong>容量小但高频阻抗极低，必须<strong>紧贴芯片电源脚放置</strong>，专门负责纳秒级高频尖峰电流的就近补给与噪声回流。</li>
            </ul>

            <h3>4. 为什么 SoC 如此在意「上电时序」？</h3>
            <p>F101 这类多电源域 SoC 内部，3.3V IO 域、1.2V DRAM 域和 0.9V 内核域之间存在寄生二极管。如果内核电先起来而 IO 电还没起（或反过来违反手册顺序），可能产生大电流倒灌，引发芯片内部<strong>闩锁效应（Latch-up）</strong>——轻则无法启动，重则永久烧毁。本板第 8 页用「<code>VCC_3V3</code> 直接拉高 <code>U6 (1.2V) EN</code>」+「<code>VCC_3V3</code> 经 <code>R217/R218/C17</code> RC 延时拉高 <code>U25 (0.9V) EN</code>」，用纯硬件保证了严格的上电顺序。</p>
          `,
        },
        {
          heading: "三、全板一级电源：ACC12V → VCC_5V 与 BAT+ → MCU_3V3",
          body: `
            <p>在第 8 页左半部分和右下部分，主板有两条相互独立的一级电源输入：</p>
            <ul>
              <li><strong>主系统供电（钥匙开启）：</strong><code>ACC12V</code>（ACC = Accessory，钥匙门控制的 12V 电源）经防反接肖特基二极管 <code>D59 (SS34)</code> 和 <code>D60 (SMAJ15A)</code> TVS 保护后进入 <code>VCC_12V (TP37)</code>，由 <code>U36 (SY8388ARHC)</code> Buck 降压输出 <code>VCC_5V (TP36)</code>，使能脚 <code>EN</code> 受 <code>PWR_EN</code> 控制；对外灯带/手把的 <code>OUT_5V</code> 额外串联 PTC（正温度系数）自恢复保险丝 <code>F2 (BSMD1206C-1200T)</code>。</li>
              <li><strong>车控常电/防盗唤醒供电：</strong><code>BAT+</code> 经 <code>D43 (DSK120)</code> 与 <code>D44 (SMAJ130CA)</code> 高压 TVS 进入 <code>U14 (SCT2A15)</code> 高压 Buck，降压成约 5.2V 的 <code>LDO_5V</code>，再与 <code>VCC_5V</code> 通过二极管或逻辑（<code>U26 SS13</code>）汇入 <code>U27 (ME6811C33M5G)</code> LDO，产生 <code>MCU_3V3 (TP38)</code>。这样即使没开主电源，N32 也能在低功耗下响应电门锁和轮动防盗。</li>
            </ul>
          `,
          figures: [
            {
              src: "assets/crops/w2_power_5v.png",
              fullPage: 8,
              title: "图 2-1：第 8 页主 5V Buck (U36 SY8388ARHC) 与 MCU 独立 3.3V LDO (U27 ME6811)",
              caption: "注意观察测试点 TP37 (VCC_12V)、TP36 (VCC_5V)、TP38 (MCU_3V3)，以及 R283(100kΩ)/R285(13.7kΩ) 反馈网络。",
            },
          ],
        },
        {
          heading: "四、F101 SoC 二级电源树与硬件上电时序",
          body: `
            <p>第 8 页右上角「SOC 电源部分」清晰标注了电流预算（3.3V 1.5A + 功放 1.25A + 0.9V 0.5A + 1.2V 0.15A = 共计 5V 3.4A），以及三路生效 Buck 和一路未贴装 Buck：</p>
            <div tabindex="0" role="region" aria-labelledby="power-tree-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="power-tree-caption">第 8 页电源树与反馈分压验证表</caption>
                <thead>
                  <tr>
                    <th>目标电源</th>
                    <th>芯片与拓扑</th>
                    <th>输入与使能 (EN)</th>
                    <th>反馈电阻与理论电压</th>
                    <th>主要负载 / 备注</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th><code>VCC_5V</code></th>
                    <td>U36 SY8388ARHC (Buck)</td>
                    <td><code>VCC_12V</code> / <code>PWR_EN</code></td>
                    <td>R283=100kΩ, R285=13.7kΩ（V<sub>FB</sub>=0.6V ⇒ 4.98V）</td>
                    <td>SoC 二级 Buck、CAN、功放、LCD 背光、USB Hub（TP36）</td>
                  </tr>
                  <tr>
                    <th><code>VCC_3V3</code></th>
                    <td>U5 SY8088IAAC (Buck, 1.5A)</td>
                    <td><code>VCC_5V</code> / <code>VCC_5V</code> (R273 10kΩ)</td>
                    <td>R274=453kΩ, R275=100kΩ（0.6 × 5.53 = 3.32V）</td>
                    <td>F101 IO (<code>VCC33</code>)、SPI Flash、LCD、USB Hub、Wi-Fi（经 P10 R76 0Ω）</td>
                  </tr>
                  <tr>
                    <th><code>VCC_1V2</code></th>
                    <td>U6 SY8088IAAC (Buck, 0.15A)</td>
                    <td><code>VCC_5V</code> / <strong><code>VCC_3V3</code></strong> (R277 10kΩ)</td>
                    <td>R99=100kΩ, R97=100kΩ（0.6 × 2 = 1.20V）</td>
                    <td>经 R111 0Ω 到 <code>LDO1X</code> → F101S4 <code>VCC-DRAM</code>（晚于 3.3V 上电）</td>
                  </tr>
                  <tr>
                    <th><code>VCC_0V9</code></th>
                    <td>U25 RY3408 (Buck, 0.5A)</td>
                    <td><code>VCC_5V</code> / <strong><code>VCC_3V3</code> 经 R217/R218/C17 RC 延时</strong></td>
                    <td>R215=16kΩ, R216=30kΩ（0.6 × 1.533 = 0.92V）</td>
                    <td>F101 <code>VDD-CORE0/1</code>，靠 RC 延时保证晚于 3.3V 至少 2ms</td>
                  </tr>
                  <tr>
                    <th><code>3V3_WIFI</code></th>
                    <td>U35 SY8088IAAC (<strong>灰显 NC</strong>)</td>
                    <td>未贴装</td>
                    <td>未贴装</td>
                    <td>实际由第 10 页 <code>R76 (0Ω)</code> 直接从 <code>VCC_3V3</code> 引入 <code>VCC_WIFI</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w2_power_soc.png",
              fullPage: 8,
              title: "图 2-2：第 8 页 SoC 电源树（3V3 / 1V2 / 0V9 / 3V3_WIFI NC）与 F101 上电时序注释",
              caption: "重点看左侧「F101 上电时序描述」文字、U6 EN 接 VCC_3V3、U25 EN 接 R217/R218/C17 RC 延时与 RESET 信号，以及灰显的 U35。",
            },
          ],
        },
        {
          heading: "五、把 F101 上电时序注释转成实板待测项目",
          body: `
            <p>用双通道/四通道示波器抓上电波形时，设置触发源为 <code>VCC_3V3</code> 上升沿（阈值约 1.5V），按下面 4 项逐条核对：</p>
            <ol class="trace-steps">
              <li><strong>项目 1（3.3V 电源域）：</strong>测 <code>VCC_3V3</code> 与 F101 侧 <code>VCC33-PB-USB</code> / <code>VCC-PE-PD</code>，确认同步上升至 3.3V ± 5%，无明显回沟（塌陷）。</li>
              <li><strong>项目 2（DRAM/1.2V 时序）：</strong>CH1 接 <code>VCC_3V3</code>，CH2 接 <code>VCC_1V2</code>，确认 <code>VCC_1V2</code> 在 <code>VCC_3V3</code> 达到 U6 EN 开启阈值之后才开始爬升。</li>
              <li><strong>项目 3（内核 0.9V 延时 ≥ 2ms）：</strong>CH1 接 <code>VCC_3V3</code>，CH2 接 <code>VCC_0V9</code>，利用光标测量两路上升沿间隔 Δt，确认 <code>VDD-CORE</code> 晚于 <code>VCC33-PB-USB</code> <strong>至少 2ms</strong>。同时留意 U25 EN 脚还接了 <code>RESET</code>，按下复位键时观察是否会拉低 0.9V。</li>
              <li><strong>项目 4（24MHz 主时钟起振）：</strong>CH1 接 <code>VCC_3V3</code>，CH2 用 10× 探头测第 7 页 <code>X4 (24MHz)</code> 输出端，确认系统上电约 <strong>4ms 后</strong>出现稳定 24MHz 正弦/近似方波。</li>
            </ol>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么主板要同时做 <code>ACC12V → U36</code> 和 <code>BAT+ → U14 (SCT2A15) → U27 (ME6811)</code> 两套供电？</strong>电动车熄火拔钥匙后 <code>ACC12V</code> 会彻底断电，但轮动防盗和电门锁检测必须 24 小时待命；而电池包 <code>BAT+</code> 电压高达 48V–84V，普通 12V Buck 一接就炸。所以专门用耐高压 Buck <code>SCT2A15</code> 配合空载仅 350µA 的 <code>ME6811</code> LDO 养活 N32，既抗高压又不亏电瓶。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么 <code>U6 (1V2)</code> 的 <code>EN</code> 接 <code>VCC_3V3</code>，而 <code>U25 (0V9)</code> 的 <code>EN</code> 还要多加 <code>R217/R218/C17</code>？</strong>这是最经典也最省钱的「硬件无芯片上电时序」：<code>U6</code> 等 3.3V 建立后立刻启动；<code>U25</code> 多加一级 RC 充电延时（时间常数约 <span class="formula">50kΩ × 100nF = 5ms</span>），把 0.9V 内核电推迟到 3.3V 之后至少 2ms，防止 SoC 内部 CMOS 发生闩锁效应（Latch-up）烧毁芯片。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么上反馈电阻旁都并了一颗 18pF–20pF 小电容（<code>C29 / C33 / C14</code>）？</strong>它叫<strong>前馈电容（C<sub>ff</sub>）</strong>，专门给高频输出纹波开一条直通 <code>FB</code> 脚的“快车道”，大幅提升 Buck 的负载瞬态响应，避免屏幕或 Wi-Fi 突发拉电流时电源掉沟。</li>
                <li><span class="pro-tag tip">实战技巧</span>新板第一次上电，<strong>千万别直接接电动车电瓶或大电流适配器！</strong>用台式可调电源设 <code>12V / 限流 0.5A</code> 上电，如果电流瞬间顶满限流，立刻断电用万用表查短路，能保住整块主板。</li>
                <li><span class="pro-tag improve">原图完善建议</span>① 第 8 页 <code>U25 (VCC_0V9)</code> 的 <code>EN</code> 节点直接挂了 <code>RESET</code>，按下第 7 页复位键 <code>SW4</code> 会把 0.9V 内核电拉关断再重上电（硬掉电重启）；若需要不断核电的热复位，建议将 <code>RESET</code> 与 <code>U25 EN</code> 解耦。② <code>U35 (3V3_WIFI)</code> 灰显未贴，Wi-Fi 借用 <code>U5 (1.5A)</code> 供电，Wi-Fi 发包瞬间峰值电流可达 300–500mA，满载时裕量较紧；若实测发包时系统偶发重启，建议恢复 <code>U35</code> 独立供电，或在 Wi-Fi 端把 <code>C206</code> 扩至 22µF–47µF。</li>
              </ul>
            </div>
          `,
        },
      ],
      checklist: [
        "能从第 8 页口述 ACC12V → VCC_5V → VCC_3V3 / VCC_1V2 / VCC_0V9 的完整依赖链",
        "会用 Vout = 0.6 × (1 + Rtop/Rbot) 验算 U5 (3.3V)、U6 (1.2V)、U25 (0.9V) 三个输出电压",
        "发现 U35 (3V3_WIFI) 为 NC 灰显，并去第 10 页确认 VCC_WIFI 实际经 R76 (0Ω) 来自 VCC_3V3",
        "写出 F101 上电时序 4 项示波器实测判定标准",
      ],
      references: [
        {
          id: "ref-w2-1",
          title: "TI 车载电源与 CAN 参考设计 (TIDA-01428)",
          url: "https://www.ti.com/tool/TIDA-01428",
          note: "对照本板第 8 页车载 12V 输入防反接、TVS 保护与 Buck 设计。",
        },
        {
          id: "ref-w2-2",
          title: "Horowitz & Hill: The Art of Electronics (3rd Ed.)",
          url: "https://artofelectronics.net/",
          note: "第 9 章 Voltage Regulation and Power Conversion，系统查阅 LDO 与开关电源。",
        },
        {
          id: "ref-w2-3",
          title: "清华大学《模拟电子技术基础》（学堂在线）",
          url: "https://v1-www.xuetangx.com/courses/TsinghuaX/20250064X/_/about",
          note: "理解负反馈闭环稳压原理与反馈分压网络。",
        },
        {
          id: "ref-w2-4",
          title: "ADI 教程 MT-101: Decoupling Techniques",
          url: "https://www.analog.com/media/en/training-seminars/tutorials/MT-101.pdf",
          note: "必读经典文档，解释为什么电源脚要并联 10µF + 100nF 以及布局要点。",
        },
      ],
    },

    {
      id: "week3",
      badge: "第 3 周",
      title: "MCU 和 SoC 最小系统",
      subtitle: "拆解 N32G435 与 F101 的供电、时钟、复位、启动介质与调试口，对比 SPI NOR Flash 与 TF 卡。",
      studyTime: "4–6 小时",
      pages: [3, 7, 9],
      summary:
        "芯片上电后能不能「跑起来」，取决于最小系统五要素：供电、时钟、复位、启动方式（Boot/Flash）、调试口。本周对比第 3 页的 N32G435（传统 Cortex-M MCU）和第 7 页的 F101（应用级仪表 SoC），并用第 9 页掌握 SPI Flash 与 SDIO/TF 卡的引脚区别。",
      sections: [
        {
          heading: "一、基础电路精讲：GPIO 内部结构、晶振、复位与电压域",
          body: `
            <p>写嵌入式驱动时我们常在代码里配 <code>GPIO_Mode_Out_PP</code>、<code>GPIO_Mode_Out_OD</code>、外部晶振和复位延时，搞懂它们背后的物理电路，调驱动就不再靠盲猜：</p>

            <h3>1. 推挽输出（Push-Pull）vs 开漏输出（Open-Drain）</h3>
            <ul class="kp-list">
              <li><strong>推挽输出（PP）：</strong>引脚内部上下各有一颗 MOS 管。输出 <code>1</code> 时上管导通直接连到 VDD（强力“推”出电流），输出 <code>0</code> 时下管导通直接连到 GND（强力“拉”回电流）。速度最快、驱动强，适合 SPI、LED、控制使能脚（如 <code>HIGH_LIGHT_EN</code>、<code>WIFI_ON</code>）。</li>
              <li><strong>开漏输出（OD）：</strong>引脚内部<strong>只有下管</strong>。输出 <code>0</code> 时把线拉低到 GND；输出 <code>1</code> 时下管关断呈高阻态，<strong>必须靠外部上拉电阻才能变成高电平</strong>！正因为不会“强行往外推高电平”，多个芯片并联在同一根线上也不会短路打架，所以 <strong>I²C 总线（如第 7 页 <code>PCF8563T</code> 的 <code>R180/R181 10kΩ</code> 上拉）</strong> 必须用开漏模式。</li>
            </ul>

            <h3>2. 电压域匹配与“倒灌”风险</h3>
            <p>芯片每个 IO Bank（引脚组）都由专门的电源脚供电（如 F101 的 <code>PA-1.8V</code> 是 1.8V 域，<code>VCC33-PC-PF</code> 是 3.3V 域）。如果你把一个 3.3V 信号直接接到 1.8V 域引脚上，电流会顺着芯片内部防静电钳位二极管倒灌进 1.8V 电源轨，把 1.8V 抬高甚至烧毁引脚！不同电压域对接必须加电平转换电路（如第 14 页 <code>Q19/Q20 2N7002</code> 双向电平转换）。</p>

            <h3>3. 无源晶振为什么要配两颗 18pF / 22pF 电容？</h3>
            <p>石英晶体本身不会自己发光发热，它需要与 MCU 内部的反相放大器构成<strong>皮尔斯振荡电路（Pierce Oscillator）</strong>：<sup><a href="#ref-w3-2">[2]</a></sup></p>
            <ul class="kp-list">
              <li><strong>负载电容（如第 3 页 <code>C39/C41 22pF</code>、第 7 页 <code>C164/C165 18pF</code>）：</strong>为振荡环路提供相位偏移使起振条件成立，并把实际振荡频率微调到标称的 8.000MHz / 24.000MHz。</li>
              <li><strong>示波器测晶振铁律：</strong>探头务必拨到 <strong>10× 档</strong>！因为 1× 探头自身有约 100pF 寄生电容，探针一碰晶振脚相当于并联了一颗超大电容，直接把晶振“压停振”，造成“一测就不工作”的假象。</li>
            </ul>

            <h3>4. RC 上电复位（POR）与 BOOT 启动脚</h3>
            <p>芯片刚通电的头几毫秒，电源还没稳、晶振还没起振，如果 CPU 立刻跑代码必然跑飞。第 3 页 <code>NRST_MCU</code> 接 <code>R11 (10kΩ)</code> 上拉 + <code>C40 (1µF)</code> 对地：上电瞬间电容两端电压为 0V（强制拉低复位），随后 <code>MCU_3V3</code> 经 <code>R11</code> 给 <code>C40</code> 充电（<span class="formula">τ = 10kΩ × 1µF = 10ms</span>），大约十余毫秒后电压升过释放门限，CPU 才在电源和时钟都稳妥之后优雅启动。与此同时，芯片在释放复位瞬间采样 <code>BOOT0</code>（经 <code>R12 10kΩ</code> 下拉为 0）决定从主 Flash 启动。</p>
          `,
        },
        {
          heading: "二、N32G435 vs F101 最小系统五要素对比表",
          body: `
            <p>查芯片手册时，优先翻到三张表：<strong>Pin Definitions（引脚定义与复用表）</strong>、<strong>Recommended Operating Conditions（推荐工作条件与电压域）</strong>和<strong>Typical Application（典型应用电路）</strong>。<sup><a href="#ref-w3-1">[1]</a></sup><sup><a href="#ref-w3-2">[2]</a></sup></p>
            <div tabindex="0" role="region" aria-labelledby="minsys-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="minsys-caption">N32G435 (P3) 与 F101 (P7/P9) 最小系统对比</caption>
                <thead>
                  <tr>
                    <th>要素</th>
                    <th>车控 MCU：N32G435RBL7（第 3 页 U9）</th>
                    <th>仪表 SoC：F101（第 7 页 U2）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>供电与电压域</th>
                    <td>单一 <code>MCU_3V3</code>（VDD_1~4、VDDA、VBAT），配 100nF×5 + 4.7µF + 10nF + 1µF 去耦电容（按图集中放置）。</td>
                    <td>多电源域：<code>VCC33</code> (PB/USB/PC/PF/PE/PD)、<code>VCC_0V9</code> (VDD-CORE0/1)、<code>VCC_DRAM</code> (F101S4 接 1.2V，S2/3 接 1.8V)、<code>PA-1.8V</code>。</td>
                  </tr>
                  <tr>
                    <th>时钟系统</th>
                    <td>外部 8MHz 无源晶振 <code>X1</code> + <code>C39/C41 (22pF)</code> 负载电容（接 PD0/PD1）。</td>
                    <td>主时钟 24MHz 晶振 <code>X4</code> + <code>C164/C165 (18pF)</code>；另有外部 RTC（Real-Time Clock，实时时钟）芯片 <code>U10 (PCF8563T)</code> 配 32.768kHz 晶振 <code>X3</code>，走 I²C 总线。</td>
                  </tr>
                  <tr>
                    <th>复位电路</th>
                    <td><code>NRST_MCU</code>（Pin 7）：上拉 <code>R11 (10kΩ)</code> + 对地 <code>C40 (1µF)</code> 构成 RC 上电复位，带测试点 <code>TP11</code>。</td>
                    <td><code>RESET</code> 按键 <code>SW4</code> 经 <code>R222 (100Ω)</code> 拉低复位，且关联到第 8 页 <code>U25 (0.9V)</code> EN 节点。</td>
                  </tr>
                  <tr>
                    <th>启动介质与 BOOT</th>
                    <td>片内内置 Flash；<code>BOOT0</code>（Pin 60）经 <code>R12 (10kΩ)</code> 下拉到 GND（从主 Flash 启动，图中备注也复用于 485 控制）。外部 <code>U7 GD25Q64</code> 灰显未贴。</td>
                    <td>片外启动：第 9 页 <code>U8 BY25FQ256ESSIG</code>（256Mb = 32MB SPI NOR Flash），接 <code>PC0–PC5 (SPI0)</code>，串接 33Ω 阻尼电阻。</td>
                  </tr>
                  <tr>
                    <th>调试/烧录口</th>
                    <td><code>P1</code> 4-pin 排针：SWD（Serial Wire Debug，串行线调试）接口，含 <code>SWDIO</code> (PA13, R13 100Ω) + <code>SWCLK</code> (PA14, R42 100Ω) + <code>MCU_3V3</code> + <code>GND</code>。</td>
                    <td>第 8 页 Type-C <code>U34 (USB DEVICE)</code> 经 <code>R325/R326 (0Ω)</code> 接 <code>USB_DP/DM</code>（烧录/调试）；另有 PF 口 JTAG（联合测试行动组调试接口）复用与 UART（通用异步收发器）调试口。</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "三、PDF 截图详解：N32 与 F101 最小系统关键外围",
          body: `
            <p>仔细对比两颗芯片的时钟、复位与电源去耦画法，注意第 7 页左下角的重要工程备注：<strong><code>VCC_DRAM: F101S4: 1.2V / F101 S2/3: 1.8V</code></strong>——不同封装/型号的 DRAM 供电由 0Ω 选装电阻 <code>R219 / R142</code> 切换！</p>
          `,
          figures: [
            {
              src: "assets/crops/w3_n32_minsys.png",
              fullPage: 3,
              title: "图 3-1：第 3 页 N32G435 复位 (R11/C40)、8MHz 晶振 (X1)、BOOT0 (R12) 与 SWD (P1)",
              caption: "经典的 Cortex-M 最小系统四件套。注意 P1 标有 NC（不焊排针，仅留测试/烧录焊盘），SWDIO/SWCLK 串接 100Ω 电阻。",
            },
            {
              src: "assets/crops/w3_f101_minsys.png",
              fullPage: 7,
              title: "图 3-2：第 7 页 F101 Analog&Sys&Power 区块、24MHz 晶振 X4 与 VCC_DRAM 选装电阻",
              caption: "关注 X4 (24MHz + 18pF)、SW4 复位按键、VDD-CORE0/1 去耦电容组，以及左下角 R219/R142 切换 1.2V/1.8V DRAM 电源的注释。",
            },
          ],
        },
        {
          heading: "四、存储接口对比：第 9 页 SPI NOR Flash vs TF-Card",
          body: `
            <p>第 9 页把两种常见存储介质放在了同一张图里，正好用来对比它们的信号线结构：</p>
            <ul>
              <li><strong>左侧 SPI NOR Flash（<code>U8 BY25FQ256ESSIG</code>，已贴装）：</strong>8 脚芯片，支持标准 SPI 和 Quad-SPI（4 线）。包含片选 <code>/CS</code>（上拉 10kΩ <code>R288</code> 防止上电误选中）、时钟 <code>SCLK</code>、数据 <code>SI(IO0)/MOSI</code>、<code>SO(IO1)/MISO</code>，以及写保护/保持脚 <code>/WP(IO2)</code>、<code>/HOLD(IO3)</code>（均上拉 10kΩ <code>R289/R290</code>，Quad 模式下变身数据线 IO2/IO3）。<sup><a href="#ref-w3-3">[3]</a></sup></li>
              <li><strong>右侧 TF-CARD（<code>CARD1</code>，灰显未贴装）：</strong>走 4-bit SDIO（<code>SDC1_CLK</code>、<code>SDC1_CMD</code>、<code>SDC1_D0–D3</code>）外加卡插入检测 <code>SDC1_CD</code>。注意图中醒目注释：<strong>「D0、CMD 必须加上拉电阻，整组需等长约束；以 SDC1_CLK 做参考做等长，3mil 以内；阻抗：单端 50Ω ±10%」</strong>。</li>
            </ul>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么晶振两边必须挂两颗 <code>18pF / 22pF</code> 电容，少焊或换大行不行？</strong>无源晶振靠芯片内部反相器构成皮尔斯振荡电路，这两颗<strong>负载电容</strong>决定晶振能否起振和频率精度（<span class="formula">C<sub>L</sub> ≈ C<sub>1</sub>·C<sub>2</sub>/(C<sub>1</sub>+C<sub>2</sub>) + C<sub>stray</sub></span>）。容值偏大过多会导致低温不起振，偏离标称负载则会引起频偏，直接造成 USB 枚举失败或 CAN 丢帧。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么 SPI Flash 线上要串 <code>33Ω</code> 电阻，且 <code>/CS、/WP、/HOLD</code> 必须上拉 <code>10kΩ</code>？</strong>串联 <code>33Ω</code> 是源端阻抗匹配（芯片输出阻抗约 15–20Ω，加上 33Ω 正好凑近 50Ω 走线阻抗），能有效消除高速方波振铃；<code>/CS</code> 上拉防止上电复位引脚悬空期间 Flash 被干扰误写；<code>/WP</code> 和 <code>/HOLD</code> 上拉确保芯片默认处于可正常读写状态。</li>
                <li><span class="pro-tag tip">实战技巧</span>用示波器测 8MHz / 24MHz 晶振时，<strong>探头务必拨到 10× 档，且只测输出脚 <code>XOUT</code></strong>！1× 探头自带 50–100pF 寄生电容，一搭上去就会把晶振直接“压停振”，造成“硬件不起振”的假象。</li>
                <li><span class="pro-tag improve">原图完善建议</span>① 第 3 页 N32 的 <code>BOOT0 (Pin 60)</code> 既管启动模式，又被复用到第 6 页 RS-485 的 <code>DE/RE</code> 方向控制——如果外部 485 电路异常把该脚抬高，MCU 上电就会误进 Bootloader 无法启动正常固件；建议改版把 485 控制改到普通 GPIO，保持 <code>BOOT0</code> 专脚专用。② 第 7 页左下角 <code>R219 / R142 (0Ω)</code> 用于切换 <code>VCC_DRAM</code>（1.2V / 1.8V），<strong>两颗绝对互斥，严禁同时贴装</strong>（否则两路电源直连短路烧片），建议在图上明确标出一颗为 <code>_NC</code> 并在 BOM 中加防呆备注。</li>
              </ul>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w3_flash_tf.png",
              fullPage: 9,
              title: "图 3-3：第 9 页 256Mb SPI NOR Flash (U8) 与 TF 卡槽 (CARD1, NC) 对比",
              caption: "SPI Flash 重点看 /CS、/WP、/HOLD 的 10kΩ 上拉与第 7 页 PC 口的 33Ω 串联电阻；TF 卡重点看 4-bit SDIO 信号、ESD 阵列与红字等长/阻抗约束。",
            },
          ],
        },
      ],
      checklist: [
        "能够对照第 3 页指出 N32G435 的供电、8MHz 晶振、NRST、BOOT0 与 SWD 引脚",
        "理解第 7 页 F101 的 PA-1.8V、VCC33、VCC_0V9 与 VCC_DRAM 多电压域划分",
        "分清第 9 页 SPI NOR Flash 的 CS/CLK/MOSI/MISO/WP/HOLD 与 TF 卡的 CLK/CMD/D0-D3/CD",
      ],
      references: [
        {
          id: "ref-w3-1",
          title: "野火 EmbedFire STM32 开源教程",
          url: "https://doc.embedfire.com/",
          note: "最适合软件工程师把 MCU 引脚、GPIO 复用、SPI 与固件代码一一对应起来。",
        },
        {
          id: "ref-w3-2",
          title: "立创开源硬件：STM32 最小系统板实例",
          url: "https://oshwhub.com/lennone/stm32-minimum-system-board",
          note: "对照经典最小系统板，在嘉立创 EDA 中练习查网名与识别晶振/复位电路。",
        },
        {
          id: "ref-w3-3",
          title: "Arduino UNO R3 原理图与设计文件",
          url: "https://docs.arduino.cc/hardware/uno-rev3/",
          note: "经典公开原理图，适合巩固最小系统、复位与串口下载电路。",
        },
      ],
    },

    {
      id: "week4",
      badge: "第 4 周",
      title: "通信接口全链路",
      subtitle: "打通 CAN、RS-485、SDIO Wi-Fi 与 USB 4G 四大通信链路，标清供电、使能与数据方向。",
      studyTime: "5–6 小时",
      pages: [6, 14, 7, 10, 16, 2],
      summary:
        "现代车载仪表与 VCU 本质上是一个通信枢纽。本周我们沿着「主控侧逻辑信号 → 收发器/桥接芯片 → 保护与端接 → 外部连接器」四段式结构，逐一拆解系统 CAN、雷达 CAN、RS-485、SDIO Wi-Fi 和 USB 4G 链路。",
      sections: [
        {
          heading: "一、基础电路精讲：单端 vs 差分、终端电阻、总线电气特性与 USB 枚举",
          body: `
            <p>软件工程师写通信协议时习惯只看字节帧格式，但物理层一旦出问题（丢帧、超时、识别不到设备），就必须懂背后这 4 个核心电气原理：</p>

            <h3>1. 为什么板内用单端（UART/SPI/SDIO），出板线束用差分（CAN/RS-485/USB）？</h3>
            <ul class="kp-list">
              <li><strong>单端信号（Single-Ended）：</strong>用一根信号线相对 <code>GND</code> 的电压判断 0 或 1（如 3.3V=1，0V=0）。线短时省引脚，但两轮车电机和电源线干扰很强，一旦 1 米长线束上耦合进 1V 噪声，单端信号就很容易误判。</li>
              <li><strong>差分信号（Differential）：</strong>用一对紧挨着绞在一起的线（如 <code>CANH/CANL</code>、<code>485A/485B</code>、<code>USB_DP/DM</code>）传输，接收器只看<strong>两根线的电压差</strong>（<span class="formula">V<sub>diff</sub> = V<sub>+</sub> − V<sub>−</sub></span>）。外界电磁干扰会同时等量加在两根线上（称为共模干扰），做减法时干扰自动抵消，抗干扰能力成倍提升！</li>
            </ul>

            <h3>2. 为什么 CAN 和 RS-485 必须并联「120Ω 终端电阻」？</h3>
            <p>两轮车常用双绞线的特性阻抗约为 <code>120Ω</code>。如果总线两端不接 120Ω 终端电阻，高速边沿信号跑到线尾会像水波撞墙一样反射回来，把波形叠加得面目全非。此外，对 CAN 总线而言，总线显性态（逻辑 0）靠收发器把 <code>CANH/CANL</code> 撑开约 2V 压差，而回到隐性态（逻辑 1）时收发器释放总线——<strong>必须靠 120Ω 终端电阻把线间电容上的电荷快速放掉</strong>，否则波形拖尾严重、波特率稍高就会频繁报错！<sup><a href="#ref-w4-1">[1]</a></sup></p>

            <h3>3. 四大板内总线电气特性速懂</h3>
            <div tabindex="0" role="region" aria-labelledby="bus-basics-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="bus-basics-caption">UART / I²C / SPI / SDIO 物理层电气特性对比</caption>
                <thead>
                  <tr><th>总线</th><th>线数与同步方式</th><th>关键电气细节</th><th>本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>UART</th><td>2 线（TX/RX），异步无时钟</td><td>双方必须约定相同波特率；TX 接对方 RX（交叉连接）；蓝牙常用 CTS/RTS 硬件流控。</td><td>F101 ↔ N32 通信（<code>VCU_UART</code>）、蓝牙串口</td></tr>
                  <tr><th>I²C</th><td>2 线（SCL/SDA），同步半双工</td><td><strong>开漏输出 + 必须外部上拉电阻</strong>（如第 7 页 <code>R180/R181 10kΩ</code>），支持一主多从。</td><td>F101 ↔ <code>PCF8563T</code> RTC</td></tr>
                  <tr><th>SPI</th><td>4 线（CS/CLK/MOSI/MISO），同步全双工</td><td>推挽高速驱动，不需要数据上拉（但 <code>/CS</code> 常加上拉防上电误选）；常串 <code>33Ω</code> 抑制振铃。</td><td>F101 <code>SPI0</code> ↔ <code>BY25FQ256</code> Flash</td></tr>
                  <tr><th>SDIO</th><td>6 线（CLK/CMD/D0–D3），同步高速</td><td><code>CMD</code> 和 <code>D0–D3</code> <strong>必须加 10kΩ 上拉</strong>（如第 10 页 <code>R299–R303</code>），且需 33Ω 串联匹配与等长。</td><td>F101 <code>SDC2</code> ↔ Wi-Fi <code>U15</code></td></tr>
                </tbody>
              </table>
            </div>

            <h3>4. USB 2.0 枚举的物理起点：一颗 1.5kΩ 上拉电阻</h3>
            <p>很多软件工程师好奇「插上 USB 设备，Host 是怎么立刻发现的？」其实在发任何数据包之前，纯靠硬件电阻握手：USB 2.0 主机端在 <code>D+</code> 和 <code>D-</code> 上各接有 <code>15kΩ</code> 下拉电阻（空闲时均为 0V）；当全速/高速设备（如 <code>FE1.1S Hub</code> 或 4G 模块）上电准备好后，会在内部把 <code>D+</code> 通过一颗 <code>1.5kΩ</code> 电阻上拉到 3.3V。主机检测到 <code>D+</code> 变高，立刻知道“有设备接入”，接着发 USB Reset 和 <code>Chirp</code> 脉冲协商到 480Mbps 高速模式，最后才读取 <code>VID/PID</code> 描述符完成枚举！<sup><a href="#ref-w4-2">[2]</a></sup></p>
          `,
        },
        {
          heading: "二、差分总线：系统 CAN、雷达 CAN 与 RS-485（第 6、14 页）",
          body: `
            <p>MCU 内部发出的是单端 3.3V 逻辑电平（<code>CANTX/CANRX</code> 或 <code>RS485_TX/RX</code>），抗干扰能力弱、传输距离短；必须经过<strong>收发器（Transceiver）</strong>转换为差分信号（<code>CANH/CANL</code> 或 <code>485A/485B</code>）才能跑在整车线束里。<sup><a href="#ref-w4-1">[1]</a></sup></p>
            <ul class="kp-list">
              <li><strong>系统 CAN（第 6 页 U11 TCAN1042HVDR / 贴装 HGA1042）：</strong>双电源供电——总线侧 <code>VCC = VCC_5V</code>，逻辑侧 <code>VIO = MCU_3V3</code>（完美匹配 N32 3.3V IO 电平！）。<code>STB</code> 脚经 <code>R31 (10kΩ)</code> 下拉到 GND（标注「STB 高电平进入 standby 模式」，下拉保证默认正常工作）。总线侧接 <strong><code>R37 (120Ω)</code> 终端匹配电阻</strong> 与 <code>D9 (NUP2105LT1G)</code> 专用 CAN ESD 保护，经 <code>TP12/TP14</code> 去往第 2 页 <code>CN1 Pin 7/9</code>。</li>
              <li><strong>雷达 CAN（第 14 页 U13 TCAN1042HVDR）：</strong>结构与系统 CAN 一致，但逻辑侧接的是第 7 页 <strong>F101 的 PB0/PB1 (<code>CANTX_Radar / CANRX_Radar</code>)</strong>，逻辑供电为 <code>VCC_3V3</code>，输出 <code>雷达CANH / 雷达CANL</code> 去往第 2 页 <code>CN4 Pin 6/8</code>。</li>
              <li><strong>RS-485（第 6 页 U19 TP8485E-SR）：</strong>半双工差分总线，<code>MCU_3V3</code> 供电。<code>DE</code>（发送使能）与 <code>/RE</code>（接收使能）短接并由 N32 的 <code>BOOT0</code>（复用为方向控制脚）驱动，下拉 <code>R225 (10kΩ)</code> 保证默认处于接收态！总线侧串接 <code>R223/R128 (10Ω)</code> 限流电阻、并联 <code>R120 (120Ω)</code> 终端电阻和 <code>U28 (CDSOT23-SM712)</code> 485 专用 TVS，去往 <code>CN1 Pin 1/3</code>。</li>
            </ul>
          `,
          figures: [
            {
              src: "assets/crops/w4_can_485.png",
              fullPage: 6,
              title: "图 4-1：第 6 页 系统 CAN (U11 TCAN1042) 与 RS-485 (U19 TP8485E-SR)",
              caption: "重点核对：CAN 的 VCC(5V)/VIO(3.3V) 双供电、STB 下拉、120Ω 终端电阻；485 的 DE/RE 方向控制脚与 SM712 保护管。",
            },
            {
              src: "assets/crops/w4_radar_can.png",
              fullPage: 14,
              title: "图 4-2：第 14 页 雷达 CAN 收发器 (U13 TCAN1042HVDR)",
              caption: "由 F101 (PB0/PB1) 直接驱动的独立 CAN 通道，同样配备 R80 (120Ω) 与 D17 (NUP2105LT1G)。",
            },
          ],
        },
        {
          heading: "三、SDIO Wi-Fi 链路（第 7 页 → 第 10 页）",
          body: `
            <p>这是软件配置最容易踩坑的一条链路！沿着信号从 F101 追到 Wi-Fi 模块：</p>
            <ol class="trace-steps">
              <li><strong>SoC 侧（第 7 页 U2）：</strong><code>PE0–PE5</code> 的复用功能是 <strong><code>SDC2</code></strong>（<code>PE2/SDC2-CLK</code> → <code>WIFI_CLK</code>，<code>PE3/SDC2-CMD</code> → <code>WIFI_CMD</code>，<code>PE1/PE0/PE5/PE4</code> → <code>WIFI_D0–D3</code>）。使能脚在 PD 口：<code>PD10</code> → <code>WIFI_ON</code>，<code>PD11</code> → <code>BT_ON</code>。蓝牙串口走 PF 口（<code>WIFI_UART_TX/RX/CTS/RTS</code>）。</li>
              <li><strong>模块侧（第 10 页）：</strong>注意 <code>U22 (TL8733BLSC)</code> 是<strong>灰显 NC（未贴装）</strong>，实际贴装的是下方的 <strong><code>U15 (CDW-20800-D4)</code></strong>！<code>WIFI_CLK/CMD/D0–D3</code> 经过 33Ω 串联匹配电阻（<code>R316–R319, R140–R141</code>）后，网络名改成了 <code>SDC0_CLK/CMD/D0–D3</code>，并在左上角通过 <code>R299–R303 (10kΩ)</code> 上拉到 <code>VCC_WIFI</code>。</li>
              <li><strong>供电与使能：</strong><code>VCC_WIFI</code> 经 <code>R76 (0Ω)</code> 取自 <code>VCC_3V3</code>（而非第 8 页灰显的 U35），同时接到模块 <code>VCC (Pin 8)</code> 与 <code>VDDIO (Pin 22)</code>；<code>WIFI_ON</code> 有 10kΩ 下拉电阻 <code>R304</code>，固件必须主动拉高才能唤醒模块。</li>
            </ol>
            <div class="callout warn">
              <strong>跨页命名陷阱提示：</strong>第 10 页模块侧叫 <code>SDC0_*</code>，只是借用了通用模块模板的网名，<strong>真正决定固件驱动用哪个控制器的是第 7 页 SoC 引脚复用——<code>PE0–PE5</code> 对应的是 <code>SDC2</code> 控制器！</strong>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w4_wifi_f101.png",
              fullPage: 7,
              title: "图 4-3：第 7 页 F101 PE/PF 引脚——PE0~PE5 复用为 SDC2 连接 WIFI_*",
              caption: "清晰可见 PE2/SDC2-CLK → WIFI_CLK，PE3/SDC2-CMD → WIFI_CMD，PE0/1/4/5 → WIFI_D0~D3。",
            },
            {
              src: "assets/crops/w4_wifi_mod.png",
              fullPage: 10,
              title: "图 4-4：第 10 页 Wi-Fi/BT 模块——U22 (NC) 与实际贴装的 U15 (CDW-20800-D4)",
              caption: "关注左上角 R299–R303 10kΩ 上拉、R76 0Ω 供电跳线、33Ω 串联电阻（网名从 WIFI_* 变为 SDC0_*）以及 R304 WIFI_ON 下拉。",
            },
          ],
        },
        {
          heading: "四、USB 4G 全链路（第 7 页 → 第 16 页 → 第 2 页）",
          body: `
            <p>F101 只有一路 USB 控制器，为了同时外接 4G 模块和行车记录仪，主板在第 16 页加了一颗 4 口 USB 2.0 Hub 芯片 <code>U29 (FE1.1S-BQFN24BT)</code>：<sup><a href="#ref-w4-2">[2]</a></sup><sup><a href="#ref-w4-3">[3]</a></sup></p>
            <ol class="trace-steps">
              <li><strong>Host 上行口（第 7 页 → 第 16 页）：</strong>F101 Pin 61/60（<code>USB_DP/DM</code>，经 0Ω R327/R328）连到第 16 页 <code>U29</code> 的上行口 <code>DPU/DMU</code>（Pin 15/14，串接 5.1Ω <code>R167/R66</code>）。</li>
              <li><strong>Hub 自身工作条件（第 16 页）：</strong>供电 <code>VDD5 = VCC_5V</code>（片内 LDO 产生 <code>VD33F</code> 接 10µF C169）；<code>X5 (12MHz)</code> 晶振 + <code>18pF</code> 负载电容；<code>VBUSM</code> 由 <code>VCC_5V</code> 经 <code>R226 (47kΩ) / R227 (100kΩ)</code> 分压检测；<code>XRSTJ</code> 与 <code>BUSJ</code> 上拉到 <code>VCC_3V3</code>；<code>REXT</code> 接 <code>2.7kΩ</code> 精密电阻 <code>R230</code>。</li>
              <li><strong>下行口 D1 → 4G 连接器（第 16 页 → 第 2 页）：</strong>Hub 的 Port 1（<code>DM1/DP1</code>，Pin 11/12）经 0Ω <code>R165/R166</code> 输出 <code>USB_4G_DM / USB_4G_DP</code>（Port 3 输出 <code>USB_RECODER_DM/DP</code>），一路走到第 2 页 <code>CN3 Pin 2/4</code>，端口处并接低电容 ESD 保护管 <code>D16/D18 (ESD9B5VL)</code>。</li>
            </ol>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么 CAN 和 RS-485 总线两端必须并一颗 <code>120Ω</code> 电阻？</strong>车载双绞线的特性阻抗约为 120Ω。信号传到线尾若开路，会像水波撞墙一样反射回来把波形叠加畸变；并联 120Ω 终端电阻可以把末端能量完全吸收，保证采样点电平干净。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么第 10 页 Wi-Fi 的 <code>CMD</code> 和 <code>D0–D3</code> 都有 10kΩ 上拉，唯独 <code>SDC0_CLK</code> 没有？</strong><code>CMD</code> 和数据线是双向线，总线空闲释放时必须靠上拉电阻锁住高电平；而 <code>CLK</code> 始终由主机单向推挽输出，无需上拉（加上拉反而增加容性负载劣化时钟边沿）。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么第 16 页 <code>FE1.1S</code> 的 <code>REXT</code> 脚接了一颗 <code>2.7kΩ</code> 电阻（<code>R230</code>）？</strong>它为芯片内部 USB 2.0 高速物理层提供精准基准电流，直接决定高速 400mV 眼图幅度和 45Ω 终端阻抗，必须选 <strong>1% 精密电阻</strong>并紧贴芯片摆放。</li>
                <li><span class="pro-tag tip">实战技巧</span>快速判断 CAN 硬件通不通的「万用表三秒法」：① 断电测 <code>CANH–CANL</code> 阻值：单板应为 <strong>120Ω</strong>，接入整车双端总线应为 <strong>60Ω</strong>；② 上电空闲（隐性态）测对地电压：<code>CANH ≈ 2.5V</code>、<code>CANL ≈ 2.5V</code>；③ 发帧时 <code>CANH</code> 略升、<code>CANL</code> 略降，若某根线一直被死拉到 0V 或 5V，说明总线短路或 TVS 击穿。</li>
                <li><span class="pro-tag improve">原图完善建议</span>① <strong>重点隐患：</strong>第 8 页 Type-C <code>U34</code> 经 <code>R325/R326 (0Ω)</code> 并接在 F101 的 <code>USB_DP/DM</code> 上，同时第 16 页 <code>FE1.1S Hub</code> 也接在这对 <code>USB_DP/DM</code> 上——高速 USB 480Mbps 严禁出现 T 型分支（Stub），且烧录口与 Hub 存在硬件冲突。建议量产把 <code>R325/R326</code> 默认设为 NC（仅烧录时短接），或改用 USB 模拟开关（如 <code>FSUSB30</code>）切换。② 第 10 页模块侧网名建议由 <code>SDC0_*</code> 改为 <code>SDC2_WIFI_*</code>，避免误导软件配错控制器。③ 若主板作为整车 CAN 中间节点使用，<code>R37 / R80 (120Ω)</code> 建议改为选装，防止整车并联过多终端电阻。</li>
              </ul>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w4_usb_hub.png",
              fullPage: 16,
              title: "图 4-5：第 16 页 FE1.1S USB 2.0 Hub 及其 90Ω 差分阻抗标注",
              caption: "上行 USB_DP/DM 进 DPU/DMU，下行 DM1/DP1 出 USB_4G_DM/DP；排查 Hub 枚举先查 VCC_5V、12MHz 晶振、VBUSM 与 XRSTJ。",
            },
            {
              src: "assets/crops/w4_usb_cn3.png",
              fullPage: 2,
              title: "图 4-6：第 2 页 CN3 (Pin 2/4) USB_4G_DM/DP 接口与 ESD9B5VL 保护",
              caption: "注意 CN3 上同时引出了 USB_4G 与 USB_RECODER 两组差分对，并在下方配有专用低结电容 ESD9B5VL 保护。",
            },
          ],
        },
      ],
      checklist: [
        "区分第 6 页系统 CAN (接 N32) 与第 14 页雷达 CAN (接 F101) 的供电域与控制脚",
        "说清第 7 页 PE0–PE5 (SDC2) 与第 10 页 SDC0_* 命名差异的真正原因",
        "画出 F101 → FE1.1S Hub (D1) → CN3 (Pin 2/4) 的 USB 4G 全路径并标出供电与 ESD",
      ],
      references: [
        {
          id: "ref-w4-1",
          title: "TI 车载电源与 CAN 参考设计 (TIDA-01428)",
          url: "https://www.ti.com/tool/TIDA-01428",
          note: "CAN 收发器双供电、终端电阻 120Ω 与总线浪涌/ESD 防护工程规范。",
        },
        {
          id: "ref-w4-2",
          title: "USB 2.0 官方规范文档库 (USB-IF)",
          url: "https://www.usb.org/document-library/usb-20-specification",
          note: "查 USB Host/Hub/Device 枚举流程、VBUS 检测与 90Ω 差分电气规范。",
        },
        {
          id: "ref-w4-3",
          title: "Raspberry Pi CM4 IO Board 多页 KiCad 设计文件",
          url: "https://pip.raspberrypi.com/categories/1210-design-files",
          note: "优秀的工业级多页原理图范本，适合对照学习 USB Hub 与高速接口设计。",
        },
      ],
    },

    {
      id: "week5",
      badge: "第 5 周",
      title: "输出驱动和显示",
      subtitle: "区分 MOSFET 控制路径与负载电流路径；拆解 5 寸 RGB565 屏的供电、时序与 Boost 背光恒流。",
      studyTime: "4–6 小时",
      pages: [4, 13, 11, 15],
      summary:
        "MCU 引脚只能输出几毫安 3.3V 信号，而车灯、喇叭、手把加热需要 12V 几百毫安到数安培电流，LCD 背光则需要 ~18V 恒流升压。本周学会把「弱电控制路径」和「强电负载路径」彻底分开看。",
      sections: [
        {
          heading: "一、基础电路精讲：MOSFET 高低边开关、感性负载保护、Boost 恒流与 RGB 时序",
          body: `
            <p>MCU 引脚只能输出几毫安 3.3V 弱电信号，想要点亮 12V 大电流车灯、驱动加热手把和 18V LCD 背光，必须掌握这 4 个功率与显示基础：</p>

            <h3>1. 高边开关（P-MOS）vs 低边开关（N-MOS）怎么选？</h3>
            <p>MOSFET 就像一个由栅极电压 <code>V<sub>GS</sub></code>（栅极 G 相对源极 S 的电压）控制的无触点电子开关，几乎不消耗栅极电流：<sup><a href="#ref-w5-1">[1]</a></sup><sup><a href="#ref-w5-2">[2]</a></sup></p>
            <ul class="kp-list">
              <li><strong>低边开关（N-MOS 放在「负载与 GND 之间」）：</strong>源极 S 直接接地，MCU 给栅极 <code>3.3V</code>（满足 <span class="formula">V<sub>GS</sub> &gt; V<sub>th</sub></span>）就导通，给 <code>0V</code> 就关断，电路最简单且同样尺寸下导通电阻更小。本板第 4 页<strong>手把加热（<code>XR20N03D</code>）</strong>就是低边 N-MOS 开关。</li>
              <li><strong>高边开关（P-MOS 放在「12V 电源与负载之间」）：</strong>两轮车大灯/转向灯的负极往往直接搭车架 GND，主板只能去切正极 <code>ACC12V</code>！P-MOS 需要 <span class="formula">V<sub>GS</sub> &lt; −V<sub>th</sub></span>（栅极比源极低几伏）才导通，<span class="formula">V<sub>GS</sub> = 0V</span>（栅极拉到 12V）才关断。如果直接拿 MCU 的 3.3V 接栅极，无论输出 3.3V 还是 0V，栅极都比 12V 源极低 8.7V 以上，灯永远关不掉！所以必须加一颗 <strong>NPN 三极管（如 <code>Q7 MMBT5551</code>）</strong>做“隔离翻译官”。</li>
            </ul>

            <h3>2. 感性负载为什么会打坏 MOS 管？（续流与 RC 吸收）</h3>
            <p>喇叭线圈、电机、甚至较长的供电线束都带有电感 <code>L</code>。电感的脾气是<strong>「电流不能突变」</strong>：当 MOS 管在微秒内突然切断几安培电流时，电感会产生极高的反向感应电动势（<span class="formula">V = L × di/dt</span>），轻松冲到几十甚至上百伏，直接击穿开关管！解决办法是提供能量泄放通路——并联 <strong>TVS 钳位管</strong>（如第 4 页 <code>SMAJ15A</code>）、<strong>续流二极管</strong>，或在开关管两端加 <strong>RC 吸收网络（Snubber）</strong>（如第 4 页 <code>R201 120Ω + C59 10nF</code>）把电压尖峰吃掉。</p>

            <h3>3. Boost 升压与 LED 为什么必须「恒流」驱动？</h3>
            <p>5 寸屏背光内部通常把多颗白光 LED 串联在一起，需要 ~18V 才能点亮，因此必须用 <strong>Boost（升压）</strong>电路：开关管导通时给电感 <code>L11 (10µH)</code> 充磁储能，开关管关断时电感感应电压与 <code>VCC_5V</code> 叠加，经肖特基二极管 <code>D79 (DSS24)</code> 给输出电容 <code>C232/C233</code> 充出 ~18V 高压。<sup><a href="#ref-w5-3">[3]</a></sup></p>
            <p><strong>为什么不能像普通电源那样恒压 18V？</strong>因为 LED 的电流随电压呈指数级暴涨，温度升高 20°C 导通压降还会下降，恒压供电极易发生“越热电流越大→烧毁灯珠”的热失控。所以背光芯片把 <code>FB</code> 脚接在串联于灯串底部的采样电阻 <code>R121 (3.6Ω)</code> 上，死死稳住电阻两端电压为 <code>0.25V</code>，从而把电流锁死在 <span class="formula">0.25V / 3.6Ω = 69.4mA</span>！</p>

            <h3>4. RGB LCD 四大时序信号直觉（DCLK / HS / VS / DE）</h3>
            <p>可以把 RGB 屏想象成一台高速逐行画画的打印机：<code>DCLK</code>（像素时钟）每响一次，屏幕从 16 根数据线（<code>RGB565</code>）吞进一个像素的颜色；<code>DE</code>（数据使能）拉高期间表示正在画有效画面（拉低时是换行/换帧的消隐休息时间）；<code>HS</code>（行同步）发脉冲通知“这一行画完了，换行”；<code>VS</code>（场同步）发脉冲通知“一整帧画完了，回到左上角重头画”（每秒 60 次即 60Hz 刷新率）。</p>
          `,
        },
        {
          heading: "二、车灯高边开关：控制路径 vs 负载电流路径（第 4 页）",
          body: `
            <p>两轮车灯具通常一端直接搭铁（接车架 GND），所以主板必须用 <strong>P-MOSFET（P 沟道金属氧化物半导体场效应管）高边开关（High-Side Switch）</strong>去通断 <code>ACC12V</code>。因为 MCU 的 3.3V 无法直接关断源极接 12V 的 P-MOSFET（栅源电压 V<sub>GS</sub> 永远小于 -8.7V 导致常通），所以必须用一颗 <strong>NPN 三极管</strong>做电平转换。<sup><a href="#ref-w5-1">[1]</a></sup><sup><a href="#ref-w5-2">[2]</a></sup></p>
            <p>以第 4 页中上方的<strong>「远光灯」</strong>电路为例：</p>
            <ul class="kp-list">
              <li><strong>弱电控制路径：</strong>N32 输出 <code>HIGH_LIGHT_EN</code>（3.3V 高有效）→ 经基极限流电阻 <code>R21 (1kΩ)</code>（配下拉 <code>R24 10kΩ</code> 防上电误触发）→ 驱动 NPN 三极管 <code>Q7 (MMBT5551)</code> 饱和导通 → 把 P-MOSFET <code>Q8 (AO3401A)</code> 的栅极 G 通过 <code>R22 (2kΩ)</code> 拉低（<code>R23 10kΩ</code> 与 <code>R22 2kΩ</code> 分压，使 <span class="formula">V<sub>GS</sub> ≈ -10V</span>，安全开启且不超耐压）。</li>
              <li><strong>强电负载路径：</strong><code>ACC12V</code> → <code>Q8 (AO3401A)</code> 源极 S 到漏极 D → <code>远光灯</code>（并接 <code>C8 10nF</code> 抑制干扰）→ 第 2 页 <code>CN3 Pin 23</code> → 外部远光灯 → 车架 GND。</li>
              <li><strong>拓展对比：</strong>同页下方「手把加热两路」采用 <strong>N-MOSFET (XR20N03D) 低边 1kHz PWM 驱动</strong>，并配 <code>SMAJ15A</code> 续流/钳位保护与 <code>R201 (120Ω) + C59 (10nF)</code> RC 吸收网络（Snubber）吸收关断尖峰。</li>
            </ul>
          `,
          figures: [
            {
              src: "assets/crops/w5_light_drive.png",
              fullPage: 4,
              title: "图 5-1：第 4 页 远光灯 (Q7+Q8 AO3401A) 与左右转向灯 (Q18 ZB016DPG) 高边驱动",
              caption: "经典「NPN + P-MOS」高边开关结构：MCU 高电平 → NPN 导通 → P-MOS 栅极被拉低 → ACC12V 送到车灯。",
            },
          ],
        },
        {
          heading: "三、5 寸 RGB LCD 三大模块拆解（第 13 页）",
          body: `
            <p>读显示屏原理图，一定不要把所有线混成一团，必须拆成<strong>逻辑供电、背光升压恒流、RGB 数据与时序</strong>三块来看：</p>
            <ol class="trace-steps">
              <li><strong>1. LCD 逻辑供电开关：</strong><code>VCC_3V3</code> 经 P-MOS <code>Q22 (AO3401A)</code> 输出 <code>VCC_LCD</code>（接 FPC1 Pin 4）。由 F101 的 <code>LCD_SLEEP</code> 通过 <code>Q40 (MMBT3904)</code> 控制通断，休眠时可彻底切断屏幕逻辑电以省电。</li>
              <li><strong>2. LCD 背光升压恒流电路（Boost LED Driver）：</strong>实际贴装 <code>U40 (RY3730)</code>（左下角 <code>U39 TPS61165DBVR</code> 灰显未贴装，可对照 TI TPS61165 手册理解同拓扑原理<sup><a href="#ref-w5-3">[3]</a></sup>）。<code>VCC_5V</code> 经电感 <code>L11 (10µH)</code> 与肖特基二极管 <code>D79 (DSS24)</code> 升压输出 <code>LCD_LEDA</code>（最高 18V 驱动多颗串联 LED），背光阴极 <code>LCD_LEDK</code> 通过检流电阻 <code>R121 (3.6Ω)</code> 接地并反馈给 <code>FB</code> 脚。按 <span class="formula">I<sub>LED</sub> = V<sub>FB</sub> / R<sub>121</sub> ≈ 0.25V / 3.6Ω = <strong>69.4mA</strong></span> 实现恒流，亮度由 F101 的 <code>LCD_PWM</code> 接 <code>EN</code> 脚进行 PWM 调光。</li>
              <li><strong>3. RGB565 数据与同步时序：</strong><code>FPC1 (40-pin)</code> 接收 16 位色数据（<code>R3–R7</code> 5 位、<code>G2–G7</code> 6 位、<code>B3–B7</code> 5 位）和 4 条时序控制线：像素时钟 <code>DCLK</code>、行同步 <code>HS</code>、场同步 <code>VS</code>、数据使能 <code>DE</code>，以及 <code>LCD_RST</code> 与 <code>LCD_MODE</code>（0=Standby, 1=Normal）。所有高速线均串联 <code>33Ω</code> 排阻（<code>R171–R175</code>）做源端阻尼匹配，抑制振铃与 EMI。</li>
            </ol>
          `,
          figures: [
            {
              src: "assets/crops/w5_lcd_pwr_bl.png",
              fullPage: 13,
              title: "图 5-2：第 13 页 LCD 逻辑供电开关 (Q22) 与背光 Boost 恒流驱动 (U40 RY3730)",
              caption: "背光不亮时：先测 VCC_5V、再看 LCD_PWM 波形，再测 LCD_LEDA 是否升压至十余伏，最后量 R121 两端压降算电流。",
            },
            {
              src: "assets/crops/w5_lcd_rgb.png",
              fullPage: 13,
              title: "图 5-3：第 13 页 FPC1 40-pin RGB565 接口与 33Ω 排阻阵列",
              caption: "注意底部红字布线约束：RGB 数据与 DCLK/HS/VS/DE 做组内等长，误差 < 1mm，单端阻抗 50Ω。",
            },
          ],
        },
        {
          heading: "四、音频功放速览（第 11 页）",
          body: `
            <p>第 11 页 <code>U38 (TC2018)</code> 是 <code>VCC_5V</code> 供电（最大 1.25A）的音频功放，输入来自第 7 页 F101 <code>HPOUT</code>（耳机/音频输出）的 <code>SPK_IN</code>，关断控制 <code>SD</code>（Shutdown）来自 F101 <code>PD0 (SPK_SD)</code>。输出端 <code>VOP / VON</code> 为差分 BTL（Bridge-Tied Load，桥接负载，单电源下可将输出摆幅翻倍）驱动，经磁珠 <code>L8/L9 (BLM18PG121SN1D)</code> 滤除高频开关辐射后送至扬声器接口 <code>CN7</code>。</p>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么车灯 P-MOS 栅极要加 <code>R22 (2kΩ)</code> 与 <code>R23 (10kΩ)</code> 分压，而不直接由 <code>Q7</code> 拉到地？</strong><code>AO3401A</code> 的栅源最大耐压仅 <code>±12V</code>！电动车充电或甩负载时 <code>ACC12V</code> 常冲到 14.5V–16V，直接拉地会把栅氧化层击穿烧管；分压后栅源压差被限制在 <span class="formula">10/(10+2) × V<sub>ACC</sub></span>，起保护作用。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么手把加热改用 N-MOS (<code>XR20N03D</code>) 低边 PWM，而不是 P-MOS 高边？</strong>30W 手把加热电流达 2.5A，同等封装下 N-MOS 导通电阻 R<sub>DS(on)</sub> 远小于 P-MOS，发热极低且成本更优；搭配 <code>SMAJ15A</code> 与 <code>R201/C59</code> RC 吸收网络，用来吃掉长线束电感在 1kHz PWM 关断瞬间的反电动势尖峰。</li>
                <li><span class="pro-tag why">为什么这样连</span><strong>为什么 LCD 背光必须用 Boost 升压做「恒流」，不能直接给 5V 恒压？</strong>5 寸屏背光通常把 5–6 颗白光 LED 串联，总正向压降约 15V–18V，5V 根本点不亮；且 LED 越热导通压降越低、电流越大（热失控），必须靠 <code>R121 (3.6Ω)</code> 采样电流反馈到 <code>FB</code> 脚做闭环恒流（69.4mA），亮度才不会随温度飘移或烧灯珠。</li>
                <li><span class="pro-tag tip">实战技巧</span>LCD 黑屏/白屏三步秒定：① 暗处手电筒斜照屏幕看有没有隐约图像——<strong>有图无光查背光</strong>（测 <code>VCC_5V</code>、<code>LCD_PWM</code>、<code>LCD_LEDA</code> 升压值及 <code>R121</code> 两端是否为 <code>0.25V</code>）；<strong>有光白屏查逻辑</strong>（测 <code>VCC_LCD</code>、<code>LCD_RST</code> 与 <code>DCLK</code> 像素时钟）。</li>
                <li><span class="pro-tag improve">原图完善建议</span>① 第 4 页远光灯 <code>Q8 (AO3401A)</code> 耐压极限仅 12V，当 <code>ACC12V</code> 升到 14.5V 时按 <code>10kΩ/2kΩ</code> 分压仍有 <code>12.1V</code> 贴近红线！建议把 <code>R22</code> 换为 <strong><code>4.7kΩ</code></strong>（14.5V 时 V<sub>GS</sub> ≈ -9.8V，导通充分且裕量充足）。② 第 4 页「铁喇叭驱动」（1.5A 强感性线圈负载）目前只在输出端并了一颗 <code>C4 (10nF)</code>，<strong>缺少对地续流二极管（Flyback Diode）</strong>，断电瞬间反电动势极易击穿 <code>Q17</code> 或引起整板复位，强烈建议在输出端到 GND 反并联一颗 <code>SS34</code> 肖特基二极管。</li>
              </ul>
            </div>
          `,
          figures: [
            {
              src: "assets/crops/w5_audio_amp.png",
              fullPage: 11,
              title: "图 5-4：第 11 页 TC2018 音频功放与磁珠输出滤波",
              caption: "无声排查四步：VCC_5V 供电 → SD 使能电平 → SPK_IN 音频输入波形 → VOP/VON 差分输出。",
            },
          ],
        },
      ],
      checklist: [
        "能对着第 4 页画出远光灯的弱电控制路径 (HIGH_LIGHT_EN→Q7→Q8_G) 与强电负载路径 (ACC12V→Q8→远光灯)",
        "理解第 13 页 RY3730 背光驱动中 L11/D79 升压、R121 (3.6Ω) 设定 69.4mA 恒流与 LCD_PWM 调光的分工",
        "分清 RGB565 的 16 根数据线与 DCLK/HS/VS/DE 4 根时序线，知道 33Ω 排阻的作用",
      ],
      references: [
        {
          id: "ref-w5-1",
          title: "童诗白、华成英《模拟电子技术基础》第 6 版",
          url: "https://xuanshu.hep.com.cn/front/book/findBookDetail?bookId=67c1ed22e119ac972988a7d0",
          note: "选读晶体管开关、MOSFET 特性与功率放大章节。",
        },
        {
          id: "ref-w5-2",
          title: "Horowitz & Hill: The Art of Electronics (3rd Ed.)",
          url: "https://artofelectronics.net/",
          note: "查阅第 3 章 MOSFET 开关与高边驱动经典电路。",
        },
        {
          id: "ref-w5-3",
          title: "TI TPS61165 白光 LED 升压恒流驱动器手册",
          url: "https://www.ti.com/product/TPS61165",
          note: "第 13 页左下角预留替代料 U39 的官方数据手册，与 U40 RY3730 拓扑与恒流原理一致。",
        },
      ],
    },

    {
      id: "week6",
      badge: "第 6 周",
      title: "信号完整性与实板排障",
      subtitle: "读懂原理图上的单端 50Ω、差分 90Ω 与等长标注，建立「网名—预期—软件配置—实测」排障表。",
      studyTime: "4–6 小时",
      pages: [9, 10, 13, 16],
      summary:
        "当信号边沿变陡、频率升高（如 SDIO、RGB DCLK、USB 2.0 480Mbps），导线不再是理想导体，而是传输线。本周汇总全图所有高速布线约束，并教你用万用表 + 示波器建立一套可复用的实板排查 SOP。",
      sections: [
        {
          heading: "一、基础电路精讲：传输线、阻抗匹配、回流路径与仪表实测法",
          body: `
            <p>原理图上画着“阻抗 50Ω”“差分 90Ω”“等长 3mil”，这些词听起来很玄学，其实背后全是直观的物理规律：<sup><a href="#ref-w6-1">[1]</a></sup></p>

            <h3>1. 什么时候普通导线会变成「传输线」？</h3>
            <p>很多软件工程师以为只有几百 MHz 的信号才算高速，其实决定是否需要考虑信号完整性（SI）的关键不是时钟频率，而是<strong>信号上升沿有多陡（Rise Time）</strong>！即使时钟只有 25MHz，只要边沿在 1ns 内跳变完成，电信号在 PCB 上 1ns 大约只能跑 <code>15cm</code>——当走线长度超过边沿传播距离的 1/6（约 <code>2.5cm</code>）时，导线起点已经变成 3.3V 而终点还是 0V，此时导线就变成了必须考虑波传播与反射的<strong>传输线</strong>。</p>

            <h3>2. 阻抗匹配与「33Ω 串联电阻」的秘密</h3>
            <p>把高速信号想象成水管里的水波，PCB 走线的特性阻抗（单端 <code>50Ω</code>、USB 差分 <code>90Ω</code>）就像水管的粗细。如果水管粗细突变（阻抗不连续），水波撞到接口就会反射回来，在示波器上表现为方波顶部剧烈抖动（<strong>过冲与振铃</strong>），严重时会误触发逻辑翻转。<sup><a href="#ref-w6-1">[1]</a></sup></p>
            <p><strong>为什么第 7、10、13 页的 SPI / SDIO / RGB 线上全都串了 <code>33Ω</code> 电阻？</strong>因为芯片 IO 口自身输出内阻约 <code>15–20Ω</code>，串联一颗 <code>33Ω</code> 电阻后，<span class="formula">17Ω + 33Ω = 50Ω</span>，正好与 <code>50Ω</code> PCB 走线完美匹配（源端串联端接），直接把反射波吸收在发送端！</p>

            <h3>3. 被忽略的另一半电路：回流路径（Return Path）</h3>
            <p>信号发出去后，电流一定要从 <code>GND</code> 流回来。低频/直流回流走“电阻最小”的直线，而<strong>高频信号回流永远紧贴在信号线正下方的参考地平面上走（电感最小路径）</strong>。如果 PCB 上高频线跨过了一道地平面割裂缝，回流被迫绕一大圈，形成的巨大环路就像一根天线，既会干扰隔壁信号线（串扰），也会导致整车 EMC/EMI 辐射测试超标。</p>

            <h3>4. 为什么要做「组内等长」？</h3>
            <p>SDIO（<code>CLK</code> + <code>CMD</code> + <code>D0–D3</code>）和 RGB LCD（<code>DCLK</code> + 16 根颜色线）都是同步并行总线：接收端在时钟上升沿/下降沿的同一瞬间去锁存所有数据线。如果某根数据线比时钟线长了一大截，数据晚到就会违反芯片的<strong>建立时间（Setup Time）或保持时间（Hold Time）</strong><sup><a href="#ref-w6-2">[2]</a></sup>，导致读出乱码或屏幕花屏。因此必须以时钟线为基准，把同一组线的长度差控制在规定公差内（如 SDIO 3mil、RGB 1mm）。</p>

            <h3>5. 万用表 vs 示波器实测铁律</h3>
            <ul class="kp-list">
              <li><strong>万用表擅长：</strong>断电测短路（蜂鸣档/电阻档）、测静态直流供电电压（5V/3.3V/1.2V/0.9V）、查 0Ω 电阻或保险丝通断。<em>盲区：看不到毫秒级电源塌陷和 MHz 时钟。</em></li>
              <li><strong>示波器擅长：</strong>看多路电源上电先后顺序（单次触发 Single）、看 24MHz/12MHz 晶振是否起振、看 <code>WIFI_CLK/CMD</code>、<code>CANH/L</code>、<code>LCD_PWM</code> 波形质量。</li>
              <li><strong>新手防踩坑三原则：</strong>① 上电前必先断电测各电源对地阻值；② 测高速信号和晶振必用 <strong>10× 探头</strong>；③ 示波器接地夹尽量就近接最近的 GND，长接地线本身会引入虚假振铃。</li>
            </ul>
          `,
        },
        {
          heading: "二、全图高速布线约束对比（第 9、10、13、16 页）",
          body: `
            <p>翻遍这 16 页原理图，硬件工程师在 4 个高速接口旁写下了明确的 PCB 约束注释。软件工程师读懂这些约束，就能判断某些偶发丢包/花屏/枚举失败是不是硬件走线或阻容端接引起的。<sup><a href="#ref-w6-1">[1]</a></sup><sup><a href="#ref-w6-2">[2]</a></sup></p>
            <div tabindex="0" role="region" aria-labelledby="si-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="si-caption">本原理图高速信号完整性（SI）约束汇总</caption>
                <thead>
                  <tr>
                    <th>接口与页码</th>
                    <th>信号类型与阻抗要求</th>
                    <th>等长约束</th>
                    <th>串联端接 / 保护</th>
                    <th>不满足时的典型故障现象</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>TF-Card / SDC1（第 9 页）</th>
                    <td>单端 <code>50Ω ±10%</code></td>
                    <td>以 <code>SDC1_CLK</code> 为参考，组内等长 <strong>3mil 以内</strong>（1 mil = 0.0254 mm）</td>
                    <td>CMD/D0 上拉 + ESD9B5VL</td>
                    <td>高频模式读卡 CRC（循环冗余校验）错误、降速才能识别</td>
                  </tr>
                  <tr>
                    <th>SDIO Wi-Fi（第 10 页）</th>
                    <td>单端 <code>50Ω ±10%</code></td>
                    <td>以 <code>SDC0_CLK</code> 为参考，组内等长 <strong>3mil 以内</strong></td>
                    <td>33Ω 串联匹配 + 10kΩ 上拉</td>
                    <td>SDIO CMD 响应超时、高吞吐掉线</td>
                  </tr>
                  <tr>
                    <th>RGB565 LCD（第 13 页）</th>
                    <td>单端 <code>50Ω</code>（长度 &lt; 10cm 可不做阻抗匹配）</td>
                    <td>RGB 数据与控制线组内等长，误差 <strong>&lt; 1mm</strong></td>
                    <td>33Ω/0402×4 排阻源端匹配</td>
                    <td>屏幕抖动、边缘色彩错位、EMI（电磁干扰）辐射超标</td>
                  </tr>
                  <tr>
                    <th>USB 2.0 Hub &amp; 4G（第 16、2 页）</th>
                    <td>差分 <code>Zdiff: 90Ω ±10%</code></td>
                    <td>D+/D- 差分对内紧耦合等长</td>
                    <td>上行 5.1Ω、端口低电容 ESD9B5VL</td>
                    <td>高速（480Mbps）枚举失败、4G 断连或掉回全速</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout info">
              <strong>工程提醒：</strong>原理图只能给出设计意图与电气连接，真正的走线阻抗、参考地平面回流路径、以及 NC 器件是否贴装，必须结合 <strong>PCB 版图、BOM 清单和实板目检/测量</strong> 最终确认。
            </div>
            <div class="callout pro">
              <div class="pro-header">🔧 资深硬件工程师实战笔记 · 为什么这样连？&amp; 原图完善建议</div>
              <ul class="pro-list">
                <li><span class="pro-tag why">为什么这样连</span><strong>高速线为什么要同时控「阻抗」和「等长」？</strong>控阻抗（单端 50Ω / 差分 90Ω）是为了让信号沿路走过均匀介质，不在半路撞墙反射产生振铃；控等长是为了让一组并行信号（SDIO 的 D0–D3、RGB 的 16 根数据线）和时钟 <code>CLK</code> <strong>齐步到达接收端</strong>，不违背建立/保持时间（Setup/Hold Time）而采错数据。</li>
                <li><span class="pro-tag tip">实战技巧</span>用示波器测电源纹波或 SDIO / RGB 高速时钟时，<strong>一定要拔掉长长的鳄鱼夹地线，换成探头自带的接地弹簧针</strong>就近接芯片 GND！10cm 长的鳄鱼夹地线相当于 100nH 电感天线，会在屏幕上凭空造出巨大的虚假振铃和几十 mV 假纹波，极易误判硬件故障。</li>
                <li><span class="pro-tag improve">原图完善建议</span>第 9、10 页注释要求 SDIO 组内等长控制在 <code>3mil (0.076mm)</code> 以内，对于 25–50MHz SDIO 来说过于苛刻，PCB 工程师为了凑 3mil 往往被迫绕大量蛇形线反而引入串扰。建议放宽到 <strong><code>±50mil (1.27mm)</code></strong>，并把审查重点放在「SDIO 与 USB 差分对下方保持完整连续的 GND 参考平面、绝不跨电源分割槽」上，实际信号质量会更好。</li>
              </ul>
            </div>
          `,
        },
        {
          heading: "三、实板排查四步法与通用排障记录表",
          body: `
            <p>拿到一块不工作的新板卡，按<strong>「断电阻抗 → 上电电源 → 时钟复位 → 通信协议」</strong>四步推进，严禁跳过电源直接调驱动：</p>
            <ol class="trace-steps">
              <li><strong>断电测短路：</strong>万用表蜂鸣档/电阻档测 <code>VCC_5V</code>、<code>VCC_3V3</code>、<code>VCC_1V2</code>、<code>VCC_0V9</code>、<code>MCU_3V3</code> 对 GND 阻值，确认无死短路后再上电。</li>
              <li><strong>上电测直流电压：</strong>万用表逐一测量测试点 <code>TP37 (12V)</code> → <code>TP36 (5V)</code> → <code>TP38 (MCU_3V3)</code> → <code>VCC_3V3</code> → <code>VCC_1V2</code> → <code>VCC_0V9</code>。</li>
              <li><strong>示波器看时序、时钟与复位：</strong>确认 F101 上电时序（0.9V 晚于 3.3V ≥ 2ms）、24MHz/8MHz/12MHz 晶振起振、复位脚为高电平。</li>
              <li><strong>核对软件配置与协议波形：</strong>对照原理图引脚复用检查设备树/SDK 配置，用示波器或逻辑分析仪抓 CLK/CMD/TX/RX。</li>
            </ol>
            <div tabindex="0" role="region" aria-labelledby="debug-table-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="debug-table-caption">实板排障记录表模板（可按模块复制使用）</caption>
                <thead>
                  <tr>
                    <th>测试网名 / 测试点</th>
                    <th>预期电压或波形</th>
                    <th>对应软件配置</th>
                    <th>异常优先排查点</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th><code>VCC_5V (TP36)</code></th>
                    <td>5.0V ± 5%，纹波 &lt; 50mV</td>
                    <td>硬件直出（受 <code>PWR_EN</code> 控制）</td>
                    <td>查 ACC12V、D59、U36 EN 与电感 L1</td>
                  </tr>
                  <tr>
                    <th><code>VCC_0V9</code></th>
                    <td>0.92V，晚于 3.3V ≥ 2ms</td>
                    <td>硬件 RC 延时（关联 RESET）</td>
                    <td>查 U25 EN、C17、R217/R218 与 SW4 是否卡死</td>
                  </tr>
                  <tr>
                    <th><code>KHIGH (TP52)</code></th>
                    <td>默认释放 3.3V / 按下 ≈0.33V</td>
                    <td>N32 PC5 输入模式，低有效</td>
                    <td>查 TP51 进板电平、R69/R60 实际贴装情况</td>
                  </tr>
                  <tr>
                    <th><code>WIFI_CLK / WIFI_CMD</code></th>
                    <td>初始化 400kHz，通信 25–50MHz；CMD 空闲 3.3V</td>
                    <td>F101 启用 <strong>SDC2</strong> (PE0–PE5) + 拉高 PD10 (<code>WIFI_ON</code>)</td>
                    <td>查 R76 (0Ω) 供电、R304 下拉与 SDC2 复用</td>
                  </tr>
                  <tr>
                    <th><code>USB_4G_DP / DM</code></th>
                    <td>D+ 上拉 3.3V (FS 全速) / Chirp 握手脉冲 (HS 高速)</td>
                    <td>USB Host 驱动 + RNDIS / ECM（USB 虚拟网卡）驱动</td>
                    <td>查 FE1.1S 12MHz 晶振、VBUSM、4G 模块独立供电</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `,
        },
      ],
      checklist: [
        "能说出第 9/10 页单端 50Ω 与第 16 页差分 90Ω 约束的区别",
        "熟记「断电测短路 → 测电源 → 测时钟复位 → 测总线波形」排障顺序",
        "为当前正在调试的功能填写一份完整的「网名—预期—软件配置—实测」排障表",
      ],
      references: [
        {
          id: "ref-w6-1",
          title: "Johnson & Graham: High Speed Digital Design (Handbook of Black Magic)",
          url: "https://www.pearson.com/en-us/subject-catalog/p/high-speed-digital-design-a-handbook-of-black-magic/P200000009388/9780133957242",
          note: "信号完整性进阶必读：传输线、阻抗匹配、端接与回流路径。",
        },
        {
          id: "ref-w6-2",
          title: "阎石、王红《数字电子技术基础》第 6 版",
          url: "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=619e6fac938b7cc2960eddf1",
          note: "巩固逻辑电平、建立/保持时间与同步时序概念。",
        },
      ],
    },

    {
      id: "case-study",
      badge: "实战专题",
      title: "Wi-Fi 与 USB 4G 故障复盘",
      subtitle: "把前面 6 周的方法直接用在真实工程问题上：SDIO 响应超时 & 4G 模块枚举/RNDIS 排查。",
      studyTime: "1–2 小时",
      pages: [7, 10, 16, 2],
      summary:
        "遇到「SDIO 响应超时」或「4G 上不了网」时，不要盲目改驱动代码。下面把这两类高频问题拆解为一条条可直接对照原理图和日志执行的排查决策树。",
      sections: [
        {
          heading: "案例一：Wi-Fi SDIO 响应超时（第 7 页 ↔ 第 10 页）",
          body: `
            <p><strong>现象：</strong>内核/RTOS 初始化 Wi-Fi 时报 <code>SDIO CMD5 / CMD52 response timeout</code>。</p>
            <div class="callout warn">
              <strong>第一嫌疑——控制器选错：</strong>第 10 页模块旁写着 <code>SDC0_CLK / SDC0_CMD / SDC0_D0–D3</code>，但回到第 7 页看 F101 引脚复用，<code>WIFI_*</code> 实际焊在 <code>PE0–PE5</code> 上，对应的是 SoC 的 <strong><code>SDC2</code></strong> 控制器！如果固件配成了 SDC0，CLK 根本不会出现在 PE2 上。
            </div>
            <p><strong>按硬件到软件的 5 步定位清单：</strong></p>
            <ol class="trace-steps">
              <li><strong>查供电（第 10 页）：</strong>测 <code>C206</code> 或 <code>U15 Pin 8 (VCC)</code> / <code>Pin 22 (VDDIO)</code> 是否为 3.3V。确认 <code>R76 (0Ω)</code> 已贴装（第 8 页 U35 是 NC，不要去测 TP33）。</li>
              <li><strong>查使能（第 7 → 10 页）：</strong>测 <code>WIFI_ON</code>（<code>R304</code> 处）。因有 10kΩ 下拉，固件必须在发 SDIO CMD 之前将 F101 <code>PD10</code> 拉高并留足模块上电复位延时（通常 ≥ 50–100ms）。</li>
              <li><strong>查实际贴装型号（第 10 页）：</strong>目检确认板上贴的是 <code>U15 (CDW-20800-D4)</code> 还是 <code>U22 (TL8733BLSC)</code>，驱动固件必须与实际模块芯片匹配。</li>
              <li><strong>示波器抓 <code>WIFI_CLK</code>（<code>R319</code> 处）：</strong>上电初始化阶段应看到 400kHz 时钟脉冲。若无时钟，100% 是 SoC 侧 SDC2 时钟/引脚复用未配通。</li>
              <li><strong>示波器抓 <code>WIFI_CMD</code>（<code>R318</code> 处）：</strong>空闲态应被 <code>R299 (10kΩ)</code> 拉高至 3.3V；发命令时有低电平脉冲。若主机发出命令后无回应，查电压域一致性和 33Ω 串联电阻是否虚焊。</li>
            </ol>
          `,
          figures: [
            {
              src: "assets/crops/w4_wifi_f101.png",
              fullPage: 7,
              title: "复盘图 1：核对 F101 PE0–PE5 = SDC2 复用",
              caption: "确认固件 PinMux 将 PE0–PE5 配成 SDC2，而非按照第 10 页的网名误配成 SDC0。",
            },
            {
              src: "assets/crops/w4_wifi_mod.png",
              fullPage: 10,
              title: "复盘图 2：核对 U15 供电 (R76)、上拉 (R299–R303) 与 WIFI_ON (R304)",
              caption: "实板测量点：R76 测 3.3V，R304 测 WIFI_ON 使能，R319/R318 测 CLK 与 CMD 波形。",
            },
          ],
        },
        {
          heading: "案例二：USB 4G 无法识别或无法联网（第 7 → 16 → 2 页）",
          body: `
            <p><strong>现象：</strong>系统看不到 4G 网卡，或能枚举但拿不到 IP / ping 不通外网。</p>
            <p><strong>分层定位法（先物理/Hub，再枚举，最后协议栈）：</strong></p>
            <ol class="trace-steps">
              <li><strong>第 1 层 · 查 USB 路径冲突与 Hub 供电（第 8、16 页）：</strong>先确认第 8 页 Type-C <code>U34</code> 未占用 <code>USB_DP/DM</code>（<code>R325/R326</code> 与 <code>USB_DP/DM</code> 共用 F101 唯一 USB 口时，不能同时作 Device 烧录口又作 Host 接 Hub！）。再测第 16 页 <code>U29 (FE1.1S)</code> 的 <code>VCC_5V</code>、<code>VD33F (3.3V)</code>、<code>X5 (12MHz)</code> 起振，以及 <code>VBUSM</code> 分压与 <code>XRSTJ</code> 复位高电平。</li>
              <li><strong>第 2 层 · 查 Hub 自身枚举：</strong>查看系统 USB 日志，是否先枚举出了 <code>FE1.1S Hub</code>（常见 VID:PID 厂商号/产品号为 <code>1a40:0101</code>）。若连 Hub 都看不到，问题在 F101 Host 模式配置或 F101→FE1.1S 上行链路（<code>R327/R328/R167/R66</code>）。</li>
              <li><strong>第 3 层 · 查 4G 模块物理连接与枚举（第 16 → 2 页）：</strong>Hub 枚举正常但看不到 4G 模块的 VID/PID 时，检查 Port 1 的 <code>R165/R166 (0Ω)</code>、第 2 页 <code>CN3 Pin 2/4</code> 线序（D+/D- 是否接反）、<code>D16/D18 (ESD9B5VL)</code> 是否击穿短路，以及<strong>外部 4G 模块自身供电和开机时序</strong>（CN3 上只给了数据线，未直接标 4G 独立大电流电源）。</li>
              <li><strong>第 4 层 · 查 RNDIS 驱动与网络连通性（软件日志）：</strong>原理图只能确认硬件通路；拿到 4G 模块 VID/PID 后，需通过日志确认 RNDIS/ECM/CDC 驱动是否成功绑定、是否通过 DHCP 获取到 IP/网关/DNS、SIM 卡驻网状态及外网 ping 测试。</li>
            </ol>
          `,
          figures: [
            {
              src: "assets/crops/w4_usb_hub.png",
              fullPage: 16,
              title: "复盘图 3：FE1.1S Hub 上行口与 D1 下行口（USB_4G_DM/DP）",
              caption: "注意观察 LED5/LED6 状态灯、12MHz 晶振 X5、以及 R165/R166 0Ω 跳线电阻。",
            },
          ],
        },
      ],
      checklist: [
        "遇到 Wi-Fi SDIO 超时，能一口说出「供电 R76 → 使能 PD10 → SDC2 复用 → CLK/CMD 波形」排查顺序",
        "遇到 USB 4G 异常，能区分「Hub 未枚举」「4G 未枚举」「RNDIS/IP/外网异常」三个层级",
      ],
      references: [
        {
          id: "ref-case-1",
          title: "USB 2.0 规范文档 (USB-IF)",
          url: "https://www.usb.org/document-library/usb-20-specification",
          note: "排查 USB Hub 枚举、Chirp 握手与电源检测时的权威依据。",
        },
      ],
    },

    {
      id: "glossary",
      badge: "术语词典",
      title: "重要名词与缩写速查",
      subtitle: "全面整理本教程与 16 页原理图中出现的硬件术语、芯片引脚缩写与通信协议缩略语。",
      studyTime: "随查工具",
      pages: [],
      summary:
        "读原理图时遇到陌生缩写不必去猜。下表按「基础与读图 / 电源与功率器件 / MCU与最小系统 / 通信接口 / 显示与音频 / 信号完整性与测试」六大类汇总了本文档涉及的全部关键名词，支持直接使用左侧搜索框按缩写定位。",
      sections: [
        {
          heading: "一、基础电路与读图规范",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-basic" class="table-wrapper">
              <table class="data-table">
                <caption id="g-basic">基础电路与 EDA 读图常用缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>PCB</th><td>Printed Circuit Board</td><td>印制电路板，承载元器件和铜箔走线的实体板卡。</td></tr>
                  <tr><th>BOM</th><td>Bill of Materials</td><td>物料清单，列出每颗位号对应的具体型号、封装、阻容值与是否贴装。</td></tr>
                  <tr><th>EDA / ERC</th><td>Electronic Design Automation / Electrical Rules Check</td><td>电子设计自动化软件（如嘉立创 EDA、KiCad）及其电气规则检查功能。</td></tr>
                  <tr><th>NC / DNP</th><td>Not Connected / Do Not Populate</td><td>未连接或不贴装。PCB 留焊盘但默认不焊接（如第 5 页 <code>R60 2.2kΩ_NC</code>、第 8 页灰显的 <code>U35</code>）。</td></tr>
                  <tr><th>TP / CN</th><td>Test Point / Connector</td><td>测试点（便于万用表/示波器点测，如 <code>TP51/TP52/TP36</code>）与连接器/接插件（如 <code>CN1–CN4</code>）。</td></tr>
                  <tr><th>GND</th><td>Ground</td><td>参考地（0V 基准电位），全板信号与电源回流的公共参考点。</td></tr>
                  <tr><th>VCC / VDD / VDDA / VBAT / VIO / VDDIO</th><td>各类电源轨命名</td><td>正电源轨：<code>VCC/VDD</code> 主电源、<code>VDDA</code> 模拟电源、<code>VBAT</code> 电池备份电源、<code>VIO/VDDIO</code> 芯片 IO 接口逻辑电源（如 CAN 收发器逻辑侧 3.3V）。</td></tr>
                  <tr><th>V<sub>IH</sub> / V<sub>IL</sub></th><td>Input High / Low Voltage</td><td>数字输入引脚识别为「逻辑 1」所需的最低电压与识别为「逻辑 0」允许的最高电压（3.3V CMOS 常见约 ≥2.0V 为高、≤0.8V 为低）。</td></tr>
                  <tr><th>ESD / TVS</th><td>Electrostatic Discharge / Transient Voltage Suppressor</td><td>静电放电与瞬态电压抑制二极管（如 <code>D48 CESD3V3D3</code>、<code>ESD9B5VL</code>、<code>SMAJ15A</code>），用于钳位浪涌与静电保护后级芯片。</td></tr>
                  <tr><th>RC</th><td>Resistor-Capacitor</td><td>电阻与电容组成的阻容网络，常用于低通滤波（滤高频干扰）或上电充电延时（如第 8 页 <code>U25 EN</code> 脚）。</td></tr>
                  <tr><th>NTC</th><td>Negative Temperature Coefficient</td><td>负温度系数热敏电阻，温度越高阻值越低，用于第 5 页左右手把测温（10kΩ, B=3950）。</td></tr>
                  <tr><th>PTC</th><td>Positive Temperature Coefficient</td><td>正温度系数自恢复保险丝（如 <code>F2 BSMD1206C-1200T</code>），过流发热时阻值骤增切断电流，故障解除后可自动恢复。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "二、电源与功率器件",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-power" class="table-wrapper">
              <table class="data-table">
                <caption id="g-power">电源拓扑、关键引脚与开关器件缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>DC-DC</th><td>Direct Current to Direct Current</td><td>直流-直流开关电源变换器，通过高频开关与电感储能实现高效升降压。</td></tr>
                  <tr><th>Buck / Boost</th><td>降压 / 升压拓扑</td><td><code>Buck</code> 把高电压降为低电压（如 12V→5V <code>U36</code>、5V→3.3V <code>U5</code>）；<code>Boost</code> 把低电压升为高电压（如第 13 页 5V→18V 背光驱动 <code>U40</code>）。</td></tr>
                  <tr><th>LDO</th><td>Low-Dropout Regulator</td><td>低压差线性稳压器，外围极简、低纹波但压差大时发热高（如第 8 页 <code>U27 ME6811C33M5G</code> 给 <code>MCU_3V3</code> 供电）。</td></tr>
                  <tr><th>VIN / EN / SW (LX) / FB / V<sub>REF</sub></th><td>电源芯片核心引脚</td><td><code>VIN</code> 输入电源；<code>EN</code> 使能控制；<code>SW/LX</code> 开关节点（接电感）；<code>FB</code> 反馈采样脚；<code>V<sub>REF</sub></code> 芯片内部基准电压（常见 0.6V）。</td></tr>
                  <tr><th>ACC / BAT+</th><td>Accessory / Battery Positive</td><td>车用电源概念：<code>ACC12V</code> 随钥匙门通断；<code>BAT+</code> 为电池常电（用于熄火后电门锁唤醒与防盗）。</td></tr>
                  <tr><th>MOSFET (P-MOS / N-MOS) / V<sub>GS</sub></th><td>Metal-Oxide-Semiconductor FET</td><td>场效应开关管，电压控制型器件。<code>V<sub>GS</sub></code> 为栅极对源极电压：N-MOS 需 V<sub>GS</sub>&gt;0 导通（常作低边开关，如手把加热 <code>XR20N03D</code>）；P-MOS 需 V<sub>GS</sub>&lt;0 导通（常作高边开关，如远光灯 <code>AO3401A</code>）。</td></tr>
                  <tr><th>NPN</th><td>N-P-N Bipolar Junction Transistor</td><td>NPN 型双极性三极管（如 <code>MMBT5551 / MMBT3904</code>），本板中常用于 MCU 3.3V 到 12V P-MOS 栅极的电平转换开关。</td></tr>
                  <tr><th>PWM</th><td>Pulse Width Modulation</td><td>脉宽调制，通过调节固定频率方波的高电平占空比来控制平均功率或亮度（如手把加热 1kHz、LCD 背光 <code>LCD_PWM</code>）。</td></tr>
                  <tr><th>Snubber</th><td>RC Snubber Network</td><td>RC 吸收网络（如第 4 页 <code>R201 120Ω + C59 10nF</code>），并联在开关管两端吸收感性负载关断瞬间的电压尖峰。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "三、MCU / SoC 与存储最小系统",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-mcu" class="table-wrapper">
              <table class="data-table">
                <caption id="g-mcu">主控芯片、调试口与存储相关缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>MCU / SoC</th><td>Microcontroller Unit / System on Chip</td><td><code>MCU</code> 微控制器（片内集成 Flash/RAM，如第 3 页 <code>N32G435</code> 负责实时车控）；<code>SoC</code> 片上系统（算力强、支持显示/图形，如第 7 页 <code>F101</code> 负责仪表界面）。</td></tr>
                  <tr><th>VCU / TBOX</th><td>Vehicle Control Unit / Telematics Box</td><td><code>VCU</code> 整车控制器（灯光/按键/手把/总线控制）；<code>TBOX</code> 车联网终端盒（4G 联网与远程通信）。</td></tr>
                  <tr><th>GPIO / PinMux</th><td>General-Purpose I/O / Pin Multiplexing</td><td>通用输入输出口与引脚复用。一颗物理引脚通常可软件切换为普通 IO、UART、SPI 或 SDIO（如 F101 <code>PE0–PE5</code> 复用为 <code>SDC2</code>）。</td></tr>
                  <tr><th>BOOT / BOOT0</th><td>Boot Mode Select</td><td>启动模式选择脚，决定芯片上电后从片内 Flash、系统 Bootloader 还是外部介质启动。</td></tr>
                  <tr><th>NRST / RESET</th><td>Negative Reset</td><td>复位信号，前缀 <code>N</code> 或横杠 <code>/</code> 表示低电平有效（拉低时芯片复位重启）。</td></tr>
                  <tr><th>SWD / SWDIO / SWCLK</th><td>Serial Wire Debug</td><td>ARM Cortex-M 常用的两线制调试烧录接口（数据线 <code>SWDIO</code> + 时钟线 <code>SWCLK</code>，第 3 页 <code>P1</code>）。</td></tr>
                  <tr><th>JTAG</th><td>Joint Test Action Group</td><td>标准多线硬件调试与边界扫描接口。</td></tr>
                  <tr><th>RTC</th><td>Real-Time Clock</td><td>实时时钟芯片（第 7 页 <code>U10 PCF8563T</code> + <code>32.768kHz</code> 晶振），用于保持年月日时间。</td></tr>
                  <tr><th>DRAM / SPI NOR Flash</th><td>Dynamic RAM / Non-Volatile Flash</td><td><code>DRAM</code> 运行内存（掉电丢失，F101 内部合封）；<code>SPI NOR Flash</code> 非易失闪存（第 9 页 <code>U8 BY25FQ256</code> 32MB，存放固件与 UI 资源）。</td></tr>
                  <tr><th>CS / SCLK / MOSI / MISO / WP / HOLD</th><td>SPI / QSPI 引脚缩写</td><td><code>/CS</code> 片选、<code>SCLK</code> 时钟、<code>MOSI (SI)</code> 主出从入、<code>MISO (SO)</code> 主入从出、<code>/WP</code> 写保护（四线模式作 IO2）、<code>/HOLD</code> 保持（四线模式作 IO3）。</td></tr>
                  <tr><th>TF-Card</th><td>TransFlash Card (MicroSD)</td><td>微型 SD 存储卡（第 9 页 <code>CARD1</code>，走 4-bit SDIO，本板默认未贴装）。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "四、通信接口与网络协议",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-comm" class="table-wrapper">
              <table class="data-table">
                <caption id="g-comm">常见板级与车载通信协议缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>UART (TX / RX / CTS / RTS)</th><td>Universal Asynchronous Receiver/Transmitter</td><td>通用异步串口。<code>TX</code> 发送、<code>RX</code> 接收（对接时需交叉连）；<code>CTS/RTS</code> 为硬件流控信号（清除发送/请求发送，常用于蓝牙串口）。</td></tr>
                  <tr><th>I²C (SCL / SDA)</th><td>Inter-Integrated Circuit</td><td>两线同步串行总线（时钟 <code>SCL</code> + 数据 <code>SDA</code>，开漏结构需加上拉电阻），本板用于 <code>PCF8563T</code> RTC。</td></tr>
                  <tr><th>SDIO (CLK / CMD / D0–D3 / CD)</th><td>Secure Digital Input Output</td><td>基于 SD 接口的高速外设总线，本板 F101 通过 <code>SDC2</code> 接 Wi-Fi 模块（<code>CLK</code> 时钟、<code>CMD</code> 命令、<code>D0–D3</code> 4 位数据、<code>CD</code> 卡检测）。</td></tr>
                  <tr><th>CAN (CANH / CANL / STB)</th><td>Controller Area Network</td><td>汽车与两轮车主流差分通信总线，抗干扰极强，两端需配 <code>120Ω</code> 终端电阻。<code>STB</code> 为收发器 Standby（待机）控制脚。</td></tr>
                  <tr><th>RS-485 (DE / RE / A / B)</th><td>Recommended Standard 485</td><td>工业半双工差分总线。<code>DE</code> 发送使能、<code>/RE</code> 接收使能，同一时刻只能发或收；差分线为 <code>A / B</code>。</td></tr>
                  <tr><th>USB (Host / Device / Hub / VBUS / DP / DM)</th><td>Universal Serial Bus</td><td><code>Host</code> 主机（F101 枚举外设）、<code>Device</code> 从机（Type-C 烧录）、<code>Hub</code> 集线器（第 16 页 <code>FE1.1S</code> 一拖四）、<code>VBUS</code> 5V 供电检测、<code>DP/DM</code> 差分数据线 D+/D-。</td></tr>
                  <tr><th>FS / HS / Chirp</th><td>Full-Speed / High-Speed / Chirp Handshake</td><td>USB 2.0 速率：全速 <code>FS</code> 12Mbps、高速 <code>HS</code> 480Mbps；<code>Chirp</code> 是设备从全速协商切到高速时在 D+/D- 上发出的握手脉冲。</td></tr>
                  <tr><th>VID / PID</th><td>Vendor ID / Product ID</td><td>USB 设备的厂商编号与产品编号（如 FE1.1S Hub 常见 <code>1a40:0101</code>），操作系统据此匹配驱动程序。</td></tr>
                  <tr><th>RNDIS / ECM / CDC</th><td>Remote NDIS / Ethernet Control Model / Comm. Device Class</td><td>4G 模块通过 USB 向主机模拟以太网卡的常见协议族，驱动绑定成功后系统会出现虚拟网卡并走 DHCP 获取 IP。</td></tr>
                  <tr><th>RTOS / SDK</th><td>Real-Time Operating System / Software Development Kit</td><td>实时操作系统与芯片厂商提供的软件开发套件。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "五、显示与音频接口",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-disp" class="table-wrapper">
              <table class="data-table">
                <caption id="g-disp">TFT LCD 显示与音频功放常用缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>TFT / LCD</th><td>Thin-Film Transistor Liquid Crystal Display</td><td>薄膜晶体管液晶显示屏（本板为 5 寸 RGB 屏）。</td></tr>
                  <tr><th>FPC</th><td>Flexible Printed Circuit</td><td>柔性电路板/排线座（第 13 页 <code>FPC1</code> 40-pin 屏接口）。</td></tr>
                  <tr><th>RGB565</th><td>Red 5-bit / Green 6-bit / Blue 5-bit</td><td>16 位并行色彩接口，本板接 <code>R3–R7</code>、<code>G2–G7</code>、<code>B3–B7</code> 共 16 根数据线。</td></tr>
                  <tr><th>DCLK / HS / VS / DE</th><td>Dot Clock / HSync / VSync / Data Enable</td><td>RGB 屏四大时序信号：像素时钟、行同步、场同步、有效数据使能。</td></tr>
                  <tr><th>LEDA / LEDK</th><td>LED Anode / LED Cathode</td><td>背光灯串的正极（阳极，升压至 ~18V）与负极（阴极，经检流电阻 <code>R121</code> 接地实现恒流）。</td></tr>
                  <tr><th>BTL / HPOUT / SD</th><td>Bridge-Tied Load / Headphone Out / Shutdown</td><td><code>BTL</code> 桥接差分功放输出（<code>VOP/VON</code>）；<code>HPOUT</code> SoC 音频输出；<code>SD</code> 功放关断使能脚。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "六、信号完整性与实板排障",
          body: `
            <div tabindex="0" role="region" aria-labelledby="g-si" class="table-wrapper">
              <table class="data-table">
                <caption id="g-si">高速设计、EMC 与测试排查缩写</caption>
                <thead>
                  <tr><th>名词 / 缩写</th><th>英文全称</th><th>中文解释与本板实例</th></tr>
                </thead>
                <tbody>
                  <tr><th>SI</th><td>Signal Integrity</td><td>信号完整性，研究高速信号在 PCB 走线上是否发生反射、振铃、串扰与时序偏移。</td></tr>
                  <tr><th>EMI / EMC</th><td>Electromagnetic Interference / Compatibility</td><td>电磁干扰与电磁兼容（既不干扰别的设备，也能抵抗外界干扰）。</td></tr>
                  <tr><th>Z<sub>diff</sub></th><td>Differential Impedance</td><td>差分特性阻抗，USB 2.0 规定为 <code>90Ω ±10%</code>（第 16 页标注），单端高速线（SDIO/RGB）通常为 <code>50Ω ±10%</code>。</td></tr>
                  <tr><th>mil</th><td>Milli-inch（密耳）</td><td>PCB 常用长度单位，<code>1 mil = 0.001 英寸 = 0.0254 mm</code>（如 3 mil ≈ 0.076 mm）。</td></tr>
                  <tr><th>CRC</th><td>Cyclic Redundancy Check</td><td>循环冗余校验，SDIO/CAN/USB 通信中用于检测数据在传输中是否出错。</td></tr>
                  <tr><th>SOP</th><td>Standard Operating Procedure</td><td>标准作业程序，指可复用、按步骤执行的实板排障流程。</td></tr>
                </tbody>
              </table>
            </div>
          `,
        },
      ],
      references: [],
    },

    {
      id: "resources",
      badge: "参考资料",
      title: "国内外课程、书籍与数据手册索引",
      subtitle: "按「国内公开课 / 开源硬件 / 国外教材 / 芯片原厂文档 / 经典书籍」分类整理，随查随用。",
      studyTime: "长期工具书",
      pages: [],
      summary:
        "学习硬件最忌讳漫无目的地刷视频。下面每一份资源都标注了「怎么用」和「对应本教程哪一周」，建议遇到对应章节卡壳时再精准查阅。",
      sections: [
        {
          heading: "一、国内外公开课、开源项目与原厂文档",
          body: `
            <div tabindex="0" role="region" aria-labelledby="res-table-caption" class="table-wrapper">
              <table class="data-table">
                <caption id="res-table-caption">推荐在线课程、开源硬件与原厂参考资料</caption>
                <thead>
                  <tr>
                    <th>分类与资源</th>
                    <th>怎么用 / 对应章节</th>
                    <th>入口链接</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>国内公开课 · 清华大学</th>
                    <td>《电路原理》先学电阻网络、基尔霍夫定律和一阶电路（第 1 周）；《模电》先选二极管、MOSFET 和反馈（第 2、5 周）。</td>
                    <td><a href="https://higher.smartedu.cn/course/62354cad9906eace048d1b4e" target="_blank" rel="noopener">电路原理入口</a> · <a href="https://v1-www.xuetangx.com/courses/TsinghuaX/20250064X/_/about" target="_blank" rel="noopener">模电课程</a></td>
                  </tr>
                  <tr>
                    <th>国内开源教程 · 野火 EmbedFire</th>
                    <td>用 STM32F103 的 GPIO、按键、串口、SPI 练习，把原理图引脚和固件配置一一对应（第 1、3、4 周）。</td>
                    <td><a href="https://doc.embedfire.com/" target="_blank" rel="noopener">野火开源教程与资料</a></td>
                  </tr>
                  <tr>
                    <th>国内开源硬件 · 立创开源平台</th>
                    <td>先读 STM32 最小系统板，再在嘉立创 EDA 里练习查网名、追引脚和识别器件（第 1、3 周）。</td>
                    <td><a href="https://oshwhub.com/lennone/stm32-minimum-system-board" target="_blank" rel="noopener">STM32 最小系统板</a> · <a href="https://prodocs.lceda.cn/cn/quick-start.html" target="_blank" rel="noopener">嘉立创 EDA 教程</a></td>
                  </tr>
                  <tr>
                    <th>国外公开课与教材 · MIT / AAC</th>
                    <td>MIT 6.002 系统学习电路分析；All About Circuits 适合按主题查阅直流电路、串并联和半导体（第 1–2 周）。</td>
                    <td><a href="https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/" target="_blank" rel="noopener">MIT 6.002</a> · <a href="https://www.allaboutcircuits.com/textbook/" target="_blank" rel="noopener">All About Circuits</a></td>
                  </tr>
                  <tr>
                    <th>国外读图与 EDA · SparkFun / KiCad</th>
                    <td>SparkFun 先认符号和连线（第一课必读）；KiCad 练习网络标签、跨页连接和 ERC 检查。</td>
                    <td><a href="https://learn.sparkfun.com/tutorials/how-to-read-a-schematic/overview" target="_blank" rel="noopener">SparkFun 读图教程</a> · <a href="https://docs.kicad.org/10.0/en/eeschema/eeschema.html" target="_blank" rel="noopener">KiCad 原理图文档</a></td>
                  </tr>
                  <tr>
                    <th>国外公开设计 · Arduino / RPi</th>
                    <td>Arduino UNO R3 练最小系统（第 3 周）；Raspberry Pi CM4 IO Board 练多页连接器、电源与 USB（第 2、4 周）。</td>
                    <td><a href="https://docs.arduino.cc/hardware/uno-rev3/" target="_blank" rel="noopener">Arduino UNO R3</a> · <a href="https://pip.raspberrypi.com/categories/1210-design-files" target="_blank" rel="noopener">CM4 IO Board</a></td>
                  </tr>
                  <tr>
                    <th>原厂专题 · TI / ADI / USB-IF</th>
                    <td>第 6、8 页对照 TI 车载电源与 CAN；第 13 页读 TPS61165；去耦看 ADI MT-101；USB 看官方 2.0 规范。</td>
                    <td><a href="https://www.ti.com/tool/TIDA-01428" target="_blank" rel="noopener">TI TIDA-01428</a> · <a href="https://www.ti.com/product/TPS61165" target="_blank" rel="noopener">TPS61165</a> · <a href="https://www.analog.com/media/en/training-seminars/tutorials/MT-101.pdf" target="_blank" rel="noopener">ADI MT-101</a> · <a href="https://www.usb.org/document-library/usb-20-specification" target="_blank" rel="noopener">USB 2.0 规范</a></td>
                  </tr>
                </tbody>
              </table>
            </div>
          `,
        },
        {
          heading: "二、推荐经典书籍",
          body: `
            <ul class="kp-list">
              <li><strong>补电路基础：</strong>邱关源原著、罗先觉主编《电路》第 6 版——优先看电阻电路、分压、戴维南等效和一阶 RC。<a href="https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=60f7238badb85dae6a2f4523" target="_blank" rel="noopener">高等教育出版社 ↗</a></li>
              <li><strong>补模电和数电：</strong>童诗白、华成英《模拟电子技术基础》第 6 版（选读二极管、晶体管和反馈，<a href="https://xuanshu.hep.com.cn/front/book/findBookDetail?bookId=67c1ed22e119ac972988a7d0" target="_blank" rel="noopener">查看 ↗</a>）；阎石、王红《数字电子技术基础》第 6 版（选读逻辑电平、门电路、触发器和时序，<a href="https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=619e6fac938b7cc2960eddf1" target="_blank" rel="noopener">查看 ↗</a>）。</li>
              <li><strong>查工程电路：</strong>Paul Horowitz &amp; Winfield Hill《The Art of Electronics》第 3 版——读到 MOSFET 开关、稳压或输入保护时按主题查阅。<a href="https://artofelectronics.net/" target="_blank" rel="noopener">图书官网 ↗</a></li>
              <li><strong>进阶信号完整性：</strong>Howard Johnson &amp; Martin Graham《High Speed Digital Design: A Handbook of Black Magic》——读到 USB、SDIO 和 LCD 的阻抗、串扰与端接时再用。<a href="https://www.pearson.com/en-us/subject-catalog/p/high-speed-digital-design-a-handbook-of-black-magic/P200000009388/9780133957242" target="_blank" rel="noopener">Pearson ↗</a></li>
            </ul>
          `,
        },
      ],
      references: [],
    },
  ],
};
