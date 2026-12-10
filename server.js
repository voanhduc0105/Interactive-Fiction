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

app.use((error, req, res) => {
    res.status(404).json({ error: `no route for ${req.method} ${req.path}` });
});

app.use((error, res) => {
    console.error(error.message);
    res.status(500).json({ error: "internal server error" });
});

app.listen(3000, () => {
    console.log("listening on http://localhost:3000");
})