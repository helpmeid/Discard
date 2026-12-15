# Slipstream vehicle assets

The local GLBs are Muscle Coupe, Grand Tourer, Rear-Engine Sports Coupe and Mid-Engine Supercar from [Vinish.Dev's Realistic Cars collection](https://vinish.dev/free-3d-models/realistic-cars), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Run `python apex-models/pack.py` with NumPy installed to rebuild the embedded meshes in apex-racing.html. It clusters vertices, removes hidden details, combines materials and packs the geometry. The game recolors and shades the cars, rendering cached views using a software depth buffer. No model download is needed after the page loads.

The other glTF files and detail-sources.json are legacy Apex assets and are not loaded by Slipstream.
