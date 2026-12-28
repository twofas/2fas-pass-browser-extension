// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { SIF_T2_RESET_REGEX } from '@/constants/regex';

/**
* Function to clear the alarms that reset the fetched secrets of Highly Secret items. Other alarms (the clipboard auto
* clear, the connection keepalive) are left alone.
* @async
* @return {Promise<void>} A promise that resolves when the alarms are cleared.
*/
const clearSifResetAlarms = async () => {
  const alarms = await browser.alarms.getAll();

  await Promise.all(alarms.filter(alarm => SIF_T2_RESET_REGEX.test(alarm.name)).map(alarm => browser.alarms.clear(alarm.name)));
};

export default clearSifResetAlarms;
