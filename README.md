# 划重点：英语 Quiz 复习

一个静态网页，用来复习 English Readings Units 5–8 讲义，手机和电脑都能用。不需要后端，也不需要构建；双击 `index.html` 就能打开，也可以直接部署到 GitHub Pages。

界面是黑白两色的液态玻璃，只有“划重点”的地方用荧光黄：加粗词、选中的选项和进度。

## 功能

**右上角倒计时**：显示离 Quiz 还剩多久（默认 2026 年 12 月 16 日 08:00），精确到秒，点一下可以改日期和开考时间。

**首页**只有三个入口：抽卡复习、文章精读、题型训练。底部是液态玻璃标签栏。

**抽卡复习**：点进来就直接开始一组。

- 卡片包括讲义里的 260 个加粗词和 50 个重点句（从 Unit 5–8 的课文中挑选）。
- 卡片一出现就自动读出单词。正面显示美式音标，背面是释义、原文例句、搭配和词族。
- 点一下卡片翻到背面，再点一下翻回正面。
- 左滑或点“不认识”，右滑或点“认识”，中间是“模糊”。
- 右上角可以关掉自动朗读、打开单词库，或者调整范围（单元、篇目、只看词或句、正面显示中文还是英文、每组张数）。

**记忆算法**：参考 Anki（SM-2）和墨墨背单词、不背单词一类软件的做法。

- 本轮里点“不认识”，这张卡隔 3–5 张再出现；点“模糊”，隔 5–8 张再出现。绝不连着出现，直到点“认识”。
- 点“认识”，单词库里这个词就打勾。
- 这一轮里错过的词，第二天一定会再复习一次。
- 一眼就认识的新词，隔一天复习。
- 之后复习间隔按“难度系数”增长：1 天、2 天，再往后约乘以 2.5。
- 复习时答错，就取消打勾、系数下降、间隔重新开始。
- 每天从已学会的词里随机抽几个来考（每天最多 10 个），答错的重新学。
- 每一轮的顺序：上次没学完的，然后今天到期的复习，再是新词，抽查的词穿插在新词中间。
- 离考试近时，每个已学会的词的下次复习都不会晚于考前一天，考前能把学过的词全部过一遍。

**单词库**：从抽卡页右上角或“我的”进入。

- **顶部**：已学会多少个，以及今天新打勾、今天待复习、明天要复习、还没学的数量。
- **每天的记录**：最近 21 天每天学会的词数用方格表示，越黄越多；点一个方格，只看那天学会了哪些词。
- **列表**：每个词前面的圆圈表示状态：空圈是没学，带黄点是学习中，黄底打勾是已学会。点圆圈可以手动打勾或取消。
- **修改**：点单词可以修改释义、词性、搭配和提示，也可以选择不背这个词、恢复原释义或清空学习记录。
- **添加**：右上角的加号可以添加自己的单词和例句，加进来的词也会出现在抽卡里。

**文章精读**：先选一篇课文，一屏只显示一段，左右滑动或用方向键翻页。

- 黄色高亮是加粗词，点一下会自动发音，并显示音标、释义、考点和原句。
- 点线标出的是短语，灰底是重点句，点黑色星号看翻译和结构。
- 点任意普通单词也会发音，还可以加入生词本。
- 耳机按钮逐句朗读本段：正在读的句子保持清晰，其余变淡。翻译按钮打开段落大意。

**题型训练**：进去后是 6 个子专题。

| 部分 | 分值 | 网站里怎么练 |
| --- | --- | --- |
| Part I 复合式听写 | 10% | 听课文段落填空，或听一句写一句；可以逐句重听、调语速 |
| Part II 词汇与结构 | 15% | 原句挖空，四选一，干扰项与正确答案词性和词形相同 |
| Part III 翻译 | 10% | 给中文写英文，提交后对照原句和结构要点 |
| Part IV 句子填空 | 10% | 给首字母和中文，拼出完整单词 |
| Part V 选词填空 | 10% | 15 个词选 10 个，不变形，出自课文原段落 |
| Part VI 阅读理解 | 5% | 30 道课文细节选择题，附带解析 |

做错的题会自动进入错题本，Part II 和 Part IV 的错题可以单独重练。写作（Part VII）不在本站练习范围内。

**我的**：掌握进度、错题、收藏与生词本，以及以下设置：
- 外观
- 抽卡自动朗读
- 语速
- 离线朗读
- 同步进度

## 读音

- **单词**：先播放有道词典的美式真人发音（在线获取，不随网站分发）。没网或取不到时，改用网站内置的朗读，最后才用系统语音。
- **重音随词性变化的词**：console（动词，重音在后）直接用内置朗读，避免读成名词。
- **音标**：来自 CMU 发音词典（美式），词典里没有的用 eSpeak NG 生成，个别词人工校对。音标写法和国内词典一致，例如 /əˈbʌndəns/。
- **句子和段落**：用开源模型 Kokoro-82M 预先合成（`assets/audio`，共 659 段，约 14 MB），用普通音频播放，所以 iPhone 打开静音键也能听到。
- **iPhone 自动朗读**：第一次触摸屏幕时，网站会用一段静音解锁播放器，之后抽卡自动朗读才不会被浏览器拦下。

## 用法

- **本地打开**：直接用浏览器打开 `index.html`。
- **GitHub Pages**：仓库 Settings → Pages → Source 选 “Deploy from a branch”，分支选 `main`，目录选 `/ (root)`。
- **手机**：用 Safari 或 Chrome 打开网址，再“添加到主屏幕”，用起来就像一个 App。

## 需要知道的事

- **学习进度只保存在当前浏览器的 localStorage 里**，不会上传。想在手机和电脑之间同步，可以在“我的 → 设置 → 同步进度”里复制，到另一台设备上粘贴。
- **听写没有视听说的真题音频**，用的是课文朗读来练“听音拼写”。如果有教材的官方课文录音，可以替换 `assets/audio` 里对应的文件。
- **题目范围**：考试说明里 Part I、III、V 写的是 Book II Unit 5–7，所以这几部分默认只出 Unit 5–7，Unit 8 可以手动勾选。Part II 和 Part IV 中考 Book I 的那部分题，讲义里没有对应词表，网站只覆盖了讲义中的词。
- **Unit 7 第一篇**：讲义里只有摘要，所以只有一页。
- **更新后**：手机上第一次打开可能还是旧版本（离线缓存），刷新一次就是新的。

## 文件结构

```
index.html                 页面骨架
sw.js                      离线缓存（音频按 Range 返回，Safari 才能播放）
assets/css/style.css       全部样式：黑白液态玻璃、弹簧动效、浅色/深色、手机/电脑
assets/fonts/              Geist、Newsreader、HZD Display（得意黑子集，只含“划重点”），附授权文件
assets/audio/              预生成的朗读，文件名是文本的 FNV-1a 哈希
assets/js/core.js          状态存储、分词、朗读播放器、词条弹层、倒计时
assets/js/main.js          路由、页面转场、标签栏透镜、玻璃折射、离线注册
assets/js/home.js          首页三个入口
assets/js/srs.js           记忆算法、单词库数据（修改、自定义词、每日记录）
assets/js/cards.js         抽卡复习
assets/js/words.js         单词库
assets/js/reader.js        文章精读
assets/js/drills.js        六个题型
assets/js/me.js            我的
assets/js/data/articles.js 讲义正文（由 tools/build_articles.py 从 .docx 生成）
assets/js/data/vocab.js    加粗词释义、搭配、词族和易错点
assets/js/data/study.js    重点句、短语、段落大意、阅读题
assets/js/data/pron.js     加粗词音标
assets/js/data/audio.js    已生成朗读的清单
assets/js/data/icons.js    Phosphor 图标路径
```

## 重新生成数据

更换讲义后重新生成正文（需要 pandoc）：

```bash
python3 tools/build_articles.py path/to/English_Readings.docx
```

重新生成朗读：
1. 在浏览器里打开网站，从控制台把要朗读的文字导出到 `texts.json`（段落句子、重点句、加粗词、短语）。
2. 从 HuggingFace 的 `onnx-community/Kokoro-82M-v1.0-ONNX` 下载 `onnx/model.onnx` 和声音文件，打包成 `voices.npz`。
3. 运行：

```bash
python3 tools/build_audio.py texts.json path/to/model_dir
```

重新生成音标：从网站导出加粗词清单到 `words.json`，再运行（需要 `pip install cmudict phonemizer espeakng-loader`）：

```bash
python3 tools/build_pron.py words.json
```

更新标志字体（得意黑，需要 `pip install fonttools brotli`）：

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
- 音标：CMU Pronouncing Dictionary（BSD）、eSpeak NG（GPL-3.0，仅在生成数据时使用）
