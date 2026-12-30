// The game's version, set once in package.json (vite puts it in the build). Google Play and the
// App Store get the same number: the GitHub tag for Android, MARKETING_VERSION in the Xcode project.
declare const __APP_VERSION__: string | undefined;
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
export const VERSION_LABEL = `v${APP_VERSION}`;
