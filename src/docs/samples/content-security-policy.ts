/**
 * Code samples of the Content-Security-Policy guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const policy = `default-src 'self';
worker-src 'self';
img-src 'self' data:;
connect-src 'self' https://tiles.example.com;
style-src 'self'`;

export const trusted = `// src/lib/map-setup.ts
import { setTrustedTypesPolicy, setWorkerUrl, type TrustedTypesPolicy } from 'maplibre-gl';
import { workerUrl } from 'virtual:maplibrex-svelte/worker';

// TypeScript's own DOM types do not declare Trusted Types.
declare const trustedTypes:
  | { createPolicy(name: string, rules: TrustedTypesPolicy): TrustedTypesPolicy }
  | undefined;

/** Call before the first map is created, as from the root layout. */
export function setUpMapLibre(): void {
  setWorkerUrl(workerUrl);
  if (typeof trustedTypes === 'undefined') return;

  setTrustedTypesPolicy(
    trustedTypes.createPolicy('maplibre', {
      // Attribution HTML, which MapLibre parses and then cuts down to its allow list.
      createHTML: (html) => html,
      // The worker's URL: the one the Vite plugin serves, on this origin.
      createScriptURL: (url) => {
        if (new URL(url, location.href).origin !== location.origin) {
          throw new TypeError(\`Blocked a worker from \${url}\`);
        }
        return url;
      }
    })
  );
}`;
