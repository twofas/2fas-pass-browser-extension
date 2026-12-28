// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const CUSTOM_ICON_PROXY_URL = 'https://custom-icon.2fas.com/?url=';

/**
* Function to get the address a custom item icon is loaded from. The image URL stored in the item is never requested
* directly: it goes, encoded as one parameter, through the icon proxy, so a foreign server does not learn when the
* extension is used.
* @param {*} customImageUrl - The custom image URL stored in the item.
* @return {string|null} The proxy URL, or null when the value is not an https URL.
*/
const getCustomIconUrl = customImageUrl => {
  if (typeof customImageUrl !== 'string') {
    return null;
  }

  const trimmedUrl = customImageUrl.trim();

  try {
    if (new URL(trimmedUrl).protocol !== 'https:') {
      return null;
    }
  } catch {
    return null;
  }

  return `${CUSTOM_ICON_PROXY_URL}${encodeURIComponent(trimmedUrl)}`;
};

export default getCustomIconUrl;
