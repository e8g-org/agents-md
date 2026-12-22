---
name: review
description: Review pull requests for Kestrel API before merge.
---

# Code review for Kestrel API

Run the checks before approving any change:

```sh
npm test
npm run lint
```

## Checklist

- Confirm every behavioral change links to a `KES` ticket.
- Reject hardcoded secrets; configuration may only name environment variables (`DATABASE_URL, KESTREL_SIGNING_KEY`).
- Escalate security-sensitive diffs to security@kestrel.example.
