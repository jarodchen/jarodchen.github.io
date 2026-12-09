import DefaultTheme from 'vitepress/theme'
import type { EnhanceAppContext } from 'vitepress'
import { defineAsyncComponent } from 'vue'
import Layout from './Layout.vue'
import HomeCarouselPosts from './components/HomeCarouselPosts.vue'
import CategoryHeroCarousel from './components/CategoryHeroCarousel.vue'
import 'vitepress-plugin-mermaid-pan-zoom/dist/style.css'
import 'vitepress-allyouneed/theme/styles/index.css'

// 关系图谱组件。
// - VaultGraph：vitepress-allyouneed 自带的原版（仅全图 + 悬停高亮，无过滤 UI）
// - GraphView：基于 VaultGraph 的 d3 布局 fork 而来，额外带搜索 / 标签 / 分类
//   过滤、边类型开关（见 docs/.vitepress/theme/GraphView.vue）。/graph 页面使用它。
// 两者均依赖 d3（force / zoom / drag），只在浏览器端有意义，故用异步组件 +
// <ClientOnly> 加载，避免打进 SSR 包。
const VaultGraph = defineAsyncComponent(
  () => import('vitepress-allyouneed/theme/components/VaultGraph.vue')
)
const GraphView = defineAsyncComponent(() => import('./GraphView.vue'))

export default {
  ...DefaultTheme,
  Layout,
  enhanceApp({ app }: EnhanceAppContext) {
    // 供首页 markdown 通过 <HomeCarouselPosts /> 调用（封面图 / 文字两种 variant）
    app.component('HomeCarouselPosts', HomeCarouselPosts)
    // 供分类详情页 markdown 通过 <CategoryHeroCarousel /> 调用（网格首位的卡片式轮播）
    app.component('CategoryHeroCarousel', CategoryHeroCarousel)
    // 原版关系图谱（无过滤）
    app.component('VaultGraph', VaultGraph)
    // 增强版关系图谱（搜索 / 标签 / 分类过滤 + 边类型开关），/graph 页面使用
    app.component('GraphView', GraphView)

    // 修复页面导航锚点跳转：劫持所有带 hash 的 <a> 链接 click，手动滚到目标位置。
    // capture=true 在 Vue Router 之前拦截；preventDefault 阻止浏览器默认滚动（会和手动滚动冲突）。
    if (typeof window !== 'undefined') {
    window.addEventListener('click', (e) => {
      const target = e.target as HTMLElement
      if (!target) return
      const link = target.closest('a') as HTMLAnchorElement | null
      if (!link || !link.hash) return
      if (link.pathname !== window.location.pathname) return
      const hash = decodeURIComponent(link.hash)
      const el = document.querySelector(hash) as HTMLElement
      if (!el) return
      e.preventDefault()
      if (window.location.hash !== link.hash) {
        history.pushState(null, '', link.hash)
      }
      setTimeout(() => {
        const header = document.querySelector('.VPNav') as HTMLElement
        const headerHeight = header ? header.offsetHeight : 0
        const layout = document.querySelector('.Layout.Layout, .Layout') as HTMLElement
        if (layout && layout.scrollHeight > layout.clientHeight + 10) {
          const offset = el.getBoundingClientRect().top - layout.getBoundingClientRect().top + layout.scrollTop - headerHeight - 10
          layout.scrollTo({ top: offset, behavior: 'smooth' })
        } else {
          const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - 10
          window.scrollTo({ top, behavior: 'smooth' })
        }
      }, 30)
    }, true)
    }
  }
}
