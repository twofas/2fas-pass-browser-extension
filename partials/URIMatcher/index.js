// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { parseDomain, ParseResultType } from 'parse-domain';
import { URL_REGEX, IP_REGEX } from '@/constants';

// FUTURE - Check if TwoFasError works here

/**
* Class for matching and normalizing URIs.
* @module URIMatcher
*/
class URIMatcher {
  static URL_REGEX = URL_REGEX;
  static IP_REGEX = IP_REGEX;
  // A service URL that ends inside the host (no path, query or fragment) may only be
  // followed by the end of the host: 'https://example.com' must not match 'https://example.com.evil.com'.
  static AUTHORITY_ONLY_REGEX = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*$/;
  static PLAIN_HOSTNAME_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;
  static AUTHORITY_END_CHARS = new Set(['/', '?', '#']);
  static TRACKERS = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'dclid', 'fbclid', 'msclkid', 'twclid', 'lmsid', 'mc_eid', 'mc_cid']);

  static ADDITIONAL_PROTOCOLS = {
    chrome: new Set(['about:', 'chrome-extension:', 'chrome:']),
    firefox: new Set(['about:', 'moz-extension:']),
    opera: new Set(['about:', 'chrome-extension:', 'chrome:', 'opera:']),
    edge: new Set(['about:', 'chrome-extension:', 'chrome:', 'edge:']),
    safari: new Set(['about:', 'safari-extension:'])
  };

  static PROTOCOL_REGEX = {
    chrome: /^(about|chrome-extension|chrome)?:/i,
    firefox: /^(about|moz-extension)?:/i,
    opera: /^(about|chrome-extension|chrome|opera)?:/i,
    edge: /^(about|chrome-extension|chrome|edge)?:/i,
    safari: /^(about|safari-extension)?:/i
  };

  static BAD_PARSE_DOMAIN_TYPES = new Set([ParseResultType.Invalid, ParseResultType.Reserved, ParseResultType.NotListed]);

  static M_DOMAIN_TYPE = 0;
  static M_HOST_TYPE = 1;
  static M_START_WITH_TYPE = 2;
  static M_EXACT_TYPE = 3;

  static NORMALIZE_URL_CACHE = new Map();
  static NORMALIZE_URL_CACHE_LIMIT = 500;

  static MATCHER_FUNCTIONS = {
    [this.M_DOMAIN_TYPE]: this.baseDomainMatch.bind(this),
    [this.M_HOST_TYPE]: this.hostMatch.bind(this),
    [this.M_START_WITH_TYPE]: this.prefixMatch.bind(this),
    [this.M_EXACT_TYPE]: this.exactMatch.bind(this)
  };

  static BreakException = {};
  
  static isText (text) {
    return typeof text === 'string';
  }

  static hasStandardProtocol (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    url = url.toLowerCase();

    return url.startsWith('http://') || url.startsWith('https://');
  }

  static prependProtocol (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    if (this.hasStandardProtocol(url)) {
      return url;
    }

    const cleanedUrl = url.replace(/^[^\p{L}\p{N}]+/u, '');

    if (this.PROTOCOL_REGEX[import.meta.env.BROWSER || 'chrome'].test(cleanedUrl)) {
      return cleanedUrl;
    }

    return 'https://' + cleanedUrl;
  }

  static isUrl (url, internalProtocols = false) {
    if (url.length <= 0) {
      return false;
    }

    if (/\s/.test(url)) {
      return false;
    }

    const hasHttpProtocol = this.hasStandardProtocol(url);

    if (hasHttpProtocol) {
      return true;
    }

    if (this.URL_REGEX.test(url) || this.IP_REGEX.test(url)) {
      let prependedUrl = url;

      if (!hasHttpProtocol) {
        prependedUrl = this.prependProtocol(url);
      }

      try {
        const urlObj = new URL(prependedUrl);
        const parsedDomain = parseDomain(urlObj.hostname);

        if (parsedDomain?.type === ParseResultType.Ip || parsedDomain?.type === ParseResultType.Listed) {
          return true;
        }

        return false;
      } catch {
        if (prependedUrl === url) {
          return true;
        } else {
          return false;
        }
      }
    } else {
      if (internalProtocols) {
        return this.PROTOCOL_REGEX[import.meta.env.BROWSER || 'chrome'].test(url);
      } else {
        return false;
      }
    }
  }

  static isIp (url) { // FUTURE - Check IPv6 when supported
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    if (!IP_REGEX.test(url)) {
      return false;
    }

    let normalizedUrl, urlObj;

    try {
      normalizedUrl = this.normalizeUrl(url);
    } catch {
      return false;
    }

    try {
      urlObj = new URL(normalizedUrl);
    } catch {
      return false;
    }

    if (!urlObj || !urlObj.hostname) {
      return false;
    }

    const parsedDomain = parseDomain(urlObj.hostname);

    if (parsedDomain?.type === ParseResultType.Ip) {
      return true;
    }

    return false;
  }

  static trimText (text) {
    if (!this.isText(text) || !text.trim || typeof text?.trim !== 'function') {
      throw new Error('Parameter is not a string');
    }

    return text.trim();
  }

  static ignoreWWW (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    return url.replace(/(https?:\/\/)(www\.)/, '$1');
  }

  /**
  * Removes the tracking parameters (utm_*, gclid, fbclid, …) from the query of a URL, so a link opened from a
  * campaign still matches the saved address. Every other parameter is kept exactly as written, in its order.
  * @param {string} url - The URL.
  * @return {string} The URL without tracking parameters; without the '?' when no parameter is left.
  */
  static removeTrackers (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    const queryStart = url.indexOf('?');
    const hashStart = url.indexOf('#');

    if (queryStart === -1 || (hashStart !== -1 && hashStart < queryStart)) {
      return url;
    }

    const queryEnd = hashStart === -1 ? url.length : hashStart;
    const keptParameters = url.slice(queryStart + 1, queryEnd).split('&').filter(parameter => {
      const rawKey = parameter.split('=')[0];
      let key = rawKey;

      try {
        key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      } catch {}

      return !this.TRACKERS.has(key.toLowerCase());
    });

    return `${url.slice(0, queryStart)}${keptParameters.length > 0 ? `?${keptParameters.join('&')}` : ''}${url.slice(queryEnd)}`;
  }

  /**
  * Normalizes a URL for the matchers that compare its query (StartsWith, Exact): tracking parameters do not count.
  * @param {string} url - The URL.
  * @param {boolean} [internalProtocols=false] - Whether browser-internal protocols are valid.
  * @return {string} The normalized URL without tracking parameters.
  */
  static normalizeUrlWithoutTrackers (url, internalProtocols = false) {
    return this.removeTrailingChars(this.removeTrackers(this.normalizeUrl(url, internalProtocols)));
  }

  static removeTrailingChars (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    // Don't modify protocol-only strings like 'https://' or 'chrome-extension://'
    // Check if the URL is just a protocol (ends with :// or :/)
    if (/^[a-z][a-z0-9+.-]*:\/?\/?$/i.test(url)) {
      return url;
    }

    return url.replace(/\/(\?|#)*$/, '');
  }

  static getLowerCaseURLWithoutPort (url) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }

    let urlObj;

    try {
      urlObj = new URL(url);
    } catch {
      throw new Error('Parameter is not a valid URL');
    }

    const { hostname, protocol, port, pathname, search, hash } = urlObj;
    const lowerCaseHostname = hostname?.toLowerCase();

    return `${protocol}//${lowerCaseHostname}${port ? `:${port}` : ''}${pathname}${search}${hash}`;
  }

  static normalizeIDN (url, internalProtocols = false, skipValidation = false) {
    if (!skipValidation) {
      if (!this.isText(url)) {
        throw new Error('Parameter is not a string');
      }

      if (!this.isUrl(url, internalProtocols)) {
        throw new Error('Parameter is not a valid URL');
      }
    }

    return new URL(url).href;
  }

  static normalizeUrl (url, internalProtocols = false) {
    if (!this.isText(url)) {
      throw new Error('Parameter is not a string');
    }
    
    const trimmed = this.trimText(url);

    const cacheKey = `${internalProtocols ? 1 : 0}|${trimmed}`;
    const cachedResult = this.NORMALIZE_URL_CACHE.get(cacheKey);

    if (cachedResult !== undefined) {
      return cachedResult;
    }

    if (!this.isUrl(trimmed, internalProtocols)) {
      throw new Error('Parameter is not a valid URL');
    }

    const prepended = this.prependProtocol(trimmed);
    let normalizedIDN;
    
    try {
      normalizedIDN = this.normalizeIDN(prepended, internalProtocols, true);
    } catch {
      throw new Error('Parameter is not a valid URL');
    }

    const lowerCaseURLWithoutPort = this.getLowerCaseURLWithoutPort(normalizedIDN);
    const urlWithoutTrailingChars = this.removeTrailingChars(lowerCaseURLWithoutPort);

    if (this.NORMALIZE_URL_CACHE.size >= this.NORMALIZE_URL_CACHE_LIMIT) {
      const oldestKey = this.NORMALIZE_URL_CACHE.keys().next().value;
      this.NORMALIZE_URL_CACHE.delete(oldestKey);
    }

    this.NORMALIZE_URL_CACHE.set(cacheKey, urlWithoutTrailingChars);

    return urlWithoutTrailingChars;
  }

  /**
  * Prepares the page address for the Domain matcher: the normalized address, its URL object and its host split into
  * the domain and the public suffix. Each part is worked out when first asked for and only once, so matching many
  * saved addresses against one page does that work a single time. The result lives in the caller's scope only;
  * nothing is stored on the class.
  * @param {string} browserUrl - The page address.
  * @param {boolean} [internalProtocols=false] - Whether browser internal protocols are allowed.
  * @return {{ getNormalized: Function, getUrl: Function, getParsed: Function, getDomainSuffix: Function }} The prepared page address.
  */
  static prepareBrowserDomain (browserUrl, internalProtocols = false) {
    let normalized, url, parsed, domainSuffix;

    const getNormalized = () => {
      if (normalized === undefined) {
        normalized = this.ignoreWWW(this.normalizeUrl(browserUrl, internalProtocols));
      }

      return normalized;
    };

    const getUrl = () => {
      if (url === undefined) {
        try {
          url = new URL(getNormalized());
        } catch {
          url = null;
        }
      }

      return url;
    };

    const getParsed = () => {
      if (parsed === undefined) {
        parsed = parseDomain(getUrl().hostname);
      }

      return parsed;
    };

    // ".domain.suffix" of a page whose host is a plain, listed domain name; null for anything else (an IP address,
    // an internal page, an unknown suffix, a host with unusual characters), where no shortcut is taken.
    const getDomainSuffix = () => {
      if (domainSuffix === undefined) {
        const page = getParsed();
        const isPlainListed = page?.type === ParseResultType.Listed && this.isText(page.domain) && page.domain.length > 0 && Array.isArray(page.topLevelDomains) && page.topLevelDomains.length > 0 && this.PLAIN_HOSTNAME_REGEX.test(getUrl().hostname);

        domainSuffix = isPlainListed ? `.${page.domain}.${page.topLevelDomains.join('.')}` : null;
      }

      return domainSuffix;
    };

    return { getNormalized, getUrl, getParsed, getDomainSuffix };
  }

  static baseDomainMatch (serviceUrl, browserUrl, internalProtocols = false, preparedBrowser = null) {
    const browser = preparedBrowser || this.prepareBrowserDomain(browserUrl, internalProtocols);
    const normalizedServiceUrl = this.ignoreWWW(this.normalizeUrl(serviceUrl, internalProtocols));
    const normalizedBrowserUrl = browser.getNormalized();

    if (normalizedServiceUrl === normalizedBrowserUrl) {
      return true;
    }

    let serviceUrlObj;

    try {
      serviceUrlObj = new URL(normalizedServiceUrl);
    } catch {
      return false;
    }

    const browserUrlObj = browser.getUrl();

    if (!browserUrlObj) {
      return false;
    }

    if (serviceUrlObj.hostname === browserUrlObj.hostname) {
      return true;
    }

    // Two hosts with the same domain and public suffix both end with ".domain.suffix" (or one is "domain.suffix"
    // itself). A saved host that does not end with the page's one cannot match, so it is not split at all (most
    // saved addresses belong to other sites). A host that does end with it is still split and compared in full below.
    const browserDomainSuffix = browser.getDomainSuffix();

    if (
      browserDomainSuffix &&
      this.PLAIN_HOSTNAME_REGEX.test(serviceUrlObj.hostname) &&
      !serviceUrlObj.hostname.endsWith(browserDomainSuffix) &&
      `.${serviceUrlObj.hostname}` !== browserDomainSuffix
    ) {
      return false;
    }

    const serviceUrlParsed = parseDomain(serviceUrlObj.hostname);
    const browserUrlParsed = browser.getParsed();

    if (serviceUrlParsed.type === ParseResultType.Ip || browserUrlParsed.type === ParseResultType.Ip) {
      return serviceUrlParsed.hostname === browserUrlParsed.hostname;
    }

    if (this.BAD_PARSE_DOMAIN_TYPES.has(serviceUrlParsed?.type) || this.BAD_PARSE_DOMAIN_TYPES.has(browserUrlParsed?.type)) {
      if (
        !this.ADDITIONAL_PROTOCOLS[import.meta.env.BROWSER || 'chrome'].has(serviceUrlObj?.protocol) ||
        !this.ADDITIONAL_PROTOCOLS[import.meta.env.BROWSER || 'chrome'].has(browserUrlObj?.protocol)
      ) {
        return false;
      } else {
        return serviceUrlObj?.origin === browserUrlObj?.origin;
      }
    }

    return serviceUrlParsed?.domain === browserUrlParsed?.domain && serviceUrlParsed?.topLevelDomains?.join('.') === browserUrlParsed?.topLevelDomains?.join('.');
  }

  static hostMatch (serviceUrl, browserUrl, internalProtocols = false) {
    const normalizedServiceUrl = this.ignoreWWW(this.normalizeUrl(serviceUrl, internalProtocols));
    const normalizedBrowserUrl = this.ignoreWWW(this.normalizeUrl(browserUrl, internalProtocols));

    if (normalizedServiceUrl === normalizedBrowserUrl) {
      return true;
    }

    let serviceUrlObj, browserUrlObj;

    try {
      serviceUrlObj = new URL(normalizedServiceUrl);
      browserUrlObj = new URL(normalizedBrowserUrl);
    } catch {
      return false;
    }

    return serviceUrlObj.host === browserUrlObj.host;
  }

  static prefixMatch (serviceUrl, browserUrl, internalProtocols = false) {
    const normalizedServiceUrl = this.ignoreWWW(this.normalizeUrlWithoutTrackers(serviceUrl, internalProtocols));
    const normalizedBrowserUrl = this.ignoreWWW(this.normalizeUrlWithoutTrackers(browserUrl, internalProtocols));

    if (!normalizedBrowserUrl.startsWith(normalizedServiceUrl)) {
      return false;
    }

    if (normalizedBrowserUrl.length === normalizedServiceUrl.length || !this.AUTHORITY_ONLY_REGEX.test(normalizedServiceUrl)) {
      return true;
    }

    return this.AUTHORITY_END_CHARS.has(normalizedBrowserUrl[normalizedServiceUrl.length]);
  }

  static exactMatch (serviceUrl, browserUrl, internalProtocols = false) {
    return this.normalizeUrlWithoutTrackers(serviceUrl, internalProtocols) === this.normalizeUrlWithoutTrackers(browserUrl, internalProtocols);
  }

  static getMatchedAccounts (items, tabUrl) {
    if (!this.isText(tabUrl)) {
      throw new Error('Parameter tabUrl is not a string');
    }
    
    if (!Array.isArray(items)) {
      throw new Error('Parameter items is not an array');
    }
    
    if (!this.isUrl(tabUrl, true)) {
      throw new Error('Parameter tabUrl is not a valid URL');
    }
    
    if (items.length <= 0) {
      return [];
    }

    const domainCredentials = [];
    const preparedBrowser = this.prepareBrowserDomain(tabUrl, true);

    try {
      items.forEach(item => {
        if (!item?.content?.uris || !Array.isArray(item?.content?.uris) || item?.content?.uris?.length <= 0) {
          return;
        }

        let itemUrls;

        try {
          itemUrls = this.recognizeURIs(item.content.uris, true)?.urls;
        } catch {
          // FUTURE - Log error?
          return;
        }

        if (!itemUrls || itemUrls.length <= 0) {
          return;
        }

        itemUrls.forEach(uri => {
          const { matcher, text } = uri;

          if (
            (!Number.isInteger(matcher) || matcher < URIMatcher.M_DOMAIN_TYPE || matcher > URIMatcher.M_EXACT_TYPE) ||
            (!this.isText(text) || text.length <= 0) ||
            (!this.isUrl(text, true))
          ) {
            return;
          }

          const matcherFunction = this.MATCHER_FUNCTIONS[matcher];
          
          if (matcherFunction && matcherFunction(text, tabUrl, true, preparedBrowser)) {
            domainCredentials.push(item);
          }
        });
      });
    } catch (e) {
      if (e !== this.BreakException) {
        throw e;
      }
    }

    const map = new Map();
    domainCredentials.forEach(obj => {
      if (!map.has(obj.id)) {
        map.set(obj.id, obj);
      }
    });

    const result = Array.from(map.values());
    map.clear();
    return result;
  }

  static recognizeURIs (uris, internalProtocols = false) {
    if (Array.isArray(uris) === false) {
      throw new Error('Parameter is not an array');
    }

    const response = { urls: [], others: [] };

    if (uris.length <= 0) {
      return response;
    }

    const seenUrls = new Set();
    const seenOthers = new Set();

    try {
      uris.forEach(uri => {
        const { text } = uri;
        
        if (!this.isText(text) || text.length <= 0) {
          throw this.BreakException;
        }

        if (this.isUrl(text, internalProtocols)) {
          try {
            uri.text = this.normalizeUrl(text, internalProtocols);

            if (!seenUrls.has(uri.text)) {
              seenUrls.add(uri.text);
              response.urls.push(uri);
            }
          } catch {
            if (!seenOthers.has(uri.text)) {
              seenOthers.add(uri.text);
              response.others.push(uri);
            }
          }
        } else {
          if (!seenOthers.has(uri.text)) {
            seenOthers.add(uri.text);
            response.others.push(uri);
          }
        }
      });
    } catch (e) {
      if (e !== this.BreakException) {
        throw e;
      }
    } finally {
      seenUrls.clear();
      seenOthers.clear();
    }

    return response;
  }

  /**
  * Removes the port from a match pattern.
  * @param {string} pattern - The match pattern.
  * @return {string} The match pattern without a port.
  */
  static removePatternPort (pattern) {
    return pattern.replace(/^([a-z*]+:\/\/(?:\[[^\]]*\]|[^/:]+)):\d+/i, '$1');
  }

  /**
  * Generates the document URL patterns of a URI for the context menu of the current browser.
  * @param {Object} uri - The URI object ({ text, matcher }).
  * @return {string[]} The match patterns.
  */
  static generateDocumentUrlPatterns (uri) {
    const patterns = this.generateDocumentUrlPatternsWithPort(uri);

    // Safari rejects a pattern with a port (the whole menu item is then refused) and matches hosts without it.
    if (import.meta.env.BROWSER !== 'safari') {
      return patterns;
    }

    return [...new Set(patterns.map(pattern => this.removePatternPort(pattern)))];
  }

  /**
  * Lists every way of writing a text in lowercase and uppercase letters ('ab' → 'ab', 'aB', 'Ab', 'AB').
  * Characters without a case (digits, '_') are kept.
  * @param {string} text - The text.
  * @return {string[]} The variants.
  */
  static getLetterCaseVariants (text) {
    let variants = [''];

    for (const character of text) {
      const lower = character.toLowerCase();
      const upper = character.toUpperCase();
      const choices = lower === upper ? [character] : [lower, upper];

      variants = variants.flatMap(variant => choices.map(choice => variant + choice));
    }

    return variants;
  }

  /**
  * Lists the pattern pieces that stand for a tracking parameter in a match pattern. A match pattern compares
  * letter case and the matchers do not, so a piece is the beginning of the parameter name in every letter case,
  * followed by '*': 'utm_*' for the utm_ family, 'mc_*' for mc_eid and mc_cid, the first three letters for the
  * click identifiers ('gcl*' for gclid). Whole names in every letter case would take hundreds of patterns for
  * each address. A piece can match another parameter that starts the same way; the click on the menu entry is
  * checked with the matcher itself (isLoginForPage).
  * @return {string[]} The pattern pieces.
  */
  static getTrackerPatternPieces () {
    const beginnings = new Set();

    this.TRACKERS.forEach(tracker => {
      const separator = tracker.indexOf('_');

      beginnings.add(separator !== -1 && separator <= 3 ? tracker.slice(0, separator + 1) : tracker.slice(0, 3));
    });

    return [...beginnings].flatMap(beginning => this.getLetterCaseVariants(beginning).map(variant => `${variant}*`));
  }

  /**
  * Generates the extra document URL patterns that show an item on its page opened with tracking parameters. The
  * Exact and StartsWith matchers ignore those parameters (removeTrackers), but a match pattern compares the query
  * too, so the base patterns would hide the item there. A match pattern cannot say "only tracking parameters".
  * Each of these patterns names the place of the first tracking parameter: before the saved parameters, between
  * two of them or after the last one. The saved parameters before it must be there exactly, the ones after it
  * must follow in order, with anything in between (more tracking parameters, as far as a pattern can tell). So a
  * pattern can match a page the matcher rejects, but only one that carries a tracking parameter; the click on the
  * menu entry is checked with the matcher itself (isLoginForPage). Safari matches patterns without the query, so
  * it needs none.
  * @param {Object} uri - The URI object ({ text, matcher }).
  * @return {string[]} The match patterns; empty for the matchers whose base patterns already cover every query.
  */
  static generateTrackerDocumentUrlPatterns (uri) {
    if (import.meta.env.BROWSER === 'safari' || (uri?.matcher !== this.M_EXACT_TYPE && uri?.matcher !== this.M_START_WITH_TYPE)) {
      return [];
    }

    if (!this.isText(uri?.text) || uri.text.length <= 0) {
      return [];
    }

    const isExact = uri.matcher === this.M_EXACT_TYPE;
    const textWithoutTrackers = this.removeTrackers(this.normalizeUrl(uri.text));
    const basePatterns = this.generateDocumentUrlPatternsWithPort({ text: textWithoutTrackers, matcher: uri.matcher });
    const trackerPieces = this.getTrackerPatternPieces();
    const patterns = new Set();

    basePatterns.forEach(basePattern => {
      const queryStart = basePattern.indexOf('?');

      if (queryStart === -1) {
        // A StartsWith pattern without a query ends with '*' and matches every query already.
        if (isExact) {
          trackerPieces.forEach(piece => patterns.add(`${basePattern}?${piece}`));
        }

        return;
      }

      const head = basePattern.slice(0, queryStart);
      // A StartsWith pattern ends with '*': the saved query is a prefix and whatever follows it is covered by the base pattern.
      const savedParameters = basePattern.slice(queryStart + 1).replace(/\*$/, '').split('&');
      const lastPosition = isExact ? savedParameters.length : savedParameters.length - 1;

      for (let position = 0; position <= lastPosition; position++) {
        const before = savedParameters.slice(0, position).map(parameter => `${parameter}&`).join('');
        const after = savedParameters.slice(position).map(parameter => `&${parameter}*`).join('');

        trackerPieces.forEach(piece => patterns.add(`${head}?${before}${piece}${after}`));
      }
    });

    return [...patterns];
  }

  /**
  * Generates the document URL patterns of a URI, keeping the port the URI carries.
  * @param {Object} uri - The URI object ({ text, matcher }).
  * @return {string[]} The match patterns.
  */
  static generateDocumentUrlPatternsWithPort (uri) {
    if (
      !uri ||
      typeof uri !== 'object' ||
      Array.isArray(uri)
    ) {
      throw new Error('Parameter is not an object');
    }

    if (
      !uri?.text ||
      !Number.isInteger(uri?.matcher) ||
      uri.matcher < URIMatcher.M_DOMAIN_TYPE || uri.matcher > URIMatcher.M_EXACT_TYPE
    ) {
      throw new Error('Parameter is not a valid URI object');
    }

    if (!this.isText(uri.text) || uri.text.length <= 0) {
      return [];
    }

    const { text, matcher } = uri;
    const normalizedUrl = this.normalizeUrl(text);
    const normalizedUrlWithoutWWW = this.ignoreWWW(normalizedUrl);
    const urlObj = new URL(normalizedUrlWithoutWWW);
    const parsedUrl = parseDomain(urlObj.hostname);
    const isLocalHost = parsedUrl?.type === ParseResultType.Ip || parsedUrl?.hostname === 'localhost';
    // The matchers ignore a leading www, so every pattern is built for the host with and without it.
    const hosts = isLocalHost ? [urlObj.host] : [urlObj.host, `www.${urlObj.host}`];
    const origins = hosts.map(host => `${urlObj.protocol}//${host}`);
    const path = urlObj.pathname === '/' ? '' : urlObj.pathname;
    // Safari matches a pattern against the path only, so a pattern with a query would never match there.
    const query = import.meta.env.BROWSER === 'safari' ? '' : urlObj.search;

    switch (matcher) {
      case this.M_DOMAIN_TYPE: {
        if (parsedUrl?.type === ParseResultType.Ip) {
          return [
            `http://${parsedUrl.hostname}/`,
            `http://${parsedUrl.hostname}/*`,
          ];
        }

        if (parsedUrl.hostname === 'localhost') {
          return [
            `http://${parsedUrl.hostname}/`,
            `http://${parsedUrl.hostname}/*`,
            `http://*.${parsedUrl.hostname}/`,
            `http://*.${parsedUrl.hostname}/*`
          ];
        }

        // Domain matching compares root domains (baseDomainMatch), so a subdomain URI such as
        // mail.google.com also matches accounts.google.com. Build the patterns from the root
        // domain, otherwise the context menu hides items that the popup and overlay offer.
        const rootDomain = parsedUrl?.type === ParseResultType.Listed && parsedUrl?.domain && parsedUrl?.topLevelDomains?.length > 0
          ? `${parsedUrl.domain}.${parsedUrl.topLevelDomains.join('.')}`
          : parsedUrl.hostname;

        return [
          `*://${rootDomain}/`,
          `*://${rootDomain}/*`,
          `*://*.${rootDomain}/`,
          `*://*.${rootDomain}/*`
        ];
      }

      case this.M_HOST_TYPE: {
        if (parsedUrl?.type === ParseResultType.Ip || parsedUrl?.hostname === 'localhost') {
          if (!urlObj?.port || urlObj?.port.length <= 0) {
            return [`http://${parsedUrl.hostname}/`, `http://${parsedUrl.hostname}/*`];
          }

          return [
            `http://${parsedUrl.hostname}${urlObj.port ? `:${urlObj.port}` : ''}/`,
            `http://${parsedUrl.hostname}${urlObj.port ? `:${urlObj.port}` : ''}/*`
          ];
        }

        return hosts.flatMap(host => [`*://${host}/`, `*://${host}/*`]);
      }

      case this.M_START_WITH_TYPE: {
        if (parsedUrl?.type === ParseResultType.Ip) {
          return [`http://${parsedUrl.hostname}${urlObj.port ? `:${urlObj.port}` : ''}/*`];
        }

        if (!path && !query) {
          return origins.map(origin => `${origin}/*`);
        }

        // A prefix matches the page itself, its sub-pages and every longer path, exactly like prefixMatch.
        return origins.map(origin => `${origin}${path || '/'}${query}*`);
      }

      case this.M_EXACT_TYPE: {
        // exactMatch compares the host as the user entered it, so www is neither removed nor added here.
        const exactOrigin = parsedUrl?.type === ParseResultType.Ip
          ? `http://${parsedUrl.hostname}${urlObj.port ? `:${urlObj.port}` : ''}`
          : `${urlObj.protocol}//${new URL(normalizedUrl).host}`;

        if (!path) {
          return [`${exactOrigin}/${query}`];
        }

        // exactMatch ignores a trailing slash, so the page must match with and without it.
        return [`${exactOrigin}${path}${query}`, `${exactOrigin}${path}/${query}`];
      }

      default: {
        return [];
      }
    }
  }
}

export default URIMatcher;
