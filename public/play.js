const statusEl = document.querySelector("#status");
const sceneEl = document.querySelector("#scene");
const titleEl = document.querySelector("#scene-title");
const bodyEl = document.querySelector("#scene-body");
const endingEl = document.querySelector("#ending");
const choicesEl = document.querySelector("#choices");
const pictureEl = document.querySelector("#picture");

const params = new URLSearchParams(location.search);
let playId = params.get("play");
const storyId = params.get("id");

async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `server answered ${res.status}`);
  return data;
}

function render(state) {
  titleEl.textContent = state.scene.title;
  bodyEl.textContent = state.scene.body;
  endingEl.hidden = !state.scene.isEnding;

  const buttons = state.choices.map((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.addEventListener("click", () => choose(choice.id));
    return button;
  });
  if (state.scene.imageUrl) {
    const img = document.createElement("img");
    img.src = state.scene.imageUrl;
    img.alt = "";
    img.addEventListener("error", () => img.remove()); // broken link: show the empty box
    pictureEl.replaceChildren(img);
  } else {
    pictureEl.replaceChildren();
  }
  choicesEl.replaceChildren(...buttons);
  sceneEl.hidden = false;
}

async function choose(choiceId) {
  choicesEl.querySelectorAll("button").forEach((b) => (b.disabled = true));
  statusEl.textContent = "loading...";
  try {
    const state = await request("POST", `/api/plays/${playId}/choices`, { choiceId });
    render(state);
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = `Cannot move: ${err.message}`;
    choicesEl.querySelectorAll("button").forEach((b) => (b.disabled = false));
  }
}

async function start() {
  statusEl.textContent = "loading...";
  try {
    let state;
    if (playId) {
      state = await request("GET", `/api/plays/${playId}`);
    } else if (storyId) {
      state = await request("POST", "/api/plays", { storyId: Number(storyId) });
      playId = String(state.id);
      history.replaceState(null, "", `?play=${playId}`);
    } else {
      throw new Error("no story selected. please select one?");
    }
    render(state);
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = `Cannot start the story: ${err.message}`;
  }
}

start();