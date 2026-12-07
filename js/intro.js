/* Opening intro: the field video plays full screen, the AgriCloud logo draws in,
   then the logo settles into the header and the dashboard appears.
   Tap, click or press any key to skip. */
(function () {
  const root = document.documentElement;
  const intro = document.getElementById('intro');
  if (!intro) return;
  if (!root.classList.contains('intro-on')) { intro.remove(); return; }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) root.classList.add('intro-reduced');
  const HOLD = reduce ? 1200 : 3400;
  let done = false;

  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    window.removeEventListener('keydown', finish);

    // Fly the logo into its place in the header
    const mark = document.getElementById('introMark');
    const target = document.querySelector('.topbar .brand-mark');
    if (mark && target && !reduce) {
      const a = mark.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      if (b.width > 0) {
        const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
        const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
        const k = b.width / a.width;
        mark.style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;
      }
    }
    intro.classList.add('leaving');
    root.classList.add('intro-out');
    root.classList.remove('intro-on');
    setTimeout(() => {
      intro.remove();
      root.classList.remove('intro-out', 'intro-reduced');
    }, reduce ? 500 : 1100);
  }

  const timer = setTimeout(finish, HOLD);
  intro.addEventListener('click', finish);
  window.addEventListener('keydown', finish);
  // never leave the intro stuck if something goes wrong
  window.addEventListener('error', () => setTimeout(finish, 600), { once: true });
})();
