const PLAYLIST_URL = "./playlist.json";

const stage = document.getElementById("stage");
const captionEl = document.getElementById("caption");

let slides = [];
let idx = -1;
let timer = null;

// playlist.json can either list slides itself, or name a "source" playlist
// (the studio screen's) to mirror. A source playlist's slides are plain paths
// played every "intervalSeconds"; they are resolved against the source URL.
async function loadPlaylist() {
  try {
    const own = await fetchJson(PLAYLIST_URL);
    let list = [];
    if (own.source) {
      const src = await fetchJson(own.source);
      const dur = Number(own.duration || src.intervalSeconds || own.defaultDuration || 15);
      list = (src.slides || []).map(s => normalize(s, own.source, dur));
    } else {
      const dur = Number(own.defaultDuration || 10);
      list = (own.slides || []).map(s => normalize(s, location.href, dur));
    }
    if (list.length) slides = list;
  } catch (e) {
    console.warn("Keeping current playlist:", e);
  }
}

async function fetchJson(url) {
  const sep = url.includes("?") ? "&" : "?";
  const res = await fetch(url + sep + "t=" + Date.now(), { cache: "no-store" });
  if (!res.ok) throw new Error(url + " " + res.status);
  return res.json();
}

function normalize(s, base, dur) {
  const o = typeof s === "string" ? { src: s } : s;
  return {
    src: new URL(o.src, base).href,
    duration: Number(o.duration || dur),
    caption: o.caption || "",
  };
}

// Load the image before swapping it in; one retry, then skip it.
function loadImage(src, bust) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = bust ? src + "?r=" + Date.now() : src;
  });
}

async function show(slide) {
  let img;
  try {
    img = await loadImage(slide.src, false);
  } catch (e) {
    try {
      img = await loadImage(slide.src, true);
    } catch (e2) {
      console.warn("Image failed to load, skipped:", slide.src);
      return false;
    }
  }
  img.alt = slide.caption;
  stage.innerHTML = "";
  stage.appendChild(img);
  if (slide.caption.trim()) {
    captionEl.style.display = "block";
    captionEl.textContent = slide.caption;
  } else {
    captionEl.style.display = "none";
  }
  return true;
}

async function next() {
  clearTimeout(timer);
  if (idx + 1 >= slides.length) {
    await loadPlaylist();
    idx = -1;
  }
  let shown = false;
  for (let tries = 0; tries < slides.length && !shown; tries++) {
    idx = (idx + 1) % slides.length;
    shown = await show(slides[idx]);
  }
  const wait = shown ? slides[idx].duration : 30;
  timer = setTimeout(next, wait * 1000);
}

next();
