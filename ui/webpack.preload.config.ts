import * as path from 'path';
import type { Configuration } from 'webpack';
import { NormalModuleReplacementPlugin } from 'webpack';

import { rendererConfig } from './webpack.renderer.config';

// Electron 45 no longer lets a sandboxed preload require('events'). The
// development live-reload client does, so give it a bundled copy.
export const preloadConfig: Configuration = {
  ...rendererConfig,
  plugins: [
    ...(rendererConfig.plugins ?? []),
    new NormalModuleReplacementPlugin(
      /webpack[\\/]hot[\\/]emitter(\.js)?$/,
      path.resolve(__dirname, 'webpack.preload.emitter.js'),
    ),
  ],
};
