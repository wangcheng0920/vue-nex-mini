import { hasChanged } from '@vue/shared'
import { createDep, type Dep } from './dep'
import { activeEffect, trackEffects, triggerEffects } from './effect'
import { toReactive } from './reactive'

export interface Ref<T = any> {
  value: T
}

export function ref(value?: unknown) {
  return createRef(value, false)
}

function createRef(rawValue: unknown, shallow: boolean) {
  if (isRef(rawValue)) {
    return rawValue
  }

  return new RefImpl(rawValue, shallow)
}

class RefImpl<T> {
  private _value: T
  private _rawValue: T

  public dep?: Dep = undefined

  public readonly __v_isRef = true

  constructor(
    value: T,
    public readonly __v_isShallow: boolean,
  ) {
    this._rawValue = value
    this._value = __v_isShallow ? value : toReactive(value)
  }

  get value() {
    trackRefValue(this)
    return this._value
  }

  set value(newValue) {
    if (hasChanged(newValue, this._rawValue)) {
      this._rawValue = newValue
      this._value = toReactive(newValue)
      triggerRefValue(this)
    }
  }
}

export function trackRefValue(ref) {
  console.log('trackRefValue')

  // TODO Q:如果是对象的话，目前跟这里还没有关系，走的完全是toReactive得到的Proxy数据，那么这里触发多次有没有影响
  // A:目前观察到这里确实是会触发多次但是因为fn是同一个所以并不会有影响
  if (activeEffect) {
    console.log('trackRefValue inner')
    trackEffects(ref.dep || (ref.dep = createDep()))
  }
}

export function triggerRefValue(ref) {
  console.log('triggerRefValue')

  if (ref.dep) {
    console.log('triggerRefValue inner')
    triggerEffects(ref.dep)
  }
}

export function isRef(r: any): r is Ref {
  return !!(r && r.__v_isRef === true)
}
