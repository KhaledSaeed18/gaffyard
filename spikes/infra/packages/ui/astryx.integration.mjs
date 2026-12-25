/** @type {import('@astryxdesign/cli/authoring').AstryxIntegration} */
export default {
  components: './components',
  templates: './templates',
  cliCommand: 'pnpm astryx',
  agentDocs: {
    append: ['Use Money from @spike/ui for every monetary amount; never format currency by hand.'],
  },
};
