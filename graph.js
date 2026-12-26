export function findGraphProblems(scenes, startSceneId) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const visited = new Set([startSceneId]);
  const queue = [startSceneId];

  while (queue.length > 0) {
    const scene = byId.get(queue.shift());
    if (!scene) continue;
    for (const choice of scene.choices) {
      if (!visited.has(choice.toSceneId)) {
        visited.add(choice.toSceneId);
        queue.push(choice.toSceneId);
      }
    }
  }

  const unreachable = scenes
    .filter((s) => !visited.has(s.id))
    .map((s) => ({ id: s.id, title: s.title }));

  const deadEnds = scenes
    .filter((s) => s.choices.length === 0 && !s.isEnding)
    .map((s) => ({ id: s.id, title: s.title }));

  return { unreachable, deadEnds };
}