// Gives memory back (owner, 2026-12-28: an iPad 9 got slow and then closed the game): the art and the sounds of the concert, of the machines and of the title screen
// were loaded once and stayed until the game was closed. They are taken out again when nothing on any screen shows them; every place that needs them loads them again by itself.
import Phaser from 'phaser';

/** Only these: their owners ask for them again at every opening. */
export const MAY_GO = { art: /^(mh_band_|mh_show_prop_|px_claw_|px_push_|px_vend_|px_m_|px_arcade_room|title_)/, sounds: /^mh_show_/ };
/** Closing a window and opening it again soon must not load anything. */
const WAIT = 20000;
type Node = Phaser.GameObjects.GameObject & { texture?: Phaser.Textures.Texture; list?: Node[] };
export function shown(game: Phaser.Game): Set<string> {
  const keys = new Set<string>(), walk = (o: Node): void => { if (o.texture?.key) keys.add(o.texture.key); if (Array.isArray(o.list)) o.list.forEach(walk); };
  for (const s of game.scene.getScenes(false)) if (s.sys.displayList) (s.children.list as Node[]).forEach(walk);
  return keys;
}
/** Takes out what nobody shows. Returns false when something is still loading: then nothing is touched. */
export function tidy(game: Phaser.Game): boolean {
  if (game.scene.getScenes(false).some(s => s.load?.isLoading())) return false;
  const used = shown(game), gone = new Set(game.textures.getTextureKeys().filter(k => MAY_GO.art.test(k) && !used.has(k))), anims = game.anims as unknown as { anims: Phaser.Structs.Map<string, Phaser.Animations.Animation> };
  for (const a of [...anims.anims.values()]) if (a.frames.some(f => gone.has(f.textureKey))) game.anims.remove(a.key);
  for (const k of gone) game.textures.remove(k);
  const playing = new Set((game.sound as unknown as { sounds: Phaser.Sound.BaseSound[] }).sounds.map(s => s.key));
  for (const k of game.cache.audio.getKeys()) if (MAY_GO.sounds.test(k) && !playing.has(k)) game.cache.audio.remove(k);
  return true;
}
let timer = 0;
/** Some time after a window or a concert closed. `busy`: a window or a concert is open, so later. */
export function tidySoon(game: Phaser.Game, busy: () => boolean): void { clearTimeout(timer); timer = window.setTimeout(() => { if (busy() || !tidy(game)) tidySoon(game, busy); }, WAIT); }
