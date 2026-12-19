// Secret scanner adapter: gitleaks (https://github.com/gitleaks/gitleaks).
// Needs gitleaks 8.25 or later: 8.19 added the `git` command, 8.25 the [[allowlists]] config format.
// What it cannot do: scan anything other than a git repository.

// gitleaks exits 1 on its own errors too. A distinct exit code for findings
// tells a finding apart from a failure.
export const FINDINGS_EXIT = 99;

export const gitleaks = {
  id: 'gitleaks',
  binary: 'gitleaks',
  install: [
    'Install gitleaks 8.25 or later, then run this again:',
    '  macOS:   brew install gitleaks',
    '  Windows, Linux: a release binary from https://github.com/gitleaks/gitleaks/releases (check its checksum)',
    'More ways: https://github.com/gitleaks/gitleaks#installing',
  ].join('\n'),

  // The arguments for one scan. `staged` scans only the staged changes (pre-commit).
  args({ root, staged, reportPath, configPath }) {
    const a = ['git', '--no-banner', '--redact', '--exit-code', String(FINDINGS_EXIT),
      '--report-format', 'json', '--report-path', reportPath];
    if (configPath) a.push('--config', configPath);
    if (staged) a.push('--pre-commit', '--staged');
    a.push(root);
    return a;
  },

  // Reads the JSON report. Returns the number of findings, or throws.
  countFindings(reportText) {
    const text = (reportText || '').trim();
    if (!text) return 0;
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('the gitleaks report is not a JSON array');
    return data.length;
  },

  // Maps an exit status to a result.
  outcome(status) {
    if (status === 0) return 'ok';
    if (status === FINDINGS_EXIT) return 'finding';
    return 'error';
  },
};
