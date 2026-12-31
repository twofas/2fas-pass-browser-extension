// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { markSavePromptActionDisplayed, releaseIgnoredSavePromptAction, isSavePromptActionExpired, SAVE_PROMPT_REDIRECT_GRACE_MS, SAVE_PROMPT_ACTION_TTL_MS } from './savePromptActionDisplay';

describe('savePromptActionDisplay', () => {
  it('marks only the action of the given tab as displayed', () => {
    const actions = [{ tabId: 1 }, { tabId: 2 }];

    markSavePromptActionDisplayed(2, actions, 1000);

    expect(actions[0].displayedAt).toBeUndefined();
    expect(actions[1].displayedAt).toBe(1000);
  });

  it('removes an action the user had on screen longer than the grace period', () => {
    const actions = [{ tabId: 1, displayedAt: 1000 }];

    expect(releaseIgnoredSavePromptAction(1, actions, 1000 + SAVE_PROMPT_REDIRECT_GRACE_MS + 1)).toBe(true);
    expect(actions).toHaveLength(0);
  });

  it('keeps an action displayed moments ago (redirect right after login)', () => {
    const actions = [{ tabId: 1, displayedAt: 1000 }];

    expect(releaseIgnoredSavePromptAction(1, actions, 1500)).toBe(false);
    expect(actions).toHaveLength(1);
  });

  it('keeps an action that was never displayed', () => {
    const actions = [{ tabId: 1 }];

    expect(releaseIgnoredSavePromptAction(1, actions, 99999)).toBe(false);
    expect(actions).toHaveLength(1);
  });

  // A login with a second step (reddit.com answers the password with 202 and asks for a one-time code) shows the prompt
  // on the code screen. The user is busy with the code for longer than the grace period, and the page the site opens
  // after the code is the first one where the prompt can be answered.
  it('keeps an action waiting for the next step of the login through one navigation', () => {
    const actions = [{ tabId: 1, displayedAt: 1000, awaitsNextStep: true }];

    expect(releaseIgnoredSavePromptAction(1, actions, 1000 + SAVE_PROMPT_REDIRECT_GRACE_MS + 20_000)).toBe(false);
    expect(actions).toHaveLength(1);
    expect(actions[0].awaitsNextStep).toBe(false);
    expect(actions[0].displayedAt).toBeUndefined();
  });

  it('keeps it through the redirects of that navigation and drops it once the next page showed it long enough', () => {
    const actions = [{ tabId: 1, displayedAt: 1000, awaitsNextStep: true }];

    releaseIgnoredSavePromptAction(1, actions, 30_000);
    expect(releaseIgnoredSavePromptAction(1, actions, 30_300)).toBe(false);

    markSavePromptActionDisplayed(1, actions, 31_000);

    expect(releaseIgnoredSavePromptAction(1, actions, 31_000 + SAVE_PROMPT_REDIRECT_GRACE_MS + 1)).toBe(true);
    expect(actions).toHaveLength(0);
  });

  it('uses the extra navigation only once, also when the login moved on quickly', () => {
    const actions = [{ tabId: 1, displayedAt: 1000, awaitsNextStep: true }];

    expect(releaseIgnoredSavePromptAction(1, actions, 2000)).toBe(false);
    expect(actions[0].awaitsNextStep).toBe(false);

    markSavePromptActionDisplayed(1, actions, 2500);

    expect(releaseIgnoredSavePromptAction(1, actions, 2500 + SAVE_PROMPT_REDIRECT_GRACE_MS + 1)).toBe(true);
  });

  it('expires an action older than its time to live', () => {
    expect(isSavePromptActionExpired({ createdAt: 1000 }, 1000 + SAVE_PROMPT_ACTION_TTL_MS + 1)).toBe(true);
    expect(isSavePromptActionExpired({ createdAt: 1000 }, 1000 + SAVE_PROMPT_ACTION_TTL_MS)).toBe(false);
  });

  it('does not expire an action without a creation time', () => {
    expect(isSavePromptActionExpired({}, 99_999_999)).toBe(false);
  });
});
