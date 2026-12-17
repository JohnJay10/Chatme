import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONBOARDING_SLIDES,
  clampOnboardingStep,
  nextOnboardingStep,
  prevOnboardingStep,
  resolveSwipeDeltaStep,
} from './onboardingSlides';

test('onboarding slides list has 4 complete slides', () => {
  assert.equal(ONBOARDING_SLIDES.length, 4);
  for (const slide of ONBOARDING_SLIDES) {
    assert.ok(slide.title.length > 0);
    assert.ok(slide.description.length > 0);
    assert.ok(slide.highlights.length >= 2);
  }
});

test('onboarding navigation clamps cleanly at boundaries', () => {
  assert.equal(clampOnboardingStep(-3), 0);
  assert.equal(clampOnboardingStep(99), 3);
  assert.equal(nextOnboardingStep(0), 1);
  assert.equal(nextOnboardingStep(3), 3);
  assert.equal(prevOnboardingStep(2), 1);
  assert.equal(prevOnboardingStep(0), 0);
});

test('swipe delta advances or rewinds only past threshold', () => {
  assert.equal(resolveSwipeDeltaStep(-60, 1), 2);
  assert.equal(resolveSwipeDeltaStep(60, 1), 0);
  assert.equal(resolveSwipeDeltaStep(-15, 1), 1);
  assert.equal(resolveSwipeDeltaStep(15, 1), 1);
});
