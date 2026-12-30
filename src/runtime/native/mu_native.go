// Package munative binds one generated native core through cgo.
// Every Core owns a locked OS-thread worker. Always call Close explicitly.
package munative

/*
#include "mu_native.h"
*/
import "C"

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"runtime"
	"strconv"
	"sync"
	"unicode/utf16"
	"unicode/utf8"
	"unsafe"
)

type Argument struct {
	kind string
	data any
	ref  *Value
}

func Number(value float64) Argument {
	return Argument{kind: "number", data: strconv.FormatUint(math.Float64bits(value), 10)}
}

// JSON copies data using JavaScript JSON semantics, including binary64 rounding.
func JSON(text string) Argument { return Argument{kind: "jsonText", data: text} }
func UTF16(units []uint16) Argument {
	return Argument{kind: "utf16", data: append([]uint16{}, units...)}
}
func Text(text string) Argument { return Argument{kind: "text", data: text} }
func Undefined() Argument       { return Argument{kind: "undefined"} }

// Core must not be copied. Calls are serialized and may originate on any goroutine.
type Core struct {
	mu      sync.Mutex
	jobs    chan func()
	done    chan struct{}
	closed  bool
	handles map[uint32]bool
}
type Value struct {
	core *Core
	id   uint32
}

func (v *Value) Argument() Argument { return Argument{kind: "ref", ref: v} }

func NewCore() (*Core, error) {
	c := &Core{jobs: make(chan func()), done: make(chan struct{}), handles: make(map[uint32]bool)}
	go func() {
		runtime.LockOSThread()
		// Exiting while locked terminates this thread and its native TLS state.
		defer close(c.done)
		for job := range c.jobs {
			job()
		}
	}()
	err := c.with(func() error {
		if C.mu_native_abi() != 1 {
			return errors.New("unsupported native ABI")
		}
		return nil
	})
	if err != nil {
		// Do not send protocol requests to an incompatible native library.
		c.closed = true
		close(c.jobs)
		<-c.done
		return nil, err
	}
	return c, nil
}
func (c *Core) with(fn func() error) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return errors.New("core is closed")
	}
	result := make(chan error, 1)
	c.jobs <- func() { result <- fn() }
	return <-result
}
func (c *Core) encode(a Argument) (map[string]any, error) {
	switch a.kind {
	case "ref":
		if a.ref == nil || a.ref.core != c || !c.handles[a.ref.id] {
			return nil, errors.New("foreign or closed reference")
		}
		return map[string]any{"kind": "ref", "id": a.ref.id}, nil
	case "number":
		return map[string]any{"kind": "number", "bits": a.data}, nil
	case "undefined":
		return map[string]any{"kind": "undefined"}, nil
	case "text", "jsonText":
		text := a.data.(string)
		if !utf8.ValidString(text) {
			return nil, errors.New("invalid UTF8; use UTF16 for raw units")
		}
		if a.kind == "text" {
			return map[string]any{"kind": "utf16", "value": utf16.Encode([]rune(text))}, nil
		}
		return map[string]any{"kind": "jsonText", "value": text}, nil
	case "utf16":
		return map[string]any{"kind": "utf16", "value": a.data}, nil
	default:
		return nil, errors.New("invalid argument")
	}
}
func (c *Core) request(op string, fields map[string]any, out any) error {
	if fields == nil {
		fields = map[string]any{}
	}
	fields["op"] = op
	data, err := json.Marshal(fields)
	if err != nil {
		return err
	}
	units := utf16.Encode([]rune(string(data)))
	if len(units) > 1048576 {
		return errors.New("request size limit")
	}
	C.mu_native_begin()
	var input *C.uint16_t
	if len(units) > 0 {
		input = (*C.uint16_t)(unsafe.Pointer(&units[0]))
	}
	if C.mu_native_append_units(input, C.uint32_t(len(units))) != 1 {
		return errors.New("native request rejected")
	}
	runtime.KeepAlive(units)
	count := uint32(C.mu_native_run())
	if count > 1048576 {
		return errors.New("invalid native response size")
	}
	resultUnits := make([]uint16, int(count))
	var output *C.uint16_t
	if len(resultUnits) > 0 {
		output = (*C.uint16_t)(unsafe.Pointer(&resultUnits[0]))
	}
	if uint32(C.mu_native_copy_output(output, C.uint32_t(len(resultUnits)))) != count {
		return errors.New("native response copy failed")
	}
	var response struct {
		OK    bool            `json:"ok"`
		Value json.RawMessage `json:"value"`
	}
	if err = json.Unmarshal([]byte(string(utf16.Decode(resultUnits))), &response); err != nil {
		return err
	}
	if !response.OK {
		var message string
		_ = json.Unmarshal(response.Value, &message)
		return fmt.Errorf("native: %s", message)
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(response.Value, out)
}
func (c *Core) held(op string, fields map[string]any) (*Value, error) {
	var id uint32
	if err := c.request(op, fields, &id); err != nil {
		return nil, err
	}
	if id == 0 {
		return nil, errors.New("invalid native handle")
	}
	c.handles[id] = true
	return &Value{c, id}, nil
}
func (c *Core) Value(a Argument) (v *Value, err error) {
	err = c.with(func() error {
		arg, e := c.encode(a)
		if e != nil {
			return e
		}
		v, e = c.held("value", map[string]any{"value": arg})
		return e
	})
	return
}
func (c *Core) invoke(op, name string, owner *Value, args []Argument) (v *Value, err error) {
	err = c.with(func() error {
		if !utf8.ValidString(name) {
			return errors.New("invalid UTF8 name")
		}
		fields := map[string]any{"name": name}
		if owner != nil {
			if !c.handles[owner.id] {
				return errors.New("value is closed")
			}
			fields["id"] = owner.id
		}
		encoded := make([]map[string]any, len(args))
		for i, a := range args {
			x, e := c.encode(a)
			if e != nil {
				return e
			}
			encoded[i] = x
		}
		fields["args"] = encoded
		var e error
		v, e = c.held(op, fields)
		return e
	})
	return
}
func (c *Core) Call(name string, args ...Argument) (*Value, error) {
	return c.invoke("call", name, nil, args)
}
func (c *Core) Create(name string, args ...Argument) (*Value, error) {
	return c.invoke("create", name, nil, args)
}
func (v *Value) Method(name string, args ...Argument) (*Value, error) {
	return v.core.invoke("method", name, v, args)
}
func (v *Value) operation(op string, args map[string]Argument, out any) error {
	return v.core.with(func() error {
		if !v.core.handles[v.id] {
			return errors.New("value is closed")
		}
		fields := map[string]any{"id": v.id}
		for k, a := range args {
			x, e := v.core.encode(a)
			if e != nil {
				return e
			}
			fields[k] = x
		}
		return v.core.request(op, fields, out)
	})
}
func (v *Value) Get(key Argument) (result *Value, err error) {
	err = v.core.with(func() error {
		if !v.core.handles[v.id] {
			return errors.New("value is closed")
		}
		k, e := v.core.encode(key)
		if e != nil {
			return e
		}
		result, e = v.core.held("get", map[string]any{"id": v.id, "key": k})
		return e
	})
	return
}
func (v *Value) Set(key, value Argument) error {
	return v.operation("set", map[string]Argument{"key": key, "value": value}, nil)
}
func (v *Value) Same(other Argument) (result bool, err error) {
	err = v.operation("same", map[string]Argument{"value": other}, &result)
	return
}
func (v *Value) JSON() (result string, err error) { err = v.operation("json", nil, &result); return }
func (v *Value) UTF16() (result []uint16, err error) {
	err = v.operation("units", nil, &result)
	return
}
func (v *Value) Number() (float64, error) {
	var bits string
	if err := v.operation("number", nil, &bits); err != nil {
		return 0, err
	}
	n, err := strconv.ParseUint(bits, 10, 64)
	return math.Float64frombits(n), err
}
func (v *Value) Close() error {
	return v.core.with(func() error {
		if !v.core.handles[v.id] {
			return nil
		}
		if err := v.core.request("release", map[string]any{"id": v.id}, nil); err != nil {
			return err
		}
		delete(v.core.handles, v.id)
		return nil
	})
}
func (c *Core) Collect() (count int, err error) {
	err = c.with(func() error { return c.request("collect", nil, &count) })
	return
}
func (c *Core) Stats() (counts []int, err error) {
	err = c.with(func() error { return c.request("stats", nil, &counts) })
	return
}
func (c *Core) Close() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return nil
	}
	result := make(chan error, 1)
	c.jobs <- func() {
		for id := range c.handles {
			if err := c.request("release", map[string]any{"id": id}, nil); err != nil {
				result <- err
				return
			}
			delete(c.handles, id)
		}
		result <- c.request("collect", nil, nil)
	}
	if err := <-result; err != nil {
		return err
	}
	c.closed = true
	close(c.jobs)
	<-c.done
	return nil
}
