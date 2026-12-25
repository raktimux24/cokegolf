import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoPromptInstall } from '../src/install.js';

test('auto-prompts Add to Home Screen on mobile browsers when not installed or dismissed', () => {
  assert.equal(
    shouldAutoPromptInstall({ isMobile: true, isInstalled: false, hasMoveHash: false, dismissed: false }),
    true
  );
});

test('never auto-prompts on desktop, installed PWAs, #move= links, or after dismissal', () => {
  assert.equal(
    shouldAutoPromptInstall({ isMobile: false, isInstalled: false, hasMoveHash: false, dismissed: false }),
    false
  );
  assert.equal(
    shouldAutoPromptInstall({ isMobile: true, isInstalled: true, hasMoveHash: false, dismissed: false }),
    false
  );
  assert.equal(
    shouldAutoPromptInstall({ isMobile: true, isInstalled: false, hasMoveHash: true, dismissed: false }),
    false
  );
  assert.equal(
    shouldAutoPromptInstall({ isMobile: true, isInstalled: false, hasMoveHash: false, dismissed: true }),
    false
  );
});
