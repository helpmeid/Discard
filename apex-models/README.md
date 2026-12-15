# APEX Collision vehicle assets

The four GLBs are Muscle Coupe, Grand Tourer, Rear-Engine Sports Coupe and Mid-Engine Supercar from [Vinish.Dev's Realistic Cars collection](https://vinish.dev/free-3d-models/realistic-cars), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They are simplified, recolored and rigged for the game. The source GLBs remain unmodified.

The ten other vehicles use the original Discard glTF meshes listed in [the builder](../apex/build.py). The builder clusters vertices, repacks positions and normals, and compresses geometry. The game constructs their wheel assemblies and interior details at runtime. The remaining glTFs and detail-sources.json are legacy assets and are not fetched.

Run `python apex/build.py` from the repository root to regenerate apex-racing.html.
