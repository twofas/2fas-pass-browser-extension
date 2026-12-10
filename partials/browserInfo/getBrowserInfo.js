// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getOSName from './getOSName';
import detectBrowser from './detectBrowser';
import { v4 as uuidv4 } from 'uuid';

/** 
* Function to get browser information including name, version, and OS.
* @return {Object} An object containing the browser name, version, and OS.
*/
const getBrowserInfo = () => {
  const randomID = uuidv4().substring(0, 4);
  const osName = getOSName();
  const { browserName, browserVersion } = detectBrowser();

  return {
    name: `${browserName} ${getMessage('background_get_browser_info_on')} ${osName} (${randomID})`,
    browserName,
    browserVersion
  };
};

export default getBrowserInfo;
