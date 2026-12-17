import path from 'node:path';

const here = import.meta.dirname;

export default {
  plugins: {
    // Explicit config path so the dev server also works when started from another folder.
    tailwindcss: { config: path.join(here, 'tailwind.config.js') },
    autoprefixer: {},
  },
};
