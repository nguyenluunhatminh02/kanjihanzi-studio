// Chinese example sentences for published hanzi (HSK 1-3).
// Exported as a map keyed by character, consumed by seed.ts.

export interface ZhSeedSentence {
  text: string;
  reading?: string;
  meaning: string;
  language: string;
}

export const ZH_SEED_SENTENCES: Record<string, ZhSeedSentence[]> = {
  一: [
    {
      text: '我是一个学生。',
      reading: 'wǒ shì yī gè xuéshēng。',
      meaning: 'I am a student.',
      language: 'en',
    },
    {
      text: '今天天气很好。',
      reading: 'jīntiān tiānqì hěn hǎo。',
      meaning: 'The weather is very good today.',
      language: 'en',
    },
    {
      text: '我们一起走吧。',
      reading: 'wǒmen yīqǐ zǒu ba。',
      meaning: 'Let us go together.',
      language: 'en',
    },
  ],
  七: [
    {
      text: '我七点起床。',
      reading: 'wǒ qī diǎn qǐchuáng。',
      meaning: "I get up at seven o'clock.",
      language: 'en',
    },
    {
      text: '一个星期有七天。',
      reading: 'yī gè xīngqī yǒu qī tiān。',
      meaning: 'A week has seven days.',
      language: 'en',
    },
  ],
  万: [
    {
      text: '这个城市有一百万人。',
      reading: 'zhège chéngshì yǒu yībǎi wàn rén。',
      meaning: 'This city has one million people.',
      language: 'en',
    },
    {
      text: '他赚了很多钱。',
      reading: 'tā zhuàn le hěnduō qián。',
      meaning: 'He earned a lot of money.',
      language: 'en',
    },
  ],
  三: [
    {
      text: '我有三个朋友。',
      reading: 'wǒ yǒu sān gè péngyou。',
      meaning: 'I have three friends.',
      language: 'en',
    },
    {
      text: '我们三点见面。',
      reading: 'wǒmen sān diǎn jiànmiàn。',
      meaning: "We will meet at three o'clock.",
      language: 'en',
    },
  ],
  上: [
    {
      text: '书在桌子上面。',
      reading: 'shū zài zhuōzi shàngmiàn。',
      meaning: 'The book is on top of the table.',
      language: 'en',
    },
    {
      text: '我上个月去了北京。',
      reading: 'wǒ shàng gè yuè qù le běijīng。',
      meaning: 'I went to Beijing last month.',
      language: 'en',
    },
  ],
  下: [
    {
      text: '下面有一只猫。',
      reading: 'xiàmian yǒu yī zhī māo。',
      meaning: 'There is a cat below.',
      language: 'en',
    },
    {
      text: '下午我们去公园。',
      reading: 'xiàwǔ wǒmen qù gōngyuán。',
      meaning: 'We will go to the park in the afternoon.',
      language: 'en',
    },
  ],
  不: [
    {
      text: '我不知道这件事。',
      reading: 'wǒ bù zhīdào zhè jiàn shì。',
      meaning: 'I do not know about this.',
      language: 'en',
    },
    {
      text: '他不喜欢吃苹果。',
      reading: 'tā bù xǐhuān chī píngguǒ。',
      meaning: 'He does not like eating apples.',
      language: 'en',
    },
  ],
  东: [
    {
      text: '太阳从东边出来。',
      reading: 'tàiyáng cóng dōngbian chūlái。',
      meaning: 'The sun comes out from the east.',
      language: 'en',
    },
    {
      text: '我家在东边。',
      reading: 'wǒ jiā zài dōngbian。',
      meaning: 'My home is in the east.',
      language: 'en',
    },
  ],
  个: [
    {
      text: '我有一个哥哥。',
      reading: 'wǒ yǒu yī gè gēge。',
      meaning: 'I have an older brother.',
      language: 'en',
    },
    {
      text: '这个人是谁？',
      reading: 'zhège rén shì shéi？',
      meaning: 'Who is this person?',
      language: 'en',
    },
  ],
  中: [
    {
      text: '我在中国学习。',
      reading: 'wǒ zài zhōngguó xuéxí。',
      meaning: 'I study in China.',
      language: 'en',
    },
    {
      text: '中午我们一起吃饭。',
      reading: 'zhōngwǔ wǒmen yīqǐ chīfàn。',
      meaning: 'We eat together at noon.',
      language: 'en',
    },
  ],
  么: [
    {
      text: '你叫什么名字？',
      reading: 'nǐ jiào shénme míngzi？',
      meaning: 'What is your name?',
      language: 'en',
    },
    {
      text: '你怎么了？',
      reading: 'nǐ zěnme le？',
      meaning: 'What is wrong with you?',
      language: 'en',
    },
  ],
  九: [
    {
      text: '我九点钟上班。',
      reading: 'wǒ jiǔ diǎn zhōng shàngbān。',
      meaning: "I go to work at nine o'clock.",
      language: 'en',
    },
    {
      text: '九月是开学的时候。',
      reading: 'jiǔ yuè shì kāixué de shíhou。',
      meaning: 'September is when school starts.',
      language: 'en',
    },
  ],
  也: [
    {
      text: '我也去过那里。',
      reading: 'wǒ yě qù guò nàlǐ。',
      meaning: 'I have also been there.',
      language: 'en',
    },
    {
      text: '他也喜欢看电影。',
      reading: 'tā yě xǐhuān kàn diànyǐng。',
      meaning: 'He also likes watching movies.',
      language: 'en',
    },
  ],
  书: [
    {
      text: '我在看书。',
      reading: 'wǒ zài kàn shū。',
      meaning: 'I am reading a book.',
      language: 'en',
    },
    {
      text: '这本书很有意思。',
      reading: 'zhè běn shū hěn yǒu yìsi。',
      meaning: 'This book is very interesting.',
      language: 'en',
    },
  ],
  了: [
    {
      text: '我吃了午饭。',
      reading: 'wǒ chī le wǔfàn。',
      meaning: 'I have eaten lunch.',
      language: 'en',
    },
    { text: '他来了。', reading: 'tā lái le。', meaning: 'He has come.', language: 'en' },
  ],
  二: [
    {
      text: '我有两个姐姐。',
      reading: 'wǒ yǒu liǎng gè jiějie。',
      meaning: 'I have two older sisters.',
      language: 'en',
    },
    {
      text: '二月很冷。',
      reading: 'èr yuè hěn lěng。',
      meaning: 'February is very cold.',
      language: 'en',
    },
  ],
  云: [
    {
      text: '天上有很多云。',
      reading: 'tiānshàng yǒu hěnduō yún。',
      meaning: 'There are many clouds in the sky.',
      language: 'en',
    },
    {
      text: '今天多云。',
      reading: 'jīntiān duōyún。',
      meaning: 'It is cloudy today.',
      language: 'en',
    },
  ],
  五: [
    {
      text: '星期五我很忙。',
      reading: 'xīngqīwǔ wǒ hěn máng。',
      meaning: 'I am very busy on Friday.',
      language: 'en',
    },
    {
      text: '我们有五个人。',
      reading: 'wǒmen yǒu wǔ gè rén。',
      meaning: 'We have five people.',
      language: 'en',
    },
  ],
  人: [
    {
      text: '这里有很多人。',
      reading: 'zhèlǐ yǒu hěnduō rén。',
      meaning: 'There are many people here.',
      language: 'en',
    },
    {
      text: '他是好人。',
      reading: 'tā shì hǎo rén。',
      meaning: 'He is a good person.',
      language: 'en',
    },
  ],
  什: [
    { text: '这是什么？', reading: 'zhè shì shénme？', meaning: 'What is this?', language: 'en' },
    {
      text: '你喜欢什么颜色？',
      reading: 'nǐ xǐhuān shénme yánsè？',
      meaning: 'What color do you like?',
      language: 'en',
    },
  ],
  今: [
    {
      text: '今天天气不错。',
      reading: 'jīntiān tiānqì bùcuò。',
      meaning: 'The weather is not bad today.',
      language: 'en',
    },
    {
      text: '我今天很累。',
      reading: 'wǒ jīntiān hěn lèi。',
      meaning: 'I am very tired today.',
      language: 'en',
    },
  ],
  他: [
    {
      text: '他是我的老师。',
      reading: 'tā shì wǒ de lǎoshī。',
      meaning: 'He is my teacher.',
      language: 'en',
    },
    { text: '他在家里。', reading: 'tā zài jiālǐ。', meaning: 'He is at home.', language: 'en' },
  ],
  们: [
    {
      text: '我们是学生。',
      reading: 'wǒmen shì xuéshēng。',
      meaning: 'We are students.',
      language: 'en',
    },
    {
      text: '他们都很高兴。',
      reading: 'tāmen dōu hěn gāoxìng。',
      meaning: 'They are all very happy.',
      language: 'en',
    },
  ],
  会: [
    {
      text: '我会说中文。',
      reading: 'wǒ huì shuō zhōngwén。',
      meaning: 'I can speak Chinese.',
      language: 'en',
    },
    {
      text: '明天会下雨。',
      reading: 'míngtiān huì xiàyǔ。',
      meaning: 'It will rain tomorrow.',
      language: 'en',
    },
  ],
  体: [
    {
      text: '他的身体很好。',
      reading: 'tā de shēntǐ hěn hǎo。',
      meaning: 'His health is very good.',
      language: 'en',
    },
    {
      text: '体育运动很重要。',
      reading: 'tǐyù yùndòng hěn zhòngyào。',
      meaning: 'Physical exercise is very important.',
      language: 'en',
    },
  ],
  你: [
    { text: '你好吗？', reading: 'nǐ hǎo ma？', meaning: 'How are you?', language: 'en' },
    {
      text: '你叫什么名字？',
      reading: 'nǐ jiào shénme míngzi？',
      meaning: 'What is your name?',
      language: 'en',
    },
  ],
  做: [
    {
      text: '你在做什么？',
      reading: 'nǐ zài zuò shénme？',
      meaning: 'What are you doing?',
      language: 'en',
    },
    {
      text: '我做了一个蛋糕。',
      reading: 'wǒ zuò le yī gè dàngāo。',
      meaning: 'I made a cake.',
      language: 'en',
    },
  ],
  八: [
    {
      text: '我八点起床。',
      reading: 'wǒ bā diǎn qǐchuáng。',
      meaning: "I get up at eight o'clock.",
      language: 'en',
    },
    {
      text: '八月很热。',
      reading: 'bā yuè hěn rè。',
      meaning: 'August is very hot.',
      language: 'en',
    },
  ],
  六: [
    {
      text: '星期六我不工作。',
      reading: 'xīngqīliù wǒ bù gōngzuò。',
      meaning: 'I do not work on Saturday.',
      language: 'en',
    },
    {
      text: '我们有六个人。',
      reading: 'wǒmen yǒu liù gè rén。',
      meaning: 'We have six people.',
      language: 'en',
    },
  ],
  写: [
    {
      text: '我在写作业。',
      reading: 'wǒ zài xiě zuòyè。',
      meaning: 'I am writing homework.',
      language: 'en',
    },
    {
      text: '请写你的名字。',
      reading: 'qǐng xiě nǐ de míngzi。',
      meaning: 'Please write your name.',
      language: 'en',
    },
  ],
  几: [
    {
      text: '你有几个兄弟姐妹？',
      reading: 'nǐ yǒu jǐ gè xiōngdì jiěmèi？',
      meaning: 'How many siblings do you have?',
      language: 'en',
    },
    {
      text: '现在几点钟？',
      reading: 'xiànzài jǐ diǎn zhōng？',
      meaning: 'What time is it now?',
      language: 'en',
    },
  ],
  到: [
    {
      text: '我到了学校。',
      reading: 'wǒ dào le xuéxiào。',
      meaning: 'I arrived at school.',
      language: 'en',
    },
    {
      text: '请到我家来。',
      reading: 'qǐng dào wǒ jiā lái。',
      meaning: 'Please come to my home.',
      language: 'en',
    },
  ],
  前: [
    {
      text: '我以前学过中文。',
      reading: 'wǒ yǐqián xué guò zhōngwén。',
      meaning: 'I studied Chinese before.',
      language: 'en',
    },
    {
      text: '前面有一个商店。',
      reading: 'qiánmiàn yǒu yī gè shāngdiàn。',
      meaning: 'There is a shop in front.',
      language: 'en',
    },
  ],
  北: [
    {
      text: '北京是中国的首都。',
      reading: 'běijīng shì zhōngguó de shǒudū。',
      meaning: 'Beijing is the capital of China.',
      language: 'en',
    },
    {
      text: '北风很冷。',
      reading: 'běifēng hěn lěng。',
      meaning: 'The north wind is very cold.',
      language: 'en',
    },
  ],
  十: [
    {
      text: '我有十个苹果。',
      reading: 'wǒ yǒu shí gè píngguǒ。',
      meaning: 'I have ten apples.',
      language: 'en',
    },
    {
      text: '十月是秋天。',
      reading: 'shí yuè shì qiūtiān。',
      meaning: 'October is autumn.',
      language: 'en',
    },
  ],
  千: [
    {
      text: '这个学校有一千个学生。',
      reading: 'zhège xuéxiào yǒu yīqiān gè xuéshēng。',
      meaning: 'This school has one thousand students.',
      language: 'en',
    },
    {
      text: '千里之行，始于足下。',
      reading: 'qiānlǐ zhī xíng，shǐ yú zúxià。',
      meaning: 'A journey of a thousand miles begins with a single step.',
      language: 'en',
    },
  ],
  南: [
    {
      text: '南方很温暖。',
      reading: 'nánfāng hěn wēnnuǎn。',
      meaning: 'The south is very warm.',
      language: 'en',
    },
    {
      text: '云南是个好地方。',
      reading: 'yúnnán shì gè hǎo dìfāng。',
      meaning: 'Yunnan is a good place.',
      language: 'en',
    },
  ],
  去: [
    {
      text: '我要去超市。',
      reading: 'wǒ yào qù chāoshì。',
      meaning: 'I want to go to the supermarket.',
      language: 'en',
    },
    {
      text: '去年我去了上海。',
      reading: 'qùnián wǒ qù le shànghǎi。',
      meaning: 'Last year I went to Shanghai.',
      language: 'en',
    },
  ],
  口: [
    {
      text: '请开口说话。',
      reading: 'qǐng kāikǒu shuōhuà。',
      meaning: 'Please open your mouth and speak.',
      language: 'en',
    },
    {
      text: '我家有五口人。',
      reading: 'wǒ jiā yǒu wǔ kǒu rén。',
      meaning: 'There are five people in my family.',
      language: 'en',
    },
  ],
  右: [
    { text: '向右转。', reading: 'xiàng yòu zhuǎn。', meaning: 'Turn right.', language: 'en' },
    {
      text: '我的右手受伤了。',
      reading: 'wǒ de yòushǒu shòushāng le。',
      meaning: 'My right hand is injured.',
      language: 'en',
    },
  ],
  吃: [
    {
      text: '你在吃什么？',
      reading: 'nǐ zài chī shénme？',
      meaning: 'What are you eating?',
      language: 'en',
    },
    {
      text: '我喜欢吃中国菜。',
      reading: 'wǒ xǐhuān chī zhōngguó cài。',
      meaning: 'I like eating Chinese food.',
      language: 'en',
    },
  ],
  名: [
    {
      text: '你的名字是什么？',
      reading: 'nǐ de míngzi shì shénme？',
      meaning: 'What is your name?',
      language: 'en',
    },
    {
      text: '他是一个有名的人。',
      reading: 'tā shì yī gè yǒumíng de rén。',
      meaning: 'He is a famous person.',
      language: 'en',
    },
  ],
  后: [
    {
      text: '我以后会注意的。',
      reading: 'wǒ yǐhòu huì zhùyì de。',
      meaning: 'I will pay attention in the future.',
      language: 'en',
    },
    {
      text: '后面有一只狗。',
      reading: 'hòumiàn yǒu yī zhī gǒu。',
      meaning: 'There is a dog behind.',
      language: 'en',
    },
  ],
  听: [
    {
      text: '我在听音乐。',
      reading: 'wǒ zài tīng yīnyuè。',
      meaning: 'I am listening to music.',
      language: 'en',
    },
    {
      text: '请听我说。',
      reading: 'qǐng tīng wǒ shuō。',
      meaning: 'Please listen to me.',
      language: 'en',
    },
  ],
  和: [
    {
      text: '我和他是好朋友。',
      reading: 'wǒ hé tā shì hǎo péngyou。',
      meaning: 'He and I are good friends.',
      language: 'en',
    },
    {
      text: '我喜欢茶和咖啡。',
      reading: 'wǒ xǐhuān chá hé kāfēi。',
      meaning: 'I like tea and coffee.',
      language: 'en',
    },
  ],
  哪: [
    {
      text: '你是哪国人？',
      reading: 'nǐ shì nǎ guó rén？',
      meaning: 'Which country are you from?',
      language: 'en',
    },
    {
      text: '哪个是你的？',
      reading: 'nǎge shì nǐ de？',
      meaning: 'Which one is yours?',
      language: 'en',
    },
  ],
  喝: [
    {
      text: '你在喝什么？',
      reading: 'nǐ zài hē shénme？',
      meaning: 'What are you drinking?',
      language: 'en',
    },
    {
      text: '我喜欢喝茶。',
      reading: 'wǒ xǐhuān hē chá。',
      meaning: 'I like drinking tea.',
      language: 'en',
    },
  ],
  四: [
    {
      text: '一年有四个季节。',
      reading: 'yī nián yǒu sì gè jìjié。',
      meaning: 'A year has four seasons.',
      language: 'en',
    },
    {
      text: '四点见。',
      reading: 'sì diǎn jiàn。',
      meaning: "See you at four o'clock.",
      language: 'en',
    },
  ],
  国: [
    {
      text: '我爱我的国家。',
      reading: 'wǒ ài wǒ de guójiā。',
      meaning: 'I love my country.',
      language: 'en',
    },
    {
      text: '中国很大。',
      reading: 'zhōngguó hěn dà。',
      meaning: 'China is very big.',
      language: 'en',
    },
  ],
  土: [
    {
      text: '土地很肥沃。',
      reading: 'tǔdì hěn féiwò。',
      meaning: 'The land is very fertile.',
      language: 'en',
    },
    {
      text: '土豆很好吃。',
      reading: 'tǔdòu hěn hǎochī。',
      meaning: 'Potatoes are delicious.',
      language: 'en',
    },
  ],
  在: [
    { text: '我在家。', reading: 'wǒ zài jiā。', meaning: 'I am at home.', language: 'en' },
    {
      text: '他在学校学习。',
      reading: 'tā zài xuéxiào xuéxí。',
      meaning: 'He studies at school.',
      language: 'en',
    },
  ],
  地: [
    {
      text: '地球是我们的家。',
      reading: 'dìqiú shì wǒmen de jiā。',
      meaning: 'Earth is our home.',
      language: 'en',
    },
    { text: '慢慢地走。', reading: 'mànmàn de zǒu。', meaning: 'Walk slowly.', language: 'en' },
  ],
  坐: [
    {
      text: '请坐下来。',
      reading: 'qǐng zuò xiàlái。',
      meaning: 'Please sit down.',
      language: 'en',
    },
    {
      text: '我坐公交车去。',
      reading: 'wǒ zuò gōngjiāochē qù。',
      meaning: 'I go by bus.',
      language: 'en',
    },
  ],
  外: [
    {
      text: '外面很冷。',
      reading: 'wàimiàn hěn lěng。',
      meaning: 'It is cold outside.',
      language: 'en',
    },
    {
      text: '外国很有趣。',
      reading: 'wàiguó hěn yǒuqù。',
      meaning: 'Foreign countries are very interesting.',
      language: 'en',
    },
  ],
  多: [
    {
      text: '这里有多少人？',
      reading: 'zhèlǐ yǒu duōshǎo rén？',
      meaning: 'How many people are here?',
      language: 'en',
    },
    {
      text: '多谢你的帮助。',
      reading: 'duōxiè nǐ de bāngzhù。',
      meaning: 'Thank you very much for your help.',
      language: 'en',
    },
  ],
  大: [
    {
      text: '这个房子很大。',
      reading: 'zhège fángzi hěn dà。',
      meaning: 'This house is very big.',
      language: 'en',
    },
    {
      text: '大人和孩子。',
      reading: 'dàrén hé háizi。',
      meaning: 'Adults and children.',
      language: 'en',
    },
  ],
  天: [
    {
      text: '今天天气很好。',
      reading: 'jīntiān tiānqì hěn hǎo。',
      meaning: 'The weather is very good today.',
      language: 'en',
    },
    {
      text: '天空很蓝。',
      reading: 'tiānkōng hěn lán。',
      meaning: 'The sky is very blue.',
      language: 'en',
    },
  ],
  头: [
    {
      text: '我的头很疼。',
      reading: 'wǒ de tóu hěn téng。',
      meaning: 'My head hurts a lot.',
      language: 'en',
    },
    {
      text: '石头很硬。',
      reading: 'shítou hěn yìng。',
      meaning: 'Stone is very hard.',
      language: 'en',
    },
  ],
  她: [
    {
      text: '她是我的妹妹。',
      reading: 'tā shì wǒ de mèimei。',
      meaning: 'She is my younger sister.',
      language: 'en',
    },
    {
      text: '她很漂亮。',
      reading: 'tā hěn piàoliang。',
      meaning: 'She is very pretty.',
      language: 'en',
    },
  ],
  好: [
    { text: '你好吗？', reading: 'nǐ hǎo ma？', meaning: 'How are you?', language: 'en' },
    {
      text: '这个很好。',
      reading: 'zhège hěn hǎo。',
      meaning: 'This is very good.',
      language: 'en',
    },
  ],
  妈: [
    {
      text: '我妈妈很好。',
      reading: 'wǒ māma hěn hǎo。',
      meaning: 'My mother is very well.',
      language: 'en',
    },
    {
      text: '妈妈在做饭。',
      reading: 'māma zài zuòfàn。',
      meaning: 'Mother is cooking.',
      language: 'en',
    },
  ],
  字: [
    {
      text: '这个字怎么写？',
      reading: 'zhège zì zěnme xiě？',
      meaning: 'How do you write this character?',
      language: 'en',
    },
    {
      text: '汉字很难。',
      reading: 'hànzì hěn nán。',
      meaning: 'Chinese characters are very difficult.',
      language: 'en',
    },
  ],
  学: [
    {
      text: '我在学习中文。',
      reading: 'wǒ zài xuéxí zhōngwén。',
      meaning: 'I am studying Chinese.',
      language: 'en',
    },
    {
      text: '学校离家很近。',
      reading: 'xuéxiào lí jiā hěn jìn。',
      meaning: 'The school is very close to home.',
      language: 'en',
    },
  ],
  孩: [
    {
      text: '孩子在学校。',
      reading: 'háizi zài xuéxiào。',
      meaning: 'The child is at school.',
      language: 'en',
    },
    {
      text: '孩子们很开心。',
      reading: 'háizimen hěn kāixīn。',
      meaning: 'The children are very happy.',
      language: 'en',
    },
  ],
  家: [
    {
      text: '我家里有五口人。',
      reading: 'wǒ jiālǐ yǒu wǔ kǒu rén。',
      meaning: 'There are five people in my family.',
      language: 'en',
    },
    { text: '回家吧。', reading: 'huí jiā ba。', meaning: 'Let us go home.', language: 'en' },
  ],
  小: [
    {
      text: '这只小猫很可爱。',
      reading: "zhè zhī xiǎo māo hěn kě'ài。",
      meaning: 'This kitten is very cute.',
      language: 'en',
    },
    {
      text: '小时候我经常来这里。',
      reading: 'xiǎoshíhou wǒ jīngcháng lái zhèlǐ。',
      meaning: 'I often came here when I was young.',
      language: 'en',
    },
  ],
  少: [
    {
      text: '这里人很少。',
      reading: 'zhèlǐ rén hěn shǎo。',
      meaning: 'There are very few people here.',
      language: 'en',
    },
    {
      text: '少吃一点。',
      reading: 'shǎo chī yīdiǎn。',
      meaning: 'Eat a little less.',
      language: 'en',
    },
  ],
  就: [
    {
      text: '我就来。',
      reading: 'wǒ jiù lái。',
      meaning: 'I am coming right away.',
      language: 'en',
    },
    {
      text: '这就是我要找的。',
      reading: 'zhè jiùshì wǒ yào zhǎo de。',
      meaning: 'This is exactly what I am looking for.',
      language: 'en',
    },
  ],
  山: [
    {
      text: '这座山很高。',
      reading: 'zhè zuò shān hěn gāo。',
      meaning: 'This mountain is very tall.',
      language: 'en',
    },
    {
      text: '我们去爬山吧。',
      reading: 'wǒmen qù páshān ba。',
      meaning: 'Let us go mountain climbing.',
      language: 'en',
    },
  ],
  左: [
    { text: '向左转。', reading: 'xiàng zuǒ zhuǎn。', meaning: 'Turn left.', language: 'en' },
    {
      text: '我的左手拿着书。',
      reading: 'wǒ de zuǒshǒu názhe shū。',
      meaning: 'My left hand is holding a book.',
      language: 'en',
    },
  ],
  年: [
    {
      text: '今年是我的本命年。',
      reading: 'jīnnián shì wǒ de běnmìngnián。',
      meaning: 'This year is my zodiac year.',
      language: 'en',
    },
    { text: '新年快乐！', reading: 'xīnnián kuàilè！', meaning: 'Happy New Year!', language: 'en' },
  ],
  很: [
    {
      text: '我很高兴。',
      reading: 'wǒ hěn gāoxìng。',
      meaning: 'I am very happy.',
      language: 'en',
    },
    {
      text: '这个很好。',
      reading: 'zhège hěn hǎo。',
      meaning: 'This is very good.',
      language: 'en',
    },
  ],
  心: [
    {
      text: '我的心跳得很快。',
      reading: 'wǒ de xīn tiào de hěn kuài。',
      meaning: 'My heart beats very fast.',
      language: 'en',
    },
    {
      text: '你要开心一点。',
      reading: 'nǐ yào kāixīn yīdiǎn。',
      meaning: 'You should be happier.',
      language: 'en',
    },
  ],
  想: [
    {
      text: '我想去北京。',
      reading: 'wǒ xiǎng qù běijīng。',
      meaning: 'I want to go to Beijing.',
      language: 'en',
    },
    {
      text: '你在想什么？',
      reading: 'nǐ zài xiǎng shénme？',
      meaning: 'What are you thinking about?',
      language: 'en',
    },
  ],
  我: [
    {
      text: '我是学生。',
      reading: 'wǒ shì xuéshēng。',
      meaning: 'I am a student.',
      language: 'en',
    },
    {
      text: '我喜欢中文。',
      reading: 'wǒ xǐhuān zhōngwén。',
      meaning: 'I like Chinese.',
      language: 'en',
    },
  ],
  房: [
    {
      text: '这个房子很大。',
      reading: 'zhège fángzi hěn dà。',
      meaning: 'This house is very big.',
      language: 'en',
    },
    {
      text: '房间很干净。',
      reading: 'fángjiān hěn gānjìng。',
      meaning: 'The room is very clean.',
      language: 'en',
    },
  ],
  手: [
    {
      text: '我的手很干净。',
      reading: 'wǒ de shǒu hěn gānjìng。',
      meaning: 'My hands are very clean.',
      language: 'en',
    },
    {
      text: '手机在哪里？',
      reading: 'shǒujī zài nǎlǐ？',
      meaning: 'Where is the mobile phone?',
      language: 'en',
    },
  ],
  新: [
    {
      text: '我买了一辆新车。',
      reading: 'wǒ mǎi le yī liàng xīn chē。',
      meaning: 'I bought a new car.',
      language: 'en',
    },
    {
      text: '新年快到了。',
      reading: 'xīnnián kuài dào le。',
      meaning: 'New Year is coming soon.',
      language: 'en',
    },
  ],
  日: [
    {
      text: '今天是星期日。',
      reading: 'jīntiān shì xīngqīrì。',
      meaning: 'Today is Sunday.',
      language: 'en',
    },
    {
      text: '日本菜很好吃。',
      reading: 'rìběn cài hěn hǎochī。',
      meaning: 'Japanese food is delicious.',
      language: 'en',
    },
  ],
  时: [
    {
      text: '现在是什么时候？',
      reading: 'xiànzài shì shénme shíhou？',
      meaning: 'What time is it now?',
      language: 'en',
    },
    {
      text: '有时候我很忙。',
      reading: 'yǒu shíhou wǒ hěn máng。',
      meaning: 'Sometimes I am very busy.',
      language: 'en',
    },
  ],
  明: [
    { text: '明天见。', reading: 'míngtiān jiàn。', meaning: 'See you tomorrow.', language: 'en' },
    {
      text: '明亮的教室。',
      reading: 'míngliàng de jiàoshì。',
      meaning: 'Bright classroom.',
      language: 'en',
    },
  ],
  是: [
    {
      text: '这是我的书。',
      reading: 'zhè shì wǒ de shū。',
      meaning: 'This is my book.',
      language: 'en',
    },
    { text: '他是老师。', reading: 'tā shì lǎoshī。', meaning: 'He is a teacher.', language: 'en' },
  ],
  月: [
    {
      text: '月亮很圆。',
      reading: 'yuèliang hěn yuán。',
      meaning: 'The moon is very round.',
      language: 'en',
    },
    {
      text: '这个月很忙。',
      reading: 'zhège yuè hěn máng。',
      meaning: 'I am very busy this month.',
      language: 'en',
    },
  ],
  有: [
    {
      text: '我有一本书。',
      reading: 'wǒ yǒu yī běn shū。',
      meaning: 'I have a book.',
      language: 'en',
    },
    {
      text: '这里有很多人。',
      reading: 'zhèlǐ yǒu hěnduō rén。',
      meaning: 'There are many people here.',
      language: 'en',
    },
  ],
  木: [
    {
      text: '木头做的桌子。',
      reading: 'mùtou zuò de zhuōzi。',
      meaning: 'Table made of wood.',
      language: 'en',
    },
    {
      text: '树木很多。',
      reading: 'shùmù hěnduō。',
      meaning: 'There are many trees.',
      language: 'en',
    },
  ],
  本: [
    {
      text: '这本书是我的。',
      reading: 'zhè běn shū shì wǒ de。',
      meaning: 'This book is mine.',
      language: 'en',
    },
    {
      text: '日本是一个岛国。',
      reading: 'rìběn shì yī gè dǎoguó。',
      meaning: 'Japan is an island country.',
      language: 'en',
    },
  ],
  来: [
    {
      text: '你来这里多久了？',
      reading: 'nǐ lái zhèlǐ duōjiǔ le？',
      meaning: 'How long have you been here?',
      language: 'en',
    },
    {
      text: '明年我来接你。',
      reading: 'míngnián wǒ lái jiē nǐ。',
      meaning: 'I will pick you up next year.',
      language: 'en',
    },
  ],
  水: [
    {
      text: '请给我一杯水。',
      reading: 'qǐng gěi wǒ yī bēi shuǐ。',
      meaning: 'Please give me a glass of water.',
      language: 'en',
    },
    {
      text: '水果很新鲜。',
      reading: 'shuǐguǒ hěn xīnxiān。',
      meaning: 'The fruit is very fresh.',
      language: 'en',
    },
  ],
  火: [
    { text: '小心火。', reading: 'xiǎoxīn huǒ。', meaning: 'Be careful of fire.', language: 'en' },
    {
      text: '火车晚点了。',
      reading: 'huǒchē wàndiǎn le。',
      meaning: 'The train is delayed.',
      language: 'en',
    },
  ],
  爱: [
    { text: '我爱你。', reading: 'wǒ ài nǐ。', meaning: 'I love you.', language: 'en' },
    {
      text: '爱好很重要。',
      reading: 'àihào hěn zhòngyào。',
      meaning: 'Hobbies are very important.',
      language: 'en',
    },
  ],
  爸: [
    {
      text: '我爸爸在工作。',
      reading: 'wǒ bàba zài gōngzuò。',
      meaning: 'My father is working.',
      language: 'en',
    },
    {
      text: '爸爸很喜欢喝茶。',
      reading: 'bàba hěn xǐhuān hē chá。',
      meaning: 'Father likes drinking tea very much.',
      language: 'en',
    },
  ],
  田: [
    {
      text: '田里有很多农民。',
      reading: 'tiánlǐ yǒu hěnduō nóngmín。',
      meaning: 'There are many farmers in the fields.',
      language: 'en',
    },
    {
      text: '田地很宽。',
      reading: 'tiándì hěn kuān。',
      meaning: 'The fields are very wide.',
      language: 'en',
    },
  ],
  白: [
    {
      text: '白色很干净。',
      reading: 'báisè hěn gānjìng。',
      meaning: 'White is very clean.',
      language: 'en',
    },
    {
      text: '白天很长。',
      reading: 'báitiān hěn cháng。',
      meaning: 'The daytime is very long.',
      language: 'en',
    },
  ],
  百: [
    {
      text: '一百块钱。',
      reading: 'yībǎi kuài qián。',
      meaning: 'One hundred yuan.',
      language: 'en',
    },
    {
      text: '百分比很高。',
      reading: 'bǎifēnbǐ hěn gāo。',
      meaning: 'The percentage is very high.',
      language: 'en',
    },
  ],
  的: [
    {
      text: '这是我的书。',
      reading: 'zhè shì wǒ de shū。',
      meaning: 'This is my book.',
      language: 'en',
    },
    {
      text: '好的，我知道了。',
      reading: 'hǎo de，wǒ zhīdào le。',
      meaning: 'OK, I understand.',
      language: 'en',
    },
  ],
  目: [
    {
      text: '我的眼睛不舒服。',
      reading: 'wǒ de yǎnjing bù shūfu。',
      meaning: 'My eyes are not comfortable.',
      language: 'en',
    },
    {
      text: '目的是学习。',
      reading: 'mùdì shì xuéxí。',
      meaning: 'The purpose is to learn.',
      language: 'en',
    },
  ],
  看: [
    {
      text: '你在看什么？',
      reading: 'nǐ zài kàn shénme？',
      meaning: 'What are you watching?',
      language: 'en',
    },
    {
      text: '看电影去吧。',
      reading: 'kàn diànyǐng qù ba。',
      meaning: 'Let us go watch a movie.',
      language: 'en',
    },
  ],
  知: [
    { text: '你知道吗？', reading: 'nǐ zhīdào ma？', meaning: 'Do you know?', language: 'en' },
    {
      text: '知识就是力量。',
      reading: 'zhīshi jiùshì lìliàng。',
      meaning: 'Knowledge is power.',
      language: 'en',
    },
  ],
  石: [
    {
      text: '石头很重。',
      reading: 'shítou hěn zhòng。',
      meaning: 'The stone is very heavy.',
      language: 'en',
    },
    {
      text: '宝石很漂亮。',
      reading: 'bǎoshí hěn piàoliang。',
      meaning: 'Gemstones are very beautiful.',
      language: 'en',
    },
  ],
  窗: [
    {
      text: '请打开窗户。',
      reading: 'qǐng dǎkāi chuānghu。',
      meaning: 'Please open the window.',
      language: 'en',
    },
    {
      text: '窗外有风景。',
      reading: 'chuāngwài yǒu fēngjǐng。',
      meaning: 'There is scenery outside the window.',
      language: 'en',
    },
  ],
  站: [
    {
      text: '火车站很远。',
      reading: 'huǒchēzhàn hěn yuǎn。',
      meaning: 'The railway station is very far.',
      language: 'en',
    },
    { text: '站起来。', reading: 'zhàn qǐlái。', meaning: 'Stand up.', language: 'en' },
  ],
  红: [
    {
      text: '红色很喜庆。',
      reading: 'hóngsè hěn xǐqìng。',
      meaning: 'Red is very festive.',
      language: 'en',
    },
    {
      text: '红花很好看。',
      reading: 'hónghuā hěn hǎokàn。',
      meaning: 'Red flowers look very good.',
      language: 'en',
    },
  ],
  纸: [
    {
      text: '请给我一张纸。',
      reading: 'qǐng gěi wǒ yī zhāng zhǐ。',
      meaning: 'Please give me a piece of paper.',
      language: 'en',
    },
    {
      text: '报纸上有新闻。',
      reading: 'bàozhǐ shàng yǒu xīnwén。',
      meaning: 'There is news in the newspaper.',
      language: 'en',
    },
  ],
  花: [
    {
      text: '花很漂亮。',
      reading: 'huā hěn piàoliang。',
      meaning: 'Flowers are very beautiful.',
      language: 'en',
    },
    {
      text: '花钱太多了。',
      reading: 'huā qián tài duō le。',
      meaning: 'Spending too much money.',
      language: 'en',
    },
  ],
  西: [
    {
      text: '西方有很多文化。',
      reading: 'xīfāng yǒu hěnduō wénhuà。',
      meaning: 'The West has a lot of culture.',
      language: 'en',
    },
    {
      text: '西瓜很甜。',
      reading: 'xīguā hěn tián。',
      meaning: 'Watermelon is very sweet.',
      language: 'en',
    },
  ],
  要: [
    {
      text: '我要一杯咖啡。',
      reading: 'wǒ yào yī bēi kāfēi。',
      meaning: 'I want a cup of coffee.',
      language: 'en',
    },
    {
      text: '重要的事情。',
      reading: 'zhòngyào de shìqing。',
      meaning: 'Important matters.',
      language: 'en',
    },
  ],
  说: [
    {
      text: '你说什么？',
      reading: 'nǐ shuō shénme？',
      meaning: 'What did you say?',
      language: 'en',
    },
    { text: '说实话。', reading: 'shuō shíhuà。', meaning: 'Tell the truth.', language: 'en' },
  ],
  读: [
    {
      text: '读书很重要。',
      reading: 'dúshū hěn zhòngyào。',
      meaning: 'Reading is very important.',
      language: 'en',
    },
    {
      text: '在读大学。',
      reading: 'zài dú dàxué。',
      meaning: 'Studying at university.',
      language: 'en',
    },
  ],
  谁: [
    { text: '你是谁？', reading: 'nǐ shì shéi？', meaning: 'Who are you?', language: 'en' },
    {
      text: '这是谁的书？',
      reading: 'zhè shì shéi de shū？',
      meaning: 'Whose book is this?',
      language: 'en',
    },
  ],
  走: [
    { text: '我们走吧。', reading: 'wǒmen zǒu ba。', meaning: 'Let us go.', language: 'en' },
    {
      text: '走路去学校。',
      reading: 'zǒulù qù xuéxiào。',
      meaning: 'Walk to school.',
      language: 'en',
    },
  ],
  跑: [
    {
      text: '跑步对身体好。',
      reading: 'pǎobù duì shēntǐ hǎo。',
      meaning: 'Running is good for health.',
      language: 'en',
    },
    { text: '快跑！', reading: 'kuài pǎo！', meaning: 'Run quickly!', language: 'en' },
  ],
  车: [
    { text: '我开车去。', reading: 'wǒ kāichē qù。', meaning: 'I drive there.', language: 'en' },
    {
      text: '自行车很方便。',
      reading: 'zìxíngchē hěn fāngbiàn。',
      meaning: 'Bicycles are very convenient.',
      language: 'en',
    },
  ],
  这: [
    { text: '这是我的。', reading: 'zhè shì wǒ de。', meaning: 'This is mine.', language: 'en' },
    {
      text: '这里很安静。',
      reading: 'zhèlǐ hěn ānjìng。',
      meaning: 'It is very quiet here.',
      language: 'en',
    },
  ],
  道: [
    {
      text: '你知道这条路吗？',
      reading: 'nǐ zhīdào zhè tiáo lù ma？',
      meaning: 'Do you know this road?',
      language: 'en',
    },
    {
      text: '道理很简单。',
      reading: 'dàolǐ hěn jiǎndān。',
      meaning: 'The principle is very simple.',
      language: 'en',
    },
  ],
  那: [
    { text: '那是他的。', reading: 'nà shì tā de。', meaning: 'That is his.', language: 'en' },
    {
      text: '那里有很多人。',
      reading: 'nàlǐ yǒu hěnduō rén。',
      meaning: 'There are many people there.',
      language: 'en',
    },
  ],
  都: [
    { text: '我们都去。', reading: 'wǒmen dōu qù。', meaning: 'We all go.', language: 'en' },
    {
      text: '都是我的朋友。',
      reading: 'dōu shì wǒ de péngyou。',
      meaning: 'They are all my friends.',
      language: 'en',
    },
  ],
  里: [
    {
      text: '家里很舒服。',
      reading: 'jiālǐ hěn shūfu。',
      meaning: 'Home is very comfortable.',
      language: 'en',
    },
    {
      text: '里面有什么？',
      reading: 'lǐmiàn yǒu shénme？',
      meaning: 'What is inside?',
      language: 'en',
    },
  ],
  金: [
    {
      text: '金钱不是万能的。',
      reading: 'jīnqián bùshì wànnéng de。',
      meaning: 'Money is not everything.',
      language: 'en',
    },
    {
      text: '金子很贵重。',
      reading: 'jīnzi hěn guìzhòng。',
      meaning: 'Gold is very valuable.',
      language: 'en',
    },
  ],
  长: [
    {
      text: '这条河很长。',
      reading: 'zhè tiáo hé hěn cháng。',
      meaning: 'This river is very long.',
      language: 'en',
    },
    {
      text: '校长很严肃。',
      reading: 'xiàozhǎng hěn yánsù。',
      meaning: 'The principal is very serious.',
      language: 'en',
    },
  ],
  门: [
    {
      text: '请关门。',
      reading: 'qǐng guān mén。',
      meaning: 'Please close the door.',
      language: 'en',
    },
    {
      text: '门口有人。',
      reading: 'ménkǒu yǒu rén。',
      meaning: 'There is someone at the door.',
      language: 'en',
    },
  ],
  间: [
    {
      text: '房间里很暖和。',
      reading: 'fángjiān lǐ hěn nuǎnhuo。',
      meaning: 'It is warm in the room.',
      language: 'en',
    },
    {
      text: '时间过得很快。',
      reading: 'shíjiān guò de hěn kuài。',
      meaning: 'Time passes very quickly.',
      language: 'en',
    },
  ],
  雪: [
    { text: '下雪了。', reading: 'xià xuě le。', meaning: 'It is snowing.', language: 'en' },
    {
      text: '雪花很漂亮。',
      reading: 'xuěhuā hěn piàoliang。',
      meaning: 'Snowflakes are very beautiful.',
      language: 'en',
    },
  ],
  风: [
    {
      text: '风很大。',
      reading: 'fēng hěn dà。',
      meaning: 'The wind is very strong.',
      language: 'en',
    },
    {
      text: '风景很美。',
      reading: 'fēngjǐng hěn měi。',
      meaning: 'The scenery is very beautiful.',
      language: 'en',
    },
  ],
  高: [
    {
      text: '这座楼很高。',
      reading: 'zhè zuò lóu hěn gāo。',
      meaning: 'This building is very tall.',
      language: 'en',
    },
    {
      text: '高兴见到你。',
      reading: 'gāoxìng jiàndào nǐ。',
      meaning: 'Nice to meet you.',
      language: 'en',
    },
  ],
  黑: [
    {
      text: '黑色很适合你。',
      reading: 'hēisè hěn shìhé nǐ。',
      meaning: 'Black suits you very well.',
      language: 'en',
    },
    { text: '天黑了。', reading: 'tiān hēi le。', meaning: 'It has gotten dark.', language: 'en' },
  ],
};
