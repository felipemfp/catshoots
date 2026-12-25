// Read by the `cf` CLI on deploy. A plain object, so the project needs no Cloudflare package.
export default {
  worker: {
    name: 'catshoots',
    compatibilityDate: '2026-12-17',
    domains: ['catshoots.felipemfp.dev'],
  },
}
