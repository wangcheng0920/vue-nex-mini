import { extend, isArray } from '@vue/shared'
import { createDep, type Dep } from './dep'
import type { ComputedRefImpl } from './computed'

export type EffectScheduler = (...args: any[]) => any
type KeyToDepMap = Map<any, Dep>
const targetMap = new WeakMap<any, KeyToDepMap>()
export interface ReactiveEffectOptions {
  lazy?: boolean
  scheduler?: EffectScheduler
}

export function effect<T = any>(fn: () => T, options?: ReactiveEffectOptions) {
  const _effect = new ReactiveEffect(fn)

  if (options) {
    extend(_effect, options)
  }

  if (!options || !options.lazy) {
    _effect.run()
  }
}

export let activeEffect: ReactiveEffect | undefined

export class ReactiveEffect<T = any> {
  computed?: ComputedRefImpl<T>

  constructor(
    public fn: () => T,
    public scheduler: EffectScheduler | null = null,
  ) {}

  run() {
    activeEffect = this
    return this.fn()
  }
}

export function track(target: object, key: unknown) {
  if (!activeEffect) return

  let depsMap = targetMap.get(target)
  if (!depsMap) {
    // TODO 为什么这里是Map而不是WeakMap
    targetMap.set(target, (depsMap = new Map()))
  }

  // Q: 这里不会重复跟踪吗 是否有必要
  // A: 实际这里不是重复的问题而是后一次覆盖前一次（target、key唯一）、正确的处理应该是一个集合
  // depsMap.set(key, activeEffect)

  let dep = depsMap.get(key)
  if (!dep) {
    depsMap.set(key, (dep = createDep()))
  }

  trackEffects(dep)

  // console.log('track: 收集依赖')
  // console.log(targetMap)
}

export function trackEffects(dep: Dep) {
  dep.add(activeEffect!)
}

export function trigger(target: object, key: unknown, newValue: unknown) {
  // console.log('trigger: 触发依赖')

  let depsMap = targetMap.get(target)

  if (!depsMap) return

  const dep = depsMap.get(key)

  if (!dep) return

  triggerEffects(dep)
}

/**
 * 依次触发dep中保存的依赖
 * @param dep
 */
export function triggerEffects(dep: Dep) {
  const effects = isArray(dep) ? dep : [...dep]

  // TODO 这里会死循环
  // for (const effect of effects) {
  //   triggerEffect(effect)
  // }

  // TODO 这里先执行计算属性的effect 然后执行其他
  for (const effect of effects) {
    if (effect.computed) {
      triggerEffect(effect)
    }
  }

  for (const effect of effects) {
    if (!effect.computed) {
      triggerEffect(effect)
    }
  }
}

export function triggerEffect(effect: ReactiveEffect) {
  if (effect.scheduler) {
    effect.scheduler()
  } else {
    // TODO Q: 这里应该是fn() 为什么视频上是run()
    // effect.fn()
    // TODO ai说这里应该是run
    effect.run()
  }
}
