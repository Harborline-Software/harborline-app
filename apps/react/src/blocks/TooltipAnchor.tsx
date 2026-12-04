import { cloneElement, type ReactElement } from 'react'

export function TooltipAnchor({ children, 'aria-describedby': description }: { readonly children: ReactElement<{ 'aria-describedby'?: string }>; readonly 'aria-describedby'?: string }) {
  return <span>{cloneElement(children, { 'aria-describedby': description })}</span>
}
