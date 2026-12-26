const statusEl = document.querySelector("#status");
const editorEl = document.querySelector("#editor");
const badgeEl = document.querySelector("#badge");
const storyForm = document.querySelector("#story-form");
const sceneForm = document.querySelector("#scene-form");
const sceneList = document.querySelector("#scene-list");
const publishBtn = document.querySelector("#publish");
const publishResult = document.querySelector("#publish-result");
const playLink = document.querySelector("#play-link");

const id = new URLSearchParams(location.search).get("id");

async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null); 
  if (!res.ok) {
    const err = new Error(data?.error ?? `server answered ${res.status}`);
    err.details = data?.details;
    throw err;
  }
  return data;
}

function render(story) {
  storyForm.elements.title.value = story.title;
  storyForm.elements.author.value = story.author;
  storyForm.elements.summary.value = story.summary;
  badgeEl.textContent = story.published ? "(published)" : "(draft)";
  playLink.href = `/play.html?id=${story.id}`;

  const none = new Option("(none)", "");
  const options = story.scenes.map((s) => new Option(s.title, String(s.id)));
  storyForm.elements.startSceneId.replaceChildren(none, ...options);
  storyForm.elements.startSceneId.value = story.startSceneId === null ? "" : String(story.startSceneId);

  if (story.scenes.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No scenes yet. Please create something!";
    sceneList.replaceChildren(empty);
  } else {
    const items = story.scenes.map((scene) => {
      const li = document.createElement("li");

      const edit = document.createElement("a");
      edit.href = `/scene.html?id=${scene.id}`;
      edit.textContent = scene.title + (scene.isEnding ? " (ending)" : "");

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "Delete";
      del.addEventListener("click", () => deleteScene(scene));

      li.append(edit, " ", del);
      return li;
    });
    sceneList.replaceChildren(...items);
  }
  editorEl.hidden = false;
}

async function load() {
  statusEl.textContent = "loading...";
  try {
    render(await request("GET", `/api/stories/${id}`));
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = `Cannot load story: ${err.message}`;
  }
}

storyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const f = storyForm.elements;
  statusEl.textContent = "saving...";
  try {
    await request("PATCH", `/api/stories/${id}`, {
      title: f.title.value,
      author: f.author.value,
      summary: f.summary.value,
      startSceneId: f.startSceneId.value === "" ? null : Number(f.startSceneId.value),
    });
    await load();
  } catch (err) {
    statusEl.textContent = `Cannot save: ${err.message}`;
  }
});

sceneForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.textContent = "adding scene...";
  try {
    await request("POST", `/api/stories/${id}/scenes`, { title: sceneForm.elements.title.value });
    sceneForm.reset();
    await load();
  } catch (err) {
    statusEl.textContent = `Cannot add new scene: ${err.message}`;
  }
});

async function deleteScene(scene) {
  if (!confirm(`Delete "${scene.title}"? Related choices are also DELETED.`)) return;
  statusEl.textContent = "deleting...";
  try {
    await request("DELETE", `/api/scenes/${scene.id}`);
    await load();
  } catch (err) {
    statusEl.textContent = `Cannot delete: ${err.message}`;
  }
}

function showRefusal(err) {
  const nodes = [];
  const title = document.createElement("p");
  title.textContent = err.message;
  nodes.push(title);

  const d = err.details;
  if (d?.startScene) {
    const p = document.createElement("p");
    p.textContent = d.startScene;
    nodes.push(p);
  }
  for (const [key, label] of [["unreachable", "Unreachable scenes"], ["deadEnds", "Dead ends (no choices, not an ending)"]]) {
    if (d?.[key]?.length > 0) {
      const p = document.createElement("p");
      p.textContent = `${label}:`;
      const ul = document.createElement("ul");
      for (const scene of d[key]) {
        const li = document.createElement("li");
        li.textContent = `${scene.title} (id ${scene.id})`;
        ul.append(li);
      }
      nodes.push(p, ul);
    }
  }
  publishResult.replaceChildren(...nodes);
}

publishBtn.addEventListener("click", async () => {
  publishBtn.disabled = true;
  publishResult.textContent = "publishing...";
  try {
    await request("POST", `/api/stories/${id}/publish`);
    publishResult.textContent = "Published!";
    await load();
  } catch (err) {
    showRefusal(err);
  } finally {
    publishBtn.disabled = false;
  }
});

load();