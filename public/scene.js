const statusEl = document.querySelector("#status");
const editorEl = document.querySelector("#editor");
const backEl = document.querySelector("#back");
const sceneForm = document.querySelector("#scene-form");
const choiceForm = document.querySelector("#choice-form");
const choiceList = document.querySelector("#choice-list");

const id = new URLSearchParams(location.search).get("id");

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

function render(scene, siblings) {
  backEl.href = `/editor.html?id=${scene.storyId}`;
  sceneForm.elements.title.value = scene.title;
  sceneForm.elements.body.value = scene.body;
  sceneForm.elements.isEnding.checked = scene.isEnding;
  sceneForm.elements.imageUrl.value = scene.imageUrl ?? "";

  const titleOf = new Map(siblings.map((s) => [s.id, s.title]));

  // choices with their targets
  if (scene.choices.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = scene.isEnding ? "None (this is an ending)." : "None yet.";
    choiceList.replaceChildren(empty);
  } else {
    const items = scene.choices.map((choice) => {
      const li = document.createElement("li");
      li.textContent = `"${choice.label}" → ${titleOf.get(choice.toSceneId) ?? `scene ${choice.toSceneId}`} `;

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "Delete";
      del.addEventListener("click", () => deleteChoice(choice));

      li.append(del);
      return li;
    });
    choiceList.replaceChildren(...items);
  }

  const options = siblings.map((s) => new Option(s.title, String(s.id)));
  choiceForm.elements.toSceneId.replaceChildren(...options);

  editorEl.hidden = false;
}

async function load() {
  statusEl.textContent = "loading...";
  try {
    const scene = await request("GET", `/api/scenes/${id}`);
    const siblings = await request("GET", `/api/stories/${scene.storyId}/scenes`);
    render(scene, siblings);
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = `Cannot load scene: ${err.message}`;
  }
}

sceneForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const f = sceneForm.elements;
  statusEl.textContent = "saving...";
  try {
    await request("PATCH", `/api/scenes/${id}`, {
      title: f.title.value,
      body: f.body.value,
      isEnding: f.isEnding.checked,
      imageUrl: f.imageUrl.value.trim() === "" ? null : f.imageUrl.value.trim(),
    });
    await load();
  } catch (err) {
    statusEl.textContent = `Cannot save: ${err.message}`;
  }
});

choiceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const f = choiceForm.elements;
  statusEl.textContent = "adding choice...";
  try {
    await request("POST", `/api/scenes/${id}/choices`, {
      label: f.label.value,
      toSceneId: Number(f.toSceneId.value),
    });
    choiceForm.reset();
    await load();
  } catch (err) {
    statusEl.textContent = `Choices failed to be added: ${err.message}`;
  }
});

async function deleteChoice(choice) {
  statusEl.textContent = "deleting...";
  try {
    await request("DELETE", `/api/choices/${choice.id}`);
    await load();
  } catch (err) {
    statusEl.textContent = `Cannot delete choice: ${err.message}`;
  }
}

load();