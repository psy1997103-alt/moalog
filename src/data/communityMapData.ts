import {
  CommunityMemo,
  ExplorerProfile,
  MapNotification,
  MemoReportReason,
  PublicSpecimenEntry,
  Specimen,
} from '../types';
import { obfuscateCoordinates, getProtectedRegionLabel } from '../utils/imagePrivacy';
import { KINGFISHER_PHOTO } from './specimenImages';
import { SPECIES_ECOLOGY_ENCYCLOPEDIA } from './hotspots';

export interface BioBlitzCenter {
  id: string;
  name: string;
  description: string;
  lat: number;
  lng: number;
  habitatType: string;
  country?: 'KR' | 'INTL';
  countryCode?: string;
  countryLabel?: string;
  isCustom?: boolean;
  createdAt?: string;
}

export const DEFAULT_NEUTRAL_CENTER: BioBlitzCenter = {
  id: 'neutral-center',
  name: '현재 지도 주변',
  description: '지도를 움직이거나 지역을 검색해 기록을 살펴보세요',
  lat: 37.5665,
  lng: 126.978,
  habitatType: '주변 지도',
  country: 'KR',
  countryCode: 'KR',
  countryLabel: '대한민국',
};

export const BIOBLITZ_HOTSPOTS: BioBlitzCenter[] = [
  {
    id: 'hotspot-yangjae',
    name: '양재천 생태공원',
    description: '물총새와 각시붕어, 하천 식물이 공존하는 도심 생태 하천',
    lat: 37.4754,
    lng: 127.0437,
    habitatType: '습지/하천',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-seoulforest',
    name: '서울숲 습지생태원',
    description: '버드나무 숲과 갈대 습지 주변으로 텃새와 나비가 풍부한 공원',
    lat: 37.5444,
    lng: 127.0374,
    habitatType: '도시/공원',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-bukhansan',
    name: '북한산 우이령 숲길',
    description: '다람쥐와 딱따구리, 산림 버섯이 자생하는 수도권 대표 숲길',
    lat: 37.6746,
    lng: 127.0012,
    habitatType: '산림/숲',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-saetgang',
    name: '여의도 샛강 생태공원',
    description: '버드나무 군락과 얕은 웅덩이가 남아 있는 도심 야생 습지',
    lat: 37.5194,
    lng: 126.9242,
    habitatType: '습지/하천',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-namsan',
    name: '남산 야외식물원',
    description: '소나무림과 활엽수가 어우러져 직박구리·딱새가 자주 찾는 곳',
    lat: 37.5435,
    lng: 126.9937,
    habitatType: '산림/숲',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-hongneung',
    name: '홍릉수목원',
    description: '국내 최초의 수목원으로 다양한 희귀 식물과 균류를 관찰할 수 있는 숲',
    lat: 37.5936,
    lng: 127.0439,
    habitatType: '산림/숲',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-suncheon',
    name: '순천만 습지',
    description: '갯벌과 갈대밭이 이어진 대한민국 대표 철새·습지 보전 구역',
    lat: 34.8856,
    lng: 127.5089,
    habitatType: '습지/하천',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-jeju',
    name: '제주 곶자왈 도립공원',
    description: '용암 지대 위에 형성된 원시림으로 양치식물과 버섯의 보고',
    lat: 33.4283,
    lng: 126.6478,
    habitatType: '산림/숲',
    country: 'KR',
    countryCode: 'KR',
    countryLabel: '대한민국',
  },
  {
    id: 'hotspot-tokyo',
    name: '도쿄 메이지진구 숲',
    description: '도심 한가운데 조성된 상록 활엽수 인공 원시림',
    lat: 35.6764,
    lng: 139.6993,
    habitatType: '도시/공원',
    country: 'INTL',
    countryCode: 'JP',
    countryLabel: '일본',
  },
  {
    id: 'hotspot-london',
    name: '런던 리치먼드 파크',
    description: '고목과 초지가 넓게 펼쳐진 유럽 도심 자연 보호 구역',
    lat: 51.4412,
    lng: -0.2745,
    habitatType: '초지/들판',
    country: 'INTL',
    countryCode: 'GB',
    countryLabel: '영국',
  },
];

export const REPORT_REASONS: MemoReportReason[] = [
  '스팸 · 광고',
  '부적절한 내용',
  '위험한 위치 노출',
  '사진 도용',
  '기타',
];

const PROTECTED_KEYWORDS = [
  '원앙',
  '미선나무',
  '각시붕어',
  '수달',
  '팔색조',
  '황조롱이',
  '수리부엉이',
  '구상나무',
  '하늘다람쥐',
  '맹꽁이',
  '금개구리',
  '물장군',
  '꼬리명주나비',
  '문주란',
  '구렁이',
  '열목어',
  '저어새',
  '노랑부리백로',
  '두루미',
  '재두루미',
  '검은머리물떼새',
  '독수리',
  '참매',
  '새매',
  '올빼미',
  '소쩍새',
  '크낙새',
  '까막딱따구리',
  '호사비오리',
  '물수리',
  '산양',
  '반달가슴곰',
  '사향노루',
  '담비',
  '삵',
  '붉은박쥐',
  '장수하늘소',
  '비단벌레',
  '붉은점모시나비',
  '광릉요강꽃',
  '한란',
  '풍란',
  '나도풍란',
  '가시연꽃',
  '매화마름',
  '어름치',
  '미호종개',
  '남생이',
  '표범장지뱀',
  '비바리뱀',
  '수원청개구리',
  '멸종위기',
  '천연기념물',
  '법정보호',
  '보호야생',
  '산림보호종',
  '국립공원 보호종',
  '보호종',
  '위급(cr)',
  '위기(en)',
  '취약(vu)',
  '적색목록',
  'critically endangered',
  'endangered',
  'vulnerable',
  'iucn',
  'red list',
  'protected species',
  'natural monument',
  'cites',
];

const PROTECTED_SCIENTIFIC_NAMES = new Set([
  'aix galericulata',
  'lutra lutra',
  'pitta nympha',
  'falco tinnunculus',
  'bubo bubo',
  'abies koreana',
  'pteromys volans',
  'kaloula borealis',
  'pelophylax chosenicus',
  'lethocerus deyrollei',
  'sericinus montela',
  'crinum asiaticum',
  'elaphe schrenckii',
  'brachymystax lenok',
  'platalea minor',
  'egretta eulophotes',
  'grus japonensis',
  'grus vipio',
  'haematopus ostralegus',
  'aegypius monachus',
  'accipiter gentilis',
  'accipiter nisus',
  'strix aluco',
  'otus sunia',
  'dryocopus javensis',
  'dryocopus martius',
  'mergus squamatus',
  'pandion haliaetus',
  'naemorhedus caudatus',
  'ursus thibetanus',
  'moschus moschiferus',
  'martes flavigula',
  'prionailurus bengalensis',
  'myotis formosus',
  'callipogon relictus',
  'chrysochroa fulgidissima',
  'parnassius bremeri',
  'cypripedium japonicum',
  'cymbidium kanran',
  'neofinetia falcata',
  'sedirea japonica',
  'euryale ferox',
  'ranunculus kazusensis',
  'hemibarbus mylodon',
  'cobitis choii',
  'mauremys reevesii',
  'eremias argus',
  'sibynophis chinensis',
  'dryophytes suweonensis',
  'rhodeus uyekii',
  'abeliophyllum distichum',
  'ciconia boyciana',
  'haliaeetus albicilla',
  'haliaeetus pelagicus',
  'cygnus cygnus',
  'cygnus columbianus',
  'aquila chrysaetos',
  'falco peregrinus',
  'strix uralensis',
  'asio flammeus',
  'charadrius placidus',
  'tringa guttifer',
  'eurynorhynchus pygmeus',
  'calidris pygmaea',
  'emberiza aureola',
  'emberiza jankowskii',
  'vulpes vulpes',
  'lutra sumatrana',
  'phoca largha',
  'iris odaesanensis',
  'iris koreana',
  'megaleranthis saniculifolia',
  'hanabusaya asiatica',
  'lilium cernuum',
  'viola websteri',
  'drosera peltata',
  'trientalis europaea',
  'pseudopungtungia nigra',
  'gobiobotia naktongensis',
  'hynobius yangi',
  'chinemys reevesii',
  // Global IUCN Red List (CR/EN/VU) & CITES flagship species
  'pharomachrus mocinno',
  'panthera tigris',
  'panthera pardus',
  'panthera uncia',
  'acinonyx jubatus',
  'ailuropoda melanoleuca',
  'ursus maritimus',
  'elephas maximus',
  'loxodonta africana',
  'rhinoceros unicornis',
  'diceros bicornis',
  'gorilla beringei',
  'pongo pygmaeus',
  'pan troglodytes',
  'chelonia mydas',
  'eretmochelys imbricata',
  'dermochelys coriacea',
  'caretta caretta',
  'balaenoptera musculus',
  'monodon monoceros',
  'dugong dugon',
  'spheniscus mendiculus',
  'ara macao',
  'vultur gryphus',
  'harpia harpyja',
  'strigops habroptilus',
  'rafflesia arnoldii',
  'sequoiadendron giganteum',
  'sequoia sempervirens',
  'ginkgo biloba',
]);

function normalizeScientificKey(sciName?: string): string {
  if (!sciName) return '';
  const parts = sciName.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : parts[0] || '';
}

export function detectProtectedSpecies(
  speciesName: string,
  extraContext = '',
  scientificName = ''
): boolean {
  const sciKey = normalizeScientificKey(scientificName);
  if (sciKey && PROTECTED_SCIENTIFIC_NAMES.has(sciKey)) return true;

  const combined = `${speciesName || ''} ${extraContext || ''}`.toLowerCase();
  if (!combined.trim()) return false;
  return PROTECTED_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}

export function isSpecimenProtected(sp?: Partial<Specimen> | null): boolean {
  if (!sp) return false;
  const ecoMatch = SPECIES_ECOLOGY_ENCYCLOPEDIA.find(
    (e) =>
      (sp.scientificName &&
        e.scientificName.toLowerCase() === sp.scientificName.toLowerCase()) ||
      (sp.koreanName && e.koreanName === sp.koreanName)
  );
  const extraContext = [
    sp.englishName || '',
    sp.wikiSummary || '',
    sp.seasonalTip || '',
    ...(sp.traitChips || []),
    ecoMatch?.status || '',
    ecoMatch?.specialNotes || '',
    ecoMatch?.fieldEtiquette || '',
    ...(ecoMatch?.tags || []),
  ].join(' ');
  return detectProtectedSpecies(sp.koreanName || '', extraContext, sp.scientificName || ecoMatch?.scientificName || '');
}

export const INITIAL_EXPLORER_PROFILES: Record<string, ExplorerProfile> = {
  'exp-minjun': {
    id: 'exp-minjun',
    name: '박민준',
    handle: '@minjun_flora',
    titleBadge: '마스터 식물 탐험가',
    bio: '도심 가로수와 공원 풀꽃의 계절 변화를 꼼꼼히 기록해요.',
    avatarColor: '#dcfce7',
    avatarEmoji: '🌿',
    memoCount: 3,
    followersCount: 214,
    speciesCount: 58,
    favoriteRegion: '서울숲 · 홍릉수목원',
    joinedAt: '2025.02',
  },
  'exp-kenji': {
    id: 'exp-kenji',
    name: 'Kenji Sato',
    handle: '@kenji_tokyo',
    titleBadge: '마스터 만능 탐험가',
    bio: '도쿄 도심 공원과 사찰 숲에서 만나는 작은 생물들을 모읍니다.',
    avatarColor: '#e0e7ff',
    avatarEmoji: '🦆',
    memoCount: 1,
    followersCount: 146,
    speciesCount: 51,
    favoriteRegion: '도쿄 메이지진구',
    joinedAt: '2025.03',
  },
  'exp-hana': {
    id: 'exp-hana',
    name: '이하은',
    handle: '@haeun_bird',
    titleBadge: '숙련된 조류 탐험가',
    bio: '이른 아침 하천 물가에서 물총새와 철새 소리를 찾아요.',
    avatarColor: '#e0f2fe',
    avatarEmoji: '🦉',
    memoCount: 3,
    followersCount: 128,
    speciesCount: 42,
    favoriteRegion: '양재천 · 여의도 샛강',
    joinedAt: '2025.04',
  },
  'exp-claire': {
    id: 'exp-claire',
    name: 'Claire Bennett',
    handle: '@claire_field',
    titleBadge: '숙련된 조류 탐험가',
    bio: '영국 왕립 공원 산책길에서 들새와 고목 생태를 관찰 중이에요.',
    avatarColor: '#fce7f3',
    avatarEmoji: '🪶',
    memoCount: 1,
    followersCount: 112,
    speciesCount: 39,
    favoriteRegion: '런던 리치먼드 파크',
    joinedAt: '2025.07',
  },
  'exp-seojin': {
    id: 'exp-seojin',
    name: '정서진',
    handle: '@seojin_macro',
    titleBadge: '숙련된 곤충 탐험가',
    bio: '나비와 딱정벌레의 날개 무늬를 매크로 렌즈로 담고 있어요.',
    avatarColor: '#fef3c7',
    avatarEmoji: '🦋',
    memoCount: 2,
    followersCount: 95,
    speciesCount: 36,
    favoriteRegion: '남산 · 서울숲',
    joinedAt: '2025.06',
  },
  'exp-yuna': {
    id: 'exp-yuna',
    name: '최유나',
    handle: '@yuna_wetland',
    titleBadge: '숙련된 양서·파충류 탐험가',
    bio: '비 온 뒤 습지와 논둑의 양서류·수생 생물을 안전하게 기록해요.',
    avatarColor: '#ccfbf1',
    avatarEmoji: '🐸',
    memoCount: 2,
    followersCount: 84,
    speciesCount: 34,
    favoriteRegion: '여의도 샛강 · 순천만',
    joinedAt: '2025.05',
  },
  'exp-doyun': {
    id: 'exp-doyun',
    name: '강도윤',
    handle: '@doyun_fungi',
    titleBadge: '관찰하는 균류 탐험가',
    bio: '숲속 고사목 위 버섯과 지의류의 형태를 채집 없이 사진만 남깁니다.',
    avatarColor: '#f3e8ff',
    avatarEmoji: '🍄',
    memoCount: 2,
    followersCount: 73,
    speciesCount: 29,
    favoriteRegion: '북한산 · 제주 곶자왈',
    joinedAt: '2025.08',
  },
  'exp-taeho': {
    id: 'exp-taeho',
    name: '김태호',
    handle: '@taeho_mammal',
    titleBadge: '관찰하는 포유류 탐험가',
    bio: '산림 탐방로에서 만나는 작은 포유류의 흔적과 먹이 활동을 기록해요.',
    avatarColor: '#ffedd5',
    avatarEmoji: '🐿️',
    memoCount: 1,
    followersCount: 61,
    speciesCount: 24,
    favoriteRegion: '북한산 우이령',
    joinedAt: '2025.09',
  },
};

export const EXPLORER_LEVEL_RANKING_SEED: Record<string, number> = {
  'exp-minjun': 19,
  'exp-kenji': 17,
  'exp-hana': 14,
  'exp-claire': 13,
  'exp-seojin': 12,
  'exp-yuna': 11,
  'exp-doyun': 10,
  'exp-taeho': 8,
};

const protectedFishCoord = obfuscateCoordinates(37.4748, 127.0419, true);

export const INITIAL_COMMUNITY_MEMOS: CommunityMemo[] = [
  {
    id: 'memo-seed-001',
    authorId: 'exp-hana',
    authorName: '이하은',
    authorTitle: '숙련된 조류 탐험가',
    authorEmoji: '🦉',
    speciesKoreanName: '물총새',
    speciesScientificName: 'Alcedo atthis',
    category: 'birds',
    specimenId: 'sp-kingfisher-001',
    photoUrl: KINGFISHER_PHOTO,
    memoText: '아침 햇살이 물가에 비치는 시간대에 버드나무 낮은 가지에 3분 넘게 앉아 있었어요. 물고기를 낚고 제자리로 돌아오는 모습이 인상적이었습니다.',
    placeName: '양재천 생태공원',
    regionLabel: '서울 강남구 개포동 · 양재천 둔치',
    lat: 37.4758,
    lng: 127.0442,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '2시간 전',
    likesCount: 24,
    likedByMe: false,
    comments: [
      {
        id: 'cmt-seed-001a',
        memoId: 'memo-seed-001',
        authorId: 'exp-minjun',
        authorName: '박민준',
        authorEmoji: '🌿',
        content: '등깃 색감이 정말 선명하게 담겼네요! 오전 8시 전후가 관찰 확률이 높더라고요.',
        createdAt: '1시간 전',
      },
      {
        id: 'cmt-seed-001b',
        memoId: 'memo-seed-001',
        authorId: 'exp-seojin',
        authorName: '정서진',
        authorEmoji: '🦋',
        content: '이번 주말에 샛강 쪽도 한 번 둘러봐야겠어요.',
        createdAt: '45분 전',
      },
    ],
  },
  {
    id: 'memo-seed-002',
    authorId: 'exp-minjun',
    authorName: '박민준',
    authorTitle: '마스터 식물 탐험가',
    authorEmoji: '🌿',
    speciesKoreanName: '왕벚나무',
    speciesScientificName: 'Prunus × yedoensis',
    category: 'plants',
    specimenId: 'sp-019',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/45000543/large.jpg',
    memoText: '수목원 산책로 입구 노거수의 수피와 새순 상태를 기록했습니다. 햇볕을 받는 남쪽 가지부터 눈이 먼저 트고 있어요.',
    placeName: '홍릉수목원',
    regionLabel: '서울 동대문구 청량리동 · 홍릉수목원',
    lat: 37.5939,
    lng: 127.0434,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '5시간 전',
    likesCount: 18,
    likedByMe: false,
    comments: [
      {
        id: 'cmt-seed-002a',
        memoId: 'memo-seed-002',
        authorId: 'exp-doyun',
        authorName: '강도윤',
        authorEmoji: '🍄',
        content: '홍릉수목원 윗길 고목 아래쪽에는 버섯도 종종 보이던데 함께 살펴보세요!',
        createdAt: '3시간 전',
      },
    ],
  },
  {
    id: 'memo-seed-003',
    authorId: 'exp-seojin',
    authorName: '정서진',
    authorTitle: '숙련된 곤충 탐험가',
    authorEmoji: '🦋',
    speciesKoreanName: '호랑나비',
    speciesScientificName: 'Papilio xuthus',
    category: 'insects',
    specimenId: 'sp-004',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/65717950/large.jpg',
    memoText: '나비정원 붉은 백일홍 주변을 맴돌며 꿀을 빠는 성체입니다. 뒷날개 파란 비늘가루가 손상 없이 깨끗한 갓 우화한 개체였어요.',
    placeName: '서울숲 습지생태원',
    regionLabel: '서울 성동구 성수동 · 서울숲 나비정원',
    lat: 37.5448,
    lng: 127.0378,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '어제',
    likesCount: 31,
    likedByMe: false,
    comments: [
      {
        id: 'cmt-seed-003a',
        memoId: 'memo-seed-003',
        authorId: 'exp-hana',
        authorName: '이하은',
        authorEmoji: '🦉',
        content: '날개 끝 꼬리돌기까지 또렷하네요. 멋진 관찰 기록입니다!',
        createdAt: '21시간 전',
      },
    ],
  },
  {
    id: 'memo-seed-004',
    authorId: 'exp-taeho',
    authorName: '김태호',
    authorTitle: '관찰하는 포유류 탐험가',
    authorEmoji: '🐿️',
    speciesKoreanName: '다람쥐',
    speciesScientificName: 'Tamias sibiricus',
    category: 'mammals',
    specimenId: 'sp-005',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/553742110/large.jpg',
    memoText: '우이령 흙길 옆 참나무 아래에서 도토리를 양볼 가득 넣고 바쁘게 오가는 모습을 4m 밖에서 조용히 담았습니다. 먹이 방해 없이 이동만 지켜봤어요.',
    placeName: '북한산 우이령 숲길',
    regionLabel: '서울 강북구 우이동 · 우이령 탐방로',
    lat: 37.6749,
    lng: 127.0018,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '어제',
    likesCount: 27,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-005',
    authorId: 'exp-hana',
    authorName: '이하은',
    authorTitle: '숙련된 조류 탐험가',
    authorEmoji: '🦉',
    speciesKoreanName: '직박구리',
    speciesScientificName: 'Hypsipetes amaurotis',
    category: 'birds',
    specimenId: 'sp-002',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/761073915/large.jpg',
    memoText: '남산 산책로 산수유 나무 위에서 열매를 쪼아 먹는 직박구리 무리 중 한 마리. 뺨의 밤색 깃털과 날카로운 휘파람 울음이 멀리서도 들립니다.',
    placeName: '남산 야외식물원',
    regionLabel: '서울 용산구 이태원동 · 남산 야외식물원',
    lat: 37.5432,
    lng: 126.9942,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '2일 전',
    likesCount: 15,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-006',
    authorId: 'exp-yuna',
    authorName: '최유나',
    authorTitle: '숙련된 양서·파충류 탐험가',
    authorEmoji: '🐸',
    speciesKoreanName: '청개구리',
    speciesScientificName: 'Dryophytes japonicus',
    category: 'amphibians',
    specimenId: 'sp-012',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/506653376/large.jpg',
    memoText: '비 개인 오후 샛강 수풀 잎 위에서 휴식 중이던 개체입니다. 손으로 만지지 않고 잎 위의 모습만 기록했습니다. 고막 뒤로 이어진 검은 줄무늬가 선명해요.',
    placeName: '여의도 샛강 생태공원',
    regionLabel: '서울 영등포구 여의도동 · 샛강 습지',
    lat: 37.5198,
    lng: 126.9247,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '2일 전',
    likesCount: 22,
    likedByMe: false,
    comments: [
      {
        id: 'cmt-seed-006a',
        memoId: 'memo-seed-006',
        authorId: 'exp-minjun',
        authorName: '박민준',
        authorEmoji: '🌿',
        content: '잎 색깔이랑 완벽하게 보호색을 맞추고 있네요!',
        createdAt: '1일 전',
      },
    ],
  },
  {
    id: 'memo-seed-007',
    authorId: 'exp-doyun',
    authorName: '강도윤',
    authorTitle: '관찰하는 균류 탐험가',
    authorEmoji: '🍄',
    speciesKoreanName: '영지버섯',
    speciesScientificName: 'Ganoderma lucidum',
    category: 'fungi',
    specimenId: 'sp-025',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/166792593/large.jpeg',
    memoText: '부엽토와 참나무 그루터기 사이에서 갓이 광택을 내며 자라고 있었습니다. 테두리의 노란빛 성장선이 아직 살아 있어 한창 자라는 시기로 보입니다.',
    placeName: '북한산 우이령 숲길',
    regionLabel: '서울 강북구 우이동 · 계곡 사면',
    lat: 37.6731,
    lng: 127.0005,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '3일 전',
    likesCount: 19,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-008',
    authorId: 'exp-minjun',
    authorName: '박민준',
    authorTitle: '마스터 식물 탐험가',
    authorEmoji: '🌿',
    speciesKoreanName: '서양민들레',
    speciesScientificName: 'Taraxacum officinale',
    category: 'plants',
    specimenId: 'sp-001',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/23575133/large.jpg',
    memoText: '성수동 골목 보도블록 틈에서 피어난 서양민들레. 총포편이 아래로 완전히 젖혀진 전형적인 형태로, 도심 틈새 식생의 좋은 예시입니다.',
    placeName: '성수동 연무장길',
    regionLabel: '서울 성동구 성수동2가',
    lat: 37.5426,
    lng: 127.0558,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '3일 전',
    likesCount: 11,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-009',
    authorId: 'exp-yuna',
    authorName: '최유나',
    authorTitle: '숙련된 양서·파충류 탐험가',
    authorEmoji: '🐸',
    speciesKoreanName: '각시붕어',
    speciesScientificName: 'Rhodeus uyekii',
    category: 'fishes',
    specimenId: 'sp-027',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/2630470/large.JPG',
    memoText: '맑은 여울 가장자리 수초대 아래에서 혼인색을 띤 수컷 무리를 물 밖에서 관찰했습니다. 고유 보호종 서식 안정화를 위해 광역 권역으로만 남깁니다.',
    placeName: '양재천 중류 일대',
    regionLabel: getProtectedRegionLabel('양재천 생태공원', '서울', '강남구'),
    lat: protectedFishCoord.lat,
    lng: protectedFishCoord.lng,
    isProtectedSpecies: true,
    exifStripped: true,
    visibility: 'public',
    createdAt: '4일 전',
    likesCount: 34,
    likedByMe: false,
    comments: [
      {
        id: 'cmt-seed-009a',
        memoId: 'memo-seed-009',
        authorId: 'exp-hana',
        authorName: '이하은',
        authorEmoji: '🦉',
        content: '한국 고유종이 도심 하천에 잘 살아있다는 소식이 반갑네요. 위치 보호 처리도 좋습니다!',
        createdAt: '3일 전',
      },
    ],
  },
  {
    id: 'memo-seed-010',
    authorId: 'exp-seojin',
    authorName: '정서진',
    authorTitle: '숙련된 곤충 탐험가',
    authorEmoji: '🦋',
    speciesKoreanName: '무당벌레',
    speciesScientificName: 'Harmonia axyridis',
    category: 'insects',
    specimenId: 'sp-014',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/30978499/large.jpg',
    memoText: '여의도 산책로 진딧물이 붙은 햇순 위에서 부지런히 먹이 활동 중인 무당벌레. 등딱지 반점 변이가 유난히 또렷했어요.',
    placeName: '여의도 샛강 생태공원',
    regionLabel: '서울 영등포구 여의도동 · 샛강 북측 산책로',
    lat: 37.5203,
    lng: 126.9255,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '5일 전',
    likesCount: 14,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-011',
    authorId: 'exp-hana',
    authorName: '이하은',
    authorTitle: '숙련된 조류 탐험가',
    authorEmoji: '🦉',
    speciesKoreanName: '청둥오리',
    speciesScientificName: 'Anas platyrhynchos',
    category: 'birds',
    specimenId: 'sp-009',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/95268822/large.jpg',
    memoText: '갈대밭 앞 잔잔한 수면 위에서 6마리가 함께 먹이를 찾고 있었습니다. 수컷의 에메랄드빛 머리 깃털이 오후 햇빛에 반사되니 더욱 돋보여요.',
    placeName: '순천만 습지',
    regionLabel: '전라남도 순천시 대대동 · 순천만 갈대탐방로',
    lat: 34.8861,
    lng: 127.5094,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '6일 전',
    likesCount: 28,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-012',
    authorId: 'exp-doyun',
    authorName: '강도윤',
    authorTitle: '관찰하는 균류 탐험가',
    authorEmoji: '🍄',
    speciesKoreanName: '느타리버섯',
    speciesScientificName: 'Pleurotus ostreatus',
    category: 'fungi',
    specimenId: 'sp-015',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/7839386/large.jpeg',
    memoText: '습도가 높은 곶자왈 돌담 옆 고사목에서 부채꼴로 겹쳐 돋아난 느타리 군락. 야생 버섯은 식용·독버섯 혼동 위험이 있어 절대 채집하지 않고 촬영만 했습니다.',
    placeName: '제주 곶자왈 도립공원',
    regionLabel: '제주특별자치도 서귀포시 · 곶자왈 탐방로',
    lat: 33.4288,
    lng: 126.6481,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '1주 전',
    likesCount: 21,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-013',
    authorId: 'exp-minjun',
    authorName: '박민준',
    authorTitle: '마스터 식물 탐험가',
    authorEmoji: '🌿',
    speciesKoreanName: '참새',
    speciesScientificName: 'Passer montanus',
    category: 'birds',
    specimenId: 'sp-006',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/165351252/large.jpg',
    memoText: '경의선 숲길 산책로 벤치 근처 회양목 가지에 무리 지어 앉아 모래 목욕을 준비하던 참새들. 뺨의 검은 둥근 반점이 한눈에 구분돼요.',
    placeName: '연남동 경의선 숲길',
    regionLabel: '서울 마포구 연남동 · 경의선 숲길',
    lat: 37.5628,
    lng: 126.9245,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '1주 전',
    likesCount: 16,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-014',
    authorId: 'exp-kenji',
    authorName: 'Kenji Sato',
    authorTitle: '마스터 만능 탐험가',
    authorEmoji: '🦆',
    speciesKoreanName: '청띠제비나비',
    speciesScientificName: 'Graphium sarpedon',
    category: 'insects',
    specimenId: 'sp-010',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/98362486/large.jpg',
    memoText: '메이지진구 남참배로 물웅덩이 가장자리에서 미네랄을 흡수하던 청띠제비나비. 날개 중앙을 가로지르는 옥빛 띠가 햇빛 아래에서 반짝였습니다.',
    placeName: '도쿄 메이지진구 숲',
    regionLabel: '일본 도쿄도 시부야구 · 메이지진구',
    lat: 35.6768,
    lng: 139.6996,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '1주 전',
    likesCount: 29,
    likedByMe: false,
    comments: [],
  },
  {
    id: 'memo-seed-015',
    authorId: 'exp-claire',
    authorName: 'Claire Bennett',
    authorTitle: '숙련된 조류 탐험가',
    authorEmoji: '🪶',
    speciesKoreanName: '유럽 울새 (로빈)',
    speciesScientificName: 'Erithacus rubecula',
    category: 'birds',
    specimenId: 'sp-008',
    photoUrl: 'https://static.inaturalist.org/photos/331946615/large.jpeg',
    memoText: '리치먼드 파크 이른 아침 안개 속에서 산울타리 위로 날아온 로빈. 사람 발소리에도 크게 경계하지 않고 맑은 고음으로 노래를 들려주었어요.',
    placeName: '런던 리치먼드 파크',
    regionLabel: '영국 런던 · Richmond Park',
    lat: 51.4416,
    lng: -0.2741,
    isProtectedSpecies: false,
    exifStripped: true,
    visibility: 'public',
    createdAt: '2주 전',
    likesCount: 33,
    likedByMe: false,
    comments: [],
  },
];

export const INITIAL_MAP_NOTIFICATIONS: MapNotification[] = [
  {
    id: 'notif-seed-1',
    type: 'nearby',
    title: '양재천 생태공원 새 관찰 소식',
    body: '이하은님이 물총새 관찰 메모를 지도에 공유했어요.',
    createdAt: '2시간 전',
    isRead: false,
    targetMemoId: 'memo-seed-001',
  },
  {
    id: 'notif-seed-2',
    type: 'safety',
    title: '보호종 서식지 자동 보호 안내',
    body: '각시붕어 등 보호종 관찰 위치는 약 2km 반경으로 안전하게 보호되어 표시됩니다.',
    createdAt: '4일 전',
    isRead: true,
    targetMemoId: 'memo-seed-009',
  },
  {
    id: 'notif-seed-3',
    type: 'nearby',
    title: '서울숲 나비 관찰 소식',
    body: '정서진님이 호랑나비 관찰 기록을 남겼어요.',
    createdAt: '어제',
    isRead: false,
    targetMemoId: 'memo-seed-003',
  },
];

export const MAP_COMMUNITY_STORAGE_KEYS = {
  MEMOS: 'ecodex_map_community_memos_v2',
  LEGACY_MEMOS_V1: 'ecodex_map_community_memos_v1',
  DELETED_MEMOS: 'ecodex_map_deleted_memos_v1',
  BOOKMARKS: 'ecodex_map_bookmarked_memos_v2',
  BOOKMARKED_PLACES: 'ecodex_map_bookmarked_places_v2',
  BLOCKED_USERS: 'ecodex_map_blocked_users_v1',
  FOLLOWED_USERS: 'ecodex_map_followed_users_v2',
  HIDE_PROTECTED: 'ecodex_map_hide_protected_v1',
  NOTIFICATIONS: 'ecodex_map_notifications_v2',
  NOTIFICATIONS_SEEDED: 'ecodex_map_notifications_seeded_v2',
  CUSTOM_SPOTS: 'ecodex_map_custom_spots_v1',
  LAST_CENTER: 'ecodex_map_last_center_v1',
  REPORT_HISTORY: 'ecodex_map_report_history_v1',
};

export const EXPLORER_PUBLIC_SPECIMENS: PublicSpecimenEntry[] = [
  {
    id: 'pub-001',
    authorId: 'exp-hana',
    authorName: '이하은',
    authorTitle: '숙련된 조류 탐험가',
    authorEmoji: '🦉',
    speciesKoreanName: '물총새',
    speciesScientificName: 'Alcedo atthis',
    category: 'birds',
    photoUrl: KINGFISHER_PHOTO,
    observedDate: '2026.12.14',
    regionLabel: '서울 강남구 개포동 · 양재천',
    habitatType: '습지/하천',
    weather: '☀️ 맑음',
    temperature: '9°C',
    fieldNote: '물가 낮은 가지에서 3분간 정지 비행 준비 자세 관찰.',
    traitChips: ['코발트 청록색 등', '주황색 배', '하천 여울목'],
  },
  {
    id: 'pub-002',
    authorId: 'exp-minjun',
    authorName: '박민준',
    authorTitle: '마스터 식물 탐험가',
    authorEmoji: '🌿',
    speciesKoreanName: '왕벚나무',
    speciesScientificName: 'Prunus × yedoensis',
    category: 'plants',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/45000543/large.jpg',
    observedDate: '2026.12.13',
    regionLabel: '서울 동대문구 · 홍릉수목원',
    habitatType: '산림/숲',
    weather: '⛅ 구름조금',
    temperature: '7°C',
    fieldNote: '가로 껍질눈과 겨울눈 발아 준비 상태 확인.',
    traitChips: ['장미과', '낙엽활엽교목', '수피 껍질눈'],
  },
  {
    id: 'pub-003',
    authorId: 'exp-seojin',
    authorName: '정서진',
    authorTitle: '숙련된 곤충 탐험가',
    authorEmoji: '🦋',
    speciesKoreanName: '호랑나비',
    speciesScientificName: 'Papilio xuthus',
    category: 'insects',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/65717950/large.jpg',
    observedDate: '2026.12.12',
    regionLabel: '서울 성동구 · 서울숲',
    habitatType: '도시/공원',
    weather: '☀️ 맑음',
    temperature: '12°C',
    fieldNote: '백일홍 꽃대에서 활발히 흡밀하는 성체 포착.',
    traitChips: ['호피 무늬', '뒷날개 꼬리돌기', '주행성'],
  },
  {
    id: 'pub-004',
    authorId: 'exp-yuna',
    authorName: '최유나',
    authorTitle: '숙련된 양서·파충류 탐험가',
    authorEmoji: '🐸',
    speciesKoreanName: '각시붕어',
    speciesScientificName: 'Rhodeus uyekii',
    category: 'fishes',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/2630470/large.JPG',
    observedDate: '2026.12.10',
    regionLabel: getProtectedRegionLabel('양재천 생태공원', '서울', '강남구'),
    habitatType: '습지/하천',
    fieldNote: '한국 고유종 서식 보호를 위해 광역 위치로만 기록했습니다.',
    traitChips: ['한국 고유종', '수초대 서식', '보호종'],
    isProtectedSpecies: true,
  },
];

function isKoreaCoordQuick(lat: number, lng: number): boolean {
  return lat >= 32.8 && lat <= 38.9 && lng >= 124.2 && lng <= 131.5;
}

export function loadSavedExploreSpots(): BioBlitzCenter[] {
  try {
    const raw = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.CUSTOM_SPOTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is BioBlitzCenter =>
        Boolean(s) &&
        typeof s.id === 'string' &&
        typeof s.name === 'string' &&
        typeof s.lat === 'number' &&
        typeof s.lng === 'number'
    );
  } catch {
    return [];
  }
}

export function saveExploreSpot(spot: BioBlitzCenter): BioBlitzCenter[] {
  const existing = loadSavedExploreSpots();
  const normalizedName = spot.name.trim();
  const normalizedSpot: BioBlitzCenter = {
    ...spot,
    id: spot.id.startsWith('custom-spot-')
      ? spot.id
      : `custom-spot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: normalizedName || '나만의 탐사지',
    habitatType: spot.habitatType || '자유 탐사지',
    country: spot.country || (isKoreaCoordQuick(spot.lat, spot.lng) ? 'KR' : 'INTL'),
    isCustom: true,
    createdAt: spot.createdAt || new Date().toISOString(),
  };

  const filtered = existing.filter((item) => {
    if (item.id === spot.id) return false;
    const closeSameName =
      item.name === normalizedSpot.name &&
      Math.abs(item.lat - normalizedSpot.lat) < 0.002 &&
      Math.abs(item.lng - normalizedSpot.lng) < 0.002;
    return !closeSameName;
  });

  const next = [normalizedSpot, ...filtered].slice(0, 120);
  try {
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.CUSTOM_SPOTS, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('moalog:custom-spots-updated', { detail: next }));
  } catch {}
  return next;
}

export function removeExploreSpot(spotId: string): BioBlitzCenter[] {
  const existing = loadSavedExploreSpots();
  const next = existing.filter((s) => s.id !== spotId);
  try {
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.CUSTOM_SPOTS, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('moalog:custom-spots-updated', { detail: next }));
  } catch {}
  return next;
}

export function loadDeletedMemoIds(): string[] {
  try {
    const raw = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.DELETED_MEMOS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markMemoIdsDeleted(ids: string[]): void {
  if (!ids.length) return;
  try {
    const existing = new Set(loadDeletedMemoIds());
    ids.forEach((id) => existing.add(id));
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.DELETED_MEMOS, JSON.stringify(Array.from(existing)));
  } catch {}
}

export function loadUserMemosMigrated(): CommunityMemo[] {
  const deletedSet = new Set(loadDeletedMemoIds());
  let savedMemos: CommunityMemo[] = [];

  try {
    const rawV2 = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.MEMOS);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed)) {
        savedMemos = parsed.filter((m): m is CommunityMemo => Boolean(m && typeof m.id === 'string'));
      }
    } else {
      const rawV1 = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.LEGACY_MEMOS_V1);
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        if (Array.isArray(parsedV1)) {
          savedMemos = parsedV1.filter(
            (m: CommunityMemo) =>
              m &&
              m.authorId === 'me' &&
              typeof m.id === 'string' &&
              !m.id.startsWith('memo-comm-') &&
              !m.id.startsWith('memo-global-')
          );
        }
      }
    }
  } catch {}

  const existingIds = new Set(savedMemos.map((m) => m.id));
  const missingSeeds = INITIAL_COMMUNITY_MEMOS.filter(
    (seed) => !existingIds.has(seed.id) && !deletedSet.has(seed.id)
  );

  const merged = [...savedMemos, ...missingSeeds];
  try {
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.MEMOS, JSON.stringify(merged));
  } catch {}
  return merged;
}

export function loadInitialMapNotifications(): MapNotification[] {
  try {
    const raw = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.NOTIFICATIONS);
    const seededFlag = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.NOTIFICATIONS_SEEDED);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && (parsed.length > 0 || seededFlag === '1')) {
        return parsed;
      }
    }
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.NOTIFICATIONS_SEEDED, '1');
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_MAP_NOTIFICATIONS));
    return INITIAL_MAP_NOTIFICATIONS;
  } catch {
    return INITIAL_MAP_NOTIFICATIONS;
  }
}

export function buildDynamicExplorePlaces(
  customSpots: BioBlitzCenter[],
  memos: CommunityMemo[],
  specimens: Specimen[]
): BioBlitzCenter[] {
  const map = new Map<string, BioBlitzCenter>();

  customSpots.forEach((spot) => {
    map.set(spot.id, { ...spot, isCustom: true });
  });

  const addIfNew = (candidate: BioBlitzCenter) => {
    const dup = Array.from(map.values()).some(
      (existing) =>
        existing.name === candidate.name ||
        (Math.abs(existing.lat - candidate.lat) < 0.002 &&
          Math.abs(existing.lng - candidate.lng) < 0.002)
    );
    if (!dup) {
      map.set(candidate.id, candidate);
    }
  };

  BIOBLITZ_HOTSPOTS.forEach((spot) => {
    addIfNew(spot);
  });

  const isInvalidPlaceName = (name?: string | null): boolean => {
    if (!name) return true;
    const trimmed = name.trim();
    if (trimmed.length <= 1) return true;
    if (/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(trimmed)) return true;
    return false;
  };

  specimens.forEach((sp) => {
    if (!sp.isCollected || sp.isPending || sp.isDeleted) return;
    if (typeof sp.locationCoord?.lat !== 'number' || typeof sp.locationCoord?.lng !== 'number') return;
    if (isSpecimenProtected(sp)) return;
    const rawName = sp.locationCoord.name || sp.locationCoord.district || sp.locationCoord.city;
    if (!rawName || isInvalidPlaceName(rawName)) return;
    const masked = obfuscateCoordinates(sp.locationCoord.lat, sp.locationCoord.lng, false);
    addIfNew({
      id: `sp-place-${sp.id}`,
      name: rawName.trim(),
      description:
        [sp.locationCoord.country, sp.locationCoord.city, sp.locationCoord.district]
          .filter(Boolean)
          .join(' · ') || '내 도감 관찰 위치',
      lat: masked.lat,
      lng: masked.lng,
      habitatType: sp.habitatType || '내 도감 관찰지',
      country: isKoreaCoordQuick(masked.lat, masked.lng) ? 'KR' : 'INTL',
      countryLabel: sp.locationCoord.country,
    });
  });

  memos.forEach((m) => {
    if (!m.placeName || m.isProtectedSpecies || isInvalidPlaceName(m.placeName)) return;
    addIfNew({
      id: `memo-place-${m.id}`,
      name: m.placeName.trim(),
      description: m.regionLabel || '탐험 메모 기록 장소',
      lat: m.lat,
      lng: m.lng,
      habitatType: '탐사 관찰지',
      country: isKoreaCoordQuick(m.lat, m.lng) ? 'KR' : 'INTL',
    });
  });

  return Array.from(map.values());
}
