(() => {
  const link = document.createElement('a');
  link.href = '../';
  link.textContent = '← 전체 실험실';
  link.setAttribute('aria-label', '이상한 실험실 전체 목록으로 돌아가기');
  Object.assign(link.style, {
    position: 'fixed',
    left: '14px',
    bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    zIndex: '9999',
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '38px',
    padding: '0 14px',
    borderRadius: '999px',
    background: 'rgba(12, 16, 26, 0.86)',
    color: '#f4f6fb',
    border: '1px solid rgba(255, 255, 255, 0.22)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    fontFamily: '"Noto Sans KR", system-ui, sans-serif',
    fontSize: '13px',
    fontWeight: '700',
    textDecoration: 'none',
    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)'
  });

  // Keep clear of fixed bottom bars on spend-100t and cosmic-zoom
  const p = window.location.pathname;
  if (p.includes('spend-100t')) {
    link.style.bottom = 'calc(74px + env(safe-area-inset-bottom, 0px))';
  } else if (p.includes('cosmic-zoom')) {
    link.style.bottom = 'auto';
    link.style.top = '102px';
  }

  document.body.appendChild(link);
})();
