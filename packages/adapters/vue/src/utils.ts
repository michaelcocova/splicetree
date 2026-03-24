import type { SpliceTreeData, SpliceTreeInstance } from '@splicetree/core'

export function isStructuralChange(
  prev: any[],
  next: any[],
  keyField: string,
  parentField: string,
) {
  const prevMap = new Map<string, any>()
  for (const it of prev ?? []) {
    const id = String(Reflect.get(it, keyField))
    prevMap.set(id, it)
  }
  let structural = false
  const nextMap = new Map<string, any>()
  for (const it of next ?? []) {
    const id = String(Reflect.get(it, keyField))
    nextMap.set(id, it)
    const old = prevMap.get(id)
    if (!old) {
      structural = true
      continue
    }
    const nextParent = Reflect.get(it, parentField)
    const oldParent = Reflect.get(old, parentField)
    if (nextParent !== oldParent) {
      structural = true
    }
  }
  for (const id of prevMap.keys()) {
    if (!nextMap.has(id)) {
      structural = true
      break
    }
  }
  return structural
}

export function applyFieldPatches<T extends SpliceTreeData = SpliceTreeData>(
  api: SpliceTreeInstance<T>,
  next: T[],
  keyField: string,
  parentField: string,
) {
  for (const it of next ?? []) {
    const id = String(Reflect.get(it, keyField))
    const node = api.getNode(id) as any
    if (!node) {
      continue
    }
    const patch: Record<string, any> = {}
    for (const k of Object.keys(it)) {
      if (k === keyField || k === parentField) {
        continue
      }
      const nv = (it as any)[k]
      const ov = node.original?.[k]
      if (nv !== ov) {
        patch[k] = nv
      }
    }
    if (Object.keys(patch).length) {
      api.updateOriginal(id, patch as Partial<T>)
    }
  }
}
