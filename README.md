# 划重点：英语 Quiz 复习

一个静态网页，用来复习 English Readings Units 5–8 讲义，手机和电脑都能用。不需要后端，也不需要构建；双击 `index.html` 就能打开，也可以直接部署到 GitHub Pages。

## 功能

**右上角倒计时**：显示离 Quiz 还剩多久（默认 2026 年 12 月 16 日 08:00），精确到秒，点一下可以改日期和开考时间。首页的“还有 N 天”和每日任务量都按这个日期计算。

**抽卡复习**：只包含两类卡片：

- 讲义里的 260 个加粗词。卡片背面有释义、原文例句、搭配、词族和易错点。
- 50 个重点句（从 Unit 5–8 的课文中挑选）。卡片背面有中文翻译、要记的结构，以及标出的翻译考点。

左滑表示不认识，右滑表示认识，卡片会跟着手指倾斜、变色，甩出去后下一张从牌堆里升上来。按间隔重复安排复习：忘了的卡片当天会再出现，熟的过几天再出现。可以按单元或篇目筛选，也可以只抽收藏的卡片或只抽句子。

**文章精读**：先选一篇课文，一屏只显示一段，左右滑动或用方向键翻页。

- 黄色高亮是加粗词，翻到新的一段时会依次“划”出来。点一下可以看释义和可能考的题型（Part II / IV / V）。
- 点线标出的是短语结构。
- 蓝底是重点句，点星号可以看翻译和结构解析。
- 点任意普通单词，可以发音、跳转有道词典，或加入生词本。
- 每段都能打开中文大意；“朗读本段”会逐句朗读，正在读的句子保持高亮，其余变淡。

**题型训练**：按考试说明的六个部分来练。

| 部分 | 分值 | 网站里怎么练 |
| --- | --- | --- |
| Part I 复合式听写 | 10% | 听课文段落填空，或听一句写一句；可以逐句重听、调语速 |
| Part II 词汇与结构 | 15% | 原句挖空，四选一，干扰项与正确答案词性和词形相同 |
| Part III 翻译 | 10% | 给中文写英文，提交后对照原句和结构要点 |
| Part IV 句子填空 | 10% | 给首字母和中文，拼出完整单词 |
| Part V 选词填空 | 10% | 15 个词选 10 个，不变形，出自课文原段落 |
| Part VI 阅读理解 | 5% | 30 道课文细节选择题，附带解析 |

做错的题会自动进入错题本，Part II 和 Part IV 的错题可以单独重练。写作（Part VII）不在本站练习范围内。

**我的**：学习统计、掌握进度、错题本、收藏与生词本、外观（浅色、深色或跟随系统）、朗读语速，以及“离线可用”下载。

**朗读**：全部课文句子、重点句、加粗词和短语都预先生成了英语朗读（`assets/audio`，共 659 段，约 14 MB），用普通音频播放：iPhone 打开静音键也能听到，微信等内置浏览器也能播。不在其中的普通单词用有道词典发音，再不行才用系统语音。

**离线**：网站会缓存页面和已经听过的朗读；在“我的 → 设置 → 离线可用”里点“下载”，可以一次存下全部朗读，没网也能复习。

## 用法

- **本地打开**：直接用浏览器打开 `index.html`。
- **GitHub Pages**：仓库 Settings → Pages → Source 选 “Deploy from a branch”，分支选 `main`，目录选 `/ (root)`。保存后大约一分钟，网站会出现在 `https://<用户名>.github.io/<仓库名>/`。
- **手机**：用 Safari 或 Chrome 打开网址，再“添加到主屏幕”，用起来就像一个 App。

## 需要知道的事

- **学习进度只保存在当前浏览器的 localStorage 里**，不会上传。想在手机和电脑之间同步，可以在“我的 → 设置”里复制进度码，到另一台设备上粘贴。
- **听写没有视听说的真题音频**，用的是课文朗读来练“听音拼写”。朗读由开源模型 Kokoro-82M（Apache-2.0，声音 af_heart）合成。
- **题目范围**：考试说明里 Part I、III、V 写的是 Book II Unit 5–7，讲义包含 Unit 5–8，所以这几部分默认只出 Unit 5–7，Unit 8 可以在题目页上方手动勾选。Part II 和 Part IV 中考 Book I 的那部分题，讲义里没有对应词表，所以网站只覆盖了讲义中的词。
- Unit 7 第一篇在讲义里只有摘要，所以只有一页。
- 更新网站后，手机上第一次打开可能还是旧版本（离线缓存），刷新一次就是新的。

## 文件结构

```
index.html                 页面骨架
sw.js                      离线缓存（音频按 Range 返回，Safari 才能播放）
assets/css/style.css       全部样式：极光背景、液态玻璃、弹簧动效、浅色/深色、手机/电脑
assets/fonts/              Geist、Newsreader、HZD Display（得意黑子集），附授权文件
assets/audio/              预生成的朗读，文件名是文本的 FNV-1a 哈希
assets/js/core.js          状态存储、分词、朗读播放器、词条弹层、倒计时、礼花
assets/js/main.js          路由、页面转场、导航透镜、玻璃折射、离线注册
assets/js/home.js          首页与每日计划
assets/js/cards.js         抽卡复习
assets/js/reader.js        文章精读
assets/js/drills.js        六个题型
assets/js/me.js            我的：统计、错题、收藏、设置
assets/js/data/articles.js 讲义正文（由 tools/build_articles.py 从 .docx 生成）
assets/js/data/vocab.js    加粗词释义、搭配、词族和易错点
assets/js/data/study.js    重点句、短语、段落大意、阅读题
assets/js/data/audio.js    已生成朗读的清单
assets/js/data/icons.js    Phosphor 图标路径
```

## 重新生成数据

更换讲义后重新生成正文（需要 pandoc）：

```bash
python3 tools/build_articles.py path/to/English_Readings.docx
```

重新生成朗读：先在浏览器里打开网站，在控制台导出要朗读的文字（段落句子、重点句、加粗词、短语）到 `texts.json`，再从 HuggingFace 的 `onnx-community/Kokoro-82M-v1.0-ONNX` 下载 `onnx/model.onnx` 和声音文件，打包成 `voices.npz`：

```bash
python3 tools/build_audio.py texts.json path/to/model_dir
```

界面文字改动后，重新裁剪标题字体（得意黑，需要 `pip install fonttools brotli`）：

```bash
python3 tools/build_fonts.py path/to/smiley-sans.woff2
```

更新图标（需要 `@phosphor-icons/core`）：

```bash
node tools/build_icons.js path/to/@phosphor-icons/core/assets
```

## 授权

- 字体：Geist（OFL-1.1）、Newsreader（OFL-1.1）、得意黑 Smiley Sans（OFL-1.1，裁剪后改名为 HZD Display）
- 图标：Phosphor Icons（MIT）
- 朗读：Kokoro-82M（Apache-2.0）
