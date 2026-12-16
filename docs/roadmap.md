# Roadmap

Unlike the other files in this directory, this one is **not** a description of
current behavior — it's a running list of planned-but-unbuilt future work,
shared across kaori-app (mobile) and kaori-desktop. Update it when a new phase
is decided on, and move an entry out (or mark it done and let the reference
docs describe it) once it actually ships.

Some entries here are partly shipped — where that's true the entry says so and
describes only what's left.

## Planned phases

### After sync

Sync itself is built: see [features.md → Sync](features.md#sync). Left out on purpose, to pick up only if
they are missed:

- **Live updates.** Apps sync when opened, returned to, and after a change; there is no open connection.
- **Background sync on the phone.** A reminder set on a computer reaches the phone when Kaori is next
  opened there.
- **An off-site backup.** The homelab's nightly backup covers the server's database but sits on the same
  disk. The devices hold the other copies.
- **End-to-end encryption.** Decided against: one user, own server, reachable only at home or over
  Tailscale.

## Keeping this current

This file only needs updating when the plan itself changes (a phase gets
added, scoped, or completed) — not on every commit. See
[CLAUDE.md → Documentation](../CLAUDE.md#documentation) for the docs-update
policy.
