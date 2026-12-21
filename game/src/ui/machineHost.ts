// What a machine window needs from the screen it opens in.
import type Phaser from 'phaser';
export interface MachineHost {
  txt(x: number, y: number, s: string, size?: number, color?: string, font?: string): Phaser.GameObjects.Text;
  tap(): void; chime(key: string): void; close(): void; toHatchery(): void; reduce: boolean; audit(where: string): void;
}
