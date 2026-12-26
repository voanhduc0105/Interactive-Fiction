// Pg 65 + 49
import express from "express";
import {prisma} from "./db.js"

const app = express();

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