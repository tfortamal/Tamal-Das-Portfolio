// ============================================================
// Loading screen (inspired by the Walbi intro on Awwwards)
// 1. Black stage. A segmented orange bar fills and a counter runs up as
//    the real resources arrive: the web fonts and every image on the page.
//    Meanwhile giant initials "TD." slide in from the right.
// 2. At 100% the bar segments clear, the letters slide out to the left and
//    the black stage wipes off to the left, revealing the landing page.
// 3. The orange dot after the wordmark flies to the top-right corner and
//    becomes the menu ball; the headline words slide up.
// Without GSAP, or with reduced motion, the loader simply fades out.
// Flat colour only: no glows, no shadows.
// ============================================================
(function () {
  const html = document.documentElement;
  const loader = document.getElementById("loader");
  const bar = document.getElementById("loaderBar");
  const num = document.getElementById("loaderNum");
  const mark = document.getElementById("loaderMark");
  const word = document.getElementById("loaderWord");
  const markDot = document.getElementById("loaderMarkDot");
  const dot = document.getElementById("loaderDot");
  if (!loader) return;

  const hasGsap = typeof gsap !== "undefined";
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Opened mid-page (reload while scrolled, or a #section link): no headline intro.
  const atTop = window.scrollY < 10 && !location.hash;

  // ---- Segmented bar: about one segment per 22px, 24 to 72 segments ----
  const segCount = Math.max(24, Math.min(72, Math.round(bar.clientWidth / 22)));
  const segs = [];
  for (let i = 0; i < segCount; i++) {
    const s = document.createElement("span");
    s.className = "loaderSeg";
    bar.appendChild(s);
    segs.push(s);
  }

  // ---- Wordmark: one span per letter, sized to fill the screen width ----
  const text = word.textContent;
  word.textContent = "";
  const letters = text.split("").map((ch) => {
    const m = document.createElement("span");
    m.className = "loaderLetterMask";
    const l = document.createElement("span");
    l.className = "loaderLetter";
    l.textContent = ch;
    m.appendChild(l);
    word.appendChild(m);
    return l;
  });

  function fitMark() {
    mark.style.fontSize = "100px";
    // Text width from the first letter to the end of the dot. offset* values
    // ignore transforms, so this is right even while letters are animating.
    const natural = markDot.offsetLeft + markDot.offsetWidth - word.offsetLeft;
    const avail = mark.clientWidth;
    // Fill the width, but never more than ~60% of the visible height
    // (landscape phones).
    const byWidth = (100 * avail) / natural;
    const byHeight = (window.innerHeight * 0.6) / 0.92;
    mark.style.fontSize = Math.floor(Math.min(byWidth, byHeight)) + "px";
  }
  fitMark();
  window.addEventListener("resize", fitMark);

  // Letters slide in once Anton is ready (or after 1.2 s, whichever is first),
  // so the wordmark never jumps from a fallback font.
  const antonReady = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load("1em Anton"), new Promise((r) => setTimeout(r, 1200))])
    : Promise.resolve();
  if (hasGsap && !reduced) {
    gsap.set(letters, { xPercent: 105 });
    gsap.set(markDot, { scale: 0 });
    antonReady.then(() => {
      fitMark();
      gsap.to(letters, { xPercent: 0, duration: 0.65, stagger: 0.06, ease: "power4.out" });
      gsap.to(markDot, { scale: 1, duration: 0.5, ease: "back.out(2)", delay: 0.3 });
    });
  } else {
    antonReady.then(fitMark);
  }

  // ---- Resources to wait for ----
  const tasks = [];
  if (document.fonts && document.fonts.load) {
    ["300 1em inter", "600 1em inter", "1em Anton", "1em Dream"].forEach((f) => {
      tasks.push(document.fonts.load(f).catch(() => {}));
    });
  }
  document.querySelectorAll("img").forEach((img) => {
    if (img.complete) return;
    tasks.push(new Promise((res) => {
      img.addEventListener("load", res, { once: true });
      img.addEventListener("error", res, { once: true });
    }));
  });
  const total = Math.max(tasks.length, 1);
  let done = 0;
  tasks.forEach((t) => t.then(() => { done++; }));

  const MIN_TIME = 1.0;   // seconds: enough for the wordmark to finish rising
  const MAX_TIME = 8;     // seconds: slow connection, show the page anyway
  const start = performance.now();
  let shown = 0;
  let lit = 0;
  let finished = false;

  function target() {
    const t = (performance.now() - start) / 1000;
    if (t > MAX_TIME) return 1;
    const real = tasks.length ? done / total : 1;
    return Math.min(real, t / MIN_TIME);
  }

  function render() {
    const on = Math.round(shown * segCount);
    for (let i = lit; i < on; i++) segs[i].classList.add("is-on");
    lit = Math.max(lit, on);
    num.textContent = Math.round(shown * 100);
  }

  function tick() {
    if (finished) return;
    shown += (target() - shown) * 0.2;
    if (target() >= 1 && shown > 0.995) shown = 1;
    render();
    if (shown >= 1) {
      finished = true;
      antonReady.then(() => setTimeout(reveal, 100));
    } else {
      requestAnimationFrame(tick);
    }
  }
  requestAnimationFrame(tick);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(c) { if (themeMeta) themeMeta.setAttribute("content", c); }

  function cleanUp() {
    html.classList.remove("is-loading", "is-dark-edges");
    setTheme("#FAFAFA");
    window.removeEventListener("resize", fitMark);
    loader.remove();
    dot.remove();
    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
  }

  // ---- Simple exit: no GSAP or reduced motion ----
  function simpleExit() {
    html.classList.remove("is-loading", "is-dark-edges");
    loader.style.transition = "opacity 0.5s ease";
    loader.style.opacity = "0";
    setTimeout(cleanUp, 550);
  }

  // Wrap each headline word in a mask so it can slide up.
  function splitHeadline(h1) {
    Array.from(h1.childNodes).forEach((node) => {
      if (node.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
        const w = document.createElement("span");
        w.className = "w";
        const wi = document.createElement("span");
        wi.className = "wi";
        wi.textContent = part;
        w.appendChild(wi);
        frag.appendChild(w);
      });
      h1.replaceChild(frag, node);
    });
    return h1.querySelectorAll(".wi");
  }

  function reveal() {
    if (!hasGsap || reduced) { simpleExit(); return; }

    const landing = document.querySelector(".landingSection");
    const ball = document.getElementById("ballButton");
    const ballWrap = document.querySelector(".navToggleButton");
    const fadeIns = [".navLogo", ".btn--download"];
    const words = atTop ? splitHeadline(document.querySelector(".landingHeadline")) : [];

    // From here GSAP owns the visibility of everything the CSS hid. The
    // landing page sits fully drawn under the black stage, ready to be wiped to.
    gsap.set([ballWrap].concat(fadeIns), { opacity: 0 });
    gsap.set(landing, { opacity: 1 });
    if (words.length) gsap.set(words, { yPercent: 110 });
    if (atTop) gsap.set(".landingCenterHint", { opacity: 0, y: 18 });

    // Swap the wordmark's dot for a fixed copy at the same spot, so it can
    // leave the stage and fly to the menu ball.
    const d = markDot.getBoundingClientRect();
    gsap.set(dot, { left: d.left, top: d.top, width: d.width, height: d.height, opacity: 1 });
    gsap.set(markDot, { opacity: 0 });

    // timeScale > 1 plays the whole exit faster without changing its order.
    const tl = gsap.timeline({ onComplete: cleanUp });
    tl.timeScale(1.35);

    // Bar segments drop away from left to right; the counter fades.
    tl.to(".loaderSeg", { scaleY: 0, duration: 0.35, stagger: { amount: 0.3 }, ease: "power2.in" })
      .to(".loaderCount", { opacity: 0, duration: 0.3 }, 0)
      // Letters slide out to the left through their masks.
      .to(letters, { xPercent: -105, duration: 0.6, stagger: 0.08, ease: "power3.in" }, 0.15)
      // The black stage wipes off to the left, revealing the landing page.
      .addLabel("wipe", 0.6)
      // The page appears under the black stage only now; the edges Safari
      // paints (status bar, under the toolbar) stay black until the wipe
      // is half-way, then match the page.
      .add(() => { html.classList.remove("is-loading"); window.scrollTo(0, 0); }, "wipe")
      .add(() => { html.classList.remove("is-dark-edges"); setTheme("#FAFAFA"); }, "wipe+=0.5")
      .to(loader, { xPercent: -100, duration: 1.05, ease: "expo.inOut" }, "wipe")
      .set(loader, { display: "none" }, "wipe+=1.05")
      // The dot flies into the menu ball and becomes it.
      // Measured when the flight starts (after the page's scrollbar is back).
      .to(dot, {
        left: () => ball.getBoundingClientRect().left,
        top: () => ball.getBoundingClientRect().top,
        width: () => ball.getBoundingClientRect().width,
        height: () => ball.getBoundingClientRect().height,
        duration: 1.05, ease: "power3.inOut"
      }, "wipe")
      .set(ballWrap, { opacity: 1 }, "wipe+=1.05")
      .to(dot, { opacity: 0, duration: 0.12 }, "wipe+=1.05");

    if (atTop) {
      tl.to(words, { yPercent: 0, duration: 0.9, stagger: 0.045, ease: "power4.out" }, "wipe+=0.55")
        .to(".landingCenterHint", { y: 0, opacity: 1, duration: 0.8, ease: "power2.out" }, "wipe+=1.1");
    }
    tl.to(fadeIns, { opacity: 1, duration: 0.6, ease: "power2.out" }, "wipe+=1");
  }
})();
