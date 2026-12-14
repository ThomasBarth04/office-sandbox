'use strict';

/**
 * Path decoding for executable "image" paths.
 *
 * A packed app binary is routinely handed to the server in an encoded
 * form, e.g. as a file:// URL, percent-encoded, quoted, or shell-escaped:
 *
 *   file:///tmp/My%20App.app/Contents/MacOS/My%20App
 *   /tmp/My%20App.app/Contents/MacOS/My%20App
 *   "/tmp/My App.app/Contents/MacOS/My App"
 *   /tmp/My\ App.app/Contents/MacOS/My\ App
 *
 * Opening any of those verbatim fails with ENOENT even though the binary
 * at "/tmp/My App.app/Contents/MacOS/My App" exists: the encoded form is
 * not a file name. decodeImagePath turns the encoded form back into the
 * plain filesystem path, preserving literal spaces, and is idempotent
 * for a path that is already plain.
 */

function percentDecode(value) {
  if (!/%[0-9a-fA-F]{2}/.test(value)) {
    return value;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    // Malformed escapes: only the space escape is certainly meant here;
    // leave every other '%' sequence untouched rather than mangling a
    // file name that legitimately contains one.
    return value.replace(/%20/gi, ' ');
  }
}

function stripSurroundingQuotes(value) {
  if (value.length >= 2) {
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value[value.length - 1] === quote) {
      return value.slice(1, -1);
    }
  }
  // A quoted path followed by arguments, e.g. from a process listing:
  // '"/tmp/My App.app/Contents/MacOS/My App" --flag' -> the quoted part.
  if (value[0] === '"' || value[0] === "'") {
    const closing = value.indexOf(value[0], 1);
    if (closing > 0) {
      return value.slice(1, closing);
    }
  }
  return value;
}

function unescapeShell(value) {
  // Only backslash escapes of characters a shell would escape. A Windows
  // separator (backslash before an ordinary letter) is left alone.
  return value.replace(/\\([ \t'"\\$`(){}\[\]&;<>()|*?~#!])/g, '$1');
}

function decodeFileUrl(value) {
  // file:///path, file:/path, file://localhost/path, file://host/path
  let rest = value.replace(/^file:/i, '');
  let authority = '';
  if (rest.startsWith('//')) {
    const after = rest.slice(2);
    const slash = after.indexOf('/');
    authority = slash === -1 ? after : after.slice(0, slash);
    rest = slash === -1 ? '' : after.slice(slash);
  }
  // Fragment/query are not part of the file name in a file URL passed
  // around as a path reference, but a plain encoded path may contain a
  // literal '?'/'#' file name character only unencoded. For a URL, drop
  // a query/fragment suffix.
  const suffix = rest.search(/[?#]/);
  if (suffix !== -1) {
    rest = rest.slice(0, suffix);
  }
  let decoded = percentDecode(rest);
  // '/C:/...' -> 'C:/...' for a Windows drive in a file URL.
  if (/^\/[A-Za-z]:\//.test(decoded)) {
    decoded = decoded.slice(1);
  }
  if (authority && authority.toLowerCase() !== 'localhost') {
    decoded = `//${authority}${decoded}`;
  }
  return decoded;
}

/**
 * Decode an encoded image/executable path to a plain filesystem path
 * suitable for fs.open & friends. Spaces in the real path are preserved.
 *
 * @param {string|URL} input encoded path, file:// URL, or plain path
 * @returns {string} plain filesystem path
 */
function decodeImagePath(input) {
  if (input == null) {
    return input;
  }
  if (typeof URL !== 'undefined' && input instanceof URL) {
    input = input.protocol === 'file:' ? decodeFileUrl(input.href) : input.pathname || input.href;
    return percentDecode(String(input));
  }
  if (typeof input !== 'string') {
    input = String(input);
  }

  // Trim surrounding whitespace/newlines (e.g. from exec output) without
  // touching spaces inside the path itself.
  let value = input.trim();

  value = stripSurroundingQuotes(value).trim();

  let decoded;
  if (/^file:/i.test(value)) {
    decoded = decodeFileUrl(value);
  } else {
    decoded = percentDecode(unescapeShell(value));
  }

  return decoded.trim();
}

module.exports = decodeImagePath;
module.exports.decodeImagePath = decodeImagePath;
module.exports.decodePath = decodeImagePath;
module.exports.default = decodeImagePath;
