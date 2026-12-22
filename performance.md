# Apex 47 performance and verification

## Chevrolet Bel Air build

Run `npm ci`, then `npm run build` and `npm start`. Both dev and production prepare the model from [the converted Bel Air and its generated silhouette](models/Bel%20Air/README.md). Deploy the files referenced by `app/bel-air-assets.json` from `public/bel-air`. Only the active tier is fetched. The light GLB includes both detail maps. Balanced and high each request one external texture pack. Meshopt compression, adaptive resolution, frame timing, immutable caching and the fallback illustration remain active.

| Tier | Model and maps before HTTP compression | Lens and rubber dimensions | Additional studio map |
| --- | ---: | ---: | ---: |
| Light | 1,512,948 bytes | 256 × 256 | 3,496 bytes at 256 × 128 |
| Balanced | 1,576,648 bytes | 384 × 384 | 9,116 bytes at 512 × 256 |
| High | 2,204,576 bytes | 512 × 512 | 27,606 bytes at 1024 × 512 |
| Lossless comparison | 2,372,916 bytes | 512 × 512 | Separate |

Studio Small 08 is filtered in linear light and packed into logarithmic WebP maps. The reflection stage decodes the selected map when capturing the studio. The original HDR stays outside the public directory. The softboxes work independently if the environment request fails.

Every tier retains all 74,844 triangles and 206 mesh sections. Positions and UVs are lossless. Light and balanced compress normals and scale the detail maps. High retains full normals and lossless WebP. Each section fits 16-bit indices, saving 449,064 bytes of decoded index storage. Before the lighting and lens update, the added precision increased measured GLB network transfer from 610,506 to 938,143 bytes with local HTTP compression.

Before the lighting and lens update, Chrome desktop emulated a 390 × 844 viewport and a 10 Mbps connection on an RTX 3050. Three load-only runs gave a median first 3D frame of 2.02 seconds cold (1.96–4.12) and 1.17 seconds warm (1.14–1.20). A separate full-tour run measured 4.07 seconds cold, 1.17 seconds warm and a 95th percentile frame interval of 22 ms. Physical phone performance may differ.
