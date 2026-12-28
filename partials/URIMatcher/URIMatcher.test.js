// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { assert, expect, describe, it } from 'vitest';
import URIMatcher from './index.js';

describe('URIMatcher', () => {
  // Base methods
  describe('isText', () => {
    it('should return true if the text is a string', () => {
      assert.isTrue(URIMatcher.isText(''));
      assert.isTrue(URIMatcher.isText('string'));
      assert.isTrue(URIMatcher.isText('https://login.live.com, https://odc.officeapp.com'));
      assert.isFalse(URIMatcher.isText(123));
      assert.isFalse(URIMatcher.isText(123.2222));
      assert.isFalse(URIMatcher.isText({}));
      assert.isFalse(URIMatcher.isText([]));
      assert.isFalse(URIMatcher.isText(null));
      assert.isFalse(URIMatcher.isText(undefined));
    });
  });

  describe('hasStandardProtocol', () => {
    it('should return true if the URL has a standard protocol', () => {
      assert.isTrue(URIMatcher.hasStandardProtocol('https://www.domain.com'));
      assert.isTrue(URIMatcher.hasStandardProtocol('http://www.domain.com'));
      assert.isTrue(URIMatcher.hasStandardProtocol('https://login.live.com, https://odc.officeapp.com'));
      assert.isFalse(URIMatcher.hasStandardProtocol('httpdomain.com'));
      assert.isFalse(URIMatcher.hasStandardProtocol('ftp://www.domain.com'));
      assert.isFalse(URIMatcher.hasStandardProtocol('file:///path/to/file'));
      assert.isFalse(URIMatcher.hasStandardProtocol('chrome-extension://extension-id'));
      assert.isFalse(URIMatcher.hasStandardProtocol('about:blank'));
      assert.isFalse(URIMatcher.hasStandardProtocol('data:text/plain;base64,SGVsbG8sIFdvcmxkIQ=='));
    });
  });

  describe('prependProtocol', () => {
    it('should return the URL with the protocol prepended if not present', () => {
      assert.equal(URIMatcher.prependProtocol('www.domain.com'), 'https://www.domain.com');
      assert.equal(URIMatcher.prependProtocol('http://www.domain.com'), 'http://www.domain.com');
      assert.equal(URIMatcher.prependProtocol('https://www.domain.com'), 'https://www.domain.com');
      assert.equal(URIMatcher.prependProtocol('http://domain.com'), 'http://domain.com');
      assert.equal(URIMatcher.prependProtocol('127.0.0.1'), 'https://127.0.0.1');
      assert.equal(URIMatcher.prependProtocol('https://login.live.com, https://odc.officeapp.com'), 'https://login.live.com, https://odc.officeapp.com');

      // Test edge cases - removes all leading non-alphanumeric characters
      assert.equal(URIMatcher.prependProtocol('://google.com'), 'https://google.com');
      assert.equal(URIMatcher.prependProtocol('//google.com'), 'https://google.com');
      assert.equal(URIMatcher.prependProtocol('/google.com'), 'https://google.com');
      assert.equal(URIMatcher.prependProtocol('://www.example.com/path'), 'https://www.example.com/path');
      assert.equal(URIMatcher.prependProtocol('//www.example.com/path'), 'https://www.example.com/path');
      assert.equal(URIMatcher.prependProtocol('/www.example.com/path'), 'https://www.example.com/path');
      assert.equal(URIMatcher.prependProtocol('123.456.789.0'), 'https://123.456.789.0');
      assert.equal(URIMatcher.prependProtocol('...google.com'), 'https://google.com');
      assert.equal(URIMatcher.prependProtocol('!@#$%^&*()google.com'), 'https://google.com');
      assert.equal(URIMatcher.prependProtocol('2fas.com'), 'https://2fas.com');
    });
  });

  describe('isUrl', () => {
    it('should return true if the text is a URL', () => {
      assert.isTrue(URIMatcher.isUrl('https://www.domain.com'));
      assert.isTrue(URIMatcher.isUrl('http://www.domain.com'));
      assert.isTrue(URIMatcher.isUrl('https://domain.com'));
      assert.isTrue(URIMatcher.isUrl('http://domain.com'));
      assert.isTrue(URIMatcher.isUrl('www.domain.com'));
      assert.isTrue(URIMatcher.isUrl('domain.com'));
      assert.isTrue(URIMatcher.isUrl('http://räksmörgås.josefsson.org/'));
      assert.isTrue(URIMatcher.isUrl('https://www.domain.123'));
      assert.isTrue(URIMatcher.isUrl('http://www.domain.123'));
      assert.isTrue(URIMatcher.isUrl('https://domain.123'));
      assert.isTrue(URIMatcher.isUrl('http://domain.123'));
      assert.isFalse(URIMatcher.isUrl('www.domain.123'));
      assert.isFalse(URIMatcher.isUrl('domain.123'));
      assert.isFalse(URIMatcher.isUrl('com.twofasapp'));
      assert.isFalse(URIMatcher.isUrl('localhost'));
      assert.isFalse(URIMatcher.isUrl('localhost/'));
      assert.isTrue(URIMatcher.isUrl('http://localhost'));
      assert.isTrue(URIMatcher.isUrl('http://localhost/'));
      assert.isTrue(URIMatcher.isUrl('http://localhost:3000'));
      assert.isTrue(URIMatcher.isUrl('http://localhost:3000/'));
      assert.isTrue(URIMatcher.isUrl('127.0.0.1'));
      assert.isTrue(URIMatcher.isUrl('http://127.0.0.1'));
      assert.isTrue(URIMatcher.isUrl('127.0.0.1:3000'));
      assert.isTrue(URIMatcher.isUrl('https://127.0.0.1:3000'));
      assert.isTrue(URIMatcher.isUrl('local.dev')); // DEV IS VALID TLD
      assert.isTrue(URIMatcher.isUrl('http://local.dev'));
      assert.isTrue(URIMatcher.isUrl('https://local.dev'));
      assert.isTrue(URIMatcher.isUrl('https://local.dev:8080'));
      assert.isFalse(URIMatcher.isUrl('home.internal'));
      assert.isTrue(URIMatcher.isUrl('http://home.internal'));
      assert.isTrue(URIMatcher.isUrl('https://home.internal'));
      assert.isFalse(URIMatcher.isUrl('2fas.test'));
      assert.isTrue(URIMatcher.isUrl('http://2fas.test'));
      assert.isTrue(URIMatcher.isUrl('https://2fas.test'));
      assert.isFalse(URIMatcher.isUrl('2fas.local'));
      assert.isTrue(URIMatcher.isUrl('http://2fas.local'));
      assert.isTrue(URIMatcher.isUrl('https://2fas.local'));
      assert.isFalse(URIMatcher.isUrl('xyz'));
      assert.isTrue(URIMatcher.isUrl('http://xyz'));
      assert.isTrue(URIMatcher.isUrl('about:blank', true));
      assert.isTrue(URIMatcher.isUrl('chrome://settings', true));
      assert.isTrue(URIMatcher.isUrl('chrome-extension://sdasusfgdiausfdas', true));
      assert.isFalse(URIMatcher.isUrl('android://com.twofasapp', true));
      assert.isFalse(URIMatcher.isUrl('android://com.twofasapp', false));
      assert.isFalse(URIMatcher.isUrl('https://login.live.com, https://odc.officeapp.com'));
      assert.isFalse(URIMatcher.isUrl('https://login.live.com, https://odc.officeapp.com', true));
    });
  });

  describe('isUrl without a protocol', () => {
    it('accepts registered top-level domains longer than six characters', () => {
      assert.isTrue(URIMatcher.isUrl('example.solutions'));
      assert.isTrue(URIMatcher.isUrl('portal.company'));
      assert.isTrue(URIMatcher.isUrl('sub.example.international/login'));
      assert.equal(URIMatcher.normalizeUrl('example.solutions'), 'https://example.solutions');
    });

    it('accepts internationalized hosts', () => {
      assert.isTrue(URIMatcher.isUrl('bücher.de'));
      assert.isTrue(URIMatcher.isUrl('пример.рф'));
      assert.equal(URIMatcher.normalizeUrl('bücher.de'), URIMatcher.normalizeUrl('https://bücher.de'));
    });

    it('still rejects text whose last label is not a top-level domain', () => {
      assert.isFalse(URIMatcher.isUrl('com.twofasapp'));
      assert.isFalse(URIMatcher.isUrl('some.longerwordthansix'));
      assert.isFalse(URIMatcher.isUrl('example.com_'));
    });
  });

  describe('isIp', () => {
    it('should return true if the text is an IP address', () => {
      // IP v4
      assert.isTrue(URIMatcher.isIp('192.168.1.1'));
      assert.isTrue(URIMatcher.isIp('255.255.255.255'));
      assert.isFalse(URIMatcher.isIp('256.256.256.256'));
      assert.isFalse(URIMatcher.isIp('192.168.1'));
      assert.isFalse(URIMatcher.isIp('192.168.1.1.1'));
      assert.isFalse(URIMatcher.isIp('localhost'));
      assert.isFalse(URIMatcher.isIp('http://192.168.1.1'));
      // IP v6
      // assert.isTrue(URIMatcher.isIp('2001:0db8:85a3:0000:0000:8a2e:0370:7334'));
    });
  });

  describe('trimText', () => {
    it('should return the trimmed text', () => {
      assert.strictEqual(URIMatcher.trimText('  text  '), 'text');
      assert.strictEqual(URIMatcher.trimText('text  '), 'text');
      assert.strictEqual(URIMatcher.trimText('  text'), 'text');
      assert.strictEqual(URIMatcher.trimText('text'), 'text');
      expect(() => URIMatcher.trimText(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.trimText({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.trimText(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.trimText(undefined)).to.throw('Parameter is not a string');
    });
  });

  describe('ignoreWWW', () => {
    it('should return the URL without www', () => {
      assert.strictEqual(URIMatcher.ignoreWWW('https://www.domain.com'), 'https://domain.com');
      assert.strictEqual(URIMatcher.ignoreWWW('http://www.domain.com'), 'http://domain.com');
      assert.strictEqual(URIMatcher.ignoreWWW('https://domain.com'), 'https://domain.com');
      assert.strictEqual(URIMatcher.ignoreWWW('http://domain.com'), 'http://domain.com');
      assert.strictEqual(URIMatcher.ignoreWWW('https://login.live.com, https://odc.officeapp.com'), 'https://login.live.com, https://odc.officeapp.com');
      assert.strictEqual(URIMatcher.ignoreWWW(''), '');
      expect(() => URIMatcher.ignoreWWW(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.ignoreWWW({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.ignoreWWW(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.ignoreWWW(undefined)).to.throw('Parameter is not a string');
    });
  });

  describe('removeTrackers', () => {
    it('removes the tracking parameters and keeps the others as written', () => {
      assert.strictEqual(URIMatcher.removeTrackers('https://www.domain.com/about-us/?moj_param=4&utm_source=google&utm_medium=profile&utm_campaign=gmb&test=true'), 'https://www.domain.com/about-us/?moj_param=4&test=true');
      assert.strictEqual(URIMatcher.removeTrackers('https://www.domain.com/about-us/?utm_source=google&utm_medium=profile&utm_campaign=gmb'), 'https://www.domain.com/about-us/');
      assert.strictEqual(URIMatcher.removeTrackers('https://domain.com/?q=a%20b&gclid=1&q=c+d&x'), 'https://domain.com/?q=a%20b&q=c+d&x');
      assert.strictEqual(URIMatcher.removeTrackers('https://domain.com/?UTM_Source=x&fbclid=1#section'), 'https://domain.com/#section');
      assert.strictEqual(URIMatcher.removeTrackers('https://domain.com/#/route?utm_source=x'), 'https://domain.com/#/route?utm_source=x');
      assert.strictEqual(URIMatcher.removeTrackers('https://domain.com/path'), 'https://domain.com/path');
      assert.strictEqual(URIMatcher.removeTrackers('https://domain.com/?my_utm_source=1&%E0%A4%A=1'), 'https://domain.com/?my_utm_source=1&%E0%A4%A=1');
      expect(() => URIMatcher.removeTrackers(123)).to.throw('Parameter is not a string');
    });
  });

  describe('removeTrailingChars', () => {
    it('should return the URL without trailing unnecessary characters', () => {
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/about-us/'), 'https://www.domain.com/about-us');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/?'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/#'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/?#'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/#?'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/?test'), 'https://www.domain.com/?test');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://www.domain.com/#test'), 'https://www.domain.com/#test');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://localhost/?'), 'https://localhost');
      assert.strictEqual(URIMatcher.removeTrailingChars('https://localhost:3000/?'), 'https://localhost:3000');
      assert.strictEqual(URIMatcher.removeTrailingChars(''), '');
      // Test protocol-only strings (should not be modified)
      assert.strictEqual(URIMatcher.removeTrailingChars('https://'), 'https://');
      assert.strictEqual(URIMatcher.removeTrailingChars('http://'), 'http://');
      assert.strictEqual(URIMatcher.removeTrailingChars('chrome-extension://'), 'chrome-extension://');
      assert.strictEqual(URIMatcher.removeTrailingChars('chrome://'), 'chrome://');
      assert.strictEqual(URIMatcher.removeTrailingChars('ftp://'), 'ftp://');
      expect(() => URIMatcher.removeTrailingChars(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.removeTrailingChars({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.removeTrailingChars(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.removeTrailingChars(undefined)).to.throw('Parameter is not a string');
    });
  });

  describe('getLowerCaseURLWithoutPort', () => {
    it('should return the URL with the hostname in lowercase and without port if is matching with protocol', () => {
      assert.strictEqual(URIMatcher.getLowerCaseURLWithoutPort('https://www.DOMAIN.com'), 'https://www.domain.com/');
      assert.strictEqual(URIMatcher.getLowerCaseURLWithoutPort('https://www.domain.com'), 'https://www.domain.com/');
      assert.strictEqual(URIMatcher.getLowerCaseURLWithoutPort('https://WWW.google.com:443/?abc=ABC'), 'https://www.google.com/?abc=ABC');
      assert.strictEqual(URIMatcher.getLowerCaseURLWithoutPort('httpS://google.com/?abc=ABC'), 'https://google.com/?abc=ABC');
      assert.strictEqual(URIMatcher.getLowerCaseURLWithoutPort('httpS://google.com/?abc=ABC '), 'https://google.com/?abc=ABC');
      expect(() => URIMatcher.getLowerCaseURLWithoutPort('')).to.throw('Parameter is not a valid URL');
      expect(() => URIMatcher.getLowerCaseURLWithoutPort(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.getLowerCaseURLWithoutPort({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.getLowerCaseURLWithoutPort(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.getLowerCaseURLWithoutPort(undefined)).to.throw('Parameter is not a string');
    });
  });

  describe('normalizeIDN', () => {
    it('should return the URL with the IDN domain normalized', () => {
      assert.strictEqual(URIMatcher.normalizeIDN('http://räksmörgås.josefsson.org/'), 'http://xn--rksmrgs-5wao1o.josefsson.org/');
      assert.strictEqual(URIMatcher.normalizeIDN('http://納豆.w3.mag.keio.ac.jp/'), 'http://xn--99zt52a.w3.mag.keio.ac.jp/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://häuser.com/'), 'https://xn--huser-gra.com/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://grüsse.com/'), 'https://xn--grsse-lva.com/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://足球.com/'), 'https://xn--5eyx16c.com/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://футбольный.com/'), 'https://xn--90aqfidwgh3ei.com/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://localhost'), 'https://localhost/');
      assert.strictEqual(URIMatcher.normalizeIDN('https://127.0.0.1'), 'https://127.0.0.1/');
      expect(() => URIMatcher.normalizeIDN('')).to.throw('Parameter is not a valid URL');
      expect(() => URIMatcher.normalizeIDN(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeIDN({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeIDN(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeIDN(undefined)).to.throw('Parameter is not a string');
    });
  });

  describe('normalizeUrl', () => {
    it('should return the normalized URL', () => {
      expect(() => URIMatcher.normalizeUrl(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeUrl([])).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeUrl({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeUrl(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeUrl(undefined)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.normalizeUrl('')).to.throw('Parameter is not a valid URL');
      expect(() => URIMatcher.normalizeUrl('com.twofasapp')).to.throw('Parameter is not a valid URL');
      expect(() => URIMatcher.normalizeUrl('xyz')).to.throw('Parameter is not a valid URL');
      assert.strictEqual(URIMatcher.normalizeUrl('2fas.com'), 'https://2fas.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com '), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl(' https://www.domain.com '), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('    https://www.domain.com    '), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('http://räksmörgås.josefsson.org'), 'http://xn--rksmrgs-5wao1o.josefsson.org');
      assert.strictEqual(URIMatcher.normalizeUrl('http://納豆.w3.mag.keio.ac.jp'), 'http://xn--99zt52a.w3.mag.keio.ac.jp');
      assert.strictEqual(URIMatcher.normalizeUrl('https://häuser.com'), 'https://xn--huser-gra.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://grüsse.com'), 'https://xn--grsse-lva.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://足球.com'), 'https://xn--5eyx16c.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://футбольный.com'), 'https://xn--90aqfidwgh3ei.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.DOMAIN.com'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl(' https://www.domain.com '), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://WWW.google.com:443/?abc=ABC'), 'https://www.google.com/?abc=ABC');
      assert.strictEqual(URIMatcher.normalizeUrl('httpS://google.com/?abc=ABC'), 'https://google.com/?abc=ABC');
      assert.strictEqual(URIMatcher.normalizeUrl('httpS://google.com/?abc=ABC '), 'https://google.com/?abc=ABC');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/about-us/'), 'https://www.domain.com/about-us');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/?'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/#'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/?#'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/#?'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/#?#?#?#?#?#?'), 'https://www.domain.com');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/?test'), 'https://www.domain.com/?test');
      assert.strictEqual(URIMatcher.normalizeUrl('https://www.domain.com/#test'), 'https://www.domain.com/#test');
      assert.strictEqual(URIMatcher.normalizeUrl('http://example.com/foo%2b'), 'http://example.com/foo%2b');
      assert.strictEqual(URIMatcher.normalizeUrl('http://example.com/%7Efoo'), 'http://example.com/%7Efoo');
      assert.strictEqual(URIMatcher.normalizeUrl('http://localhost/%7Efoo'), 'http://localhost/%7Efoo');
      assert.strictEqual(URIMatcher.normalizeUrl('http://localhost:3000/%7Efoo'), 'http://localhost:3000/%7Efoo');
      assert.strictEqual(URIMatcher.normalizeUrl('http://127.0.0.1/%7Efoo'), 'http://127.0.0.1/%7Efoo');
      assert.strictEqual(URIMatcher.normalizeUrl('http://127.0.0.1:3000/%7Efoo'), 'http://127.0.0.1:3000/%7Efoo');
      
      // All-in-one tests
      assert.strictEqual(URIMatcher.normalizeUrl('   http://räksmörgås.josefsson.org   '), 'http://xn--rksmrgs-5wao1o.josefsson.org');
      assert.strictEqual(URIMatcher.normalizeUrl(' https://häuseR.com/?'), 'https://xn--huser-gra.com');
      assert.strictEqual(URIMatcher.normalizeUrl(' https://футбольный.com:443/?abc=ABC'), 'https://xn--90aqfidwgh3ei.com/?abc=ABC');
      assert.strictEqual(URIMatcher.normalizeUrl(' httpS://футбольный.com:443/?abc=ABC'), 'https://xn--90aqfidwgh3ei.com/?abc=ABC');
      assert.strictEqual(URIMatcher.normalizeUrl(' https://häuseR.com/?#'), 'https://xn--huser-gra.com');
      assert.strictEqual(URIMatcher.normalizeUrl(' http://example.com/%7Efoo/?#'), 'http://example.com/%7Efoo');

      // IP test
      assert.strictEqual(URIMatcher.normalizeUrl('127.0.0.1'), 'https://127.0.0.1');
      // assert.strictEqual(URIMatcher.normalizeUrl('2001:0db8:85a3:0000:0000:8a2e:0370:7334'), 'https://2001:0db8:85a3:0000:0000:8a2e:0370:7334');

      // Chrome extension test
      assert.strictEqual(URIMatcher.normalizeUrl('chrome-extension://fadcbojfagcijnjlcgikmecohgdildma/install.html', true), 'chrome-extension://fadcbojfagcijnjlcgikmecohgdildma/install.html');

      // Android test
      expect(() => URIMatcher.normalizeUrl('android://com.twofasapp')).to.throw('Parameter is not a valid URL');

      // Comma-separated URLs test
      expect(() => URIMatcher.normalizeUrl('https://login.live.com, https://odc.officeapp.com')).to.throw('Parameter is not a valid URL');
    });
  });

  // Matchers
  describe('baseDomainMatch', () => {
    it('should compare the whole public suffix, not only its first label', () => {
      assert.isFalse(URIMatcher.baseDomainMatch('https://mybank.com.pl', 'https://mybank.com.ru/login'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://mybank.com.pl', 'https://mybank.com.de/login'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://amazon.co.uk', 'https://amazon.co.jp'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://domain.com', 'https://domain.com.pl'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://mybank.com.pl', 'https://login.mybank.com.pl/auth'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.amazon.co.uk/gp', 'https://smile.amazon.co.uk'));
    });

    it('should return true if the base domain is matching', () => {
      // Domain 1
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'http://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.net/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.com:1234/'));

      // Domain 2
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'http://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://www.domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://domain.net/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com/en/', 'https://domain.com:1234/'));

      // Domain 3
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'http://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://www.domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://domain.net/'));
      assert.isTrue(URIMatcher.baseDomainMatch('https://www.domain.com', 'https://domain.com:1234/'));

      // Domain 4
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'http://www.domain.com/en/'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://www.domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://domain.com/'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://domain.net/'));
      assert.isTrue(URIMatcher.baseDomainMatch('http://www.domain.com', 'https://domain.com:1234/'));

      // IP
      assert.isTrue(URIMatcher.baseDomainMatch('10.10.10.10', 'http://10.10.10.10'));
      assert.isTrue(URIMatcher.baseDomainMatch('10.10.10.10', 'https://10.10.10.10'));

      // Wrong domains
      expect(() => URIMatcher.baseDomainMatch(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.baseDomainMatch([])).to.throw('Parameter is not a string');
      expect(() => URIMatcher.baseDomainMatch({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.baseDomainMatch(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.baseDomainMatch(undefined)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.baseDomainMatch('')).to.throw('Parameter is not a valid URL');
    });
  });

  describe('hostMatch', () => {
    it('should return true if the host is matching', () => {
      // Domain 1
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://sd.domain.com:1234/'));
      assert.isTrue(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'http://www.sd.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://domain.com/'));
      assert.isTrue(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://domain.net/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://domain.com:1234/'));

      // Domain 2
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://sd.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://sd.domain.com:1234/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'http://www.sd.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://domain.net/'));
      assert.isFalse(URIMatcher.hostMatch('https://www.sd.domain.com:1234/en/', 'https://domain.com:1234/'));

      // Domain 3
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://sd.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://sd.domain.com:1234/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'http://www.sd.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://domain.net/'));
      assert.isFalse(URIMatcher.hostMatch('http://sd.domain.com:1234', 'https://domain.com:1234/'));

      // IP
      assert.isTrue(URIMatcher.hostMatch('10.10.10.10', 'http://10.10.10.10'));
      assert.isTrue(URIMatcher.hostMatch('10.10.10.10', 'https://10.10.10.10'));

      // Wrong domains
      expect(() => URIMatcher.hostMatch(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.hostMatch([])).to.throw('Parameter is not a string');
      expect(() => URIMatcher.hostMatch({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.hostMatch(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.hostMatch(undefined)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.hostMatch('')).to.throw('Parameter is not a valid URL');
    });
  });

  describe('prefixMatch', () => {
    it('should not match a longer host that only starts with the service host', () => {
      assert.isFalse(URIMatcher.prefixMatch('https://example.com', 'https://example.com.evil.com/login'));
      assert.isFalse(URIMatcher.prefixMatch('https://example.com', 'https://example.computer.org/'));
      assert.isFalse(URIMatcher.prefixMatch('https://example.com/', 'https://example.com.evil.com/login'));
      assert.isFalse(URIMatcher.prefixMatch('http://10.10.10.1', 'http://10.10.10.123/admin'));
      assert.isFalse(URIMatcher.prefixMatch('example.com', 'https://example.community'));
      assert.isFalse(URIMatcher.prefixMatch('https://example.com', 'https://example.com:8443/x'));
      assert.isTrue(URIMatcher.prefixMatch('https://example.com:8443', 'https://example.com:8443/x'));
      assert.isFalse(URIMatcher.prefixMatch('https://example.com:84', 'https://example.com:8443/x'));
    });

    it('should match the same host with any path, query or fragment', () => {
      assert.isTrue(URIMatcher.prefixMatch('https://example.com', 'https://example.com'));
      assert.isTrue(URIMatcher.prefixMatch('https://example.com', 'https://example.com/login'));
      assert.isTrue(URIMatcher.prefixMatch('https://example.com', 'https://example.com/?next=1'));
      assert.isTrue(URIMatcher.prefixMatch('http://10.10.10.1', 'http://10.10.10.1/admin'));
      assert.isTrue(URIMatcher.prefixMatch('https://example.com/app', 'https://example.com/app2/login'));
    });

    it('should return true if the prefix is matching', () => {
      // Domain 1
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'http://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://sd.domain.com:1234/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'http://www.sd.domain.com/en/'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com/en/my.aspx?error=999', 'https://www.domain.com/'));

      // Domain 2
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com:1234/en/', 'https://sd.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com:1234/en/', 'https://www.sd.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.prefixMatch('https://www.sd.domain.com:1234/en/', 'https://sd.domain.com:1234/en/page/?param=1'));
      assert.isTrue(URIMatcher.prefixMatch('https://www.sd.domain.com:1234/en/', 'https://www.sd.domain.com:1234/en/page/?param=1'));
      assert.isFalse(URIMatcher.prefixMatch('https://www.sd.domain.com:1234/en/', 'http://www.sd.domain.com:1234/en/page/?param=1'));

      // IP
      assert.isFalse(URIMatcher.prefixMatch('10.10.10.10', 'http://10.10.10.10'));
      assert.isTrue(URIMatcher.prefixMatch('http://10.10.10.10', 'http://10.10.10.10'));
      assert.isTrue(URIMatcher.prefixMatch('http://10.10.10.10', 'http://10.10.10.10/some/path'));
      assert.isTrue(URIMatcher.prefixMatch('https://10.10.10.10', 'https://10.10.10.10'));
      assert.isTrue(URIMatcher.prefixMatch('https://10.10.10.10', 'https://10.10.10.10/some/path'));

      // Wrong domains
      expect(() => URIMatcher.prefixMatch(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.prefixMatch([])).to.throw('Parameter is not a string');
      expect(() => URIMatcher.prefixMatch({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.prefixMatch(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.prefixMatch(undefined)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.prefixMatch('')).to.throw('Parameter is not a valid URL');
    });
  });

  describe('exactMatch and tracking parameters', () => {
    it('matches a page opened with tracking parameters', () => {
      assert.isTrue(URIMatcher.exactMatch('https://a.com/login', 'https://a.com/login?utm_source=newsletter'));
      assert.isTrue(URIMatcher.exactMatch('https://a.com/login', 'https://a.com/login/?gclid=abc&fbclid=def'));
      assert.isTrue(URIMatcher.exactMatch('https://a.com/login?utm_campaign=x', 'https://a.com/login'));
      assert.isTrue(URIMatcher.exactMatch('https://a.com/login?tab=1', 'https://a.com/login?utm_source=x&tab=1'));
      assert.isTrue(URIMatcher.exactMatch('https://a.com', 'https://a.com/?utm_source=x'));
    });

    it('still tells apart every other parameter and the fragment', () => {
      assert.isFalse(URIMatcher.exactMatch('https://a.com/login', 'https://a.com/login?tab=1'));
      assert.isFalse(URIMatcher.exactMatch('https://a.com/login?tab=1', 'https://a.com/login?tab=2&utm_source=x'));
      assert.isFalse(URIMatcher.exactMatch('https://a.com/login', 'https://a.com/login?utm_source=x#other'));
    });

    it('does not throw for internal pages', () => {
      assert.isTrue(URIMatcher.exactMatch('chrome://settings', 'chrome://settings', true));
    });
  });

  describe('prefixMatch and tracking parameters', () => {
    it('matches a saved address with a query on a page that adds tracking parameters before it', () => {
      assert.isTrue(URIMatcher.prefixMatch('https://a.com/app?tab=1', 'https://a.com/app?utm_source=x&tab=1&more=2'));
      assert.isFalse(URIMatcher.prefixMatch('https://a.com/app?tab=1', 'https://a.com/app?utm_source=x&tab=2'));
    });
  });

  describe('exactMatch', () => {
    it('should return true if the URL is matching', () => {
      // Domain 1
      assert.isTrue(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.net/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/my.aspx?error=999', 'https://domain.com:1234/'));

      // Domain 2
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isTrue(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://domain.net/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com/en/', 'https://domain.com:1234/'));

      // Domain 3
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'http://www.domain.com/en/'));
      assert.isTrue(URIMatcher.exactMatch('https://www.domain.com', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://domain.net/'));
      assert.isFalse(URIMatcher.exactMatch('https://www.domain.com', 'https://domain.com:1234/'));

      // Domain 4
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://domain.net/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com', 'https://domain.com:1234/'));

      // Domain 5
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://www.domain.com/en/my.aspx?error=999'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'http://www.domain.com/en/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://www.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://sd.domain.com/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://domain.net/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'https://domain.com:1234/'));
      assert.isTrue(URIMatcher.exactMatch('http://www.domain.com:1234/', 'http://www.domain.com:1234/'));
      assert.isFalse(URIMatcher.exactMatch('http://www.domain.com:1234/', 'http://domain.com:1234/'));

      // IP
      assert.isTrue(URIMatcher.exactMatch('http://10.10.10.10', 'http://10.10.10.10'));
      assert.isTrue(URIMatcher.exactMatch('https://10.10.10.10', 'https://10.10.10.10'));

      // Wrong domains
      expect(() => URIMatcher.exactMatch(123)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.exactMatch([])).to.throw('Parameter is not a string');
      expect(() => URIMatcher.exactMatch({})).to.throw('Parameter is not a string');
      expect(() => URIMatcher.exactMatch(null)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.exactMatch(undefined)).to.throw('Parameter is not a string');
      expect(() => URIMatcher.exactMatch('')).to.throw('Parameter is not a valid URL');
    });
  });

  // Advanced methods
  describe('getMatchedAccounts', () => {
    it('should return the matched accounts', () => {
      expect(() => URIMatcher.getMatchedAccounts()).to.throw('Parameter tabUrl is not a string');
      expect(() => URIMatcher.getMatchedAccounts(null, '')).to.throw('Parameter items is not an array');
      expect(() => URIMatcher.getMatchedAccounts([], '')).to.throw('Parameter tabUrl is not a valid URL');
      assert.deepEqual(URIMatcher.getMatchedAccounts([], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([123], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([null], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{}], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: null }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: null } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [] } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: {} } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: 123 } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: '' } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: 'google.pl' } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: { text: 'google.pl' } } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: { text: 'google.pl', matcher: URIMatcher.M_DOMAIN_TYPE } } }], 'google.pl'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [{ text: 'google.pl', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'google.pl'), [{ content: { uris: [{ text: 'https://google.pl', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [{ text: '10.10.10.10', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], '10.10.10.10'), [{ content: { uris: [{ text: 'https://10.10.10.10', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [{ text: '10.10.10.10', matcher: URIMatcher.M_HOST_TYPE }] } }], '10.10.10.10'), [{ content: { uris: [{ text: 'https://10.10.10.10', matcher: URIMatcher.M_HOST_TYPE }] } }]);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [{ text: '10.10.10.10', matcher: URIMatcher.M_EXACT_TYPE }] } }], '10.10.10.10'), [{ content: { uris: [{ text: 'https://10.10.10.10', matcher: URIMatcher.M_EXACT_TYPE }] } }]);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ content: { uris: [{ text: '10.10.10.10', matcher: URIMatcher.M_START_WITH_TYPE }] } }], '10.10.10.10'), [{ content: { uris: [{ text: 'https://10.10.10.10', matcher: URIMatcher.M_START_WITH_TYPE }] } }]);

      // Test cases with valid URL and invalid URLs
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '1', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'), [{ id: '1', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '2', content: { uris: [{ text: 'https://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '3', content: { uris: [{ text: 'chrome-extension://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '4', content: { uris: [{ text: 'http://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'), []);

      // Test with multiple URIs - one valid and one invalid
      assert.deepEqual(
        URIMatcher.getMatchedAccounts([{ id: '5', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'invalid-url', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'),
        [{ id: '5', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'invalid-url', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]
      );

      // Test with protocol-only invalid URLs - these should not be modified by removeTrailingChars
      assert.deepEqual(
        URIMatcher.getMatchedAccounts([{ id: '6', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'https://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'),
        [{ id: '6', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'https://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]
      );

      assert.deepEqual(
        URIMatcher.getMatchedAccounts([{ id: '7', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'chrome-extension://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'),
        [{ id: '7', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'chrome-extension://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]
      );

      assert.deepEqual(
        URIMatcher.getMatchedAccounts([{ id: '8', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'http://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }], 'https://2fas.com'),
        [{ id: '8', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }, { text: 'http://', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]
      );

      // Test duplicate filtering - multiple items with same ID should be deduplicated
      assert.deepEqual(
        URIMatcher.getMatchedAccounts([
          { id: '9', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } },
          { id: '9', content: { uris: [{ text: 'https://2fas.com/login', matcher: URIMatcher.M_DOMAIN_TYPE }] } }
        ], 'https://2fas.com'),
        [{ id: '9', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } }]
      );

      // Test matcher type filtering - different matcher types should work correctly
      assert.deepEqual(
        URIMatcher.getMatchedAccounts([
          { id: '10', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } },
          { id: '11', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_HOST_TYPE }] } },
          { id: '12', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_EXACT_TYPE }] } },
          { id: '13', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_START_WITH_TYPE }] } }
        ], 'https://2fas.com/login'),
        [
          { id: '10', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } },
          { id: '11', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_HOST_TYPE }] } },
          { id: '13', content: { uris: [{ text: 'https://2fas.com', matcher: URIMatcher.M_START_WITH_TYPE }] } }
        ]
      );

      // Test with invalid matcher values
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '14', content: { uris: [{ text: 'https://2fas.com', matcher: 999 }] } }], 'https://2fas.com'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '15', content: { uris: [{ text: 'https://2fas.com', matcher: -1 }] } }], 'https://2fas.com'), []);
      assert.deepEqual(URIMatcher.getMatchedAccounts([{ id: '16', content: { uris: [{ text: 'https://2fas.com', matcher: 'invalid' }] } }], 'https://2fas.com'), []);

      // Test with comma-separated URLs as single string (e.g., "https://login.live.com, https://odc.officeapp.com")
      assert.deepEqual(
        URIMatcher.getMatchedAccounts([
          { id: '17', content: { uris: [{ text: 'https://login.live.com, https://odc.officeapp.com', matcher: URIMatcher.M_DOMAIN_TYPE }] } }
        ], 'https://login.live.com'),
        []
      );
    });

    it('should match an item with multiple URIs when any URI matches the page origin', () => {
      const items = [
        {
          id: 'streaming',
          content: {
            uris: [
              { text: 'http://Hulu.com', matcher: URIMatcher.M_DOMAIN_TYPE },
              { text: 'http://DisneyPlus.com', matcher: URIMatcher.M_DOMAIN_TYPE }
            ]
          }
        }
      ];

      assert.equal(URIMatcher.getMatchedAccounts(items, 'https://www.disneyplus.com/login').length, 1);
      assert.equal(URIMatcher.getMatchedAccounts(items, 'https://www.hulu.com/welcome').length, 1);
      assert.equal(URIMatcher.getMatchedAccounts(items, 'https://www.disneyplus.com').length, 1);
    });

    it('should not match cross-domain auth provider URL against page-domain URI', () => {
      const items = [
        {
          id: 'streaming',
          content: {
            uris: [
              { text: 'http://Hulu.com', matcher: URIMatcher.M_DOMAIN_TYPE },
              { text: 'http://DisneyPlus.com', matcher: URIMatcher.M_DOMAIN_TYPE }
            ]
          }
        }
      ];

      assert.equal(URIMatcher.getMatchedAccounts(items, 'https://global.edge.bamgrid.com/v3/api/internal/account/login').length, 0);
    });
  });

  describe('recognizeURIs', () => {
    it('should return the recognized URIs (URI & others)', () => {
      // Parameter tests
      expect(() => URIMatcher.recognizeURIs(123)).to.throw('Parameter is not an array');
      expect(() => URIMatcher.recognizeURIs({})).to.throw('Parameter is not an array');
      expect(() => URIMatcher.recognizeURIs(null)).to.throw('Parameter is not an array');
      expect(() => URIMatcher.recognizeURIs(undefined)).to.throw('Parameter is not an array');
      expect(() => URIMatcher.recognizeURIs('')).to.throw('Parameter is not an array');

      assert.deepEqual(URIMatcher.recognizeURIs([]), { urls: [], others: [] });

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }]),
        { urls: [], others: [{ text: 'test' }]}
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: '2fas.com' }]),
        { urls: [{ text: 'https://2fas.com' }], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: 'https://2fas.com' }]),
        { urls: [{ text: 'https://2fas.com' }], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: 'https://2fas.com' }, { text: '2fas.com' }]),
        { urls: [{ text: 'https://2fas.com' }], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: '' }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: undefined }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: null }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: 123 }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: {} }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'test' }, { text: [] }]),
        { urls: [], others: [{ text: 'test' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'invalid-url' }]),
        { urls: [], others: [{ text: 'invalid-url' }] }
      );

      assert.deepEqual(
        URIMatcher.recognizeURIs([{ text: 'android://com.twofasapp' }, { text: 'https://2fas.com' }]),
        { urls: [{ text: 'https://2fas.com' }], others: [{ text: 'android://com.twofasapp' }] }
      );
    });
  });

  describe('generateDocumentUrlPatterns', () => {
    it('should return the document URL patterns', () => {
      // Parameter tests
      expect(() => URIMatcher.generateDocumentUrlPatterns()).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns('')).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns([])).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns(123)).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns(null)).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns(undefined)).to.throw('Parameter is not an object');
      expect(() => URIMatcher.generateDocumentUrlPatterns({})).to.throw('Parameter is not a valid URI object');

      // DOMAIN
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://www.domain.com', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://*.domain.com/', '*://*.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://*.domain.com/', '*://*.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'www.domain.com', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://*.domain.com/', '*://*.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'domain.com', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://*.domain.com/', '*://*.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10', matcher: URIMatcher.M_DOMAIN_TYPE }), ['http://10.10.10.10/', 'http://10.10.10.10/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '127.0.0.1', matcher: URIMatcher.M_DOMAIN_TYPE }), ['http://127.0.0.1/', 'http://127.0.0.1/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://localhost', matcher: URIMatcher.M_DOMAIN_TYPE }), ['http://localhost/', 'http://localhost/*', 'http://*.localhost/', 'http://*.localhost/*']);
      // A subdomain URI matches every host of its root domain (baseDomainMatch), so the patterns must cover the root domain
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://mail.google.com', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://google.com/', '*://google.com/*', '*://*.google.com/', '*://*.google.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://login.shop.domain.co.uk/path', matcher: URIMatcher.M_DOMAIN_TYPE }), ['*://domain.co.uk/', '*://domain.co.uk/*', '*://*.domain.co.uk/', '*://*.domain.co.uk/*']);

      // HOST
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://www.domain.com', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'www.domain.com', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'sd.domain.com', matcher: URIMatcher.M_HOST_TYPE }), ['*://sd.domain.com/', '*://sd.domain.com/*', '*://www.sd.domain.com/', '*://www.sd.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'domain.com', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com:8123', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com:8123/', '*://domain.com:8123/*', '*://www.domain.com:8123/', '*://www.domain.com:8123/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com:8123/path', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com:8123/', '*://domain.com:8123/*', '*://www.domain.com:8123/', '*://www.domain.com:8123/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com:443', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://domain.com:80', matcher: URIMatcher.M_HOST_TYPE }), ['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10', matcher: URIMatcher.M_HOST_TYPE }), ['http://10.10.10.10/', 'http://10.10.10.10/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '127.0.0.1', matcher: URIMatcher.M_HOST_TYPE }), ['http://127.0.0.1/', 'http://127.0.0.1/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10:80', matcher: URIMatcher.M_HOST_TYPE }), ['http://10.10.10.10:80/', 'http://10.10.10.10:80/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '127.0.0.1:8123', matcher: URIMatcher.M_HOST_TYPE }), ['http://127.0.0.1:8123/', 'http://127.0.0.1:8123/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '127.0.0.1:443', matcher: URIMatcher.M_HOST_TYPE }), ['http://127.0.0.1/', 'http://127.0.0.1/*']); // because 443 is the default port for https and we add https protocol if not present
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://localhost', matcher: URIMatcher.M_HOST_TYPE }), ['http://localhost/', 'http://localhost/*']);

      // START_WITH
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://www.domain.com', matcher: URIMatcher.M_START_WITH_TYPE }), ['https://domain.com/*', 'https://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com', matcher: URIMatcher.M_START_WITH_TYPE }), ['https://domain.com/*', 'https://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'www.domain.com', matcher: URIMatcher.M_START_WITH_TYPE }), ['https://domain.com/*', 'https://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'domain.com', matcher: URIMatcher.M_START_WITH_TYPE }), ['https://domain.com/*', 'https://www.domain.com/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10', matcher: URIMatcher.M_START_WITH_TYPE }), ['http://10.10.10.10/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10:80', matcher: URIMatcher.M_START_WITH_TYPE }), ['http://10.10.10.10:80/*']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://localhost', matcher: URIMatcher.M_START_WITH_TYPE }), ['http://localhost/*']);

      // EXACT
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://www.domain.com', matcher: URIMatcher.M_EXACT_TYPE }), ['https://www.domain.com/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'https://domain.com', matcher: URIMatcher.M_EXACT_TYPE }), ['https://domain.com/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'www.domain.com', matcher: URIMatcher.M_EXACT_TYPE }), ['https://www.domain.com/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'domain.com', matcher: URIMatcher.M_EXACT_TYPE }), ['https://domain.com/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10', matcher: URIMatcher.M_EXACT_TYPE }), ['http://10.10.10.10/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: '10.10.10.10/test', matcher: URIMatcher.M_EXACT_TYPE }), ['http://10.10.10.10/test', 'http://10.10.10.10/test/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://localhost', matcher: URIMatcher.M_EXACT_TYPE }), ['http://localhost/']);
      assert.deepEqual(URIMatcher.generateDocumentUrlPatterns({ text: 'http://localhost/test', matcher: URIMatcher.M_EXACT_TYPE }), ['http://localhost/test', 'http://localhost/test/']);
    });
  });

  describe('generateTrackerDocumentUrlPatterns', () => {
    const trackerPatterns = (text, matcher) => URIMatcher.generateTrackerDocumentUrlPatterns({ text, matcher });

    /**
    * Tells whether a URL is matched by a match pattern, the way Chromium and Firefox do it: the path of the
    * pattern is compared with the path and query of the URL, '*' stands for any text.
    * @param {string} pattern - The match pattern.
    * @param {string} url - The URL.
    * @return {boolean} True when the pattern matches the URL.
    */
    const matchesPattern = (pattern, url) => {
      const parsed = new URL(url);
      const expression = pattern.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');

      return new RegExp(`^${expression}$`).test(`${parsed.origin}${parsed.pathname}${parsed.search}`);
    };

    const shownOn = (text, matcher, url) => [
      ...URIMatcher.generateDocumentUrlPatterns({ text, matcher }),
      ...trackerPatterns(text, matcher)
    ].some(pattern => matchesPattern(pattern, url));

    it('shows an Exact item on its page opened with tracking parameters, like exactMatch', () => {
      const pages = [
        'https://a.com/login?utm_source=newsletter',
        'https://a.com/login?utm_source=x&utm_medium=y&utm_campaign=z',
        'https://a.com/login/?gclid=abc',
        'https://a.com/login?fbclid=abc&msclkid=def'
      ];

      pages.forEach(page => {
        assert.isTrue(URIMatcher.exactMatch('https://a.com/login', page), page);
        assert.isTrue(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, page), page);
      });

      assert.isTrue(shownOn('https://a.com', URIMatcher.M_EXACT_TYPE, 'https://a.com/?utm_source=x'));
    });

    it('shows an Exact item saved with a query when tracking parameters come before or after it', () => {
      assert.isTrue(shownOn('https://a.com/login?tab=1', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?tab=1&fbclid=abc'));
      assert.isTrue(shownOn('https://a.com/login?tab=1', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?utm_source=x&tab=1'));
    });

    it('does not show an Exact item for another parameter, another path or another host', () => {
      assert.isFalse(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?tab=1'));
      assert.isFalse(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?my_utm_source=x'));
      assert.isFalse(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, 'https://a.com/login/other?utm_source=x'));
      assert.isFalse(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, 'https://b.com/login?utm_source=x'));
      assert.isFalse(shownOn('https://a.com/login?tab=1', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?tab=2&utm_source=x'));
    });

    it('shows an Exact item when tracking parameters sit between the saved ones or in several places', () => {
      const saved = 'https://a.com/login?a=1&b=2';

      [
        'https://a.com/login?a=1&utm_source=x&b=2',
        'https://a.com/login?a=1&utm_source=x&utm_medium=y&b=2',
        'https://a.com/login?utm_source=x&a=1&b=2&fbclid=y',
        'https://a.com/login?utm_source=x&a=1&gclid=y&b=2&fbclid=z',
        'https://a.com/login?a=1&b=2&msclkid=y'
      ].forEach(page => {
        assert.isTrue(URIMatcher.exactMatch(saved, page), page);
        assert.isTrue(shownOn(saved, URIMatcher.M_EXACT_TYPE, page), page);
      });

      assert.isTrue(shownOn('https://a.com/login?tab=1', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?utm_source=x&tab=1&fbclid=y'));
    });

    it('shows an Exact item when the tracking parameters are written in uppercase', () => {
      [
        'https://a.com/login?UTM_SOURCE=newsletter',
        'https://a.com/login?UTM_SOURCE=x&UTM_MEDIUM=y',
        'https://a.com/login/?GCLID=abc',
        'https://a.com/login?FBCLID=abc'
      ].forEach(page => {
        assert.isTrue(URIMatcher.exactMatch('https://a.com/login', page), page);
        assert.isTrue(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, page), page);
      });

      assert.isTrue(shownOn('https://a.com/login?a=1&b=2', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?a=1&UTM_CAMPAIGN=x&b=2'));
    });

    it('shows an Exact item when the tracking parameters are written in any mix of letter case', () => {
      [
        'https://a.com/login?Utm_Source=newsletter',
        'https://a.com/login?uTm_sOuRcE=x&UTM_medium=y',
        'https://a.com/login?utm_Campaign=x',
        'https://a.com/login/?GcLiD=abc',
        'https://a.com/login?DClid=abc',
        'https://a.com/login?FbClId=abc',
        'https://a.com/login?MsClkId=abc',
        'https://a.com/login?TwClid=abc',
        'https://a.com/login?LmsId=abc',
        'https://a.com/login?Mc_Eid=abc&mC_cId=def'
      ].forEach(page => {
        assert.isTrue(URIMatcher.exactMatch('https://a.com/login', page), page);
        assert.isTrue(shownOn('https://a.com/login', URIMatcher.M_EXACT_TYPE, page), page);
      });

      assert.isTrue(shownOn('https://a.com/login?a=1&b=2', URIMatcher.M_EXACT_TYPE, 'https://a.com/login?a=1&Utm_Source=x&b=2&FbClid=y'));
      assert.isTrue(shownOn('https://a.com/app?tab=1', URIMatcher.M_START_WITH_TYPE, 'https://a.com/app?Utm_Source=x&tab=1'));
    });

    it('lists every letter case of a text', () => {
      assert.sameMembers(URIMatcher.getLetterCaseVariants('ab'), ['ab', 'aB', 'Ab', 'AB']);
      assert.sameMembers(URIMatcher.getLetterCaseVariants('m_1'), ['m_1', 'M_1']);
      assert.deepEqual(URIMatcher.getLetterCaseVariants(''), ['']);
    });

    it('never shows an item saved with parameters on a page that lacks one of them or has them in another order', () => {
      const saved = 'https://a.com/login?a=1&b=2';

      assert.isFalse(shownOn(saved, URIMatcher.M_EXACT_TYPE, 'https://a.com/login?a=1&utm_source=x'));
      assert.isFalse(shownOn(saved, URIMatcher.M_EXACT_TYPE, 'https://a.com/login?utm_source=x&b=2'));
      assert.isFalse(shownOn(saved, URIMatcher.M_EXACT_TYPE, 'https://a.com/login?b=2&utm_source=x&a=1'));
      assert.isFalse(shownOn(saved, URIMatcher.M_EXACT_TYPE, 'https://a.com/login?a=1&c=3&b=2'));
      assert.isFalse(shownOn(saved, URIMatcher.M_EXACT_TYPE, 'https://a.com/login?a=1&b=2&c=3'));
    });

    it('builds one pattern per beginning of a tracking parameter, letter case and place it can take', () => {
      const pieces = URIMatcher.getTrackerPatternPieces();

      assert.lengthOf(pieces, 60);
      assert.lengthOf(new Set(pieces), 60);
      assert.includeMembers(pieces, ['utm_*', 'UTM_*', 'Utm_*', 'uTm_*', 'gcl*', 'GcL*', 'dcl*', 'fbc*', 'FbC*', 'msc*', 'twc*', 'lms*', 'mc_*', 'Mc_*', 'mC_*', 'MC_*']);
      assert.lengthOf(trackerPatterns('https://a.com', URIMatcher.M_EXACT_TYPE), pieces.length);
      assert.lengthOf(trackerPatterns('https://a.com/login', URIMatcher.M_EXACT_TYPE), pieces.length * 2);
      assert.lengthOf(trackerPatterns('https://a.com/login?tab=1', URIMatcher.M_EXACT_TYPE), pieces.length * 2 * 2);
      assert.lengthOf(trackerPatterns('https://a.com/login?a=1&b=2', URIMatcher.M_EXACT_TYPE), pieces.length * 2 * 3);
      assert.include(trackerPatterns('https://a.com/login', URIMatcher.M_EXACT_TYPE), 'https://a.com/login?utm_*');
      assert.include(trackerPatterns('https://a.com/login', URIMatcher.M_EXACT_TYPE), 'https://a.com/login/?gcl*');
      assert.include(trackerPatterns('https://a.com/login?a=1&b=2', URIMatcher.M_EXACT_TYPE), 'https://a.com/login?a=1&utm_*&b=2*');
      assert.include(trackerPatterns('https://a.com/login?a=1&b=2', URIMatcher.M_EXACT_TYPE), 'https://a.com/login?a=1&b=2&FBC*');
    });

    it('ignores the tracking parameters saved in the address itself', () => {
      assert.deepEqual(trackerPatterns('https://a.com/login?utm_source=saved', URIMatcher.M_EXACT_TYPE), trackerPatterns('https://a.com/login', URIMatcher.M_EXACT_TYPE));
    });

    it('shows a StartsWith item saved with a query when tracking parameters come before it or inside it', () => {
      assert.isTrue(shownOn('https://a.com/app?tab=1', URIMatcher.M_START_WITH_TYPE, 'https://a.com/app?utm_source=x&tab=1&more=2'));
      assert.isTrue(shownOn('https://a.com/app?tab=1', URIMatcher.M_START_WITH_TYPE, 'https://a.com/app?UTM_SOURCE=x&tab=1'));
      assert.isTrue(shownOn('https://a.com/app?a=1&b=2', URIMatcher.M_START_WITH_TYPE, 'https://a.com/app?a=1&gclid=x&b=2&more=3'));
      assert.isTrue(URIMatcher.prefixMatch('https://a.com/app?a=1&b=2', 'https://a.com/app?a=1&gclid=x&b=2&more=3'));
      assert.isFalse(shownOn('https://a.com/app?tab=1', URIMatcher.M_START_WITH_TYPE, 'https://a.com/app?utm_source=x&tab=2'));
    });

    it('adds nothing where the base patterns already cover every query', () => {
      assert.deepEqual(trackerPatterns('https://a.com/app', URIMatcher.M_START_WITH_TYPE), []);
      assert.deepEqual(trackerPatterns('https://a.com', URIMatcher.M_DOMAIN_TYPE), []);
      assert.deepEqual(trackerPatterns('https://a.com', URIMatcher.M_HOST_TYPE), []);
    });
  });
});
