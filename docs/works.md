---
title: 作品导航
description: 已部署上线的作品集合：管理后台站点、RustFS OOS 企业网盘的多框架客户端、公司官网模板的 Next.js / Astro / Nuxt 实现，以及浏览器端 AI 视觉监控应用
sidebar: true
---

# 作品导航

这里收录了我已部署上线、可以直接访问的作品。既包含独立站点，也包含同一个产品在不同前端框架下的实现（企业网盘客户端、公司官网模板）。

<script setup>
const sites = [
  {
    icon: '🖥️',
    name: 'jarod-site',
    desc: '一套仿 RuoYi 的、基于 Vue 3 + Vite 开箱即用的管理后台骨架。最初是为了重写 RuoYi 而动手学习，如今已经接近可用状态，是整个作品线里其它项目的地基。',
    tags: ['Vue 3', 'Vite', 'Element Plus', 'ECharts', 'Pinia'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/jarod-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/jarod-site' }
    ]
  },
    {
    icon: '🅰️',
    name: 'admin-ng',
    desc: 'jarod-site 的 Angular 实现',
    tags: ['Angular'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/admin-ng/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/admin-ng' }
    ]
  },
    {
    icon: '⚛️',
    name: 'admin-react',
    desc: 'jarod-site 的 React 实现',
    tags: ['React'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/admin-react/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/admin-react' }
    ]
  }
]

const products = [
  {
    icon: '👁️',
    name: 'vision-sentry-vender',
    desc: '跑在浏览器里的 AI 视觉监控前端。开摄像头、框选关注区域、设检测条件，画面按间隔送给视觉模型判定，超过阈值就报警、留证据、推通知。支持最多 4 路机位同时值守，告警帧存进 IndexedDB 可下载打包。',
    tags: ['Vue 3', 'Vite', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/vision-sentry-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-vender' }
    ]
  },
  {
    icon: '🅰️',
    name: 'vision-sentry-ng-vender',
    desc: 'vision-sentry 的 Angular 实现。同一套 AI 视觉监控逻辑，组件层基于 Angular 框架重写，保持摄像头接入、区域框选、阈值告警、IndexedDB 证据存储等功能对齐。',
    tags: ['Angular', 'TypeScript', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/vision-sentry-ng-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-ng-vender' }
    ]
  },
  {
    icon: '⚛️',
    name: 'vision-sentry-react-vender',
    desc: 'vision-sentry 的 React 实现。同一套 AI 视觉监控逻辑，组件层基于 React 框架重写，保持摄像头接入、区域框选、阈值告警、IndexedDB 证据存储等功能对齐。',
    tags: ['React', 'TypeScript', 'IndexedDB', 'PWA', 'MediaPipe'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/vision-sentry-react-vender/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/vision-sentry-react-vender' }
    ]
  }
]

const clients = [
  {
    icon: '⚛️',
    name: 'oos-client-react',
    desc: 'RustFS 企业网盘的 React 客户端。面向企业级文件存储、分享与协作场景，支持 PWA，可安装到桌面与移动端。',
    tags: ['React', 'TypeScript', 'Vite', 'PWA'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/oos-client-react' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-react' }
    ]
  },
  {
    icon: '💚',
    name: 'oos-client-vue',
    desc: 'RustFS-OOS 企业级对象存储网盘系统的 Vue 客户端。基于 Ant Design Vue 组件体系，内置主题守卫与浏览器兼容检测，支持 PWA。',
    tags: ['Vue 3', 'Ant Design Vue', 'Vite', 'TanStack Query', 'PWA'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/oos-client-vue/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-vue' }
    ]
  },
  {
    icon: '🅰️',
    name: 'oos-client-ng',
    desc: 'RustFS OOS 企业网盘的 Angular 客户端，主打端到端加密与实时协同编辑，组件层基于 Ant Design，支持 PWA。',
    tags: ['Angular', 'TypeScript', 'Ant Design', 'PWA'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/oos-client-ng/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/oos-client-ng' }
    ]
  }
]

const websites = [
  {
    icon: '▲',
    name: 'official-website-nextjs',
    desc: '公司官网模板的 Next.js 实现，基于 App Router 与服务端渲染，适合需要动态能力与 SSR/ISR 的官网场景。',
    tags: ['Next.js', 'React', 'TypeScript'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/official-website-nextjs' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/official-website-nextjs' }
    ]
  },
  {
    icon: '🚀',
    name: 'official-website-sample',
    desc: '公司官网模板的 Astro 实现，默认零 JS 输出，主打极致的首屏性能与静态部署。',
    tags: ['Astro', 'TypeScript', 'SSG'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/official-website-sample' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/official-website-sample' }
    ]
  },
  {
    icon: '💚',
    name: 'official-website-nuxt',
    desc: '公司官网模板的 Nuxt 实现，基于 Vue 3 与服务端渲染，SEO 与内容型页面开箱即用。',
    tags: ['Nuxt', 'Vue 3', 'TypeScript'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/official-website-nuxt' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/official-website-nuxt' }
    ]
  }
]

const vizSites = [
  {
    icon: '🗺️',
    name: 'geo-map-site',
    desc: '中国行政区域地图可视化。从国家级逐级下钻到省级，显示区域编码、层级与子级数量统计，配合省份分级分布展示。',
    tags: ['Vue 3', 'ECharts', '地图可视化'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/geo-map-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/geo-map-site' }
    ]
  },
  {
    icon: '🌍',
    name: '3d-earth-site',
    desc: '3D 地球仪可视化，基于 Three.js 渲染的可交互地球模型，支持旋转缩放与点位标注。',
    tags: ['Three.js', 'WebGL', '3D 地球'],
    links: [
      { text: '预览', href: 'https://jarodchen.github.io/3d-earth-site/' },
      { text: 'GitHub', href: 'https://github.com/jarodchen/3d-earth-site' }
    ]
  }
]
</script>

## 🏢 中后台管理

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

## 👁️ AI 视觉监控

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

## 📦 RustFS OOS 企业网盘 · 多框架客户端

同一个 **RustFS OOS 企业级对象存储网盘系统**，分别用三大前端框架各实现了一遍客户端。它们功能对齐、接口一致，可以直接横向对比三种框架在同类业务下的实现差异。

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

## 🌐 公司官网模板 · 多框架实现

同一套**公司官网模板**，分别用 Next.js、Astro、Nuxt 三种框架各实现了一遍。页面结构、内容与 SEO 处理保持一致，可以直接横向对比三种框架在官网这类内容型站点下的开发体验与产物差异。

<div class="cards-grid">
  <div v-for="w in websites" :key="w.name" class="card">
    <div class="card-icon">{{ w.icon }}</div>
    <h3 class="card-title">{{ w.name }}</h3>
    <p class="card-desc">{{ w.desc }}</p>
    <div class="card-tags">
      <span v-for="tag in w.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>
    <div v-if="w.links && w.links.length" class="card-links">
      <a
        v-for="link in w.links"
        :key="link.text"
        :href="link.href"
        class="card-link"
        target="_blank"
        rel="noopener"
      >{{ link.text }} →</a>
    </div>
  </div>
</div>

## 🗺️ 地图可视化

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
