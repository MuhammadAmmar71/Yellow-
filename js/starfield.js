/* =========================================================
   STARFIELD + GLITTER
   Builds two particle layers:
     1. Soft twinkling dots (ambient stars)
     2. Four-point "glitter" sparkles (brighter, rotate + flash)
   ========================================================= */

function buildStarfield() {
  const field = document.getElementById('starfield');

  // Layer 1: ambient twinkling dots
  const dotCount = 90;
  for (let i = 0; i < dotCount; i++) {
    const s = document.createElement('div');
    s.className = 'star drift';
    const size = Math.random() * 2.5 + 1.5;
    s.style.width = `${size}px`;
    s.style.height = `${size}px`;
    s.style.left = `${Math.random() * 100}%`;
    s.style.top = `${Math.random() * 100}%`;
    s.style.setProperty('--dur', `${3 + Math.random() * 4}s`);
    s.style.setProperty('--delay', `${Math.random() * 5}s`);
    s.style.setProperty('--ddur', `${40 + Math.random() * 60}s`);
    field.appendChild(s);
  }

  // Layer 2: bright glitter sparkles (four-point star shape via inline SVG)
  const sparkleCount = 26;
  const sparkleColors = ['#FFDE59', '#FFC93C', '#FFF7CC', '#FFB627'];
  for (let i = 0; i < sparkleCount; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'sparkle';
    const size = Math.random() * 10 + 8;
    const color = sparkleColors[Math.floor(Math.random() * sparkleColors.length)];
    wrap.style.width = `${size}px`;
    wrap.style.height = `${size}px`;
    wrap.style.left = `${Math.random() * 100}%`;
    wrap.style.top = `${Math.random() * 100}%`;
    wrap.style.setProperty('--sdur', `${2 + Math.random() * 3}s`);
    wrap.style.setProperty('--sdelay', `${Math.random() * 6}s`);
    wrap.innerHTML = `
      <svg viewBox="0 0 24 24" width="100%" height="100%">
        <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="${color}" />
      </svg>`;
    field.appendChild(wrap);
  }
}

buildStarfield();
