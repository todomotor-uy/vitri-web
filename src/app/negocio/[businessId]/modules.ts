import type { BizCtx } from './BizContext'

export interface PanelTab {
  href: string
  label: string
  exact?: boolean
  manager?: boolean
}

/**
 * Each ERP module's screens in the panel, by module key. A module that is
 * on adds its tabs; one that is off (or not offered by the site) adds none.
 * A new module (billing, stock…) adds its entry here and its pages under
 * this folder.
 */
export const MODULE_TABS: Record<string, (ctx: BizCtx, base: string) => (PanelTab | false)[]> = {
  bookings: (ctx, base) => {
    const v = ctx.vocabulary
    return [
      { href: base, label: 'Agenda', exact: true },
      { href: `${base}/reservas`, label: v.bookings },
      { href: `${base}/servicios`, label: v.offerings, manager: true },
      ctx.agendas.resources && { href: `${base}/recursos`, label: ctx.isManager ? v.resources : 'Mis horarios' },
    ]
  },
}

/** Tabs that go after the core's (a module's own settings). */
export const MODULE_TRAILING_TABS: Record<string, (ctx: BizCtx, base: string) => (PanelTab | false)[]> = {
  bookings: (_ctx, base) => [{ href: `${base}/configuracion`, label: 'Configuración', manager: true }],
}

/** The panel's tabs for this organization and caller. */
export function panelTabs(ctx: BizCtx, base: string, extra: { classifieds: boolean }): PanelTab[] {
  const on = ctx.modules.filter((m) => m.enabled).map((m) => m.key)
  const tabs: (PanelTab | false)[] = []
  for (const k of on) tabs.push(...(MODULE_TABS[k]?.(ctx, base) ?? []))
  // Without a module that owns the home page, it is the overview.
  if (!tabs.some((t) => t && t.href === base)) tabs.unshift({ href: base, label: 'Inicio', exact: true })
  tabs.push(
    { href: `${base}/locales`, label: ctx.vocabulary.locations, manager: true },
    extra.classifieds && { href: `${base}/productos`, label: 'Productos', manager: true },
    { href: `${base}/equipo`, label: 'Equipo' },
    { href: `${base}/modulos`, label: 'Módulos', manager: true }
  )
  for (const k of on) tabs.push(...(MODULE_TRAILING_TABS[k]?.(ctx, base) ?? []))
  return tabs.filter((t): t is PanelTab => !!t && (!t.manager || ctx.isManager))
}
