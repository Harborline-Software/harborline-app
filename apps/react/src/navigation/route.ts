// The page an address names, read from identity and never from a label (DES-0008 design.md §11: renaming a thing never changes
// its address). apps/blazor/Navigation/ShellRoute.cs reads and writes the same paths; change both or neither.
//   /                                     Home
//   /<destination>                        a destination, by its navigation item id
//   /<destination>/<record>               a record page
//   /<destination>/place/<tree>/<path…>   a place on a tree (loc or sys), by the tree's own keys
// Whether the destination, record or place exists is the caller's to check against its data.
export type Tree = 'loc' | 'sys'
export type Route =
  | { readonly page: 'home' }
  | { readonly page: 'list'; readonly dest: string }
  | { readonly page: 'record'; readonly dest: string; readonly record: string }
  | { readonly page: 'place'; readonly dest: string; readonly tree: Tree; readonly path: readonly string[] }
  | { readonly page: 'not-found' }

// A fresh value each time, so two refused addresses are two routes and moving between them redraws the page.
const notFound = (): Route => ({ page: 'not-found' })

export function parseRoute(pathname: string): Route {
  let parts: string[]
  try { parts = pathname.split('/').filter(Boolean).map(decodeURIComponent) } catch { return notFound() }
  const [dest, second, tree, ...path] = parts
  if (!dest) return { page: 'home' }
  if (second === undefined) return { page: 'list', dest }
  if (second !== 'place') return tree === undefined ? { page: 'record', dest, record: second } : notFound()
  return (tree === 'loc' || tree === 'sys') && path.length > 0 ? { page: 'place', dest, tree, path } : notFound()
}

export function routePath(route: Route): string {
  const at = (...parts: readonly string[]) => `/${parts.map(encodeURIComponent).join('/')}`
  switch (route.page) {
    case 'list': return at(route.dest)
    case 'record': return at(route.dest, route.record)
    case 'place': return at(route.dest, 'place', route.tree, ...route.path)
    default: return '/'
  }
}
