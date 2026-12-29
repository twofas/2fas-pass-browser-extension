// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ writeLogDirect: vi.fn(async () => {}) }));

vi.mock('@/partials/logger/idb', () => ({ writeLogDirect: h.writeLogDirect }));

import handleLogEvent from './handleLogEvent';

const payload = {
  t: 1798556929000,
  l: LOGGER_CONSTANTS.LEVELS.INFO,
  c: LOGGER_CONSTANTS.CATEGORIES.AUTOFILL,
  x: LOGGER_CONSTANTS.CONTEXTS.CONTENT,
  m: 'ContentScript - autofill result',
  e: { status: 'ok' }
};

describe('handleLogEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores the extension version sent by the content script', async () => {
    await handleLogEvent({ ...payload, v: '1.8.18' });

    expect(h.writeLogDirect).toHaveBeenCalledWith({
      t: payload.t,
      v: '1.8.18',
      l: payload.l,
      c: payload.c,
      x: payload.x,
      m: payload.m,
      e: { status: 'ok' }
    });
  });

  it.each([
    ['missing', undefined],
    ['not a string', 1818],
    ['not a version', '<script>alert(1)</script>'],
    ['too long', '1.8.18.1.2.3.4.5.6.7.8.9']
  ])('stores no version when it is %s', async (label, v) => {
    await handleLogEvent({ ...payload, v });

    expect(h.writeLogDirect).toHaveBeenCalledTimes(1);
    expect(h.writeLogDirect.mock.calls[0][0].v).toBeNull();
  });

  it('ignores a payload that is not an object', async () => {
    await handleLogEvent('log');

    expect(h.writeLogDirect).not.toHaveBeenCalled();
  });
});
