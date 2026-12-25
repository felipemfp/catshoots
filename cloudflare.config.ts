// Read by the `cf` CLI on deploy.
export default {
  worker: {
    name: 'catshoots',
    compatibilityDate: '2026-12-17',
    domains: ['catshoots.felipemfp.dev'],
    previewUrls: true, // each pull request gets its own link on workers.dev
  },
}
