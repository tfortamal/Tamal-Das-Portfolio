// ============================================================
// Loading screen
// 1. A hairline fills and a counter runs up as the real resources
//    arrive: the three web fonts and every image on the page.
// 2. At 100% the counter lifts away and the line collapses into a
//    glowing dot.
// 3. The landing page turns flat out of a tilted card while the dark
//    stage fades, and the headline words slide up from a mask.
// 4. The dot flies to the top-right corner and becomes the menu ball.
// Without GSAP, or with reduced motion, the loader simply fades out.
// ============================================================
(function () {
  const html = document.documentElement;
  const loader = document.getElementById("loader");
  const dot = document.getElementById("loaderDot");
  const fill = document.getElementById("loaderLineFill");
  const num = document.getElementById("loaderNum");
  if (!loader) return;

  const hasGsap = typeof gsap !== "undefined";
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Opened mid-page (reload while scrolled, or a #section link): no hero intro.
  const atTop = window.scrollY < 10 && !location.hash;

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

  const MIN_TIME = 1.3;   // seconds: long enough for the line to read as intentional
  const MAX_TIME = 8;     // seconds: slow connection, show the page anyway
  const start = performance.now();
  let shown = 0;
  let finished = false;

  function target() {
    const t = (performance.now() - start) / 1000;
    if (t > MAX_TIME) return 1;
    const real = tasks.length ? done / total : 1;
    return Math.min(real, t / MIN_TIME);
  }

  function render() {
    fill.style.transform = "scaleX(" + shown + ")";
    num.textContent = Math.round(shown * 100);
  }

  function tick() {
    if (finished) return;
    shown += (target() - shown) * 0.12;
    if (target() >= 1 && shown > 0.995) shown = 1;
    render();
    if (shown >= 1) {
      finished = true;
      reveal();
    } else {
      requestAnimationFrame(tick);
    }
  }
  requestAnimationFrame(tick);

  function cleanUp() {
    html.classList.remove("is-loading");
    loader.remove();
    dot.remove();
    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
  }

  // ---- Simple exit: no GSAP or reduced motion ----
  function simpleExit() {
    html.classList.remove("is-loading");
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

    // From here GSAP owns the visibility of everything the CSS hid.
    gsap.set([landing, ballWrap].concat(fadeIns), { opacity: 0 });
    html.classList.remove("is-loading");
    window.scrollTo(0, 0);

    const tl = gsap.timeline({ onComplete: cleanUp });

    // Counter lifts away, line collapses into the dot.
    tl.to(".loaderCount", { y: -16, opacity: 0, duration: 0.45, ease: "power2.in" })
      .to(".loaderLine", { scaleX: 0, duration: 0.5, ease: "power3.inOut" }, "-=0.15")
      .fromTo(dot, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.4, duration: 0.35, ease: "power2.out" }, "-=0.25")
      .to(dot, { scale: 1, duration: 0.25, ease: "power2.inOut" });

    if (atTop) {
      // Landing page turns flat out of a tilted card above the dark stage.
      tl.set(landing, { zIndex: 10001, backgroundColor: "var(--backGrountCol)", transformOrigin: "50% 50%" })
        .fromTo(landing,
          { opacity: 1, rotate: -16, skewX: 14, scaleX: 0.42, scaleY: 0.18, borderRadius: 28,
            boxShadow: "0 0 0 1px rgba(255,255,255,0.25), 0 0 80px rgba(120,130,255,0.55)" },
          { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1, borderRadius: 0,
            boxShadow: "0 0 0 0 rgba(255,255,255,0), 0 0 0 rgba(120,130,255,0)",
            duration: 1.25, ease: "expo.inOut" }, "-=0.1")
        .addLabel("cardDone")
        .to(".loaderBg", { opacity: 0, duration: 0.5 }, "cardDone-=0.45")
        .from(words, { yPercent: 110, duration: 0.9, stagger: 0.045, ease: "power4.out" }, "cardDone-=0.8")
        .from(".landingCenterHint", { y: 18, opacity: 0, duration: 0.8, ease: "power2.out" }, "-=0.6");
    } else {
      tl.set(landing, { opacity: 1 })
        .to(".loaderBg", { opacity: 0, duration: 0.6 }, "-=0.1");
    }

    // Dot flies into the menu ball and becomes it. The ball sits in the
    // fixed nav, so its position can be measured before the flight.
    const r = ball.getBoundingClientRect();
    const size = r.width;
    tl.addLabel("fly", atTop ? "cardDone-=0.5" : ">")
      .to(dot, {
        left: r.left + r.width / 2, top: r.top + r.height / 2,
        width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
        scale: 1, duration: 0.9, ease: "power3.inOut"
      }, "fly")
      // Turns orange first so it stays visible over the light page.
      .to(dot, { backgroundColor: "#ff5900", boxShadow: "0 0 6px #ff5900, 0 0 22px rgba(255,89,0,0.7), 0 0 0 rgba(255,89,0,0)", duration: 0.3 }, "fly-=0.3")
      .to(dot, { boxShadow: "0 0 0 transparent, 0 0 0 transparent, 0 0 0 transparent", duration: 0.3 }, "fly+=0.6")
      .set(ballWrap, { opacity: 1 }, "fly+=0.9")
      .to(dot, { opacity: 0, duration: 0.15 }, "fly+=0.9")
      .to(fadeIns, { opacity: 1, duration: 0.6, ease: "power2.out" }, "fly+=0.7")
      .set(landing, { clearProps: "zIndex,backgroundColor,transform,borderRadius,boxShadow,transformOrigin" });
  }
})();
