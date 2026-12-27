import type { MouseEvent } from 'react';

/*
 * For the buttons of a form. An input checks its text when it loses the focus, and an error makes the
 * page longer. With a mouse or a finger that would happen between the press and the release: the button
 * moves away and the press is lost. So the input keeps the focus until the click.
 */

export function keepEntryFocus(event: MouseEvent): void {
  event.preventDefault();
}

/** Ends the entry before the click does its work, which then sees the last text. */
export function endEntry({ detail, currentTarget }: MouseEvent<HTMLElement>): void {
  // Zero for a key. Enter in an input sends the form with a click of its own and leaves the focus there.
  if (detail > 0) {
    currentTarget.focus();
  }
}
