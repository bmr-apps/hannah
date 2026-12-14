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
    "group": "악기",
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
      }
    ]
  }
];
