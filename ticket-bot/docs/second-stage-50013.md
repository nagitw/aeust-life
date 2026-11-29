# Second-stage 50013 recovery

`permissionOverwrites.set()` uses a channel PATCH. Discord requires ManageChannels
for channel modification and ManageRoles for overwrite modification; possessing
ManageRoles is different from placing that bit in an overwrite allow/deny.
The old final payload reintroduced ManageRoles in both allow and deny after the
creation payload deliberately omitted it. Both gateways now share finalization,
omit that bit, retain the ManageChannels participant deny, and verify a fresh
channel's complete overwrites and effective permissions after PATCH.

Before PATCH, finalization requires the bot's effective channel permissions and
rejects participants inheriting ManageRoles. It also conservatively rejects any
non-administrator guild role with ManageRoles except the bot's managed role:
otherwise a Developer's additional roles could restore the omitted permission.
It does not change guild roles automatically. Administrator/guild-owner bypass
remains a Discord limitation; single-user testing reports it as NOT_TESTED.

Sources:
- https://docs.discord.com/developers/resources/channel#modify-channel
- https://docs.discord.com/developers/resources/guild#create-guild-channel
- Installed discord.js `PermissionOverwriteManager.set` and `GuildChannelManager.edit`.

## Operator-only recovery (performs a Discord write after confirmation)

Keep the original configuration, owner identity and the entire
`.integration-tests/c70dda28-1b3b-4f58-90ef-24619694227e/` directory intact.
Do not edit SQLite/manifest, remove locks, run the production bot, create a fresh
run, or clean up the retained test channel to work around a failure.

From `ticket-bot` in an interactive PowerShell terminal:

```powershell
npm run test:integration -- --resume c70dda28-1b3b-4f58-90ef-24619694227e --allow-existing-guild --single-user
```

1. Supply the same owner ID at the hidden prompt if requested; never place it in
   the command line or paste it into a report.
2. Type `RESUME TEST TICKET c70dda28-1b3b-4f58-90ef-24619694227e` exactly.
3. Enter the exact existing Guild name at its hidden prompt, then type `RESUME`.
4. Expect the private-overwrite verification and same-channel/no-second-POST PASS
   messages. This mode does not create a replacement channel or automatically delete it.
5. On any failure, stop and retain the channel and SQLite. Report only the sanitized
   stage/type/code. `participant_management_not_denied` means the inherited role
   permissions need human review; it is not permission to weaken the checks.

The fix was verified offline, including an injected PATCH 50013 followed by resume
of the same stored ticket/channel. No live recovery was performed during development.
