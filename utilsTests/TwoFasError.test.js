// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';

/**
* Creates a TwoFasError while recording what its constructor hands to the Error constructor.
* Chromium builds the stack header from that argument, so an object there shows up as "[object Object]".
* @param {Object} errorObject - The error definition.
* @param {Object} params - The error parameters.
* @return {{ error: TwoFasError, superArgs: Array }} The created error and the arguments passed to Error.
*/
const createWithRecordedSuperArgs = (errorObject, params) => {
  const originalParent = Object.getPrototypeOf(TwoFasError);
  let superArgs = null;

  class RecordingError extends Error {
    constructor (...args) {
      super(...args);
      superArgs = args;
    }
  }

  Object.setPrototypeOf(TwoFasError, RecordingError);

  try {
    return { error: new TwoFasError(errorObject, params), superArgs };
  } finally {
    Object.setPrototypeOf(TwoFasError, originalParent);
  }
};

describe('TwoFasError', () => {
  it('passes its message, not the params object, to the Error constructor', () => {
    const { superArgs } = createWithRecordedSuperArgs(TwoFasError.internalErrors.websocketError, { event: new Event('error'), additional: { func: 'onError' } });

    expect(superArgs[0]).toBe(TwoFasError.internalErrors.websocketError.message);
  });

  it('keeps its public fields', () => {
    const event = new TypeError('boom');
    const error = new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event, additional: { func: 'test' } });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('TwoFasError');
    expect(error.message).toBe(TwoFasError.errors.generateEphemeralKeys.message);
    expect(error.code).toBe(2020);
    expect(error.event).toBe(event);
    expect(error.additional).toEqual({ func: 'test' });
    expect(error.stack).not.toContain('[object Object]');
  });

  it('falls back to the unknown error without arguments', () => {
    const error = new TwoFasError();

    expect(error.message).toBe(TwoFasError.errors.unknownError.message);
    expect(error.code).toBe(TwoFasError.errors.unknownError.code);
  });

  it('sends to the remote log by default', () => {
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys).apiLog).toBe(true);
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new TypeError('boom') }).apiLog).toBe(true);
  });

  it('keeps apiLog: false', () => {
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { apiLog: false }).apiLog).toBe(false);
  });

  it('logs to the console by default', () => {
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys).consoleLog).toBe(true);
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new TypeError('boom') }).consoleLog).toBe(true);
  });

  it('keeps consoleLog: false', () => {
    expect(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { consoleLog: false }).consoleLog).toBe(false);
  });
});
