/**
 * The unsubscribe token leaves the address before any measurement tag can read
 * it: this runs while the <head> is parsed, before hydration, and keeps the
 * token in memory for the form. Without JavaScript nothing happens.
 */
export const BAJA_PATH = /^\/alertas\/baja\/*$/i

declare global {
  interface Window {
    __kasatBajaToken?: string
  }
}

export const TAKE_BAJA_TOKEN_EARLY = `(function(){try{if(!${BAJA_PATH}.test(location.pathname)||!location.hash)return;var t=new URLSearchParams(location.hash.slice(1)).get('t');if(t)window.__kasatBajaToken=t;history.replaceState(history.state,'',location.pathname+location.search)}catch(e){}})()`
