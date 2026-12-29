// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { writeLogDirect } from '@/partials/logger/idb';
import { writeLogViaMessage } from '@/partials/logger/contentLogger';
import { sanitizeMeta } from '@/partials/logger/sanitize';
import detectContextName from '@/partials/logger/detectContextName';
import { LOGGER_CONSTANTS } from './LOGGER_CONSTANTS';

const detectAppVersion = () => {
  try {
    return browser.runtime.getManifest()?.version || null;
  } catch {
    return null;
  }
};

const CTX_NAME = detectContextName();
const CTX_ID = LOGGER_CONSTANTS.CONTEXT_IDS[CTX_NAME] ?? LOGGER_CONSTANTS.CONTEXT_IDS.background;
const APP_VERSION = detectAppVersion();
const isContentCtx = CTX_NAME === 'content';

const writer = isContentCtx ? writeLogViaMessage : writeLogDirect;
const ALLOWED_CATEGORIES = new Set(Object.values(LOGGER_CONSTANTS.CATEGORIES));
const DEFAULT_CATEGORY = LOGGER_CONSTANTS.CATEGORIES.SYSTEM;

const makeLogger = level => (cat, msg, meta) => {
  try {
    const safeCat = ALLOWED_CATEGORIES.has(cat) ? cat : DEFAULT_CATEGORY;
    const entry = {
      t: Date.now(),
      v: APP_VERSION,
      l: level,
      c: safeCat,
      x: CTX_ID,
      m: typeof msg === 'string' ? msg : String(msg ?? ''),
      e: sanitizeMeta(meta)
    };

    const result = writer(entry);

    if (result && typeof result.catch === 'function') {
      result.catch(() => {});
    }
  } catch {}
};

export const logger = Object.freeze({
  debug: makeLogger(LOGGER_CONSTANTS.LEVELS.DEBUG),
  info: makeLogger(LOGGER_CONSTANTS.LEVELS.INFO),
  warn: makeLogger(LOGGER_CONSTANTS.LEVELS.WARN),
  error: makeLogger(LOGGER_CONSTANTS.LEVELS.ERROR)
});

export default logger;
