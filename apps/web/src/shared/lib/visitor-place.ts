import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/** The path of the page on show, from the shell. */
let current: string | undefined;
/** The path of a page that was asked for and is not there yet. */
let next: string | undefined;
const listeners = new Set<() => void>();
const stayListeners = new Set<() => void>();
/** Ends the listening of `watchForStay`. */
let watch: AbortController | undefined;

const isLeaving = () => next !== undefined && next !== current;

/** For `instrumentation-client.ts` only: Next.js tells it about every navigation when it starts. */
export function navigationStarted(url: string): void {
  next = new URL(url, window.location.href).pathname;
  for (const listener of listeners) {
    listener();
  }
  watchForStay();
}

/** For the shell only: a navigation has come to its end. */
export function pageShown(path: string): void {
  current = path;
  navigationEnded();
}

function navigationEnded() {
  next = undefined;
  watch?.abort();
}

/**
 * Next.js says when a navigation starts, and not when one ends without another page. Two signs of the
 * browser stand in for that, and `useGoOn` has a time limit for what they miss.
 */
function watchForStay() {
  watch?.abort();
  watch = new AbortController();
  const { signal } = watch;
  const stay = () => {
    navigationEnded();
    for (const listener of stayListeners) {
      listener();
    }
  };
  // Next.js writes every end of a navigation into the history. After one that was sent back to the page
  // it came from, the address is that of the page on show. TypeScript takes the object for granted, but an
  // older browser may not have it.
  const { navigation }: { navigation?: Navigation } = window;
  navigation?.addEventListener(
    'currententrychange',
    () => {
      if (window.location.pathname === current) {
        stay();
      }
    },
    { signal },
  );
  // When Next.js cannot load a page, it leaves that to the browser, which asks before a draft is lost.
  // The timer runs once the question is answered. If the visitor has chosen to leave, the browser goes
  // on with that whatever happens here.
  window.addEventListener(
    'beforeunload',
    (event) => {
      setTimeout(() => {
        if (event.defaultPrevented && !signal.aborted) {
          stay();
        }
      });
    },
    { signal },
  );
}

/**
 * - `here`: the page is shown, and no other one was asked for.
 * - `leaving`: the page is still shown, because the next one is loading. On a slow network that takes
 *   seconds.
 * - `gone`: another page is shown. Next.js keeps this one, hidden and with its state, and what it had
 *   started goes on.
 */
export type VisitorPlace = 'here' | 'leaving' | 'gone';

/**
 * Where the visitor is, for work that ends after a while, such as a request: only for one who is `here`
 * may it open another page or move the focus. Hiding a page runs the cleanup of its layout effects.
 */
export function useVisitorPlace(): () => VisitorPlace {
  const isShown = useRef(false);
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);
  return useCallback(() => {
    if (!isShown.current) {
      return 'gone';
    }
    return isLeaving() ? 'leaving' : 'here';
  }, []);
}

/** Longer than a page takes on a slow phone. */
const longestWait = 10_000;

/**
 * For work that is done and ends by opening another page, such as a form that was saved. Until that page
 * is there, what was done stays busy, so that nobody does it twice. `release` ends that: when the page
 * is left, when it turns out that no other page comes, when the browser shows the page again that it had
 * kept, or after ten seconds, whatever has happened. It must be safe while the next page is still on its
 * way.
 *
 * Returns what to call when the work is done, with what opens the page. A visitor who has asked for
 * another page gets that one, and `goOn` runs only if they are still here when that has ended.
 */
export function useGoOn(release: () => void): (goOn: () => void) => void {
  const placeOf = useVisitorPlace();
  const waiting = useRef<{ readonly timer: number; goOn: (() => void) | undefined }>(undefined);
  const latestRelease = useRef(release);
  useLayoutEffect(() => {
    latestRelease.current = release;
  }, [release]);
  const end = useCallback(() => {
    if (waiting.current) {
      window.clearTimeout(waiting.current.timer);
      waiting.current = undefined;
      latestRelease.current();
    }
  }, []);
  useLayoutEffect(() => end, [end]);
  useEffect(() => {
    const stay = () => {
      const goOn = waiting.current?.goOn;
      if (waiting.current && goOn) {
        waiting.current.goOn = undefined;
        goOn();
      } else {
        end();
      }
    };
    stayListeners.add(stay);
    const stopListening = onSamePageAgain(end);
    // The browser can keep a whole document that was left, with its timers standing still, and shows it
    // again after Back. What was busy then waits for a page that has already come.
    const shownAgain = ({ persisted }: PageTransitionEvent) => {
      if (persisted) {
        end();
      }
    };
    window.addEventListener('pageshow', shownAgain);
    return () => {
      stayListeners.delete(stay);
      stopListening();
      window.removeEventListener('pageshow', shownAgain);
    };
  }, [end]);
  return (goOn) => {
    const place = placeOf();
    if (place === 'gone') {
      release();
      return;
    }
    const isHere = place === 'here';
    const timer = window.setTimeout(end, longestWait);
    waiting.current = { timer, goOn: isHere ? undefined : goOn };
    if (isHere) {
      goOn();
    }
  };
}

/** Runs when the visitor asks for the page that is already shown, as with its link in the side bar. */
function onSamePageAgain(listener: () => void): () => void {
  const check = () => {
    if (next === current) {
      listener();
    }
  };
  listeners.add(check);
  return () => {
    listeners.delete(check);
  };
}
