import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldRequestFullscreen } from './fullscreen.ts';

test('requests fullscreen when pressing an eligible button in supported browser tab', () => {
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: false,
    }),
    true,
  );
});

test('skips fullscreen when already in standalone PWA or fullscreen mode', () => {
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: true,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: false,
    }),
    false,
  );
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: true,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: false,
    }),
    false,
  );
});

test('skips fullscreen when unsupported, ineligible target, or opted out', () => {
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: false,
      isEligibleButton: true,
      optedOut: false,
    }),
    false,
  );
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: false,
      optedOut: false,
    }),
    false,
  );
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: true,
    }),
    false,
  );
});

test('skips fullscreen on mobile view so no native exit-fullscreen notice appears', () => {
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: false,
      isMobileView: true,
    }),
    false,
  );
  assert.equal(
    shouldRequestFullscreen({
      isStandalonePwa: false,
      isAlreadyFullscreen: false,
      fullscreenSupported: true,
      isEligibleButton: true,
      optedOut: false,
      isMobileView: false,
    }),
    true,
  );
});
