import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = 'ios/App/App/', swift = readdirSync(dir).filter(f => f.endsWith('.swift'));

test('the iPhone app opens without SwiftUI, which closes it at launch on iOS 16 and 17', () => {
  assert.ok(swift.length > 3);
  for (const f of swift) assert.doesNotMatch(readFileSync(dir + f, 'utf8'), /^\s*import\s+SwiftUI/m, f);
  assert.match(readFileSync(dir + 'AppDelegate.swift', 'utf8'), /@main\s+class AppDelegate/);
});

test('every Swift file of the app is in the Xcode project, and none is missing', () => {
  const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
  const listed = [...project.matchAll(/\/\* (\w+\.swift) in Sources \*\/,/g)].map(m => m[1]).sort();
  assert.deepEqual(listed, [...swift].sort());
});
