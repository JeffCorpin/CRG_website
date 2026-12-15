gsap.registerPlugin(ScrollTrigger);

const sections = gsap.utils.toArray("main section");
const product = document.getElementById("product");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// One pose per section. x, y = centre as a fraction of the screen; h = height as a fraction of the screen.
// ry, rz = 3D turn and tilt in degrees. Edit these numbers to adjust the journey.
const desktop = [
  { x: .50, y: .54, h: .84, ry: 0,   rz: 0 },   // Home
  { x: .77, y: .57, h: .70, ry: -22, rz: 2 },   // About
  { x: .50, y: .61, h: .62, ry: 24,  rz: -3 },  // Products
  { x: .20, y: .65, h: .58, ry: 18,  rz: 2 },   // Services
  { x: .11, y: .72, h: .46, ry: -15, rz: -2 },  // Projects
  { x: .92, y: .74, h: .38, ry: 14,  rz: 2 },   // Team
  { x: .92, y: .79, h: .34, ry: 0,   rz: 0 }    // Contact (final)
];
// Small screens: x is replaced by the right-hand lane below
const small = [[.69,.50,0],[.34,.24,-18],[.46,.22,20],[.56,.21,14],[.68,.19,-12],[.74,.185,8],[.80,.18,0]]
  .map(([y, h, ry], i) => ({ x: i ? null : .5, y, h, ry, rz: 0 }));

const dock = document.getElementById("dock");
const floating = calm ? null : gsap.to("#float", { y: -12, duration: 2.5, ease: "sine.inOut", yoyo: true, repeat: -1 });
let docked = false;

// Where the green extinguisher must land: exactly over the empty box in the Products section
function dockPose() {
  const d = dock.getBoundingClientRect();
  const pin = dock.closest(".pin").getBoundingClientRect();
  return { px: d.left + d.width / 2, py: d.top - pin.top + d.height / 2, h: d.height / innerHeight, ry: 0, rz: 0 };
}

// Stop floating while it rests in the card
function setDocked(value) {
  if (value === docked) return;
  docked = value;
  if (!floating) return;
  if (value) { floating.pause(); gsap.to("#float", { y: 0, duration: .3 }); }
  else gsap.to("#float", { y: 0, duration: .1, onComplete: () => floating.restart() });
}

let timeline;
function buildJourney() {
  timeline?.scrollTrigger.kill();
  timeline?.kill();

  const poses = [...(innerWidth < 992 ? small : desktop)];
  poses[2] = dockPose();
  const top = sections[2].offsetTop;
  const hold = sections[2].offsetHeight - innerHeight;
  const vw = document.documentElement.clientWidth;
  const vars = p => ({
    x: p.px ?? (p.x === null ? vw - 46 : p.x * vw),
    y: p.py ?? p.y * innerHeight,
    scale: p.h * innerHeight / product.offsetHeight
  });

  gsap.set("#mover", { xPercent: -50, yPercent: -50, ...vars(poses[0]) });
  gsap.set(product, { rotationY: 0, rotationZ: 0 });

  timeline = gsap.timeline({
    onUpdate: () => setDocked(timeline.time() >= top - 2 && timeline.time() <= top + hold + 2),
    scrollTrigger: { start: 0, end: () => sections.at(-1).offsetTop, scrub: 1 }
  });

  // Each step lasts as long as the scroll distance between two sections
  for (let i = 1; i < sections.length; i++) {
    const at = sections[i - 1].offsetTop + (i === 3 ? hold : 0); // wait in Products before leaving
    const duration = sections[i].offsetTop - at;
    timeline
      .to("#mover", { ...vars(poses[i]), duration, ease: "sine.inOut" }, at)
      .to(product, { rotationY: poses[i].ry, rotationZ: poses[i].rz, duration, ease: "sine.inOut" }, at);
  }
  ScrollTrigger.refresh();
}

addEventListener("load", buildJourney);
let resizeTimer, lastWidth = innerWidth;
addEventListener("resize", () => {
  // Ignore the small height changes made by mobile address bars
  if (innerWidth < 992 && innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildJourney, 200);
});

// Navigation: dark background, active link, close mobile menu after a tap
const nav = document.getElementById("nav");
const links = gsap.utils.toArray(".nav-link");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 30);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

sections.forEach(section => ScrollTrigger.create({
  trigger: section, start: "top 50%", end: "bottom 50%",
  onToggle: self => self.isActive && links.forEach(a =>
    a.classList.toggle("active", a.hash === "#" + section.id))
}));
links[0].classList.add("active");
links.forEach(a => a.addEventListener("click", () =>
  bootstrap.Collapse.getInstance(document.getElementById("menu"))?.hide()));

// Text and cards fade in once
if (!calm) sections.forEach(section => gsap.from(section.querySelectorAll(".reveal"), {
  autoAlpha: 0, y: 30, duration: .7, stagger: .08,
  scrollTrigger: { trigger: section, start: "top 70%", once: true }
}));


// Team slider: moves one card every 3 seconds, and the arrows move it by hand
const track = document.getElementById("track");
const slider = track.parentElement;

function slide(direction) {
  const step = track.firstElementChild.offsetWidth + parseFloat(getComputedStyle(track).columnGap);
  const end = track.scrollWidth - track.clientWidth;
  let target = track.scrollLeft + direction * step;
  if (direction > 0 && track.scrollLeft >= end - 5) target = 0;   // wrap to the first card
  if (direction < 0 && track.scrollLeft <= 5) target = end;       // wrap to the last card
  track.scrollTo({ left: target, behavior: calm ? "auto" : "smooth" });
}

let autoplay;
const stop = () => clearInterval(autoplay);
const start = () => { stop(); if (!calm) autoplay = setInterval(() => slide(1), 3000); };

document.getElementById("prev").addEventListener("click", () => { slide(-1); start(); });
document.getElementById("next").addEventListener("click", () => { slide(1); start(); });
// Pause while someone is looking at or touching a card
["pointerenter", "touchstart"].forEach(type => track.addEventListener(type, stop, { passive: true }));
["pointerleave", "touchend"].forEach(type => track.addEventListener(type, start));
slider.addEventListener("focusin", stop);
slider.addEventListener("focusout", start);
start();

// Contact form: send without leaving the page, then show the result in a pop-up
document.body.insertAdjacentHTML("beforeend", `
  <div class="modal fade" id="sent-popup" tabindex="-1" aria-labelledby="sent-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered"><div class="modal-content text-center p-4">
      <i id="sent-icon" style="font-size:3.5rem"></i>
      <h2 id="sent-title" class="h4 mt-3"></h2>
      <p id="sent-text"></p>
      <button type="button" class="btn btn-fire" data-bs-dismiss="modal">OK</button>
    </div></div>
  </div>`);

function popup(ok, title, text) {
  document.getElementById("sent-icon").className = ok ? "bi bi-check-circle-fill text-success" : "bi bi-exclamation-circle-fill text-danger";
  document.getElementById("sent-title").textContent = title;
  document.getElementById("sent-text").textContent = text;
  bootstrap.Modal.getOrCreateInstance(document.getElementById("sent-popup")).show();
}

document.getElementById("form").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  const button = form.querySelector('[type="submit"], button');
  button.disabled = true;
  button.textContent = "Sending...";
  try {
    const response = await fetch("https://formsubmit.co/ajax/crg.rgc.sales@gmail.com", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new FormData(form),
      signal: AbortSignal.timeout(20000)   // give up after 20 seconds instead of waiting forever
    });
    const result = await response.json();
    if (String(result.success) === "true") {
      popup(true, "Message sent!", "Thank you for contacting CRG Fire Protection. We will get back to you soon.");
      form.reset();
    } else {
      popup(false, "Message not sent", result.message || "Please try again later.");
    }
  } catch (error) {
    popup(false, "Message not sent", "Please check your connection, or call us at 0967 559 0089.");
  }
  button.disabled = false;
  button.textContent = "Send message";
});
