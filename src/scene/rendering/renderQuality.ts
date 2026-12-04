/**
 * Render quality presets. `?quality=low` keeps the lighter look for weak machines; the default
 * enables the full lighting of the visual port (soft sun shadows, ambient occlusion, sky HDRI).
 * Single features can be switched off on top of a preset, e.g. `?ao=0&shadows=0`, to fit a
 * school machine or to profile.
 */
export type RenderQuality = "low" | "high";

export interface QualitySettings {
  shadows: boolean;
  shadowMapSize: number;
  ambientOcclusion: boolean;
  skyBackground: boolean;
  /** Facades with depth around the plaza (facade kit) instead of the light extrusion. */
  detailedFacades: boolean;
  /** Blender props (trees, furniture, people, vehicles) instead of the light plaza furniture. */
  streetLife: boolean;
  /** 4x multisampling of the post-processing target; FXAA otherwise (much cheaper with AO). */
  msaa: boolean;
  /** Sidewalks and kerbs of the graded streets. Cheap geometry, so on in both presets. */
  streetSections: boolean;
  /** Ordinary streets on a level profile with embankments (SPRINT-2); off drapes them on the terrain. */
  levelledRoads: boolean;
  /** Catalog building LOD thresholds in screen pixels. */
  lodPixels: readonly [number, number];
}

export const QUALITY_SETTINGS: Record<RenderQuality, QualitySettings> = {
  low: { shadows: false, shadowMapSize: 1024, ambientOcclusion: false, skyBackground: false, detailedFacades: false, streetLife: false, msaa: false, streetSections: true, levelledRoads: true, lodPixels: [90, 24] },
  high: { shadows: true, shadowMapSize: 2048, ambientOcclusion: true, skyBackground: true, detailedFacades: true, streetLife: true, msaa: false, streetSections: true, levelledRoads: true, lodPixels: [40, 10] },
};

const SWITCHES: Record<string, keyof QualitySettings> = {
  shadows: "shadows",
  ao: "ambientOcclusion",
  sky: "skyBackground",
  facades: "detailedFacades",
  props: "streetLife",
  msaa: "msaa",
  sections: "streetSections",
  levelled: "levelledRoads",
};

const currentSearch = () => (typeof window === "undefined" ? "" : window.location.search);

export function readRenderQuality(search: string = currentSearch()): RenderQuality {
  return new URLSearchParams(search).get("quality") === "low" ? "low" : "high";
}

/** The preset from `?quality`, with `?<switch>=0|1` overrides applied. */
export function readQualitySettings(search: string = currentSearch()): QualitySettings {
  const params = new URLSearchParams(search);
  const settings: QualitySettings = { ...QUALITY_SETTINGS[readRenderQuality(search)] };
  for (const [param, key] of Object.entries(SWITCHES)) {
    const value = params.get(param);
    if (value === "0" || value === "1") (settings[key] as boolean) = value === "1";
  }
  return settings;
}
