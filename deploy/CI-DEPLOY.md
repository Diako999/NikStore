# Auto-deploy from GitHub

Every push to `master` runs `.github/workflows/deploy.yml`:

1. **Verify** (on GitHub's machines, not your server): backend typecheck + tests + build, admin tests + build, storefront tests + build.
2. **Deploy** (only if all of that passed): GitHub connects to the server with a restricted SSH key. The key can *only* run
   `deploy/ci-deploy.sh` — no shell, no other commands. The script pulls the commit, rebuilds just the apps whose folder changed
   (one at a time), reloads them with PM2 and health-checks. If a build or the health check fails it restores the previous commit
   and rebuilds it. Logs are kept on the server in `/var/log/nikstore-deploy/`.

## One-time setup

Repo → **Settings → Secrets and variables → Actions → New repository secret**, add three secrets:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | the server's IP address |
| `DEPLOY_SSH_KEY` | the whole private key file (`~/.ssh/nikstore_ci_deploy`), including the BEGIN/END lines |
| `DEPLOY_KNOWN_HOSTS` | the server's host-key line (`ssh-keyscan -t ed25519 <ip>`) — pins the server so nobody can impersonate it |

Server side (already done by `ssh-keygen` + one `authorized_keys` line):
```
command="/var/www/nikstore/deploy/ci-deploy.sh",no-pty,no-port-forwarding,no-X11-forwarding,no-agent-forwarding ssh-ed25519 AAAA… github-actions-deploy
```

Optional approval step: **Settings → Environments → New environment → `production` → Required reviewers**. Then every deploy
waits for your "Approve" click.

## Everyday use

* Deploy: just push / merge to `master`.
* Redeploy or **roll back**: Actions tab → *Deploy* → *Run workflow* → leave `ref` empty (latest master) or paste an older commit SHA.
* Watch it: Actions tab → the running *Deploy* workflow (the server's log streams into the "Deploy" step).
* Manual deploy still works the same as before (`bash deploy/deploy.sh` on the server).
