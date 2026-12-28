// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach } from 'vitest';
import clearSifResetAlarms from './clearSifResetAlarms';

const ID = '11111111-1111-4111-8111-111111111111';

describe('clearSifResetAlarms', () => {
  beforeEach(async () => {
    await browser.alarms.clearAll();
  });

  it('clears the secret reset alarms and keeps the clipboard auto clear and keepalive alarms', async () => {
    await browser.alarms.create(`sifT2Reset-${ID}|${ID}|${ID}`, { delayInMinutes: 3 });
    await browser.alarms.create('autoClearClipboard', { delayInMinutes: 5 });
    await browser.alarms.create('wsConnectKeepalive', { periodInMinutes: 1 });

    await clearSifResetAlarms();

    expect((await browser.alarms.getAll()).map(alarm => alarm.name).sort()).toEqual(['autoClearClipboard', 'wsConnectKeepalive']);
  });
});
