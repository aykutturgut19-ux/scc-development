"""Positive and negative credential-scanner controls without storing usable credentials."""
import precommit_audit

assert not precommit_audit.content_issues(b'SCC local sample; token is provided by the account, never copied.')
assert 'aws-access-id' in precommit_audit.content_issues(b'AK' + b'IA' + b'Z' * 16)
assert 'github-token' in precommit_audit.content_issues(b'gh' + b'p_' + b'A' * 36)
assert 'private-key' in precommit_audit.content_issues(b'-----BEGIN ' + b'PRIVATE KEY-----')
assert 'openai-token' in precommit_audit.content_issues(b'sk' + b'-proj-' + b'x' * 35)
print('PASS credential scanner clean/positive controls; no usable credentials persisted')
