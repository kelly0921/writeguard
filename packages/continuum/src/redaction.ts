const secretPatterns: Array<[RegExp, string]> = [
  [/\bAKIA[0-9A-Z]{16}\b/gu, "[REDACTED_AWS_ACCESS_KEY]"],
  [/\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}\b/gu, "[REDACTED_GITHUB_TOKEN]"],
  [
    /\b(password|passwd|secret|token|api[_-]?key)\s*[=:]\s*[^\s,;]+/giu,
    "$1=[REDACTED]"
  ],
  [
    /postgres(?:ql)?:\/\/([^:\s/]+):([^@\s/]+)@/giu,
    "postgresql://$1:[REDACTED]@"
  ]
];

export function redactText(value: string, maxLength = 12_000): string {
  let redacted = value;
  for (const [pattern, replacement] of secretPatterns) {
    redacted = redacted.replace(pattern, replacement);
  }
  if (redacted.length > maxLength) {
    return `${redacted.slice(0, maxLength)}\n[OUTPUT_TRUNCATED]`;
  }
  return redacted;
}
