# Workflow doccumentation
    - December 1st: Initializes project. Featuring:
        + Initial server setup
        + Rough Story Model, migration
        + Husky and commitlint because you BETTER commit normal

# Choice to use startSceneId or isStart
From the documentation, it is better to implement startSceneId instead of isStart. Even though simpler, isStart makes the database structure loose, and can unintentionally cause problems by allowing more than two start scenes. startSceneId is harder but it makes the logic tighter, so we do not have to mind it once we implement it correctly at first.

# Thought process
Scene should have id, storyId, storyContent and storyStart