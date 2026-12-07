// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, act } from '@testing-library/react';

const stableI18n = { getMessage: key => key, lang: 'en' };

vi.mock('@/partials/context/I18nContext', () => ({ useI18n: () => stableI18n }));
vi.mock('@/entrypoints/popup/components/NavigationButton', () => ({ default: () => null }));
vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn(), CatchError: vi.fn() }));
vi.mock('@/utils/showToast.js', () => ({ default: vi.fn(), showToast: vi.fn() }));
vi.mock('@/partials/logger/exportLogs', () => ({ exportLogsToFile: vi.fn() }));
vi.mock('@/partials/logger/idb', () => ({
  getLogStats: vi.fn(() => Promise.reject(new Error('NotFoundError'))),
  readAllLogs: vi.fn(() => Promise.reject(new Error('NotFoundError')))
}));

import { exportLogsToFile } from '@/partials/logger/exportLogs';
import showToast from '@/utils/showToast.js';
import SettingsLogs from './index.jsx';

/**
* Returns the export button.
* @return {HTMLButtonElement} Button.
*/
const getButton = () => screen.getByRole('button', { name: 'settings_logs_download_button' });

/**
* Creates a promise that the test resolves by hand.
* @return {{ promise: Promise, resolve: Function }} Deferred.
*/
const deferred = () => {
  let resolve;
  const promise = new Promise(res => {
    resolve = res;
  });

  return { promise, resolve };
};

beforeEach(() => {
  vi.mocked(exportLogsToFile).mockReset();
  vi.mocked(showToast).mockReset();
});

afterEach(() => {
  cleanup();
});

describe('SettingsLogs — export button', () => {
  it('is enabled right away, even when the log statistics cannot be read', async () => {
    render(<SettingsLogs />);

    const button = getButton();

    expect(button.disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is disabled only while the export runs', async () => {
    const pending = deferred();
    vi.mocked(exportLogsToFile).mockReturnValue(pending.promise);

    render(<SettingsLogs />);
    fireEvent.click(getButton());

    await waitFor(() => expect(getButton().disabled).toBe(true));
    expect(exportLogsToFile).toHaveBeenCalledTimes(1);

    fireEvent.click(getButton());
    expect(exportLogsToFile).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({ exported: true, entryCount: 3 });
    });

    expect(getButton().disabled).toBe(false);
    expect(showToast).toHaveBeenCalledWith('settings_logs_download_success', 'success');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the export error as text under the button and keeps the button enabled', async () => {
    vi.mocked(exportLogsToFile).mockRejectedValue(new Error('NotFoundError'));

    render(<SettingsLogs />);
    fireEvent.click(getButton());

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe('settings_logs_download_error');
    expect(getButton().disabled).toBe(false);
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows the empty-logs message as text under the button', async () => {
    vi.mocked(exportLogsToFile).mockResolvedValue({ exported: false, reason: 'empty' });

    render(<SettingsLogs />);
    fireEvent.click(getButton());

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe('settings_logs_empty_toast');
    expect(getButton().disabled).toBe(false);
  });

  it('clears a previous error when the next export succeeds', async () => {
    vi.mocked(exportLogsToFile)
      .mockRejectedValueOnce(new Error('UnknownError'))
      .mockResolvedValueOnce({ exported: true, entryCount: 1 });

    render(<SettingsLogs />);
    fireEvent.click(getButton());
    await screen.findByRole('alert');

    fireEvent.click(getButton());

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(showToast).toHaveBeenCalledWith('settings_logs_download_success', 'success');
  });
});
