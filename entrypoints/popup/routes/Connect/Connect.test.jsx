// @vitest-environment jsdom

// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { createElement } from 'react';

const sendCommand = vi.fn(async () => ({ status: 'ok', state: { active: false } }));
const getMessage = key => key;
const popupState = { data: { connectSliderIndex: 0 }, setData: vi.fn() };

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/partials/context/I18nContext', () => ({ useI18n: () => ({ getMessage }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuthActions: () => ({ login: vi.fn() }) }));
vi.mock('@/hooks/useBackgroundWS.jsx', () => {
  const useBackgroundWS = () => ({ wsState: null, sendCommand });

  return { default: useBackgroundWS, useBackgroundWS };
});
vi.mock('@/hooks/useWsLiveness.jsx', () => {
  const useWsLiveness = () => {};

  return { default: useWsLiveness, useWsLiveness };
});
vi.mock('../../store/popupState/usePopupState', () => ({ default: () => popupState }));
vi.mock('../../components/NavigationButton', () => ({ default: () => createElement('div') }));
vi.mock('../Fetch/components/PushNotification', () => ({ default: () => createElement('div') }));
vi.mock('@splidejs/react-splide/css/core', () => ({}));
vi.mock('@splidejs/react-splide', () => ({
  Splide: ({ children }) => createElement('div', null, children),
  SplideSlide: ({ children }) => createElement('div', null, children),
  SplideTrack: ({ children }) => createElement('div', null, children)
}));
vi.mock('@/assets/connect.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/connect-device-plus.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/info.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/device-qr.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/chevron2.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('./components/DeviceIcon', () => ({ default: () => createElement('svg') }));
vi.mock('./components/DevicesPagination', () => ({ default: () => createElement('div') }));

import Connect from './index.jsx';

const READY_DEVICE = { id: 'd1', name: 'Pixel 8', platform: 'android', scheme: 2, sessionId: 'AAECAw==', updatedAt: 1 };
const STORAGE_ERROR = 'Invalid call to browser.storage.local.get(). Failed to open extension storage database because of an invalid schema version.';

/**
* Renders the Connect route and waits for its first device list load.
* @return {Promise<void>} Resolves when the route has rendered.
*/
const renderConnect = async () => {
  await act(async () => {
    render(createElement(Connect, {}));
  });
};

describe('Connect — the saved device list cannot be read', () => {
  let getItem;

  beforeEach(() => {
    vi.clearAllMocks();
    getItem = vi.spyOn(storage, 'getItem');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the storage notice instead of the new-device screen', async () => {
    getItem.mockRejectedValue(new Error(STORAGE_ERROR));

    await renderConnect();

    await waitFor(() => expect(screen.getByText('connect_storage_unavailable_header')).toBeTruthy());
    expect(screen.getByText('connect_storage_unavailable_description')).toBeTruthy();
    expect(screen.queryByText('connect_device_new_header')).toBeNull();
    expect(CatchError).toHaveBeenCalledTimes(1);
  });

  it('shows the new-device screen when the list is read and empty', async () => {
    getItem.mockResolvedValue([]);

    await renderConnect();

    await waitFor(() => expect(screen.getByText('connect_device_new_header')).toBeTruthy());
    expect(screen.queryByText('connect_storage_unavailable_header')).toBeNull();
  });

  it('reads the list again on retry and leaves the notice when it works', async () => {
    getItem.mockRejectedValueOnce(new Error(STORAGE_ERROR));
    getItem.mockResolvedValue([READY_DEVICE]);

    await renderConnect();
    await waitFor(() => expect(screen.getByText('connect_storage_unavailable_header')).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByText('try_again'));
    });

    await waitFor(() => expect(screen.queryByText('connect_storage_unavailable_header')).toBeNull());
    expect(screen.getAllByText('Pixel 8').length).toBeGreaterThan(0);
  });

  it('keeps the notice when the retry fails again', async () => {
    getItem.mockRejectedValue(new Error(STORAGE_ERROR));

    await renderConnect();
    await waitFor(() => expect(screen.getByText('connect_storage_unavailable_header')).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByText('try_again'));
    });

    expect(screen.getByText('connect_storage_unavailable_header')).toBeTruthy();
    expect(screen.queryByText('connect_device_new_header')).toBeNull();
  });
});
