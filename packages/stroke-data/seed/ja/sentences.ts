// Japanese example sentences for published kanji (JLPT N5-N4 level).
// Exported as a map keyed by character, consumed by packages/db/prisma/seed.ts.
// Characters that already carry inline `sentences` in characters.ts take precedence.

import type { JaSeedSentence } from './characters';

export type { JaSeedSentence };

export const JA_SEED_SENTENCES: Record<string, JaSeedSentence[]> = {
  日: [
    {
      text: '今日はいい天気です。',
      reading: 'きょうは いい てんきです。',
      meaning: 'The weather is nice today.',
      language: 'en',
    },
    {
      text: '日曜日は家にいます。',
      reading: 'にちようびは いえに います。',
      meaning: 'I stay home on Sundays.',
      language: 'en',
    },
  ],
  月: [
    {
      text: '今月は忙しいです。',
      reading: 'こんげつは いそがしいです。',
      meaning: 'I am busy this month.',
      language: 'en',
    },
    {
      text: '月がきれいです。',
      reading: 'つきが きれいです。',
      meaning: 'The moon is beautiful.',
      language: 'en',
    },
  ],
  火: [
    {
      text: '火曜日に会います。',
      reading: 'かようびに あいます。',
      meaning: 'I will meet you on Tuesday.',
      language: 'en',
    },
    {
      text: '火が赤く光っています。',
      reading: 'ひが あかく ひかっています。',
      meaning: 'The fire is glowing red.',
      language: 'en',
    },
  ],
  水: [
    {
      text: '水を飲みます。',
      reading: 'みずを のみます。',
      meaning: 'I drink water.',
      language: 'en',
    },
    {
      text: '水が冷たいです。',
      reading: 'みずが つめたいです。',
      meaning: 'The water is cold.',
      language: 'en',
    },
  ],
  木: [
    {
      text: '木の下で休みます。',
      reading: 'きの しもで やすみます。',
      meaning: 'I rest under the tree.',
      language: 'en',
    },
    {
      text: 'この木は高いです。',
      reading: 'この きは たかいです。',
      meaning: 'This tree is tall.',
      language: 'en',
    },
  ],
  金: [
    {
      text: '金曜日は休みです。',
      reading: 'きんようびは やすみです。',
      meaning: 'Friday is a holiday.',
      language: 'en',
    },
    {
      text: 'お金がありません。',
      reading: 'おかねが ありません。',
      meaning: 'I have no money.',
      language: 'en',
    },
  ],
  土: [
    {
      text: '土曜日は野球をします。',
      reading: 'どようびは やきゅうを します。',
      meaning: 'I play baseball on Saturday.',
      language: 'en',
    },
    {
      text: '土がやわらかいです。',
      reading: 'つちが やわらかいです。',
      meaning: 'The soil is soft.',
      language: 'en',
    },
  ],
  人: [
    {
      text: '人が多いです。',
      reading: 'ひとが おおいです。',
      meaning: 'There are many people.',
      language: 'en',
    },
    {
      text: 'あの人は親切です。',
      reading: 'あの ひとは しんせつです。',
      meaning: 'That person is kind.',
      language: 'en',
    },
  ],
  大: [
    {
      text: '大きな犬です。',
      reading: 'おおきな いぬです。',
      meaning: 'It is a big dog.',
      language: 'en',
    },
    {
      text: '大学に行きます。',
      reading: 'だいがくに いきます。',
      meaning: 'I go to university.',
      language: 'en',
    },
  ],
  小: [
    {
      text: '小さい花です。',
      reading: 'ちいさい はなです。',
      meaning: 'It is a small flower.',
      language: 'en',
    },
    {
      text: '小学校の前です。',
      reading: 'しょうがっこうの まえです。',
      meaning: 'It is in front of the elementary school.',
      language: 'en',
    },
  ],
  一: [
    {
      text: '一週間に一回走ります。',
      reading: 'いっしゅうかんに いっかい はしります。',
      meaning: 'I run once a week.',
      language: 'en',
    },
    {
      text: '一人で食べます。',
      reading: 'ひとりで たべます。',
      meaning: 'I eat alone.',
      language: 'en',
    },
  ],
  二: [
    {
      text: '二階にあります。',
      reading: 'にかいに あります。',
      meaning: 'It is on the second floor.',
      language: 'en',
    },
    {
      text: '二つの本があります。',
      reading: 'ふたつの ほんが あります。',
      meaning: 'There are two books.',
      language: 'en',
    },
  ],
  三: [
    {
      text: '三時に会います。',
      reading: 'さんじに あいます。',
      meaning: "I will meet you at three o'clock.",
      language: 'en',
    },
    {
      text: '三つの質問があります。',
      reading: 'みっつの しつもんが あります。',
      meaning: 'There are three questions.',
      language: 'en',
    },
  ],
  四: [
    {
      text: '四月に入学します。',
      reading: 'しがつに にゅうがくします。',
      meaning: 'I enter school in April.',
      language: 'en',
    },
    {
      text: '四つの季節があります。',
      reading: 'よっつの きせつが あります。',
      meaning: 'There are four seasons.',
      language: 'en',
    },
  ],
  五: [
    {
      text: '五分で行きます。',
      reading: 'ごふんで いきます。',
      meaning: 'I will go in five minutes.',
      language: 'en',
    },
    {
      text: '五人の家族です。',
      reading: 'ごにんの かぞくです。',
      meaning: 'We are a family of five.',
      language: 'en',
    },
  ],
  六: [
    {
      text: '六時半に起きます。',
      reading: 'ろくじはんに おきます。',
      meaning: 'I get up at half past six.',
      language: 'en',
    },
    {
      text: '六月は雨が多いです。',
      reading: 'ろくがつは あめが おおいです。',
      meaning: 'June is rainy.',
      language: 'en',
    },
  ],
  七: [
    {
      text: '七時に食べます。',
      reading: 'しちじに たべます。',
      meaning: "I eat at seven o'clock.",
      language: 'en',
    },
    {
      text: '一週間に七日あります。',
      reading: 'いっしゅうかんに ななひが あります。',
      meaning: 'A week has seven days.',
      language: 'en',
    },
  ],
  八: [
    {
      text: '八月は暑いです。',
      reading: 'はちがつは あついです。',
      meaning: 'August is hot.',
      language: 'en',
    },
    {
      text: '八時に行きます。',
      reading: 'はちじに いきます。',
      meaning: "I will go at eight o'clock.",
      language: 'en',
    },
  ],
  九: [
    {
      text: '九時に寝ます。',
      reading: 'くじに ねます。',
      meaning: "I sleep at nine o'clock.",
      language: 'en',
    },
    {
      text: '九月は涼しいです。',
      reading: 'くがつは すずしいです。',
      meaning: 'September is cool.',
      language: 'en',
    },
  ],
  十: [
    {
      text: '十冊の本があります。',
      reading: 'じゅっさつの ほんが あります。',
      meaning: 'There are ten books.',
      language: 'en',
    },
    {
      text: '十月は寒いです。',
      reading: 'じゅうがつは さむいです。',
      meaning: 'October is cold.',
      language: 'en',
    },
  ],
  百: [
    {
      text: '百円の飲み物です。',
      reading: 'ひゃくえんの のみものです。',
      meaning: 'It is a 100-yen drink.',
      language: 'en',
    },
    {
      text: '百人が集まりました。',
      reading: 'ひゃくひとが あつまりました。',
      meaning: 'A hundred people gathered.',
      language: 'en',
    },
  ],
  千: [
    {
      text: '千円を払います。',
      reading: 'せんえんを はらいます。',
      meaning: 'I will pay one thousand yen.',
      language: 'en',
    },
    {
      text: '千葉に住んでいます。',
      reading: 'ちばに すんでいます。',
      meaning: 'I live in Chiba.',
      language: 'en',
    },
  ],
  万: [
    {
      text: '一万円です。',
      reading: 'いちまんえんです。',
      meaning: 'It is ten thousand yen.',
      language: 'en',
    },
    {
      text: 'この町に百万人が住んでいます。',
      reading: 'この まちに ひゃくまんにんが すんでいます。',
      meaning: 'A million people live in this town.',
      language: 'en',
    },
  ],
  年: [
    {
      text: '今年は二十五歳です。',
      reading: 'ことしは にじゅうごさいです。',
      meaning: 'I am twenty-five years old this year.',
      language: 'en',
    },
    {
      text: '来年に卒業します。',
      reading: 'らいねんに そつぎょうします。',
      meaning: 'I will graduate next year.',
      language: 'en',
    },
  ],
  時: [
    {
      text: '時間がありません。',
      reading: 'じかんが ありません。',
      meaning: 'I have no time.',
      language: 'en',
    },
    {
      text: '三時に会いましょう。',
      reading: 'さんに あいましょう。',
      meaning: "Let's meet at three.",
      language: 'en',
    },
  ],
  分: [
    {
      text: '五分待ちます。',
      reading: 'ごふん まちます。',
      meaning: 'I will wait five minutes.',
      language: 'en',
    },
    {
      text: '三十分で着きます。',
      reading: 'さんじゅっぷんで つきます。',
      meaning: 'I will arrive in thirty minutes.',
      language: 'en',
    },
  ],
  今: [
    {
      text: '今、忙しいです。',
      reading: 'いま、 いそがしいです。',
      meaning: 'I am busy right now.',
      language: 'en',
    },
    {
      text: '今年は雨が多いです。',
      reading: 'ことしは あめが おおいです。',
      meaning: 'It is rainy this year.',
      language: 'en',
    },
  ],
  午: [
    {
      text: '午後は家にいます。',
      reading: 'ごごは いえに います。',
      meaning: 'I am at home in the afternoon.',
      language: 'en',
    },
    {
      text: '午前は授業があります。',
      reading: 'ごぜんは じゅぎょうが あります。',
      meaning: 'I have classes in the morning.',
      language: 'en',
    },
  ],
  前: [
    {
      text: '学校の前で待ちます。',
      reading: 'がっこうの まえで まちます。',
      meaning: 'I wait in front of the school.',
      language: 'en',
    },
    {
      text: '三十分前に出ます。',
      reading: 'さんじゅっぷんまえに でます。',
      meaning: 'I leave thirty minutes early.',
      language: 'en',
    },
  ],
  後: [
    {
      text: '授業の後に遊びます。',
      reading: 'じゅぎょうの あとに あそびます。',
      meaning: 'I play after class.',
      language: 'en',
    },
    {
      text: '食事の後に散歩します。',
      reading: 'しょくじの あとに さんぽします。',
      meaning: 'I take a walk after meals.',
      language: 'en',
    },
  ],
  学: [
    {
      text: '学校へ行きます。',
      reading: 'がっこうへ いきます。',
      meaning: 'I go to school.',
      language: 'en',
    },
    {
      text: '日本語を学びます。',
      reading: 'にほんごを まなびます。',
      meaning: 'I study Japanese.',
      language: 'en',
    },
  ],
  生: [
    {
      text: '生徒が教室にいます。',
      reading: 'せいとが きょうしつに います。',
      meaning: 'Students are in the classroom.',
      language: 'en',
    },
    {
      text: '生き物が好きです。',
      reading: 'いきものが すきです。',
      meaning: 'I like living things.',
      language: 'en',
    },
  ],
  本: [
    {
      text: 'この本は面白いです。',
      reading: 'この ほんは おもしろいです。',
      meaning: 'This book is interesting.',
      language: 'en',
    },
    {
      text: '本が机の上にあります。',
      reading: 'ほんが つくえの うえに あります。',
      meaning: 'The book is on the desk.',
      language: 'en',
    },
  ],
  国: [
    {
      text: '日本は美しい国です。',
      reading: 'にほんは うつくしい くにです。',
      meaning: 'Japan is a beautiful country.',
      language: 'en',
    },
    {
      text: '外国へ行きました。',
      reading: 'がいこくへ いきました。',
      meaning: 'I went to a foreign country.',
      language: 'en',
    },
  ],
  山: [
    {
      text: '富士山は高いです。',
      reading: 'ふじさんは たかいです。',
      meaning: 'Mount Fuji is tall.',
      language: 'en',
    },
    {
      text: '山に登ります。',
      reading: 'やまに のぼります。',
      meaning: 'I climb a mountain.',
      language: 'en',
    },
  ],
  川: [
    {
      text: '川で魚を釣ります。',
      reading: 'かわで さかなを つります。',
      meaning: 'I fish in the river.',
      language: 'en',
    },
    {
      text: '川の水がきれいです。',
      reading: 'かわの みずが きれいです。',
      meaning: 'The river water is clear.',
      language: 'en',
    },
  ],
  田: [
    {
      text: '田んぼで米を作ります。',
      reading: 'たんぼで こめを つくります。',
      meaning: 'I grow rice in the rice field.',
      language: 'en',
    },
    {
      text: '田中さんは先生です。',
      reading: 'たなかさんは せんせいです。',
      meaning: 'Mr. Tanaka is a teacher.',
      language: 'en',
    },
  ],
  中: [
    {
      text: '学校の中に本があります。',
      reading: 'がっこうの なかに ほんが あります。',
      meaning: 'There is a book inside the school.',
      language: 'en',
    },
    {
      text: '部屋の中が暑いです。',
      reading: 'へやの なかが あついです。',
      meaning: 'It is hot inside the room.',
      language: 'en',
    },
  ],
  上: [
    {
      text: '机の上に本があります。',
      reading: 'つくえの うえに ほんが あります。',
      meaning: 'There is a book on the desk.',
      language: 'en',
    },
    {
      text: '階段を上ります。',
      reading: 'かいだんを あがります。',
      meaning: 'I go up the stairs.',
      language: 'en',
    },
  ],
  下: [
    {
      text: '階段を下ります。',
      reading: 'かいだんを おります。',
      meaning: 'I go down the stairs.',
      language: 'en',
    },
    {
      text: '靴が机の下にあります。',
      reading: 'くつが つくえの したに あります。',
      meaning: 'The shoes are under the desk.',
      language: 'en',
    },
  ],
  口: [
    {
      text: '口を開けます。',
      reading: 'くちを あけます。',
      meaning: 'I open my mouth.',
      language: 'en',
    },
    {
      text: '出口は右にあります。',
      reading: 'でぐちは みぎに あります。',
      meaning: 'The exit is on the right.',
      language: 'en',
    },
  ],
  目: [
    {
      text: '目を閉じます。',
      reading: 'めを とじます。',
      meaning: 'I close my eyes.',
      language: 'en',
    },
    {
      text: 'この目は青いです。',
      reading: 'この めは あおいです。',
      meaning: 'These eyes are blue.',
      language: 'en',
    },
  ],
  耳: [
    {
      text: '耳で音を聞きます。',
      reading: 'みみで おとを ききます。',
      meaning: 'I listen to sound with my ears.',
      language: 'en',
    },
    {
      text: '耳が冷たいです。',
      reading: 'みみが つめたいです。',
      meaning: 'My ears are cold.',
      language: 'en',
    },
  ],
  先: [
    {
      text: '先に帰ります。',
      reading: 'さきに かえります。',
      meaning: 'I will go home first.',
      language: 'en',
    },
    {
      text: '先生の家に行きます。',
      reading: 'せんせいの いえに いきます。',
      meaning: "I go to the teacher's house.",
      language: 'en',
    },
  ],
  見: [
    {
      text: '映画を見ます。',
      reading: 'えいがを みます。',
      meaning: 'I watch a movie.',
      language: 'en',
    },
    {
      text: '友達を見ました。',
      reading: 'ともだちを みました。',
      meaning: 'I saw my friend.',
      language: 'en',
    },
  ],
  行: [
    {
      text: '銀行でお金を出します。',
      reading: 'ぎんこうで おかねを だします。',
      meaning: 'I withdraw money at the bank.',
      language: 'en',
    },
    {
      text: '東京に行きました。',
      reading: 'とうきょうに いきました。',
      meaning: 'I went to Tokyo.',
      language: 'en',
    },
  ],
  来: [
    {
      text: '明日友達が来ます。',
      reading: 'あした ともだちが きます。',
      meaning: 'My friend comes tomorrow.',
      language: 'en',
    },
    {
      text: '一度ここに来ました。',
      reading: 'いちど ここに きました。',
      meaning: 'I came here once.',
      language: 'en',
    },
  ],
  出: [
    {
      text: '家を出ます。',
      reading: 'いえを でます。',
      meaning: 'I leave home.',
      language: 'en',
    },
    {
      text: '駅を出ると海が見えます。',
      reading: 'えきを でると うみが みえます。',
      meaning: 'When I leave the station, I can see the sea.',
      language: 'en',
    },
  ],
  力: [
    {
      text: '力が強いです。',
      reading: 'ちからが つよいです。',
      meaning: 'I am strong.',
      language: 'en',
    },
    {
      text: '彼の力に助かりました。',
      reading: 'かれの ちからに たからりました。',
      meaning: 'I was helped by his strength.',
      language: 'en',
    },
  ],
  風: [
    {
      text: '風が涼しいです。',
      reading: 'かぜが すずしいです。',
      meaning: 'The wind is cool.',
      language: 'en',
    },
    {
      text: '風が強く吹きます。',
      reading: 'かぜが つよく ふきます。',
      meaning: 'The wind blows strongly.',
      language: 'en',
    },
  ],
  雨: [
    {
      text: '雨が降っています。',
      reading: 'あめが ふっています。',
      meaning: 'It is raining.',
      language: 'en',
    },
    {
      text: '雨が止みました。',
      reading: 'あめが やみました。',
      meaning: 'The rain has stopped.',
      language: 'en',
    },
  ],
  雪: [
    {
      text: '雪が降っています。',
      reading: 'ゆきが ふっています。',
      meaning: 'It is snowing.',
      language: 'en',
    },
    {
      text: '雪が白いです。',
      reading: 'ゆきが しろいです。',
      meaning: 'The snow is white.',
      language: 'en',
    },
  ],
  子: [
    {
      text: '子供が公園で遊びます。',
      reading: 'こどもが こうえんで あそびます。',
      meaning: 'Children play in the park.',
      language: 'en',
    },
    {
      text: '子猫が三匹います。',
      reading: 'こねこが さんびき います。',
      meaning: 'There are three kittens.',
      language: 'en',
    },
  ],
  校: [
    {
      text: '校長先生が話しました。',
      reading: 'こうちょう せんせいが はなしました。',
      meaning: 'The principal spoke.',
      language: 'en',
    },
    {
      text: '校門は正面にあります。',
      reading: 'こうもんは しょうめんに あります。',
      meaning: 'The school gate is in front.',
      language: 'en',
    },
  ],
  名: [
    {
      text: '名前を書きます。',
      reading: 'なまえを かきます。',
      meaning: 'I write my name.',
      language: 'en',
    },
    {
      text: '彼の名前は田中です。',
      reading: 'かれの なまえは たなかです。',
      meaning: 'His name is Tanaka.',
      language: 'en',
    },
  ],
  書: [
    {
      text: '手紙を書きます。',
      reading: 'てがみを かきます。',
      meaning: 'I write a letter.',
      language: 'en',
    },
    {
      text: '黒板に書きます。',
      reading: 'こくばんに かきます。',
      meaning: 'I write on the blackboard.',
      language: 'en',
    },
  ],
  読: [
    {
      text: '本を読みます。',
      reading: 'ほんを よみます。',
      meaning: 'I read a book.',
      language: 'en',
    },
    {
      text: '新聞を読みます。',
      reading: 'しんぶんを よみます。',
      meaning: 'I read the newspaper.',
      language: 'en',
    },
  ],
  話: [
    {
      text: '友達と話します。',
      reading: 'ともだちと はなします。',
      meaning: 'I talk with my friend.',
      language: 'en',
    },
    {
      text: '面白い話を聞きました。',
      reading: 'おもしろい はなしを ききました。',
      meaning: 'I heard an interesting story.',
      language: 'en',
    },
  ],
  西: [
    {
      text: '西へ歩きます。',
      reading: 'にしへ あるきます。',
      meaning: 'I walk west.',
      language: 'en',
    },
    {
      text: '西の空が赤いです。',
      reading: 'にしの そらが あかいです。',
      meaning: 'The western sky is red.',
      language: 'en',
    },
  ],
  南: [
    {
      text: '南の国へ行きます。',
      reading: 'みなみの くにへ いきます。',
      meaning: 'I go to a southern country.',
      language: 'en',
    },
    {
      text: '南口は駅の右にあります。',
      reading: 'みなみぐちは えきの みぎに あります。',
      meaning: 'The south exit is on the right of the station.',
      language: 'en',
    },
  ],
  北: [
    {
      text: '北の山に雪があります。',
      reading: 'きたの やまに ゆきが あります。',
      meaning: 'There is snow on the northern mountain.',
      language: 'en',
    },
    {
      text: '北海道へ行きました。',
      reading: 'ほっかいどうへ いきました。',
      meaning: 'I went to Hokkaido.',
      language: 'en',
    },
  ],
  駅: [
    {
      text: '駅まで歩きます。',
      reading: 'えきまで あるきます。',
      meaning: 'I walk to the station.',
      language: 'en',
    },
    {
      text: '駅は学校の近くにあります。',
      reading: 'えきは がっこうの ちかくに あります。',
      meaning: 'The station is near the school.',
      language: 'en',
    },
  ],
  町: [
    {
      text: '町は賑やかです。',
      reading: 'まちは にぎやかです。',
      meaning: 'The town is lively.',
      language: 'en',
    },
    {
      text: 'この町は静かです。',
      reading: 'この まちは しずかです。',
      meaning: 'This town is quiet.',
      language: 'en',
    },
  ],
  村: [
    {
      text: '村に郵便局があります。',
      reading: 'むらに ゆうびんきょくが あります。',
      meaning: 'There is a post office in the village.',
      language: 'en',
    },
    {
      text: '村の人々は親切です。',
      reading: 'むらの ひとびとは しんせつです。',
      meaning: 'The villagers are kind.',
      language: 'en',
    },
  ],
  市: [
    {
      text: '市庁前に公園があります。',
      reading: 'しちょうまえに こうえんが あります。',
      meaning: 'There is a park in front of city hall.',
      language: 'en',
    },
    {
      text: '市の人口が増えました。',
      reading: 'しの じんこうが ふえました。',
      meaning: "The city's population increased.",
      language: 'en',
    },
  ],
  県: [
    {
      text: '県庁は駅の近くです。',
      reading: 'けんちょうは えきの ちかくです。',
      meaning: 'The prefectural office is near the station.',
      language: 'en',
    },
    {
      text: 'この県は海が有名です。',
      reading: 'この けんは うみが ゆうめいです。',
      meaning: 'This prefecture is famous for its sea.',
      language: 'en',
    },
  ],
  外: [
    {
      text: '外に遊びに出ます。',
      reading: 'そとに あそびに でます。',
      meaning: 'I go out to play.',
      language: 'en',
    },
    {
      text: '風邪を引いて外出できません。',
      reading: 'かぜを ひいて がいしゅつ できません。',
      meaning: 'I have a cold and cannot go out.',
      language: 'en',
    },
  ],
  高: [
    {
      text: 'この山は高いです。',
      reading: 'この やまは たかいです。',
      meaning: 'This mountain is tall.',
      language: 'en',
    },
    {
      text: '高いビルが建っています。',
      reading: 'たかい びるが たっています。',
      meaning: 'There are tall buildings.',
      language: 'en',
    },
  ],
  安: [
    {
      text: 'この店は安いです。',
      reading: 'この みせは やすいです。',
      meaning: 'This store is cheap.',
      language: 'en',
    },
    {
      text: '安い本を買いました。',
      reading: 'やすい ほんを かいました。',
      meaning: 'I bought a cheap book.',
      language: 'en',
    },
  ],
  新: [
    {
      text: '新しい靴を買いました。',
      reading: 'あたらしい くつを かいました。',
      meaning: 'I bought new shoes.',
      language: 'en',
    },
    {
      text: '新幹線で行きます。',
      reading: 'しんかんせんで いきます。',
      meaning: 'I go by bullet train.',
      language: 'en',
    },
  ],
  古: [
    {
      text: 'この寺は古いです。',
      reading: 'この てらは ふるいです。',
      meaning: 'This temple is old.',
      language: 'en',
    },
    {
      text: '古い本を読んだことがあります。',
      reading: 'ふるい ほんを よんだ ことが あります。',
      meaning: 'I have read an old book.',
      language: 'en',
    },
  ],
  長: [
    {
      text: '長い川が流れます。',
      reading: 'ながいかわが ながれます。',
      meaning: 'A long river flows.',
      language: 'en',
    },
    {
      text: '校長先生と話しました。',
      reading: 'こうちょうせんせいと はなしました。',
      meaning: 'I spoke with the principal.',
      language: 'en',
    },
  ],
  多: [
    {
      text: '多分雨が降ります。',
      reading: 'たぶん あめが ふります。',
      meaning: 'It will probably rain.',
      language: 'en',
    },
    {
      text: '多くの本があります。',
      reading: 'おおくの ほんが あります。',
      meaning: 'There are many books.',
      language: 'en',
    },
  ],
  青: [
    {
      text: '青い空です。',
      reading: 'あおい そらです。',
      meaning: 'It is a blue sky.',
      language: 'en',
    },
    {
      text: '青いりんごを買いました。',
      reading: 'あおい りんごを かいました。',
      meaning: 'I bought a green apple.',
      language: 'en',
    },
  ],
  赤: [
    {
      text: '赤い花が咲いています。',
      reading: 'あかい はなが さいています。',
      meaning: 'Red flowers are blooming.',
      language: 'en',
    },
    {
      text: '赤い車です。',
      reading: 'あかい くるまです。',
      meaning: 'It is a red car.',
      language: 'en',
    },
  ],
  食: [
    {
      text: '食堂で食べます。',
      reading: 'しょくどうで たべます。',
      meaning: 'I eat at the cafeteria.',
      language: 'en',
    },
    {
      text: '食べ物が好きです。',
      reading: 'たべものが すきです。',
      meaning: 'I like food.',
      language: 'en',
    },
  ],
  車: [
    {
      text: '車で行きます。',
      reading: 'くるまで いきます。',
      meaning: 'I go by car.',
      language: 'en',
    },
    {
      text: '車が止まっています。',
      reading: 'くるまが とまっています。',
      meaning: 'A car is parked.',
      language: 'en',
    },
  ],
  左: [
    {
      text: '左に曲がります。',
      reading: 'ひだりに まがります。',
      meaning: 'I turn left.',
      language: 'en',
    },
    {
      text: '左手に時計があります。',
      reading: 'ひだりてに とけいが あります。',
      meaning: 'There is a watch on my left hand.',
      language: 'en',
    },
  ],
  右: [
    {
      text: '右に曲がります。',
      reading: 'みぎに まがります。',
      meaning: 'I turn right.',
      language: 'en',
    },
    {
      text: '右の部屋は空いています。',
      reading: 'みぎの へやは あいています。',
      meaning: 'The right room is free.',
      language: 'en',
    },
  ],
  毎: [
    {
      text: '毎朝六時に起きます。',
      reading: 'まいあさ ろくじに おきます。',
      meaning: 'I get up at six every morning.',
      language: 'en',
    },
    {
      text: '毎日日本語を勉強します。',
      reading: 'まいにち にほんごを べんきょうします。',
      meaning: 'I study Japanese every day.',
      language: 'en',
    },
  ],
  知: [
    {
      text: '知っています。',
      reading: 'しっています。',
      meaning: 'I know.',
      language: 'en',
    },
    {
      text: '彼の名前を知りません。',
      reading: 'かれの なまえを しりません。',
      meaning: "I don't know his name.",
      language: 'en',
    },
  ],
  思: [
    {
      text: '思います。',
      reading: 'おもいます。',
      meaning: 'I think.',
      language: 'en',
    },
    {
      text: '良いと思います。',
      reading: 'いいと おもいます。',
      meaning: 'I think it is good.',
      language: 'en',
    },
  ],
  売: [
    {
      text: '店で野菜を売っています。',
      reading: 'みせで やさいを うっています。',
      meaning: 'The store sells vegetables.',
      language: 'en',
    },
    {
      text: '売り場は一階にあります。',
      reading: 'うりばは いっかいに あります。',
      meaning: 'The sales floor is on the first floor.',
      language: 'en',
    },
  ],
  言: [
    {
      text: '「ありがとう」と言いました。',
      reading: '「ありがとう」と いいました。',
      meaning: 'I said "thank you".',
      language: 'en',
    },
    {
      text: '言葉は大切です。',
      reading: 'ことばは たいせつです。',
      meaning: 'Words are important.',
      language: 'en',
    },
  ],
  始: [
    {
      text: '授業が始まります。',
      reading: 'じゅぎょうが はじまります。',
      meaning: 'Class begins.',
      language: 'en',
    },
    {
      text: '春が始まりました。',
      reading: 'はるが はじまりました。',
      meaning: 'Spring has begun.',
      language: 'en',
    },
  ],
  電: [
    {
      text: '電車で行きます。',
      reading: 'でんしゃで いきます。',
      meaning: 'I go by train.',
      language: 'en',
    },
    {
      text: '電話をかけます。',
      reading: 'でんわを かけます。',
      meaning: 'I make a phone call.',
      language: 'en',
    },
  ],
  音: [
    {
      text: 'テレビの音を小さくしてください。',
      reading: 'てれびの おとを ちいさく してください。',
      meaning: 'Please turn down the TV sound.',
      language: 'en',
    },
    {
      text: 'うるさい音がします。',
      reading: 'うるさい おとが します。',
      meaning: 'There is a loud noise.',
      language: 'en',
    },
  ],
  通: [
    {
      text: '道を通ります。',
      reading: 'みちを とおります。',
      meaning: 'I pass through the road.',
      language: 'en',
    },
    {
      text: 'この道は通行できません。',
      reading: 'この みちは つうこう できません。',
      meaning: 'You cannot go through this road.',
      language: 'en',
    },
  ],
  門: [
    {
      text: '校門は大きくありません。',
      reading: 'こうもんは おおきく ありません。',
      meaning: 'The school gate is not big.',
      language: 'en',
    },
    {
      text: '門の前に人がいます。',
      reading: 'もんの まえに ひとが います。',
      meaning: 'There is a person in front of the gate.',
      language: 'en',
    },
  ],
  歩: [
    {
      text: '公園を歩きます。',
      reading: 'こうえんを あるきます。',
      meaning: 'I walk in the park.',
      language: 'en',
    },
    {
      text: '五分歩きます。',
      reading: 'ごふん あるきます。',
      meaning: 'I walk for five minutes.',
      language: 'en',
    },
  ],
  番: [
    {
      text: '三番目に並びます。',
      reading: 'さんばんめに ならびます。',
      meaning: 'I line up third.',
      language: 'en',
    },
    {
      text: '番号を書きます。',
      reading: 'ばんごうを かきます。',
      meaning: 'I write the number.',
      language: 'en',
    },
  ],
  近: [
    {
      text: '駅は家から近いです。',
      reading: 'えきは いえから ちかいです。',
      meaning: 'The station is near my house.',
      language: 'en',
    },
    {
      text: '近くにレストランがあります。',
      reading: 'ちかくに れすとらんが あります。',
      meaning: 'There is a restaurant nearby.',
      language: 'en',
    },
  ],
  遠: [
    {
      text: '遠い町まで行きます。',
      reading: 'とおいまちまで いきます。',
      meaning: 'I go to a distant town.',
      language: 'en',
    },
    {
      text: '遠くの山が見えます。',
      reading: 'とおくの やまが みえます。',
      meaning: 'I can see distant mountains.',
      language: 'en',
    },
  ],
  朝: [
    {
      text: '朝早く起きます。',
      reading: 'あさはやく おきます。',
      meaning: 'I get up early in the morning.',
      language: 'en',
    },
    {
      text: '朝ご飯を食べます。',
      reading: 'あさごはんを たべます。',
      meaning: 'I eat breakfast.',
      language: 'en',
    },
  ],
  春: [
    {
      text: '春は暖かいです。',
      reading: 'はるは あたたかいです。',
      meaning: 'Spring is warm.',
      language: 'en',
    },
    {
      text: '春に桜が咲きます。',
      reading: 'はるに さくらが さきます。',
      meaning: 'Cherry blossoms bloom in spring.',
      language: 'en',
    },
  ],
  夏: [
    {
      text: '夏は暑いです。',
      reading: 'なつは あついです。',
      meaning: 'Summer is hot.',
      language: 'en',
    },
    {
      text: '夏に海へ行きます。',
      reading: 'なつに うみへ いきます。',
      meaning: 'I go to the sea in summer.',
      language: 'en',
    },
  ],
  秋: [
    {
      text: '秋は涼しいです。',
      reading: 'あきは すずしいです。',
      meaning: 'Autumn is cool.',
      language: 'en',
    },
    {
      text: '秋に紅葉を見ます。',
      reading: 'あきに こうようを みます。',
      meaning: 'I see autumn leaves in autumn.',
      language: 'en',
    },
  ],
  冬: [
    {
      text: '冬は寒いです。',
      reading: 'ふゆは さむいです。',
      meaning: 'Winter is cold.',
      language: 'en',
    },
    {
      text: '冬に雪が降ります。',
      reading: 'ふゆに ゆきが ふります。',
      meaning: 'It snows in winter.',
      language: 'en',
    },
  ],
  海: [
    {
      text: '海で泳ぎます。',
      reading: 'うみで およぎます。',
      meaning: 'I swim in the sea.',
      language: 'en',
    },
    {
      text: '海は青いです。',
      reading: 'うみは あおいです。',
      meaning: 'The sea is blue.',
      language: 'en',
    },
  ],
  夜: [
    {
      text: '夜は静かです。',
      reading: 'よるは しずかです。',
      meaning: 'The night is quiet.',
      language: 'en',
    },
    {
      text: '夜遅くまで勉強します。',
      reading: 'よる おそくまで べんきょうします。',
      meaning: 'I study late at night.',
      language: 'en',
    },
  ],
  教: [
    {
      text: '先生が生徒に教えます。',
      reading: 'せんせいが せいと におしえます。',
      meaning: 'The teacher teaches the students.',
      language: 'en',
    },
    {
      text: '日本語を教えてください。',
      reading: 'にほんごを おしえて ください。',
      meaning: 'Please teach me Japanese.',
      language: 'en',
    },
  ],
  手: [
    {
      text: '手を洗います。',
      reading: 'てを あらいます。',
      meaning: 'I wash my hands.',
      language: 'en',
    },
    {
      text: '右手にペンを持ちます。',
      reading: 'みぎてに ぺんを もちます。',
      meaning: 'I hold a pen in my right hand.',
      language: 'en',
    },
  ],
  足: [
    {
      text: '足で歩きます。',
      reading: 'あしで あるきます。',
      meaning: 'I walk on foot.',
      language: 'en',
    },
    {
      text: '足が疲れました。',
      reading: 'あしが つかれました。',
      meaning: 'My legs are tired.',
      language: 'en',
    },
  ],
  立: [
    {
      text: '立ちます。',
      reading: 'たちます。',
      meaning: 'I stand up.',
      language: 'en',
    },
    {
      text: 'この建物は立派です。',
      reading: 'この たてものは りっぱです。',
      meaning: 'This building is impressive.',
      language: 'en',
    },
  ],
  休: [
    {
      text: '今日は休みです。',
      reading: 'きょうは やすみです。',
      meaning: 'Today is a holiday.',
      language: 'en',
    },
    {
      text: 'ここで休みましょう。',
      reading: 'ここで やすみましょう。',
      meaning: "Let's rest here.",
      language: 'en',
    },
  ],
  天: [
    {
      text: '天気がいいです。',
      reading: 'てんきが いいです。',
      meaning: 'The weather is good.',
      language: 'en',
    },
    {
      text: '天気予報を見ます。',
      reading: 'てんきよほうを みます。',
      meaning: 'I watch the weather forecast.',
      language: 'en',
    },
  ],
  気: [
    {
      text: '気持ちがいいです。',
      reading: 'きもちが いいです。',
      meaning: 'I feel good.',
      language: 'en',
    },
    {
      text: '元気にしましょう。',
      reading: 'げんきに しましょう。',
      meaning: "Let's be cheerful.",
      language: 'en',
    },
  ],
  空: [
    {
      text: '空が青いです。',
      reading: 'そらが あおいです。',
      meaning: 'The sky is blue.',
      language: 'en',
    },
    {
      text: '空に鳥が飛んでいます。',
      reading: 'そらに とりが とんでいます。',
      meaning: 'Birds are flying in the sky.',
      language: 'en',
    },
  ],
  花: [
    {
      text: '花が咲いています。',
      reading: 'はなが さいています。',
      meaning: 'Flowers are blooming.',
      language: 'en',
    },
    {
      text: '花を送ります。',
      reading: 'はなを おくります。',
      meaning: 'I send flowers.',
      language: 'en',
    },
  ],
  林: [
    {
      text: '林の中を歩きます。',
      reading: 'はやしの なかを あるきます。',
      meaning: 'I walk through the grove.',
      language: 'en',
    },
    {
      text: '林の向こうに村があります。',
      reading: 'はやしの むこうに むらが あります。',
      meaning: 'There is a village beyond the grove.',
      language: 'en',
    },
  ],
  森: [
    {
      text: '森に動物がいます。',
      reading: 'もりに どうぶつが います。',
      meaning: 'There are animals in the forest.',
      language: 'en',
    },
    {
      text: '森へ散歩します。',
      reading: 'もりへ さんぽします。',
      meaning: 'I take a walk in the forest.',
      language: 'en',
    },
  ],
  男: [
    {
      text: '男の子が公園で遊びます。',
      reading: 'おとこのこが こうえんで あそびます。',
      meaning: 'A boy plays in the park.',
      language: 'en',
    },
    {
      text: 'あの男性は先生です。',
      reading: 'あの だんせいは せんせいです。',
      meaning: 'That man is a teacher.',
      language: 'en',
    },
  ],
  女: [
    {
      text: '女の子が本を読んでいます。',
      reading: 'おんなのこが ほんを よんでいます。',
      meaning: 'A girl is reading a book.',
      language: 'en',
    },
    {
      text: '女性が親切にしてくれました。',
      reading: 'じょせいが しんせつに してくれました。',
      meaning: 'A woman was kind to me.',
      language: 'en',
    },
  ],
  聞: [
    {
      text: '先生の話を聞きます。',
      reading: 'せんせいの はなしを ききます。',
      meaning: "I listen to the teacher's talk.",
      language: 'en',
    },
    {
      text: '音楽を聞きます。',
      reading: 'おんがくを ききます。',
      meaning: 'I listen to music.',
      language: 'en',
    },
  ],
  問: [
    {
      text: '質問があります。',
      reading: 'しつもんが あります。',
      meaning: 'I have a question.',
      language: 'en',
    },
    {
      text: '先生に質問します。',
      reading: 'せんせいに しつもんします。',
      meaning: 'I ask the teacher a question.',
      language: 'en',
    },
  ],
  東: [
    {
      text: '東へ歩きます。',
      reading: 'ひがしへ あるきます。',
      meaning: 'I walk east.',
      language: 'en',
    },
    {
      text: '東京は日本の首都です。',
      reading: 'とうきょうは にほんの しゅとです。',
      meaning: 'Tokyo is the capital of Japan.',
      language: 'en',
    },
  ],
  内: [
    {
      text: '家の内は暖かいです。',
      reading: 'いえの うちは あたたかいです。',
      meaning: 'It is warm inside the house.',
      language: 'en',
    },
    {
      text: '部屋の内に人がいます。',
      reading: 'へやの うちに ひとが います。',
      meaning: 'There is a person inside the room.',
      language: 'en',
    },
  ],
  間: [
    {
      text: '二つの家の間に木があります。',
      reading: 'ふたつの いえの あいだに きが あります。',
      meaning: 'There is a tree between two houses.',
      language: 'en',
    },
    {
      text: '一週間でできます。',
      reading: 'いっしゅうかんで できます。',
      meaning: 'It can be done in a week.',
      language: 'en',
    },
  ],
  円: [
    {
      text: '五百円の飲み物です。',
      reading: 'ごひゃくえんの のみものです。',
      meaning: 'It is a 500-yen drink.',
      language: 'en',
    },
    {
      text: '円は日本の通貨です。',
      reading: 'えんは にほんの つうかです。',
      meaning: "The yen is Japan's currency.",
      language: 'en',
    },
  ],
  少: [
    {
      text: '少し休みましょう。',
      reading: 'すこし やすみましょう。',
      meaning: "Let's rest a little.",
      language: 'en',
    },
    {
      text: '少し食べました。',
      reading: 'すこし たべました。',
      meaning: 'I ate a little.',
      language: 'en',
    },
  ],
  白: [
    {
      text: '白いシャツです。',
      reading: 'しろい しゃつです。',
      meaning: 'It is a white shirt.',
      language: 'en',
    },
    {
      text: '雪は白いです。',
      reading: 'ゆきは しろいです。',
      meaning: 'Snow is white.',
      language: 'en',
    },
  ],
  黒: [
    {
      text: '黒い猫です。',
      reading: 'くろい ねこです。',
      meaning: 'It is a black cat.',
      language: 'en',
    },
    {
      text: '黒い傘を忘れました。',
      reading: 'くろい かさを わすれました。',
      meaning: 'I forgot my black umbrella.',
      language: 'en',
    },
  ],
  考: [
    {
      text: '考えます。',
      reading: 'かんがえます。',
      meaning: 'I think.',
      language: 'en',
    },
    {
      text: '考えてから決めます。',
      reading: 'かんがえてから きめます。',
      meaning: 'I decide after thinking.',
      language: 'en',
    },
  ],
  何: [
    {
      text: '何ですか。',
      reading: 'なんですか。',
      meaning: 'What is it?',
      language: 'en',
    },
    {
      text: '何を食べますか。',
      reading: 'なにを たべますか。',
      meaning: 'What will you eat?',
      language: 'en',
    },
  ],
  買: [
    {
      text: '本を買います。',
      reading: 'ほんを かいます。',
      meaning: 'I buy a book.',
      language: 'en',
    },
    {
      text: 'スーパーで野菜を買います。',
      reading: 'すーぱーで やさいを かいます。',
      meaning: 'I buy vegetables at the supermarket.',
      language: 'en',
    },
  ],
};
