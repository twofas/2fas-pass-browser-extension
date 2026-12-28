// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router';
import { PULL_REQUEST_TYPES } from '@/constants';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));

import FetchExternal from './index';
import { storePendingFetchRequest } from '@/partials/functions/pendingFetchRequest';

let reached;

/**
* Records the location the router ended on.
* @return {null} Renders nothing.
*/
const LocationProbe = () => {
  const location = useLocation();

  reached = { pathname: location.pathname, state: location.state };

  return null;
};

/**
* Opens the external fetch route with the given route parameter.
* @param {string} param - The raw value after /fetch/.
* @return {Object} The location the router ended on.
*/
const open = param => {
  reached = null;

  render(createElement(
    MemoryRouter,
    { initialEntries: [`/fetch/${param}`] },
    createElement(
      Routes,
      null,
      createElement(Route, { path: '/fetch/:data', element: createElement(FetchExternal) }),
      createElement(Route, { path: '*', element: createElement(LocationProbe) })
    )
  ));

  return reached;
};

const encode = value => encodeURIComponent(JSON.stringify(value));

afterEach(() => {
  cleanup();
});

describe('FetchExternal', () => {
  it('passes a request built by the background to the fetch view', () => {
    const request = { action: PULL_REQUEST_TYPES.SIF_REQUEST, from: 'contextMenu', data: { deviceId: 'd', vaultId: 'v', itemId: 'i', contentType: 'login' } };

    expect(open(encode(request))).toEqual({
      pathname: '/fetch',
      state: { action: request.action, from: request.from, data: request.data, originalData: undefined, model: undefined, deviceId: undefined }
    });
  });

  it('keeps a password with HTML-looking characters exactly', () => {
    const data = { contentType: 'login', content: { s_password: { value: 'aB3>x<y&"%\'', action: 'set' } } };

    expect(open(encode({ action: PULL_REQUEST_TYPES.ADD_DATA, from: 'savePrompt', data, deviceId: 'd' })).state.data).toEqual(data);
  });

  it.each([
    ['an unknown action', encode({ action: 'wipeEverything', from: 'contextMenu', data: {} })],
    ['the internal completion action', encode({ action: PULL_REQUEST_TYPES.COMPLETED, from: 'contextMenu', data: {} })],
    ['a missing action', encode({ from: 'contextMenu', data: {} })],
    ['data that is not an object', encode({ action: PULL_REQUEST_TYPES.DELETE_DATA, from: 'details', data: 'x' })],
    ['a JSON value that is not an object', encode([1, 2])],
    ['text that is not JSON', 'not-json']
  ])('goes to the main view for %s', (_, param) => {
    expect(open(param)).toEqual({ pathname: '/', state: null });
  });

  it('reads a request with secrets from session storage by its reference, once', async () => {
    const data = { contentType: 'login', content: { s_password: { value: 'aB3>x<y&"%\'', action: 'set' } } };
    const reference = await storePendingFetchRequest({ action: PULL_REQUEST_TYPES.ADD_DATA, from: 'savePrompt', data, deviceId: 'd' });

    open(reference);

    await waitFor(() => expect(reached).not.toBeNull());

    expect(reached).toEqual({
      pathname: '/fetch',
      state: { action: PULL_REQUEST_TYPES.ADD_DATA, from: 'savePrompt', data, originalData: undefined, model: undefined, deviceId: 'd' }
    });
    expect(await storage.getItem('session:pendingFetchRequest')).toBeNull();
  });

  it('goes to the main view for a reference with no stored request', async () => {
    open('ref-00000000-0000-4000-8000-000000000000');

    await waitFor(() => expect(reached).not.toBeNull());

    expect(reached).toEqual({ pathname: '/', state: null });
  });

  it('goes to the main view when the stored request has an unknown action', async () => {
    const reference = await storePendingFetchRequest({ action: 'wipeEverything', from: 'savePrompt', data: {} });

    open(reference);

    await waitFor(() => expect(reached).not.toBeNull());

    expect(reached).toEqual({ pathname: '/', state: null });
  });
});
