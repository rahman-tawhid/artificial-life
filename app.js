"use strict";
const $ = (id) => document.getElementById(id);
const icons = {
  info: "M12 11v6 M12 7v.5 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  pause: "M9 5v14M15 5v14",
  play: "M7 4l13 8-13 8z",
  step: "M5 5l11 7-11 7zM19 5v14",
  reset: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  trail: "M2 18c9 0 9-12 17-12M5 21c9 0 9-12 17-12M2 13c6 0 7-10 14-10",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6",
  collapse: "M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6",
  left: "M20 12H4m7 7-7-7 7-7",
  right: "M4 12h16m-7 7 7-7-7-7",
  close: "M5 5l14 14M19 5 5 19",
  shuffle: "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3",
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${["play", "step"].includes(name) ? "currentColor" : "none"}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === "pause" ? 3.5 : 1.7}"><path d="${icons[name]}"/></svg>`;
}
document.querySelectorAll("[data-icon]").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon));
  if (b.ariaLabel) b.title = b.ariaLabel;
});
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const field = new Field($("view"));
let world,
  pattern = "ribbons",
  mode = "experience",
  chapter = 0,
  experiment = null;
let sampleTime = 0,
  sampleTick = 0;
let playing = !reduced.matches,
  previous = 0,
  elapsed = 0,
  frameId,
  lastMetric = 0;
const lessons = [
  [
    "neutral",
    "Give them space",
    "Each particle starts at rest. When two get too close, they push apart. Damping slows them down once they have room.",
    "Watch mean speed fall. Even with every table entry at zero, the short push remains.",
  ],
  [
    "islands",
    "Like finds like",
    "Start with the same scatter. Now each color attracts its own kind and repels the other three.",
    "Watch the mixing percentage as islands form. A smaller value means more neighbors share a color.",
  ],
  [
    "orbit",
    "A one-way chase",
    "Amber moves toward Jade, but Jade moves away from Amber. Both can travel in the same direction.",
    "Follow a blue group. Blue is outside the three-color chase and attracts its own kind.",
  ],
  [
    "ribbons",
    "Close the loop",
    "Amber follows Jade, Jade follows Rose, Rose follows Blue and Blue follows Amber. Each color flees its pursuer.",
    "Try turning trails off. The ribbons record where particles have been. The dots show where they are now.",
  ],
];
function dot(i) {
  return `<span style="--c:${colors[i]}">${names[i]}</span>`;
}
$("legend").innerHTML = names.map((_, i) => dot(i)).join("");
function updateMetrics() {
  const m = world.metrics();
  $("mix").textContent = m.neighbors ? Math.round(m.mixing * 100) + "%" : "N/A";
  $("count").textContent = world.n.toLocaleString("en-US");
  $("neighbors").textContent = m.neighbors.toFixed(1);
  $("speed").textContent = m.speed.toFixed(3);
  $("clock").textContent = (world.steps / 60).toFixed(playing ? 1 : 3) + " s";
  $("clock").title = world.steps + " ticks";
  $("description").textContent =
    (pattern === "custom" ? "Custom rules." : scenes[pattern][3]) +
    " " +
    world.n +
    " particles. " +
    $("mix").textContent +
    " mixing.";
  lastMetric = performance.now();
}
function run(now) {
  elapsed += Math.max(0, now - previous) * 0.06 * Number($("rate").value);
  previous = now;
  const ticks = Math.min(4, Math.floor(elapsed));
  if (ticks) {
    elapsed -= Math.floor(elapsed);
    field.advance(world, ticks, 9);
    field.draw(world);
    if (now - sampleTime >= 1100) {
      const actual = ((world.steps - sampleTick) * 1000) / (60 * (now - sampleTime));
      $("actual").textContent =
        actual < 0.88 * Number($("rate").value) ? actual.toFixed(2) + "× actual" : "";
      sampleTime = now;
      sampleTick = world.steps;
    }
    if (now - lastMetric > 400) updateMetrics();
  }
  frameId = requestAnimationFrame(run);
}
function play(on) {
  playing = on;
  const b = $("pause");
  b.innerHTML = icon(on ? "pause" : "play");
  b.title = on ? "Pause" : "Play";
  b.setAttribute("aria-label", b.title);
  cancelAnimationFrame(frameId);
  previous = sampleTime = performance.now();
  elapsed = 0;
  sampleTick = world.steps;
  $("actual").textContent = "";
  updateMetrics();
  if (on) frameId = requestAnimationFrame(run);
}
function show(w, key, warm = false) {
  world = w;
  pattern = key;
  $("stage").classList.toggle("square", !world.dish);
  field.clear();
  if (warm) {
    // Restore an exact seed-47 state and draw the final ticks to build the trails.
    const checkpoint = checkpoints[key];
    const bytes = Uint8Array.from(atob(checkpoint), (c) => c.charCodeAt(0));
    const values = new Float32Array(bytes.buffer);
    [world.x, world.y, world.vx, world.vy].forEach((array, i) =>
      array.set(values.subarray(i * w.n, (i + 1) * w.n)),
    );
    world.steps = 136;
    while (world.steps < 180) field.advance(world, 2);
  }
  field.draw(world);
  play(playing);
}
$("pause").onclick = () => play(!playing);
$("step").onclick = () => {
  field.advance(world, 1);
  field.draw(world);
  play(false);
};
$("reset").onclick = () => {
  world.reset();
  show(world, pattern);
};
$("trails").onclick = () => {
  field.trails = !field.trails;
  $("trails").setAttribute("aria-pressed", String(field.trails));
  field.clear();
  field.draw(world);
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.download = "artificial-life-" + pattern + "-" + world.seed + "-" + world.steps + ".png";
  a.href = field.canvas.toDataURL();
  a.click();
};
$("rate").onchange = () => play(playing);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) play(playing);
});
reduced.addEventListener("change", (e) => {
  if (e.matches) play(false);
});
function focusMode(on) {
  document.body.classList.toggle("focus", on);
  const b = $("expand");
  b.innerHTML = icon(on ? "collapse" : "expand");
  b.setAttribute("aria-pressed", String(on));
  b.title = on ? "Exit focus view" : "Focus on the simulation";
  b.setAttribute("aria-label", b.title);
}
$("expand").onclick = () => focusMode(!document.body.classList.contains("focus"));
document.addEventListener("keydown", (e) => {
  if ($("notes").open) return;
  if (e.key === "Escape") focusMode(false);
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    play(!playing);
  }
});
let resume = false;
$("about").onclick = () => {
  resume = playing;
  play(false);
  $("notes").showModal();
};
$("notes").onclose = () => play(resume && !reduced.matches);

const samples = Object.keys(specimens);
function selectScene(key) {
  $("scene").textContent = scenes[key][0];
  $("caption").textContent = scenes[key][3];
  for (const b of $("samples").children)
    b.setAttribute("aria-pressed", String(b.dataset.key === key));
  show(makeWorld(key), key, true);
}
for (const key of samples) {
  const b = document.createElement("button");
  b.dataset.key = key;
  b.title = scenes[key][0];
  b.setAttribute("aria-label", b.title);
  const img = new Image();
  img.src = specimens[key];
  img.alt = "";
  b.append(img);
  b.onclick = () => selectScene(key);
  $("samples").append(b);
}
function lesson() {
  const [key, title, text, prompt] = lessons[chapter];
  $("chapter").textContent = "Chapter 0" + (chapter + 1) + " / 04";
  $("storytitle").textContent = title;
  $("storytext").textContent = text;
  $("prompt").textContent = prompt;
  $("prev").disabled = chapter === 0;
  $("next").innerHTML = (chapter === 3 ? "Experiment" : "Next chapter") + icon("right");
  const w = makeWorld(key);
  const pairs =
    chapter === 3
      ? [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 0],
        ]
      : chapter === 2
        ? [
            [0, 1],
            [1, 0],
          ]
        : [
            [0, 0],
            [0, 1],
          ];
  $("example").innerHTML = pairs
    .map(([i, j]) => {
      const v = w.matrix[i][j];
      return (
        "<div>" +
        dot(i) +
        "<b>" +
        (v > 0 ? "seeks" : v < 0 ? "avoids" : "ignores") +
        "</b>" +
        dot(j) +
        "</div>"
      );
    })
    .join("");
  show(w, key);
}
$("prev").onclick = () => {
  if (chapter) {
    chapter--;
    lesson();
  }
};
$("next").onclick = () => {
  if (chapter === 3) {
    switchMode("experiment");
    $("preset").focus({ preventScroll: true });
  } else {
    chapter++;
    lesson();
  }
};
// Implications: what the piece is, why it counts as artificial life, and where the same
// mechanisms appear in nature, science and engineering. Each part runs a matching pattern.
const parts = [
  {
    key: "drift",
    title: "What you are watching",
    text: "Fifteen hundred points in four colors, each following one table of who moves toward whom. No line of the code draws a thread, a ring or a ribbon.",
    label: "How the shapes form",
    evidence:
      "Every shape is the sum of many small pulls and pushes between neighbors. It lasts only while the particles keep moving, and changing one number in the table can dissolve it.",
    sources: [],
    prompt: "Watch the Jade threads. Small groups of Blue and Rose travel along their edges.",
  },
  {
    key: "pearls",
    title: "Why this counts as artificial life",
    text: "Artificial life studies man-made systems that behave like living ones, to place life as we know it among the forms life could take.",
    label: "Where the term comes from",
    evidence:
      "Christopher Langton named the field at a 1987 workshop at Los Alamos. This dish shows one trait of living things: order that builds itself and holds while energy flows in. It has no metabolism, no offspring and no heredity, so nothing here evolves.",
    sources: [["Langton, Artificial Life, 1989", "https://search.worldcat.org/title/24011097"]],
    prompt: "Look for a Rose ring around a bright center. No one placed it there.",
  },
  {
    key: "islands",
    title: "Cells sorting into tissues",
    text: "Mix the cells of two embryonic tissues and they separate again, one kind gathering inside the other.",
    label: "In biology",
    evidence:
      "Malcolm Steinberg traced this to how strongly each kind of cell sticks to its own kind and to the other. Islands runs a simpler version of the same rule: each color prefers its own.",
    sources: [["Steinberg, Science, 1963", "https://doi.org/10.1126/science.141.3579.401"]],
    prompt: "Watch the mixing value fall as each color gathers with its own.",
  },
  {
    key: "orbit",
    title: "A pull that is never returned",
    text: "In ordinary matter, forces come in pairs: oil repels water exactly as much as water repels oil. Living things break the pair. A predator closes in while its prey flees.",
    label: "In physics and chemistry",
    evidence:
      "Physicists call this non-reciprocity and have shown it produces states that keep moving and never settle. In the lab, oil droplets of two chemistries chase each other like predator and prey.",
    sources: [
      ["Fruchart and colleagues, Nature, 2021", "https://doi.org/10.1038/s41586-021-03375-9"],
      ["Meredith and colleagues, Nature Chemistry, 2020", "https://doi.org/10.1038/s41557-020-00575-0"],
    ],
    prompt: "Amber moves toward Jade while Jade moves away. Follow them as they travel together.",
  },
  {
    key: "ribbons",
    title: "A loop of one-way pulls",
    text: "Ribbons is a closed loop: each color follows the next, and the last follows the first.",
    label: "In origin-of-life research",
    evidence:
      "A 2023 model gave each kind of catalyst a pull toward the catalyst whose product it consumes. The catalysts gathered into clusters that run a full cycle of reactions, one proposed route to the first metabolism.",
    sources: [
      [
        "Ouazan-Reboul, Agudo-Canalejo and Golestanian, Nature Communications, 2023",
        "https://doi.org/10.1038/s41467-023-40241-w",
      ],
    ],
    prompt: "Turn trails off. The dots show where each color is now. The trails show where the loop has been.",
  },
  {
    key: "colonies",
    title: "Machines with no leader",
    text: "The same idea builds machines. Write the local rule well and the shape follows, with no one in charge.",
    label: "In engineering",
    evidence:
      "In 2014 a Harvard team had 1,024 coin-sized robots, each talking only to its neighbors, assemble a star and the letter K. Its authors see the work as a step toward programmable matter.",
    sources: [
      ["Rubenstein, Cornejo and Nagpal, Science, 2014", "https://doi.org/10.1126/science.1254295"],
    ],
    prompt: "Watch the groups form and travel. No particle knows the shape it belongs to.",
  },
  {
    key: "neutral",
    title: "What it would take to evolve",
    text: "This dish forgets everything when it resets. Add copying with small errors and competition for space, and a system starts to evolve.",
    label: "In evolution research",
    evidence:
      "In the Avida system, self-copying programs evolved complex logic functions, and some mutations that hurt at first became stepping stones. That step lies beyond this model.",
    sources: [["Lenski and colleagues, Nature, 2003", "https://doi.org/10.1038/nature01568"]],
    prompt: "With every rule at zero, only the short push remains and no shape forms.",
  },
];
let partIndex = 0;
function part() {
  const p = parts[partIndex],
    last = parts.length - 1;
  $("part").textContent =
    "Part " + String(partIndex + 1).padStart(2, "0") + " / " + String(parts.length).padStart(2, "0");
  $("parttitle").textContent = p.title;
  $("parttext").textContent = p.text;
  $("evidencelabel").textContent = p.label;
  $("evidencetext").textContent = p.evidence;
  $("sources").replaceChildren(
    ...p.sources.map(([label, href]) => {
      const a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;
      return a;
    }),
  );
  $("sources").hidden = !p.sources.length;
  $("partprompt").textContent = p.prompt;
  $("pprev").disabled = partIndex === 0;
  $("pnext").innerHTML = (partIndex === last ? "Experiment" : "Next part") + icon("right");
  show(makeWorld(p.key), p.key, p.key in checkpoints);
}
$("pprev").onclick = () => {
  if (partIndex) {
    partIndex--;
    part();
  }
};
$("pnext").onclick = () => {
  if (partIndex === parts.length - 1) {
    switchMode("experiment");
    $("preset").focus({ preventScroll: true });
  } else {
    partIndex++;
    part();
  }
};
function switchMode(next) {
  if (next === mode) return;

  mode = next;
  for (const b of document.querySelectorAll("[data-mode]")) {
    const active = b.dataset.mode === mode;
    $(b.dataset.mode).hidden = !active;
    b.setAttribute("aria-pressed", String(active));
  }
  if (mode === "experience") selectScene(samples.includes(pattern) ? pattern : "ribbons");
  if (mode === "understand") lesson();
  if (mode === "implications") part();
  if (mode === "experiment") {
    $("notice").textContent = "";
    if (experiment && world !== experiment.world) show(experiment.world, experiment.pattern);
    controls();
  }
}
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => switchMode(b.dataset.mode);
function edited() {
  experiment = { world, pattern };
  $("notice").textContent = "";
}
function controls() {
  $("seed").value = world.seed;
  $("boundary").value = world.dish ? "dish" : "wrap";
  $("population").value = world.n;
  $("preset").value = pattern;
  for (const key of ["radius", "drag"]) {
    $(key).value = world[key];
    readout(key);
  }
  const grid = $("matrix");
  grid.replaceChildren();
  const label = (i) => {
    const t = document.createElement("span");
    t.textContent = names[i] || "";
    t.style.color = colors[i] || "";
    grid.append(t);
  };
  label(-1);
  names.forEach((_, i) => label(i));
  world.matrix.forEach((row, i) => {
    label(i);
    row.forEach((v, j) => {
      const input = document.createElement("input");
      input.type = "number";
      input.min = -1;
      input.max = 1;
      input.step = 0.01;
      input.value = v.toFixed(2);
      input.setAttribute("aria-label", names[i] + " responds to " + names[j]);
      input.onchange = () => {
        let x = input.valueAsNumber;
        if (Number.isFinite(x)) {
          x = Math.max(-1, Math.min(1, Math.round(x * 100) / 100));
          if (x !== row[j]) {
            row[j] = x;
            pattern = "custom";
            $("preset").value = pattern;
            edited();
            updateMetrics();
          }
        }
        input.value = row[j].toFixed(2);
      };
      grid.append(input);
    });
  });
}
for (const [key, [label]] of Object.entries(scenes)) $("preset").add(new Option(label, key));
$("preset").onchange = (e) => {
  const k = e.target.value;
  show(makeWorld(k, world.n, world.seed, world.dish), k);
  edited();
  controls();
};
function readout(key) {
  $(key === "radius" ? "rval" : "dval").value = world[key].toFixed(key === "radius" ? 3 : 1);
}
for (const key of ["radius", "drag"])
  $(key).oninput = (e) => {
    world[key] = e.target.valueAsNumber;
    readout(key);
    edited();
    updateMetrics();
  };
function resetEdited() {
  world.reset();
  show(world, pattern);
  edited();
}
$("population").onchange = (e) => {
  world.n = Number(e.target.value);
  resetEdited();
};
$("boundary").onchange = (e) => {
  world.dish = e.target.value === "dish";
  resetEdited();
};
$("seed").onchange = (e) => {
  if (!e.target.value || !e.target.validity.valid) {
    e.target.value = world.seed;
    $("notice").textContent =
      "Choose a whole number from 0 to 4,294,967,295. Seed " + world.seed + " is still in use.";
    return;
  }
  world.seed = e.target.valueAsNumber;
  resetEdited();
};
$("random").onclick = () => {
  const r = ParticleLife.rng(crypto.getRandomValues(new Uint32Array(1))[0]);
  world.matrix = world.matrix.map((row) => row.map(() => Math.round(r() * 200 - 100) / 100));
  pattern = "custom";
  resetEdited();
  controls();
};
mode = null;
switchMode("experience");
