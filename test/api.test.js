// I couldnt make a test on my own
// Claude was used for this

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import app from "../server.js";
import { prisma } from "../db.js";
import { findGraphProblems } from "../graph.js";

let server;
let base;
const createdStories = [];

before(async () => {
  server = app.listen(0); // port 0 = any free port
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  // deleting a story cascades to its scenes, choices and plays
  for (const id of createdStories) {
    await prisma.story.delete({ where: { id } }).catch(() => {});
  }
  server.close();
  await prisma.$disconnect();
});

async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text(); // a 204 has no body
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

async function makeStory(title) {
  const { json } = await api("POST", "/api/stories", { title, author: "test" });
  createdStories.push(json.id);
  return json.id;
}

async function makeScene(storyId, title, isEnding = false) {
  const { json } = await api("POST", `/api/stories/${storyId}/scenes`, { title, isEnding });
  return json.id;
}

async function makeChoice(fromId, toId, label = "go") {
  const { json } = await api("POST", `/api/scenes/${fromId}/choices`, { label, toSceneId: toId });
  return json.id;
}

// ---------- unit test ----------
test("findGraphProblems finds unreachable scenes and dead ends", () => {
  const scenes = [
    { id: 1, title: "Start", isEnding: false, choices: [{ toSceneId: 2 }] },
    { id: 2, title: "End", isEnding: true, choices: [] },
    { id: 3, title: "Orphan", isEnding: false, choices: [] },
  ];
  const result = findGraphProblems(scenes, 1);
  assert.deepEqual(result.unreachable, [{ id: 3, title: "Orphan" }]);
  assert.deepEqual(result.deadEnds, [{ id: 3, title: "Orphan" }]);
});

// ---------- integration tests over HTTP ----------
test("GET /api/stories caps perPage", async () => {
  const { status, json } = await api("GET", "/api/stories?perPage=999999");
  assert.equal(status, 200);
  assert.equal(json.perPage, 50);
});

test("rule 1: a choice cannot target a scene in another story -> 400", async () => {
  const storyA = await makeStory("A");
  const storyB = await makeStory("B");
  const a1 = await makeScene(storyA, "a1");
  const b1 = await makeScene(storyB, "b1");

  const { status } = await api("POST", `/api/scenes/${a1}/choices`, { label: "cheat", toSceneId: b1 });
  assert.equal(status, 400);
});

test("rule 2: an illegal move -> 409 and the playthrough does not move", async () => {
  const storyId = await makeStory("Play");
  const s1 = await makeScene(storyId, "s1");
  const s2 = await makeScene(storyId, "s2");
  const s3 = await makeScene(storyId, "s3", true);
  const c1 = await makeChoice(s1, s2);
  const c2 = await makeChoice(s2, s3);
  await api("PATCH", `/api/stories/${storyId}`, { startSceneId: s1 });

  const play = await api("POST", "/api/plays", { storyId });
  assert.equal(play.status, 201);
  const playId = play.json.id;

  // c2 leaves s2, but the player is on s1
  const illegal = await api("POST", `/api/plays/${playId}/choices`, { choiceId: c2 });
  assert.equal(illegal.status, 409);

  const after = await api("GET", `/api/plays/${playId}`);
  assert.equal(after.json.scene.id, s1);

  // the legal move works
  const legal = await api("POST", `/api/plays/${playId}/choices`, { choiceId: c1 });
  assert.equal(legal.status, 200);
  assert.equal(legal.json.scene.id, s2);
});

test("rule 3: a broken story is refused with details, then publishes once fixed", async () => {
  const storyId = await makeStory("Broken");
  const s1 = await makeScene(storyId, "Start");
  const orphan = await makeScene(storyId, "Orphan", true);
  await api("PATCH", `/api/stories/${storyId}`, { startSceneId: s1 });

  const refused = await api("POST", `/api/stories/${storyId}/publish`);
  assert.equal(refused.status, 409);
  assert.deepEqual(refused.json.details.unreachable, [{ id: orphan, title: "Orphan" }]);
  assert.deepEqual(refused.json.details.deadEnds, [{ id: s1, title: "Start" }]);

  // fix: wire start -> orphan (an ending)
  await makeChoice(s1, orphan);
  const ok = await api("POST", `/api/stories/${storyId}/publish`);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.published, true);
});