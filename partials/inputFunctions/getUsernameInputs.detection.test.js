// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// @vitest-environment jsdom

// Spec-first tests for the username DETECTION path against a real DOM and the
// real keyword/selector constants (the companion getUsernameInputs.test.js
// covers the password-form fallback with hand-built fakes). These describe how
// username detection should behave on real login forms: email/username/login
// fields and labels are found, phone-number logins (type=tel) are allowed, and
// search/url/newsletter/password-named fields are rejected.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../functions/isVisible', () => ({
  default: element => element?.getAttribute?.('data-invisible') !== 'true'
}));

import getUsernameInputs from './getUsernameInputs';

describe('getUsernameInputs detection', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('positive detection', () => {
    it('detects an email-type input', () => {
      document.body.innerHTML = '<input type="email" name="email" />';

      const result = getUsernameInputs();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('email');
    });

    it('detects an input flagged autocomplete="username"', () => {
      document.body.innerHTML = '<input type="text" autocomplete="username" name="acct" />';

      expect(getUsernameInputs()).toHaveLength(1);
    });

    it('detects an input whose name carries a username keyword (login)', () => {
      document.body.innerHTML = '<input type="text" name="login" />';

      expect(getUsernameInputs()).toHaveLength(1);
    });

    it('detects an input via its associated <label> text', () => {
      document.body.innerHTML = `
        <label for="u">Username</label>
        <input id="u" type="text" name="account" />
      `;

      const result = getUsernameInputs();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('u');
    });

    it('detects a username input inside an open shadow root', () => {
      document.body.innerHTML = '<div id="host"></div>';
      const root = document.getElementById('host').attachShadow({ mode: 'open' });

      root.innerHTML = '<input type="email" name="email" />';

      expect(getUsernameInputs()).toHaveLength(1);
    });

    // Regression (review #2): aria-labelledby holds an IDREF, not literal text.
    // The accessible name is the referenced element's text and must be resolved.
    it('detects an input whose accessible name comes from aria-labelledby', () => {
      document.body.innerHTML = `
        <span id="lbl">Username</span>
        <input type="text" aria-labelledby="lbl" name="acct" />
      `;

      expect(getUsernameInputs()).toHaveLength(1);
    });
  });

  describe('denied keywords must match whole words (review #1)', () => {
    it('detects "passport" / "compass" / "researcher" username fields (no substring false-negatives)', () => {
      document.body.innerHTML = '<input type="text" autocomplete="username" name="passport" />';
      expect(getUsernameInputs()).toHaveLength(1);

      document.body.innerHTML = '<input type="email" id="compass-login" name="acct" />';
      expect(getUsernameInputs()).toHaveLength(1);

      document.body.innerHTML = '<input type="email" name="researcher-email" />';
      expect(getUsernameInputs()).toHaveLength(1);
    });

    it('still rejects a field whose name contains "password"/"search" as a whole word', () => {
      document.body.innerHTML = '<input type="email" name="user-password" />';
      expect(getUsernameInputs()).toEqual([]);

      document.body.innerHTML = '<input type="text" name="site-search" autocomplete="username" />';
      expect(getUsernameInputs()).toEqual([]);
    });

    it('still rejects a fused personal-data field name (userfirstname) as a username', () => {
      // long personal-info keywords (firstname) keep substring matching even when glued.
      document.body.innerHTML = '<input type="text" name="userfirstname" autocomplete="username" />';
      expect(getUsernameInputs()).toEqual([]);
    });
  });

  describe('phone-number logins (finding #15 regression)', () => {
    it('detects a type="tel" field flagged as the username', () => {
      document.body.innerHTML = '<input type="tel" autocomplete="username" name="phoneLogin" />';

      const result = getUsernameInputs();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('phoneLogin');
    });
  });

  describe('rejections', () => {
    it('does not treat a search box as a username, even if named "login"', () => {
      document.body.innerHTML = '<input type="search" name="login" />';

      expect(getUsernameInputs()).toEqual([]);
    });

    it('does not treat a url field as a username', () => {
      document.body.innerHTML = '<input type="url" autocomplete="username" name="site" />';

      expect(getUsernameInputs()).toEqual([]);
    });

    it('does not return hidden, disabled, read-only or submit fields matched by the username selectors', () => {
      document.body.innerHTML = `
        <input type="hidden" autocomplete="username" name="acct-hidden" />
        <input type="email" autocomplete="username" name="acct-disabled" disabled />
        <input type="email" autocomplete="username" name="acct-readonly" readonly />
        <input type="submit" autocomplete="username" name="acct-submit" />
        <input type="email" autocomplete="username" name="acct" />
      `;

      expect(getUsernameInputs().map(input => input.name)).toEqual(['acct']);
    });

    it('rejects a field whose name contains a denied keyword (password)', () => {
      document.body.innerHTML = '<input type="email" name="user-password" />';

      expect(getUsernameInputs()).toEqual([]);
    });

    it('rejects an email field that lives inside a newsletter widget', () => {
      document.body.innerHTML = `
        <div class="newsletter">
          <input type="email" name="email" />
        </div>
      `;

      expect(getUsernameInputs()).toEqual([]);
    });
  });

  describe('login form inside a page container with a denied class name', () => {
    it('detects the e-mail of a login form wrapped in a "contact-form" container (serwis.ptpp.pl)', () => {
      document.body.innerHTML = `
        <div class="contact-form">
          <form id="f" action="/auth/login" method="post">
            <p class="one_half"><input type="email" name="your-email" placeholder="Email" /></p>
            <p class="one_half last"><input type="password" name="your-password" placeholder="Hasło" /></p>
          </form>
        </div>
      `;

      const result = getUsernameInputs([document.getElementById('f')]);

      expect(result.map(input => input.name)).toEqual(['your-email']);
    });

    it('detects the username of a login form placed deep inside a "pi-marketing-container" layout (logon.vanguard.com)', () => {
      document.body.innerHTML = `
        <div class="pi-marketing-container">
          <div class="pi-two-tile-layout">
            <div class="pi-form-tile">
              <lgn-username-password>
                <div class="username-password-container">
                  <form id="username-password-form">
                    <div class="username-row">
                      <c11n-input><input type="text" id="USER" name="USER" autocomplete="username webauthn" /></c11n-input>
                    </div>
                    <c11n-input><input type="password" id="PASSWORD-blocked" name="PASSWORD-blocked" autocomplete="current-password" /></c11n-input>
                  </form>
                </div>
              </lgn-username-password>
            </div>
          </div>
        </div>
      `;

      const result = getUsernameInputs([document.getElementById('username-password-form')]);

      expect(result.map(input => input.id)).toEqual(['USER']);
    });

    it('detects the username of an identifier-first login step placed in a marketing page layout', () => {
      document.body.innerHTML = `
        <div class="marketing-site">
          <div class="marketing-hero">
            <form id="identifier"><input type="email" name="email" autocomplete="username" /></form>
          </div>
        </div>
      `;

      expect(getUsernameInputs([]).map(input => input.name)).toEqual(['email']);
    });

    it('still rejects an e-mail field in a newsletter form that has no password field', () => {
      document.body.innerHTML = `
        <form id="login"><input type="email" name="login-email" /><input type="password" name="pw" /></form>
        <div class="newsletter">
          <form id="nl"><input type="email" name="newsletter-mail" /></form>
        </div>
      `;

      expect(getUsernameInputs([]).map(input => input.name)).toEqual(['login-email']);
    });

    it('still rejects a newsletter e-mail inside a page-wide form that also holds the login (ASP.NET WebForms)', () => {
      document.body.innerHTML = `
        <form id="aspnetForm">
          <div class="login-box">
            <input type="email" name="ctl00$Login$Email" />
            <input type="password" name="ctl00$Login$Password" />
          </div>
          <div class="footer-newsletter">
            <input type="email" name="ctl00$Footer$Email" />
          </div>
        </form>
      `;

      const result = getUsernameInputs([document.getElementById('aspnetForm')]);

      expect(result.map(input => input.name)).toEqual(['ctl00$Login$Email']);
    });

    it('still rejects an e-mail field in a contact container when no password form is known', () => {
      document.body.innerHTML = `
        <div class="contact-form">
          <form><input type="email" name="email" /></form>
        </div>
      `;

      expect(getUsernameInputs([])).toEqual([]);
    });
  });

  describe('prioritisation', () => {
    it('returns only the username input that shares a form with the password field', () => {
      document.body.innerHTML = `
        <form id="login"><input type="email" name="inside" /><input type="password" name="pw" /></form>
        <form id="other"><input type="email" name="outside" /></form>
      `;
      const passwordForm = document.getElementById('login');

      const result = getUsernameInputs([passwordForm]);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('inside');
    });
  });

  describe('revealed password fields (show-password toggle flipped type to text)', () => {
    it('does not treat a revealed password field inside a login-form container as a username', () => {
      document.body.innerHTML = `
        <form id="loginForm">
          <input type="email" name="email" />
          <label for="haslo">Hasło</label>
          <input type="text" id="haslo" name="haslo" />
        </form>
      `;

      const result = getUsernameInputs();

      expect(result.map(input => input.name)).toEqual(['email']);
    });

    it('does not treat a revealed password field whose placeholder mentions login as a username', () => {
      document.body.innerHTML = `
        <form>
          <input type="email" name="email" />
          <input type="text" id="pw" name="pw" placeholder="Your login password" />
        </form>
      `;

      const result = getUsernameInputs();

      expect(result.map(input => input.name)).toEqual(['email']);
    });

    it('never picks the revealed password field as the fallback username of its form', () => {
      document.body.innerHTML = `
        <form id="f">
          <input type="text" name="haslo" autocomplete="current-password" />
          <input type="text" name="captcha" />
        </form>
      `;
      const form = document.getElementById('f');

      const result = getUsernameInputs([form]);

      expect(result.some(input => input.name === 'haslo')).toBe(false);
    });

    it('returns no username for a password-only step whose password is revealed', () => {
      document.body.innerHTML = `
        <form id="f">
          <input type="text" name="haslo" autocomplete="current-password" />
        </form>
      `;
      const form = document.getElementById('f');

      expect(getUsernameInputs([form])).toEqual([]);
    });
  });

  describe('non-credential fields (Chromium IsNotPasswordField)', () => {
    it('does not take a one-time code field for the username', () => {
      document.body.innerHTML = `
        <form id="f">
          <input type="text" name="otp_code" />
          <input type="text" autocomplete="one-time-code" name="code" />
          <input type="password" name="password" />
        </form>
      `;

      expect(getUsernameInputs([document.getElementById('f')])).toEqual([]);
    });

    it('falls back to the field before the password, skipping a one-time code field', () => {
      document.body.innerHTML = `
        <form id="f">
          <input type="text" name="field_a" />
          <input type="text" name="smsCode" />
          <input type="password" name="password" />
        </form>
      `;

      expect(getUsernameInputs([document.getElementById('f')]).map(input => input.name)).toEqual(['field_a']);
    });

    it('does not take a card or Social Security Number field for the username', () => {
      document.body.innerHTML = `
        <input type="text" name="user_ssn" placeholder="Username" />
        <input type="text" autocomplete="cc-name" aria-label="User name" />
      `;

      expect(getUsernameInputs()).toEqual([]);
    });
  });

  describe('customer ID login', () => {
    it('detects a login field named cid as the username', () => {
      document.body.innerHTML = `
        <form id="f">
          <input type="text" name="cid" placeholder="Customer ID" />
          <input type="password" name="password" />
        </form>
      `;

      expect(getUsernameInputs([document.getElementById('f')]).map(input => input.name)).toEqual(['cid']);
    });
  });
});
