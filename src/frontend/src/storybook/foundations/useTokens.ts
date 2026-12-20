import { useSyncExternalStore } from 'react';
import { readTokens, type TokenGroups } from './tokens';

// Vite's CSS HMR swaps style tags without re-rendering React, so blocks watch <head> and read the tokens again
let version = 0;

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(() => {
    version += 1;
    onChange();
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}

function getVersion(): number {
  return version;
}

/** The live tokens, read again whenever the page's style sheets change */
export function useTokens(): TokenGroups {
  useSyncExternalStore(subscribe, getVersion);
  return readTokens();
}
