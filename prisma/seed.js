import { prisma } from '../db.js'; // adjust path to your db.js

async function buildStory({ title, author, summary, published }, scenes, choices, startKey) {
  const story = await prisma.story.create({
    data: { title, author, summary, published },
  });

  const ids = {};
  for (const [key, s] of Object.entries(scenes)) {
    const scene = await prisma.scene.create({
      data: { storyId: story.id, title: s.title, body: s.body, isEnding: s.isEnding ?? false },
    });
    ids[key] = scene.id;
  }

  for (const [from, label, to] of choices) {
    await prisma.choice.create({
      data: { label, fromSceneId: ids[from], toSceneId: ids[to] },
    });
  }

  await prisma.story.update({
    where: { id: story.id },
    data: { startSceneId: ids[startKey] },
  });
  return story;
}

async function main() {
  // wipe in a safe order so the seed can be re-run
  await prisma.choice.deleteMany();
  await prisma.scene.deleteMany();
  await prisma.story.deleteMany();

  // Valid story
  await buildStory(
    { title: 'The Cellar', author: 'Seed', summary: 'You wake up in the dark. Find a way out.', published: true },
    {
      cellar:  { title: 'The Cellar', body: 'It is dark. You hear water dripping somewhere.' },
      light:   { title: 'A Small Light', body: 'The match flares. You see a chest and a narrow staircase.' },
      wall:    { title: 'The Wall', body: 'Cold stone under your fingers. Your hand finds a wooden frame.' },
      door:    { title: 'The Door', body: 'A heavy door. The handle is rusty but it moves.' },
      chest:   { title: 'The Chest', body: 'Inside, an old iron key.' },
      stairs:  { title: 'The Staircase', body: 'The stairs end at a hatch with a keyhole.' },
      escape:  { title: 'Daylight', body: 'Fresh air. You are free.', isEnding: true },
      trapped: { title: 'Trapped', body: 'The door slams shut behind you. Nobody comes.', isEnding: true },
    },
    [
      ['cellar', 'Light a match', 'light'],
      ['cellar', 'Feel the wall', 'wall'],
      ['light', 'Open the chest', 'chest'],
      ['light', 'Climb the stairs', 'stairs'],
      ['wall', 'Follow the frame to a door', 'door'],
      ['wall', 'Step back into the room', 'cellar'],
      ['door', 'Pull the handle', 'escape'],
      ['door', 'Wait and listen', 'trapped'],
      ['chest', 'Take the key', 'stairs'],
      ['chest', 'Close the lid', 'light'],
      ['stairs', 'Unlock the hatch', 'escape'],
      ['stairs', 'Go back down', 'light'],
    ],
    'cellar',
  );

  // Broken story: for the "publish refused" demo
  await buildStory(
    { title: 'The Broken Tale', author: 'Seed', summary: 'Deliberately invalid. Fix it in the video.', published: false },
    {
      start:  { title: 'The Crossroads', body: 'Two paths.' },
      dead:   { title: 'The Dead End', body: 'Nothing here. No choices, not an ending.' },
      orphan: { title: 'The Attic', body: 'Nobody can reach this.', isEnding: true },
    },
    [['start', 'Take the left path', 'dead']],
    'start',
  );

  console.log('Seeded.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());