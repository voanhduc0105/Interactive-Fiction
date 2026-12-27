// BASIC IMPORT
import express from "express";
import {prisma} from "./db.js"
import { findGraphProblems } from "./graph.js";
import { fileURLToPath } from "node:url"; 

const app = express();

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}
function checkImageUrl(value) {
  if (value === undefined || value === null || value === "") return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false };
    return { ok: true, value };
  } catch {
    return { ok: false };
  }
}

app.use(express.json())
app.use(express.static("public"));

// Get all stories. With pagination duh
// cant have you scroll endlessly for this
app.get("/api/stories", async (req, res, next) => {
  try {
    const MAX_PER_PAGE = 50;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(
      MAX_PER_PAGE,
      Math.max(1, Number.parseInt(req.query.perPage, 10) || 10)
    );

    const where = {};
    if (req.query.published === "true") where.published = true;
    if (req.query.published === "false") where.published = false;
    if (typeof req.query.q === "string" && req.query.q.trim() !== "") {
      where.title = { contains: req.query.q.trim() };
    }

    const [items, total] = await Promise.all([
      prisma.story.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { id: "asc" },
      }),
      prisma.story.count({ where }),
    ]);

    res.json({ items, page, perPage, total, totalPages: Math.ceil(total / perPage) });
  } catch (err) {
    next(err);
  }
});


// CRUD FOR STORIES
app.post("/api/stories", async (req, res, next) => {
  try {
    const { title, author, summary } = req.body;
    if (typeof title !== "string" || title.trim() === ""){
      return res.status(400).json({ error: "title is required" })
    };

    if (typeof author !== "string" || author.trim() === ""){
      return res.status(400).json({ error: "author is required" })
    }
    if (summary !== undefined && typeof summary !== "string") {
      return res.status(400).json({ error: "summary must be a string" });
    }

    const story = await prisma.story.create({
      data: { title: title.trim(), author: author.trim(), summary },
    });
    res.status(201).json(story);

  } catch (err) {
    next(err);
  }
});

app.get("/api/stories/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "id must be an integer" });
    }
    const story = await prisma.story.findUnique({
      where: { id },
      include: { scenes: true },
    })

    if (!story) {
      return res.status(404).json({ error: "story not found" });
    }

    res.json(story);

  } catch (err) {
    next(err);
  }
});

app.patch("/api/stories/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "id must be a number!" });
    }

    const { title, author, summary, startSceneId } = req.body;
    const data = {};

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({ error: "title cannot be empty!" });
      }
      data.title = title.trim();
    }
    if (author !== undefined) {
      if (typeof author !== "string" || author.trim() === "") {
        return res.status(400).json({ error: "author cannot be empty!" });
      }
      data.author = author.trim();
    }
    if (summary !== undefined) {
      if (typeof summary !== "string") {
        return res.status(400).json({ error: "summary must be a string." });
      }
      data.summary = summary;
    }
    if (startSceneId !== undefined) {
      if (startSceneId !== null) {
        if (!Number.isInteger(startSceneId)) {
          return res.status(400).json({ error: "startSceneId must be a number or null" });
        }
        const scene = await prisma.scene.findUnique({ where: { id: startSceneId } });
        if (!scene || scene.storyId !== id) {
          return res.status(400).json({ error: "start scene must belong to this story" });
        }
      }
      data.startSceneId = startSceneId;
    }

    const story = await prisma.story.update({ where: { id }, data });
    res.json(story);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/stories/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "id must be a number!" });
    }

    await prisma.story.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});


// CRUD FOR SCENES
app.get("/api/stories/:id/scenes", async (req, res, next) => {
  try {
    const storyId = parseId(req.params.id);
    if (storyId === null) return res.status(400).json({ error: "id must be a number!" });

    const scenes = await prisma.scene.findMany({ where: { storyId } });
    res.json(scenes);
  } catch (err) {
    next(err);
  }
});

app.post("/api/stories/:id/scenes", async (req, res, next) => {
  try {
    const storyId = parseId(req.params.id);
    if (storyId === null) return res.status(400).json({ error: "id must be a number!" });

    const { title, body = "", isEnding = false, imageUrl } = req.body;
    if (typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ error: "title is required" });
    }
    if (typeof body !== "string") return res.status(400).json({ error: "body must be a string" });
    if (typeof isEnding !== "boolean") return res.status(400).json({ error: "isEnding must be a bool" });

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) return res.status(404).json({ error: "story not found" });

    const image = checkImageUrl(imageUrl);
    if (!image.ok) return res.status(400).json({ error: "imageUrl must be an http(s) URL" });

    const scene = await prisma.scene.create({
      data: { storyId, title: title.trim(), body, isEnding, imageUrl: image.value },
    });
    res.status(201).json(scene);
  } catch (err) {
    next(err);
  }
});

app.get("/api/scenes/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    const scene = await prisma.scene.findUnique({
      where: { id },
      include: { choices: true },
    });
    if (!scene) return res.status(404).json({ error: "scene not found" });
    res.json(scene);
  } catch (err) {
    next(err);
  }
});

app.patch("/api/scenes/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    const { title, body, isEnding, imageUrl } = req.body;
    const data = {};

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({ error: "title cannot be empty" });
      }
      data.title = title.trim();
    }
    if (body !== undefined) {
      if (typeof body !== "string") return res.status(400).json({ error: "body must be a string" });
      data.body = body;
    }
    if (isEnding !== undefined) {
      if (typeof isEnding !== "boolean") return res.status(400).json({ error: "isEnding must be a bool" });
      data.isEnding = isEnding;
    }
    if (imageUrl !== undefined) {
      const image = checkImageUrl(imageUrl);
      if (!image.ok) return res.status(400).json({ error: "imageUrl must be an http(s) URL" });
      data.imageUrl = image.value; // null (or empty) clears it
    }

    const scene = await prisma.scene.update({ where: { id }, data });
    res.json(scene);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/scenes/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    await prisma.scene.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// CRUD FOR CHOICES

app.post("/api/scenes/:id/choices", async (req, res, next) => {
  try {
    const fromSceneId = parseId(req.params.id);
    if (fromSceneId === null) return res.status(400).json({ error: "id must be an integer" });

    const { label, toSceneId } = req.body;
    if (typeof label !== "string" || label.trim() === "") {
      return res.status(400).json({ error: "label is required" });
    }
    if (!Number.isInteger(toSceneId)) {
      return res.status(400).json({ error: "toSceneId must be an integer" });
    }

    const from = await prisma.scene.findUnique({ where: { id: fromSceneId } });
    if (!from) return res.status(404).json({ error: "scene not found" });

    const to = await prisma.scene.findUnique({ where: { id: toSceneId } });
    if (!to || to.storyId !== from.storyId) {
      return res.status(400).json({ error: "target scene must belong to the same story" });
    }

    const choice = await prisma.choice.create({
      data: { label: label.trim(), fromSceneId, toSceneId },
    });
    res.status(201).json(choice);
  } catch (err) {
    next(err);
  }
});

app.patch("/api/choices/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be an integer" });

    const choice = await prisma.choice.findUnique({
      where: { id },
      include: { fromScene: true },
    });
    if (!choice) return res.status(404).json({ error: "choice not found" });

    const { label, toSceneId } = req.body;
    const data = {};

    if (label !== undefined) {
      if (typeof label !== "string" || label.trim() === "") {
        return res.status(400).json({ error: "label cannot be empty" });
      }
      data.label = label.trim();
    }
    if (toSceneId !== undefined) {
      if (!Number.isInteger(toSceneId)) {
        return res.status(400).json({ error: "toSceneId must be an integer" });
      }
      const to = await prisma.scene.findUnique({ where: { id: toSceneId } });
      if (!to || to.storyId !== choice.fromScene.storyId) {
        return res.status(400).json({ error: "target scene must belong to the same story" });
      }
      data.toSceneId = toSceneId;
    }

    const updated = await prisma.choice.update({ where: { id }, data });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/choices/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be an integer" });

    await prisma.choice.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// PLAYGROUND 

async function playState(id) {
  const play = await prisma.playthrough.findUnique({
    where: { id },
    include: {
      currentScene: {
        include: { choices: { select: { id: true, label: true } } },
      },
    },
  });
  if (!play) return null;

  const { currentScene } = play;
  return {
    id: play.id,
    storyId: play.storyId,
    scene: {
      id: currentScene.id,
      title: currentScene.title,
      body: currentScene.body,
      isEnding: currentScene.isEnding,
      imageUrl: currentScene.imageUrl,
    },
    choices: currentScene.choices,
  };
}

app.post("/api/plays", async (req, res, next) => {
  try {
    const { storyId } = req.body;
    if (!Number.isInteger(storyId)) {
      return res.status(400).json({ error: "storyId must be a number!" });
    }

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) return res.status(404).json({ error: "story not found" });

    if (story.startSceneId === null) {
      return res.status(409).json({ error: "this story has no start scene. did you forgot to make one?" });
    }

    const play = await prisma.playthrough.create({
      data: { storyId, currentSceneId: story.startSceneId },
    });
    res.status(201).json(await playState(play.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/plays/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    const state = await playState(id);
    if (!state) return res.status(404).json({ error: "playthrough not found" });
    res.json(state);
  } catch (err) {
    next(err);
  }
});

// Also appearantly I need rule 2 where the server
// Decides if a move is legal
app.post("/api/plays/:id/choices", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    const { choiceId } = req.body;
    if (!Number.isInteger(choiceId)) {
      return res.status(400).json({ error: "choiceId must be a number!" });
    }

    const play = await prisma.playthrough.findUnique({ where: { id } });
    if (!play) return res.status(404).json({ error: "playthrough not found" });

    const choice = await prisma.choice.findUnique({ where: { id: choiceId } });
    if (!choice) return res.status(404).json({ error: "choice not found" });

    if (choice.fromSceneId !== play.currentSceneId) {
      return res.status(409).json({ error: "this choice does not leave the current scene" });
    }

    await prisma.playthrough.update({
      where: { id },
      data: { currentSceneId: choice.toSceneId },
    });
    res.json(await playState(id));
  } catch (err) {
    next(err);
  }
});

// also rule 3 states that story cannot be published if graph
// is broken. so this ensures it cannot be published.
app.post("/api/stories/:id/publish", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: "id must be a number!" });

    const story = await prisma.story.findUnique({
      where: { id },
      include: { scenes: { include: { choices: true } } },
    });
    if (!story) return res.status(404).json({ error: "story not found" });

    // start seen must exist
    if (story.startSceneId === null) {
      return res.status(409).json({
        error: "this story cannot be published",
        details: { startScene: "no start scene is set! please set a start scene!" },
      });
    }

    // able to walk from start. 
    // I use bfs here
    const { unreachable, deadEnds } = findGraphProblems(story.scenes, story.startSceneId);

    if (unreachable.length > 0 || deadEnds.length > 0) {
      return res.status(409).json({
        error: "this story cannot be published",
        details: { unreachable, deadEnds },
      });
    }

    const published = await prisma.story.update({
      where: { id },
      data: { published: true },
    });
    res.json(published);
  } catch (err) {
    next(err);
  }
});

// ERROR HANDLING

app.use((req, res) => {
  res.status(404).json({ error: `no route for ${req.method} ${req.path}` });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "invalid JSON body" });
  if (err.code === "P2025") return res.status(404).json({ error: "not found" });
  if (err.code === "P2002") return res.status(409).json({ error: "already exists" });

  console.error(err.message);
  res.status(500).json({ error: "internal server error" });
});

export default app;
// ok so the line above is just for testing.
// this lets another file do import app

// makes sure this only listens when we say npm start.
// tests cant listen
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(3000, () => {
    console.log("listening on http://localhost:3000");
  });
}