/*
  Build-time prerender entry (see scripts/prerender.mjs). Renders one route so search
  engines and AI crawlers that do not run JavaScript still read the page. Resolves once
  every lazy page has loaded; the script pipes the stream to a file. The browser still
  boots the normal SPA from src/main.tsx.
*/
import { StrictMode } from 'react';
import { renderToPipeableStream, type PipeableStream } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import App from './App';

type HeadTag = { toString(): string };

export function render(url: string): Promise<{ pipe: PipeableStream['pipe']; helmet: () => Record<string, HeadTag> }> {
  const helmetContext: { helmet?: Record<string, HeadTag> } = {};
  return new Promise((resolve, reject) => {
    const stream = renderToPipeableStream(
      <StrictMode>
        <StaticRouter location={url}>
          <App helmetContext={helmetContext} />
        </StaticRouter>
      </StrictMode>,
      {
        onAllReady() { resolve({ pipe: stream.pipe, helmet: () => helmetContext.helmet ?? {} }); },
        onShellError: reject,
        onError: reject,
      },
    );
  });
}
