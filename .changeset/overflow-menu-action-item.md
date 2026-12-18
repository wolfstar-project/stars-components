---
'@wolfstar/http-framework': minor
---

Handle clicks on overflow menu items (Components V2): a `MenuActionItem` interaction now reaches the interaction handler named by its `custom_id` as a `MessageComponentMenuActionItemInteraction`, instead of throwing `Unsupported message component interaction`. `interaction.isMenuActionItem()` narrows a handler's interaction to it, every message component interaction gains a `customId` getter, and a component interaction without a `custom_id` is answered with `400` instead of throwing.
