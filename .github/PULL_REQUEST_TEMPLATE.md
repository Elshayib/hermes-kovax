## Summary

Describe the change and why it is needed.

## Testing

- [ ] `npm test` passes
- [ ] `python -m unittest discover -s tests/python -t .` passes
- [ ] `python -m unittest discover -s tests/integration -t .` passes
- [ ] `python build.py --check` passes (and `desktop/plugin.js` was regenerated with `python build.py` if sources changed)

## Checklist

- [ ] Runtime remains offline and dependency-free (no network calls, telemetry, shell commands or new runtime deps)
- [ ] Changes stay within the public Hermes plugin SDK surface (`desktop/plugin.js` is generated)
- [ ] Tests or docs updated for behavior changes
- [ ] No personal paths, credentials, secrets or private machine details included
