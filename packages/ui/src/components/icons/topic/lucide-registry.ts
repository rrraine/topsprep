import { addCollection } from '@iconify/react';
import lucideIcons from '@iconify-json/lucide/icons.json';

/**
 * @description Registers the full Lucide collection with Iconify's local icon store (a module-
 * level side effect, run once per session) so `<Icon icon="lucide:*" />` always resolves from this
 * bundled JSON. Without it, `@iconify/react` falls back to fetching unresolved icons from
 * Iconify's hosted API — importing this module for its side effect is what `TopicIcon` relies on
 * to never make that request.
 */
addCollection(lucideIcons);
