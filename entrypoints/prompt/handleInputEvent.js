// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isVisible from '@/partials/functions/isVisible';
import isElementInArray from '@/partials/functions/isElementInArray';
import generateNonce from '@/partials/functions/generateNonce';
import getPasswordInputs from '@/partials/inputFunctions/getPasswordInputs';
import getUsernameInputs from '@/partials/inputFunctions/getUsernameInputs';
import setUsernameSkips from '@/partials/inputFunctions/setUsernameSkips';
import generateInputId from './generateInputId';
import getPromptInputType from './getPromptInputType';
import { refreshLocalKey, waitForLocalKeyRefresh } from './ensureLocalKey';
import { isHiddenPasswordValue, isProbablyNotUsername } from './credentialValueRules';
import getShadowRoots from '../../entrypoints/content/functions/autofillFunctions/getShadowRoots';
import withoutMaskedPasswordBoxes from './withoutMaskedPasswordBoxes';

let untaggedInputCounter = 0;
const untaggedInputKeys = new WeakMap();

/**
* Returns a stable debounce key for an input element. Tagged inputs key by their
* twofas-pass-id; untagged inputs (e.g. dynamically added before they receive an id)
* key by a per-element token kept in a WeakMap, so repeated events on the same element
* reuse the same key and the debounce timer can be cleared correctly.
* @param {HTMLInputElement} input - The input element.
* @return {string} The stable identifier used as the timers key.
*/
const getInputIdentifier = input => {
  const taggedId = input?.getAttribute?.('twofas-pass-id');

  if (taggedId) {
    return taggedId;
  }

  let stableKey = untaggedInputKeys.get(input);

  if (!stableKey) {
    untaggedInputCounter += 1;
    stableKey = `twofas-pass-untagged-${untaggedInputCounter}`;
    untaggedInputKeys.set(input, stableKey);
  }

  return stableKey;
};

/**
* Function to handle input events.
* @async
* @param {Event} e - The input event.
* @param {HTMLInputElement[]} allInputs - The array of all input elements.
* @param {Object} localKey - The local key object.
* @param {Object} timers - An object containing timers to be cleared.
* @param {Object} ignore - A flag to indicate whether to ignore the prompt.
* @param {boolean} encrypted - Flag indicating if the input should be encrypted.
* @param {Object} latestValues - Latest known values per input ID for flush fallback.
* @param {Object} beaconPayloads - Pre-encrypted payloads for beacon flush.
* @return {Promise<void>}
*/
const handleInputEvent = async (e, allInputs, localKey, timers, ignore, encrypted, latestValues, beaconPayloads) => {
  if (ignore?.value || !window?.location?.origin || window?.location?.origin.length <= 0) {
    return; // Ignore the event
  }

  // Capture the real event target synchronously, BEFORE any await. Input events are
  // composed, so composedPath()[0] reveals the field even when an open shadow root
  // retargets e.target to the host element. composedPath() is only populated while the
  // event is dispatching and returns [] once a handler awaits (e.g. the lazy key import
  // below, hit on the first keystroke of a page session) — so it must be read here, not
  // after the awaits. Fall back to e.target + the shadow heuristic only when composedPath
  // is unavailable/empty (e.g. closed shadow roots that hide their internals).
  const path = typeof e?.composedPath === 'function' ? e.composedPath() : null;
  let input = (path && path[0]) || e?.target;

  if (!localKey?.data && crypto?.subtle) {
    let localKeyResponse = null;

    try {
      localKeyResponse = await browser.runtime.sendMessage({
        action: REQUEST_ACTIONS.GET_LOCAL_KEY,
        target: REQUEST_TARGETS.BACKGROUND
      });
    } catch {}

    if (localKeyResponse?.status === 'ok' && localKeyResponse?.data && localKeyResponse.data.length > 0) {
      try {
        localKey.data = await crypto.subtle.importKey('raw', Base64ToArrayBuffer(localKeyResponse.data), { name: 'AES-GCM' }, false, ['encrypt'] );
        localKey.keyId = localKeyResponse.keyId || null;
      } catch {
        await CatchError(new TwoFasError(TwoFasError.internalErrors.handleInputEventKeyImportError, { additional: { func: 'handleInputEvent', event: e } }));

        if (encrypted) {
          return;
        }
      }
    } else if (encrypted) {
      return;
    }
  }

  if (input?.tagName && input.tagName.toLowerCase() !== 'input') {
    const shadowRoots = getShadowRoots(input);
    const shadowInputs = shadowRoots.flatMap(root => Array.from(root.querySelectorAll('input')));

    if (shadowInputs.length > 0) {
      input = shadowInputs[0];
    }
  }

  const skip = input?.getAttribute?.('twofas-pass-skip');
  
  if (!input || !isVisible(input) || skip === 'true') {
    return;
  }

  // Create stable identifier for this input element (works before twofas-pass-id is assigned)
  const inputIdentifier = getInputIdentifier(input);

  // Clear existing timer for this specific input
  if (timers[inputIdentifier]) {
    clearTimeout(timers[inputIdentifier]);
  }

  // Set new timer for this specific input
  /**
  * Captures the input value and sends it to the background. A value refused as encrypted with a local key rotated
  * out by a lock (staleKey) is captured again, once, with the current key.
  * @param {boolean} [retried=false] - Whether this is the resend after a staleKey answer.
  * @return {Promise<void>}
  */
  const captureInput = async (retried = false) => {
    const inputId = input?.getAttribute?.('twofas-pass-id');

    if (!inputId && !isElementInArray(input, allInputs)) {
      const documentShadowRoots = getShadowRoots();
      const passwordInputs = withoutMaskedPasswordBoxes(getPasswordInputs(documentShadowRoots, { includeRevealed: true }), documentShadowRoots);
      const passwordForms = passwordInputs
        .map(input => input.closest('form'))
        .filter(Boolean);
      const usernameInputs = getUsernameInputs(passwordForms, documentShadowRoots);
      setUsernameSkips(passwordInputs, usernameInputs, false, passwordForms);

      const allInputsNew = passwordInputs.concat(usernameInputs);

      if (isElementInArray(input, allInputsNew)) {
        const inputId = generateInputId();
        // FUTURE - Check if the ID is unique
        input.setAttribute('twofas-pass-id', inputId);
      } else {
        input.setAttribute('twofas-pass-skip', 'true');
        delete timers[inputIdentifier]; // Clean up timer reference
        return;
      }
    }

    const type = getPromptInputType(input);

    if (type === 'password' && withoutMaskedPasswordBoxes([input]).length === 0) {
      input.setAttribute('twofas-pass-skip', 'true');
      delete timers[inputIdentifier];
      return;
    }

    if (type === 'password' && isHiddenPasswordValue(input.value)) {
      delete timers[inputIdentifier];
      return;
    }

    await waitForLocalKeyRefresh(localKey);

    const capturedValue = type === 'username' && isProbablyNotUsername(input.value) ? '' : input.value;
    const encryptValue = encrypted && capturedValue.length > 0;

    const data = {
      id: input.getAttribute('twofas-pass-id'),
      type,
      url: window?.location?.origin,
      timestamp: Date.now(),
      encrypted: encryptValue
    };

    if (encryptValue) {
      let nonce, value;

      try {
        nonce = await generateNonce('arraybuffer');
      } catch (e) {
        await CatchError(new TwoFasError(TwoFasError.internalErrors.handleInputEventNonceError, { additional: { func: 'handleInputEvent', event: e } }));
        return;
      }

      try {
        value = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: nonce.ArrayBuffer },
          localKey.data,
          StringToArrayBuffer(capturedValue)
        );
      } catch (e) {
        await CatchError(new TwoFasError(TwoFasError.internalErrors.handleInputEventEncryptError, { additional: { func: 'handleInputEvent', event: e } }));
        return;
      }

      const encryptedValue = EncryptBytes(nonce.ArrayBuffer, value);
      const encryptedValueB64 = ArrayBufferToBase64(encryptedValue);

      data.value = encryptedValueB64;
      data.keyId = localKey.keyId || null;
    } else {
      data.value = capturedValue;
    }

    if (latestValues) {
      latestValues[data.id] = { ...data, sent: false };
    }

    if (beaconPayloads && localKey?.data) {
      if (encryptValue || capturedValue.length === 0) {
        beaconPayloads[data.id] = { ...data, sent: false };
      } else {
        try {
          const beaconNonce = await generateNonce('arraybuffer');
          const beaconEncValue = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: beaconNonce.ArrayBuffer },
            localKey.data,
            StringToArrayBuffer(capturedValue)
          );
          const beaconEncBytes = EncryptBytes(beaconNonce.ArrayBuffer, beaconEncValue);

          beaconPayloads[data.id] = {
            ...data,
            value: ArrayBufferToBase64(beaconEncBytes),
            encrypted: true,
            keyId: localKey.keyId || null,
            sent: false
          };
        } catch {}
      }
    }

    // Clean up timer reference after processing
    delete timers[inputIdentifier];

    try {
      const response = await browser.runtime.sendMessage({
        action: REQUEST_ACTIONS.PROMPT_INPUT,
        data,
        target: REQUEST_TARGETS.BACKGROUND_PROMPT
      });

      if (response?.message === 'staleKey') {
        if (!retried) {
          await refreshLocalKey(localKey);

          if (localKey?.data) {
            await captureInput(true);
          }
        }

        return;
      }

      // A plaintext capture is never refused, so a key rotated by a lock shows only in the key id the background
      // reports; refresh it, or every later beacon payload would be encrypted with the old key.
      if (response?.keyId && localKey?.keyId && response.keyId !== localKey.keyId) {
        await refreshLocalKey(localKey);
      }

      // Value delivered to the background — drop the cached copy so the
      // flush/beacon fallbacks (which only read sent === false entries) stay
      // bounded and no plaintext value lingers in memory for the page lifetime.
      if (latestValues) {
        delete latestValues[data.id];
      }

      if (beaconPayloads) {
        delete beaconPayloads[data.id];
      }
    } catch {}
  };

  timers[inputIdentifier] = setTimeout(() => captureInput(), config.handleInputEventDebounce || 100);
};

export default handleInputEvent;
