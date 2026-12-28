// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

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

describe('TwoFasError — the error table', () => {
  const SOURCE_FILE = /\.(js|jsx)$/;
  const SKIPPED_DIRECTORIES = new Set(['node_modules', '.output', '.wxt', 'testFiles', 'public', 'mobile-mock', '.git']);

  /**
  * Lists the source files of the project, tests left out.
  * @param {string} directory - The directory to read.
  * @return {string[]} The file paths.
  */
  const listSourceFiles = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return SKIPPED_DIRECTORIES.has(entry.name) || entry.name.endsWith('.xcodeproj') ? [] : listSourceFiles(path);
    }

    return SOURCE_FILE.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });

  it('defines every error the code throws: a missing one is reported as the unknown error', () => {
    const missing = [];

    listSourceFiles(cwd()).forEach(path => {
      const source = readFileSync(path, 'utf8');

      for (const [, table, key] of source.matchAll(/TwoFasError\.(errors|internalErrors)\.([A-Za-z0-9_]+)/g)) {
        if (!TwoFasError[table][key]) {
          missing.push(`${table}.${key} (${path.replace(cwd(), '')})`);
        }
      }
    });

    expect(missing).toEqual([]);
  });

  it('gives every error its own code', () => {
    const codes = [...Object.values(TwoFasError.errors), ...Object.values(TwoFasError.internalErrors)].map(error => error.code);
    const repeated = codes.filter((code, index) => codes.indexOf(code) !== index);

    expect(repeated).toEqual([]);
  });

  it.each(['encryptSifGetKey', 'encryptSifStorageGetKey', 'encryptSifImportKey', 'encryptSifEncrypt'])('reports %s with its own message and code', key => {
    const error = new TwoFasError(TwoFasError.internalErrors[key]);

    expect(error.message).toMatch(/^encryptSif: /);
    expect(error.code).toBe(TwoFasError.internalErrors[key].code);
    expect(error.code).not.toBe(new TwoFasError().code);
  });
});

