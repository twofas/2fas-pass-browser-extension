// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { writeLogDirect } from '@/partials/logger/idb';

vi.mock('@/partials/logger/idb', () => ({
  writeLogDirect: vi.fn(async () => {})
}));

/**
* Returns the log entry written by the last CatchError call.
* @return {Object} The log entry passed to the log writer.
*/
const lastLogEntry = () => writeLogDirect.mock.calls.at(-1)[0];

/**
* Returns the value object sent to the remote log by the last CatchError call.
* @return {Object} The parsed value object.
*/
const lastRemoteValue = () => {
  const body = JSON.parse(globalThis.fetch.mock.calls.at(-1)[1].body);

  return JSON.parse(body.streams[0].values[0][1]);
};

/**
* Creates a DOM event that looks like one dispatched by a WebSocket.
* @param {Event} event - The event to attach the socket to.
* @return {Event} The same event with a WebSocket-like target.
*/
const fromSocket = event => {
  Object.defineProperty(event, 'target', {
    value: { url: 'wss://example.com/proxy/browser_extension/session-id', readyState: 3 }
  });

  return event;
};

describe('CatchError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(browser.runtime, 'getManifest').mockReturnValue({ version: '0.0.0' });
    vi.spyOn(storage, 'getItem').mockImplementation(async key => key === 'local:logging' ? true : null);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'trace').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs the original exception of a TwoFasError as the cause', async () => {
    const original = new DOMException('The operation failed for an operation-specific reason', 'OperationError');
    const error = new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: original });

    await CatchError(error);

    const entry = lastLogEntry();

    expect(entry.m).toBe('CatchError - TwoFasError');
    expect(entry.e.code).toBe(2020);
    expect(entry.e.cause).toMatchObject({
      name: 'OperationError',
      message: 'The operation failed for an operation-specific reason'
    });
  });

  it('logs the original exception when it is a plain Error', async () => {
    const error = new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new TypeError('storage is not available') });

    await CatchError(error);

    expect(lastLogEntry().e.cause).toMatchObject({ name: 'TypeError', message: 'storage is not available' });
  });

  it('keeps the native cause of a regular Error', async () => {
    const error = new Error('outer', { cause: new RangeError('inner') });

    await CatchError(error);

    expect(lastLogEntry().e.cause).toMatchObject({ name: 'RangeError', message: 'inner' });
  });

  it('logs an empty cause for a TwoFasError without an original exception', async () => {
    await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys));

    expect(lastLogEntry().e.cause).toBe('');
  });

  describe('remote log event', () => {
    it('describes an original exception by name, message and code', async () => {
      const original = new DOMException('The operation failed', 'OperationError');

      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: original }));

      expect(lastRemoteValue().event).toEqual({ name: 'OperationError', message: 'The operation failed', code: original.code });
    });

    it('describes a WebSocket error event without the socket URL', async () => {
      const error = new TwoFasError(TwoFasError.internalErrors.websocketError, { event: fromSocket(new Event('error')) });

      await CatchError(error);

      const value = lastRemoteValue();

      expect(value.event).toEqual({ type: 'error', readyState: 3 });
      expect(JSON.stringify(value)).not.toContain('session-id');
      expect(JSON.stringify(value)).not.toContain('[object');
    });

    it('describes a WebSocket close event with its code and reason', async () => {
      const closeEvent = fromSocket(new CloseEvent('close', { code: 1006, reason: 'gone', wasClean: false }));

      await CatchError(new TwoFasError(TwoFasError.internalErrors.websocketError, { event: closeEvent }));

      expect(lastRemoteValue().event).toEqual({ type: 'close', readyState: 3, code: 1006, reason: 'gone', wasClean: false });
    });

    it('sends only the action of an unknown server message', async () => {
      const json = { action: 'somethingNew', payload: { data: 'server-payload' } };

      await CatchError(new TwoFasError(TwoFasError.errors.unknownAction, { event: json }));

      const value = lastRemoteValue();

      expect(value.event).toEqual({ action: 'somethingNew' });
      expect(JSON.stringify(value)).not.toContain('server-payload');
      expect(JSON.stringify(lastLogEntry())).not.toContain('server-payload');
      expect(lastLogEntry().e.cause).toEqual({ action: 'somethingNew' });
    });

    it('sends no event for a TwoFasError created without one', async () => {
      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys));

      expect(lastRemoteValue().event).toBeNull();
    });
  });

  describe('apiLog', () => {
    it('sends a TwoFasError to the remote log by default', async () => {
      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys));

      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
      expect(lastRemoteValue().apiLog).toBe(true);
    });

    it('does not send a TwoFasError created with apiLog: false, but still logs it locally', async () => {
      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { apiLog: false }));

      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(lastLogEntry().e.code).toBe(2020);
    });

    it('sends other errors regardless of an apiLog property', async () => {
      const error = new Error('plain');
      error.apiLog = false;

      await CatchError(error);

      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('consoleLog', () => {
    it('prints a TwoFasError to the console by default', async () => {
      const original = new TypeError('boom');
      const error = new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: original });

      await CatchError(error);

      expect(console.error).toHaveBeenCalledWith(original);
      expect(console.trace).toHaveBeenCalledWith(error);
      expect(lastRemoteValue().consoleLog).toBe(true);
    });

    it('does not print a TwoFasError created with consoleLog: false, but still logs it', async () => {
      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { consoleLog: false }));

      expect(console.error).not.toHaveBeenCalled();
      expect(console.trace).not.toHaveBeenCalled();
      expect(lastLogEntry().e.code).toBe(2020);
      expect(lastRemoteValue().consoleLog).toBe(false);
    });

    it('prints other errors regardless of a consoleLog property', async () => {
      const error = new Error('plain');
      error.consoleLog = false;

      await CatchError(error);

      expect(console.trace).toHaveBeenCalledWith(error);
    });
  });

  describe('stored values in browser storage errors', () => {
    const storageMessage = 'Invalid call to browser.storage.local.set(). Failed to insert value [{"uuid":"stored-device-uuid"}] for key stored-key-name';

    it('does not log the value of a failed storage write thrown as a plain error', async () => {
      await CatchError(new Error(storageMessage));

      const remote = JSON.stringify(lastRemoteValue());
      const local = JSON.stringify(lastLogEntry());

      expect(remote).not.toContain('stored-device-uuid');
      expect(remote).not.toContain('stored-key-name');
      expect(local).not.toContain('stored-device-uuid');
      expect(local).not.toContain('stored-key-name');
      expect(lastLogEntry().e.message).toBe('Invalid call to browser.storage.local.set(). Failed to insert value [REDACTED]');
    });

    it('does not log the value of a failed storage write wrapped in a TwoFasError', async () => {
      await CatchError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new Error(storageMessage) }));

      const remote = JSON.stringify(lastRemoteValue());
      const local = JSON.stringify(lastLogEntry());

      expect(remote).not.toContain('stored-device-uuid');
      expect(local).not.toContain('stored-device-uuid');
      expect(lastLogEntry().e.cause.message).toBe('Invalid call to browser.storage.local.set(). Failed to insert value [REDACTED]');
    });

    it('does not log the value of a failed storage write passed as a native cause', async () => {
      await CatchError(new Error('outer', { cause: new Error(storageMessage) }));

      expect(JSON.stringify(lastRemoteValue())).not.toContain('stored-device-uuid');
      expect(JSON.stringify(lastLogEntry())).not.toContain('stored-device-uuid');
    });

    it('keeps other storage error messages readable', async () => {
      await CatchError(new Error('Invalid call to browser.storage.local.set(). Disk I/O error.'));

      expect(lastLogEntry().e.message).toBe('Invalid call to browser.storage.local.set(). Disk I/O error.');
    });
  });
});
