// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://damiano.dev',
  output: 'static',
  // style-src 'self' in public/_headers blocks inline <style>, so every
  // stylesheet ships as a file.
  build: { inlineStylesheets: 'never' },
});
