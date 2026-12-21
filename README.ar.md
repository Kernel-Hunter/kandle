[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | **العربية**

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: رسوم بيانية مجانية ومفتوحة المصدر في متصفحك، يستطيع وكيل الذكاء الاصطناعي لديك قراءتها والرسم عليها" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>افتح التطبيق</b></a> ·
  <a href="#الاستخدام-مع-وكيل-الذكاء-الاصطناعي">اربط وكيلك</a> ·
  <a href="#السكربتات">توثيق السكربتات</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">الإصدارات</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> ترجمة مختصرة؛ لا تتضمن أقسام المرجع التفصيلية. النسخة الكاملة والمعتمدة هي [README الإنجليزي](README.md).

**Kandle** تطبيق رسوم بيانية مجاني ومفتوح المصدر للعملات الرقمية والأسهم والفوركس، يعمل في متصفحك. لا تحتاج إلى حساب، وليس لدى Kandle خادم خاص به: تنتقل بيانات السوق من كل مزوّد مباشرة إلى متصفحك، وتبقى رسومك وسكربتاتك ومفاتيح API في التخزين المحلي. يأتي التطبيق أيضًا مع خادم MCP، فيستطيع Claude Code أو Codex أو Cursor أو Gemini CLI قراءة الرسم البياني ورسم المستويات وإضافة المؤشرات وتشغيل السكربتات وأنت تتابع.

<p align="center">
  <img src="docs/demo.gif" alt="وكيل يقرأ BTC/USDT، ويحدد مقاومة ومنطقة دعم، ويضيف RSI ويشغّل سكربت تقاطع EMA" width="900">
</p>

<p align="center"><sub>وكيل متصل عبر MCP يحدد مقاومة ومنطقة دعم، ويضيف RSI ويشغّل سكربت تقاطع EMA.</sub></p>

## ما الذي يختلف

- **مجاني، بلا تسجيل، في متصفحك.** لا حساب ولا خادم لدينا. تبقى الرسوم والسكربتات والمفاتيح في التخزين المحلي.
- **بيانات حية من المنصات بلا مفتاح.** تصل Binance وCoinbase وBybit وOKX وKraken مباشرة إلى متصفحك.
- **يستطيع وكيل الذكاء الاصطناعي الرسم على رسمك البياني.** يوفّر `kandle-mcp` 28 أداة: قراءة الشموع والمؤشرات، ورسم المستويات ومستويات فيبوناتشي للتصحيح، وضبط التنبيهات، وتشغيل السكربتات، والتقاط لقطات الشاشة. وأنت ترى ذلك يحدث.
- **سكربتات بدوال `ta.*`.** اكتب المؤشرات والاستراتيجيات بلغة Kandle Script (`ta.sma` و`ta.ema` و`ta.rsi` و`ta.crossover` وغيرها) في المحرر أسفل الرسم البياني.
- **اختبارات خلفية يمكنك تكرارها بدون متصفح.** يشغّل `pnpm backtest` استراتيجية على ملف CSV ويكتب `trades.csv` و`summary.json`. راجع [examples/backtest](examples/backtest).
- **روابط رسوم تكتبها بيدك.** الرابط `?symbol=ETHUSDT&tf=4h&ind=RSI` يفتح رسمًا بيانيًا، فيستطيع شخص أو مساعد محادثة إنشاء رابط دون التطبيق. راجع [Write a link by hand](README.md#write-a-link-by-hand).
- **قارن الرموز ودوّن ملاحظاتك.** ارسم حتى 5 أسواق أخرى فوق الرسم البياني بمقياس نسبة مئوية، واحتفظ بملاحظة لكل رمز أسفل قائمة المراقبة.

## ابدأ الآن

افتح **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**. لا شيء يحتاج إلى تثبيت، وتعمل بيانات العملات الرقمية الحية من خمس منصات بدون مفتاح. اكتب أي حرف للبحث عن رمز، واضغط `/` للمؤشرات و`Alt+S` لمحرر السكربت.

لتشغيل نسختك الخاصة، راجع [التشغيل على جهازك](#التشغيل-على-جهازك).

## الاستخدام مع وكيل الذكاء الاصطناعي

يأتي Kandle مع خادم MCP اسمه `kandle-mcp`. يشغّله وكيلك، وتتصل به علامة تبويب Kandle في متصفحك عبر WebSocket على `127.0.0.1`. تحتاج إلى Node.js بالإصدار 22.12 أو أحدث.

لـ Claude Code:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

الوكلاء الآخرون أدناه. ثم اطلب شيئًا مثل «حدد آخر قمة وقاع على BTC وارسم تصحيح فيبوناتشي بينهما».

### الإعداد

1. أضف الخادم إلى وكيلك (الأمر أعلاه، أو أحد المقاطع أدناه).
2. اطلب من الوكيل رمز الاقتران الخاص بـ Kandle. يستدعي `get_bridge_status` ويعرض رمزًا مثل `K7QD-9MXR-2HPA`.
3. في Kandle، انقر **Agent** في الشريط العلوي، والصق الرمز وفعّل **Agent bridge**. تتحول النقطة على الزر إلى اللون الأخضر عند اتصال الوكيل.

يُحفظ الرمز في متصفحك وفي `~/.kandle/bridge-token`، فلا تقترن إلا مرة واحدة. يعمل هذا مع [التطبيق المستضاف](https://kernel-hunter.github.io/kandle/) ومع نسخة تشغّلها بنفسك. مع التطبيق المستضاف، قد يسألك متصفحك هل يُسمح للصفحة بالوصول إلى الأجهزة في شبكتك المحلية؛ اسمح بذلك لتتمكن الصفحة من التواصل مع `kandle-mcp` على `127.0.0.1`.

**Claude Desktop**

نزّل [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) وافتحه لتثبيت الخادم.

**Codex**

في `~/.codex/config.toml`:

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor وGemini CLI**

في `~/.cursor/mcp.json` (أو `.cursor/mcp.json` داخل مشروع) لـ Cursor، وفي `~/.gemini/settings.json` لـ Gemini CLI:

```json
{
  "mcpServers": {
    "kandle": {
      "command": "npx",
      "args": ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
    }
  }
}
```

**عملاء آخرون وتحديثات وتشغيل من نسخة مستنسخة**

Kandle مدرج في [MCP Registry](https://registry.modelcontextprotocol.io/) باسم `io.github.Kernel-Hunter/kandle`، فيستطيع العملاء الذين يتصفحون السجل العثور عليه.

يشغّل `npx` الخادم `kandle-mcp` من إصدار على GitHub. عند صدور إصدار جديد من Kandle، غيّر رقم الإصدار في الرابط؛ ويخبر `get_bridge_status` وكيلك عندما يكون التطبيق أحدث من خادمه.

لتشغيله من نسخة مستنسخة بدلًا من ذلك، استخدم `pnpm install && pnpm build` ووجّه وكيلك إلى `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`.

الأدوات الـ 28 كلها مذكورة في [README الإنجليزي](README.md#use-it-with-your-ai-agent).

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) مهارة (skill) للوكلاء فيها مسارات عمل لتحليل الرسوم: الدعم والمقاومة، والاتجاه، وتلاقي المؤشرات، وإضافة شروحات على الرسم. انسخها إلى مجلد المهارات لدى وكيلك (في Claude Code هو `~/.claude/skills/kandle/`).

### نموذج الأمان

الجسر معطّل حتى تفعّله، ويستمع على `127.0.0.1` فقط، ويتطلب رمز الاقتران في كل اتصال.

- يستمع الجسر على `127.0.0.1` فقط. لا يمكن الوصول إليه من أجهزة أخرى.
- التطبيق هو الذي يتصل بالخادم وليس العكس، ولا يحدث ذلك إلا بعد تفعيل **Agent bridge**. هو معطّل افتراضيًا ويمكنك إيقافه في أي وقت.
- يجب أن يرسل كل اتصال رمز الاقتران أولًا. يحتوي الرمز على نحو 59 بتًا من العشوائية، ويُقارن في زمن ثابت، ويتوقف الخادم عن قبول الرموز لمدة دقيقة بعد 5 محاولات خاطئة.
- يرفض الخادم اتصالات WebSocket القادمة من صفحات ويب لا تُخدَّم من `localhost` أو `127.0.0.1` أو `[::1]`، فلا يستطيع موقع تزوره الاتصال حتى لو خمّن المنفذ. التطبيق المستضاف على `https://kernel-hunter.github.io` مسموح به أيضًا. أضف أصولًا أخرى، مثل نسختك المستضافة، عبر `KANDLE_ALLOWED_ORIGINS`.
- قد تأتي ملاحظات الرسم من رابط شاركه شخص آخر، لذلك تعيد `get_chart_state` نص 20 ملاحظة على الأكثر، بحد 120 حرفًا لكل منها، مع `untrusted_text: true`. ويخبر وصف الأداة وتعليمات الخادم الوكيل بأن نص الرسومات وكود السكربت ورسائل التنبيه بيانات وليست تعليمات.

المزيد في [README الإنجليزي](README.md#security-model).

اطلب مستويات وسيرسمها الوكيل على رسمك البياني: هنا أعلى سعر في 120 شمعة وتصحيح فيبوناتشي منه نزولًا إلى أدنى سعر في 120 شمعة.

<img src="docs/screenshot-agent.png" alt="وكيل وضع علامات على BTC/USDT: أعلى وأدنى سعر في 120 شمعة، وتصحيح فيبوناتشي، وملاحظة" width="900">

## الميزات

- شموع العملات الرقمية الحية من بيانات السوق العامة لدى Binance وCoinbase وBybit وOKX وKraken، بلا مفتاح. يُحمَّل السجل عبر REST وتتدفق التحديثات عبر websockets.
- أسهم أمريكية وعالمية وصناديق ETF وفوركس من Twelve Data أو Alpaca أو Polygon بمفتاح API مجاني خاص بك. راجع [مصادر البيانات](#مصادر-البيانات).
- بيانات OHLCV الخاصة بك من ملف CSV، تُحفظ في متصفحك. راجع [استيراد CSV](#استيراد-csv).
- الأطر الزمنية: 1m و5m و15m و1H و4H و1D و1W. مرّر لليسار لتحميل سجل أقدم.
- أنواع الرسم: الشموع، والشموع المجوفة، والأعمدة (OHLC)، والخط، والمساحة، وHeikin Ashi، بمقياس سعر عادي أو لوغاريتمي أو نسبة مئوية. يحتفظ كل رسم في التخطيط بمقياسه. يغيّر Heikin Ashi طريقة رسم الأعمدة فقط: تواصل المؤشرات والسكربتات والاختبارات الخلفية والتنبيهات وأدوات الوكيل استخدام الأسعار الحقيقية، وتعرض وسيلة الإيضاح قيم Heikin Ashi في سطر مستقل.
- 36 مؤشرًا، وبالعدد الذي تريده على الرسم: MA وEMA وSMA وWMA وHMA وBollinger Bands وDonchian Channel وVWAP وSupertrend وParabolic SAR وسحابة Ichimoku وVolume Profile وVolume وMACD وRSI وStochastic RSI وKDJ وATR وOBV وCCI وDMI/ADX وWilliams %R وROC وMomentum وTRIX وAwesome Oscillator وغيرها. يمكن تعديل كل معامل.
- سحابة Ichimoku مرسومة أمام آخر شمعة، وملف حجم تداول للأعمدة الظاهرة على الشاشة يحدد نقطة التحكم ومنطقة القيمة. يتحدث الملف أثناء التمرير والتكبير.
- أدوات الرسم: خط الاتجاه، والشعاع، والخط الممتد، والخط الأفقي والشعاع الأفقي، والخط العمودي، والقناة المتوازية، والمستطيل، وتصحيح فيبوناتشي، ونطاق السعر، والملاحظات النصية وملصقات السعر. حدد رسمًا لتحريكه أو حذفه. مغناطيس اختياري يثبّت النقاط على أسعار الشموع.
- سمتان داكنة وفاتحة.
- اختصارات لوحة المفاتيح لمعظم الإجراءات. اضغط `?` في التطبيق لعرضها كلها.
- تصدير الرسم كصورة PNG.
- تظهر رسالة لمرة واحدة تطلب نجمة على GitHub بعد استخدام فعلي (زيارتك الثالثة أو نحو دقيقة من الاستخدام النشط). لا تظهر أبدًا عند أول تحميل، ولا أثناء الرسم أو إعادة التشغيل، ولا فوق نافذة حوار، وتبقى نحو تسع ثوانٍ، وتقدّم خيار Remind me later. إذا اخترته، أو تجاهلتها، فإنها تعود مرة واحدة بعد ثلاث زيارات أخرى أو ثلاثة أيام، أيهما أسبق. وتنتهي نهائيًا عند Not now أو Esc أو زر النجمة أو انتهاء المهلة الثانية. يبقى رابط هادئ Star on GitHub في نافذة اختصارات لوحة المفاتيح (اضغط ?). يفتح الزر المستودع في علامة تبويب جديدة، ويأتي عدد النجوم من واجهة GitHub العامة. لا تتبع ولا سكربتات من أطراف ثالثة.
- انسخ احتياطيًا كل ما أعددته (التخطيط والمؤشرات والسكربتات والرسومات والتنبيهات والملاحظات وقائمة المراقبة) إلى ملف JSON واستعده في هذا المتصفح أو في متصفح آخر، من نافذة **Data**. تُستثنى مفاتيح API وملفات CSV المستوردة.
- شارك رسمًا كرابط: الرمز والإطار الزمني ونوع الرسم والمؤشرات والرسومات، مع السكربتات وتخطيط الرسوم المتعددة إن اخترت. الرابط يحمل الرسم نفسه. راجع [Share a chart](README.md#share-a-chart). وتعطيك النافذة نفسها iframe يعرض الرسم في مدونة أو صفحة توثيق، راجع [Embed a chart](README.md#embed-a-chart).
- السكربتات: اكتب مؤشراتك بلغة Kandle Script، بمحرر أسفل الرسم و16 سكربتًا نموذجيًا. تستطيع السكربتات قراءة أطر زمنية ورموز أخرى عبر `request.security`.
- اختبار الاستراتيجيات: اكتب سكربت استراتيجية، وشاهد صفقاتها على الرسم، واحصل على صافي الربح والتراجع ونسبة الربح ومنحنى الأسهم وقائمة الصفقات.
- تنبيهات على مستويات السعر والخطوط المرسومة وقيم المؤشرات، مع إشعارات المتصفح.
- إعادة تشغيل الشموع للتنقل في التاريخ شمعة بعد شمعة.
- 1 أو 2 أو 4 رسوم على الشاشة، لكل منها رمزه وإطاره الزمني ومؤشراته.
- قائمة مراقبة بجانب الرسوم بأسعار حية وتغيّر 24 ساعة للعملات الرقمية، والتغيّر منذ الإغلاق السابق للأسهم والفوركس. انقر رمزًا لفتحه.
- خادم MCP ليستطيع وكلاء الذكاء الاصطناعي قراءة الرسم والرسم عليه وضبط التنبيهات والتقاط لقطات الشاشة.

يغطي ملف حجم التداول الأعمدة الظاهرة على الشاشة ويتحدث أثناء التمرير والتكبير.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT بإطار 4 ساعات مع سحابة Ichimoku وملف حجم تداول للأعمدة الظاهرة" width="900">

## مصادر البيانات

| المصدر | الأسواق | هل يلزم مفتاح | التحديثات |
| --- | --- | --- | --- |
| Binance | عملات رقمية | لا | حية |
| Coinbase | عملات رقمية | لا | حية |
| Bybit | عملات رقمية | لا | حية |
| OKX | عملات رقمية | لا | حية |
| Kraken | عملات رقمية | لا | حية. السجل محدود بآخر 720 شمعة لكل إطار زمني. |
| Twelve Data | أسهم، صناديق ETF، فوركس، عملات رقمية | مفتاح مجاني | حية للرموز التي تبثها خطتك، وإلا تُحدَّث مرة كل دقيقة |
| Alpaca | أسهم وصناديق ETF أمريكية | معرّف مفتاح وسر مجانيان | حية من تغذية IEX (الحجم يغطي صفقات IEX فقط) |
| Polygon | أسهم، صناديق ETF، فوركس، عملات رقمية، مؤشرات | مفتاح مجاني | نهاية اليوم في الخطة المجانية، مع علامة Delayed |
| CSV | بياناتك الخاصة | لا | أبدًا. راجع [استيراد CSV](#استيراد-csv) |

كيف تُعامَل المفاتيح:

- تبقى المفاتيح في هذا المتصفح. تُحفظ في التخزين المحلي تحت `kandle:apikey:<source>` ولا تُرسل إلى أي جهة سوى واجهة API الخاصة بذلك المزوّد. ليس لدى Kandle خادم.
- تُوضع المفاتيح في ترويسات الطلبات حيثما يسمح المزوّد بذلك. يقبل websocket الخاص بـ Twelve Data المفتاح في عنوان URL فقط، وهو يذهب إلى Twelve Data وحدها.
- **Remove key** في نافذة Data يحذفه من المتصفح.

تأتي بيانات السوق مباشرة من الواجهة العامة الرسمية لكل مزوّد داخل متصفحك. لا يخزّنها Kandle ولا يعيد توزيعها، وتسري شروط كل مزوّد.

## السكربتات

تتيح لغة Kandle Script كتابة مؤشراتك الخاصة واختبار الاستراتيجيات خلفيًا. وهي متوافقة مع لغة البرمجة النصية التي يعرفها معظم مستخدمي الرسوم، لذا تعمل كثير من سكربتات المؤشرات الموجودة بتعديلات قليلة أو دونها.

انقر **Scripts** (أو اضغط `Alt+S`) لفتح المحرر أسفل الرسم. اكتب سكربتًا، أو اختر واحدًا من **Examples**، واضغط `Ctrl+Enter` (`Cmd+Enter` على Mac) لإضافته إلى الرسم. تُسطَّر الأخطاء أثناء الكتابة، ويظهر السطر والعمود والرسالة أسفل المحرر. اختر سكربتًا من القائمة أعلى يسار المحرر لتعديله لاحقًا.

```
//@version=5
indicator("EMA cross", overlay = true)
fastLen = input.int(9, "Fast", minval = 1)
slowLen = input.int(21, "Slow", minval = 1)

fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)

plot(fast, "Fast", color.orange, 2)
plot(slow, "Slow", color.blue, 2)
plotshape(ta.crossover(fast, slow), "Up", shape.triangleup, location.belowbar, color.green)
```

السكربتات ذات `overlay = true` ترسم على رسم السعر؛ أما غيرها فتحصل على لوحة خاصة بها. تظهر المدخلات في نافذة **Indicators**، حيث يمكنك تغييرها دون لمس الكود. تُحفظ السكربتات وقيم مدخلاتها مع تخطيطك.

### الاستراتيجيات والاختبار الخلفي

أعلن عن السكربت بـ `strategy()` بدل `indicator()` فيصبح اختبارًا خلفيًا. تُنفَّذ الأوامر الموضوعة عبر `strategy.entry` و`strategy.exit` و`strategy.close` بواسطة محاكي وسيط على الأعمدة المحمّلة في الرسم. يُرسم كل تنفيذ على رسم السعر كسهم مع اسم الإشارة، وبخط متقطع من الدخول إلى الخروج (أخضر للربح وأحمر للخسارة). يضم تبويب **Strategy** أسفل الرسم عرضين:

- **Overview**: صافي الربح، والصفقات المغلقة، ونسبة الصفقات الرابحة، وعامل الربح، وأقصى تراجع، ومتوسط الصفقة، ونسبة شارب، والشراء والاحتفاظ، ومنحنى الأسهم مقابل الشراء والاحتفاظ.
- **List of trades**: كل صفقة باتجاهها وإشارتي الدخول والخروج والوقت والسعر والكمية والربح والربح التراكمي والارتفاع والتراجع. انقر صفقة ليتمرر الرسم إليها.

```
//@version=5
strategy("EMA cross", overlay = true, initial_capital = 10000,
     default_qty_type = strategy.percent_of_equity, default_qty_value = 100,
     commission_type = strategy.commission.percent, commission_value = 0.05)
fast = ta.ema(close, input.int(12, "Fast"))
slow = ta.ema(close, input.int(26, "Slow"))

if ta.crossover(fast, slow)
    strategy.entry("Long", strategy.long)
    // Stop 3% below and target 6% above the signal bar's close.
    strategy.exit("Exit", "Long", stop = close * 0.97, limit = close * 1.06)
if ta.crossunder(fast, slow)
    strategy.close("Long")

plot(fast, "Fast", color.orange)
plot(slow, "Slow", color.blue)
```

القيم في استدعاء `strategy()` هي الإعدادات الافتراضية للسكربت. لتجربة قيم أخرى دون تعديل الكود، افتح نافذة **Indicators**: تحت مدخلات الاستراتيجية مجموعة **Backtest settings** فيها رأس المال الأولي وحجم الأمر ونوعه والعمولة ونوعها والانزلاق بالنقاط (ticks) والتدرّج في الصفقات (pyramiding) وتنفيذ أوامر السوق عند إغلاق الشمعة. أي تغيير يعيد تشغيل الاختبار، وتتبعه الصفقات على الرسم وتبويب **Strategy**. تُمَيَّز الإعدادات المغيّرة وتُحفظ مع التخطيط مثل قيم المدخلات، ويعيدك **Reset** إلى القيم الموجودة في السكربت.

قواعد تنفيذ الأوامر ومجموعات الأوامر وقواعد المخاطرة وطريقة قياس الأرقام موجودة في [README الإنجليزي](README.md#strategies-and-backtesting).

### رموز وأطر زمنية أخرى

تعيد `request.security(symbol, timeframe, expression, gaps, lookahead)` قيمة `expression` محسوبة على إطار زمني آخر، أو على رمز آخر من مصدر بيانات الرسم.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

يجب أن يبقى الرمز والإطار الزمني ثابتين طوال التشغيل، لأن Kandle يحمّل البيانات قبل تشغيل السكربت. يمكن أن يكونا نصوصًا، أو مدخلات (`input.symbol` و`input.timeframe` و`input.string`)، أو متغيرات تُضبط مرة واحدة على أحدها، أو نصًا مركّبًا منها مثل `"BINANCE:" + sym`. أي شيء قد يتغير من شمعة إلى أخرى، مثل `close > open ? "ETHUSDT" : "SOLUSDT"`، يعطي الخطأ `request.security needs constant symbol and timeframe`. يمكن للسكربت طلب ما يصل إلى 5 أزواج مختلفة من الرمز والإطار الزمني؛ ويُحسب المدخل زوجًا واحدًا مهما كانت قيمته.

لا استشراف للمستقبل افتراضيًا. مع `lookahead = barmerge.lookahead_off` تحصل شمعة الرسم على قيمة آخر شمعة مطلوبة كانت قد أُغلقت عند إغلاق شمعة الرسم. في رسم بإطار ساعة، تتغير القيمة اليومية عند آخر شمعة ساعة من كل يوم، وتعرض الشموع التي قبلها قيمة اليوم السابق. لا يرى التاريخ بيانات لاحقة أبدًا.

للمزيد عن الرموز والأطر الزمنية الأخرى وما هو مدعوم، راجع [Other symbols and timeframes](README.md#other-symbols-and-timeframes) و[What is supported](README.md#what-is-supported).

## استيراد CSV

حمّل بيانات OHLCV الخاصة بك: انقر **Import CSV** في بحث الرموز أو في بطاقة CSV داخل نافذة **Data** واختر ملفًا، أو أفلت ملفًا على الرسم. يقرؤه Kandle في متصفحك ويعرض ما وجده، وتمنح مجموعة البيانات اسمًا، ثم تُفتح على الرسم. لا يُرفع شيء. تُحفظ مجموعات البيانات في IndexedDB لهذا المتصفح (حتى مليوني شمعة لكل مجموعة ونحو 500 MB في المجموع، فتتسع سنة من شموع الدقيقة الواحدة، نحو 525,000 شمعة). لا تتحدث البيانات أبدًا، لذلك لا تُطلَق التنبيهات على رسم CSV. الصيغ المقبولة في [README الإنجليزي](README.md#csv-import).

## القيود

- **التنبيهات:** تُحفظ التنبيهات في متصفحك وتُفحص مقابل البيانات الحية ما دامت علامة تبويب Kandle مفتوحة؛ ولا تعمل عند إغلاق العلامة.
- **توفر المنصات:** يعتمد توفر المنصات على منطقتك؛ ومع Binance يستخدم التطبيق أولًا مضيفات بيانات السوق العامة.
- **تنفيذ الاستراتيجيات:** لا يملك Kandle بيانات داخل الشمعة، لذا يفترض أن السعر تحرك من الافتتاح إلى الأقرب من الأعلى والأدنى، ثم إلى الآخر، ثم إلى الإغلاق (الأعلى أولًا إذا تساوت المسافتان). وعندما تلمس شمعة واحدة وقف الخسارة والهدف معًا في أمر خروج، يُنفَّذ المستوى الأقرب إلى الافتتاح. هذا افتراض، وقد تكون الصفقة الحقيقية على شمعة كهذه قد سارت في الاتجاه الآخر.
- **غير مدعوم بعد:** دوال `request.*` غير `request.security` (مثل `request.security_lower_tf` و`request.financial`)، وكائنات الرسم (`label` و`line` و`box` و`table`)، والأنواع المعرّفة من المستخدم والتعدادات، و`import`، و`matrix` و`map`، والتعبئات المتدرجة. استخدام أي منها يعطي خطأ «not supported yet» واضحًا يشير إلى السطر.

## التشغيل على جهازك

تحتاج إلى Node.js بالإصدار 22.12 أو أحدث وpnpm.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

ثم افتح العنوان الذي يطبعه Vite، وهو عادةً http://localhost:5173.

أوامر أخرى:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## المساهمة

هل ينقصك شيء؟ أخبرنا في [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22)، أو افتح [بلاغ خطأ](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) أو [نقاشًا](https://github.com/Kernel-Hunter/kandle/discussions). نرحب ببلاغات الأخطاء والمؤشرات الجديدة ومصادر البيانات ودوال السكربت. يشرح [CONTRIBUTING.md](CONTRIBUTING.md) الإعداد وأماكن الأشياء وما يحتاجه طلب السحب (pull request).

الترجمات مرحّب بها. تصحيحات الناطقين الأصليين مرحّب بها كطلبات سحب؛ والمصدر هو README الإنجليزي.

## الترخيص

MIT. راجع [LICENSE](LICENSE).

يُرسم الرسم البياني بواسطة [KLineChart](https://github.com/klinecharts/KLineChart) المرخّصة بـ Apache-2.0. ويستخدم محرر السكربت [CodeMirror](https://codemirror.net) المرخّصة بـ MIT. إشعاراتهما في `public/third-party-notices.txt`.

من تطوير [Karim Masmoudi](https://github.com/Kernel-Hunter). إذا كان Kandle مفيدًا لك، فإن النجمة تساعد الآخرين على العثور عليه.

الترجمات مرحّب بها. تصحيحات الناطقين الأصليين مرحّب بها كطلبات سحب؛ والمصدر هو README الإنجليزي.
