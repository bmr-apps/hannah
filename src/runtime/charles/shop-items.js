// 성경읽기 찰스 상점 아이템. 킷(js/talent.js TALENT_ITEMS)에서 고른 것 + 새로 그린 계절 아이템(spring_/summer_/autumn_, season-items.js).
// 크리스마스 트리는 원래 이벤트 보상(0달란트)이라 15달란트로 정함. 이미 산 아이템 id 는 바꾸지 말 것.
export const SHOP = [
  {
    "group": "모자·안경",
    "items": [
      {
        "id": "head_straw_hat",
        "slot": "head",
        "name": "귀여운 밀짚모자",
        "price": 5,
        "desc": "따스한 햇살을 가려주는 시골 목장 밀짚모자"
      },
      {
        "id": "head_worship_headphones",
        "slot": "head",
        "name": "프로 모니터링 헤드폰",
        "price": 10,
        "desc": "찰스의 머리와 귀를 넉넉하고 편안하게 감싸주며 찬양의 화음을 모니터링하는 전문 헤드폰"
      },
      {
        "id": "head_glasses",
        "slot": "glasses",
        "name": "둥근 범생이 안경",
        "price": 3,
        "desc": "성경을 열심히 연구하는 학구파 찰스 안경"
      }
    ]
  },
  {
    "group": "악기·찬양",
    "items": [
      {
        "id": "hold_worship_mic",
        "slot": "hold",
        "name": "워십 보컬 마이크",
        "price": 8,
        "desc": "찰스가 오른손에 야무지게 쥐고 주를 향한 감사의 찬양을 드리는 보컬 마이크"
      },
      {
        "id": "side_vintage_stand_mic",
        "slot": "side",
        "name": "은빛 스탠드 마이크",
        "price": 9,
        "desc": "찰스 앞에 세워져 은혜로운 찬양을 이끄는 프로페셔널 빈티지 스탠드 마이크"
      },
      {
        "id": "hold_praise_tambourine",
        "slot": "hold",
        "name": "기쁨의 찬양 탬버린",
        "price": 9,
        "desc": "소고 치며 춤추어 주를 찬양할지어다! 기쁨의 리듬을 더하는 찬양 탬버린"
      },
      {
        "id": "side_worship_synth",
        "slot": "side",
        "name": "워십 건반 신디사이저",
        "price": 12,
        "desc": "찰스 곁에 놓여 영혼을 울리는 화음과 감동적인 멜로디를 수놓는 찬양 신디사이저"
      },
      {
        "id": "hold_acoustic_guitar",
        "slot": "hold",
        "name": "어쿠스틱 찬양 통기타",
        "price": 12,
        "desc": "가슴과 배 아래로 포근히 안고 주님의 선하심을 노래하는 따스한 허니우드 통기타"
      },
      {
        "id": "hold_electric_guitar",
        "slot": "hold",
        "name": "워십 일렉 기타",
        "price": 12,
        "desc": "살아계신 주를 힘차게 찬양하는 날렵하고 귀여운 캔디 레드 워십 일렉 기타"
      },
      {
        "id": "back_melody_aura",
        "slot": "back",
        "name": "찬양의 멜로디 음표 아우라",
        "price": 20,
        "desc": "찬양 소리가 퍼지듯 찰스 주위를 감싸는 알록달록 음표"
      }
    ]
  },
  {
    "group": "📖 말씀 소품",
    "items": [
      {
        "id": "hold_five_loaves",
        "slot": "hold",
        "name": "오병이어 바구니",
        "price": 5,
        "desc": "떡 다섯 개와 물고기 두 마리가 담긴 나눔의 바구니"
      },
      {
        "id": "side_honey_jar",
        "slot": "side",
        "name": "달콤한 꿀단지",
        "price": 5,
        "desc": "말씀은 꿀보다 달아요(시편 119:103)"
      }
    ]
  },
  {
    "group": "🌸 봄",
    "items": [
      {
        "id": "spring_cherry_tree",
        "slot": "back",
        "name": "벚꽃나무",
        "price": 15,
        "desc": "찰스 뒤에 활짝 핀 분홍 벚꽃나무"
      },
      {
        "id": "spring_flower_field",
        "slot": "grass",
        "name": "알록달록 꽃밭",
        "price": 10,
        "desc": "찰스 발밑에 피어난 봄꽃"
      },
      {
        "id": "spring_butterfly",
        "slot": "side",
        "name": "팔랑팔랑 나비",
        "price": 7,
        "desc": "찰스 곁을 날아다니는 나비 두 마리"
      },
      {
        "id": "spring_parasol",
        "slot": "hold",
        "name": "레이스 양산",
        "price": 10,
        "desc": "봄볕을 가려 주는 분홍 레이스 양산"
      },
      {
        "id": "spring_flower_crown",
        "slot": "head",
        "name": "꽃 화관",
        "price": 7,
        "desc": "알록달록 봄꽃으로 엮은 화관"
      },
      {
        "id": "spring_sprout_pin",
        "slot": "head",
        "name": "새싹 머리핀",
        "price": 5,
        "desc": "머리 위로 쏙 돋아난 새싹"
      },
      {
        "id": "spring_tulip_pot",
        "slot": "hold",
        "name": "튤립 화분",
        "price": 8,
        "desc": "빨간 튤립이 핀 작은 화분"
      },
      {
        "id": "spring_watering_can",
        "slot": "hold",
        "name": "물뿌리개",
        "price": 7,
        "desc": "새싹에게 물을 주는 물뿌리개"
      },
      {
        "id": "spring_kite",
        "slot": "hold",
        "name": "하늘 연",
        "price": 9,
        "desc": "봄바람에 높이 나는 연"
      },
      {
        "id": "spring_bee",
        "slot": "side",
        "name": "꿀벌",
        "price": 6,
        "desc": "붕붕 날아다니는 꿀벌"
      },
      {
        "id": "spring_chick",
        "slot": "side",
        "name": "아기 병아리",
        "price": 8,
        "desc": "삐약삐약 노란 병아리"
      },
      {
        "id": "spring_sprout_garden",
        "slot": "grass",
        "name": "새싹 텃밭",
        "price": 9,
        "desc": "새싹이 돋은 봄 텃밭"
      },
      {
        "id": "spring_petal_fall",
        "slot": "back",
        "name": "흩날리는 꽃잎",
        "price": 12,
        "desc": "찰스 주위로 흩날리는 꽃잎"
      }
    ]
  },
  {
    "group": "☀️ 여름",
    "items": [
      {
        "id": "summer_rainbow",
        "slot": "back",
        "name": "일곱 빛깔 무지개",
        "price": 15,
        "desc": "찰스 뒤로 떠오른 약속의 무지개"
      },
      {
        "id": "summer_sea",
        "slot": "grass",
        "name": "시원한 바다",
        "price": 10,
        "desc": "찰스 발밑에 출렁이는 파란 바다"
      },
      {
        "id": "summer_umbrella",
        "slot": "hold",
        "name": "줄무늬 우산",
        "price": 9,
        "desc": "햇볕도 비도 막아 주는 줄무늬 우산"
      },
      {
        "id": "summer_sunglasses",
        "slot": "glasses",
        "name": "멋쟁이 선글라스",
        "price": 6,
        "desc": "여름 햇살도 끄떡없는 까만 선글라스"
      },
      {
        "id": "summer_umbrella_rainbow",
        "slot": "hold",
        "name": "무지개 우산",
        "price": 10,
        "desc": "일곱 빛깔 줄무늬 우산"
      },
      {
        "id": "summer_umbrella_dots",
        "slot": "hold",
        "name": "빨간 물방울 우산",
        "price": 9,
        "desc": "하얀 물방울무늬가 콕콕 박힌 빨간 우산"
      },
      {
        "id": "summer_umbrella_clear",
        "slot": "hold",
        "name": "투명 비닐우산",
        "price": 7,
        "desc": "장맛비도 훤히 보이는 투명 우산"
      },
      {
        "id": "summer_straw_ribbon_hat",
        "slot": "head",
        "name": "리본 챙모자",
        "price": 8,
        "desc": "파란 리본이 달린 넓은 챙모자"
      },
      {
        "id": "summer_swim_goggles",
        "slot": "glasses",
        "name": "수영 고글",
        "price": 6,
        "desc": "물놀이 준비 완료! 수영 고글"
      },
      {
        "id": "summer_watermelon",
        "slot": "hold",
        "name": "수박 한 조각",
        "price": 6,
        "desc": "시원하고 달콤한 수박"
      },
      {
        "id": "summer_icecream",
        "slot": "hold",
        "name": "아이스크림",
        "price": 7,
        "desc": "딸기·민트 두 덩이 아이스크림"
      },
      {
        "id": "summer_fan",
        "slot": "hold",
        "name": "태극 부채",
        "price": 7,
        "desc": "살랑살랑 바람 부채"
      },
      {
        "id": "summer_bug_net",
        "slot": "hold",
        "name": "잠자리채",
        "price": 8,
        "desc": "여름 곤충 관찰용 잠자리채"
      },
      {
        "id": "summer_duck_tube",
        "slot": "side",
        "name": "오리 튜브",
        "price": 9,
        "desc": "물놀이 친구 노란 오리 튜브"
      },
      {
        "id": "summer_sandcastle",
        "slot": "side",
        "name": "모래성",
        "price": 9,
        "desc": "깃발 꽂힌 모래성"
      },
      {
        "id": "summer_sunflower",
        "slot": "side",
        "name": "해바라기",
        "price": 8,
        "desc": "키 큰 해바라기"
      },
      {
        "id": "summer_sand_beach",
        "slot": "grass",
        "name": "모래사장",
        "price": 10,
        "desc": "조개와 불가사리가 있는 모래사장"
      },
      {
        "id": "summer_sun",
        "slot": "back",
        "name": "반짝 햇님",
        "price": 12,
        "desc": "하늘에서 빛나는 여름 햇님"
      },
      {
        "id": "summer_fireflies",
        "slot": "back",
        "name": "반딧불이",
        "price": 12,
        "desc": "여름밤 반짝이는 반딧불이"
      }
    ]
  },
  {
    "group": "🍁 가을",
    "items": [
      {
        "id": "autumn_maple_tree",
        "slot": "back",
        "name": "단풍나무",
        "price": 15,
        "desc": "찰스 뒤에 붉게 물든 단풍나무"
      },
      {
        "id": "head_maple_beret",
        "slot": "head",
        "name": "단풍잎 베레모",
        "price": 6,
        "desc": "붉게 물든 단풍잎 포인트가 달린 가을 베레모"
      },
      {
        "id": "neck_acorn_scarf",
        "slot": "neck",
        "name": "도토리 니트 목도리",
        "price": 8,
        "desc": "포근하고 따뜻한 도토리 패턴 핸드메이드 니트 목도리"
      },
      {
        "id": "back_maple_carpet",
        "slot": "grass",
        "name": "황금빛 낙엽 카펫",
        "price": 9,
        "desc": "찰스 발밑에 소복이 쌓인 가을 낙엽"
      },
      {
        "id": "autumn_acorn_hat",
        "slot": "head",
        "name": "도토리 모자",
        "price": 6,
        "desc": "도토리 깍정이 모양 모자"
      },
      {
        "id": "autumn_sweet_potato",
        "slot": "hold",
        "name": "군고구마",
        "price": 6,
        "desc": "호호 불어 먹는 군고구마"
      },
      {
        "id": "autumn_ginkgo_bundle",
        "slot": "hold",
        "name": "은행잎 다발",
        "price": 6,
        "desc": "노란 은행잎 꽃다발"
      },
      {
        "id": "autumn_book",
        "slot": "hold",
        "name": "성경책",
        "price": 7,
        "desc": "독서의 계절, 빨간 표지 성경책"
      },
      {
        "id": "autumn_scarecrow",
        "slot": "side",
        "name": "허수아비",
        "price": 10,
        "desc": "들판을 지키는 허수아비"
      },
      {
        "id": "autumn_squirrel",
        "slot": "side",
        "name": "다람쥐",
        "price": 9,
        "desc": "도토리를 좋아하는 다람쥐"
      },
      {
        "id": "autumn_ginkgo_carpet",
        "slot": "grass",
        "name": "은행잎 카펫",
        "price": 9,
        "desc": "노랗게 깔린 은행잎"
      },
      {
        "id": "autumn_full_moon",
        "slot": "back",
        "name": "한가위 보름달",
        "price": 12,
        "desc": "추석 밤 둥근 보름달"
      },
      {
        "id": "autumn_leaf_fall",
        "slot": "back",
        "name": "떨어지는 낙엽",
        "price": 12,
        "desc": "찰스 주위로 떨어지는 단풍잎"
      },
      {
        "id": "hold_autumn_lantern",
        "slot": "hold",
        "name": "가을밤 랜턴",
        "price": 7,
        "desc": "어두운 가을밤을 은은하게 비추는 따뜻한 랜턴"
      },
      {
        "id": "hold_apple_basket",
        "slot": "hold",
        "name": "꿀사과 바구니",
        "price": 8,
        "desc": "가을 수확의 기쁨을 담은 달콤한 꿀사과 바구니"
      },
      {
        "id": "side_autumn_pumpkin",
        "slot": "side",
        "name": "탐스러운 가을 단호박",
        "price": 6,
        "desc": "찰스 곁에 놓인 둥글둥글한 가을 단호박"
      }
    ]
  },
  {
    "group": "❄️ 겨울",
    "items": [
      {
        "id": "head_santa_hat",
        "slot": "head",
        "name": "산타 모자",
        "price": 8,
        "desc": "성탄의 기쁨을 전하는 따뜻한 붉은 털모자와 하얀 방울"
      },
      {
        "id": "head_snow_earmuffs",
        "slot": "head",
        "name": "포근한 눈꽃 귀도리",
        "price": 8,
        "desc": "겨울 칼바람에도 찰스의 귀를 따스하게 보호해주는 털 귀도리"
      },
      {
        "id": "neck_winter_muffler",
        "slot": "neck",
        "name": "빨간 체크 방울 목도리",
        "price": 8,
        "desc": "찰스의 목둘레를 따스하게 감싸주는 크리스마스 레드 체크 패턴 목도리"
      },
      {
        "id": "hold_hot_cocoa",
        "slot": "hold",
        "name": "김 솔솔 핫초코 머그잔",
        "price": 9,
        "desc": "얼어붙은 몸과 마음을 녹여주는 달콤하고 따뜻한 핫초코"
      },
      {
        "id": "side_blessing_giftbox",
        "slot": "side",
        "name": "선물상자",
        "price": 7,
        "desc": "하늘로부터 내려오는 온갖 좋은 은사와 온전한 선물의 상자"
      },
      {
        "id": "side_winter_snowman",
        "slot": "side",
        "name": "찰스 꼬마 눈사람",
        "price": 10,
        "desc": "찰스를 쏙 빼닮아 방긋 웃고 있는 깜찍한 아기 눈사람"
      },
      {
        "id": "back_snow_carpet",
        "slot": "grass",
        "name": "소복소복 흰 눈밭 카펫",
        "price": 10,
        "desc": "찰스의 발걸음마다 뽀드득 맑은 소리가 나는 깨끗하고 포근한 눈밭"
      },
      {
        "id": "back_snow_fall",
        "slot": "back",
        "name": "찰스에도 눈이와요",
        "price": 15,
        "desc": "말씀을 사모하는 찰스 위로 가늘고 섬세한 은혜의 눈꽃 결정들이 소복이 내려앉아요"
      },
      {
        "id": "back_my_christmas_tree",
        "slot": "back",
        "name": "나만의 크리스마스 트리",
        "price": 15,
        "desc": "성경 통독으로 키우고 친구 응원으로 직접 꾸민 세상에 단 하나뿐인 나만의 크리스마스 트리"
      },
      {
        "id": "winter_beanie",
        "slot": "head",
        "name": "방울 털 비니",
        "price": 7,
        "desc": "하얀 방울이 달린 파란 털 비니"
      },
      {
        "id": "winter_fish_bread",
        "slot": "hold",
        "name": "붕어빵 봉지",
        "price": 7,
        "desc": "김이 모락모락 나는 따끈한 붕어빵"
      },
      {
        "id": "winter_snowball",
        "slot": "hold",
        "name": "눈덩이",
        "price": 5,
        "desc": "뭉쳐 놓은 동글동글 눈덩이"
      },
      {
        "id": "winter_sled",
        "slot": "side",
        "name": "빨간 썰매",
        "price": 10,
        "desc": "눈 언덕을 씽씽 달리는 썰매"
      },
      {
        "id": "winter_penguin",
        "slot": "side",
        "name": "아기 펭귄",
        "price": 9,
        "desc": "찰스와 친구가 된 아기 펭귄"
      },
      {
        "id": "winter_wreath",
        "slot": "side",
        "name": "성탄 리스",
        "price": 9,
        "desc": "빨간 열매와 리본이 달린 성탄 리스"
      },
      {
        "id": "winter_ice_rink",
        "slot": "grass",
        "name": "꽁꽁 얼음판",
        "price": 10,
        "desc": "반짝반짝 미끄러운 얼음판"
      },
      {
        "id": "winter_aurora",
        "slot": "back",
        "name": "겨울밤 오로라",
        "price": 15,
        "desc": "하늘에 일렁이는 초록·보라 오로라"
      }
    ]
  },
  {
    "group": "🏫 학교 행사",
    "items": [
      {
        "id": "school_grad_cap",
        "slot": "head",
        "name": "졸업 학사모",
        "price": 10,
        "desc": "졸업을 앞둔 9학년이 성경 완독 메달을 받은 뒤(11월부터) 살 수 있는 학사모",
        "reward": "graduation"
      },
      {
        "id": "school_sports_flag",
        "slot": "hold",
        "name": "체육대회 응원깃발",
        "price": 7,
        "desc": "체육대회 응원 깃발"
      },
      {
        "id": "school_camp_tent",
        "slot": "side",
        "name": "영성캠프 텐트",
        "price": 10,
        "desc": "영성캠프의 추억이 담긴 텐트"
      },
      {
        "id": "school_bible_medal",
        "slot": "neck",
        "name": "성경 완독 메달",
        "price": 0,
        "desc": "성경 66권을 다 읽으면 받는 메달",
        "reward": "bible"
      }
    ]
  }
];
