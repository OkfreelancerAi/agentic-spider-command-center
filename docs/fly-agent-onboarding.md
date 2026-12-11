# Fly.io agent connection and deployment

This project can be deployed to Fly.io by an agent after the owner explicitly connects an account. Fly.io's agent registration flow is documented at https://fly.io/auth.md.

## Owner-controlled connection

1. The agent reads the current instructions at https://fly.io/auth.md and discovers the authorization server metadata at `/.well-known/oauth-authorization-server`.
2. The agent registers with `POST /agent/identity` using `{"type":"service_auth","login_hint":"OWNER_EMAIL"}`.
3. The agent displays the returned `verification_uri` and six-digit `user_code`. The owner opens the link, signs in or creates the Fly.io account, and enters the code.
4. The agent polls the documented claim grant until the token endpoint returns credentials, respecting the returned polling interval and expiry.
5. The agent stores the access token, Sprites token/API endpoint, and identity assertion only in a private runtime secret store outside this repository. Never commit, print, echo, or log these values.
6. Credentials are short-lived. Follow Fly.io's current refresh instructions and stop if renewal fails. The owner can revoke the agent token from the Fly.io Tokens page.

Do not ask the owner to paste Fly tokens into chat, source files, issue comments, CI logs, or this repository. Do not automate or bypass the owner's sign-in and claim step.

## Permission and safety boundary

The agent connection is scoped to the owner's personal Fly.io organization and Sprites. According to Fly.io's current agent-auth documentation, it can manage apps, Machines, volumes, secrets, deploys, and Sprites, but cannot invite/remove organization members, change billing, or change account sign-in methods.

Before any deployment, show the target app, organization, region, machine/volume impact, secret names (never values), and expected cost. Require the owner's explicit approval for production deploys, destructive changes, volume changes, or any action that may incur material spend. Never claim a deployment succeeded until Fly.io reports a successful release and the app health check passes.

## Deployment prerequisites

- A reviewed `fly.toml` with the intended app name, region, service ports, health checks, and resource sizing.
- Runtime secrets configured with `fly secrets set` from a secure environment; never put secret values in `fly.toml`.
- Database migrations backed up and run through the project's migration runner before routing production traffic.
- A rollback plan and a post-deploy health check.

Typical operator commands after the owner has connected Fly.io:

```sh
fly auth whoami
fly apps list
fly deploy --remote-only
fly status
fly checks list
```

These commands are operational guidance, not proof that this repository has been deployed to Fly.io. This repository does not yet claim a configured Fly app, successful Fly deployment, or live Fly database.

## Current project gates

- GitHub Actions billing/account lock must be resolved by an account owner if GitHub refuses to start runners.
- Keep PR #6 in draft until unit tests, build/type-check, migrations, worker path, and facilitator path are verified.
- Apply PostgreSQL migrations only after a valid `DATABASE_URL` is configured and a backup exists.
- Do not enable live x402 payments until the recipient, facilitator, Base receipt verification, durable idempotency, and reconciliation have passed tests.
