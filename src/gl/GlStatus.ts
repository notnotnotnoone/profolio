import { createContext, useContext } from 'react'

export type GlStatus = { available: boolean }

/**
 * Whether the WebGL texture layer is drawing. Strips paint their CSS gradient
 * fallback only when it isn't. Defaults to unavailable, so nothing is ever left
 * blank before the layer confirms it is up.
 */
export const GlStatusContext = createContext<GlStatus>({ available: false })

export const useGlStatus = () => useContext(GlStatusContext)
