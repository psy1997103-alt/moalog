import { SupportedLanguage } from '../types';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  flag: string;
  regionType: 'native' | 'english' | 'non_english';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ko', label: '한국어', nativeLabel: '한국어', flag: '🇰🇷', regionType: 'non_english' },
  { code: 'en', label: '영어', nativeLabel: 'English', flag: '🇺🇸', regionType: 'english' },
  { code: 'zh', label: '중국어', nativeLabel: '简体中文', flag: '🇨🇳', regionType: 'non_english' },
  { code: 'ja', label: '일본어', nativeLabel: '日本語', flag: '🇯🇵', regionType: 'non_english' },
  { code: 'vi', label: '베트남어', nativeLabel: 'Tiếng Việt', flag: '🇻🇳', regionType: 'non_english' },
  { code: 'th', label: '태국어', nativeLabel: 'ไทย', flag: '🇹🇭', regionType: 'non_english' },
  { code: 'id', label: '인도네시아어', nativeLabel: 'Bahasa Indonesia', flag: '🇮🇩', regionType: 'non_english' },
  { code: 'fr', label: '프랑스어', nativeLabel: 'Français', flag: '🇫🇷', regionType: 'non_english' },
  { code: 'es', label: '스페인어', nativeLabel: 'Español', flag: '🇪🇸', regionType: 'non_english' },
  { code: 'de', label: '독일어', nativeLabel: 'Deutsch', flag: '🇩🇪', regionType: 'non_english' },
  { code: 'pt', label: '포르투갈어', nativeLabel: 'Português', flag: '🇵🇹', regionType: 'non_english' },
  { code: 'it', label: '이탈리아어', nativeLabel: 'Italiano', flag: '🇮🇹', regionType: 'non_english' },
  { code: 'ru', label: '러시아어', nativeLabel: 'Русский', flag: '🇷🇺', regionType: 'non_english' },
];

export interface SpeciesNameTranslations {
  ko: string;
  en: string;
  zh: string;
  ja: string;
  fr: string;
  es: string;
  de: string;
  vi?: string;
  th?: string;
  id?: string;
  pt?: string;
  it?: string;
  ru?: string;
}

export const SPECIES_TRANSLATION_MAP: Record<string, SpeciesNameTranslations> = {
  // 조류 (Birds)
  '서양민들레': { ko: '서양민들레', en: 'Common Dandelion', zh: '西洋蒲公英', ja: 'セイヨウタンポポ', fr: 'Pissenlit commun', es: 'Diente de león', de: 'Gewöhnlicher Löwenzahn' },
  '직박구리': { ko: '직박구리', en: 'Brown-eared Bulbul', zh: '栗耳短脚鹎', ja: 'ヒヨドリ', fr: 'Bulbul à oreilles brunes', es: 'Bulbul orejipardo', de: 'Braunohrbülbül' },
  '왕벚나무': { ko: '왕벚나무', en: 'King Cherry', zh: '染井吉野樱', ja: 'ソメイヨシノ', fr: 'Cerisier du Japon', es: 'Cerezo de flor japonés', de: 'Yoshino-Kirsche' },
  '호랑나비': { ko: '호랑나비', en: 'Asian Swallowtail', zh: '柑橘凤蝶', ja: 'ナミアゲハ', fr: 'Grand porte-queue asiatique', es: 'Mariposa cola de golondrina asiática', de: 'Asiatischer Schwalbenschwanz' },
  '다람쥐': { ko: '다람쥐', en: 'Siberian Chipmunk', zh: '花栗鼠', ja: 'シマリス', fr: 'Tamia de Sibérie', es: 'Ardilla coreana', de: 'Burunduk' },
  '참새': { ko: '참새', en: 'Eurasian Tree Sparrow', zh: '麻雀', ja: 'スズメ', fr: 'Moineau friquet', es: 'Gorrión molinero', de: 'Feldsperling' },
  '몬스테라 델리시오사': { ko: '몬스테라 델리시오사', en: 'Swiss Cheese Plant', zh: '龟背竹', ja: 'モンステラ', fr: 'Monstera délicieuse', es: 'Costilla de Adán', de: 'Köstliches Fensterblatt' },
  '유럽 울새 (로빈)': { ko: '유럽 울새 (로빈)', en: 'European Robin', zh: '欧亚鸲', ja: 'ヨーロッパコマドリ', fr: 'Rouge-gorge familier', es: 'Petirrojo europeo', de: 'Rotkehlchen' },
  '유럽 울새': { ko: '유럽 울새', en: 'European Robin', zh: '欧亚鸲', ja: 'ヨーロッパコマドリ', fr: 'Rouge-gorge familier', es: 'Petirrojo europeo', de: 'Rotkehlchen' },
  '청둥오리': { ko: '청둥오리', en: 'Mallard', zh: '绿头鸭', ja: 'マガモ', fr: 'Canard colvert', es: 'Ánade azulón', de: 'Stockente' },
  '청띠제비나비': { ko: '청띠제비나비', en: 'Common Bluebottle', zh: '青凤蝶', ja: 'アオスジアゲハ', fr: 'Voilier bleu', es: 'Mariposa azul común', de: 'Blauflaschen-Schwalbenschwanz' },
  '비단잉어': { ko: '비단잉어', en: 'Fancy Carp (Koi)', zh: '锦鲤', ja: 'ニシキゴイ', fr: 'Carpe koï', es: 'Carpa koi', de: 'Koi-Karpfen' },
  '유혈목이 (꽃뱀)': { ko: '유혈목이 (꽃뱀)', en: 'Tiger Keelback', zh: '虎斑颈槽蛇', ja: 'ヤマカガシ', fr: 'Serpent tigre', es: 'Culebra tigre japonesa', de: 'Tigernatter' },
  '유혈목이': { ko: '유혈목이', en: 'Tiger Keelback', zh: '虎斑颈槽蛇', ja: 'ヤマカガシ', fr: 'Serpent tigre', es: 'Culebra tigre japonesa', de: 'Tigernatter' },
  '청개구리': { ko: '청개구리', en: 'Japanese Tree Frog', zh: '日本雨蛙', ja: 'ニホンアマガエル', fr: 'Rainette du Japon', es: 'Ranita de San Antonio japonesa', de: 'Japanischer Laubfrosch' },
  '명주달팽이': { ko: '명주달팽이', en: 'Korean Land Snail', zh: '朝鲜巴蜗牛', ja: 'ウスカワマイマイ', fr: 'Escargot terrestre coréen', es: 'Caracol terrestre coreano', de: 'Koreanische Landschnecke' },
  '무당벌레': { ko: '무당벌레', en: 'Asian Lady Beetle', zh: '异色瓢虫', ja: 'ナミテントウ', fr: 'Coccinelle asiatique', es: 'Mariquita asiática', de: 'Asiatischer Marienkäfer' },
  '느타리버섯': { ko: '느타리버섯', en: 'Oyster Mushroom', zh: '平菇', ja: 'ヒラタケ', fr: 'Pleurote en huître', es: 'Seta de ostra', de: 'Austern-Seitling' },
  '광대버섯': { ko: '광대버섯', en: 'Fly Agaric', zh: '毒蝇伞', ja: 'ベニテングタケ', fr: 'Amanite tue-mouches', es: 'Matamoscas', de: 'Fliegenpilz' },
  '무당거미': { ko: '무당거미', en: 'Joro Spider', zh: '棒络新妇', ja: 'ジョロウグモ', fr: 'Araignée Joro', es: 'Araña Joro', de: 'Joro-Spinne' },
  '다슬기': { ko: '다슬기', en: 'Semisulcospira Snail', zh: '放逸短沟蜷', ja: 'カワニナ', fr: 'Escargot d’eau douce coréen', es: 'Caracol fluvial coreano', de: 'Süßwasserschnecke' },
  '참가재': { ko: '참가재', en: 'Korean Freshwater Crayfish', zh: '东北黑螯虾', ja: 'ニホンザリガニ', fr: 'Écrevisse de Corée', es: 'Cangrejo de río coreano', de: 'Koreanischer Flusskrebs' },
  '토끼풀': { ko: '토끼풀', en: 'White Clover', zh: '白车轴草', ja: 'シロツメクサ', fr: 'Trèfle blanc', es: 'Trébol blanco', de: 'Weiß-Klee' },
  '소나무': { ko: '소나무', en: 'Korean Red Pine', zh: '赤松', ja: 'アカマツ', fr: 'Pin rouge du Japon', es: 'Pino rojo japonés', de: 'Japanische Rotkiefer' },
  '참게': { ko: '참게', en: 'Chinese Mitten Crab', zh: '中华绒螯蟹', ja: 'モクズガニ', fr: 'Crabe chinois', es: 'Cangrejo chino', de: 'Chinesische Wollhandkrabbe' },
  '붉은사슴뿔버섯': { ko: '붉은사슴뿔버섯', en: 'Poison Fire Coral', zh: '火红毒角菌', ja: 'カエンタケ', fr: 'Corail de feu vénéneux', es: 'Coral de fuego venenoso', de: 'Feuerkoralle' },
  '독우산광대버섯': { ko: '독우산광대버섯', en: 'Destroying Angel', zh: '鳞柄白毒鹅膏', ja: 'ドクツルタケ', fr: 'Amanite vireuse', es: 'Cicuta blanca', de: 'Kegelhütiger Knollenblätterpilz' },
  '송이버섯': { ko: '송이버섯', en: 'Matsutake Mushroom', zh: '松茸', ja: 'マツタケ', fr: 'Champignon Matsutaké', es: 'Hongo Matsutake', de: 'Kiefernwald-Egerling' },
  '영지버섯': { ko: '영지버섯', en: 'Lingzhi Mushroom / Reishi', zh: '灵芝', ja: 'マンgrouped', fr: 'Reishi / Ganoderme luisant', es: 'Hongo Reishi', de: 'Glänzender Lackporling' },
  '쉬리': { ko: '쉬리', en: 'Korean Shiner', zh: '韩鲟鲴', ja: 'ヤチウグイ', fr: 'Shiner de Corée', es: 'Carpita coreana', de: 'Koreanischer Elritze' },
  '각시붕어': { ko: '각시붕어', en: 'Korean Bitterling', zh: '高体鳑鲏', ja: 'バラタナゴ', fr: 'Bouvière de Corée', es: 'Pez amargo coreano', de: 'Koreanischer Bitterling' },
  '꺽지': { ko: '꺽지', en: 'Korean Perch', zh: '短体鳜', ja: 'コウライオ야ニラミ', fr: 'Perche coréenne', es: 'Perca coreana', de: 'Koreanischer Buntbarsch' },
  '쏘가리': { ko: '쏘가리', en: 'Golden Mandarin Fish', zh: '鳜鱼', ja: 'コウライケツギョ', fr: 'Poisson mandarin léopard', es: 'Pez mandarín chino', de: 'Flussmandarinfisch' },
  '버들치': { ko: '버들치', en: 'Chinese Minnow', zh: '洛氏鱥', ja: 'アブラハヤ', fr: 'Vairon d’Asie', es: 'Piscardón asiático', de: 'Asiatische Elritze' },
  '은어': { ko: '은어', en: 'Ayu Sweetfish', zh: '香鱼', ja: 'アユ', fr: 'Ayu (Poisson doux)', es: 'Pez dulce Ayu', de: 'Ayu-Fisch' },
  '왜가리': { ko: '왜가리', en: 'Grey Heron', zh: '苍鹭', ja: 'アオサギ', fr: 'Héron cendré', es: 'Garza real', de: 'Graureiher' },
  '물총새': { ko: '물총새', en: 'Common Kingfisher', zh: '普通翠鸟', ja: 'カワセミ', fr: 'Martin-pêcheur d’Europe', es: 'Martín pescador común', de: 'Eisvogel' },
  '원앙': { ko: '원앙', en: 'Mandarin Duck', zh: '鸳鸯', ja: 'オシドリ', fr: 'Canard mandarin', es: 'Pato mandarín', de: 'Mandarinente' },
  '개나리': { ko: '개나리', en: 'Korean Goldenbell', zh: '朝鲜连翘', ja: 'チョウセンレンギョウ', fr: 'Forsythia de Corée', es: 'Campana dorada coreana', de: 'Koreanische Forsythie' },
  '문주란': { ko: '문주란', en: 'Poison Bulb', zh: '文殊兰', ja: 'ハマユウ', fr: 'Lis araignée', es: 'Lirio araña', de: 'Hakenlilie' },
  '청설모': { ko: '청설모', en: 'Eurasian Red Squirrel', zh: '欧亚红松鼠', ja: 'キタリス', fr: 'Écureuil roux', es: 'Ardilla roja', de: 'Eichhörnchen' },
  '너구리': { ko: '너구리', en: 'Raccoon Dog', zh: '貉', ja: 'タヌキ', fr: 'Chien viverrin', es: 'Tanuki / Perro mapache', de: 'Marderhund' },
  '배추흰나비': { ko: '배추흰나비', en: 'Small White', zh: '菜粉蝶', ja: 'モンシロチョウ', fr: 'Piéride du chou', es: 'Blanquita de la col', de: 'Kleiner Kohlweißling' },
  '서양꿀벌': { ko: '서양꿀벌', en: 'Western Honeybee', zh: '意大利蜜蜂', ja: 'セイヨウミツバチ', fr: 'Abeille européenne', es: 'Abeja melífera europea', de: 'Westliche Honigbiene' },
  '토코투칸 (큰부리새)': { ko: '토코투칸 (큰부리새)', en: 'Toco Toucan', zh: '巨嘴鸟', ja: 'オニオオハシ', fr: 'Toucan toco', es: 'Tucán toco', de: 'Riesentukan' },
  '토코투칸': { ko: '토코투칸', en: 'Toco Toucan', zh: '巨嘴鸟', ja: 'オニオオハシ', fr: 'Toucan toco', es: 'Tucán toco', de: 'Riesentukan' },
  '황제펭귄': { ko: '황제펭귄', en: 'Emperor Penguin', zh: '帝企鹅', ja: 'コウテイペンギン', fr: 'Manchot empereur', es: 'Pingüino emperador', de: 'Kaiserpinguin' },
  '붉은플라밍고 (카리브 홍학)': { ko: '붉은플라밍고 (카리브 홍학)', en: 'American Flamingo', zh: '美洲红鹳', ja: 'ベニイロフラミンゴ', fr: 'Flamant des Caraïbes', es: 'Flamenco americano', de: 'Kubaflamingo' },
  '흰머리수리 (미국 국조)': { ko: '흰머리수리 (미국 국조)', en: 'Bald Eagle', zh: '白头海雕', ja: 'ハクトウワシ', fr: 'Pygargue à tête blanche', es: 'Águila calva', de: 'Weißkopfseeadler' },
  '루비목벌새': { ko: '루비목벌새', en: 'Ruby-throated Hummingbird', zh: '红喉北蜂鸟', ja: 'ノドアカハチドリ', fr: 'Colibri à gorge rubis', es: 'Colibrí gorgirrubí', de: 'Rubinkehlkolibri' },
  '자이언트 판다': { ko: '자이언트 판다', en: 'Giant Panda', zh: '大熊猫', ja: 'ジャイアントパンダ', fr: 'Panda géant', es: 'Panda gigante', de: 'Großer Panda' },
  '아프리카 사자': { ko: '아프리카 사자', en: 'African Lion', zh: '非洲狮', ja: 'ライオン', fr: 'Lion d’Afrique', es: 'León africano', de: 'Afrikanischer Löwe' },
  '붉은캥거루': { ko: '붉은캥거루', en: 'Red Kangaroo', zh: '红大袋鼠', ja: 'アカカンガルー', fr: 'Kangourou roux', es: 'Canguro rojo', de: 'Rotes Riesenkänguru' },
  '호랑이꼬리여우원숭이 (링테일 리머)': { ko: '호랑이꼬리여우원숭이 (링테일 리머)', en: 'Ring-tailed Lemur', zh: '环尾狐猴', ja: 'ワオキツネザル', fr: 'Lémur catta', es: 'Lémur de cola anillada', de: 'Katta' },
  '팬서 카멜레온': { ko: '팬서 카멜레온', en: 'Panther Chameleon', zh: '豹变色龙', ja: 'パンサーカメレオン', fr: 'Caméléon panthère', es: 'Camaleón pantera', de: 'Pantherchamäleon' },
  '붉은눈나무개구리': { ko: '붉은눈나무개구리', en: 'Red-eyed Tree Frog', zh: '红眼树蛙', ja: 'アカメアマガエル', fr: 'Rainette aux yeux rouges', es: 'Rana arborícola de ojos rojos', de: 'Rotaugenlaubfrosch' },
  '흰동가리 (클라운피시)': { ko: '흰동가리 (클라운피시)', en: 'Ocellaris Clownfish', zh: '眼斑双锯鱼', ja: 'カクレクマノミ', fr: 'Poisson-clown à trois bandes', es: 'Pez payaso común', de: 'Echter Clownfisch' },
  '흰동가리': { ko: '흰동가리', en: 'Ocellaris Clownfish', zh: '眼斑双锯鱼', ja: 'カクレクマノミ', fr: 'Poisson-clown à trois bandes', es: 'Pez payaso común', de: 'Echter Clownfisch' },
  '고래상어': { ko: '고래상어', en: 'Whale Shark', zh: '鲸鲨', ja: 'ジンベエザメ', fr: 'Requin-baleine', es: 'Tiburón ballena', de: 'Walhai' },
  '대왕쥐가오리 (만타레이)': { ko: '대왕쥐가오리 (만타레이)', en: 'Giant Manta Ray', zh: '双吻前口蝠鲼', ja: 'オニイトマキエイ', fr: 'Raie manta géante', es: 'Manta gigante', de: 'Riesenmanta' },
  '블루 모르포 나비': { ko: '블루 모르포 나비', en: 'Blue Morpho Butterfly', zh: '闪蝶 (蓝摩尔福蝶)', ja: 'モルフォチョウ', fr: 'Morpho bleu', es: 'Mariposa morfo azul', de: 'Himmelsfalter' },
  '헤라클레스 장수풍뎅이': { ko: '헤라클레스 장수풍뎅이', en: 'Hercules Beetle', zh: '长戟大兜虫', ja: 'ヘラクレスオオカブト', fr: 'Dynaste Hercule', es: 'Escarabajo hércules', de: 'Herkuleskäfer' },
  '그랑디디에 바오밥나무': { ko: '그랑디디에 바오밥나무', en: 'Grandidier’s Baobab', zh: '大猴面包树', ja: 'グランディディエバオバブ', fr: 'Baobab de Grandidier', es: 'Baobab de Grandidier', de: 'Grandidier-Baobab' },
  '파리지옥': { ko: '파리지옥', en: 'Venus Flytrap', zh: '捕蝇草', ja: 'ハエトリグサ', fr: 'Dionée attrape-mouche', es: 'Atrapamoscas de Venus', de: 'Venusfliegenfalle' },
  '야자집게 (코코넛크랩)': { ko: '야자집게 (코코넛크랩)', en: 'Coconut Crab', zh: '椰子蟹', ja: 'ヤシガニ', fr: 'Crabe de cocotier', es: 'Cangrejo de los cocoteros', de: 'Palmendieb' },
  '블루드래곤 갯민숭달팽이': { ko: '블루드래곤 갯민숭달팽이', en: 'Blue Dragon / Sea Swallow', zh: '大西洋海神海蛞蝓', ja: 'アオミノウミウシ', fr: 'Glaucus atlantique / Dragon bleu', es: 'Dragón azul de mar', de: 'Blaue Ozeanschnecke' },
  // 반려동물 품종 (Domesticated Breeds)
  '진돗개': { ko: '진돗개', en: 'Korean Jindo', zh: '韩国珍岛犬', ja: '珍島犬', fr: 'Jindo coréen', es: 'Jindo coreano', de: 'Korea Jindo Dog' },
  '골든 리트리버': { ko: '골든 리트리버', en: 'Golden Retriever', zh: '金毛寻回犬', ja: 'ゴールデン・レトリーバー', fr: 'Golden Retriever', es: 'Golden Retriever', de: 'Golden Retriever' },
  '웰시 코기': { ko: '웰시 코기', en: 'Pembroke Welsh Corgi', zh: '威尔士柯基犬', ja: 'ウェルシュ・コーギー', fr: 'Welsh Corgi Pembroke', es: 'Welsh Corgi Pembroke', de: 'Welsh Corgi' },
  '시바견': { ko: '시바견', en: 'Shiba Inu', zh: '柴犬', ja: '柴犬', fr: 'Shiba Inu', es: 'Shiba Inu', de: 'Shiba Inu' },
  '푸들': { ko: '푸들', en: 'Poodle', zh: '贵宾犬', ja: 'プードル', fr: 'Caniche', es: 'Caniche', de: 'Pudel' },
  '말티즈': { ko: '말티즈', en: 'Maltese', zh: '马尔济斯犬', ja: 'マルチーズ', fr: 'Bichon maltais', es: 'Bichón maltés', de: 'Malteser' },
  '포메라니안': { ko: '포메라니안', en: 'Pomeranian', zh: '博美犬', ja: 'ポメラニアン', fr: 'Spitz nain', es: 'Pomerania', de: 'Zwergspitz' },
  '비숑 프리제': { ko: '비숑 프리제', en: 'Bichon Frise', zh: '比熊犬', ja: 'ビション・フリーゼ', fr: 'Bichon à poil frisé', es: 'Bichón frisé', de: 'Bichon Frisé' },
  '사모예드': { ko: '사모예드', en: 'Samoyed', zh: '萨摩耶犬', ja: 'サモエド', fr: 'Samoyède', es: 'Samoyedo', de: 'Samojede' },
  '닥스훈트': { ko: '닥스훈트', en: 'Dachshund', zh: '腊肠犬', ja: 'ダックスフンド', fr: 'Teckel', es: 'Teckel', de: 'Dackel' },
  '보더 콜리': { ko: '보더 콜리', en: 'Border Collie', zh: '边境牧羊犬', ja: 'ボーダー・コリー', fr: 'Border Collie', es: 'Border Collie', de: 'Border Collie' },
  '노바 스코샤 덕 톨링 리트리버': { ko: '노바 스코샤 덕 톨링 리트리버', en: 'Nova Scotia Duck Tolling Retriever', zh: '新斯科舍猎鸭寻回犬', ja: 'ノヴァ・スコシア・ダック・トーリング・レトリーバー', fr: 'Retriever de la Nouvelle-Écosse', es: 'Retriever de Nueva Escocia', de: 'Nova Scotia Duck Tolling Retriever' },
  '미니어처 핀셔': { ko: '미니어처 핀셔', en: 'Miniature Pinscher', zh: '迷你杜宾犬', ja: 'ミニチュア・ピンシャー', fr: 'Pinscher nain', es: 'Pinscher miniatura', de: 'Zwergpinscher' },
  '코리안 숏헤어': { ko: '코리안 숏헤어', en: 'Korean Shorthair Cat', zh: '韩国短毛猫', ja: '韓国短毛種', fr: 'Chat coréen à poil court', es: 'Gato coreano de pelo corto', de: 'Koreanisch Kurzhaar' },
  '러시안 블루': { ko: '러시안 블루', en: 'Russian Blue', zh: '俄罗斯蓝猫', ja: 'ロシアンブルー', fr: 'Bleu russe', es: 'Azul ruso', de: 'Russisch Blau' },
};

const POLYTYPIC_DOMESTIC_SCIENTIFIC_NAMES = new Set([
  'canis lupus familiaris',
  'canis familiaris',
  'felis catus',
  'felis silvestris catus',
  'bos taurus',
  'gallus gallus',
  'gallus gallus domesticus',
  'sus scrofa domesticus',
  'sus domesticus',
  'ovis aries',
  'capra hircus',
  'equus caballus',
  'equus ferus caballus',
  'columba livia',
  'carassius auratus',
  'oryctolagus cuniculus',
  'anas platyrhynchos domesticus',
  'cavia porcellus',
  'mesocricetus auratus',
  'phodopus sungorus',
  'melopsittacus undulatus',
  'nymphicus hollandicus',
]);

const DOMESTICATED_KOREAN_KEYWORD_REGEX =
  /(리트리버|비숑|말티즈|푸들|포메라니안|진돗개|시바견|웰시\s*코기|믹스견|닥스훈트|사모예드|보더\s*콜리|프렌치\s*불독|치와와|비글|시추|코리안\s*숏헤어|러시안\s*블루|스코티시\s*폴드|아메리칸\s*숏헤어|페르시안|집돼지|미니돼지|젖소|한우|집고양이|애완|반려견|반려묘|햄스터|기니피그|왕관앵무|잉꼬|금붕어|비단잉어|구피|베타|원예종|교배종|개량종)/;

export function normalizeKoreanCommonName(name?: string): string {
  if (!name) return '';
  return name.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function isPolytypicSharedScientificName(scientificName?: string): boolean {
  if (!scientificName) return false;
  const norm = scientificName.trim().toLowerCase().replace(/\s+/g, ' ');
  return POLYTYPIC_DOMESTIC_SCIENTIFIC_NAMES.has(norm);
}

export function isDomesticatedSpeciesOrBreed(sp?: {
  koreanName?: string;
  scientificName?: string;
}): boolean {
  if (!sp) return false;
  const ko = (sp.koreanName || '').trim();
  const sci = (sp.scientificName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Never mark true wild Sus scrofa ('멧돼지') as domesticated unless specifically domesticus/집돼지
  if (ko.includes('멧돼지') && !sci.includes('domesticus')) return false;
  if (isPolytypicSharedScientificName(sci)) return true;
  if (DOMESTICATED_KOREAN_KEYWORD_REGEX.test(ko)) return true;
  return false;
}

/**
 * Determine if two specimen records represent the exact same dex entry.
 * Prevents distinct domesticated breeds (e.g. '진돗개' vs '골든 리트리버' sharing Canis lupus familiaris)
 * or unrelated species with short substrings (e.g. '개' vs '개나리') from collapsing together.
 */
export function isSameSpecimenIdentity(
  a: { koreanName?: string; scientificName?: string },
  b: { koreanName?: string; scientificName?: string }
): boolean {
  const normKoA = normalizeKoreanCommonName(a.koreanName);
  const normKoB = normalizeKoreanCommonName(b.koreanName);
  const normSciA = (a.scientificName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normSciB = (b.scientificName || '').trim().toLowerCase().replace(/\s+/g, ' ');

  if (normKoA && normKoB && normKoA === normKoB) {
    return true;
  }

  if (normSciA && normSciB && normSciA === normSciB) {
    // Shared domesticated/polytypic scientific name: distinguish by breed/variety name when both exist
    if (isPolytypicSharedScientificName(normSciA)) {
      if (normKoA && normKoB) {
        return normKoA === normKoB;
      }
      return false;
    }
    // Non-polytypic species: only match if neither side specifies a distinctly different Korean name
    if (!normKoA || !normKoB) return true;
    return normKoA === normKoB;
  }

  return false;
}

/**
 * Clean helper to strip parenthesis notes like '유혈목이 (꽃뱀)' -> '유혈목이'
 */
function cleanKey(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').trim();
}

const SPECIES_NAME_CACHE_KEY = 'moalog_species_names_v1';
const runtimeSpeciesNameCache = new Map<string, Partial<Record<SupportedLanguage, string>>>();
let cacheLoadedFromStorage = false;

function ensureSpeciesNameCacheLoaded() {
  if (cacheLoadedFromStorage || typeof window === 'undefined') return;
  cacheLoadedFromStorage = true;
  try {
    const raw = localStorage.getItem(SPECIES_NAME_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [key, val] of Object.entries(parsed)) {
        if (val && typeof val === 'object') {
          runtimeSpeciesNameCache.set(key, val as Partial<Record<SupportedLanguage, string>>);
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistSpeciesNameCache() {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, Partial<Record<SupportedLanguage, string>>> = {};
    const entries = Array.from(runtimeSpeciesNameCache.entries()).slice(-500);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    localStorage.setItem(SPECIES_NAME_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSpeciesLookupKeys(specimen: {
  scientificName?: string;
  taxonId?: string | number;
  koreanName?: string;
}): string[] {
  const keys: string[] = [];
  if (specimen.scientificName && specimen.scientificName.trim()) {
    keys.push(`sci:${specimen.scientificName.trim().toLowerCase().replace(/\s+/g, ' ')}`);
  }
  if (specimen.taxonId !== undefined && specimen.taxonId !== null && String(specimen.taxonId).trim()) {
    keys.push(`tax:${String(specimen.taxonId).trim().toLowerCase()}`);
  }
  if (specimen.koreanName && specimen.koreanName.trim()) {
    keys.push(`ko:${specimen.koreanName.trim().toLowerCase()}`);
  }
  return keys;
}

/**
 * Register an on-demand localized species name (from iNaturalist/AI/Wikidata) keyed by unified scientificName/taxonId
 */
export function registerLocalizedSpeciesName(params: {
  scientificName?: string;
  taxonId?: string | number;
  koreanName?: string;
  language: SupportedLanguage;
  name: string;
}) {
  const cleanName = typeof params.name === 'string' ? params.name.trim() : '';
  if (!cleanName) return;
  ensureSpeciesNameCacheLoaded();
  const keys = buildSpeciesLookupKeys(params);
  if (keys.length === 0) return;

  let changed = false;
  for (const key of keys) {
    const existing = runtimeSpeciesNameCache.get(key) || {};
    if (existing[params.language] !== cleanName) {
      runtimeSpeciesNameCache.set(key, { ...existing, [params.language]: cleanName });
      changed = true;
    }
  }
  if (changed) {
    persistSpeciesNameCache();
  }
}

export function getCachedLocalizedSpeciesName(
  specimen: {
    scientificName?: string;
    taxonId?: string | number;
    koreanName?: string;
    localizedNames?: Partial<Record<SupportedLanguage, string>>;
  },
  lang: SupportedLanguage
): string | undefined {
  const inline = specimen.localizedNames?.[lang];
  if (inline && inline.trim()) return inline.trim();

  ensureSpeciesNameCacheLoaded();
  const keys = buildSpeciesLookupKeys(specimen);
  for (const key of keys) {
    const hit = runtimeSpeciesNameCache.get(key)?.[lang];
    if (hit && hit.trim()) return hit.trim();
  }
  return undefined;
}

/**
 * Find translation record for a specimen
 */
export function findSpeciesTranslation(name: string): SpeciesNameTranslations | null {
  if (!name) return null;
  const direct = SPECIES_TRANSLATION_MAP[name];
  if (direct) return direct;
  const cleaned = cleanKey(name);
  if (SPECIES_TRANSLATION_MAP[cleaned]) return SPECIES_TRANSLATION_MAP[cleaned];

  if (cleaned.length < 2) return null;

  for (const [key, val] of Object.entries(SPECIES_TRANSLATION_MAP)) {
    const cleanedKey = cleanKey(key);
    if (cleanedKey === cleaned) return val;
  }
  return null;
}

/**
 * Get the English common name for a specimen
 */
export function getSpeciesEnglishName(specimen: {
  koreanName?: string;
  scientificName?: string;
  taxonId?: string | number;
  englishName?: string;
  localizedNames?: Partial<Record<SupportedLanguage, string>>;
}): string {
  if (specimen.englishName) return specimen.englishName;
  const cachedEn = getCachedLocalizedSpeciesName(specimen, 'en');
  if (cachedEn) return cachedEn;
  const tr = findSpeciesTranslation(specimen.koreanName || '');
  if (tr?.en) return tr.en;
  return specimen.scientificName || specimen.koreanName || '';
}

/**
 * Get localized primary name according to selected language
 */
export function getSpeciesPrimaryName(
  specimen: {
    koreanName?: string;
    scientificName?: string;
    taxonId?: string | number;
    englishName?: string;
    localizedNames?: Partial<Record<SupportedLanguage, string>>;
  },
  lang: SupportedLanguage = 'ko'
): string {
  const fallback = specimen.koreanName || specimen.scientificName || '';
  if (lang === 'ko') {
    return specimen.localizedNames?.ko || fallback || getCachedLocalizedSpeciesName(specimen, 'ko') || '';
  }

  const cachedLocalized = getCachedLocalizedSpeciesName(specimen, lang);
  if (cachedLocalized) return cachedLocalized;

  const tr = findSpeciesTranslation(specimen.koreanName || '');
  if (tr && tr[lang]) return tr[lang];

  if (lang === 'en') {
    return specimen.englishName || tr?.en || specimen.scientificName || fallback;
  }

  // If translation for this language not found yet, return English or Korean name
  return tr?.en || specimen.englishName || fallback;
}

/**
 * Formatted display name taking into account user language setting and "영어이름 함께 보기" toggle
 * e.g. "서양민들레 (Common Dandelion)" or "서양민들레" or "Common Dandelion"
 */
export function formatSpeciesDisplayName(
  specimen: {
    koreanName?: string;
    scientificName?: string;
    taxonId?: string | number;
    englishName?: string;
    localizedNames?: Partial<Record<SupportedLanguage, string>>;
  },
  options?: {
    language?: SupportedLanguage;
    showEnglishNameWithLocal?: boolean;
    taxonomyDisplayMode?: 'common_first' | 'scientific_first';
    separator?: string;
  }
): string {
  const lang = options?.language || 'ko';
  const showEnglish = options?.showEnglishNameWithLocal !== false;
  const separator = options?.separator || ' ';

  if (options?.taxonomyDisplayMode === 'scientific_first' && specimen.scientificName) {
    return specimen.scientificName;
  }

  const primaryName = getSpeciesPrimaryName(specimen, lang);
  const englishName = getSpeciesEnglishName(specimen);

  // If user selected English, primary name is already English
  if (lang === 'en') {
    return primaryName;
  }

  // If non-English and "영어이름 함께 보기" is ON
  if (showEnglish && englishName && englishName !== primaryName) {
    return `${primaryName}${separator}(${englishName})`;
  }

  return primaryName;
}

export function getSpeciesTaxonomyCategoryLabel(category?: string): string {
  switch (category) {
    case 'birds':
      return '조류';
    case 'plants':
      return '식물';
    case 'mammals':
      return '포유류';
    case 'insects':
      return '곤충';
    case 'reptiles':
    case 'amphibians':
      return '양서·파충류';
    case 'fishes':
      return '어류';
    case 'fungi':
      return '균류';
    case 'arachnids':
    case 'mollusks':
    case 'crustaceans':
      return '무척추동물';
    default:
      return '기타';
  }
}

export function getLocalizedEcologyText(text: string, country: string = 'KR', lang: SupportedLanguage = 'ko'): string {
  if (!text) return '';
  if (country === 'KR' && lang === 'ko') return text;

  let res = text;
  if (country === 'US' || lang === 'en') {
    res = res
      .replace(/국립산림과학원/g, 'USDA Forest Service & Global Ecological Research')
      .replace(/국립생물자원관/g, 'Global Biodiversity Information Facility (GBIF)')
      .replace(/국립수목원/g, 'Global Botanical Gardens Network')
      .replace(/한라산/g, 'Native Temperate Mountain Ranges')
      .replace(/제주도/g, 'Native Region')
      .replace(/환경부/g, 'Environmental Protection Agency & IUCN')
      .replace(/자생/g, 'native distribution')
      .replace(/보전 연구/g, 'conservation research');
  } else if (country === 'JP' || lang === 'ja') {
    res = res
      .replace(/국립산림과학원/g, '森林総合研究所 (FFPRI)')
      .replace(/국립생물자원관/g, 'GBIF Japan Node')
      .replace(/국립수목원/g, '日本植物園協会')
      .replace(/한라산/g, '自生地山岳地帯')
      .replace(/제주도/g, '原産地')
      .replace(/환경省/g, '環境省')
      .replace(/자생/g, '自生')
      .replace(/보전 연구/g, '保全研究');
  } else if (country === 'CN' || lang === 'zh') {
    res = res
      .replace(/국립산림과학원/g, '中国林业科学研究院')
      .replace(/국립생물자원관/g, '中国科学院生物多样性委员会')
      .replace(/국립수목원/g, '中国国家植物园')
      .replace(/한라산/g, '原产地山地')
      .replace(/제주도/g, '原产地')
      .replace(/환경부/g, '环境保护部 및 IUCN')
      .replace(/자생/g, '原生')
      .replace(/보전 연구/g, '保护研究');
  }
  return res;
}

export const DOMESTIC_CORE_DEX_TOTAL = 2304;

export type SpecimenCatalogScope = 'domestic' | 'global_special';

const GLOBAL_SPECIAL_KEYWORD_REGEX =
  /(판다|사자|기린|캥거루|황제펭귄|플라밍고|홍학|토코투칸|흰머리수리|바오밥|야자집게|모르포|장수풍뎅이|흰동가리|고래상어|만타레이|파리지옥|유럽\s*울새|블루드래곤|여우원숭이|카멜레온|붉은눈나무개구리|코알라|라마|미어캣|침팬지|레서판다|백상아리|아프리카|아마존|마다가스카르|남극)/;

export function classifySpecimenCatalogScope(sp?: {
  koreanName?: string;
  scientificName?: string;
  habitatType?: string;
  locationCoord?: { mapScope?: string; country?: string };
}): SpecimenCatalogScope {
  if (!sp) return 'domestic';
  if (isDomesticatedSpeciesOrBreed(sp)) return 'global_special';
  if (sp.locationCoord?.mapScope === 'global') return 'global_special';
  const country = (sp.locationCoord?.country || '').trim();
  if (country && !/^(대한민국|한국|KR|South Korea|Korea)$/i.test(country)) {
    return 'global_special';
  }
  const hab = (sp.habitatType || '').trim();
  if (hab.includes('해외') || hab.includes('사육') || hab.includes('실내') || hab.includes('동물원') || hab.includes('수족관')) {
    return 'global_special';
  }
  if (GLOBAL_SPECIAL_KEYWORD_REGEX.test(sp.koreanName || '')) {
    return 'global_special';
  }
  return 'domestic';
}
