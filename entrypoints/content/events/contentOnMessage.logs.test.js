// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AUTOFILL_RESULT_CODES } from '@/constants';

const h = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }));

vi.mock('@/utils/logger', () => {
  const logger = { info: (...args) => h.info(...args), debug: vi.fn(), warn: vi.fn(), error: (...args) => h.error(...args) };

  return { logger, default: logger };
});

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn(), CatchError: vi.fn() }));
vi.mock('../functions/checkAutofillInputs', () => ({ default: vi.fn(() => ({})) }));
vi.mock('../functions/checkAutofillInputsCard', () => ({ default: vi.fn(() => ({})) }));
vi.mock('../functions/checkIframePermission', () => ({ default: vi.fn(() => Promise.resolve({ needsPermission: false, frameInfo: {} })) }));
vi.mock('../functions/autofill', () => ({ default: vi.fn() }));
vi.mock('../functions/autofillCard', () => ({ default: vi.fn() }));
vi.mock('../functions/notification', () => ({ default: vi.fn(() => ({ status: 'ok' })) }));
vi.mock('../functions/matchingLogins', () => ({ default: vi.fn() }));
vi.mock('../functions/savePrompt', () => ({ default: vi.fn(), dismissAllSavePrompts: vi.fn() }));
vi.mock('../functions/refreshTheme', () => ({ default: vi.fn() }));
vi.mock('../functions/refreshLang', () => ({ default: vi.fn() }));
vi.mock('../functions/crossDomainDialog', () => ({ default: vi.fn() }));
vi.mock('../functions/e2eReadAutofillValues', () => ({ default: vi.fn(() => ({})) }));

import contentOnMessage from './contentOnMessage';
import autofill from '../functions/autofill';
import autofillCard from '../functions/autofillCard';

/**
* Dispatches a message to the content script handler and waits for its response.
* @param {string} action - The request action.
* @param {boolean} isTopFrame - Whether the handler runs in the top frame.
* @return {Promise<Object>} The response passed to sendResponse.
*/
const dispatch = (action, isTopFrame) => new Promise(resolve => {
  contentOnMessage({ action, target: REQUEST_TARGETS.CONTENT }, {}, resolve, isTopFrame, null, true);
});

describe('contentOnMessage autofill logs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs why a login autofill failed and in which frame', async () => {
    autofill.mockResolvedValue({ status: 'error', code: AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED, message: 'x' });

    await dispatch(REQUEST_ACTIONS.AUTOFILL, false);

    expect(h.info).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript - autofill result', {
      status: 'error',
      code: AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED,
      topFrame: false
    });
  });

  it('logs a successful login autofill without a code', async () => {
    autofill.mockResolvedValue({ status: 'ok', canAutofillPassword: true, canAutofillUsername: true });

    await dispatch(REQUEST_ACTIONS.AUTOFILL, true);

    expect(h.info).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript - autofill result', {
      status: 'ok',
      code: undefined,
      topFrame: true
    });
  });

  it('logs a card autofill and its result', async () => {
    autofillCard.mockResolvedValue({ status: 'cancelled', code: AUTOFILL_RESULT_CODES.CROSS_DOMAIN_DENIED, filledFields: { cardNumber: false } });

    await dispatch(REQUEST_ACTIONS.AUTOFILL_CARD, false);

    expect(h.info).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript - card autofill triggered', { topFrame: false });
    expect(h.info).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript - card autofill result', {
      status: 'cancelled',
      code: AUTOFILL_RESULT_CODES.CROSS_DOMAIN_DENIED,
      topFrame: false
    });
  });

  it('logs a card autofill that threw', async () => {
    autofillCard.mockRejectedValue(new TypeError('boom'));

    const response = await dispatch(REQUEST_ACTIONS.AUTOFILL_CARD, true);

    expect(response.status).toBe('error');
    expect(h.error).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript - card autofill failed', { errorName: 'TypeError', topFrame: true });
  });
});
