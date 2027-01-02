---
title: Works
description: A collection of deployed works — an admin dashboard site, multi-framework clients for the RustFS OOS enterprise drive, and a browser-based AI visual monitoring app
sidebar: true
---

# Works

A collection of my deployed, directly-accessible works. It includes standalone sites as well as one product implemented across different front-end frameworks.

<script setup>
const sites = [
  {
    icon: '🖥️',
    name: 'jarod-site',
    desc: 'A RuoYi-inspired, Vue 3 + Vite admin dashboard skeleton ready to use out of the box. It began as a RuoYi rewrite for learning and is now close to production-ready — the foundation for everything else in this works line.',
    tags: ['Vue 3', 'Vite', 'Element Plus', 'ECharts', 'Pinia'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/jarod-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/jarod-site' }
    ]
  }
]

const products = [
  {
    icon: '👁️',
    name: 'vision-sentry-vender',
    desc: 'A browser-based AI visual monitoring frontend. Open the camera, draw a region of interest, set detection conditions — frames are sent to a vision model at intervals, alarming when thresholds are exceeded, with evidence capture and notifications. Up to 4 camera feeds at once; alarm frames stored in IndexedDB for download and export.',
    tags: ['Vue 3', 'Vite', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/vision-sentry-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-vender' }
    ]
  },
  {
    icon: '🅰️',
    name: 'vision-sentry-ng-vender',
    desc: 'The Angular implementation of vision-sentry. Same AI visual monitoring logic rebuilt on Angular — camera access, region drawing, threshold alarms, and IndexedDB evidence storage stay aligned.',
    tags: ['Angular', 'TypeScript', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/vision-sentry-ng-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-ng-vender' }
    ]
  },
  {
    icon: '⚛️',
    name: 'vision-sentry-react-vender',
    desc: 'The React implementation of vision-sentry. Same AI visual monitoring logic rebuilt on React — camera access, region drawing, threshold alarms, and IndexedDB evidence storage stay aligned.',
    tags: ['React', 'TypeScript', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/vision-sentry-react-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-react-vender' }
    ]
  }
]

const clients = [
  {
    icon: '⚛️',
    name: 'oos-client-react',
    desc: 'The React client for the RustFS enterprise drive. Built for enterprise file storage, sharing, and collaboration, with PWA support for desktop and mobile.',
    tags: ['React', 'TypeScript', 'Vite', 'PWA'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/oos-client-react' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-react' }
    ]
  },
  {
    icon: '💚',
    name: 'oos-client-vue',
    desc: 'The Vue client for the RustFS-OOS enterprise object-storage drive. Based on Ant Design Vue, with built-in theme guard and browser compatibility detection, and PWA support.',
    tags: ['Vue 3', 'Ant Design Vue', 'Vite', 'TanStack Query', 'PWA'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/oos-client-vue/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-vue' }
    ]
  },
  {
    icon: '🅰️',
    name: 'oos-client-ng',
    desc: 'The Angular client for the RustFS OOS enterprise drive, focused on end-to-end encryption and real-time collaborative editing, built on Ant Design, with PWA support.',
    tags: ['Angular', 'TypeScript', 'Ant Design', 'PWA'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/oos-client-ng/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-ng' }
    ]
  }
]

const vizSites = [
  {
    icon: '🗺️',
    name: 'geo-map-site',
    desc: 'China administrative region map visualization. Drill down from national level to provinces, showing region codes, hierarchy, and child-count statistics with province-level distribution.',
    tags: ['Vue 3', 'ECharts', 'Map Visualization'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/geo-map-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/geo-map-site' }
    ]
  },
  {
    icon: '🌍',
    name: '3d-earth-site',
    desc: '3D globe visualization. Interactive Earth model rendered with Three.js, supporting rotation, zoom, and point-of-interest markers.',
    tags: ['Three.js', 'WebGL', '3D Earth'],
    links: [
      { text: 'Preview', href: 'https://jarodchen.github.io/3d-earth-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/3d-earth-site' }
    ]
  }
]
</script>

## 🏢 Sites

<div class="cards-grid">
  <div v-for="site in sites" :key="site.name" class="card">
    <div class="card-icon">{{ site.icon }}</div>
    <h3 class="card-title">{{ site.name }}</h3>
    <p class="card-desc">{{ site.desc }}</p>
    <div class="card-tags">
      <span v-for="tag in site.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div v-if="site.links && site.links.length" class="card-links">
      <a
        v-for="link in site.links"
        :key="link.text"
        :href="link.href"
        class="card-link"
        target="_blank"
        rel="noopener"
      >{{ link.text }} →</a>
    </div>
  </div>
</div>

## 👁️ AI Visual Monitoring

<div class="cards-grid">
  <div v-for="p in products" :key="p.name" class="card">
    <div class="card-icon">{{ p.icon }}</div>
    <h3 class="card-title">{{ p.name }}</h3>
    <p class="card-desc">{{ p.desc }}</p>
    <div class="card-tags">
      <span v-for="tag in p.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div v-if="p.links && p.links.length" class="card-links">
      <a
        v-for="link in p.links"
        :key="link.text"
        :href="link.href"
        class="card-link"
        target="_blank"
        rel="noopener"
      >{{ link.text }} →</a>
    </div>
  </div>
</div>

## 📦 RustFS OOS Enterprise Drive · Multi-framework Clients

The same **RustFS OOS enterprise object-storage drive** implemented separately with the three major front-end frameworks. Their features are aligned and interfaces consistent, so you can directly compare how each framework handles the same kind of business.

<div class="cards-grid">
  <div v-for="c in clients" :key="c.name" class="card">
    <div class="card-icon">{{ c.icon }}</div>
    <h3 class="card-title">{{ c.name }}</h3>
    <p class="card-desc">{{ c.desc }}</p>
    <div class="card-tags">
      <span v-for="tag in c.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div v-if="c.links && c.links.length" class="card-links">
      <a
        v-for="link in c.links"
        :key="link.text"
        :href="link.href"
        class="card-link"
        target="_blank"
        rel="noopener"
      >{{ link.text }} →</a>
    </div>
  </div>
</div>

## 🗺️ Map Visualization

<div class="cards-grid">
  <div v-for="v in vizSites" :key="v.name" class="card">
    <div class="card-icon">{{ v.icon }}</div>
    <h3 class="card-title">{{ v.name }}</h3>
    <p class="card-desc">{{ v.desc }}</p>
    <div class="card-tags">
      <span v-for="tag in v.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div v-if="v.links && v.links.length" class="card-links">
      <a
        v-for="link in v.links"
        :key="link.text"
        :href="link.href"
        class="card-link"
        target="_blank"
        rel="noopener"
      >{{ link.text }} →</a>
    </div>
  </div>
</div>

<style scoped>
.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin: 20px 0;
  align-items: stretch;
}

@media (max-width: 900px) {
  .cards-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .cards-grid {
    grid-template-columns: 1fr;
  }
}

.card {
  display: flex;
  flex-direction: column;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
  transition: all 0.3s ease;
  min-height: 200px;
}

.card:hover {
  border-color: var(--vp-c-brand);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-2px);
}

.card-icon {
  font-size: 28px;
  margin-bottom: 8px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0 0 6px 0;
  color: var(--vp-c-text-1);
  word-break: break-all;
}

.card-desc {
  color: var(--vp-c-text-2);
  margin: 0 0 10px 0;
  line-height: 1.5;
  font-size: 12px;
  flex-grow: 1;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 54px;
}

.card-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.tag {
  font-size: 10px;
  padding: 2px 6px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand);
  border-radius: 3px;
}

.card-links {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.card-link {
  display: inline-block;
  padding: 5px 12px;
  background: var(--vp-c-brand);
  color: #fff !important;
  text-decoration: none !important;
  border-radius: 4px;
  font-weight: 500;
  font-size: 12px;
  transition: all 0.2s ease;
}

.card-link:hover {
  background: var(--vp-c-brand-dark);
  transform: translateX(2px);
}
</style>
