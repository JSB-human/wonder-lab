/*
 * 광고 자리. 지금은 꺼져 있어 외부 광고 코드를 전혀 불러오지 않는다.
 *
 * 켜는 순서
 *  1. 애드센스 '사이트'에서 jsbean.art가 '준비됨'인지 확인한다. (하위 도메인은 따로 추가하지 않는다)
 *  2. 애드센스에서 lab용 디스플레이 광고 단위를 만들고 data-ad-slot 숫자를 확인한다.
 *  3. 애드센스 '개인 정보 보호 및 메시지'에서 유럽 규정 동의 메시지를 게시한다.
 *  4. node tools/ads-on.mjs <숫자> 를 실행한다. 이 파일과 privacy/index.html의 안내 문장, 시행일이 함께 바뀐다.
 *
 * 광고는 첫 화면(목록) 한 곳에만 둔다. 광고가 안 오거나 막히면 자리를 접는다.
 *
 * 자리는 <div data-wl-ad="이름" hidden></div>로 만든다. 잘못 누르기 쉬운 게임 화면이나 버튼 바로 옆에는 두지 않는다.
 */
(() => {
  const ADS = {
    enabled: true,
    client: 'ca-pub-2428762540238019',
    slots: { hub: '1965532675' },
  };

  if (!ADS.enabled || location.hostname !== 'lab.jsbean.art') return;
  const places = [...document.querySelectorAll('[data-wl-ad]')].filter((el) => /^\d+$/.test(ADS.slots[el.dataset.wlAd] || ''));
  if (!places.length) return;

  const style = document.createElement('style');
  style.textContent = `
    [data-wl-ad] { margin-block: 36px; min-width: 0; text-align: center; }
    [data-wl-ad] small { display: block; margin-bottom: 6px; font-size: 0.72rem; opacity: 0.7; }
    [data-wl-ad] ins { display: block; min-height: 100px; }
    [data-wl-ad]:has(ins[data-ad-status="unfilled"]) { display: none; }`;
  document.head.append(style);

  for (const el of places) {
    const label = document.createElement('small');
    label.textContent = '광고';
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.dataset.adClient = ADS.client;
    ins.dataset.adSlot = ADS.slots[el.dataset.wlAd];
    ins.dataset.adFormat = 'auto';
    ins.dataset.fullWidthResponsive = 'true';
    el.replaceChildren(label, ins);
    el.hidden = false;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS.client}`;
  // 광고 차단 등으로 코드를 못 받으면 빈칸을 남기지 않는다
  const fold = () => { for (const el of places) if (!el.querySelector('ins[data-ad-status="filled"]')) el.hidden = true; };
  script.onerror = fold;
  // 코드는 받았는데 답이 끝내 없을 때도 접는다. 읽는 자리가 밀리지 않게 화면 밖에 있을 때만
  setTimeout(() => { for (const el of places) if (!el.querySelector('ins[data-ad-status]')) { const r = el.getBoundingClientRect(); if (r.top > innerHeight) el.hidden = true; } }, 12000);
  document.head.append(script);
})();
