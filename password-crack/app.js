(() => {
  /* ==============================================================
   * 비밀번호, 얼마나 버틸까?
   * 공격자가 실제로 쓰는 순서(흔한 비밀번호 → 단어 → 키보드 패턴 → 날짜 …)를 흉내 내
   * "추측 횟수"를 추정합니다. 비밀번호를 여러 패턴 조각으로 나누는 모든 방법 중
   * 추측 횟수가 가장 적은 분해를 동적 계획법으로 찾습니다 (zxcvbn과 같은 발상, 코드는 직접 작성).
   *
   * 개인정보: 이 파일은 네트워크 요청을 하지 않고, 입력값이나 결과를 저장하지 않습니다.
   * ============================================================ */

  /* ---------- word lists ---------- */
  // 유출 비밀번호 순위 목록에 자주 오르는 값 + 한국에서 흔히 보이는 패턴. 순서는 대략적입니다.
  const COMMON = `123456 123456789 12345678 password qwerty123 qwerty1 111111 12345 secret 123123
1234567890 1234567 000000 qwerty abc123 password1 iloveyou 11111111 dragon monkey
123321 654321 666666 121212 1q2w3e4r 1q2w3e4r5t qwer1234 asdf1234 zxcv1234 qwerasdf
1qaz2wsx q1w2e3r4 a1b2c3d4 1234qwer aa123456 a123456 a12345678 asd123 qwe123 zxc123
112233 123qwe 1q2w3e 1q2w3e4r! qwer1234! password123 admin admin123 root test test123
guest welcome login letmein master sunshine princess football baseball soccer superman
batman starwars shadow michael jennifer jordan hunter ranger harley charlie killer
trustno1 whatever freedom flower hello hello123 loveme love lovely iloveu 7777777 888888
999999 555555 1111 0000 1234 12341234 11223344 147258369 159753 147258 789456 789456123
456789 987654321 0987654321 asdfgh asdfghjkl qwertyuiop zxcvbnm qazwsx 1qazxsw2 zaq12wsx
!qaz2wsx p@ssw0rd passw0rd pass1234 changeme default samsung apple google naver kakao
daum korea seoul busan sarang saranghae iloveyou1 love1004 1004 10041004 angel angel1004
cyworld starcraft lineage maple maplestory pokemon doraemon hellokitty kitty cookie
chocolate banana orange purple tigers lions eagles twins doosan lotte giants chelsea
liverpool arsenal barcelona minecraft roblox fortnite computer internet qwerty12 qwerty1234
abcd1234 abcdef abcdefg abcd aaaaaa a1234567 q1w2e3r4t5 1a2b3c4d zxcvbn asdf qwer zxcv
qwe asd zxc 123qwe!@# qwe123!@# 1q2w3e4r5t6y 12qwaszx qwaszx 1234asdf asdf1234! 0123456789
01234567 7654321 12121212 aaaa1111 a1s2d3f4 abc12345 test1234 admin1234 password! iloveyou!
superstar sweety jessica ashley daniel thomas andrew joshua matthew 5201314 summer winter
pepper ginger buster tigger bailey cheese mustang access internet1 qwerty!@# letmein1`.split(/\s+/);

  // 흔한 영어 단어·이름 (비밀번호에 자주 들어가는 것 위주, 대략적 순서)
  const ENGLISH = `love password dragon monkey master shadow sunshine princess flower hello welcome
secret angel baby lover friend forever freedom summer winter spring autumn happy happiness
rainbow star moon sky ocean music guitar piano dance magic power king queen prince
tiger lion eagle wolf bear panda rabbit kitty puppy dog cat fish bird horse dolphin butterfly
cherry apple banana orange lemon strawberry chocolate candy cookie sugar honey sweet sweetie
darling family mother father sister brother always never dream hope peace heaven
pass word admin user login test game games player soccer football baseball basketball
hockey tennis golf school college student teacher doctor money business computer
internet phone mobile coffee pizza chicken beer purple yellow green black white silver
golden gold diamond crystal blue pink red heart smile sunny lucky super hero ninja
pirate wizard knight dream girl boy lady man woman hunter killer gamer cool hot fire ice
snow rain storm thunder lightning shadow dark light night day morning evening house home
garden flower rose lily daisy jasmine mike michael daniel david james john robert jessica
ashley jennifer sarah emily anna maria kevin jason alex chris thomas andrew joseph ryan
brian eric steven justin charlie jack harry oliver sophia olivia emma grace lucy amy`.split(/\s+/);

  // 로마자로 쓴 한국어 단어·성씨
  const ROMAN = `sarang saranghae saranghaeyo annyeong annyeonghaseyo hanguk hangug korea daehanminguk
seoul busan daegu incheon gwangju daejeon ulsan jeju oppa unni eonni noona nuna hyung
dongsaeng chingu eomma umma appa jagiya yeobo gomawo kamsahamnida gamsahamnida haengbok
haneul bada kimchi bibimbap soju daebak hwaiting fighting aigoo mianhae bogoshipda
maknae kpop bts blackpink twice kim lee park choi jung jeong kang cho yoon jang lim han
seo shin kwon hwang ahn song yoo hong jeon moon yang son bae baek heo nam minsu jisu
minji jiwoo seoyeon minjun seojun hayoon doyun`.split(/\s+/);

  // 영문 자판으로 치는 일이 많은 한글 단어 (2음절 이상)
  const KOREAN = `사랑 사랑해 사랑해요 안녕 안녕하세요 비밀번호 비번 하늘 바다 행복 우리 대한민국 한국
서울 부산 대구 인천 광주 대전 제주 엄마 아빠 친구 가족 사과 바보 고양이 강아지 토끼 김치
축구 야구 농구 희망 영원 천사 공주 왕자 자기 자기야 여보 오빠 언니 누나 동생 아기 애기
행운 구름 바람 나무 장미 벚꽃 여름 가을 겨울 무지개 우주 지구 태양 하나 하나님 예수 주님
감사 감사합니다 고마워 미안해 보고싶다 보고싶어 좋아 좋아해 최고 대박 화이팅 파이팅 귀요미
이쁜이 예쁜이 바나나 딸기 포도 수박 커피 라면 치킨 피자 초콜릿 학교 회사 컴퓨터 인터넷
게임 리니지 메이플 카카오 네이버 삼성 현대 기아 두산 롯데 한화 음악 노래 영화 여행 자유
평화 마음 생각 시간 세상 인생 운명 기억 추억 비밀 열쇠 우리집 가나다 가나다라 홍길동 철수
영희 민수 지수 민지 서연 민준 서준 하윤 도윤 지우 별빛 달빛 햇살 소망 기쁨 사랑이 우정`.split(/\s+/);

  // 패스프레이즈용 한글 낱말 (생성기와 검사기가 같은 목록을 씁니다)
  const PHRASE_SOURCE = `고양이 강아지 토끼 호랑이 사자 코끼리 기린 하마 여우 늑대 판다 펭귄 거북이 다람쥐
고슴도치 수달 너구리 사슴 노루 염소 돼지 당나귀 낙타 원숭이 고릴라 코알라 캥거루 두더지
박쥐 오리 거위 백조 참새 비둘기 독수리 부엉이 올빼미 앵무새 공작 타조 병아리 개구리
두꺼비 도마뱀 악어 문어 오징어 고래 상어 돌고래 해파리 불가사리 조개 소라 새우 가재 연어
고등어 멸치 참치 붕어 잉어 메기 나비 개미 거미 잠자리 매미 메뚜기 반딧불 무당벌레 달팽이
지렁이 모기 사과 배추 감자 고구마 당근 양파 마늘 오이 호박 버섯 옥수수 토마토 수박 참외
포도 복숭아 자두 살구 앵두 레몬 바나나 파인애플 망고 키위 체리 대추 호두 김밥 떡볶이
라면 국수 냉면 비빔밥 불고기 갈비 만두 순대 김치 된장 고추장 간장 소금 설탕 후추 식초
참기름 두부 우유 치즈 버터 케이크 과자 사탕 초콜릿 아이스크림 팥빙수 호떡 붕어빵 미역국
삼계탕 탕수육 피자 치킨 햄버거 샌드위치 커피 녹차 홍차 주스 콜라 사이다 시리얼 누룽지
숭늉 연필 지우개 공책 가방 필통 책상 의자 침대 베개 이불 거울 안경 우산 모자 장갑 양말
신발 운동화 구두 치마 바지 셔츠 조끼 외투 목도리 손수건 지갑 열쇠 자물쇠 상자 바구니
접시 그릇 숟가락 젓가락 냄비 주전자 사다리 전등 촛불 성냥 라디오 전화기 카메라 사진 액자
달력 편지 엽서 우표 봉투 신문 잡지 사전 소설 동화 만화 지도 나침반 망원경 현미경 풍선
인형 장난감 블록 퍼즐 주사위 구슬 팽이 그네 미끄럼틀 자전거 자동차 버스 기차 지하철
비행기 헬리콥터 요트 잠수함 로켓 트럭 택시 오토바이 스키 수레 손수레 하늘 구름 바람
무지개 번개 천둥 소나기 안개 이슬 서리 눈송이 햇살 노을 새벽 아침 저녁 한낮 밤하늘 별빛
달빛 은하수 바다 파도 모래 해변 갯벌 호수 연못 냇물 시냇물 강물 폭포 산봉우리 언덕 들판
초원 사막 동굴 절벽 화산 빙하 숲속 나무 소나무 대나무 단풍 은행잎 장미 튤립 국화 진달래
개나리 해바라기 민들레 코스모스 무궁화 백합 수선화 연꽃 갈대 이끼 잔디 열매 나뭇잎 학교
도서관 병원 약국 시장 공원 놀이터 운동장 체육관 미술관 박물관 극장 영화관 정류장 공항
항구 등대 터널 골목 광장 분수 우체국 은행 식당 카페 서점 문구점 시골 마을 도시 궁궐
성벽 정원 온실 농장 목장 과수원 텃밭 지붕 다락방 창문 현관 마당 부엌 거실 욕실 베란다
선생님 의사 간호사 요리사 소방관 경찰관 우체부 농부 어부 화가 작가 가수 배우 기자 판사
군인 조종사 선장 탐험가 마술사 광대 왕자 공주 기사 해적 마법사 요정 거인 난쟁이 노래
음악 그림 이야기 수수께끼 비밀 약속 행운 선물 축제 여행 모험 산책 소풍 운동 축구 야구
농구 배구 수영 태권도 줄넘기 숨바꼭질 보물 열기구 피아노 기타 바이올린 첼로 플루트 나팔
장구 가야금 하모니카 실로폰 탬버린 트럼펫 빨강 노랑 파랑 초록 보라 주황 분홍 하양 검정
회색 갈색 하늘색 금색 은색 봄날 여름 가을 겨울 월요일 화요일 수요일 목요일 금요일 토요일
일요일 내일 어제 오늘 지구 달님 태양 화성 금성 목성 토성 수성 해왕성 천왕성 혜성 유성
별자리 우주선 위성 단추 바늘 실타래 리본 왕관 보석 진주 반지 목걸이 귀걸이 팔찌 돌멩이
조약돌 모닥불 등불 횃불 깃발 지팡이 망토 방패 갑옷 투구 화살 대포 성냥개비 연기 불꽃
얼음 고드름 눈사람 장화 비옷 부채 선풍기 냉장고 세탁기 청소기 전자레인지 텔레비전 컴퓨터
키보드 마우스 모니터 노트북 스피커 이어폰 마이크 건전지 충전기 전구 로봇 도토리 솔방울
밤송이 강낭콩 완두콩 콩나물 시금치 상추 브로콜리 양배추 고사리 미나리 생강 계피 녹두
보리 밀가루 찹쌀 누에 고치 거북선 첨성대 석굴암 한옥 기와 초가집 장독대 항아리 맷돌
절구 화로 가마솥 부뚜막 아궁이 툇마루 대청 마루 창호지 병풍 붓글씨 먹물 벼루 한지 부채춤
탈춤 농악 강강술래 윷놀이 제기 투호 널뛰기 연날리기 썰물 밀물 수평선 지평선 등대지기
나룻배 뗏목 돛단배 노젓기 고래밥 오솔길 징검다리 돌담 울타리 대문 우물 두레박 물레방아
허수아비 참새떼 메아리 산들바람 회오리 눈보라 봄비 여우비 장마 가뭄 단비 무더위 한파
첫눈 함박눈 진눈깨비 우박 아지랑이 그림자 발자국 손바닥 발바닥 무릎 어깨 이마 눈썹
콧등 입술 머리카락 손톱 주먹 미소 웃음 눈물 하품 재채기 기지개 낮잠 꿈나라 이불속 베갯잇
자장가 동요 피리 오카리나 탁구 볼링 당구 배드민턴 체조 마라톤 등산 낚시 캠핑 소나타 왈츠
행진곡 교향곡 오페라 뮤지컬 연극 인형극 그림책 일기장 수첩 도장 지도책 백과사전 크레파스
물감 도화지 색종이 가위바위보 고무줄 공기놀이 구름다리 시소 회전목마 관람차 롤러코스터
솜사탕 팝콘 핫도그 군고구마 군밤 붕어빵틀 김장 송편 식혜 수정과 약과 강정 엿가락 인절미
가래떡 호박죽 팥죽 전복 홍합 꽃게 대게 가리비 해삼 성게 미역 다시마 김부각 오징어채`.split(/\s+/);

  /* ---------- 한글 ↔ 두벌식 자판 ---------- */
  const CHO = ['r', 'R', 's', 'e', 'E', 'f', 'a', 'q', 'Q', 't', 'T', 'd', 'w', 'W', 'c', 'z', 'x', 'v', 'g'];
  const JUNG = ['k', 'o', 'i', 'O', 'j', 'p', 'u', 'P', 'h', 'hk', 'ho', 'hl', 'y', 'n', 'nj', 'np', 'nl', 'b', 'm', 'ml', 'l'];
  const JONG = ['', 'r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'qt', 't', 'T', 'd', 'w', 'c', 'z', 'x', 'v', 'g'];
  // compatibility jamo ㄱ(0x3131)…ㅣ(0x3163) → keys
  const COMPAT = 'ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const COMPAT_KEYS = ['r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'E', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'Q', 'qt', 't', 'T', 'd', 'w', 'W', 'c', 'z', 'x', 'v', 'g',
    'k', 'o', 'i', 'O', 'j', 'p', 'u', 'P', 'h', 'hk', 'ho', 'hl', 'y', 'n', 'nj', 'np', 'nl', 'b', 'm', 'ml', 'l'];

  /** 한글 → 영문 모드에서 같은 자리를 눌렀을 때의 문자열 ("안녕" → "dkssud") */
  function hangulToKeys(str) {
    let out = '';
    for (const ch of str) {
      const c = ch.codePointAt(0);
      if (c >= 0xac00 && c <= 0xd7a3) {
        const idx = c - 0xac00;
        out += CHO[Math.floor(idx / 588)] + JUNG[Math.floor((idx % 588) / 28)] + JONG[idx % 28];
      } else {
        const k = COMPAT.indexOf(ch);
        out += k >= 0 ? COMPAT_KEYS[k] : ch;
      }
    }
    return out;
  }

  const KEY_JAMO = {
    r: 'ㄱ', R: 'ㄲ', s: 'ㄴ', e: 'ㄷ', E: 'ㄸ', f: 'ㄹ', a: 'ㅁ', q: 'ㅂ', Q: 'ㅃ', t: 'ㅅ', T: 'ㅆ', d: 'ㅇ',
    w: 'ㅈ', W: 'ㅉ', c: 'ㅊ', z: 'ㅋ', x: 'ㅌ', v: 'ㅍ', g: 'ㅎ',
    k: 'ㅏ', o: 'ㅐ', i: 'ㅑ', O: 'ㅒ', j: 'ㅓ', p: 'ㅔ', u: 'ㅕ', P: 'ㅖ', h: 'ㅗ', y: 'ㅛ', n: 'ㅜ', b: 'ㅠ', m: 'ㅡ', l: 'ㅣ'
  };
  const CHO_J = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG_J = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG_J = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const VOWEL_PAIR = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
  const FINAL_PAIR = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
  const FINAL_SPLIT = Object.fromEntries(Object.entries(FINAL_PAIR).map(([k, v]) => [v, [k[0], k[1]]]));
  const isVowel = (j) => JUNG_J.includes(j);

  /** 영문 자판 입력 → 두벌식 한글 ("dkssudgktpdy" → "안녕하세요") */
  function keysToHangul(str) {
    let out = '';
    let cho = '';
    let jung = '';
    let jong = '';
    const flush = () => {
      if (cho && jung) out += String.fromCharCode(0xac00 + (CHO_J.indexOf(cho) * 21 + JUNG_J.indexOf(jung)) * 28 + JONG_J.indexOf(jong));
      else out += cho + jung + jong;
      cho = ''; jung = ''; jong = '';
    };
    for (const ch of str) {
      const j = KEY_JAMO[ch] || KEY_JAMO[ch.toLowerCase()];
      if (!j || !/[a-zA-Z]/.test(ch)) { flush(); out += ch; continue; }
      if (isVowel(j)) {
        if (jong) {
          // the final consonant moves to start the next syllable
          const split = FINAL_SPLIT[jong];
          let carry;
          if (split) { jong = split[0]; carry = split[1]; } else { carry = jong; jong = ''; }
          flush();
          cho = carry; jung = j;
        } else if (jung) {
          const pair = VOWEL_PAIR[jung + j];
          if (pair) jung = pair;
          else { flush(); jung = j; }
        } else {
          jung = j;
        }
      } else if (!cho && !jung) {
        cho = j;
      } else if (cho && !jung) {
        flush(); cho = j;
      } else if (!cho && jung) {
        flush(); cho = j;
      } else if (!jong) {
        if (JONG_J.includes(j)) jong = j;
        else { flush(); cho = j; }
      } else {
        const pair = FINAL_PAIR[jong + j];
        if (pair) jong = pair;
        else { flush(); cho = j; }
      }
    }
    flush();
    return out;
  }

  /* ---------- dictionaries ---------- */
  function rankedMap(list, keyOf = (w) => w.toLowerCase()) {
    const m = new Map();
    let rank = 0;
    for (const w of list) {
      if (!w) continue;
      const k = keyOf(w);
      if (k.length < 3 || m.has(k)) continue;
      rank += 1;
      m.set(k, { rank, word: w });
    }
    return m;
  }

  // passphrase words: only those typed without Shift (no ㄲㄸㅃㅆㅉㅒㅖ), unique key sequences
  const PHRASE_WORDS = [];
  {
    const seenKeys = new Set();
    for (const w of PHRASE_SOURCE) {
      if (!w) continue;
      const k = hangulToKeys(w);
      if (k !== k.toLowerCase() || k.length < 3 || seenKeys.has(k)) continue;
      seenKeys.add(k);
      PHRASE_WORDS.push({ word: w, keys: k });
    }
  }
  const PHRASE_MAP = new Map(PHRASE_WORDS.map((p) => [p.keys, { rank: PHRASE_WORDS.length, word: p.word }]));

  const DICTS = [
    { id: 'common', label: '흔한 비밀번호', map: rankedMap(COMMON) },
    { id: 'english', label: '흔한 영어 단어·이름', map: rankedMap(ENGLISH) },
    { id: 'roman', label: '로마자 한국어', map: rankedMap(ROMAN) },
    { id: 'korean', label: '영문 자판으로 친 한글', map: rankedMap(KOREAN, (w) => hangulToKeys(w).toLowerCase()) },
    // attackers may know this page's list, so every word costs the full list size
    { id: 'phrase', label: '이 페이지의 단어 목록', map: PHRASE_MAP }
  ];
  const MAX_WORD = Math.max(...DICTS.flatMap((d) => [...d.map.keys()].map((k) => k.length)));

  /* ---------- keyboards ---------- */
  function buildQwerty() {
    const rows = [
      ['`~', '1!', '2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)', '-_', '=+'],
      ['qQ', 'wW', 'eE', 'rR', 'tT', 'yY', 'uU', 'iI', 'oO', 'pP', '[{', ']}', '\\|'],
      ['aA', 'sS', 'dD', 'fF', 'gG', 'hH', 'jJ', 'kK', 'lL', ';:', '\'"'],
      ['zZ', 'xX', 'cC', 'vV', 'bB', 'nN', 'mM', ',<', '.>', '/?']
    ];
    const x0 = [0, 1.5, 1.75, 2.25]; // physical stagger of each row, in key widths
    const keys = [];
    rows.forEach((row, r) => row.forEach((pair, c) => keys.push({ r, x: x0[r] + c, pair })));
    return buildGraph(keys, (a, b) => {
      if (a.r === b.r) return Math.abs(a.x - b.x) === 1;
      return Math.abs(a.r - b.r) === 1 && Math.abs(a.x - b.x) <= 0.8;
    });
  }
  function buildKeypad() {
    const pos = { 7: [0, 0], 8: [1, 0], 9: [2, 0], 4: [0, 1], 5: [1, 1], 6: [2, 1], 1: [0, 2], 2: [1, 2], 3: [2, 2], 0: [0.5, 3] };
    const keys = Object.entries(pos).map(([ch, [x, r]]) => ({ r, x, pair: ch }));
    return buildGraph(keys, (a, b) => Math.abs(a.r - b.r) <= 1 && Math.abs(a.x - b.x) <= 1);
  }
  function buildGraph(keys, adjacent) {
    const of = {};
    keys.forEach((k, i) => { [...k.pair].forEach((ch, s) => { of[ch] = { k: i, shifted: s === 1 }; }); });
    const nb = keys.map((a, i) => {
      const m = new Map();
      keys.forEach((b, j) => {
        if (i !== j && adjacent(a, b)) m.set(j, `${Math.sign(b.r - a.r)}:${Math.sign(Math.round((b.x - a.x) * 2))}`);
      });
      return m;
    });
    const starts = Object.keys(of).length;
    const degree = nb.reduce((s, m) => s + m.size, 0) / nb.length;
    return { of, nb, starts, degree };
  }
  const GRAPHS = { qwerty: buildQwerty(), keypad: buildKeypad() };

  /* ---------- math helpers ---------- */
  function nCk(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return r;
  }
  const FACT = [1];
  for (let i = 1; i <= 200; i++) FACT[i] = FACT[i - 1] * i;
  const fact = (n) => (n <= 200 ? FACT[n] : Infinity);
  const REF_YEAR = new Date().getFullYear();
  const MIN_YEAR_SPACE = 20;
  const ADDITIVE = 10000; // cost of every extra piece (an attacker must also guess how many pieces)
  const ANALYZE_MAX = 64;

  function upperVariations(token) {
    const letters = token.replace(/[^a-zA-Z]/g, '');
    if (!letters || letters === letters.toLowerCase()) return 1;
    if (/^[A-Z][^A-Z]*$/.test(token) || /^[^A-Z]*[A-Z]$/.test(token) || letters === letters.toUpperCase()) return 2;
    const U = (letters.match(/[A-Z]/g) || []).length;
    const L = letters.length - U;
    let v = 0;
    for (let i = 1; i <= Math.min(U, L); i++) v += nCk(U + L, i);
    return v;
  }

  function cardinality(s) {
    let c = 0;
    if (/[a-z]/.test(s)) c += 26;
    if (/[A-Z]/.test(s)) c += 26;
    if (/[0-9]/.test(s)) c += 10;
    if (/[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(s)) c += 33;
    if (/[^\x20-\x7e]/.test(s)) c += 100;
    return c || 10;
  }

  /* ---------- l33t ---------- */
  const L33T = {
    a: ['4', '@'], b: ['8'], c: ['(', '{', '[', '<'], e: ['3'], g: ['6', '9'], i: ['1', '!', '|'],
    l: ['1', '|', '7'], o: ['0'], s: ['$', '5'], t: ['+', '7'], x: ['%'], z: ['2']
  };
  const L33T_REV = {};
  for (const [letter, subs] of Object.entries(L33T)) for (const s of subs) (L33T_REV[s] ||= []).push(letter);

  function unleetVariants(tok) {
    let variants = [{ text: '', subs: {} }];
    for (const ch of tok) {
      const opts = L33T_REV[ch];
      if (!opts) { variants.forEach((v) => { v.text += ch; }); continue; }
      const next = [];
      for (const v of variants) {
        for (const o of opts) next.push({ text: v.text + o, subs: { ...v.subs, [ch]: o } });
      }
      variants = next.slice(0, 64);
    }
    return variants;
  }

  function l33tVariations(token, subs) {
    let v = 1;
    const lower = token.toLowerCase();
    for (const [sub, letter] of Object.entries(subs)) {
      const S = [...lower].filter((c) => c === sub).length;
      const U = [...lower].filter((c) => c === letter).length;
      if (S === 0 || U === 0) v *= 2;
      else {
        let p = 0;
        for (let i = 1; i <= Math.min(U, S); i++) p += nCk(U + S, i);
        v *= p;
      }
    }
    return v;
  }

  /* ---------- matchers ---------- */
  function dictionaryMatches(pw) {
    const out = [];
    const n = pw.length;
    const lower = pw.toLowerCase();
    const rev = [...lower].reverse().join('');
    const hasLeet = /[4@8({[<3691!|70$5+%2]/.test(lower);
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < Math.min(n, i + MAX_WORD); j++) {
        const tok = lower.slice(i, j + 1);
        for (const d of DICTS) {
          const hit = d.map.get(tok);
          if (hit) out.push({ pattern: 'dictionary', dict: d.id, dictLabel: d.label, i, j, token: pw.slice(i, j + 1), rank: hit.rank, word: hit.word });
          // the same text typed backwards
          const rtok = rev.slice(n - 1 - j, n - i);
          const rhit = rtok !== tok && d.map.get(rtok);
          if (rhit) out.push({ pattern: 'dictionary', dict: d.id, dictLabel: d.label, i, j, token: pw.slice(i, j + 1), rank: rhit.rank, word: rhit.word, reversed: true });
        }
        if (hasLeet && /[4@8({[<3691!|70$5+%2]/.test(tok) && /[a-z]/.test(tok)) {
          for (const v of unleetVariants(tok)) {
            if (v.text === tok) continue;
            for (const d of DICTS) {
              if (d.id === 'korean' || d.id === 'phrase') continue;
              const hit = d.map.get(v.text);
              if (hit) out.push({ pattern: 'dictionary', dict: d.id, dictLabel: d.label, i, j, token: pw.slice(i, j + 1), rank: hit.rank, word: hit.word, l33t: true, subs: v.subs });
            }
          }
        }
      }
    }
    return out;
  }

  function phraseMatches(pw) {
    // two or more words from the passphrase list joined by one consistent separator (or none)
    const out = [];
    const lower = pw.toLowerCase();
    const n = lower.length;
    const wordsAt = [];
    for (let i = 0; i < n; i++) {
      wordsAt[i] = [];
      for (let j = i + 2; j < Math.min(n, i + MAX_WORD); j++) if (PHRASE_MAP.has(lower.slice(i, j + 1))) wordsAt[i].push(j);
    }
    for (let i = 0; i < n; i++) {
      for (const sep of ['', '-', '_', '.', ' ', '/']) {
        let frontier = wordsAt[i].map((j) => ({ end: j, k: 1 }));
        let guard = 0;
        while (frontier.length && guard++ < 20) {
          const next = [];
          for (const f of frontier) {
            const s = f.end + 1 + sep.length;
            if (sep && lower.slice(f.end + 1, s) !== sep) continue;
            if (s >= n) continue;
            for (const j of wordsAt[s] || []) {
              next.push({ end: j, k: f.k + 1 });
              out.push({ pattern: 'phrase', i, j, token: pw.slice(i, j + 1), words: f.k + 1, sep });
            }
          }
          frontier = next.slice(0, 50);
        }
      }
    }
    return out;
  }

  function spatialMatches(pw) {
    const out = [];
    for (const [name, g] of Object.entries(GRAPHS)) {
      let i = 0;
      while (i < pw.length - 2) {
        let j = i;
        let turns = 0;
        let lastDir = null;
        let shifted = g.of[pw[i]]?.shifted ? 1 : 0;
        while (j + 1 < pw.length) {
          const a = g.of[pw[j]];
          const b = g.of[pw[j + 1]];
          if (!a || !b) break;
          const dir = g.nb[a.k].get(b.k);
          if (!dir) break;
          if (dir !== lastDir) { turns += 1; lastDir = dir; }
          if (b.shifted) shifted += 1;
          j += 1;
        }
        if (j - i + 1 >= 3) out.push({ pattern: 'spatial', graph: name, i, j, token: pw.slice(i, j + 1), turns, shifted });
        i = Math.max(i + 1, j);
      }
    }
    return out;
  }

  function sequenceMatches(pw) {
    const out = [];
    const cls = (c) => (/[a-z]/.test(c) ? 'l' : /[A-Z]/.test(c) ? 'u' : /[0-9]/.test(c) ? 'd' : null);
    let i = 0;
    while (i < pw.length - 2) {
      const delta = pw.charCodeAt(i + 1) - pw.charCodeAt(i);
      const c = cls(pw[i]);
      if (c && Math.abs(delta) >= 1 && Math.abs(delta) <= 5 && cls(pw[i + 1]) === c) {
        let j = i + 1;
        while (j + 1 < pw.length && pw.charCodeAt(j + 1) - pw.charCodeAt(j) === delta && cls(pw[j + 1]) === c) j += 1;
        if (j - i + 1 >= 3) {
          out.push({ pattern: 'sequence', i, j, token: pw.slice(i, j + 1), delta });
          i = j;
          continue;
        }
      }
      i += 1;
    }
    return out;
  }

  function repeatMatches(pw) {
    const out = [];
    const n = pw.length;
    for (let i = 0; i < n - 1; i++) {
      let best = null;
      for (let b = 1; b <= Math.floor((n - i) / 2); b++) {
        const base = pw.slice(i, i + b);
        let count = 1;
        while (pw.startsWith(base, i + count * b)) count += 1;
        if (count >= 2 && (!best || b * count > best.span)) best = { b, count, span: b * count, base };
      }
      if (best && best.span >= 3) {
        const prev = out[out.length - 1];
        if (prev && prev.j === i + best.span - 1) continue; // same run seen from an earlier start
        out.push({ pattern: 'repeat', i, j: i + best.span - 1, token: pw.slice(i, i + best.span), base: best.base, count: best.count });
      }
    }
    return out;
  }

  const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const validMD = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= DAYS[m - 1];
  const twoDigitYear = (yy) => (yy <= REF_YEAR % 100 ? 2000 + yy : 1900 + yy);

  function dateMatches(pw) {
    const out = [];
    const n = pw.length;
    for (let i = 0; i < n; i++) {
      for (let len = 4; len <= 10 && i + len <= n; len++) {
        const tok = pw.slice(i, i + len);
        let y = null;
        let m = null;
        let d = null;
        let sep = '';
        let kind = '';
        if (/^\d+$/.test(tok)) {
          if (len === 4) { m = +tok.slice(0, 2); d = +tok.slice(2); kind = 'mmdd'; }
          else if (len === 6) { y = twoDigitYear(+tok.slice(0, 2)); m = +tok.slice(2, 4); d = +tok.slice(4); kind = 'yymmdd'; }
          else if (len === 8) { y = +tok.slice(0, 4); m = +tok.slice(4, 6); d = +tok.slice(6); kind = 'yyyymmdd'; if (y < 1900 || y > 2099) continue; }
          else continue;
        } else {
          const r = tok.match(/^(\d{4}|\d{2})([-./_ ])(\d{1,2})\2(\d{1,2})$/);
          if (!r) continue;
          y = r[1].length === 4 ? +r[1] : twoDigitYear(+r[1]);
          if (y < 1900 || y > 2099) continue;
          m = +r[3]; d = +r[4]; sep = r[2]; kind = 'sep';
        }
        if (!validMD(m, d)) continue;
        out.push({ pattern: 'date', i, j: i + len - 1, token: tok, year: y, month: m, day: d, sep, kind });
      }
      const yr = pw.slice(i, i + 4);
      if (/^(19|20)\d\d$/.test(yr)) out.push({ pattern: 'year', i, j: i + 3, token: yr, year: +yr });
    }
    const re = /010[-. ]?\d{4}[-. ]?\d{4}/g;
    let mm;
    while ((mm = re.exec(pw))) out.push({ pattern: 'phone', i: mm.index, j: mm.index + mm[0].length - 1, token: mm[0] });
    return out;
  }

  /* ---------- guesses per match ---------- */
  const memoBase = new Map();

  function spatialGuesses(m) {
    const g = GRAPHS[m.graph];
    const L = m.token.length;
    let guesses = 0;
    for (let i = 2; i <= L; i++) {
      for (let j = 1; j <= Math.min(m.turns, i - 1); j++) guesses += nCk(i - 1, j - 1) * g.starts * g.degree ** j;
    }
    if (m.shifted) {
      const S = m.shifted;
      const U = L - S;
      if (U === 0) guesses *= 2;
      else {
        let v = 0;
        for (let i = 1; i <= Math.min(S, U); i++) v += nCk(S + U, i);
        guesses *= v;
      }
    }
    return guesses;
  }

  function matchGuesses(m, pwLen) {
    let g;
    switch (m.pattern) {
      case 'dictionary':
        if (m.dict === 'korean') {
          // exact Shift usage for ㄲ/ㅆ… is part of the word; anything else is a capitalisation choice
          const exact = hangulToKeys(m.word);
          g = m.rank * (m.token === exact ? 1 : upperVariations(m.token));
        } else {
          g = m.rank * upperVariations(m.token);
        }
        if (m.l33t) g *= l33tVariations(m.token, m.subs);
        if (m.reversed) g *= 2;
        break;
      case 'phrase':
        g = PHRASE_WORDS.length ** m.words;
        break;
      case 'spatial':
        g = spatialGuesses(m);
        break;
      case 'sequence': {
        const first = m.token[0];
        const base = 'aAzZ019'.includes(first) ? 4 : /\d/.test(first) ? 10 : 26;
        g = base * m.token.length * (m.delta < 0 ? 2 : 1);
        break;
      }
      case 'repeat': {
        if (!memoBase.has(m.base)) memoBase.set(m.base, mostGuessable(m.base).guesses);
        g = memoBase.get(m.base) * m.count;
        break;
      }
      case 'date':
        g = m.kind === 'mmdd' ? 366 : 365 * Math.max(Math.abs(m.year - REF_YEAR), MIN_YEAR_SPACE) * (m.sep ? 4 : 1);
        break;
      case 'year':
        g = Math.max(Math.abs(m.year - REF_YEAR), MIN_YEAR_SPACE);
        break;
      case 'phone':
        g = 1e8; // 010 다음 8자리 전부
        break;
      case 'brute':
      default:
        g = Math.min(1e300, cardinality(m.token) ** m.token.length);
    }
    if (m.token.length < pwLen) g = Math.max(g, m.token.length === 1 ? 10 : 50);
    return Math.max(1, g);
  }

  /* ---------- minimum-guess decomposition ---------- */
  function mostGuessable(pw) {
    const n = pw.length;
    if (!n) return { guesses: 1, sequence: [] };
    const matches = [
      ...dictionaryMatches(pw), ...phraseMatches(pw), ...spatialMatches(pw),
      ...sequenceMatches(pw), ...repeatMatches(pw), ...dateMatches(pw)
    ];
    const byEnd = Array.from({ length: n }, () => []);
    for (const m of matches) {
      m.guesses = matchGuesses(m, n);
      byEnd[m.j].push(m);
    }
    // opt[k]: Map(pieces → { pi: product of guesses, g: total, m: last match })
    const opt = Array.from({ length: n }, () => new Map());
    const consider = (m, l) => {
      const k = m.j;
      let pi = m.guesses;
      if (l > 1) pi *= opt[m.i - 1].get(l - 1).pi;
      const g = fact(l) * pi + ADDITIVE ** (l - 1);
      for (const [ll, v] of opt[k]) if (ll <= l && v.g <= g) return;
      opt[k].set(l, { pi, g, m });
    };
    for (let k = 0; k < n; k++) {
      for (const m of byEnd[k]) {
        if (m.i === 0) consider(m, 1);
        else for (const l of [...opt[m.i - 1].keys()]) consider(m, l + 1);
      }
      for (let i = 0; i <= k; i++) {
        const token = pw.slice(i, k + 1);
        const bm = { pattern: 'brute', i, j: k, token };
        bm.guesses = matchGuesses(bm, n);
        if (i === 0) consider(bm, 1);
        else for (const l of [...opt[i - 1].keys()]) consider(bm, l + 1);
      }
    }
    let bestL = 0;
    let bestG = Infinity;
    for (const [l, v] of opt[n - 1]) if (v.g < bestG) { bestG = v.g; bestL = l; }
    const sequence = [];
    let k = n - 1;
    let l = bestL;
    while (k >= 0) {
      const m = opt[k].get(l).m;
      sequence.unshift(m);
      k = m.i - 1;
      l -= 1;
    }
    return { guesses: bestG, sequence };
  }

  /**
   * estimate(password) → { guesses, log10, sequence, keys, hangul, truncated }
   * Hangul typed directly is analysed as the keys pressed on a 2-set keyboard.
   */
  function estimate(password) {
    const hangul = /[\u1100-\u11ff\u3131-\u318e\uac00-\ud7a3]/.test(password);
    const keys = hangul ? hangulToKeys(password) : password;
    // long inputs are analysed in 64-character chunks (patterns spanning a chunk edge are missed)
    memoBase.clear();
    let guesses = 1;
    const sequence = [];
    for (let at = 0; at < keys.length; at += ANALYZE_MAX) {
      const chunk = keys.slice(at, at + ANALYZE_MAX);
      const res = mostGuessable(chunk);
      guesses = Math.min(1e300, guesses * res.guesses);
      res.sequence.forEach((m) => sequence.push({ ...m, i: m.i + at, j: m.j + at }));
    }
    const truncated = keys.length > ANALYZE_MAX;
    return { guesses, log10: Math.log10(Math.max(1, guesses)), sequence, keys, hangul, truncated };
  }

  /* ---------- attack scenarios ---------- */
  // hashcat v6.2.6 benchmark, NVIDIA GeForce RTX 4090 (Chick3nman, 2022)
  const BENCH = {
    md5: { label: 'MD5', rate: 164.1e9 },
    sha1: { label: 'SHA-1', rate: 50638.7e6 },
    ntlm: { label: 'NTLM', rate: 288.5e9 },
    bcrypt5: 184.0e3 // bcrypt $2*$, 32 iterations (cost 5)
  };
  const BCRYPT10 = BENCH.bcrypt5 / 32; // cost 10 = 1,024 iterations → 32× slower (estimate)

  function scenarios({ gpus = 1, fast = 'md5' } = {}) {
    return [
      { id: 'online-limited', name: '온라인 공격 · 시도 제한 있음', rate: 100 / 3600, rateText: '시간당 100회', note: '로그인 창에 직접 넣어 보는 공격. 실패가 쌓이면 막는 사이트라고 가정했어요.' },
      { id: 'online-open', name: '온라인 공격 · 제한 없음', rate: 10, rateText: '초당 10회', note: '실패해도 막지 않는 허술한 사이트라고 가정했어요.' },
      { id: 'bcrypt', name: '유출 후 · bcrypt로 저장된 경우', rate: BCRYPT10 * gpus, rateText: `초당 약 ${fmtInt(BCRYPT10 * gpus)}회`, note: `느린 해시 bcrypt(비용 10). RTX 4090 ${gpus}대 기준 추정치예요.` },
      { id: 'fast', name: `유출 후 · ${BENCH[fast].label}로 저장된 경우`, rate: BENCH[fast].rate * gpus, rateText: `초당 약 ${fmtBig(BENCH[fast].rate * gpus)}회`, note: `빠른 해시 ${BENCH[fast].label}. RTX 4090 ${gpus}대 기준이에요.` }
    ];
  }

  /* ---------- Korean number / duration formatting ---------- */
  const UNITS = [[1e44, '재'], [1e40, '정'], [1e36, '간'], [1e32, '구'], [1e28, '양'], [1e24, '자'], [1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
  function fmtInt(v) { return Math.round(v).toLocaleString('ko-KR'); }
  function fmtBig(v) {
    if (!Number.isFinite(v)) return '셀 수 없이 많은';
    if (v < 1e4) return fmtInt(v);
    if (v >= 1e48) return `10^${Math.floor(Math.log10(v))}`;
    for (const [u, name] of UNITS) {
      if (v >= u) {
        const x = v / u;
        return `${x >= 100 ? fmtInt(x) : x >= 10 ? x.toFixed(0) : x.toFixed(1).replace(/\.0$/, '')}${name}`;
      }
    }
    return fmtInt(v);
  }

  const MIN = 60;
  const HOUR = 3600;
  const DAY = 86400;
  const YEAR = 365.25 * DAY;
  const UNIVERSE_YEARS = 1.38e10;
  function fmtDuration(sec) {
    if (!(sec >= 0)) return '—';
    if (sec < 1) return '1초도 안 걸려요';
    if (sec < MIN) return `${Math.round(sec)}초`;
    if (sec < HOUR) return `${Math.round(sec / MIN)}분`;
    if (sec < DAY) return `${Math.round(sec / HOUR)}시간`;
    if (sec < 31 * DAY) return `${Math.round(sec / DAY)}일`;
    if (sec < YEAR) return `${Math.round(sec / (YEAR / 12))}개월`;
    const y = sec / YEAR;
    if (y < 100) return `${Math.round(y)}년`;
    if (y < 1e4) return `${Math.round(y / 100)}세기`;
    if (y > UNIVERSE_YEARS) return '우주 나이(약 138억 년)보다 김';
    return `${fmtBig(y)} 년`;
  }

  /* ---------- strength bands ---------- */
  const BANDS = [
    { max: 4, label: '매우 위험', color: '#f43f5e', text: '로그인 창에 직접 넣어 보는 것만으로도 뚫릴 수 있어요.' },
    { max: 8, label: '위험', color: '#fb7185', text: '사이트에서 유출되면 어떤 방식으로 저장됐든 금방 풀려요.' },
    { max: 12, label: '약함', color: '#fb923c', text: 'bcrypt처럼 느린 해시라면 버티지만, 빠른 해시라면 금방 풀려요.' },
    { max: 16, label: '보통', color: '#facc15', text: '느린 해시라면 사실상 안전하고, 빠른 해시라면 시간 문제예요.' },
    { max: 20, label: '강함', color: '#4ade80', text: '빠른 해시로 저장돼도 GPU 한 대로는 오래 걸려요.' },
    { max: Infinity, label: '매우 강함', color: '#2dd4bf', text: '추측으로 맞히기는 현실적으로 어려워요. 다른 곳에 재사용만 하지 마세요.' }
  ];
  const bandOf = (log10) => BANDS.find((b) => log10 < b.max);

  /* ---------- explanations & tips ---------- */
  const PATTERN_COLOR = {
    dictionary: '#fb7185', phrase: '#2dd4bf', spatial: '#fb923c', sequence: '#fbbf24', repeat: '#facc15',
    date: '#a78bfa', year: '#a78bfa', phone: '#c084fc', brute: '#60a5fa'
  };

  function classesOf(t) {
    const p = [];
    if (/[a-z]/.test(t)) p.push('소문자');
    if (/[A-Z]/.test(t)) p.push('대문자');
    if (/[0-9]/.test(t)) p.push('숫자');
    if (/[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(t)) p.push('특수문자');
    if (/[^\x20-\x7e]/.test(t)) p.push('기타 문자');
    return p.join('·');
  }

  function describe(m) {
    switch (m.pattern) {
      case 'dictionary': {
        let title = m.dictLabel;
        let text;
        if (m.dict === 'korean') text = `한글 '${m.word}'를 영문 모드에서 친 것이에요. 한영 변환은 공격 사전에 쉽게 추가할 수 있어요.`;
        else if (m.dict === 'phrase') text = `이 페이지 단어 목록의 '${m.word}'. 목록 전체(${PHRASE_WORDS.length}개)를 다 시도한다고 봤어요.`;
        else if (m.dict === 'common') text = `'${m.word}'는 유출 비밀번호 목록 맨 앞쪽에 있는 값이에요.`;
        else if (m.dict === 'roman') text = `한국어를 로마자로 쓴 '${m.word}'. 짧은 사전 단어예요.`;
        else text = `'${m.word}'는 흔한 단어·이름이에요.`;
        const extra = [];
        if (m.l33t) extra.push(`${Object.entries(m.subs).map(([s, l]) => `${l}→${s}`).join(', ')} 치환은 공격 도구가 자동으로 시도해요`);
        if (m.reversed) extra.push('거꾸로 쓴 것도 바로 시도해요');
        const up = upperVariations(m.token);
        if (up > 1 && m.dict !== 'korean') extra.push('대문자 위치도 흔한 패턴이에요');
        if (extra.length) text += ` ${extra.join(' · ')}.`;
        if (m.l33t) title += ' + 문자 치환';
        if (m.reversed) title += ' (거꾸로)';
        return { title, text };
      }
      case 'phrase':
        return { title: `단어 ${m.words}개 이어 붙이기`, text: `이 페이지 목록의 단어 ${m.words}개. 공격자가 목록을 안다고 가정해 ${PHRASE_WORDS.length}^${m.words}가지로 셌어요.` };
      case 'spatial': {
        const where = m.graph === 'keypad' ? '숫자 키패드' : '키보드';
        return { title: `${where} 줄 따라 치기`, text: `${where}에서 이웃한 키를 이어 친 패턴이에요 (꺾은 횟수 ${m.turns}번${m.shifted ? `, Shift ${m.shifted}번` : ''}). 키 배치를 아는 공격자는 이런 경로부터 시도해요.` };
      }
      case 'sequence':
        return { title: '순서대로 늘어놓기', text: `${m.delta > 0 ? '오름차순' : '내림차순'} 연속 문자예요. 시작 글자와 길이만 맞히면 돼요.` };
      case 'repeat':
        return { title: '반복', text: `'${m.base.length > 12 ? `${m.base.slice(0, 12)}…` : m.base}'를 ${m.count}번 되풀이했어요. 반복은 길이를 늘려도 추측 횟수는 거의 늘지 않아요.` };
      case 'date': {
        const y = m.year ? `${m.year}년 ` : '';
        return { title: '날짜', text: `${y}${m.month}월 ${m.day}일로 읽혀요. 생일·기념일은 SNS 등에서 알아내기 쉽고, 날짜는 수만 가지뿐이에요.` };
      }
      case 'year':
        return { title: '연도', text: `${m.year}년. 최근 연도는 공격자가 가장 먼저 넣어 보는 숫자예요.` };
      case 'phone':
        return { title: '휴대폰 번호 형태', text: '010 뒤 8자리는 1억 가지뿐이고, 본인이나 가족 번호라면 훨씬 쉽게 추측돼요.' };
      default:
        return { title: m.truncated ? '나머지 (자세히 분석하지 않음)' : '패턴 없음', text: `${m.token.length}글자 ${classesOf(m.token)} 조합을 모두 시도해야 해요. 패턴이 없을수록 이 부분이 길어야 강해져요.` };
    }
  }

  function tipsFor(est, pw) {
    const tips = [];
    const has = (p, f = () => true) => est.sequence.some((m) => m.pattern === p && f(m));
    if (has('dictionary', (m) => m.dict === 'common')) tips.push('유출 목록에 흔한 비밀번호가 들어 있어요. 앞뒤에 숫자나 !를 붙여도 공격자는 그 변형부터 시도해요.');
    if (has('dictionary', (m) => m.l33t)) tips.push('a→@, o→0 같은 치환은 거의 도움이 되지 않아요. 치환 대신 길이를 늘리세요.');
    if (has('dictionary', (m) => m.dict === 'korean')) tips.push('한글을 영문 모드로 친 단어 하나는 생각보다 약해요. 서로 관계없는 단어 여러 개를 이어 보세요.');
    if (has('spatial')) tips.push('qwer, 1q2w처럼 키보드를 따라 친 패턴은 가장 먼저 시도되는 후보예요.');
    if (has('date') || has('year')) tips.push('생년월일·연도는 피하세요. 알려진 정보로 범위가 확 줄어들어요.');
    if (has('phone')) tips.push('전화번호는 주변 사람이 다 아는 정보예요. 비밀번호에 넣지 마세요.');
    if (has('repeat') || has('sequence')) tips.push('반복과 연속 문자는 길이만 늘리고 강도는 거의 그대로예요.');
    if (/^[A-Z][^A-Z]*$/.test(pw) || /[!@#$%^&*.?]$/.test(pw)) tips.push('첫 글자만 대문자, 끝에 특수문자 하나는 가장 흔한 규칙이라 공격자도 그렇게 시도해요.');
    if (est.keys.length < 12) tips.push(`지금 ${est.keys.length}글자예요. 패턴 없이 길게 만드는 것이 가장 확실한 방법이에요. 무작위 단어 4~6개를 이은 패스프레이즈도 좋아요.`);
    if (est.log10 >= 16) tips.push('충분히 강해요. 이제 가장 큰 위험은 재사용이에요. 사이트마다 다르게 쓰고, 2단계 인증을 켜 두세요.');
    tips.push('비밀번호 관리자를 쓰면 사이트마다 다른 긴 무작위 비밀번호를 외울 필요가 없어요.');
    return [...new Set(tips)].slice(0, 5);
  }

  /* ---------- passphrase generator ---------- */
  function randomIndex(n, rng) {
    // unbiased: rejection sampling on 32-bit values
    const limit = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    for (;;) {
      rng(buf);
      if (buf[0] < limit) return buf[0] % n;
    }
  }
  function makePassphrase(count, rng) {
    const words = [];
    for (let i = 0; i < count; i++) words.push(PHRASE_WORDS[randomIndex(PHRASE_WORDS.length, rng)]);
    return { words, keys: words.map((w) => w.keys).join('-'), hangul: words.map((w) => w.word).join(' '), bits: count * Math.log2(PHRASE_WORDS.length), space: PHRASE_WORDS.length ** count };
  }

  const API = {
    estimate, hangulToKeys, keysToHangul, fmtDuration, fmtBig, scenarios, bandOf, describe, tipsFor,
    makePassphrase, PHRASE_WORDS, BENCH, BCRYPT10, GRAPHS, upperVariations, DICTS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document === 'undefined') return;

  /* ==============================================================
   * UI
   * ============================================================ */
  const $ = (id) => document.getElementById(id);
  const input = $('pw');
  const toggle = $('pw-toggle');
  const clearBtn = $('pw-clear');
  const lenEl = $('pw-len');
  const out = $('result');
  const emptyEl = $('empty');
  const srEl = $('sr');
  let gpus = 1;
  let fast = 'md5';
  let visible = false;
  let last = null;
  let srTimer = 0;

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mask = (s) => '•'.repeat([...s].length);
  const guessText = (g) => `${fmtBig(g)}${g >= 1e4 ? ' ' : ''}번`;

  function renderScenarios(guesses) {
    $('scen-list').innerHTML = scenarios({ gpus, fast }).map((s) => {
      const t = fmtDuration(guesses / s.rate);
      const secs = guesses / s.rate;
      const tone = secs < YEAR ? 'bad' : secs < 1000 * YEAR ? 'mid' : 'good';
      return `<li class="scen scen--${tone}">
        <div class="scen__top"><span class="scen__name">${s.name}</span><strong class="scen__time">${t}</strong></div>
        <p class="scen__note"><span class="mono">${s.rateText}</span> · ${s.note}</p>
      </li>`;
    }).join('');
  }

  function render() {
    const pw = input.value;
    lenEl.textContent = `${[...pw].length}자`;
    clearBtn.hidden = !pw;
    if (!pw) {
      out.hidden = true;
      emptyEl.hidden = false;
      last = null;
      return;
    }
    emptyEl.hidden = true;
    out.hidden = false;
    const est = estimate(pw);
    last = est;
    const band = bandOf(est.log10);

    $('band').textContent = band.label;
    $('band').style.color = band.color;
    $('band-text').textContent = band.text;
    $('guesses').textContent = guessText(est.guesses);
    $('guesses-exp').textContent = `≈ 10^${est.log10.toFixed(1)} · 2^${(est.log10 / Math.log10(2)).toFixed(0)}`;
    const fill = $('meter-fill');
    fill.style.transform = `scaleX(${Math.max(0.03, Math.min(1, est.log10 / 22)).toFixed(3)})`;
    fill.style.background = band.color;

    const notes = [];
    if (est.hangul) notes.push('한글로 입력됐어요. 대부분의 사이트는 한글 비밀번호를 받지 않으니, 영문 모드에서 같은 자리를 눌렀을 때의 글자로 분석했어요.');
    if (est.truncated) notes.push(`길어서 ${ANALYZE_MAX}글자씩 나눠 분석했어요. 나눈 경계에 걸친 패턴은 놓칠 수 있어요.`);
    $('notes').innerHTML = notes.map((t) => `<p>${esc(t)}</p>`).join('');
    $('notes').hidden = !notes.length;

    renderScenarios(est.guesses);

    // segment strip + explanations
    const show = (t) => (visible ? esc(t) : mask(t));
    $('segments').innerHTML = est.sequence.map((m, idx) => `<span class="seg" style="--c:${PATTERN_COLOR[m.pattern]};flex-grow:${m.token.length}" data-idx="${idx}"><span class="seg__tok mono">${show(m.token)}</span></span>`).join('');
    $('parts').innerHTML = est.sequence.map((m) => {
      const d = describe(m);
      const ko = m.pattern === 'dictionary' && m.dict === 'korean' && visible ? ` <span class="part__ko">= ${esc(m.word)}</span>` : '';
      return `<li class="part" style="--c:${PATTERN_COLOR[m.pattern]}">
        <div class="part__top"><span class="part__tok mono">${show(m.token)}</span>${ko}<span class="part__g mono">${guessText(m.guesses)}</span></div>
        <p class="part__title">${esc(d.title)}</p>
        <p class="part__text">${esc(visible ? d.text : d.text.replace(/'[^']*'/g, "'••'").replace(/\d{1,4}(?=년|월|일)/g, '••'))}</p>
      </li>`;
    }).join('');
    $('parts-math').textContent = est.sequence.length > 1
      ? `조각 ${est.sequence.length}개: 각 조각의 추측 횟수를 곱하고, 조각을 어떤 순서로 붙였는지(${est.sequence.length}!)와 조각 수 자체를 맞히는 비용을 더했어요.`
      : '조각 하나로 읽혀요. 그 조각의 추측 횟수가 곧 전체예요.';

    $('tips').innerHTML = tipsFor(est, est.keys).map((t) => `<li>${esc(t)}</li>`).join('');

    clearTimeout(srTimer);
    srTimer = setTimeout(() => {
      srEl.textContent = `${band.label}. 추정 추측 횟수 ${guessText(est.guesses)}. 유출 후 빠른 해시 기준 ${fmtDuration(est.guesses / (BENCH[fast].rate * gpus))}.`;
    }, 900);
  }

  input.addEventListener('input', render);
  toggle.addEventListener('click', () => {
    visible = !visible;
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.textContent = visible ? '숨기기' : '보기';
    toggle.setAttribute('aria-label', visible ? '비밀번호 숨기기' : '비밀번호 보기');
    render();
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    render();
    input.focus();
  });

  document.querySelectorAll('[data-gpus]').forEach((b) => b.addEventListener('click', () => {
    gpus = +b.dataset.gpus;
    document.querySelectorAll('[data-gpus]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    if (last) renderScenarios(last.guesses);
    renderPhraseTimes();
  }));
  $('fast-hash').addEventListener('change', (e) => {
    fast = e.target.value;
    if (last) renderScenarios(last.guesses);
    renderPhraseTimes();
  });

  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => {
    input.value = b.dataset.example;
    if (!visible) toggle.click();
    else render();
    input.focus();
  }));

  /* ---------- passphrase card ---------- */
  const rng = (buf) => window.crypto.getRandomValues(buf);
  let words = 6;
  let phrase = null;

  function renderPhraseTimes() {
    if (!phrase) return;
    const fastRate = BENCH[fast].rate * gpus;
    $('pp-times').innerHTML = `
      <li><span>유출 후 · bcrypt</span><strong>${fmtDuration(phrase.space / (BCRYPT10 * gpus))}</strong></li>
      <li><span>유출 후 · ${BENCH[fast].label}</span><strong>${fmtDuration(phrase.space / fastRate)}</strong></li>`;
  }

  function newPhrase() {
    phrase = makePassphrase(words, rng);
    $('pp-words').innerHTML = phrase.words.map((w) => `<span class="pp-word"><b>${esc(w.word)}</b><small class="mono">${esc(w.keys)}</small></span>`).join('');
    $('pp-keys').textContent = phrase.keys;
    $('pp-bits').textContent = `${PHRASE_WORDS.length.toLocaleString('ko-KR')}^${words} = 약 ${fmtBig(phrase.space)} 가지 ≈ ${phrase.bits.toFixed(1)}비트`;
    renderPhraseTimes();
  }
  $('pp-count').addEventListener('input', (e) => {
    words = +e.target.value;
    $('pp-count-out').textContent = `${words}개`;
    newPhrase();
  });
  $('pp-new').addEventListener('click', newPhrase);
  $('pp-copy').addEventListener('click', async () => {
    const ok = await window.WonderLab?.copyText(phrase.keys);
    window.WonderLab?.toast(ok ? '복사했어요. 이 페이지는 이 값을 어디에도 저장하지 않아요.' : '복사하지 못했어요. 직접 선택해 복사해 주세요.');
  });
  $('pp-test').addEventListener('click', () => {
    input.value = phrase.keys;
    if (!visible) toggle.click();
    else render();
    input.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  });
  $('pp-size').textContent = PHRASE_WORDS.length.toLocaleString('ko-KR');

  /* ---------- share (never includes the password or its result) ---------- */
  $('btn-share').addEventListener('click', () => {
    window.WonderLab?.share({
      title: '비밀번호, 얼마나 버틸까?',
      text: '내 비밀번호가 해킹에 얼마나 버티는지 확인해 보세요. 입력한 값은 브라우저 밖으로 나가지 않아요.'
    });
  });

  // fill in benchmark figures from one place
  $('bench-md5').textContent = `${(BENCH.md5.rate / 1e9).toFixed(1)} GH/s`;
  $('bench-sha1').textContent = `${(BENCH.sha1.rate / 1e9).toFixed(1)} GH/s`;
  $('bench-ntlm').textContent = `${(BENCH.ntlm.rate / 1e9).toFixed(1)} GH/s`;
  $('bench-bcrypt').textContent = `${(BENCH.bcrypt5 / 1e3).toFixed(1)} kH/s`;
  $('bench-bcrypt10').textContent = `약 ${fmtInt(BCRYPT10)} H/s`;

  newPhrase();
  render();
})();
