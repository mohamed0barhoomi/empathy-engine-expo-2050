# Credits for the files in this folder

Everything in this folder comes from **Poly Haven** (<https://polyhaven.com>), where
every asset is published under **CC0 1.0** (public domain dedication: free to use
for anything, no attribution required; credited here anyway).
Licence: <https://polyhaven.com/license> · <https://creativecommons.org/publicdomain/zero/1.0/>

Downloaded on 7 December 2026 through the Poly Haven API.

## Materials

For each one, three 1k maps were taken: colour (`_diff`), relief (`_nor`, OpenGL
normal map) and shininess (`_rough`).

| Asset | Page | Used for |
|---|---|---|
| asphalt_02 | <https://polyhaven.com/a/asphalt_02> | roads and crossings |
| concrete_pavement | <https://polyhaven.com/a/concrete_pavement> | pavements and the school yard |
| floor_pavement | <https://polyhaven.com/a/floor_pavement> | Fountain Square |
| painted_plaster_wall | <https://polyhaven.com/a/painted_plaster_wall> | house and shop walls (tinted to each building's colour) |
| brick_wall_001 | <https://polyhaven.com/a/brick_wall_001> | the school and other brick walls |
| clay_roof_tiles_02 | <https://polyhaven.com/a/clay_roof_tiles_02> | red roofs |
| grey_roof_tiles_02 | <https://polyhaven.com/a/grey_roof_tiles_02> | grey roofs |
| leafy_grass | <https://polyhaven.com/a/leafy_grass> | lawns and the ground |
| bark_brown_02 | <https://polyhaven.com/a/bark_brown_02> | tree trunks |
| oak_wood_planks | <https://polyhaven.com/a/oak_wood_planks> | benches and seats |

## Sky

| Asset | Page | Used for |
|---|---|---|
| kloofendal_48d_partly_cloudy_puresky (2k HDR, `sky_2k.hdr`) | <https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky> | The sky of the living city: background, the light that fills shadows, and reflections |

## What was changed

`scripts/convert-town.py` re-saved the JPG maps as WebP at the same 1024 px size.
The sky file is unchanged. In the app the materials are tinted, repeated, and
combined with windows and road markings painted by code (`src/world/textures.ts`);
the brightest part of the sky (the sun disc) is capped because the scene has its
own sun lamp (`src/world/photo.ts`).

## Exact download addresses

- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/floor_pavement/floor_pavement_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/floor_pavement/floor_pavement_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/floor_pavement/floor_pavement_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/painted_plaster_wall/painted_plaster_wall_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/painted_plaster_wall/painted_plaster_wall_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/painted_plaster_wall/painted_plaster_wall_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_diffuse_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles_02/clay_roof_tiles_02_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles_02/clay_roof_tiles_02_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles_02/clay_roof_tiles_02_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/grey_roof_tiles_02/grey_roof_tiles_02_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/grey_roof_tiles_02/grey_roof_tiles_02_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/grey_roof_tiles_02/grey_roof_tiles_02_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/oak_wood_planks/oak_wood_planks_diff_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/oak_wood_planks/oak_wood_planks_nor_gl_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/oak_wood_planks/oak_wood_planks_rough_1k.jpg
- https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr
