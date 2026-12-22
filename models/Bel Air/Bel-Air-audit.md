# 1956 Chevrolet Bel Air Convertible — source and website audit

**Every one of the 70 car objects contributes geometry to the website.** All 55,372 evaluated source triangles reached all three quality tiers with the same face winding and material assignments. Positions and native UVs match exactly in every tier. All 25 dashboard faces that previously collapsed in light mode now retain their area. Visual differences remain in the lighting, legacy shading and two missing external images.

- [70 Blender objects and triangle counts](Bel-Air-objects.csv)
- [87 web assemblies and their source objects](Bel-Air-assemblies.csv)
- [Material assignments and shader parameters](Bel-Air-materials.csv)
- [Browser results and precision by tier](Bel-Air-tiers.csv)

## What the comparison covers

The original [kxlexk model](https://blendswap.com/blend/4405) is a Blender 2.49 project. The extracted file and ZIP entry have the same SHA-256 digest, `e0280ef8d0a10de2a650dc6cbb46e1d50faf02831d65019b961031d0ea6087b5`. The ZIP contains the project and a license file. The audit ran Blender 2.79b with automatic script execution disabled. It read the old scene without saving it. Blender reported an unknown legacy PY block. The audit covers the scene geometry and materials Blender could evaluate, without executing or interpreting legacy scripts.

Chrome loaded the local production site at 127.0.0.1:3000 in three profiles. In each, the GLB, loading silhouette and any external texture pack matched the local build by SHA-256. The 3D canvas loaded without falling back to an illustration. All nine expected service labels appeared in all three profiles, with no browser errors. These tests used desktop Chrome with simulated device hints and viewport sizes.

## Geometry and component breakdown

| Source or web data | Count | Audit result |
| --- | ---: | --- |
| Mesh objects belonging to the car | 65 | All represented |
| Curves and text | 4 curves, 1 text | Dashboard details converted to triangles |
| Editable mesh vertices and polygons | 23,669 and 18,433 | Before modifiers, without curves or text |
| Render geometry | 40,171 vertices, 31,519 polygons | Viewport and render geometry matched for every car object |
| Triangulated vehicle | 55,372 triangles | All matched one to one |
| Extra drum brakes and hubs | 18,208 triangles | Four web assemblies with 4,552 triangles each |
| Extra trunk spare | 1,264 triangles | Copy of the left front tire and wheel |
| Complete web build | 74,844 triangles | 206 mesh sections grouped into 87 assemblies, with 89 hover targets including vent glass |

The body panels, hood ornament, doors, handles, glass, trim, mirrors, wipers, trunk, seats, clock, instruments, steering, wheels, lights, chassis, floor pan, front and rear suspension, engine, exhaust and fuel tank all contributed matching triangles. The converter assigns some names, such as battery and driveshaft, to disconnected pieces of the engine object based on location. The audit traces the geometry to its source. It does not certify the physical function or accuracy of every label.

The site groups parts that move together. For example, each door combines geometry from nine source objects, including its exterior mirror and vent window. Both doors are present. The tour opens only the driver’s door. During brake service the front left wheel and tire fade intentionally. The brakes and spare are web additions. There are no separate source objects named for those parts. Blender exposed no original action clips. The app supplies the movement.

## Restoration and remaining differences

| Detail | Blender | Website |
| --- | --- | --- |
| Vehicle materials | 17 used by car faces | All assignments match. Source diffuse RGB, alpha, hardness, diffuse and specular intensities, mirror settings and reflection factors are embedded. The shader uses the intensities, and the conversion maps legacy highlights and mirrors to PBR approximations. Two additional finishes serve the brakes. |
| Chrome reflections | `Chrome1` uses `hdr1` with external `galileo_probe.hdr` | No HDR file in the ZIP. The app uses Poly Haven Studio Small 08 and softbox lights for reflections. |
| Headlamp glass | `GlassHead` uses `strips_hl` with external `headlamp1.png` | No image in the ZIP. The website uses a procedural normal map with segmented prisms and a ribbed rim. |
| Headlamp UVs | One `UVTex` layer on `HeadLightG`, 49 distinct coordinates | All 49 restored and matched per triangle corner. The substitute lens normal uses these UVs. The source image slot used generated object coordinates. |
| Black rubber | Built-in Blender Clouds textures `stains1` and `noise1` | Blender Internal baked both enabled slots into the tire colour map. This replaces the generic tread normal. The spare uses the same bake as the front left wheel. |
| Wheel reference | `Wheels1r.jpg` is a 3D viewport background | Missing from the ZIP. No wheel material uses this reference image. |
| Transparency | Glass and lamp alpha settings | Original base alpha restored for glass (0.30), headlamps (0.60) and signals (0.85 and 0.80). Bright reflections still affect window visibility during the tour. |
| Editable geometry | 44 Mirror and 11 Edge Split modifiers, curves, text and original hierarchy | Evaluated surfaces baked to triangles. The web rig provides new groupings and pivots. |
| Non-surface data | 133 loose edges and 173 vertices outside polygon faces after evaluation | Verified in GLB metadata by source object, coordinates and edge endpoints. They stay invisible as in a solid render. |
| Scene setup | Floor with two triangles, `floor1`, two cameras, camera focus helper and four lights | Replaced by the site’s camera, lighting and contact shadow. The car’s own floor pan remains. |

The loose edges occur on the dashboard (36), interior handles (16), inner doors (4), engine (46), front hood decoration (3), inside mirror (16), steering (10) and windshield frame (2). Vertices outside faces also occur in the converted instrument curves. These are separate counts and overlap. They should not be added together as a count of missing parts.

## Compression and fine detail

| Profile | Position error | Largest normal component error | New zero-area triangles | Detail maps |
| --- | ---: | ---: | ---: | --- |
| Light, 390 × 844 | 0 | 0.00351 | 0 | 2 at 256 × 256 |
| Balanced, 1024 × 768 | 0 | 0.000444 | 0 | 2 at 384 × 384 |
| High, 1440 × 840 | 0 | 0 | 0 | 2 at 512 × 512 |

All three tiers preserve full-precision positions and UVs with reversible Meshopt compression. The original zero-area engine triangle is unchanged. Light and balanced use compact normals and downsampled WebP textures. High keeps full-precision normals and lossless WebP. The decoded high-tier RGB pixels match the original tire bake and the new pressed-glass lens from tools/bel-air-optics.mjs. That comparison establishes conversion fidelity. The original headlamp image remains unavailable.

The source used Blender Internal with display colour management disabled. The converter interprets its diffuse values as display RGB and converts them to linear glTF colours. The rubber bake includes the diffuse colour, so its base factor stays white. The renderer uses the original diffuse and specular intensity values before tone mapping. The studio environment, camera path and service animation remain specific to the site.

## How to repeat the checks

Run the [source conversion](README.md#rebuild) first to create the tire bake and matching GLB. Build the production site and start it on port 3000. Run the following from the project root with Blender 2.79b on the path. The scripts use local project dependencies and place temporary data and screenshots in `.bench`.

```powershell
blender -b --factory-startup --disable-autoexec "models/Bel Air/1956 Chevy Bel Air Convertible-swap2.blend" --python-exit-code 1 -P tools/audit-bel-air.py
node tools/check-bel-air-browser.mjs
node tools/audit-bel-air.mjs
node tools/check-bel-air-assets.mjs
node tools/test-tour.mjs
```

The comparison uses evaluated render geometry from the original file. It maps Blender coordinates to web axes and matches the three corner positions, winding and material of each triangle against the uncompressed GLB. It consumes duplicates individually and uses corner normals to distinguish coincident surfaces. It then follows the matching indices through every downloaded Meshopt variant, measuring position and normal changes and checking triangle area. The rig checks include assembled visibility, rest transforms, motion, wheel alignment and pose recovery. This is a geometry and asset comparison. An exact pixel comparison to the artist’s Blender render would require the missing images and original lighting pipeline.
