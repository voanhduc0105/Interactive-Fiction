const form = document.querySelector("#story-form");
const list = document.querySelector("#story-list");
const statusEl = document.querySelector("#status");
// Had to change status to statusEl because VSCode keeps telling me it is wrong

async function loadStories() {
  statusEl.textContent = "loading...";
  try {
    const res = await fetch("/api/stories");
    if (!res.ok) throw new Error(`server answered ${res.status}`);

    const { items } = await res.json();
    renderStories(items);
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = `Could not load stories: ${err.message}`
  }  
}

function renderStories(stories) {
  if(stories.length === 0){
    const empty = document.createElement("li");
    empty.textContent = "No stories yet.";
    list.replaceChildren(empty);
    return;
  };
  
  const items = stories.map((story) => {
    const li = document.createElement("li");
    li.textContent = `${story.title} by ${story.author} `;

    const play = document.createElement("a");
    play.href = `/play.html?id=${story.id}`;
    play.textContent = "Play";

    const edit = document.createElement("a");
    edit.href = `/editor.html?id=${story.id}`;
    edit.textContent = "Edit";

    li.append(play, " ", edit);
    return li
  });

  list.replaceChildren(...items);

}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  statusEl.textContent = "Sending..."

  try {
    const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json"},
        body: JSON.stringify(data),
    });

    if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error ?? `server answered ${res.status}`)
    };

    form.reset();
    loadStories();

  } catch (err) {
    statusEl.textContent = `Could not create stories: ${err.message}`
  }
});

loadStories();