import { AtlasBuilder, type AtlasRect } from '../art/atlas';
import { buildDeepSprites } from '../art/deep';
import { buildFactorySprites } from '../art/factory';
import { buildLogo } from '../art/logo';
import { buildFonts } from '../art/font';
import { buildMetaSprites } from '../art/meta';
import { buildSprites } from '../art/sprites';
import { buildUiKit } from '../art/uikit';
import { ORES } from '../game/ores';
import { createTexture } from '../engine/gl/target';

/**
 * All generated art on the GPU: one atlas page with a color texture and a
 * matching aux texture (normals, emissive, occluder). Everything is built
 * from code at start-up, so a lost GPU context is recovered by constructing
 * this again.
 */
export class Assets {
  readonly color: WebGLTexture;
  readonly aux: WebGLTexture;
  readonly w: number;
  readonly h: number;
  private readonly rects: Map<string, AtlasRect>;
  /** The CPU copy, kept for the art gallery. */
  readonly pixels: { color: Uint8Array; aux: Uint8Array };

  constructor(gl: WebGL2RenderingContext) {
    const builder = new AtlasBuilder();
    buildSprites(builder, ORES);
    buildDeepSprites(builder);
    buildMetaSprites(builder);
    buildFactorySprites(builder);
    buildLogo(builder);
    buildFonts(builder);
    buildUiKit(builder);
    const atlas = builder.build(1024);
    this.w = atlas.w;
    this.h = atlas.h;
    this.rects = atlas.rects;
    this.pixels = { color: atlas.color, aux: atlas.aux };
    this.color = createTexture(gl, 'rgba8', atlas.w, atlas.h, false, atlas.color);
    this.aux = createTexture(gl, 'rgba8', atlas.w, atlas.h, false, atlas.aux);
  }

  rect(name: string): AtlasRect {
    const r = this.rects.get(name);
    if (!r) throw new Error(`Unknown sprite "${name}"`);
    return r;
  }

  has(name: string): boolean {
    return this.rects.has(name);
  }

  names(): string[] {
    return [...this.rects.keys()];
  }
}
