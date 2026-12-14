import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'RecoverAI',
  description: 'AI-assisted revenue recovery for failed and abandoned payments — CLI and merchant dashboard',
  lang: 'en-US',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#0f172a' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'RecoverAI — AI-assisted revenue recovery' }],
    ['meta', { property: 'og:description', content: 'Recover failed and abandoned payments with AI-assisted intelligence. CLI (npx recoverai) and merchant dashboard.' }],
    ['meta', { property: 'og:url', content: 'https://recoverai.vercel.app' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: 'RecoverAI' }],
    ['meta', { name: 'twitter:description', content: 'AI-assisted revenue recovery for failed and abandoned payments' }],
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'RecoverAI',

    nav: [
      { text: 'Get Started', link: '/guide/getting-started' },
      { text: 'CLI Reference', link: '/cli/' },
      { text: 'Dashboard', link: '/dashboard/' },
      { text: 'Architecture', link: '/architecture/overview' },
      { text: 'GitHub', link: 'https://github.com/koustavx08/recoverai' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'What is RecoverAI?', link: '/guide/' },
            { text: 'Getting Started', link: '/guide/getting-started' },
            { text: 'Quick Start (CLI)', link: '/guide/quick-start-cli' },
            { text: 'Quick Start (Dashboard)', link: '/guide/quick-start-dashboard' },
            { text: 'Live Demo', link: '/guide/live-demo' },
          ],
        },
        {
          text: 'Core Concepts',
          items: [
            { text: 'The Six-Stage Pipeline', link: '/guide/pipeline' },
            { text: 'Decision Framework', link: '/guide/decision-framework' },
            { text: 'Simulation vs Live', link: '/guide/simulation-vs-live' },
            { text: 'Audit Log', link: '/guide/audit-log' },
          ],
        },
      ],
      '/cli/': [
        {
          text: 'CLI Reference',
          items: [
            { text: 'Overview', link: '/cli/' },
            { text: 'Installation', link: '/cli/installation' },
            { text: 'Configuration', link: '/cli/configuration' },
            { text: 'Commands', link: '/cli/commands' },
            { text: 'init', link: '/cli/commands/init' },
            { text: 'ingest', link: '/cli/commands/ingest' },
            { text: 'analyze', link: '/cli/commands/analyze' },
            { text: 'agent', link: '/cli/commands/agent' },
            { text: 'pipeline run', link: '/cli/commands/pipeline-run' },
            { text: 'recover', link: '/cli/commands/recover' },
            { text: 'approve', link: '/cli/commands/approve' },
            { text: 'check', link: '/cli/commands/check' },
            { text: 'report', link: '/cli/commands/report' },
            { text: 'simulate', link: '/cli/commands/simulate' },
            { text: 'user', link: '/cli/commands/user' },
            { text: 'audit verify', link: '/cli/commands/audit-verify' },
          ],
        },
        {
          text: 'Advanced',
          items: [
            { text: 'Live Recovery', link: '/cli/live-recovery' },
            { text: 'Environment Variables', link: '/cli/env-vars' },
            { text: 'JSON Output', link: '/cli/json-output' },
            { text: 'Reproducible Seeds', link: '/cli/seeds' },
          ],
        },
      ],
      '/dashboard/': [
        {
          text: 'Dashboard',
          items: [
            { text: 'Overview', link: '/dashboard/' },
            { text: 'Authentication', link: '/dashboard/auth' },
            { text: 'Dashboard Pages', link: '/dashboard/pages' },
            { text: 'Development', link: '/dashboard/development' },
            { text: 'Deployment', link: '/dashboard/deployment' },
          ],
        },
      ],
      '/architecture/': [
        {
          text: 'Architecture',
          items: [
            { text: 'Overview', link: '/architecture/overview' },
            { text: 'Monorepo Structure', link: '/architecture/monorepo' },
            { text: 'Agent Architecture', link: '/architecture/agents' },
            { text: 'Risk Scoring', link: '/architecture/risk-scoring' },
            { text: 'Security Model', link: '/architecture/security' },
            { text: 'Database Schema', link: '/architecture/database' },
          ],
        },
      ],
      '/guides/': [
        {
          text: 'Guides & Tutorials',
          items: [
            { text: 'Analyzing Your Payment Data', link: '/cli/commands/ingest' },
            { text: 'Setting Up Live Recovery', link: '/cli/live-recovery' },
            { text: 'Customizing the Pipeline', link: '/guides/customizing-pipeline' },
            { text: 'Running Evaluations', link: '/guides/evaluations' },
            { text: 'Generating Test Data', link: '/guides/generating-data' },
          ],
        },
      ],
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/koustavx08/recoverai' },
      { icon: 'npm', link: 'https://www.npmjs.com/package/recoverai' },
    ],

    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2024-present koustavx08',
    },

    search: {
      provider: 'local',
      options: {
        detailedView: true,
      },
    },

    editLink: {
      pattern: 'https://github.com/koustavx08/recoverai/edit/main/docs-site/:path',
      text: 'Edit this page on GitHub',
    },

    lastUpdated: {
      text: 'Last updated',
      formatOptions: {
        dateStyle: 'short',
        timeStyle: 'short',
      },
    },

    outline: {
      level: [2, 3],
      label: 'On this page',
    },

    carbonAds: {
      code: '',
      placement: '',
    },
  },

  markdown: {
    theme: {
      light: 'github-light',
      dark: 'github-dark',
    },
    lineNumbers: true,
    toc: { level: [2, 3] },
  },

  vite: {
    optimizeDeps: {
      include: ['vue'],
    },
  },

  // Ignore dead links for development references
  ignoreDeadLinks: [
    /^http:\/\/localhost:/,
  ],
})