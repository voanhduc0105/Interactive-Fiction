# Interactive Fiction

A small interactive-fiction application built with Node.js, Express, Prisma, and SQLite.

## Requirements

- Node.js and npm (tested with Node 26.8.1 on Linux)

There are certain cases where installing this with `npm install` on Windows results in a fail. If such happen:
- Delete `node_modules`
- Install the Visual Studio Build Tools with "Desktop development with C++" workload
- Restart VSCode and run `npm install` again

If you do not wish to download it yourself, run this command `winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`


1. Clone the repository and open its directory:

   ```sh
   git clone <repository-url>
   cd Interactive-Fiction
   ```

2. Install the dependencies:

   ```sh
   npm install
   ```

3. Generate the Prisma client, apply the database migrations and seed the database:

   ```sh
   npm run setup
   ```

   The default SQLite database is created at `prisma/dev.db`.

   The seed creates two stories: "The Cellar" (valid, can be published) and "The Broken Tale" (broken, unpublishable). `npm run seed` wipes all data and re-creates them.


## Run the application

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000) for the application.

Screens: story list (`/`), story editor (`/editor.html?id=`), scene editor (`/scene.html?id=`) and player (`/play.html?id=`).


## Tests

```sh
npm test
```
## Who did what

I mainly do this project, with some help from Claude to create TODO skeletons for me to fill in myself.
I also use the AI to help seed the database.

## Levels reached

I believe I have reached **level 18**.

- **Level 10:** runs from a clean clone, schema and migrations committed, story list and creation form.
- **Level 13:** full CRUD for stories and scenes, choices create/edit/delete, correct status codes, server-side validation shown on screen, loading/result/error states on every screen, `res.ok` checked on every fetch, 404 layer followed by the error handler.
- **Level 16:** `Playthrough` stores the current scene in the database, rules 1 and 2 enforced, Prisma errors mapped centrally, unit and integration tests.
- **Level 18:** rule 3 with structured details, tests for all three rules, paginated and filtered story list with a capped `perPage`, decisions documented below.


## Decisions

**Named relations.** Some models are linked more than once: a story has many scenes and one start scene, a choice points at two scenes, and a playthrough links to a story and a scene. Without names, Prisma can't tell which field goes with which and refuses to generate the client.

**Start scene** A story has one column pointing at its start scene, and with a flag on Scene, we can enforce "exactly one start per story".

**Illegal move being 409, not 400.** The 409 request means the request is fine, it just does not fit in the constraints, while 400 means request broken and bad, so it fails. It is better to do 409 instead of 400 as an illegal move is just a request that does not fit the rules, NOT an error

**The server owns the game.** The browser only sends choide IDs. The current scene is stored in the database. This makes sure a player cannot jump to the ending just by typing a number.

**Relationship decisions regarding deletion**

If we delete a story, all its scenes and choices must be deleted too. The suitable relation to this has to be cascade, where when one field is gone, related fields are gone too.

When we delete a scene, the choices leaving it and choices pointing at it is also gone too, making cascade also being a suitable relation

However, if we delete a story's start scene, the story stays, but its start scene is nothing. So it is better to use SetNull, so that when the start scene is deleted, the ID is set to null instead of being deleted.

**Finding unreachable scenes.** From the start scene, we use bfs that follows every choice and keeps a list of visited scenes,. This list stops the loop from infinitely running, and scenes not on the list are unreachable