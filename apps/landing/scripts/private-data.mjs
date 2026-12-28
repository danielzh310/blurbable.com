// Used by both the Git index check and the public build. Never report values.
const publicMailboxes = new Set([
  'blurbable.contact@gmail.com',
  'beta@mail.blurbable.com',
]);

export function privateDataIssue(path, bytes) {
  const file = path.replaceAll('\\', '/');
  if (
    /(?:^|\/)(?:private-data|user-requests|privacy-requests|exports|backups)\//i.test(
      file,
    ) ||
    /\.(?:csv|tsv|xlsx?|jsonl|ndjson|log|eml|msg|har|dump|backup|sqlite\w*|db|sql\.gz)$/i.test(
      file,
    ) ||
    /(?:waitlist|signups?|requests?|invitees|subscribers|suppressions)[^/]*\.(?:json|txt|zip|pdf|docx?)$/i.test(
      file,
    ) ||
    /\.(?:sql|psql|pgsql|ddl|dml|pem|key)(?:\.|$)/i.test(file) ||
    /(?:^|\/)(?:backend-runtime|supabase|server)(?:\/|$)/i.test(file) ||
    /(?:^|\/)(?:waitlist-request\.mjs|waitlist\.test\.mjs|features\/checklist\/)/i.test(
      file,
    ) ||
    /(?:^|\/)\.env(?!\.example$)(?:\.|$)/i.test(file)
  )
    return 'private export or environment file';
  // Spreadsheet and PowerShell exports can contain UTF-16 text.
  const text = bytes.toString(
    bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8',
  );
  if (
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s/]+@/i.test(
      text,
    )
  )
    return 'private credential';
  if (
    /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.[\w-]{43}(?![\w-])/i.test(
      text,
    )
  )
    return 'signed waitlist token';
  if (
    /^\s*COPY\s+[\w".]+\s*\([^)]*\)\s+FROM stdin;/im.test(text) ||
    /"(?:requested_at|confirmed_at|address_key|adult_declared|beta_emails_requested|challenge_until|requester_email|contact_message)"\s*:/i.test(
      text,
    ) ||
    /(?:^|,)\s*"?email"?\s*,\s*"?(?:requested_at|confirmed_at|joined_at|adult_declared)"?/im.test(
      text,
    )
  )
    return 'possible waitlist records';

  // Preserve required attribution in the bundled third-party notice.
  if (
    /^(?:apps\/landing\/public\/)?licenses\/third-party-notices\.txt$/.test(
      file,
    )
  )
    return null;
  const addresses = /[\w.+%-]{1,64}@[\w.-]+\.[a-z]{2,}/gi;
  for (const [address] of (file + '\n' + text).matchAll(addresses)) {
    if (publicMailboxes.has(address.toLowerCase())) continue;
    if (/@example\.(?:com|org|net)$|\.(?:test|invalid|example)$/i.test(address))
      continue;
    return 'possible personal email address';
  }
  return null;
}
