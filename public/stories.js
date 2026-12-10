const form = document.querySelector("#story-form");
const list = document.querySelector("#story-list");
const statusEl = document.querySelector("#status");
// Had to change status to statusEl because VSCode keeps telling me it is wrong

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