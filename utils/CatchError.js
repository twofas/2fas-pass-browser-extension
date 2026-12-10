// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import detectBrowser from '@/partials/browserInfo/detectBrowser';

const STORED_VALUE_IN_MESSAGE = /Failed to insert value[\s\S]*/g;

/**
* Removes stored data from an error text. Safari reports a failed storage write as
* "Failed to insert value <value> for key <key>", which would put the stored value in the logs.
* @param {*} text - The error message, string form or stack.
* @return {*} The text without the value and key, or the input unchanged when it is not a string.
*/
const redactStoredValue = text => {
  if (typeof text !== 'string') {
    return text;
  }

  return text.replace(STORED_VALUE_IN_MESSAGE, 'Failed to insert value [REDACTED]');
};

/**
* Describes the original event of a TwoFasError with fields that are readable and safe to log.
* An exception keeps its name, message and code; a DOM event its type and socket state (never the socket URL,
* which carries the session ID); a server message only its action.
* @param {*} event - The value passed to TwoFasError as `event`.
* @return {Object|string|null} The description, or null when there is no event.
*/
const describeEvent = event => {
  if (event === null || event === undefined) {
    return null;
  }

  if (event instanceof Error) {
    return { name: event.name || 'Error', message: redactStoredValue(event.message || ''), code: event.code ?? '' };
  }

  if (typeof Event !== 'undefined' && event instanceof Event) {
    const description = { type: event.type || '', readyState: event.target?.readyState ?? null };

    if (typeof event.wasClean === 'boolean') {
      description.code = event.code;
      description.reason = event.reason;
      description.wasClean = event.wasClean;
    }

    return description;
  }

  if (typeof event === 'object') {
    return { action: typeof event.action === 'string' ? event.action.slice(0, 64) : null };
  }

  return redactStoredValue(String(event));
};

/**
* Checks whether the extension context of the current script is still alive. A content script
* outlives its context when the extension is updated, reloaded or disabled while the page stays
* open: every extension API then fails, so nothing can be read or logged from it.
* @return {boolean} True when the extension APIs can be used.
*/
const isExtensionContextValid = () => {
  try {
    return Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
};

/**
* Prints the caught error to the console; a TwoFasError only when its `consoleLog` flag allows it.
* @param {*} errObj - The caught value.
* @return {void}
*/
const printToConsole = errObj => {
  if (errObj instanceof TwoFasError) {
    if (errObj.consoleLog) {
      console.error(errObj.event || errObj);
      console.trace(errObj);
    }
  } else {
    console.trace(errObj);
  }
};

/**
* Runs the callback passed to CatchError; an error thrown by it is ignored.
* @param {Function} callback - The callback.
* @param {*} errObj - The caught value.
* @return {void}
*/
const runCallback = (callback, errObj) => {
  if (typeof callback === 'function') {
    try {
      callback(errObj);
    } catch {}
  }
};

/**
* Reads the extension manifest without ever throwing: the call fails in a content script
* whose extension context has been invalidated (extension updated, reloaded or disabled).
* @return {Object|null} The manifest, or null when it cannot be read.
*/
const readManifest = () => {
  try {
    return browser.runtime.getManifest();
  } catch {
    return null;
  }
};

/**
* Reads a value from the extension storage without ever throwing: an error handler must
* keep working when the storage itself is what failed.
* @async
* @param {string} key - The storage key.
* @return {Promise<*>} The stored value, or null when it is missing or cannot be read.
*/
const readStorage = async key => {
  try {
    return await storage.getItem(key);
  } catch {
    return null;
  }
};

/**
* Returns the browser name and version for the log labels. The stored values are used when present;
* missing ones are detected from the user agent of the current context.
* @param {Object|null} storedBrowserInfo - The value of `local:browserInfo`, if any.
* @return {{ browserName: string|null, browserVersion: string|null }} The name and version, null when unknown.
*/
const resolveBrowserInfo = storedBrowserInfo => {
  let browserName = storedBrowserInfo?.browserName || null;
  let browserVersion = storedBrowserInfo?.browserVersion || null;

  if (browserName && browserVersion) {
    return { browserName, browserVersion };
  }

  try {
    const detected = detectBrowser();

    if (detected.browserName !== 'unknown') {
      browserName = browserName || detected.browserName;
      browserVersion = browserVersion || detected.browserVersion;
    }
  } catch {}

  return { browserName, browserVersion };
};

/** 
* This function is used to catch errors and log them to the API and/or console. It also allows for a callback function to be executed after the error is caught.
* @async
* @param {Error|SyntaxError|ReferenceError|TypeError|DataError|TwoFasError|Event} errObj - The error object to catch.
* @param {Function} callback - The callback function to execute after the error is caught.
* @return {void} No return value.
*/
const CatchError = async (errObj, callback = () => {}) => {
  if (!isExtensionContextValid()) {
    printToConsole(errObj);
    runCallback(callback, errObj);

    return errObj;
  }

  const manifest = readManifest();
  const browserInfo = resolveBrowserInfo(await readStorage('local:browserInfo'));
  const storageLogging = await readStorage('local:logging');

  const logObj = {
    streams: [
      {
        stream: {
          app: '2fas-pass-browser-extension',
          platform: 'browser',
          scheme: config?.scheme || 'UnknownScheme',
          origin: `browserExt-${browserInfo?.browserName?.toLowerCase() || 'UnknownOrigin'}`,
          originVersion: manifest?.version || 'UnknownVersion',
          browserName: browserInfo?.browserName || 'UnknownBrowserName',
          browserVersion: browserInfo?.browserVersion || 'UnknownBrowserVersion'
        },
        values: []
      }
    ],
  };

  const valueObj = {};

  switch (true) {
    case errObj instanceof Event: {
      valueObj.name = 'EventError';
      valueObj.error = errObj?.error || '';
      valueObj.filename = errObj?.filename || '';
      valueObj.currentTargetURL = errObj?.currentTarget?.url || '';
      valueObj.path = errObj?.path || [];
      valueObj.type = errObj?.type || '';
      valueObj.stringify = redactStoredValue(JSON.stringify(errObj));

      break;
    }

    case errObj instanceof TwoFasError: {
      valueObj.name = errObj?.name || 'TwoFasError';
      valueObj.message = redactStoredValue(errObj?.message || '');
      valueObj.stack = redactStoredValue(JSON.stringify(errObj?.stack) || errObj?.stack || '');
      valueObj.timestamp = errObj?.timestamp || '';
      valueObj.code = errObj?.code || '';
      valueObj.apiLog = errObj?.apiLog ?? true;
      valueObj.consoleLog = errObj?.consoleLog ?? true;
      valueObj.event = describeEvent(errObj?.event);
      valueObj.additional = errObj?.additional || {};
      valueObj.stringify = redactStoredValue(JSON.stringify({ ...errObj, event: valueObj.event }));

      break;
    }

    case errObj instanceof Error:
    case errObj instanceof SyntaxError:
    case errObj instanceof ReferenceError:
    case errObj instanceof TypeError: {
      valueObj.name = errObj?.name || 'Error';
      valueObj.message = redactStoredValue(errObj?.message || '');
      valueObj.stack = redactStoredValue(JSON.stringify(errObj?.stack) || errObj?.stack || '');
      valueObj.toString = redactStoredValue(errObj?.toString() || '');
      valueObj.cause = describeEvent(errObj?.cause) || '';
      valueObj.code = errObj?.code || '';
      valueObj.stringify = redactStoredValue(JSON.stringify(errObj));

      break;
    }

    default: {
      valueObj.name = errObj?.name || 'UnknownError';
      valueObj.message = redactStoredValue(errObj?.message || '');
      valueObj.stack = redactStoredValue(JSON.stringify(errObj?.stack) || errObj?.stack || '');
      valueObj.toString = redactStoredValue(errObj?.toString() || '');
      valueObj.cause = describeEvent(errObj?.cause) || '';
      valueObj.code = errObj?.code || '';
      valueObj.stringify = redactStoredValue(JSON.stringify(errObj));
      valueObj.additional = errObj?.additional || {};

      break;
    }
  }

  printToConsole(errObj);

  try {
    logger.error(LOGGER_CONSTANTS.CATEGORIES.ERROR, `CatchError - ${valueObj.name || 'UnknownError'}`, {
      message: valueObj.message,
      code: valueObj.code,
      cause: valueObj.cause || valueObj.event || '',
      type: valueObj.type
    });
  } catch {}

  logObj.streams[0].values.push([(Date.now() * 1000000).toString(), JSON.stringify(valueObj)]);

  const apiLogDisabled = errObj instanceof TwoFasError && errObj.apiLog === false;

  if (!apiLogDisabled && (storageLogging || import.meta.env.DEV)) {
    try {
      await fetch(import.meta.env.VITE_API_LOG_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${import.meta.env.VITE_API_LOG_TOKEN}`
        },
        body: JSON.stringify(logObj)
      });  
    } catch {}
  }

  runCallback(callback, errObj);

  return errObj;
};

export default CatchError;
