var Vue = (function (exports) {
    'use strict';

    const isArray = Array.isArray;
    const isObject = (val) => {
        return val !== null && typeof val === 'object';
    };
    const hasChanged = (value, oldValue) => {
        return !Object.is(value, oldValue);
    };
    const isFunction = (val) => {
        return typeof val === 'function';
    };

    const createDep = (effects) => {
        const dep = new Set(effects);
        return dep;
    };

    const targetMap = new WeakMap();
    function effect(fn, options) {
        const _effect = new ReactiveEffect(fn);
        if (!options || !options.lazy) {
            _effect.run();
        }
    }
    let activeEffect;
    class ReactiveEffect {
        fn;
        scheduler;
        computed;
        constructor(fn, scheduler = null) {
            this.fn = fn;
            this.scheduler = scheduler;
        }
        run() {
            activeEffect = this;
            return this.fn();
        }
    }
    function track(target, key) {
        if (!activeEffect)
            return;
        let depsMap = targetMap.get(target);
        if (!depsMap) {
            // TODO 为什么这里是Map而不是WeakMap
            targetMap.set(target, (depsMap = new Map()));
        }
        // Q: 这里不会重复跟踪吗 是否有必要
        // A: 实际这里不是重复的问题而是后一次覆盖前一次（target、key唯一）、正确的处理应该是一个集合
        // depsMap.set(key, activeEffect)
        let dep = depsMap.get(key);
        if (!dep) {
            depsMap.set(key, (dep = createDep()));
        }
        trackEffects(dep);
        console.log('track: 收集依赖');
        console.log(targetMap);
    }
    function trackEffects(dep) {
        dep.add(activeEffect);
    }
    function trigger(target, key, newValue) {
        console.log('trigger: 触发依赖');
        let depsMap = targetMap.get(target);
        if (!depsMap)
            return;
        const dep = depsMap.get(key);
        if (!dep)
            return;
        triggerEffects(dep);
    }
    /**
     * 依次触发dep中保存的依赖
     * @param dep
     */
    function triggerEffects(dep) {
        const effects = isArray(dep) ? dep : [...dep];
        // TODO 这里会死循环
        // for (const effect of effects) {
        //   triggerEffect(effect)
        // }
        // TODO 这里先执行计算属性的effect 然后执行其他
        for (const effect of effects) {
            if (effect.computed) {
                triggerEffect(effect);
            }
        }
        for (const effect of effects) {
            if (!effect.computed) {
                triggerEffect(effect);
            }
        }
    }
    function triggerEffect(effect) {
        if (effect.scheduler) {
            effect.scheduler();
        }
        else {
            // TODO Q: 这里应该是fn() 为什么视频上是run()
            // effect.fn()
            // TODO ai说这里应该是run
            effect.run();
        }
    }

    const get = createGetter();
    function createGetter() {
        return function get(target, key, receiver) {
            const res = Reflect.get(target, key, receiver);
            track(target, key);
            return res;
        };
    }
    const set = createSetter();
    function createSetter() {
        return function set(target, key, value, receiver) {
            const res = Reflect.set(target, key, value, receiver);
            trigger(target, key);
            return res;
        };
    }
    const mutableHandlers = {
        get,
        set,
    };

    const reactiveMap = new WeakMap();
    function reactive(target) {
        return createReactiveObject(target, mutableHandlers, reactiveMap);
    }
    function createReactiveObject(target, baseHandlers, proxyMap) {
        const existingProxy = proxyMap.get(target);
        if (existingProxy) {
            return existingProxy;
        }
        const proxy = new Proxy(target, baseHandlers);
        proxyMap.set(target, proxy);
        return proxy;
    }
    const toReactive = (value) => {
        return isObject(value) ? reactive(value) : value;
    };

    function ref(value) {
        return createRef(value, false);
    }
    function createRef(rawValue, shallow) {
        if (isRef(rawValue)) {
            return rawValue;
        }
        return new RefImpl(rawValue, shallow);
    }
    class RefImpl {
        __v_isShallow;
        _value;
        _rawValue;
        dep = undefined;
        __v_isRef = true;
        constructor(value, __v_isShallow) {
            this.__v_isShallow = __v_isShallow;
            this._rawValue = value;
            this._value = __v_isShallow ? value : toReactive(value);
        }
        get value() {
            trackRefValue(this);
            return this._value;
        }
        set value(newValue) {
            if (hasChanged(newValue, this._rawValue)) {
                this._rawValue = newValue;
                this._value = toReactive(newValue);
                triggerRefValue(this);
            }
        }
    }
    function trackRefValue(ref) {
        console.log('trackRefValue');
        // TODO Q:如果是对象的话，目前跟这里还没有关系，走的完全是toReactive得到的Proxy数据，那么这里触发多次有没有影响
        // A:目前观察到这里确实是会触发多次但是因为fn是同一个所以并不会有影响
        if (activeEffect) {
            console.log('trackRefValue inner');
            trackEffects(ref.dep || (ref.dep = createDep()));
        }
    }
    function triggerRefValue(ref) {
        console.log('triggerRefValue');
        if (ref.dep) {
            console.log('triggerRefValue inner');
            triggerEffects(ref.dep);
        }
    }
    function isRef(r) {
        return !!(r && r.__v_isRef === true);
    }

    class ComputedRefImpl {
        _value;
        _dirty = true;
        // TODO 这个dep表示的是什么
        dep = undefined;
        // TODO 这个effect表示的是什么
        effect;
        __v_isRef = true;
        constructor(getter) {
            this.effect = new ReactiveEffect(getter, () => {
                if (!this._dirty) {
                    this._dirty = true;
                    triggerRefValue(this);
                }
            });
            this.effect.computed = this;
        }
        get value() {
            trackRefValue(this);
            if (this._dirty) {
                this._dirty = false;
                this._value = this.effect.run();
            }
            return this._value;
        }
    }
    function computed(getterOrOptions) {
        let getter;
        const onlyGetter = isFunction(getterOrOptions);
        if (onlyGetter) {
            getter = getterOrOptions;
        }
        const cRef = new ComputedRefImpl(getter);
        return cRef;
    }

    exports.computed = computed;
    exports.effect = effect;
    exports.reactive = reactive;
    exports.ref = ref;

    return exports;

})({});
//# sourceMappingURL=vue.js.map
