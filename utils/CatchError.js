// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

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
* This function is used to catch errors and log them to the API and/or console. It also allows for a callback function to be executed after the error is caught.
* @async
* @param {Error|SyntaxError|ReferenceError|TypeError|DataError|TwoFasError|Event} errObj - The error object to catch.
* @param {Function} callback - The callback function to execute after the error is caught.
* @return {void} No return value.
*/
const CatchError = async (errObj, callback = () => {}) => {
  const manifest = browser.runtime.getManifest();
  const browserInfo = await storage.getItem('local:browserInfo');
  const storageLogging = await storage.getItem('local:logging');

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

  if (errObj instanceof TwoFasError) {
    if (errObj.consoleLog) {
      console.error(errObj.event || errObj);
      console.trace(errObj);
    }
  } else {
    console.trace(errObj);
  }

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

  if (typeof callback === 'function') {
    try {
      callback(errObj);
    } catch {}
  }

  return errObj;
};

export default CatchError;
