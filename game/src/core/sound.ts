// iPhones cannot play our .ogg files on every iOS version, so the iOS app carries .m4a copies (ios/audio, put in place by tools/ios_audio.ts).
import { Capacitor } from '@capacitor/core';
export const onApple = (): boolean => Capacitor.getPlatform() === 'ios';
export const playable = (url: string): string => onApple() ? url.replace(/\.ogg$/, '.m4a') : url;
