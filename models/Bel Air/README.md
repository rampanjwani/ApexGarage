# 1956 Chevrolet Bel Air Convertible

[kxlexk’s original car](https://blendswap.com/blend/4405) ships with a [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) notice in BLENDSWAP_LICENSE.txt. Keep this notice, the attribution in the menu and the credit embedded in the GLB. The website listing now displays version 4.0. The web build follows the notice in the downloaded archive.

## Conversion

The 70 vehicle objects in the Blender 2.49 file yield 55,372 triangles with the original render modifiers applied. The exporter excludes the floor, lights and cameras. It splits connected surfaces by material and moving assembly. The web version uses 206 mesh sections and 74,844 triangles, including the additions below.

- Rebuilt legacy Blender Internal surfaces as PBR materials. The original references galileo_probe.hdr, headlamp1.png and Wheels1r.jpg without including them. The site uses [Studio Small 08](https://polyhaven.com/a/studio_small_08) from Poly Haven ([CC0](https://polyhaven.com/license)) and a procedural pressed-glass lens normal map. Both are applied during web preparation. The downloaded HDR and conversion master stay untouched. Wheels1r.jpg was a viewport reference. Blender Internal bakes both original rubber textures into a new UV atlas. The headlamps retain their original UV layer.
- Added illustrative drum brakes and hubs for the brake cutaway. The spare in the trunk reuses the front left wheel. These additions are visual approximations.
- Set up hinges, steering, wheel rotation, wipers, lights, component picking and service targets in app/belAir.ts. The compressed models share exact vertex positions, UVs and triangle topology. The high tier preserves normals and map pixels losslessly. See the [source comparison](Bel-Air-audit.md) for test results and differences.

## Rebuild

Normal development and production builds use the prepared GLB, studio_small_08_1k.hdr and launch profile here. To repeat the source conversion, extract the original BlendSwap ZIP here without changing the original. Run these commands from the project root with Blender 2.79b available as blender. Blender 5.2 failed to load the 2.49 file directly. Temporary JSON and the tire bake stay in .bench. Blender runs in memory without saving the project.

```powershell
New-Item -ItemType Directory -Force .bench
blender -b --factory-startup --disable-autoexec "models/Bel Air/1956 Chevy Bel Air Convertible-swap2.blend" --python-exit-code 1 -P tools/export-bel-air.py
node tools/build-bel-air.mjs
node tools/bel-air-profile.mjs
npm run assets
node tools/prepare-bel-air.mjs --lossless
node tools/check-bel-air-assets.mjs
```

The generated manifest points to one model per device tier in public/bel-air. Include the adjacent texture packs for the balanced and high tiers. The original Blender project stays offline.
