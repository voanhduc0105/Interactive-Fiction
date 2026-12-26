// BASIC IMPORT
import express from "express";
import {prisma} from "./db.js"

const app = express();

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

app.use(express.json())
app.use(express.static("public"));


// returns whatever we fetch from the Story as JSON.
// If failed, error it.
app.get("/api/stories", async (req, res, next) => {
  try {
    const stories = await prisma.story.findMany();
    res.json(stories);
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
    const story = await prisma.story.create({
      data: {
        title: title,
        author: author,
        summary: summary
      }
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

    const { title, body = "", isEnding = false } = req.body;
    if (typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ error: "title is required" });
    }
    if (typeof body !== "string") return res.status(400).json({ error: "body must be a string" });
    if (typeof isEnding !== "boolean") return res.status(400).json({ error: "isEnding must be a bool" });

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) return res.status(404).json({ error: "story not found" });

    const scene = await prisma.scene.create({
      data: { storyId, title: title.trim(), body, isEnding },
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

    const { title, body, isEnding } = req.body;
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

// ERROR HANDLING

app.use((req, res) => {
  res.status(404).json({ error: `no route for ${req.method} ${req.path}` });
});

app.use((err, req, res, next) => {
  if (err.code === "P2025") return res.status(404).json({ error: "not found" });
  if (err.code === "P2002") return res.status(409).json({ error: "already exists" });

  console.error(err.message);
  res.status(500).json({ error: "internal server error" });
});

app.listen(3000, () => {
    console.log("listening on http://localhost:3000");
})