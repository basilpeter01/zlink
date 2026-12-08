const SHORT_ID_REGEX = /^[0-9a-zA-Z]+$/;

export function validateUrl(input, baseUrl) {
  if (!input || typeof input !== 'string') {
    throw new Error('Please provide a URL.');
  }

  let parsed;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Only http:// and https:// are allowed.`);
  }

  if (baseUrl) {
    try {
      const base = new URL(baseUrl);
      if (parsed.hostname.toLowerCase() === base.hostname.toLowerCase()) {
        throw new Error(`Refusing to shorten a self-referential URL (${base.hostname}).`);
      }
    } catch (err) {
      if (err.message.startsWith('Refusing to shorten')) throw err;
    }
  }

  return parsed.href;
}

export function validateShortId(shortId) {
  if (!shortId || !SHORT_ID_REGEX.test(shortId)) {
    throw new Error(`Invalid short ID: "${shortId}". Must contain only 0-9, a-z, A-Z.`);
  }
  return shortId;
}

