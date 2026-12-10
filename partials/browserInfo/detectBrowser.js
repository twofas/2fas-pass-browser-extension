// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isBrave from './isBrave';
import getBrowserVersion from './getBrowserVersion';

/**
* Detects the browser name and version from a user agent string. It reads nothing from the
* extension storage, so it also works when the storage is unavailable.
* @param {string} [userAgent] - The user agent string; defaults to the one of the current context.
* @return {{ browserName: string, browserVersion: string }} The browser name ('unknown' when not recognized) and version ('0.0.0.0' when not found).
*/
const detectBrowser = (userAgent = navigator.userAgent) => {
  let browserName = 'unknown';

  const nameRegex = {
    UCBrowser: /ucbrowser/i,
    Edge: /edg/i,
    Vivaldi: /vivaldi/i,
    Chromium: /chromium/i,
    Firefox: /firefox|fxios/i,
    Seamonkey: /seamonkey/i,
    Chrome: /chrome|crios/i,
    NotChrome: /opr|opera|chromium|edg|ucbrowser/i,
    Safari: /safari/i,
    NotSafari: /chromium|edg|ucbrowser|chrome|crios|opr|opera|fxios|firefox/i,
    Opera: /opr|opera/i
  };

  const versionRegex = {
    UCBrowser: /(ucbrowser)\/([\d.]+)/i,
    Edge: /(edge|edga|edgios|edg)\/([\d.]+)/i,
    Chromium: /(chromium)\/([\d.]+)/i,
    Firefox: /(firefox|fxios)\/([\d.]+)/i,
    Chrome: /(chrome|crios)\/([\d.]+)/i,
    Brave: /(chrome|crios)\/([\d.]+)/i,
    Safari: /(version)\/([\d.]+) safari/i,
    Opera: /(opera|opr)\/([\d.]+)/i,
    Vivaldi: /(vivaldi)\/([\d.]+)/i
  };

  // Detect browser name
  if (nameRegex.UCBrowser.test(userAgent)) {
    browserName = 'UCBrowser';
  } else if (nameRegex.Edge.test(userAgent)) {
    browserName = 'Edge';
  } else if (nameRegex.Vivaldi.test(userAgent)) {
    browserName = 'Vivaldi';
  } else if (nameRegex.Chromium.test(userAgent)) {
    browserName = 'Chromium';
  } else if (nameRegex.Firefox.test(userAgent) && !nameRegex.Seamonkey.test(userAgent)) {
    browserName = 'Firefox';
  } else if (nameRegex.Chrome.test(userAgent) && !nameRegex.NotChrome.test(userAgent)) {
    if (isBrave()) {
      browserName = 'Brave';
    } else {
      browserName = 'Chrome';
    }
  } else if (nameRegex.Safari.test(userAgent) && !nameRegex.NotSafari.test(userAgent)) {
    browserName = 'Safari';
  } else if (nameRegex.Opera.test(userAgent)) {
    browserName = 'Opera';
  }

  return {
    browserName,
    browserVersion: getBrowserVersion(userAgent, versionRegex[browserName])
  };
};

export default detectBrowser;
