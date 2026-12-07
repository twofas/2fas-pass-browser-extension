// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { createElement } from 'react';

const { stableGetMessage } = vi.hoisted(() => ({ stableGetMessage: key => key }));

vi.mock('@/partials/context/I18nContext', () => ({ useI18n: () => ({ getMessage: stableGetMessage }) }));
vi.mock('@/assets/popup-window/info.svg?react', () => ({ default: () => null }));
vi.mock('./default.jsx', () => ({ default: () => null }));
vi.mock('./safari.jsx', () => ({ default: () => null }));

import PushNotification from './index.jsx';

describe('PushNotification', () => {
  afterEach(() => {
    cleanup();
  });

  it('asks to approve the request in the app when the push message was sent', () => {
    render(createElement(PushNotification, {}));

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('fetch_push_header');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('fetch_push_subheader');
  });

  it('asks to open the app, without an error, when the push message was not delivered', () => {
    render(createElement(PushNotification, { openAppRequired: true }));

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('fetch_push_open_app_header');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('fetch_push_open_app_subheader');
  });
});
