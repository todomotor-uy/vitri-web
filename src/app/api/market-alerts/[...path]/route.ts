/** Kasat's signed-in saved searches and subscriptions. See lib/kasat/proxy. */
import { kasatProxy } from '@/lib/kasat/proxy'

export const maxDuration = 30

const handler = kasatProxy('market-alerts', ['authorization'])

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
