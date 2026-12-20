"use strict";

const palette = {
  wangshu: ["#e3c9ff", "#b77aff", "#21152f"],
  "wangshu-shadow": ["#ffbbc9", "#eb3f63", "#301420"],
  "wangshu-winter": ["#c7f2ff", "#6ec7ef", "#152838"],
  "wangshu-christmas": ["#ffd5cc", "#ff555e", "#3a182d"],
  "wangshu-ancient": ["#ffe3a5", "#d6a64f", "#232543"],
  kaigu: ["#ffe2a4", "#ff7350", "#391a26"],
  gumuning: ["#e6ff9a", "#a6d45e", "#1f3022"],
  youmin: ["#c3e4ff", "#5d9cf7", "#152344"],
};

const showcase = document.querySelector("#showcase");
const roster = document.querySelector("#roster");
const template = document.querySelector("#scene-template");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.classList.toggle("in-view", entry.isIntersecting);
    if (entry.isIntersecting) entry.target.classList.add("reveal");
  }
}, { threshold: .16 });

for (const [index, scene] of scenes.entries()) {
  const chapter = template.content.firstElementChild.cloneNode(true);
  const [accent, signal, night] = palette[scene.id] ?? palette[scene.character] ?? palette.wangshu;
  const next = scenes[index + 1];
  chapter.id = scene.id;
  chapter.style.setProperty("--accent", accent);
  chapter.style.setProperty("--signal", signal);
  chapter.style.setProperty("--night", night);
  chapter.style.setProperty("--next-signal", (palette[next?.id] ?? palette[next?.character])?.[1] ?? signal);

  const stage = chapter.querySelector(".stage");
  stage.setAttribute("aria-labelledby", `${scene.id}-title`);
  const heading = stage.querySelector("h2");
  heading.id = `${scene.id}-title`;
  heading.textContent = scene.name;
  stage.querySelector(".outfit").textContent = scene.title;
  stage.querySelector(".roman").textContent = scene.wordmark;
  stage.querySelector(".ghost-title").textContent = scene.wordmark || scene.name;
  const synopsis = stage.querySelector(".description");
  synopsis.textContent = scene.description;
  synopsis.hidden = !scene.description;
  const paletteLabel = stage.querySelector(".palette-label");
  paletteLabel.textContent = scene.paletteLabel;
  paletteLabel.hidden = !scene.paletteLabel;

  const panel = stage.querySelector(".art-panel");
  if (scene.poster) {
    const poster = stage.querySelector(".poster");
    poster.src = scene.poster;
    poster.loading = index === 0 ? "eager" : "lazy";
  }
  if (scene.standee) {
    const standee = panel.querySelector(".standee");
    standee.src = scene.standee;
    standee.alt = `${scene.name}・${scene.title}的立繪`;
    standee.loading = index === 0 ? "eager" : "lazy";
    if (index === 0) standee.fetchPriority = "high";
  } else {
    panel.remove();
    stage.classList.add("pending");
  }

  if (scene.setting) {
    const front = panel.querySelector(".art-front");
    const back = panel.querySelector(".art-back");
    back.id = `${scene.id}-setting`;
    const setting = back.querySelector(".setting");
    setting.src = scene.setting;
    setting.loading = "lazy";
    setting.alt = `${scene.name}・${scene.title}的角色設定圖`;
    const trigger = panel.querySelector(".art-trigger");
    const action = trigger.querySelector(".art-action");
    trigger.setAttribute("aria-controls", back.id);
    trigger.setAttribute("aria-label", `查看設定圖：${scene.name}・${scene.title}`);
    trigger.addEventListener("click", () => {
      const expanded = panel.classList.toggle("show-setting");
      action.textContent = expanded ? "返回立繪" : "查看設定圖";
      trigger.setAttribute("aria-expanded", String(expanded));
      trigger.setAttribute("aria-label", `${action.textContent}：${scene.name}・${scene.title}`);
      front.inert = expanded;
      back.inert = !expanded;
    });
  } else if (scene.standee) {
    panel.querySelector(".art-trigger").remove();
  }

  stage.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reduceMotion.matches) return;
    const frame = stage.getBoundingClientRect();
    stage.style.setProperty("--px", (event.clientX - frame.left) / frame.width - .5);
    stage.style.setProperty("--py", (event.clientY - frame.top) / frame.height - .5);
  });
  stage.addEventListener("pointerleave", () => {
    stage.style.removeProperty("--px");
    stage.style.removeProperty("--py");
  });

  if (scene.character === scene.id) {
    const link = document.createElement("a");
    link.href = `#${scene.id}`;
    link.textContent = scene.name;
    roster.append(link);
  }
  showcase.append(chapter);
  visibility.observe(stage);
}

const linkedChapter = document.getElementById(location.hash.slice(1));
if (linkedChapter?.classList.contains("chapter")) {
  linkedChapter.scrollIntoView({ block: "start", behavior: "instant" });
}
