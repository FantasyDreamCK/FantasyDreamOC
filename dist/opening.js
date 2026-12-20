(() => {
  const film = document.querySelector(".pv");
  const screen = film.querySelector(".pv-screen");
  const replay = document.querySelector(".pv-replay");
  const cast = scenes.filter(scene => scene.standee && scene.poster);
  if (!cast.length || !film.showModal) return;

  function layer(tag, css, value) {
    const node = document.createElement(tag);
    node.className = css;
    if (tag === "img") {
      node.alt = "";
      node.decoding = "async";
      node.src = value;
      node.draggable = false;
    } else if (value) {
      node.textContent = value;
    }
    return node;
  }

  function makeShot(scene, index) {
    const shot = layer("section", "pv-shot");
    const lenses = { wangshu: "orbit", kaigu: "rush", gumuning: "rise", youmin: "tide" };
    shot.dataset.lens = lenses[scene.character] ?? ["orbit", "rush", "rise", "tide"][index % 4];
    const [accent, signal, night] = palette[scene.id] ?? palette.wangshu;
    shot.style.setProperty("--ink", night);
    shot.style.setProperty("--light", signal);
    shot.style.setProperty("--paper", accent);
    const camera = layer("div", "pv-camera");
    camera.append(layer("img", "pv-plate", scene.poster), layer("i", "pv-halo"),
      layer("span", "pv-type", scene.wordmark), layer("img", "pv-figure", scene.standee));
    const caption = layer("div", "pv-caption");
    caption.append(layer("span", "pv-role", scene.title), layer("strong", "pv-name", scene.name),
      layer("span", "pv-roman", scene.wordmark));
    const motif = layer("div", "pv-motif");
    motif.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 3; i++) {
      const mark = layer("i", "pv-mark");
      mark.style.setProperty("--n", i);
      motif.append(mark);
    }
    shot.append(camera, motif, caption);
    return shot;
  }

  const shots = [];
  let lens = 0;
  for (const scene of cast) {
    const previous = shots.at(-1);
    const grouped = scene.character === "wangshu" && previous?.scene.character === "wangshu";
    const node = grouped ? previous.node : makeShot(scene, lens++);
    const figure = grouped ? layer("img", "pv-figure", scene.standee) : node.querySelector(".pv-figure");
    const plate = grouped ? layer("img", "pv-plate", scene.poster) : node.querySelector(".pv-plate");
    if (grouped) {
      const camera = node.querySelector(".pv-camera");
      camera.insertBefore(plate, camera.querySelector(".pv-halo"));
      camera.append(figure);
    }
    plate.classList.toggle("pv-visible", !grouped);
    figure.classList.toggle("pv-visible", !grouped);
    shots.push({ scene, node, figure, plate });
  }
  const end = layer("div", "pv-end");
  end.append(layer("small", "pv-roman", "FANTASY DREAM PROJECT"), layer("strong", "pv-name", "幻夢宇宙"));
  // 120 BPM. The soundtrack accents land at beats 0, 4, 6, 8, 10, 12, 18, 24 and 30.
  const beatSeconds = .5;
  let endTime = 0;
  const timeline = [...shots, { node: end }].map(({ node, scene, figure, plate }) => {
    let beats = 2;
    if (scene && scene.id === scene.character) beats = scene.character === "wangshu" ? 4 : 6;
    const start = endTime;
    const duration = beats * beatSeconds;
    endTime += duration;
    return { node, scene, figure, plate, start, duration };
  });
  const shotLengths = new Map();
  for (const { node, duration } of timeline) {
    shotLengths.set(node, (shotLengths.get(node) ?? 0) + duration);
  }
  for (const [node, duration] of shotLengths) node.style.setProperty("--shot-time", duration + "s");

  // Warm the actual PV image elements before their cues, including alternate outfits.
  for (const node of shotLengths.keys()) {
    for (const image of node.querySelectorAll("img")) image.decode().catch(() => {});
  }
  const audio = film.querySelector(".pv-audio");
  const sound = film.querySelector(".pv-sound");
  const lightMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let wantsSound = true;
  try { wantsSound = localStorage.getItem("pv-sound") !== "off"; } catch {}
  let frame = 0, run = 0, currentCut = -1, origin = 0;

  function soundState(on) {
    audio.muted = !on;
    sound.textContent = on ? "關閉聲音" : "開啟聲音";
    sound.setAttribute("aria-pressed", String(on));
  }

  async function startSound(session) {
    if (!audio.paused) {
      soundState(true);
      return;
    }
    const time = (performance.now() - origin) / 1000;
    if (Number.isFinite(audio.duration) && time >= audio.duration) return;
    audio.currentTime = time;
    try {
      await audio.play();
      if (session === run && film.open && wantsSound) soundState(true);
    } catch {
      if (session === run) soundState(false);
    }
  }

  sound.addEventListener("click", () => {
    wantsSound = sound.getAttribute("aria-pressed") !== "true";
    try { localStorage.setItem("pv-sound", wantsSound ? "on" : "off"); } catch {}
    if (wantsSound) startSound(run);
    else soundState(false);
  });

  function render() {
    if (!film.open) return;
    const now = performance.now();
    let elapsed = (now - origin) / 1000;
    if (!audio.paused && !audio.ended && audio.readyState >= 2) {
      elapsed = audio.currentTime;
      origin = now - elapsed * 1000;
    }
    if (elapsed >= endTime || (audio.ended && audio.duration >= endTime)) {
      film.close();
      return;
    }
    let index = currentCut < 0 ? 0 : currentCut;
    while (index + 1 < timeline.length && elapsed >= timeline[index + 1].start) index++;
    if (index !== currentCut) {
      currentCut = index;
      const { node, scene, figure, plate } = timeline[index];
      const previous = screen.lastElementChild;
      if (figure) {
        for (const image of node.querySelectorAll(".pv-figure, .pv-plate")) {
          image.classList.toggle("pv-visible", image === figure || image === plate);
        }
        node.querySelector(".pv-role").textContent = scene.title;
      }
      if (previous !== node) {
        screen.append(node);
        if (previous) {
          const session = run;
          const reveal = node.animate(entranceFrames(node.dataset.lens), {
            duration: node === end ? 400 : 620, easing: "cubic-bezier(.22,.68,.24,1)"
          });
          reveal.finished.then(() => {
            if (session === run && node !== end) previous.remove();
          }, () => {});
        }
        if (node === end) {
          film.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 600, duration: 400, fill: "forwards" });
        }
      }
    }
    frame = requestAnimationFrame(render);
  }

  function entranceFrames(lens) {
    if (lightMotion.matches || !lens) return [{ opacity: 0 }, { opacity: 1 }];
    if (lens === "rush") return [
      { clipPath: "polygon(-30% 0,-30% 0,0 100%,0 100%)" },
      { clipPath: "polygon(-30% 0,100% 0,130% 100%,0 100%)" }
    ];
    if (lens === "rise") return [
      { transform: "translateY(100%)" }, { transform: "translateY(0)" }
    ];
    if (lens === "tide") return [
      { clipPath: "ellipse(0% 0% at 66% 42%)", opacity: .3 },
      { clipPath: "ellipse(135% 145% at 66% 42%)", opacity: 1 }
    ];
    return [{ opacity: 0 }, { opacity: 1 }];
  }

  function play() {
    if (film.open) return;
    film.showModal();
    document.documentElement.classList.add("pv-playing");
    replay.textContent = "↻ 重播開場 PV";
    currentCut = -1;
    audio.currentTime = 0;
    origin = performance.now();
    run++;
    soundState(false);
    if (wantsSound) {
      audio.muted = false;
      startSound(run);
    }
    render();
  }

  film.addEventListener("close", () => {
    run++;
    cancelAnimationFrame(frame);
    audio.pause();
    for (const animation of film.getAnimations({ subtree: true })) animation.cancel();
    soundState(false);
    screen.replaceChildren();
    document.documentElement.classList.remove("pv-playing");
  });
  film.querySelector(".pv-skip").addEventListener("click", () => film.close());
  replay.hidden = false;
  replay.addEventListener("click", play);
  if (!lightMotion.matches && !location.hash) play();
})();
