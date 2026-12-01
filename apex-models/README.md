# Apex Collision car models

The four GLB files in this directory are **Muscle Coupe**, **Grand Tourer**, **Rear-Engine Sports Coupe**, and **Mid-Engine Supercar** from [Vinish.Dev's Realistic Cars collection](https://vinish.dev/free-3d-models/realistic-cars), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The bundled files are unmodified. Apex Collision adjusts scale, paint, wheel animation, and collision damage at runtime. All 19 additional vehicles use individually bundled original Discard glTF meshes. These contain separate named body, window, trim, lamps, and rotating wheel geometry; materials support paint and rim customization. Each new model uses about 4,300–4,700 triangles and reuses the wheel mesh. All clients load the same local asset for each vehicle ID. The original four GLBs retain their CC BY 4.0 attribution. A built-in visual is retained as a temporary network-error fallback.


## High-detail model pass (Apex 1.7.4)

The original four GLBs are unchanged. The 19 remaining cars map to distinct models from [Vinish.Dev](https://vinish.dev/free-3d-models), CC BY 4.0, recoloured and adapted at runtime. See `detail-sources.json` for the exact source of each. The locally stored `.gltf` originals remain backups, not high-detail models. When mirrored, the imported GLBs live in `apex-models/detail/`; the game also supports the original publisher URL if the mirror is absent. The school bus is adapted as the Battle Bus.
