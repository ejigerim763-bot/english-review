/* 老师发的复习资料：词汇复习 30 题（Part II）、拼写练习 20 题（Part IV）、选词填空 3 篇（Part V）。
 * 答案按讲义的答案；讲义答案和句意 / 原文对不上的地方改正了，fix 里写明原来给的是什么、为什么改。
 * words：三份资料里作为答案出现的词（单词库的键），抽卡时优先出现，也能单独选出来背。
 */
window.REVIEW = {
  vocab: [
    {q: "It was pure ______ that we ran into each other at the airport; we had not planned to meet at all.", o: ["coincidence", "betrayal", "console", "therapy"], a: 0, z: "巧合"},
    {q: "Friends tried to ______ her after she lost her beloved pet, yet nothing could ease her sorrow immediately.", o: ["interior", "console", "trace", "grieve"], a: 1, z: "安慰"},
    {q: "Many people turn to talk ______ when they struggle with long-term emotional stress.", o: ["therapy", "monologue", "companionship", "transience"], a: 0, z: "治疗，疗法（talk therapy 谈话疗法）"},
    {q: "The joy of summer youth can be ______, gone before you fully realise its beauty.", o: ["subconscious", "empathetic", "fictional", "fleeting"], a: 3, z: "短暂的，转瞬即逝的"},
    {q: "Deep ______ from a close friend hurt her far more than any open argument.", o: ["universality", "betrayal", "symptom", "memoir"], a: 1, z: "背叛"},
    {q: "Reading good literature offers valuable ______ into human nature and hidden feelings.", o: ["transience", "symptom", "abbreviation", "insight"], a: 3, z: "洞察，深刻见解（insight into 对…的洞察）"},
    {q: "You have a full set of cooking tools ______ in the shared community kitchen.", o: ["far removed from", "in season", "at your disposal", "down the road"], a: 2, z: "供你随意使用（at one's disposal）"},
    {q: "In the character's long ______, he talks alone for pages, revealing his inner conflicts.", o: ["therapy", "coincidence", "monologue", "engagement"], a: 2, z: "独白"},
    {q: "______, the more you chase happiness, the harder it seems to grasp it.", o: ["Paradoxically", "Eligibly", "Subconsciously", "Worrisomely"], a: 0, z: "看似矛盾的是"},
    {q: "The painter focused on the ______ world of the building rather than its appearance.", o: ["interior", "mainstream", "transient", "prevalent"], a: 0, z: "内部的"},
    {q: "Some fears come from our ______ mind instead of conscious logical thought.", o: ["empathetic", "fictional", "subconscious", "fuzzy"], a: 2, z: "潜意识的"},
    {q: "To be ______, you need to truly understand other people's pain and struggles.", o: ["fascinating", "empathetic", "worrisome", "eligible"], a: 1, z: "有同理心的"},
    {q: "Sleep loss and low energy can be a ______ of heavy mental pressure.", o: ["coincidence", "stretch", "symptom", "memoir"], a: 2, z: "症状（课文 mild symptoms 轻微症状）"},
    {q: "The company plans to ______ its old plastic packaging and switch to eco-friendly alternatives within two years.", o: ["phase out", "tap into", "cut corners", "lend itself to"], a: 0, z: "逐步淘汰"},
    {q: "She continued to ______ for her father many years after his death.", o: ["trace", "accelerate", "grieve", "illuminate"], a: 2, z: "悲伤，哀悼（grieve for 为…悲伤）"},
    {q: "This ______ novel draws readers into a completely imagined world with no real-world events.", o: ["artificial", "magnetic", "transient", "fictional"], a: 3, z: "虚构的"},
    {q: "Many job-seekers send resumes ______ they will receive an interview invitation.", o: ["in the hope that", "to the point", "through word of mouth", "by cutting corners"], a: 0, z: "希望…，抱着…的希望"},
    {q: "Over my career I have had ______ of difficult challenges and joyful achievements.", o: ["speed up", "stick around", "my fair share", "keep up with"], a: 2, z: "应有的一份；相当多的（one's fair share of）"},
    {q: "We need to ______ production to satisfy rising market demand.", o: ["tap into", "speed up", "phase out", "stick around"], a: 1, z: "加快"},
    {q: "News about the small café spread ______, and soon it was fully booked every weekend.", o: ["in short supply", "through word of mouth", "in the making", "for the most part"], a: 1, z: "通过口口相传"},
    {q: "______, old-generation cooking techniques still influence modern home kitchens.", o: ["To this day", "In the making", "Down the road", "In short supply"], a: 0, z: "直到今天"},
    {q: "Guests raised glasses to ______ the newly-married couple at the wedding dinner.", o: ["scrap", "peruse", "conserve", "toast"], a: 3, z: "举杯祝酒（toast 作动词）"},
    {q: "As a social ______, he spends years studying the history of local food customs.", o: ["expat", "narrator", "bibliotherapist", "historian"], a: 3, z: "历史学家"},
    {q: "Her ______ helped her survive the hard years with very limited resources.", o: ["confession", "prediction", "crunch", "sustenance"], a: 3, z: "（赖以生存的）食物，支撑", fix: "讲义答案是 B（prediction），放进句子说不通；按句意应选 D sustenance。"},
    {q: "The novel describes the hardships of European ______ settling in North America.", o: ["globalization", "cuisine", "immigration", "elegance"], a: 2, z: "移民（入境）"},
    {q: "Cultural exchange and trade further pushed forward economic ______.", o: ["convention", "resourcefulness", "globalization", "immigration"], a: 2, z: "全球化"},
    {q: "This folk custom is believed to ______ from mountain villages hundreds of years ago.", o: ["conserve", "scrap", "originate", "peruse"], a: 2, z: "起源（originate from 起源于）"},
    {q: "Local residents try their best to ______ ancient buildings from modern destruction.", o: ["scrap", "conserve", "grill", "dispose"], a: 1, z: "保护，保存"},
    {q: "Cutting down ______ sugar intake will lower the risk of health problems.", o: ["organic", "dainty", "moist", "excess"], a: 3, z: "过量的（这里 excess 作形容词）"},
    {q: "High staff ______ means many new workers keep leaving this company within one year.", o: ["loyalty", "elegance", "cuisine", "turnover"], a: 3, z: "人员流动率（staff turnover）", fix: "讲义答案是 C（cuisine），放进句子说不通；按句意应选 D turnover。"}
  ],

  /* 拼写：s 里的 ___ 是空，w 是答案（首字母已给），alt 是也算对的写法 */
  spell: [
    {s: "The government has decided to tighten the ___ policy.", w: "immigration", zh: "移民"},
    {s: "The test revealed an ___ of alcohol in the driver's blood.", w: "excess", zh: "过量"},
    {s: "They have chosen him to represent their city at the ___.", w: "convention", alt: ["conference"], zh: "大会", fix: "讲义答案写的是 convention / conference，两个都算对。"},
    {s: "Jack is intelligent, but he lacks ___.", w: "motivation", zh: "动力"},
    {s: "I have battled with my ___ over whether I should actually send this letter.", w: "conscience", zh: "良知"},
    {s: "In the dining room, the decoration creates an atmosphere of ___.", w: "elegance", zh: "优雅"},
    {s: "Heavy drinking can cause ___ damage to the brain.", w: "permanent", zh: "永久的"},
    {s: "Chinese ___ is an art, which grew out of a highly developed civilization.", w: "cuisine", zh: "菜肴"},
    {s: "I was deeply impressed by his ___ to his brother.", w: "loyalty", zh: "忠诚"},
    {s: "I asked her to repeat ___ the words that Bobby had used.", w: "specifically", zh: "具体地"},
    {s: "Energy is being wasted by using ___ lighting when daylight is adequate.", w: "artificial", zh: "人造的"},
    {s: "The ___ result of global warming will be a rise in sea levels.", w: "probable", zh: "可能的"},
    {s: "___ can lead to heart disorders and other health problems.", w: "Obesity", zh: "肥胖"},
    {s: "More than 2 million ducks ___ to the lake each fall.", w: "migrate", zh: "迁徙"},
    {s: "He was unwilling to make a ___ about which books would sell well in the coming year.", w: "prediction", zh: "预言"},
    {s: "A small pass was ___ by orange lamps concealed in the flower beds.", w: "illuminated", zh: "照亮"},
    {s: "The guests at the country club always enjoy its ___ atmosphere.", w: "intimate", zh: "温馨的"},
    {s: "He spent his free time in ___ reading and walking in the hills.", w: "solitude", zh: "独处"},
    {s: "Her enthusiasm for knitting was by now fast ___.", w: "diminishing", alt: ["diminish"], zh: "减弱", fix: "讲义答案写的是 diminish；was by now fast ___ 是过去进行时，应填 diminishing。两种写法这里都算对。"},
    {s: "She couldn't take her eyes away from the ___ charming portrait.", w: "exquisitely", zh: "精美地"}
  ],

  /* 选词填空：text 里的 [1]…[10] 是空，bank 是 15 个备选词（顺序同讲义，按 A–O 编号），key 是答案 */
  cloze: [
    {
      title: "Passage 1", a: "u7b",
      bank: ["allow", "along", "advantage", "campaign", "thrived", "abundance", "raw", "incorporate", "overtake", "since", "surplus", "tasty", "through", "until", "lend"],
      key: ["thrived", "advantage", "along", "abundance", "lend", "raw", "until", "surplus", "incorporate", "campaign"],
      text: "Even as they've become endangered in the wild, Atlantic salmon have however [1] in open-ocean net pens, giving me a/an [2] in the fish-farming business. Tuna and cod, by contrast, have been successfully farmed only recently and with difficulty. As a result, I've become the second-most-popular seafood in the United States, with 70 percent of the salmon that Americans eat coming from the farms [3] sheltered coasts.\nThat easy, relatively inexpensive [4] is a blessing for diners and cooks. My fattiness makes me moist even if you overcook me — that's why you see me at restaurants, weddings, and your neighbor's dinner party. Few fish [5] themselves to such a variety of ways of cooking: I can be eaten smoked, roasted and grilled. And of course, I'm excellent [6].\nOn that last point, an unusual fish story: The Japanese considered eating raw salmon to be unacceptable [7] the 1990s. That's when Norwegians, trying to find a way to sell their [8] of farmed salmon, persuaded Japanese consumers to [9] my raw flesh into their sushi-eating customs. That's right: Your salmon-avocado roll is in fact the product of a smart marketing [10] of Scandinavia."
    },
    {
      title: "Passage 2", a: "u7a", note: "这是 Let there be dark 的原文片段（讲义里这篇只有摘要）。",
      bank: ["abundance", "closeness", "collapse", "declined", "disorders", "eventual", "evolved", "developing", "migrate", "multiply", "whether", "probable", "rhythm", "spells", "no matter"],
      key: ["evolved", "rhythm", "closeness", "spells", "probable", "developing", "disorders", "whether", "migrate", "collapse"],
      fix: {4: "讲义答案写的是 multiply；原文是 “spells trouble for all”（spell trouble 预示麻烦）。主语 darkness 是单数，multiply 不加 s 也不合语法。"},
      text: "All life [1] to the steady [2] of bright days and dark nights. Today, though, when we feel the [3] of nightfall, we reach quickly for a light switch. And too little darkness, meaning too much artificial light at night, [4] trouble for all.\nAlready the World Health Organization identified working the night shift as a [5] cause of cancer and the American Medical Association has voiced its support for \"light pollution reduction efforts at both the national and state levels.\" Our bodies need darkness to produce the hormone melatonin, which keeps certain cancers from [6], and our bodies need darkness for sleep. Sleep [7] have been linked to diabetes, obesity, heart disease and depression, and recent research suggests one main cause of \"short sleep\" is \"long light.\" [8] we work at night or simply take our smartphones to bed, there isn't a place for this much artificial light in our lives.\nThe rest of the world depends on darkness as well, including certain species of birds, insects, and fish. Some examples are well known — the 400 species of birds that [9] at night in North America, the sea turtles that come on shore to lay their eggs — and some are not, such as the bats that save American farmers billions in pest control. Light pollution is like the bulldozer of the night, wrecking habitat and disrupting ecosystems which are several billion years in the making. Simply put, without darkness, Earth's ecosystems would [10]."
    },
    {
      title: "Passage 3", a: "u6b",
      bank: ["borrow", "consumption", "fuel", "gradually", "grave", "harvest", "land", "majority", "melt", "profound", "reputation", "security", "sustenance", "threats", "unusual"],
      key: ["reputation", "security", "threats", "fuel", "melt", "sustenance", "land", "profound", "consumption", "grave"],
      text: "My generation, I know, has the [1] of sticking earbuds in our ears and not caring about what might happen in 10 years, or even next week. But we do care about a lot of things, including what we eat. Food is something real. Living on the land that has grown my food gives me a sense of [2] which I feel lucky to have.\nFeeling safe isn't so easy for people my age, who face horrible [3] like global warming, overpopulation, and chemical abuse. But even as the world runs out of [4] and the ice caps [5], I will know the real sources of my [6]. My college education may or may not [7] me a good job down the road, but my farm education will definitely have a [8] and far-reaching influence on me. The choices I make now about my food will influence the rest of my life. If a lot of us felt this way and started thinking carefully about our [9] habits just one meal at a time, we could affect the future of our planet. No matter how [10] the predictions I hear about the future, for my peers and me, that's a fact that gives me hope."
    }
  ],

  words: ["coincidence", "console", "therapy", "fleeting", "betrayal", "insight", "monologue", "paradoxically", "interior", "subconscious",
    "empathetic", "mild symptoms", "grieving", "fictional", "toasted", "historians", "sustenance", "immigration", "globalization", "originated",
    "conserve", "excess", "turnover", "conventions", "motivation", "conscience", "elegance", "permanent", "cuisine", "loyalty", "specifically",
    "artificial", "probable", "obesity", "migrate", "predictions", "illuminated", "intimate", "diminishing", "solitude", "exquisitely",
    "thrived", "abundance", "surplus", "incorporate", "rhythm", "melt", "profound", "grave"]
};
