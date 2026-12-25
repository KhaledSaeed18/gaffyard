import { MODE_COOKIE } from "./preferences";

/**
 * Runs in <head> before first paint. It sets data-theme only for an explicit choice: Astryx's Theme represents
 * "system" as *no* attribute (reset.css then gives `color-scheme: light dark`), so the OS setting needs no script.
 * Constant text, so one CSP hash covers every page.
 */
export const modeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${MODE_COOKIE}=(light|dark)(?:;|$)/);if(m)document.documentElement.setAttribute("data-theme",m[1])}catch(e){}})()`;
