<?php
declare(strict_types=1);

// JavaScript Number uses binary64 even for integral operands.
final class MuScalar {
    public static function spread(mixed $value): array {
        if ($value instanceof MuArray) return $value->items();
        if ($value instanceof MuCursor) return $value->remaining()->items();
        if ($value instanceof MuOrdered) return ($value->isMap ? $value->entries() : $value->valueIterator())->remaining()->items();
        if (is_string($value)) return preg_split('//u', $value, -1, PREG_SPLIT_NO_EMPTY);
        if (is_array($value)) return array_values($value);
        throw new TypeError('Expected iterable');
    }
    public static function bindParts(Closure $fn, int $count, array ...$parts): Closure {
        $prefix = array_merge(...$parts);
        $receiver = array_shift($prefix);
        if (count($prefix) !== $count) throw new TypeError('Spread length does not match callback signature');
        return self::bind($fn, $receiver, ...$prefix);
    }

    public static function get(mixed $object, mixed $key): mixed {
        if ($key===MuSymbol::AsyncIterator) {
            if ($object instanceof MuAsyncIterator) return static fn()=>$object;
            if ($object instanceof MuInstance) return is_callable([$object,'muSymbolAsyncIterator']) ? $object->muSymbolAsyncIterator(...) : MuMissing::Value;
        }
        if (($object instanceof MuAsyncIterator && in_array($key,['next','return','throw'],true)) ||
            ($object instanceof MuEventTarget && in_array($key,['addEventListener','removeEventListener','dispatchEvent'],true)) ||
            ($object instanceof MuPromise && in_array($key,['then','catch','finally'],true))) return $object->$key(...);
        if ($object instanceof MuEventTarget || $object instanceof MuDomEvent) return $object->get($key);
        if ($object instanceof MuAbortController) return match ($key) {
            'signal'=>$object->signal,'abort'=>$object->abort(...),default=>MuMissing::Value
        };
        if ($object instanceof MuArray && $key==='push') return $object->push(...);
        if ($object instanceof MuArray && $key==='join') return static fn($sep=',')=>implode($sep,$object->items());
        if ($object instanceof MuResponse || $object instanceof MuUpload) return $object->get($key);
        if ($object instanceof MuNavigation) return $object->get($key);
        if ($object instanceof MuFormData && in_array($key,['get','getAll','has','append','set','delete'],true)) return $object->$key(...);
        if ($object instanceof MuNamespace) return $object->get($key);
        if ($object instanceof stdClass) return property_exists($object, $key) ? $object->$key : MuMissing::Value;
        if ($object instanceof Throwable && $key === 'message') return $object->getMessage();
        if (is_string($object) && $key === 'length') return self::length($object);
        if ($object instanceof MuArray || $object instanceof MuRecord || $object instanceof MuInstance) return $object->get($key);
        throw new TypeError('Expected array, data object or string length');
    }

    public static function checked(mixed $value, string $type): mixed {
        if ($type === 'mixed' || get_debug_type($value) === $type) return $value;
        if ($type === 'float' && is_int($value)) return (float)$value;
        throw new TypeError('Expected ' . $type . ', got ' . get_debug_type($value));
    }

    // Only extracted methods carry a receiver-aware implementation. Binding
    // an already bound closure can prepend arguments but cannot replace this.
    private static ?WeakMap $receivers = null;
    public static function extracted(Closure $implementation): Closure {
        $method = static fn(mixed ...$args) => $implementation(null, ...$args);
        self::$receivers ??= new WeakMap();
        self::$receivers[$method] = $implementation;
        return $method;
    }

    public static function bind(Closure $method, mixed $receiver, mixed ...$fixed): Closure {
        $implementation = self::$receivers[$method] ?? null;
        return $implementation === null ? self::partial($method, ...$fixed)
            : self::partial($implementation, $receiver, ...$fixed);
    }

    public static function partial(Closure $method, mixed ...$fixed): Closure {
        return static fn(mixed ...$args) => $method(...$fixed, ...$args);
    }

    public static function putReceiver(mixed $receiver, string $key, mixed $value): mixed {
        if ($receiver instanceof MuNavigation || $receiver instanceof MuInstance || $receiver instanceof MuRecord || $receiver instanceof MuEventTarget || $receiver instanceof MuDomEvent) return $receiver->put($key, $value);
        throw new TypeError('Invalid binding receiver');
    }

    public static function assign(mixed $value, Closure $setter): mixed {
        $setter($value);
        return $value;
    }

    public static function read(mixed $value): mixed {
        return $value;
    }

    public static function reference(string $name): Closure {
        static $functions = [];
        return $functions[$name] ??= Closure::fromCallable($name);
    }

    public static function length(string $text): float {
        // Count UTF-8 lead bytes and add a second UTF-16 unit for astral code points.
        $count = 0;
        for ($i = 0, $n = strlen($text); $i < $n; ++$i) {
            $byte = ord($text[$i]);
            if (($byte & 192) !== 128) $count += $byte >= 240 ? 2 : 1;
        }
        return $count;
    }

    public static function round(float $x): float {
        if (!is_finite($x) || $x == 0.0) return $x;
        if ($x < 0 && $x >= -0.5) return -0.0;
        $low = floor($x);
        return $x - $low >= 0.5 ? $low + 1.0 : $low;
    }

    public static function sign(float $x): float {
        return $x > 0 ? 1.0 : ($x < 0 ? -1.0 : $x);
    }

    public static function trunc(float $x): float {
        if ($x < 0 && $x > -1) return -0.0;
        return $x < 0 ? ceil($x) : floor($x);
    }

    public static function extreme(bool $min, float ...$values): float {
        $best = $min ? INF : -INF;
        foreach ($values as $x) {
            if (is_nan($x)) return NAN;
            if ($min ? $x < $best : $x > $best) $best = $x;
            if ($best == 0 && $x == 0 && (fdiv(1.0, $x) < 0) === $min) $best = $x;
        }
        return $best;
    }
}

enum MuMissing { case Value; }

function muNullable(mixed $value): mixed {
    return $value === MuMissing::Value ? null : $value;
}

// Indexed compound assignments read the old value before evaluating the RHS.
final class MuUpdate {
    public function __construct(private MuArray|MuRecord|MuInstance $owner, private mixed $key, private float $old) {}

    public function apply(int $op, float $rhs): float {
        $next = match ($op) {
            1, 5 => $this->old + $rhs, 2, 6 => $this->old - $rhs,
            3 => $this->old * $rhs, 4 => fdiv($this->old, $rhs)
        };
        $this->owner->put($this->key, $next);
        return $op >= 5 ? $this->old : $next;
    }
}

trait MuIndexed {
    public function update(mixed $key): MuUpdate {
        return new MuUpdate($this, $key, $this->get($key));
    }
}

// Expose generated public fields, hooks and methods only. Private backing
// properties never use the public mu_ prefix.
abstract class MuInstance {
    use MuIndexed;
    public function __construct() {}
    final public function get(string $name): mixed {
        $id = 'mu_' . $name;
        if (property_exists($this, $id)) return $this->$id;
        if (in_array($id, get_class_methods($this), true)) return $this->$id(...);
        throw new Error('Unknown instance member');
    }
    final public function put(string $name, mixed $value): mixed {
        $id = 'mu_' . $name;
        if (!property_exists($this, $id)) throw new Error('Unknown instance property');
        $this->$id = $value;
        return $value;
    }
}

final readonly class MuObjectMethod { public function __construct(public Closure $body) {} }
final class MuRecord {
    use MuIndexed;
    private array $data = [];
    private mixed $asyncFactory = MuMissing::Value;
    public function styleEntries(): array {
        return array_filter($this->data,static fn($value)=>is_scalar($value));
    }

    public function __construct(mixed ...$pairs) {
        for ($i = 0; $i < count($pairs); $i += 2) $this->put($pairs[$i], $pairs[$i + 1]);
    }

    private static function key(mixed $key): string {
        if (is_string($key)) return $key;
        if (is_float($key) && $key == (int)$key) return (string)(int)$key;
        throw new TypeError('Expected string or integral property name');
    }

    public function get(mixed $key): mixed {
        if ($key===MuSymbol::AsyncIterator) return $this->asyncFactory;
        $id = self::key($key);
        return array_key_exists($id, $this->data) ? $this->data[$id] : MuMissing::Value;
    }

    public function put(mixed $key, mixed $value): mixed {
        if ($value instanceof MuObjectMethod) $value=$value->body->bindTo($this,null);
        if ($key===MuSymbol::AsyncIterator) return $this->asyncFactory=$value;
        return $this->data[self::key($key)] = $value;
    }
}

// A wrapper preserves array identity across argument passing and assignment.
final class MuArray {
    use MuIndexed;
    public function __construct(private array $values = []) {
        if (!array_is_list($values)) throw new TypeError('Expected dense array');
    }

    public function length(): float { return count($this->values); }
    public function copy(): self { return new self($this->values); }
    public function concat(self ...$others): self {
        $values = $this->values;
        foreach ($others as $other) array_push($values, ...$other->values);
        return new self($values);
    }
    public function push(mixed ...$values): float { return array_push($this->values, ...$values); }
    public function unshift(mixed ...$values): float { return array_unshift($this->values, ...$values); }
    public function pop(): mixed { return $this->values ? array_pop($this->values) : MuMissing::Value; }
    public function shift(): mixed { return $this->values ? array_shift($this->values) : MuMissing::Value; }
    public function reverse(): self {
        $this->values = array_reverse($this->values);
        return $this;
    }
    private function offset(float $value): int {
        $n = count($this->values);
        if (is_nan($value)) return 0;
        $value = MuScalar::trunc($value);
        return (int)($value < 0 ? max(0, $n + $value) : min($value, $n));
    }
    public function slice(float $start = 0.0, float $end = INF): self {
        $from = $this->offset($start);
        return new self(array_slice($this->values, $from, max(0, $this->offset($end) - $from)));
    }
    private function find(mixed $value, float $from, bool $sameValueZero): float {
        for ($i = $this->offset($from), $n = count($this->values); $i < $n; ++$i) {
            $item = $this->values[$i];
            if ($item === $value || ($sameValueZero && is_float($value) && is_nan($value) &&
                is_float($item) && is_nan($item))) return $i;
        }
        return -1;
    }
    public function includes(mixed $value, float $from = 0.0): bool { return $this->find($value, $from, true) >= 0; }
    public function indexOf(mixed $value, float $from = 0.0): float { return $this->find($value, $from, false); }
    public function items(): array { return $this->values; }
    public function cursor(): MuCursor { return new MuCursor($this, 'value'); }

    private static function index(mixed $key): int {
        if (is_string($key) && preg_match('/^(0|[1-9][0-9]*)$/D', $key)) $key = (float)$key;
        if (!is_float($key) && !is_int($key) || $key < 0 || $key > 4294967294 || $key != (int)$key)
            throw new RangeException('Invalid dense array index');
        return (int)$key;
    }

    public function get(mixed $key): mixed {
        if ($key === 'length') return $this->length();
        $i = self::index($key);
        return $i < count($this->values) ? $this->values[$i] : MuMissing::Value;
    }

    public function put(mixed $key, mixed $value): mixed {
        $i = self::index($key);
        if ($i > count($this->values)) throw new RangeException('Sparse array write');
        return $this->values[$i] = $value;
    }
}

// Typed hashes implement SameValueZero without PHP's numeric string coercion.
// Sequence numbers never get reused, even after clear() with live cursors.
final class MuOrdered {
    private array $index = [];
    private array $entries = [];
    private int $sequence = 0;

    public function __construct(?MuArray $values = null, public readonly bool $isMap = false) {
        if ($values) foreach ($values->items() as $value) $this->add($value);
    }

    private static function hash(mixed $key): string {
        if ($key === null) return 'null';
        if (is_string($key)) return 's' . $key;
        if (is_bool($key)) return $key ? 'true' : 'false';
        if (is_object($key)) return 'o' . spl_object_id($key);
        if (!is_float($key) && !is_int($key)) throw new TypeError('Unsupported collection key');
        return is_nan($key) ? 'nan' : 'n' . pack('E', $key == 0 ? 0.0 : $key);
    }

    public function size(): float { return count($this->index); }
    public function has(mixed $key): bool { return isset($this->index[self::hash($key)]); }
    public function lookup(mixed $key): mixed {
        $pos = $this->index[self::hash($key)] ?? null;
        return $pos === null ? MuMissing::Value : $this->entries[$pos][1];
    }
    public function set(mixed $key, mixed $value): self {
        if (is_float($key) && $key == 0) $key = 0.0;
        $pos = $this->index[self::hash($key)] ??= $this->sequence++;
        $this->entries[$pos] = [$key, $value];
        return $this;
    }
    public function add(mixed $key): self {
        if (is_float($key) && $key == 0) $key = 0.0;
        return $this->set($key, $key);
    }
    public function delete(mixed $key): bool {
        $hash = self::hash($key);
        if (!isset($this->index[$hash])) return false;
        unset($this->entries[$this->index[$hash]], $this->index[$hash]);
        return true;
    }
    public function clear(): void { $this->entries = $this->index = []; }
    public function keyIterator(): MuCursor { return new MuCursor($this, 'key'); }
    public function valueIterator(): MuCursor { return new MuCursor($this, 'value'); }
    public function entries(): MuCursor { return new MuCursor($this, 'pair'); }

    public function take(int &$position, string $mode): MuStep {
        while ($position < $this->sequence) {
            $entry = $this->entries[$position++] ?? null;
            if ($entry !== null) return new MuStep(false, match ($mode) {
                'key' => $entry[0], 'value' => $entry[1], 'pair' => new MuArray($entry)
            });
        }
        return new MuStep(true);
    }
}

final readonly class MuStep {
    public function __construct(public bool $done, public mixed $value = MuMissing::Value) {}
}

final class MuCursor {
    private int $position = 0;
    public function __construct(private MuOrdered|MuArray|null $source, private string $mode) {}
    public function next(): MuStep {
        if ($this->source instanceof MuArray) {
            if ($this->position < $this->source->length()) return new MuStep(false, $this->source->get($this->position++));
        } elseif ($this->source !== null) {
            $step = $this->source->take($this->position, $this->mode);
            if (!$step->done) return $step;
        }
        $this->source = null;
        return new MuStep(true);
    }
    public function remaining(): MuArray {
        $values = [];
        while (!($step = $this->next())->done) $values[] = $step->value;
        return new MuArray($values);
    }
}

// Each generated graph owns a separate set of live bindings. A null value is ready.
trait MuModuleState {
    private static array $slots = [];
    private static bool $started = false;

    public static function read(int $index): mixed {
        if (!array_key_exists($index, self::$slots)) throw new Error('Uninitialized module binding');
        return self::$slots[$index];
    }

    public static function write(int $index, mixed $value): mixed {
        self::read($index);
        return self::$slots[$index] = $value;
    }
}

// Promise callbacks run on a FIFO job queue shared by the generated unit.
// Fiber suspension preserves local variables and try/finally across awaits.
final class MuRejection extends Exception {
    public function __construct(public mixed $reason) { parent::__construct('Promise rejected'); }
}

final class MuPromise {
    public static function add(mixed $a, mixed $b): mixed {
        return is_string($a) || is_string($b) ? $a . $b : $a + $b;
    }
    private static ?SplQueue $jobs = null;
    private static ?WeakMap $tasks = null;
    private int $state = 0;
    private mixed $value = null;
    private array $listeners = [];

    public function __construct(?Closure $executor = null) {
        if (!$executor) return;
        $done = false;
        $resolve = function ($value = null) use (&$done) {
            if (!$done) { $done = true; $this->adopt($value); }
        };
        $reject = function ($reason = null) use (&$done) {
            if (!$done) { $done = true; $this->finish(2, $reason); }
        };
        try { $executor($resolve, $reject); }
        catch (Throwable $e) { $reject(self::reason($e)); }
    }

    public static function reason(Throwable $e): mixed {
        return $e instanceof MuRejection ? $e->reason : $e;
    }
    public static function enqueue(Closure $job): void {
        (self::$jobs ??= new SplQueue())->enqueue($job);
    }
    public static function drain(): void {
        while (self::$jobs && !self::$jobs->isEmpty()) (self::$jobs->dequeue())();
    }
    private function finish(int $state, mixed $value): void {
        if ($this->state) return;
        $this->state = $state;
        $this->value = $value;
        foreach ($this->listeners as $job) self::enqueue($job);
        $this->listeners = [];
    }
    private function adopt(mixed $value): void {
        if ($value === $this) $this->finish(2, new TypeError('Promise cycle'));
        elseif ($value instanceof self) self::enqueue(fn() => $value->then(
            fn($v) => $this->finish(1, $v), fn($e) => $this->finish(2, $e)));
        elseif ($value instanceof MuRecord && ($then=$value->get('then')) instanceof Closure) {
            self::enqueue(function () use ($then) {
                $called = false;
                $accept = function ($v = null) use (&$called) {
                    if (!$called) { $called = true; $this->adopt($v); }
                };
                $decline = function ($e = null) use (&$called) {
                    if (!$called) { $called = true; $this->finish(2, $e); }
                };
                try { $then($accept, $decline); }
                catch (Throwable $e) { $decline(self::reason($e)); }
            });
        }
        else $this->finish(1, $value);
    }
    public static function resolve(mixed $value = null): self {
        if ($value instanceof self) return $value;
        $result = new self();
        $result->adopt($value);
        return $result;
    }
    public static function reject(mixed $reason = null): self {
        $result = new self();
        $result->finish(2, $reason);
        return $result;
    }
    public function then(?Closure $ok = null, ?Closure $bad = null): self {
        $next = new self();
        $job = function () use ($ok, $bad, $next) {
            $handler = $this->state === 1 ? $ok : $bad;
            if (!$handler) { $next->finish($this->state, $this->value); return; }
            try { $next->adopt($handler($this->value)); }
            catch (Throwable $e) { $next->finish(2, self::reason($e)); }
        };
        if ($this->state) self::enqueue($job);
        else $this->listeners[] = $job;
        return $next;
    }
    public function catch(Closure $bad): self { return $this->then(null, $bad); }
    public function finally(Closure $fn): self {
        return $this->then(fn($v) => self::resolve($fn())->then(fn() => $v),
            fn($e) => self::resolve($fn())->then(fn() => self::reject($e)));
    }
    public static function task(Closure $body): self {
        $result = new self();
        $fiber = new Fiber(function () use ($body, $result) {
            try { $result->adopt($body()); }
            catch (Throwable $e) { $result->finish(2, self::reason($e)); }
        });
        self::$tasks ??= new WeakMap();
        self::$tasks[$fiber] = true;
        $fiber->start();
        return $result;
    }
    public static function await(mixed $value): mixed {
        $p = self::resolve($value);
        $fiber = Fiber::getCurrent();
        if ($fiber && isset(self::$tasks[$fiber])) {
            $p->then(fn($v) => $fiber->resume($v), fn($e) => $fiber->throw(new MuRejection($e)));
            return Fiber::suspend();
        }
        self::drain();
        while (!$p->state && MuEventLoop::tick()) self::drain();
        if (!$p->state) throw new LogicException('Pending promise without a runnable job');
        if ($p->state === 2) throw ($p->value instanceof Throwable ? $p->value : new MuRejection($p->value));
        return $p->value;
    }
    public static function combine(string $mode, mixed $input): self {
        return new self(static function ($resolve, $reject) use ($mode, $input) {
            $items = MuScalar::spread($input);
            $remaining = count($items);
            $values = array_fill(0, $remaining, null);
            $complete = static function () use ($mode, $resolve, $reject, &$values) {
                if ($mode === 'any') $reject((object)['name'=>'AggregateError','errors'=>new MuArray($values)]);
                elseif ($mode !== 'race') $resolve(new MuArray($values));
            };
            if (!$remaining) $complete();
            foreach ($items as $i => $item) {
                $store = static function ($value, $ok) use ($mode, $i, $resolve, $reject, &$remaining, &$values, $complete) {
                    if ($mode === 'race' || ($mode === 'any' && $ok) || ($mode === 'all' && !$ok)) {
                        ($ok ? $resolve : $reject)($value);
                        return;
                    }
                    $values[$i] = $mode === 'allSettled' ? ($ok ? (object)['status'=>'fulfilled','value'=>$value]
                        : (object)['status'=>'rejected','reason'=>$value]) : $value;
                    if (--$remaining === 0) $complete();
                };
                self::resolve($item)->then(fn($v) => $store($v, true), fn($e) => $store($e, false));
            }
        });
    }
}

final class MuNamespace {
    public static function instance(string $id, array $exports): self {
        static $instances = [];
        return $instances[$id] ??= new self($exports);
    }
    public function __construct(private array $exports) {}
    public function get(string $key): mixed {
        return isset($this->exports[$key]) ? ($this->exports[$key])() : MuMissing::Value;
    }
    public static function load(string $dir, string $path, array $modules): MuPromise {
        return MuPromise::resolve()->then(static function () use ($dir, $path, $modules) {
            if (!str_starts_with($path, './') && !str_starts_with($path, '../')) throw new TypeError('Expected relative module path');
            $parts = $dir === '.' ? [] : explode('/', $dir);
            foreach (explode('/', $path) as $part) {
                if ($part === '.' || $part === '') continue;
                if ($part === '..') {
                    if (!$parts) throw new TypeError('Path outside project');
                    array_pop($parts);
                } else $parts[] = $part;
            }
            $name = implode('/', $parts);
            $paths = str_ends_with($name, '.js') ? [substr($name, 0, -3).'.ts'] :
                (str_ends_with($name, '.ts') ? [$name] : [$name.'.ts', $name.'/index.ts']);
            foreach ($paths as $id) if (isset($modules[$id])) return ($modules[$id])();
            throw new TypeError('Unknown project module');
        });
    }
}

// The host owns streams. Readiness registrations are one-shot and never
// consume bytes or close descriptors. Timers use monotonic nanoseconds.
final class MuEventLoop {
    private static int $serial = 0;
    private static array $timers = [], $streams = [];
    private static function schedule(Closure $fn, float $ms, bool $repeat, array $args): int {
        $delay = (int)(max($repeat ? 1 : 0, min(2147483647, $ms)) * 1000000);
        $id = ++self::$serial;
        self::$timers[$id] = [hrtime(true)+$delay, $repeat ? $delay : 0, $fn, $args];
        return $id;
    }
    public static function setTimeout(Closure $fn, float $ms=0, mixed ...$args): int {
        return self::schedule($fn, $ms, false, $args);
    }
    private static array $frames=[];
    private static ?int $frameTimer=null;
    private static float $lastFrame=0;
    public static function requestAnimationFrame(Closure $fn): int {
        $id=++self::$serial;
        self::$frames[$id]=$fn;
        self::scheduleFrame();
        return $id;
    }
    public static function cancelAnimationFrame(int|float $id): void {
        unset(self::$frames[(int)$id]);
        if (!self::$frames && self::$frameTimer!==null) {
            self::cancel(self::$frameTimer);
            self::$frameTimer=null;
        }
    }
    private static function scheduleFrame(): void {
        if (self::$frameTimer!==null || !self::$frames) return;
        $now=hrtime(true)/1e6;
        $delay=self::$lastFrame?max(0,self::$lastFrame+1000/60-$now):1000/60;
        self::$frameTimer=self::setTimeout(static function () {
            MuEventTarget::beginFrame();
            $stamp=self::$lastFrame=hrtime(true)/1e6;
            try {
                foreach (array_keys(self::$frames) as $id) {
                    if (!isset(self::$frames[$id])) continue;
                    $callback=self::$frames[$id];
                    unset(self::$frames[$id]);
                    $callback($stamp);
                }
            } finally {
                self::$frameTimer=null;
                self::scheduleFrame();
            }
        },$delay);
    }
    public static function setInterval(Closure $fn, float $ms=0, mixed ...$args): int {
        return self::schedule($fn, $ms, true, $args);
    }
    public static function cancel(int|float $id): void {
        unset(self::$timers[(int)$id], self::$streams[(int)$id]);
    }
    public static function watch(mixed $stream, Closure $fn, bool $write=false): int {
        if (!is_resource($stream) || get_resource_type($stream)!=='stream') throw new TypeError('Expected open stream');
        $id = ++self::$serial;
        self::$streams[$id] = [$stream,$fn,$write];
        return $id;
    }
    public static function readable(mixed $stream): MuPromise {
        return new MuPromise(fn($resolve) => self::watch($stream,$resolve));
    }
    public static function writable(mixed $stream): MuPromise {
        return new MuPromise(fn($resolve) => self::watch($stream,$resolve,true));
    }
    public static function tick(bool $block=true): bool {
        if (MuTransfers::pump()) return true;
        if (!self::$streams && !self::$timers && !MuTransfers::pending()) return false;
        $first = null;
        foreach (self::$timers as $id=>$item) {
            if ($first===null || $item[0]<self::$timers[$first][0]) $first=$id;
        }
        $wait = $first===null ? null : max(0, (int)ceil((self::$timers[$first][0]-hrtime(true))/1000));
        if ($wait===0) {
            [, $interval, $fn, $args] = self::$timers[$first];
            if ($interval) self::$timers[$first][0]=hrtime(true)+$interval;
            else unset(self::$timers[$first]);
            $fn(...$args);
            return true;
        }
        if (MuTransfers::pending()) $wait=min($wait??5000,5000);
        if (!$block) $wait=0;
        if (self::$streams) {
            $read=[]; $write=[]; $except=null;
            foreach (self::$streams as $id=>[$stream,,$writing]) {
                if (!is_resource($stream)) {
                    unset(self::$streams[$id]);
                    throw new RuntimeException('Watched stream closed');
                }
                if ($writing) $write[]=$stream;
                else $read[]=$stream;
            }
            $ready=stream_select($read,$write,$except,$wait===null?null:intdiv($wait,1000000),$wait===null?null:$wait%1000000);
            if ($ready===false) throw new RuntimeException('Stream selection failed');
            foreach (self::$streams as $id=>[$stream,$fn,$writing]) {
                if (in_array($stream,$writing?$write:$read,true)) {
                    unset(self::$streams[$id]);
                    $fn($stream);
                    return true;
                }
            }
        } elseif ($wait) usleep(min($wait,1000000));
        return $block;
    }
    public static function run(): void {
        do { MuPromise::drain(); } while (self::tick());
    }
}

enum MuSymbol { case AsyncIterator; }

// Custom async iterators own their state. The factory and next method are
// resolved once per iteration. Closing and throwing use the current methods.
final class MuAsyncProtocol {
    private Closure $advance;
    public function __construct(private mixed $iterator) {
        $this->advance=$this->method('next') ?? throw new TypeError('Missing iterator next');
    }
    private function method(string $name): ?Closure {
        if ($this->iterator instanceof MuAsyncIterator) return $this->iterator->$name(...);
        if ($this->iterator instanceof MuInstance && !is_callable([$this->iterator,'mu_'.$name])) return null;
        $method=MuScalar::get($this->iterator,$name);
        if ($method===null || $method===MuMissing::Value) return null;
        if (!$method instanceof Closure) throw new TypeError('Iterator method is not callable');
        return $method;
    }
    private static function step(mixed $result): object {
        if (!$result instanceof MuRecord && !$result instanceof stdClass && !$result instanceof MuInstance)
            throw new TypeError('Iterator result must be an object');
        $done=MuScalar::get($result,'done');
        return (object)['done'=>$done!==MuMissing::Value && (bool)$done,'value'=>MuScalar::get($result,'value')];
    }
    private function call(Closure $fn,array $args): MuPromise {
        try { return MuPromise::resolve($fn(...$args))->then(self::step(...)); }
        catch (Throwable $e) { return MuPromise::reject(MuPromise::reason($e)); }
    }
    public function next(mixed ...$args): MuPromise { return $this->call($this->advance,$args); }
    public function return(mixed ...$args): MuPromise {
        $fn=$this->method('return');
        return $fn ? $this->call($fn,$args) : MuPromise::resolve((object)['done'=>true,'value'=>$args[0]??MuMissing::Value]);
    }
    public function throw(mixed $reason): MuPromise {
        $fn=$this->method('throw');
        return $fn ? $this->call($fn,[$reason]) :
            $this->return()->then(static fn()=>throw new TypeError('Missing iterator throw'));
    }
}

// One request drives the native generator at a time, including across awaits.
final class MuGeneratorReturn extends Exception {
    public function __construct(public mixed $result) { parent::__construct(); }
}
final class MuAsyncIterator {
    private ?Generator $generator = null;
    private bool $closed = false;
    private ?MuPromise $tail = null;
    public function __construct(private Closure $factory) {}
    public static function from(mixed $source): self|MuAsyncProtocol {
        if ($source instanceof self) return $source;
        if ($source instanceof MuRecord || $source instanceof MuInstance) {
            $factory=MuScalar::get($source,MuSymbol::AsyncIterator);
            if (!$factory instanceof Closure) throw new TypeError('Expected Symbol.asyncIterator');
            $iterator=$factory();
            if ($iterator instanceof self) return $iterator;
            return new MuAsyncProtocol($iterator);
        }

        return new self(static function () use ($source) {
            foreach (MuScalar::spread($source) as $item) yield $item;
            return MuMissing::Value;
        });
    }
    public static function delegate(mixed $source): Generator {
        $iterator=self::from($source);
        $pending=$iterator->next();
        while (true) {
            $step=MuPromise::await($pending);
            if ($step->done) return $step->value;
            try { $sent=yield $step->value; }
            catch (MuGeneratorReturn $end) {
                $closed=MuPromise::await($iterator->return($end->result));
                if ($closed->done) throw new MuGeneratorReturn($closed->value);
                $pending=MuPromise::resolve($closed);
                continue;
            }
            catch (MuRejection $error) { $pending=$iterator->throw($error->reason); continue; }
            $pending=$iterator->next($sent);
        }
    }
    public function next(mixed $value=MuMissing::Value): MuPromise { return $this->request('next',$value); }
    public function return(mixed $value=MuMissing::Value): MuPromise { return $this->request('return',$value); }
    public function throw(mixed $value=MuMissing::Value): MuPromise { return $this->request('throw',$value); }
    private function request(string $kind,mixed $value): MuPromise {
        $run = fn()=>MuPromise::task(fn()=>$this->advance($kind,$value));
        $result = $this->tail ? $this->tail->then($run,$run) : $run();
        $this->tail=$result;
        return $result;
    }
    private function advance(string $kind,mixed $value): object {
        try {
            if ($this->closed || (!$this->generator && $kind!=='next')) {
                $this->closed=true;
                if ($kind==='throw') throw new MuRejection($value);
                return (object)['done'=>true,'value'=>$kind==='return'?MuPromise::await($value):MuMissing::Value];
            }
            if (!$this->generator) {
                $this->generator=($this->factory)();
                $this->generator->current();
            } elseif ($kind==='throw') $this->generator->throw(new MuRejection($value));
            elseif ($kind==='return') $this->generator->throw(new MuGeneratorReturn(MuPromise::await($value)));
            else $this->generator->send($value);
            while ($this->generator->valid()) {
                try { $item=MuPromise::await($this->generator->current()); }
                catch (Throwable $e) { $this->generator->throw($e); continue; }
                return (object)['done'=>false,'value'=>$item];
            }
            $this->closed=true;
            return (object)['done'=>true,'value'=>MuPromise::await($this->generator->getReturn())];
        } catch (MuGeneratorReturn $end) {
            $this->closed=true;
            return (object)['done'=>true,'value'=>$end->result];
        } catch (Throwable $e) {
            $this->closed=true;
            throw $e;
        }
    }
}

// Event dispatch over the host's local tree. The propagation path is frozen
// before invoking listeners; each phase snapshots its own listener list.
final class MuDomEvent {
    public ?MuEventTarget $target=null, $currentTarget=null;
    public bool $defaultPrevented=false, $stopped=false, $immediate=false, $passive=false;
    public readonly bool $bubbles, $cancelable, $composed;
    public readonly float $timeStamp;
    public float $eventPhase=0;
    public array $path=[];
    public mixed $data=null, $detail=null;
    public ?MuEventTarget $relatedTarget=null;
    private array $extra=[];
    public function __construct(public string $type,mixed $options=null) {
        $this->timeStamp=hrtime(true)/1000000;
        foreach (['bubbles','cancelable','composed'] as $name) $this->$name=(bool)self::option($options,$name,false);
        $this->relatedTarget=self::option($options,'relatedTarget',null);
        foreach (['key','code','inputType'] as $name) $this->extra[$name]=self::option($options,$name,'');
        foreach (['button','buttons','clientX','clientY','screenX','screenY','deltaX','deltaY','deltaZ','location'] as $name)
            $this->extra[$name]=(float)self::option($options,$name,0);
        foreach (['altKey','ctrlKey','metaKey','shiftKey','isComposing','repeat'] as $name)
            $this->extra[$name]=(bool)self::option($options,$name,false);
        foreach (['submitter','formData','state','oldURL','newURL'] as $name) $this->extra[$name]=self::option($options,$name,null);
        $this->data=self::option($options,'data',null);
        $this->detail=self::option($options,'detail',null);
    }
    public static function option(mixed $options,string $name,mixed $default): mixed {
        if (is_bool($options) && $name==='capture') return $options;
        if ($options instanceof MuRecord) {
            $value=$options->get($name);
            return $value===MuMissing::Value?$default:$value;
        }
        if (is_array($options)) return $options[$name]??$default;
        return $options instanceof stdClass ? ($options->$name??$default) : $default;
    }
    public function stopPropagation(): void { $this->stopped=true; }
    public function stopImmediatePropagation(): void { $this->stopped=$this->immediate=true; }
    public function preventDefault(): void {
        if ($this->cancelable && !$this->passive) $this->defaultPrevented=true;
    }
    public function composedPath(): MuArray {
        $visible=[];
        foreach ($this->path as [$target,,$closed]) {
            if ($target===$this->currentTarget) { $visible=$closed; break; }
        }
        $items=[];
        foreach ($this->path as [$target,,$closed]) {
            foreach ($closed as $root) if (!in_array($root,$visible,true)) continue 2;
            $items[]=$target;
        }
        return new MuArray($items);
    }
    public function get(string $key): mixed {
        return match($key) {
            'stopPropagation','stopImmediatePropagation','preventDefault','composedPath'=>$this->$key(...),
            'target','currentTarget','bubbles','cancelable','composed','eventPhase','type','timeStamp','relatedTarget','data','detail','defaultPrevented'=>$this->$key,
            'srcElement'=>$this->target,'cancelBubble'=>$this->stopped,'returnValue'=>!$this->defaultPrevented,
            'isTrusted'=>false,'NONE'=>0.0,'CAPTURING_PHASE'=>1.0,'AT_TARGET'=>2.0,'BUBBLING_PHASE'=>3.0,
            default=>$this->extra[$key]??MuMissing::Value
        };
    }
    public function put(string $key,mixed $value): mixed {
        if ($key==='cancelBubble' && $value) $this->stopPropagation();
        elseif ($key==='returnValue' && !$value) $this->preventDefault();
        elseif ($key!=='returnValue' && $key!=='cancelBubble') throw new TypeError('Read-only event property');
        return $value;
    }
}

// One multi handle per process. Only MuEventLoop drives transfers.
final class MuTransfers {
    private static ?CurlMultiHandle $multi=null;
    private static array $jobs=[];
    public static function pending(): bool { return (bool)self::$jobs; }
    public static function queue(string $url,string $method,?string $body,array $headers,float $timeout,int $limit): MuPromise {
        return new MuPromise(static function ($resolve,$reject) use ($url,$method,$body,$headers,$timeout,$limit) {
            $handle=curl_init($url);
            $result=(object)['bytes'=>'','overflow'=>false];
            $headers[]='Expect:';
            $options=[
                CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,
                CURLOPT_FOLLOWLOCATION=>false, CURLOPT_PROXY=>'',
                CURLOPT_SSL_VERIFYPEER=>true, CURLOPT_SSL_VERIFYHOST=>2,
                CURLOPT_TIMEOUT_MS=>max(1,(int)ceil($timeout*1000)),
                CURLOPT_HTTPHEADER=>$headers,
                CURLOPT_WRITEFUNCTION=>static function ($handle,$chunk) use ($result,$limit) {
                    if (strlen($result->bytes)+strlen($chunk)>$limit) {
                        $result->overflow=true;
                        return 0;
                    }
                    $result->bytes.=$chunk;
                    return strlen($chunk);
                }
            ];
            if ($method==='POST') $options[CURLOPT_POSTFIELDS]=$body??'';
            if (!curl_setopt_array($handle,$options)) throw new RuntimeException('Invalid transfer options');
            self::$multi??=curl_multi_init();
            if (curl_multi_add_handle(self::$multi,$handle)!==CURLM_OK) throw new RuntimeException('Cannot start transfer');
            self::$jobs[spl_object_id($handle)]=[$handle,$url,$resolve,$reject,$result];
        });
    }
    public static function pump(): bool {
        if (!self::$jobs) return false;
        $code=curl_multi_exec(self::$multi,$running);
        if ($code!==CURLM_OK) {
            foreach (self::$jobs as [$handle,,,$reject]) {
                curl_multi_remove_handle(self::$multi,$handle);
                $reject(new RuntimeException('HTTP scheduler failed'));
            }
            self::$jobs=[];
            self::$multi=null;
            return true;
        }
        $completed=false;
        while ($message=curl_multi_info_read(self::$multi)) {
            $handle=$message['handle'];
            $id=spl_object_id($handle);
            [, $url,$resolve,$reject,$result]=self::$jobs[$id];
            unset(self::$jobs[$id]);
            $status=curl_getinfo($handle,CURLINFO_RESPONSE_CODE);
            curl_multi_remove_handle(self::$multi,$handle);
            if ($result->overflow) $reject(new RangeException('Response too large'));
            elseif ($message['result']!==CURLE_OK || !$status) $reject(new RuntimeException('HTTP transfer failed',$message['result']));
            else $resolve(new MuResponse($url,$status,$result->bytes));
            $completed=true;
        }
        if (!self::$jobs) self::$multi=null;
        return $completed;
    }
}

// An explicit host capability: only this one HTTP(S) origin is reachable.
// The in-memory navigation model and generated code cannot grant it.
final class MuHttp {
    public function __construct(private string $origin, private float $timeout=5, private int $limit=8388608,public readonly bool $async=false) {
        if (!is_finite($timeout) || $timeout<=0 || $limit<1 || $limit>=PHP_INT_MAX) throw new RangeException('Invalid HTTP limits');
        if (!preg_match('~^https?://(?:[a-z0-9._-]+|\[[0-9a-f:]+\])(?::[0-9]+)?$~iD',$origin)) throw new TypeError('Invalid HTTP origin');
    }
    public function send(string $url,string $method,?string $body,?string $contentType): MuResponse|MuPromise {
        $url=explode('#',$url,2)[0];
        if (!str_starts_with($url,$this->origin.'/') || preg_match('/[\x00-\x20\x7f]/',$url)) throw new TypeError('Disallowed HTTP target');
        if (!in_array($method,['GET','POST'],true) || ($method==='GET' && $body!==null)) throw new TypeError('Unsupported HTTP request');
        if (strlen($body??'')>$this->limit) throw new RangeException('Request too large');
        $headers=['Connection: close'];
        if ($contentType!==null) {
            if (preg_match('/[\x00-\x1f\x7f]/',$contentType)) throw new TypeError('Invalid content type');
            $headers[]='Content-Type: '.$contentType;
        }
        if ($this->async) return MuTransfers::queue($url,$method,$body,$headers,$this->timeout,$this->limit);
        $http=['method'=>$method,'timeout'=>$this->timeout,'follow_location'=>0,'max_redirects'=>0,
            'ignore_errors'=>true,'header'=>$headers,'protocol_version'=>1.1];
        if ($body!==null) $http['content']=$body;
        $context=stream_context_create(['http'=>$http,'ssl'=>['verify_peer'=>true,'verify_peer_name'=>true,'allow_self_signed'=>false]]);
        $stream=@fopen($url,'rb',false,$context);
        if (!$stream) throw new RuntimeException('HTTP connection failed');
        try {
            $meta=stream_get_meta_data($stream);
            $status=0;
            foreach ($meta['wrapper_data']??[] as $line)
                if (preg_match('~^HTTP/\S+ ([0-9]{3})~',$line,$m)) $status=(int)$m[1];
            if (!$status) throw new RuntimeException('No HTTP status');
            $bytes=stream_get_contents($stream,$this->limit+1);
            if ($bytes===false || stream_get_meta_data($stream)['timed_out']) throw new RuntimeException('HTTP read failed');
            if (strlen($bytes)>$this->limit) throw new RangeException('Response too large');
            return new MuResponse($url,$status,$bytes);
        } finally { fclose($stream); }
    }
}

final class MuResponse {
    private bool $used=false;
    public function __construct(public readonly string $url,public readonly int $status,private string $body) {}
    public function get(string $key): mixed {
        return match($key) {
            'status'=>(float)$this->status,'ok'=>$this->status>=200 && $this->status<300,
            'url'=>$this->url,'bodyUsed'=>$this->used,'text','json'=>$this->$key(...),default=>MuMissing::Value
        };
    }
    public function text(): MuPromise {
        if ($this->used) return MuPromise::reject(new TypeError('Response already consumed'));
        $this->used=true;
        return MuPromise::resolve($this->body);
    }
    private static function convert(mixed $value): mixed {
        if (is_array($value)) return new MuArray(array_map(self::convert(...),$value));
        if ($value instanceof stdClass) {
            $record=new MuRecord();
            foreach ($value as $key=>$v) $record->put($key,self::convert($v));
            return $record;
        }
        return is_int($value)?(float)$value:$value;
    }
    public function json(): MuPromise {
        return $this->text()->then(static fn($s)=>self::convert(json_decode($s,false,512,JSON_THROW_ON_ERROR)));
    }
}

// File bytes come from a supplied stream or from in-memory parts, never
// from a filesystem path embedded in the converted program.
final readonly class MuUpload {
    public string $name;
    public string $type;
    public function __construct(public string $bytes,string $name,string $type='application/octet-stream') {
        $this->name=basename(str_replace('\\','/',$name));
        $this->type=preg_match('~^[a-z0-9.+_-]+/[a-z0-9.+_-]+$~iD',$type)?strtolower($type):'application/octet-stream';
    }
    public static function fromStream(mixed $stream,string $name,string $type='application/octet-stream',int $limit=8388608): self {
        if (!is_resource($stream) || $limit<0 || $limit>=PHP_INT_MAX) throw new TypeError('Invalid upload stream');
        $bytes=stream_get_contents($stream,$limit+1);
        if ($bytes===false) throw new RuntimeException('Upload read failed');
        if (strlen($bytes)>$limit) throw new RangeException('Upload too large');
        return new self($bytes,$name,$type);
    }
    public static function file(MuArray $parts,string $name,mixed $options=null): self {
        $bytes='';
        foreach ($parts->items() as $part) $bytes.=$part instanceof self?$part->bytes:(string)$part;
        return new self($bytes,$name,MuDomEvent::option($options,'type','application/octet-stream'));
    }
    public static function blob(?MuArray $parts=null,mixed $options=null): self {
        return self::file($parts??new MuArray(),'blob',$options);
    }
    public function get(string $key): mixed {
        return match($key) {
            'name'=>$this->name,'type'=>$this->type,'size'=>(float)strlen($this->bytes),
            'text'=>fn()=>MuPromise::resolve($this->bytes),default=>MuMissing::Value
        };
    }
}

// A host chooses how to handle navigation. The default only updates the
// in-memory document URL and history. No URL is opened by this runtime.
final class MuNavigation {
    private static ?MuHttp $transport=null;
    private static ?MuResponse $last=null;
    public static function connect(string $url,float $timeout=5,int $limit=8388608,?Closure $handler=null): void {
        self::configure($url,$handler);
        self::$transport=new MuHttp(self::origin(parse_url(self::url())),$timeout,$limit);
    }
    private static ?MuPromise $pending=null;
    public static function connectAsync(string $url,float $timeout=5,int $limit=8388608,?Closure $handler=null): void {
        if (!function_exists('curl_multi_init') || !(curl_version()['features'] & CURL_VERSION_ASYNCHDNS))
            throw new LogicException('Async HTTP requires curl with asynchronous DNS');
        self::configure($url,$handler);
        self::$transport=new MuHttp(self::origin(parse_url(self::url())),$timeout,$limit,true);
    }
    public static function pendingResponse(): ?MuPromise { return self::$pending; }
    public static function lastResponse(): ?MuResponse { return self::$last; }
    public static function fetch(string $url,mixed $options=null): MuPromise {
        try {
            $transport=self::$transport??throw new Error('HTTP transport disabled');
            $url=self::resolve($url);
            $method=strtoupper(MuDomEvent::option($options,'method','GET'));
            $body=MuDomEvent::option($options,'body',null);
            $type=null;
            if ($body instanceof MuFormData) [$body,$type]=$body->multipart();
            elseif ($body instanceof MuUpload) { $type=$body->type; $body=$body->bytes; }
            elseif (is_string($body)) $type='text/plain;charset=UTF-8';
            elseif ($body!==null) throw new TypeError('Unsupported fetch body');
            if (MuDomEvent::option($options,'headers',null)!==null) throw new TypeError('Custom headers not supported');
            return MuPromise::resolve()->then(static fn()=>$transport->send($url,$method,$body,$type));
        } catch (Throwable $e) { return MuPromise::reject($e); }
    }
    private static ?self $location=null, $history=null;
    private static array $entries=[['https://localhost/',null]];
    private static int $index=0;
    private static ?Closure $handler=null;
    private function __construct(private bool $isHistory) {}
    public static function location(): self { return self::$location??=new self(false); }
    public static function history(): self { return self::$history??=new self(true); }
    public static function configure(string $url,?Closure $handler=null): void {
        if (!preg_match('~^https?://~i',$url)) throw new TypeError('Expected absolute HTTP(S) URL');
        MuEventTarget::clearResources();
        self::$transport=null; self::$last=null; self::$pending=null;
        self::$entries=[[self::resolve($url),null]];
        self::$index=0;
        self::$handler=$handler;
    }
    private static function url(): string { return self::$entries[self::$index][0]; }
    private static function origin(array $p): string {
        if (!isset($p['host'],$p['scheme']) || isset($p['user']) || !in_array(strtolower($p['scheme']),['http','https'],true))
            throw new TypeError('Unsupported navigation URL');
        $scheme=strtolower($p['scheme']);
        $port=$p['port']??null;
        return $scheme.'://'.strtolower($p['host']).($port!==null && $port!==($scheme==='https'?443:80)?':'.$port:'');
    }
    public static function resolve(string $raw): string {
        $raw=trim($raw);
        if (str_contains($raw,'\\') || preg_match('/[\x00-\x1f\x7f]/',$raw)) throw new TypeError('Invalid URL');
        $base=parse_url(self::url());
        if (str_starts_with($raw,'//')) $raw=$base['scheme'].':'.$raw;
        $p=parse_url($raw);
        if ($p===false) throw new TypeError('Invalid URL');
        $absolute=isset($p['scheme']);
        $path=$p['path']??'';
        if (!$absolute && $path==='') {
            $path=$base['path']??'/';
            if (!isset($p['query']) && isset($base['query'])) $p['query']=$base['query'];
        } elseif (!$absolute && !str_starts_with($path,'/')) {
            $path=preg_replace('~/[^/]*$~','/',$base['path']??'/').$path;
        }
        $parts=[];
        foreach (explode('/',substr($path,1)) as $part) {
            if ($part==='..') array_pop($parts);
            elseif ($part!=='.') $parts[]=$part;
        }
        if (in_array(basename($path),['.','..'],true)) $parts[]='';
        return str_replace(' ','%20',self::origin($absolute?$p:$base).'/'.implode('/',$parts).
            (isset($p['query'])?'?'.$p['query']:'').(isset($p['fragment'])?'#'.$p['fragment']:''));
    }
    public function get(string $key): mixed {
        if ($this->isHistory) return match($key) {
            'length'=>(float)count(self::$entries),'state'=>self::$entries[self::$index][1],
            'pushState','replaceState','go','back','forward'=>$this->$key(...),default=>MuMissing::Value
        };
        $p=parse_url(self::url());
        return match($key) {
            'assign','replace','reload'=>$this->$key(...),'href'=>self::url(),'origin'=>self::origin($p),
            'protocol'=>$p['scheme'].':','hostname'=>$p['host'],'host'=>substr(self::origin($p),strlen($p['scheme'])+3),
            'pathname'=>$p['path'],'port'=>(string)($p['port']??''),
            'search'=>isset($p['query'])?'?'.$p['query']:'','hash'=>isset($p['fragment'])?'#'.$p['fragment']:'',
            default=>MuMissing::Value
        };
    }
    public function put(string $key,mixed $value): mixed {
        if ($this->isHistory) throw new TypeError('Read-only history');
        $raw=(string)$value;
        $url=match($key) {
            'href'=>$raw, 'hash'=>explode('#',self::url())[0].($raw===''?'':'#'.ltrim($raw,'#')),
            'search'=>$this->get('pathname').($raw===''?'':'?'.ltrim($raw,'?')).$this->get('hash'),
            'pathname'=>'/'.ltrim($raw,'/').$this->get('search').$this->get('hash'),
            default=>throw new TypeError('Unsupported location property')
        };
        $this->assign($url);
        return $value;
    }
    private static function changed(string $old,string $url): void {
        if ($old!==$url && explode('#',$old)[0]===explode('#',$url)[0])
            MuEventLoop::setTimeout(static fn()=>MuEventTarget::window()->dispatchEvent(
                new MuDomEvent('hashchange',['oldURL'=>$old,'newURL'=>$url])));
    }
    private static function store(string $url,mixed $state,bool $replace): void {
        if (!$replace) {
            self::$entries=array_slice(self::$entries,0,self::$index+1);
            self::$index++;
        }
        self::$entries[self::$index]=[$url,$state];
    }
    public static function navigate(string $raw,string $method='GET',?string $body=null,string $target='',bool $replace=false,?string $contentType=null): void {
        $url=self::resolve($raw);
        $old=self::url();
        $request=['url'=>$url,'method'=>$method,'body'=>$body,'target'=>$target,'replace'=>$replace,
            'contentType'=>$body===null?null:($contentType??'application/x-www-form-urlencoded')];
        if (self::$handler && (self::$handler)($request)===false) return;
        if (!in_array(strtolower($target),['','_self','_parent','_top'],true)) return;
        if (self::$transport && ($method!=='GET' || $url===$old || explode('#',$old)[0]!==explode('#',$url)[0])) {
            self::$last=null;
            $response=self::$transport->send($url,$method,$body,$request['contentType']);
            if ($response instanceof MuPromise) {
                self::$pending=$response;
                $response->then(static function ($value) use ($response) {
                    if (self::$pending===$response) self::$last=$value;
                });
            } else self::$last=$response;
        }
        self::store($url,null,$replace || $old===$url);
        self::changed($old,$url);
    }
    public function assign(string $url): void { self::navigate($url); }
    public function replace(string $url): void { self::navigate($url,replace:true); }
    public function reload(): void { $this->replace(self::url()); }
    private static function state(mixed $value,?string $raw,bool $replace): void {
        $url=$raw===null?self::url():self::resolve($raw);
        if (self::origin(parse_url($url))!==self::origin(parse_url(self::url()))) throw new Error('SecurityError');
        self::store($url,$value,$replace);
    }
    public function pushState(mixed $value,string $title,?string $url=null): void { self::state($value,$url,false); }
    public function replaceState(mixed $value,string $title,?string $url=null): void { self::state($value,$url,true); }
    public function back(): void { $this->go(-1); }
    public function forward(): void { $this->go(1); }
    public function go(float $delta=0): void {
        if (!(int)$delta) { $this->reload(); return; }
        MuEventLoop::setTimeout(static function() use ($delta) {
            $to=self::$index+(int)$delta;
            if (!isset(self::$entries[$to])) return;
            $old=self::url();
            self::$index=$to;
            MuEventTarget::window()->dispatchEvent(new MuDomEvent('popstate',['state'=>self::$entries[$to][1]]));
            self::changed($old,self::url());
        });
    }
}

final class MuFormData {
    private static function entry(mixed $value,?string $filename): string|MuUpload {
        if ($value instanceof MuUpload) return $filename===null?$value:new MuUpload($value->bytes,$filename,$value->type);
        if ($filename!==null) throw new TypeError('Expected file');
        return (string)$value;
    }
    public function multipart(): array {
        $boundary='----Mu'.bin2hex(random_bytes(24));
        $quote=static fn($s)=>str_replace(["\r","\n",'"'],['%0D','%0A','%22'],$s);
        $body='';
        foreach ($this->pairs as [$key,$value]) {
            $body.='--'.$boundary."\r\nContent-Disposition: form-data; name=\"".$quote($key).'"';
            if ($value instanceof MuUpload) {
                $body.='; filename="'.$quote($value->name)."\"\r\nContent-Type: ".$value->type."\r\n\r\n".$value->bytes;
            } else $body.="\r\n\r\n".preg_replace("/\r\n|\r|\n/","\r\n",$value);
            $body.="\r\n";
        }
        return [$body.'--'.$boundary."--\r\n",'multipart/form-data; boundary='.$boundary];
    }
    private array $pairs=[];
    public function __construct(?MuEventTarget $form=null,?MuEventTarget $submitter=null) {
        $form?->collect($this,$submitter);
    }
    public function append(string $key,mixed $value,?string $filename=null): void { $this->pairs[]=[$key,self::entry($value,$filename)]; }
    public function has(string $key): bool { return $this->get($key)!==null; }
    public function get(string $key): string|MuUpload|null {
        foreach ($this->pairs as [$k,$v]) if ($k===$key) return $v;
        return null;
    }
    public function getAll(string $key): MuArray {
        return new MuArray(array_column(array_filter($this->pairs,fn($p)=>$p[0]===$key),1));
    }
    public function delete(string $key): void {
        $this->pairs=array_values(array_filter($this->pairs,fn($p)=>$p[0]!==$key));
    }
    public function set(string $key,mixed $value,?string $filename=null): void {
        $pos=array_search($key,array_column($this->pairs,0),true);
        $this->delete($key);
        array_splice($this->pairs,$pos===false?count($this->pairs):$pos,0,[[$key,self::entry($value,$filename)]]);
    }
    public function encode(): string {
        $escape=static fn($s)=>str_replace('%2A','*',urlencode(preg_replace("/\r\n|\r|\n/","\r\n",$s)));
        return implode('&',array_map(fn($p)=>$escape($p[0]).'='.$escape($p[1] instanceof MuUpload?$p[1]->name:$p[1]),$this->pairs));
    }
}

// Input is opt-in. The host chooses the stream and target. Programmatic
// dispatch of a synthetic KeyboardEvent never edits or submits a control.
final class MuInput {
    private static function edit(MuEventTarget $node,string $text,string $type): void {
        if ($node->get('readOnly') || $node->get('disabled') ||
            !in_array($node->get('type'),['text','textarea','search','email','password','number','tel','url'],true)) return;
        $value=$node->get('value');
        $options=['bubbles'=>true,'composed'=>true,'inputType'=>$type,'data'=>$type==='deleteContentBackward'?null:$text];
        if (!$node->dispatchEvent(new MuDomEvent('beforeinput',$options+['cancelable'=>true]))) return;
        $next=$type==='deleteContentBackward'?preg_replace('/.$/us','',$value):$value.$text;
        if ($next===$value) return;
        $node->userEdit($next);
        $node->dispatchEvent(new MuDomEvent('input',$options));
    }
    public static function key(MuEventTarget $node,string $key,array $modifiers=[]): void {
        if ($node->get('disabled')) return;
        $node->focus();
        $options=['key'=>$key,'cancelable'=>true,'bubbles'=>true,'composed'=>true]+$modifiers;
        if ($node->dispatchEvent(new MuDomEvent('keydown',$options))) {
            if ($key==='Enter' && $node->get('type')!=='textarea') {
                $node->commitEdit();
                if ($node->get('nodeName')==='A' || $node->get('nodeName')==='BUTTON') $node->click();
                else $node->implicitSubmit();
            } elseif ($key==='Backspace') self::edit($node,'','deleteContentBackward');
            elseif ($key==='Enter') self::edit($node,"\n",'insertLineBreak');
            elseif ($key===' ' && in_array($node->get('type'),['submit','checkbox','radio','reset','button'],true)) $node->click();
            elseif (preg_match('/^.$/usD',$key) && empty($modifiers['ctrlKey']) && empty($modifiers['metaKey']))
                self::edit($node,$key,'insertText');
        }
        $node->dispatchEvent(new MuDomEvent('keyup',$options));
    }
    public static function pointerAt(float $x,float $y,int $button=0,float $scale=1): ?MuEventTarget {
        if (!is_finite($scale) || $scale<=0) throw new RangeException('Invalid pixel scale');
        $x/=$scale; $y/=$scale;
        $target=MuEventTarget::document()->targetsAt($x,$y)[0]??null;
        if ($target) self::pointer($target,$x,$y,$button);
        return $target;
    }
    public static function pointer(MuEventTarget $node,float $x=0,float $y=0,int $button=0): void {
        if ($node->get('disabled')) return;
        $options=['clientX'=>$x,'clientY'=>$y,'button'=>$button,'bubbles'=>true,'cancelable'=>true,'composed'=>true];
        $down=$options+['buttons'=>[1,4,2][$button]??0];
        $mouse=$node->dispatchEvent(new MuDomEvent('pointerdown',$down));
        if ($mouse && $node->dispatchEvent(new MuDomEvent('mousedown',$down))) $node->focus();
        $node->dispatchEvent(new MuDomEvent('pointerup',$options));
        if ($mouse) $node->dispatchEvent(new MuDomEvent('mouseup',$options));
        $node->dispatchEvent(new MuDomEvent($button===0?'click':'auxclick',$options));
    }
    public static function readLine(MuEventTarget $node,mixed $stream): bool {
        $line=fgets($stream);
        if ($line===false) return false;
        $keys=preg_split('//u',rtrim($line,"\r\n"),-1,PREG_SPLIT_NO_EMPTY);
        if ($keys===false) throw new TypeError('Expected UTF-8 input');
        foreach ($keys as $key) self::key($node,in_array($key,["\x08","\x7f"],true)?'Backspace':$key);
        if (str_ends_with($line,"\n")) self::key($node,'Enter');
        return true;
    }
}

// A host can provide measured viewport rectangles or position simple boxes
// directly using CSS pixel coordinates. Hit masks use box-local coordinates.
// Optional host-only layout bridge. Never execute application JS in the renderer.
trait MuBrowserLayout {
    private static ?array $renderer=null;
    private static ?array $frame=null;
    public static function useChromium(string $node,string $browser,string $helper=__DIR__.'/render.mjs'): void {
        foreach ([$node,$browser,$helper] as $path)
            if (!is_file($path)) throw new InvalidArgumentException('Missing layout executable or helper');
        self::useGd();
        self::$renderer=[realpath($node),realpath($helper),realpath($browser)];
        self::$frame=null;
    }
    public static function useGd(): void {
        self::closeWorker();
        self::clearResources();
        self::$live=false;
        self::$renderer=null;
        self::$frame=null;
    }
    private function snapshot(int $parent,array &$nodes,array &$elements): void {
        $attrs=[];
        foreach (['id','className','style','dir','lang','title','type','role','placeholder','name','slot','src','href','rel','alt','width','height','part'] as $name) {
            if (isset($this->properties[$name])) $attrs[$name==='className'?'class':$name]=(string)$this->properties[$name];
        }
        foreach (['hidden','disabled','checked','multiple','required'] as $name)
            if ($this->properties[$name]??false) $attrs[$name]='';
        $id=count($nodes);
        $elements[]=$this;
        $nodes[]=[$parent,$this->host?($this->closed?'#closed':'#open'):$this->nodeName,$attrs,$this->style?->styleEntries()??[],
            $this->properties['textContent']??'',$this->bounds];
        $this->shadow?->snapshot($id,$nodes,$elements);
        foreach ($this->children as $child) $child->snapshot($id,$nodes,$elements);
    }
    private static mixed $worker=null;
    private static array $pipes=[], $resources=[];
    private static int $version=0, $sent=-1;
    private static bool $live=false, $shutdown=false;
    public static function useLiveChromium(string $node,string $browser,string $helper=__DIR__.'/render.mjs'): void {
        self::useChromium($node,$browser,$helper);
        self::$live=true;
    }
    public static function loadResource(string $path,string $mime): MuPromise {
        if (!self::$renderer || !in_array($mime,['text/css','image/png','image/jpeg','image/webp','image/gif','font/woff','font/woff2'],true))
            throw new InvalidArgumentException('Unsupported render resource');
        $url=MuNavigation::resolve($path);
        $generation=self::$generation;
        return MuNavigation::fetch($url)->then(static function ($response) {
            if ($response->status!==200) throw new RuntimeException('Render resource unavailable');
            return $response->text();
        })->then(static function ($bytes) use ($url,$mime,$generation) {
            if ($generation!==self::$generation) throw new RuntimeException('Stale resource');
            if ($mime==='text/css' && !preg_match('//u',$bytes)) throw new TypeError('Expected UTF-8 CSS');
            $value=$mime==='text/css'?$bytes:base64_encode($bytes);
            $total=strlen($value);
            foreach (self::$resources as $key=>[, $other]) if ($key!==$url) $total+=strlen($other);
            if ($total>33554432) throw new RangeException('Render resource budget exceeded');
            self::$resources[$url]=[$mime,$value];
            self::$version++;
            self::$frame=null;
            return strlen($bytes);
        });
    }
    public static function beginFrame(): void {
        if (self::$live) self::$frame=null;
    }
    private static int $generation=0;
    public static function clearResources(): void {
        self::$resources=[];
        self::$frame=null;
        self::$generation++;
        self::$version++;
    }
    private static function closeWorker(): void {
        foreach (self::$pipes as $pipe) if (is_resource($pipe)) fclose($pipe);
        if (is_resource(self::$worker)) proc_close(self::$worker);
        self::$worker=null;
        self::$pipes=[];
        self::$sent=-1;
    }
    private static function requestLayout(array $input): array {
        if (!self::$worker) {
            $worker=proc_open(self::$renderer,[['pipe','r'],['pipe','w'],['file',PHP_OS_FAMILY==='Windows'?'NUL':'/dev/null','a']],$pipes,null,null,
                ['bypass_shell'=>true,'create_new_console'=>false]);
            if (!is_resource($worker)) throw new RuntimeException('Cannot start layout host');
            self::$worker=$worker;
            self::$pipes=$pipes;
            if (!self::$shutdown) {
                register_shutdown_function(static fn()=>self::closeWorker());
                self::$shutdown=true;
            }
        }
        try {
            $input['live']=self::$live;
            $input['version']=self::$version;
            if (self::$sent!==self::$version) {
                $input['resources']=[];
                foreach (self::$resources as $url=>$asset) $input['resources'][]=[$url,$asset];
            }
            $payload=json_encode($input,JSON_THROW_ON_ERROR)."\n";
            for ($offset=0;$offset<strlen($payload);$offset+=$n) {
                $n=@fwrite(self::$pipes[0],substr($payload,$offset,65536));
                if (!$n) throw new RuntimeException('Layout input failed');
            }
            fflush(self::$pipes[0]);
            $json=fgets(self::$pipes[1]);
            if (!$json) throw new RuntimeException('Chromium layout failed or timed out');
            self::$sent=self::$version;
            return json_decode($json,true,flags:JSON_THROW_ON_ERROR);
        } catch (Throwable $e) {
            self::closeWorker();
            throw $e;
        } finally {
            if (!self::$live) self::closeWorker();
        }
    }
    private function layoutFrame(bool $paint=false,?array $point=null): array {
        $width=(int)ceil(self::$viewportWidth);
        $height=(int)ceil(self::$viewportHeight);
        if (max(self::$viewportWidth,self::$viewportHeight)>16384 || $width*$height>16777216)
            throw new RangeException('Viewport too large');
        $elements=$nodes=[];
        self::document();
        self::$html->snapshot(-1,$nodes,$elements);
        $base=MuNavigation::resolve('');
        $key=json_encode(compact('width','height','nodes','base'),JSON_THROW_ON_ERROR);
        $frame=self::$frame;
        if ((self::$live && ($paint || $point)) || !$frame || $frame['key']!==$key || ($paint && !isset($frame['png'])) || ($point && $frame['point']!==$point)) {
            $result=self::requestLayout(compact('width','height','nodes','point','paint','base'));
            if (($frame['key']??null)===$key && !$paint && isset($frame['png'])) $result['png']=$frame['png'];
            self::$frame=$frame=$result+compact('key','point');
        }
        $index=array_search($this,$elements,true);
        $metrics=$index===false?[[0,0,0,0],[],0,0,0,0,[]]:$frame['boxes'][$index];
        return $frame+compact('elements','metrics');
    }
    private static function browserRect(array $values): stdClass {
        [$x,$y,$w,$h]=array_map('floatval',$values);
        return (object)['x'=>$x,'y'=>$y,'left'=>$x,'top'=>$y,'width'=>$w,'height'=>$h,'right'=>$x+$w,'bottom'=>$y+$h];
    }
    public function getClientRects(): MuArray {
        if (self::$renderer) return new MuArray(array_map(self::browserRect(...),$this->layoutFrame()['metrics'][6]));
        $box=$this->getBoundingClientRect();
        return new MuArray($this->invisibleBox()?[]:[$box]);
    }
    // A bidi line can have multiple fragments. Coordinates are viewport-relative.
    public function textFragments(): array {
        if (!self::$renderer) throw new LogicException('Text fragments require Chromium');
        return array_map(self::browserRect(...),$this->layoutFrame()['metrics'][1]);
    }
    private function browserHits(float $x,float $y): array {
        $frame=$this->layoutFrame(false,[$x,$y]);
        $items=[];
        foreach ($frame['hits'] as $index) {
            $item=$frame['elements'][$index];
            if ($this->host) {
                $visible=$this->retarget($item);
                if (!$visible || $visible->root()!==$this) continue;
            }
            [$left,$top]=$frame['boxes'][$index][0];
            if (!$item->hitMask || ($item->hitMask)($x-$left,$y-$top)) $items[]=$item;
        }
        return $items;
    }
}

trait MuLayout {
    use MuBrowserLayout;
    private static float $viewportWidth=1024, $viewportHeight=768;
    private ?array $bounds=null;
    private ?Closure $hitMask=null;
    private ?MuRecord $style=null;
    public static function viewport(float $width,float $height): void {
        if (!is_finite($width) || !is_finite($height) || $width<=0 || $height<=0) throw new RangeException('Invalid viewport');
        self::$viewportWidth=$width; self::$viewportHeight=$height;
    }
    public function setBounds(float $x,float $y,float $width,float $height,?Closure $mask=null): void {
        if ($width<0 || $height<0 || !is_finite($x+$y+$width+$height)) throw new RangeException('Invalid rectangle');
        $this->bounds=[$x,$y,$width,$height];
        $this->hitMask=$mask;
    }
    // Snapshot style rules and geometry for one read or paint pass.
    private static array $rules=[];
    private ?array $computed=null;
    private ?stdClass $rect=null;
    private static function declarations(string $text): array {
        $out=[];
        foreach (explode(';',$text) as $pair) {
            if (!str_contains($pair,':')) continue;
            [$key,$value]=array_map('trim',explode(':',$pair,2));
            $key=preg_replace_callback('/-([a-z])/',static fn($m)=>strtoupper($m[1]),strtolower($key));
            if ($value!=='') $out[$key]=$value;
        }
        return $out;
    }
    private function prepare(): void {
        self::$rules=[];
        $root=$this->root();
        $root->resetLayout();
    }
    private function resetLayout(): void {
        $this->computed=null;
        $this->rect=null;
        if ($this->nodeName==='STYLE') {
            $text=preg_replace('~/\*.*?\*/~s','',$this->properties['textContent']??'');
            preg_match_all('/([^{}]+)\{([^{}]*)\}/',$text,$matches,PREG_SET_ORDER);
            foreach ($matches as [, $selectors,$body]) {
                $values=self::declarations($body);
                foreach (explode(',',$selectors) as $selector) {
                    if (!preg_match('/^(\*|[a-z][\w-]*)?([.#][\w-]+)?$/iD',trim($selector),$m)) continue;
                    $tag=strtoupper($m[1]??'');
                    $key=$m[2]??'';
                    $weight=(int)($tag!=='' && $tag!=='*')+match($key[0]??'') {'#'=>100,'.'=>10,default=>0};
                    self::$rules[]=[$tag,$key,$weight,$values];
                }
            }
        }
        foreach ($this->children as $child) $child->resetLayout();
        $this->shadow?->resetLayout();
    }
    private function cascade(): array {
        $values=$weights=[];
        foreach (self::$rules as [$tag,$key,$weight,$props]) {
            if ($tag!=='' && $tag!=='*' && $tag!==$this->nodeName) continue;
            if ($key!=='' && ($key[0]==='#'
                ? substr($key,1)!==($this->properties['id']??'')
                : !in_array(substr($key,1),preg_split('/\s+/',$this->properties['className']??''),true))) continue;
            foreach ($props as $name=>$value) {
                if ($weight<($weights[$name]??0)) continue;
                $weights[$name]=$weight;
                $values[$name]=$value;
            }
        }
        $inline=$this->style?->get('cssText');
        return self::declarations(is_string($inline)?$inline:($this->properties['style']??''))+$values;
    }
    private function css(string $key,string $fallback=''): string {
        $value=$this->style?->get($key);
        if ($value!==null && $value!==MuMissing::Value && $value!=='') return (string)$value;
        $this->computed??=$this->cascade();
        return $this->computed[$key]??$fallback;
    }
    private function lengthPx(string $key,float $basis,float $fallback=0): float {
        $raw=$this->css($key);
        if (!preg_match('/^-?(?:\d+(?:\.\d+)?|\.\d+)(px|%)?$/D',$raw)) return $fallback;
        return str_ends_with($raw,'%')?(float)$raw*$basis/100:(float)$raw;
    }
    private function borderWidth(): float {
        $border=$this->css('border');
        return max(0,$this->lengthPx('borderWidth',0,preg_match('/^([\d.]+)px\s+solid\s+/',$border,$m)?(float)$m[1]:0));
    }
    private function invisibleBox(): bool {
        return $this->nodeName==='STYLE' || $this->css('display')==='none' || ($this->properties['hidden']??false) ||
            ($this->nodeName==='INPUT' && $this->kind()==='hidden');
    }
    public function getBoundingClientRect(): stdClass {
        if (self::$renderer) return self::browserRect($this->layoutFrame()['metrics'][0]);
        $this->prepare();
        return clone $this->box();
    }
    private function box(): stdClass {
        if ($this->rect) return $this->rect;
        if ($this->bounds!==null) [$x,$y,$w,$h]=$this->bounds;
        else {
            $page=in_array($this->nodeName,['#document','HTML','BODY'],true);
            $base=$this->parent??$this->host;
            $position=$this->css('position','static');
            $flow=!in_array($position,['fixed','absolute'],true);
            if ($position==='fixed') $base=null;
            elseif (!$flow) {
                while ($base && !$base->bounds && $base->css('position','static')==='static') $base=$base->parent??$base->host;
            }
            $rect=$base?->box();
            $inset=($base?->borderWidth()??0)+($flow?max(0,$base?->lengthPx('padding',0)??0):0);
            $bw=max(0,($rect->width??self::$viewportWidth)-2*$inset);
            $bh=max(0,($rect->height??self::$viewportHeight)-2*$inset);
            $margin=$this->lengthPx('margin',$bw);
            $x=($rect->x??0)+$inset+$margin+$this->lengthPx('left',$bw);
            $y=($rect->y??0)+$inset+$margin+$this->lengthPx('top',$bh);
            if ($flow && $base) {
                foreach ($base->children as $prev) {
                    if ($prev===$this) break;
                    if (!$prev->bounds && !$prev->invisibleBox() && !in_array($prev->css('position'),['absolute','fixed'],true))
                        $y+=$prev->box()->height+2*$prev->lengthPx('margin',$bw);
                }
            }
            $extra=2*($this->borderWidth()+max(0,$this->lengthPx('padding',0)));
            $borderBox=$this->css('boxSizing')==='border-box';
            $w=max($extra,$this->lengthPx('width',$bw,($flow?$bw-2*$margin:0)-($borderBox?0:$extra))+($borderBox?0:$extra));
            $h=max($extra,$this->lengthPx('height',$bh,$page?$bh:0)+($borderBox?0:$extra));
        }
        if ($this->invisibleBox()) $x=$y=$w=$h=0.0;
        return $this->rect=(object)['x'=>$x,'y'=>$y,'left'=>$x,'top'=>$y,'width'=>$w,'height'=>$h,'right'=>$x+$w,'bottom'=>$y+$h];
    }
    private function layers(): array {
        $children=$this->shadow?[$this->shadow]:array_values($this->children);
        usort($children,static fn($a,$b)=>(int)$a->css('zIndex')<=>(int)$b->css('zIndex'));
        return $children;
    }
    private function clipped(): bool {
        return in_array($this->css('overflow'),['hidden','clip','scroll','auto'],true);
    }
    private static function color(string $raw): ?int {
        $raw=strtolower(trim($raw));
        if (preg_match('/^#([0-9a-f]{3}|[0-9a-f]{6})$/D',$raw,$m)) {
            $hex=$m[1];
            return hexdec(strlen($hex)===3?preg_replace('/./','$0$0',$hex):$hex);
        }
        if (preg_match('/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/D',$raw,$m))
            return min(255,(int)$m[1])*65536+min(255,(int)$m[2])*256+min(255,(int)$m[3]);
        return match($raw) {
            'black'=>0,'white'=>0xffffff,'red'=>0xff0000,'blue'=>255,'green'=>0x008000,
            'lime'=>0x00ff00,'yellow'=>0xffff00,'gray','grey'=>0x808080,default=>null
        };
    }
    private function paint(GdImage $image,array $clip,string $visibility,string $ink): void {
        if ($this->invisibleBox()) return;
        $box=$this->box();
        $visibility=$this->css('visibility',$visibility);
        $ink=$this->css('color',$ink);
        $left=(int)round($box->left); $top=(int)round($box->top);
        $right=(int)round($box->right)-1; $bottom=(int)round($box->bottom)-1;
        $border=(int)round($this->borderWidth());
        if ($visibility==='visible' && $right>=$left && $bottom>=$top) {
            imagesetclip($image,...$clip);
            $bg=self::color($this->css('backgroundColor',$this->css('background')));
            if ($bg!==null) imagefilledrectangle($image,$left,$top,$right,$bottom,$bg);
            if ($border) {
                $parts=explode(' ',$this->css('border'));
                $edge=self::color($this->css('borderColor',end($parts)))??self::color($ink)??0;
                $n=min($border,$right-$left+1,$bottom-$top+1);
                imagefilledrectangle($image,$left,$top,$right,$top+$n-1,$edge);
                imagefilledrectangle($image,$left,$bottom-$n+1,$right,$bottom,$edge);
                imagefilledrectangle($image,$left,$top,$left+$n-1,$bottom,$edge);
                imagefilledrectangle($image,$right-$n+1,$top,$right,$bottom,$edge);
            }
            $text=$this->properties['textContent']??'';
            if ($text!=='' && self::color($ink)!==null) {
                $offset=$border+(int)max(0,$this->lengthPx('padding',0));
                imagestring($image,3,$left+$offset,$top+$offset,$text,self::color($ink));
            }
        }
        if ($this->clipped()) {
            $clip=[max($clip[0],$left+$border),max($clip[1],$top+$border),
                min($clip[2],$right-$border),min($clip[3],$bottom-$border)];
            if ($clip[2]<$clip[0] || $clip[3]<$clip[1]) return;
        }
        foreach ($this->layers() as $child) $child->paint($image,$clip,$visibility,$ink);
    }
    public function renderPng(): string {
        if (self::$renderer) return base64_decode($this->layoutFrame(true)['png'],true);
        if (!function_exists('imagepng')) throw new LogicException('PNG rendering requires GD');
        $w=ceil(self::$viewportWidth); $h=ceil(self::$viewportHeight);
        if ($w*$h>16777216 || max($w,$h)>16384) throw new RangeException('Viewport too large');
        $this->prepare();
        $image=imagecreatetruecolor((int)$w,(int)$h);
        imagefill($image,0,0,0xffffff);
        $this->paint($image,[0,0,(int)$w-1,(int)$h-1],'visible','black');
        ob_start();
        try {
            if (!imagepng($image)) throw new RuntimeException('PNG encoding failed');
            return ob_get_contents();
        } finally { ob_end_clean(); }
    }
    private function hits(float $x,float $y,array &$items,string $pointer,string $visibility): void {
        if ($this->invisibleBox()) return;
        $pointer=$this->css('pointerEvents',$pointer);
        $visibility=$this->css('visibility',$visibility);
        $box=$this->box();
        $inside=$x>=$box->left && $x<$box->right && $y>=$box->top && $y<$box->bottom;
        if ($inside && $visibility==='visible' && $pointer!=='none' && !str_starts_with($this->nodeName,'#') &&
            (!$this->hitMask || ($this->hitMask)($x-$box->x,$y-$box->y))) $items[]=$this;
        $edge=$this->borderWidth();
        if ($this->clipped() && ($x<$box->left+$edge || $x>=$box->right-$edge || $y<$box->top+$edge || $y>=$box->bottom-$edge)) return;
        foreach ($this->layers() as $child) $child->hits($x,$y,$items,$pointer,$visibility);
    }
    public function targetsAt(float $x,float $y): array {
        if ($x<0 || $y<0 || $x>=self::$viewportWidth || $y>=self::$viewportHeight) return [];
        if (self::$renderer) return $this->browserHits($x,$y);
        $items=[];
        $this->prepare();
        $this->hits($x,$y,$items,'auto','visible');
        return array_reverse($items);
    }
    public function elementsFromPoint(float $x,float $y): MuArray {
        $result=[];
        foreach ($this->targetsAt($x,$y) as $target) {
            $visible=$this->retarget($target);
            if ($visible) $result[spl_object_id($visible)]=$visible;
        }
        return new MuArray(array_values($result));
    }
    public function elementFromPoint(float $x,float $y): ?self {
        return $this->retarget($this->targetsAt($x,$y)[0]??null);
    }
}

trait MuControls {
    private static ?self $active=null;
    private bool $clicking=false, $submitting=false, $resetting=false, $collecting=false;
    private string $validation='';
    private array $uploads=[];
    public function selectFiles(MuUpload ...$files): void {
        if ($this->kind()!=='file' || (count($files)>1 && !$this->get('multiple'))) throw new TypeError('Invalid file selection');
        if ($this->disabled()) return;
        $this->uploads=$files;
        $this->dispatchEvent(new MuDomEvent('input',['bubbles'=>true,'composed'=>true]));
        $this->dispatchEvent(new MuDomEvent('change',['bubbles'=>true]));
    }
    private ?string $beforeEdit=null;
    public function userEdit(string $next): void {
        $this->beforeEdit??=$this->value();
        $this->put('value',$next);
    }
    public function commitEdit(): void {
        $old=$this->beforeEdit;
        $this->beforeEdit=null;
        if ($old!==null && $old!==$this->value()) $this->dispatchEvent(new MuDomEvent('change',['bubbles'=>true]));
    }
    private function attributeKey(string $name): string {
        return match(strtolower($name)) {
            'class'=>'className','value'=>'defaultValue','selected'=>'defaultSelected','checked'=>'defaultChecked','readonly'=>'readOnly',
            'novalidate'=>'noValidate','formnovalidate'=>'formNoValidate','formaction'=>'formAction','formmethod'=>'formMethod',
            'formenctype'=>'formEnctype','formtarget'=>'formTarget',default=>strtolower($name)
        };
    }
    public function setAttribute(string $name,string $value): void {
        $key=$this->attributeKey($name);
        if (str_starts_with($key,'on')) return;
        $this->properties[$key]=in_array($key,['disabled','readOnly','required','multiple','noValidate','formNoValidate','defaultChecked','defaultSelected'],true)?true:$value;
    }
    public function getAttribute(string $name): ?string {
        $value=$this->properties[$this->attributeKey($name)]??null;
        return is_bool($value)?($value?'':null):$value;
    }
    public function removeAttribute(string $name): void { unset($this->properties[$this->attributeKey($name)]); }

    private function kind(): string {
        $type=strtolower($this->properties['type']??'');
        return match($this->nodeName) {
            'INPUT'=>$type?:'text','BUTTON'=>in_array($type,['button','reset'],true)?$type:'submit',
            default=>strtolower($this->nodeName)
        };
    }
    private function descendants(): Generator {
        foreach ($this->children as $child) {
            yield $child;
            yield from $child->descendants();
        }
    }
    public function getElementById(string $id): ?self {
        foreach ($this->descendants() as $n) if (($n->properties['id']??null)===$id) return $n;
        return null;
    }
    private function form(): ?self {
        if (isset($this->properties['form'])) {
            $form=$this->root()->getElementById($this->properties['form']);
            return $form?->nodeName==='FORM'?$form:null;
        }
        for ($n=$this->parent;$n;$n=$n->parent) if ($n->nodeName==='FORM') return $n;
        return null;
    }
    private function controls(): Generator {
        foreach ($this->root()->descendants() as $node)
            if (in_array($node->nodeName,['INPUT','BUTTON','TEXTAREA','SELECT'],true) && $node->form()===$this) yield $node;
    }
    private function disabled(): bool {
        for ($n=$this;$n;$n=$n->parent)
            if (($n===$this || $n->nodeName==='FIELDSET') && ($n->properties['disabled']??false)) return true;
        return false;
    }
    private function radioGroup(): Generator {
        $name=$this->get('name');
        if ($name==='') { yield $this; return; }
        foreach ($this->root()->descendants() as $control)
            if ($control->kind()==='radio' && $control->form()===$this->form() && $control->get('name')===$name) yield $control;
    }
    private function value(): string {
        if ($this->kind()==='file') return $this->uploads?'C:\\fakepath\\'.$this->uploads[0]->name:'';
        if ($this->nodeName==='SELECT') {
            foreach ($this->options() as $option) return $option->value();
            return '';
        }
        return (string)($this->properties['value']??$this->properties['defaultValue']??
            (in_array($this->kind(),['checkbox','radio'],true)?'on':($this->nodeName==='OPTION'?($this->properties['textContent']??'') : '')));
    }
    private function options(): Generator {
        $first=null; $found=false;
        foreach ($this->descendants() as $o) {
            if ($o->nodeName!=='OPTION' || $o->disabled()) continue;
            $first??=$o;
            if ($o->get('selected')) {
                $found=true;
                yield $o;
                if (!$this->get('multiple')) return;
            }
        }
        if (!$found && $first && !$this->get('multiple')) yield $first;
    }
    public function setCustomValidity(string $message): void { $this->validation=$message; }
    private function valid(): bool {
        $kind=$this->kind();
        if ($this->disabled() || $this->get('readOnly') || in_array($kind,['hidden','submit','button','reset'],true)) return true;
        if ($this->validation!=='') return false;
        $value=$this->value();
        if ($kind==='radio') {
            $required=false;
            foreach ($this->radioGroup() as $radio) {
                if ($radio->get('checked')) return true;
                if ($radio->get('required')) $required=true;
            }
            return !$required;
        }
        if ($kind==='checkbox') return !$this->get('required') || $this->get('checked');
        if ($value==='') return !$this->get('required');
        if ($kind==='email' && !preg_match('/^[^@\s]+@[^@\s]+$/D',$value)) return false;
        if ($kind==='number') return is_numeric($value) && $value>=($this->properties['min']??-INF) && $value<=($this->properties['max']??INF);
        return true;
    }
    public function checkValidity(): bool {
        if ($this->nodeName==='FORM') {
            $ok=true;
            foreach ($this->controls() as $c) if (!$c->checkValidity()) $ok=false;
            return $ok;
        }
        if ($this->valid()) return true;
        $this->dispatchEvent(new MuDomEvent('invalid',['cancelable'=>true]));
        return false;
    }
    public function reportValidity(): bool { return $this->checkValidity(); }
    public function collect(MuFormData $data,?self $submitter): void {
        if ($this->collecting || $this->nodeName!=='FORM') throw new Error('InvalidStateError');
        $this->collecting=true;
        try {
            foreach ($this->controls() as $c) {
                $name=$c->get('name'); $kind=$c->kind();
                if ($c->disabled() || $name==='' || in_array($kind,['button','reset'],true) ||
                    ($kind==='submit' && $c!==$submitter) || (in_array($kind,['radio','checkbox'],true) && !$c->get('checked'))) continue;
                if ($kind==='file') {
                    foreach ($c->uploads?:[new MuUpload('','')] as $file) $data->append($name,$file);
                    continue;
                }
                if ($kind==='select') foreach ($c->options() as $option) $data->append($name,$option->value());
                else $data->append($name,$c->value());
            }
            $this->dispatchEvent(new MuDomEvent('formdata',['formData'=>$data,'bubbles'=>true]));
        } finally { $this->collecting=false; }
    }
    public function requestSubmit(?self $submitter=null): void {
        if ($submitter && $submitter->kind()!=='submit') throw new TypeError('Expected submit button');
        if ($submitter && $submitter->form()!==$this) throw new Error('NotFoundError');
        $this->sendForm($submitter,true);
    }
    public function submit(): void { $this->sendForm(null,false); }
    private function sendForm(?self $button,bool $validate): void {
        if ($this->nodeName!=='FORM' || $this->submitting || $this->collecting || $this->root()!==self::document()) return;
        $this->submitting=true;
        try {
            if ($validate) {
                if (!$this->get('noValidate') && !$button?->get('formNoValidate') && !$this->checkValidity()) return;
                if (!$this->dispatchEvent(new MuDomEvent('submit',['bubbles'=>true,'cancelable'=>true,'submitter'=>$button]))) return;
            }
            if ($this->root()!==self::document()) return;
            $method=strtoupper($button->properties['formMethod']??$this->get('method'));
            $action=MuNavigation::resolve($button->properties['formAction']??$this->get('action'));
            $target=$button->properties['formTarget']??$this->get('target');
            $encoding=strtolower($button->properties['formEnctype']??$this->get('enctype'));
            if (!in_array($method,['GET','POST'],true) || ($method==='POST' &&
                !in_array($encoding,['application/x-www-form-urlencoded','multipart/form-data'],true)))
                throw new Error('Unsupported form encoding or method');
            $data=new MuFormData($this,$button);
            $type=null;
            if ($method==='POST' && $encoding==='multipart/form-data') [$body,$type]=$data->multipart();
            else $body=$data->encode();
            if ($method==='GET') {
                $parts=explode('#',$action,2);
                $action=explode('?',$parts[0],2)[0].'?'.$body.(isset($parts[1])?'#'.$parts[1]:'');
                $body=null;
            }
            MuNavigation::navigate($action,$method,$body,$target,contentType:$type);
        } finally { $this->submitting=false; }
    }
    public function reset(): void {
        if ($this->resetting) return;
        $this->resetting=true;
        try {
            if (!$this->dispatchEvent(new MuDomEvent('reset',['bubbles'=>true,'cancelable'=>true]))) return;
            foreach ($this->controls() as $c) {
                $c->beforeEdit=null; $c->uploads=[];
                unset($c->properties['value'],$c->properties['checked']);
                if ($c->nodeName==='SELECT') foreach ($c->descendants() as $o) unset($o->properties['selected']);
            }
        } finally { $this->resetting=false; }
    }
    public function focus(): void {
        if ($this->disabled() || self::$active===$this) return;
        $old=self::$active;
        $old?->blur($this);
        self::$active=$this;
        $this->dispatchEvent(new MuDomEvent('focus',['composed'=>true,'relatedTarget'=>$old]));
        $this->dispatchEvent(new MuDomEvent('focusin',['composed'=>true,'bubbles'=>true,'relatedTarget'=>$old]));
    }
    public function blur(?self $next=null): void {
        if (self::$active!==$this) return;
        self::$active=null;
        $this->commitEdit();
        $this->dispatchEvent(new MuDomEvent('blur',['composed'=>true,'relatedTarget'=>$next]));
        $this->dispatchEvent(new MuDomEvent('focusout',['composed'=>true,'bubbles'=>true,'relatedTarget'=>$next]));
    }
    public function implicitSubmit(): void {
        if ($this->kind()==='submit') { $this->click(); return; }
        $form=$this->form();
        if (!$form) return;
        $fields=0;
        foreach ($form->controls() as $control) {
            if ($control->kind()==='submit') { $control->click(); return; }
            if (in_array($control->kind(),['text','email','search','password','number','tel','url'],true)) $fields++;
        }
        if ($fields<=1) $form->requestSubmit();
    }
    public function click(): void {
        if ($this->clicking || $this->disabled()) return;
        $this->clicking=true;
        try { $this->dispatchEvent(new MuDomEvent('click',['bubbles'=>true,'cancelable'=>true,'composed'=>true])); }
        finally { $this->clicking=false; }
    }
    private function activate(MuDomEvent $event,self $source): bool {
        $kind=$this->kind(); $prior=[];
        if ($kind==='checkbox' || $kind==='radio') {
            foreach ($kind==='radio'?$this->radioGroup():[$this] as $box) {
                $prior[]=[$box,$box->get('checked')];
                $box->properties['checked']=$kind==='radio'?$box===$this:!$box->get('checked');
            }
        }
        $ok=$source->propagate($event);
        if (!$ok) {
            foreach ($prior as [$box,$old]) $box->properties['checked']=$old;
            return false;
        }
        if ($prior) {
            foreach ($prior as [$box,$old]) if ($box===$this && $old!==$this->get('checked')) {
                $this->dispatchEvent(new MuDomEvent('input',['bubbles'=>true,'composed'=>true]));
                $this->dispatchEvent(new MuDomEvent('change',['bubbles'=>true]));
            }
        } elseif ($kind==='submit') $this->form()?->requestSubmit($this);
        elseif ($kind==='reset') $this->form()?->reset();
        elseif ($kind==='a' && isset($this->properties['href'])) MuNavigation::navigate($this->properties['href'],target:$this->get('target'));
        return true;
    }
    public function dispatchEvent(MuDomEvent $event): bool {
        if ($event->path) throw new Error('InvalidStateError');
        if ($event->type==='click') {
            for ($n=$this;$n;$n=$event->bubbles?$n->parent:null) {
                if (in_array($n->nodeName,['BUTTON','INPUT','A'],true)) {
                    if ($n->disabled()) break;
                    return $n->activate($event,$this);
                }
            }
        }
        return $this->propagate($event);
    }
}

class MuEventTarget {
    use MuControls, MuLayout;
    private static ?self $document=null, $window=null, $body=null, $html=null;
    public static ?Closure $reportError=null;
    private static int $serial=0;
    private array $listeners=[], $children=[], $handlers=[], $properties=[];
    private ?self $parent=null, $shadow=null, $host=null;
    private bool $closed=false;
    public function __construct(private string $nodeName='') {}
    public static function document(): self {
        if (!self::$document) {
            self::$window=new self('window');
            self::$document=new self('#document');
            self::$body=new self('BODY');
            self::$html=new self('HTML');
            self::$document->appendChild(self::$html);
            self::$html->appendChild(self::$body);
        }
        return self::$document;
    }
    public static function window(): self { self::document(); return self::$window; }
    public function createElement(string $name): self { return new self(strtoupper($name)); }
    public function attachShadow(mixed $options): self {
        $mode=MuDomEvent::option($options,'mode','');
        if ($this->shadow || !in_array($mode,['open','closed'],true)) throw new TypeError('Invalid shadow root');
        $this->shadow=new self('#document-fragment');
        $this->shadow->host=$this;
        $this->shadow->closed=$mode==='closed';
        return $this->shadow;
    }
    public function appendChild(self $child): self {
        for ($n=$this;$n;$n=$n->parent??$n->host) if ($n===$child) throw new Error('Hierarchy cycle');
        if ($child->host) throw new Error('Cannot reparent a shadow root');
        $child->remove();
        $child->parent=$this;
        return $this->children[spl_object_id($child)]=$child;
    }
    public function append(self ...$children): void { foreach ($children as $child) $this->appendChild($child); }
    public function removeChild(self $child): self {
        if ($child->parent!==$this) throw new Error('Not a child');
        $child->remove();
        return $child;
    }
    public function remove(): void {
        if ($this->parent) unset($this->parent->children[spl_object_id($this)]);
        $this->parent=null;
    }
    private function root(): self {
        $n=$this;
        while ($n->parent) $n=$n->parent;
        return $n;
    }
    private function slot(string $name): ?self {
        if ($this->nodeName==='SLOT' && ($this->properties['name']??'')===$name) return $this;
        foreach ($this->children as $child) if ($slot=$child->slot($name)) return $slot;
        return null;
    }
    public function get(string $key): mixed {
        return match($key) {
            'addEventListener','removeEventListener','dispatchEvent','appendChild','append','remove','removeChild','createElement','attachShadow','click'=>$this->$key(...),
            'scrollWidth','scrollHeight','clientWidth','clientHeight'=>self::$renderer
                ? (float)$this->layoutFrame()['metrics'][['scrollWidth'=>2,'scrollHeight'=>3,'clientWidth'=>4,'clientHeight'=>5][$key]]
                : ($this->properties[$key]??MuMissing::Value),
            'style'=>$this->style??=new MuRecord(),'hidden'=>$this->properties['hidden']??false,
            'requestAnimationFrame'=>MuEventLoop::requestAnimationFrame(...),'cancelAnimationFrame'=>MuEventLoop::cancelAnimationFrame(...),
            'innerWidth'=>self::$viewportWidth,'innerHeight'=>self::$viewportHeight,
            'getBoundingClientRect','getClientRects','elementFromPoint','elementsFromPoint'=>$this->$key(...),
            'setAttribute','getAttribute','removeAttribute','focus','blur','submit','requestSubmit','reset','checkValidity','reportValidity','setCustomValidity','getElementById'=>$this->$key(...),
            'location'=>MuNavigation::location(),'history'=>MuNavigation::history(),'activeElement'=>self::$active??self::$body,
            'href','action'=>MuNavigation::resolve($this->properties[$key]??''),
            'method'=>$this->properties[$key]??'get','target'=>$this->properties[$key]??'',
            'enctype'=>$this->properties[$key]??'application/x-www-form-urlencoded',
            'files'=>$this->kind()==='file'?new MuArray($this->uploads):null,
            'value'=>$this->value(),'type'=>$this->kind(),'form'=>$this->form(),
            'checked'=>$this->properties['checked']??$this->get('defaultChecked'),
            'selected'=>$this->properties['selected']??$this->get('defaultSelected'),
            'defaultValue'=>$this->properties['defaultValue']??'',
            'disabled'=>$this->disabled(),
            'readOnly','required','multiple','noValidate','formNoValidate','defaultChecked','defaultSelected'=>$this->properties[$key]??false,
            'elements'=>new MuArray(iterator_to_array($this->controls(),false)),
            'documentElement'=>self::$html,'body'=>self::$body,'document'=>self::$document,'defaultView'=>self::$window,
            'parentNode'=>$this->parent,'host'=>$this->host,'shadowRoot'=>$this->shadow?->closed?null:$this->shadow,
            'nodeName','tagName'=>$this->nodeName,'id','name','slot'=>$this->properties[$key]??'',
            default=>str_starts_with($key,'on')?($this->handlers[$key]->callback??null):($this->properties[$key]??MuMissing::Value)
        };
    }
    public function put(string $key,mixed $value): mixed {
        if ($key==='files') throw new TypeError('Use host file selection');
        if ($key==='value' && $this->kind()==='file') {
            if ($value!=='') throw new Error('InvalidStateError');
            $this->uploads=[];
            return '';
        }
        if ($key==='location') { MuNavigation::location()->assign($value); return $value; }
        if ($key==='checked' && $value && $this->kind()==='radio')
            foreach ($this->radioGroup() as $control) $control->properties['checked']=false;
        if ($key==='value' && $this->nodeName==='SELECT')
            foreach ($this->descendants() as $o) if ($o->nodeName==='OPTION') $o->properties['selected']=$o->value()===$value;
        if (!str_starts_with($key,'on')) return $this->properties[$key]=$value;
        $type=substr($key,2);
        if (!$value instanceof Closure) {
            if (isset($this->handlers[$key])) unset($this->listeners[$type][$this->handlers[$key]->id],$this->handlers[$key]);
        } elseif (isset($this->handlers[$key])) $this->handlers[$key]->callback=$value;
        else {
            $entry=(object)['id'=>++self::$serial,'callback'=>$value,'capture'=>false,'passive'=>false,'once'=>false,'handler'=>true,'signal'=>null];
            $this->handlers[$key]=$this->listeners[$type][$entry->id]=$entry;
        }
        return $value;
    }
    public function addEventListener(string $type,mixed $fn,mixed $options=null): void {
        if ($fn===null || $fn===MuMissing::Value) return;
        $capture=(bool)MuDomEvent::option($options,'capture',false);
        $signal=MuDomEvent::option($options,'signal',null);
        if ($signal!==null && !$signal instanceof MuAbortSignal) throw new TypeError('Invalid signal');
        if ($signal?->aborted) return;
        foreach ($this->listeners[$type]??[] as $l)
            if (!$l->handler && $l->capture===$capture && $l->callback===$fn) return;
        $defaultPassive=in_array($this->nodeName,['window','#document','BODY','HTML'],true) &&
            in_array($type,['touchstart','touchmove','wheel','mousewheel'],true);
        $id=++self::$serial;
        $this->listeners[$type][$id]=(object)['id'=>$id,'callback'=>$fn,'capture'=>$capture,
            'passive'=>(bool)MuDomEvent::option($options,'passive',$defaultPassive),
            'once'=>(bool)MuDomEvent::option($options,'once',false),'handler'=>false,'signal'=>$signal];
        $signal?->register($id,fn()=>$this->detach($type,$id));
    }
    private function detach(string $type,int $id): void {
        $entry=$this->listeners[$type][$id]??null;
        $entry?->signal?->forget($id);
        unset($this->listeners[$type][$id]);
    }
    public function removeEventListener(string $type,mixed $fn,mixed $options=null): void {
        $capture=(bool)MuDomEvent::option($options,'capture',false);
        foreach ($this->listeners[$type]??[] as $l)
            if (!$l->handler && $l->callback===$fn && $l->capture===$capture) $this->detach($type,$l->id);
    }
    private function invoke(MuDomEvent $event,bool $capture): void {
        $event->currentTarget=$this;
        foreach ($this->listeners[$event->type]??[] as $id=>$l) {
            if ($event->immediate) break;
            if ($l->capture!==$capture || !isset($this->listeners[$event->type][$id])) continue;
            if ($l->once) $this->detach($event->type,$id);
            $event->passive=$l->passive;
            try {
                $fn=$l->callback;
                if (!$fn instanceof Closure) $fn=MuScalar::get($fn,'handleEvent');
                elseif (!(new ReflectionFunction($fn))->isStatic() && !(new ReflectionFunction($fn))->getClosureThis())
                    $fn=$fn->bindTo($this,null);
                if (!$fn instanceof Closure) throw new TypeError('Expected callable listener');
                $result=$fn($event);
                if ($l->handler && $result===false) $event->preventDefault();
            } catch (Throwable $e) {
                if (self::$reportError) (self::$reportError)($e);
                else error_log('Event listener failed: '.$e->getMessage());
            } finally { $event->passive=false; }
        }
    }
    private function retarget(?self $related): ?self {
        while ($related && ($root=$related->root())->host) {
            for ($n=$this;$n;$n=$n->root()->host) if ($n->root()===$root) return $related;
            $related=$root->host;
        }
        return $related;
    }
    private function propagate(MuDomEvent $event): bool {
        $original=$this->root();
        $related=$event->relatedTarget;
        $event->target=$this;
        $adjusted=$this;
        for ($node=$this;$node;) {
            $closed=[];
            for ($root=$node->root();$root->host;$root=$root->host->root()) if ($root->closed) $closed[]=$root;
            $relative=$node->retarget($related);
            if ($relative===$adjusted && $related!==$this) break;
            $event->path[]=[$node,$adjusted,$closed,$relative];
            if ($node->host) {
                if (!$event->composed && $node===$original) break;
                if ($adjusted->root()===$node) $adjusted=$node->host;
                $node=$node->host;
            } elseif ($node===self::$document) $node=$event->type==='load'?null:self::$window;
            else $node=$node->parent?->shadow?->slot($node->properties['slot']??'')??$node->parent;
        }
        try {
            foreach ([true,false] as $capture) {
                foreach ($capture?array_reverse($event->path):$event->path as [$node,$target,,$relative]) {
                    $at=$node===$target;
                    if (!$capture && !$at && !$event->bubbles) continue;
                    $event->target=$target;
                    $event->relatedTarget=$relative;
                    if ($event->stopped) continue;
                    $event->eventPhase=$at?2:($capture?1:3);
                    $node->invoke($event,$capture);
                }
            }
            return !$event->defaultPrevented;
        } finally {
            $last=end($event->path);
            if ($last && $last[1]->root()->host) $event->target=$event->relatedTarget=null;
            elseif ($last) { $event->target=$last[1]; $event->relatedTarget=$last[3]; }
            $event->eventPhase=0;
            $event->currentTarget=null;
            $event->path=[];
            $event->stopped=$event->immediate=false;
        }
    }
    public function emit(string $type,mixed $data=null): void {
        $event=new MuDomEvent($type,['detail'=>$data]);
        $event->data=$data;
        $this->dispatchEvent($event);
    }
    public static function event(string $type,mixed $options=null): MuDomEvent { return new MuDomEvent($type,$options); }
}

final class MuAbortSignal extends MuEventTarget {
    public bool $aborted=false;
    public mixed $reason=MuMissing::Value;
    private array $algorithms=[];
    public function register(int $id,Closure $fn): void { $this->algorithms[$id]=$fn; }
    public function forget(int $id): void { unset($this->algorithms[$id]); }
    public function abort(mixed $reason=null): void {
        if ($this->aborted) return;
        $this->aborted=true;
        $this->reason=$reason??new Error('AbortError');
        foreach ($this->algorithms as $remove) $remove();
        $this->dispatchEvent(new MuDomEvent('abort'));
    }
    public function get(string $key): mixed {
        return match($key) { 'aborted'=>$this->aborted,'reason'=>$this->reason,default=>parent::get($key) };
    }
}
final class MuAbortController {
    public readonly MuAbortSignal $signal;
    public function __construct() { $this->signal=new MuAbortSignal(); }
    public function abort(mixed $reason=null): void { $this->signal->abort($reason); }
}
