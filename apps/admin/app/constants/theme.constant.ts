/** `localStorage` key for the dark-mode choice ('1' = dark), shared with the Pebble design reference. */
export const THEME_STORAGE_KEY = 'pebble-dark';

/**
 * Runs in `<head>` before first paint (see `app/layout.tsx`) so a saved dark theme never flashes
 * light first. Kept tiny and dependency-free since it's inlined as a string.
 */
export const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="1")document.documentElement.setAttribute("data-theme","dark")}catch(e){}})()`;
