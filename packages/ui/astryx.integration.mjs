/** @type {import('@astryxdesign/cli/authoring').AstryxIntegration} */
export default {
  components: './src',
  templates: './templates',
  agentDocs: {
    append: [
      'Use Money from @gaffyard/ui for every monetary amount; never format currency by hand.',
      'Use DataTable from @gaffyard/ui for every list of records, with PageHeader above it and StatusBadge for a status; it has the loading, empty, error and stale states.',
      'Use LoadingState and ErrorState from @gaffyard/ui for other content that loads, and EmptyState from Astryx with headingLevel={2} below the title of a page.',
    ],
  },
};
