package generatedcore

import (
	"encoding/json"
	"math"
	"os"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func must[T any](t *testing.T, value T, err error) T {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
	return value
}
func ok(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
func reject(t *testing.T, err error) {
	t.Helper()
	if err == nil {
		t.Fatal("expected error")
	}
}
func held(t *testing.T, c *Core, a Argument) *Value {
	t.Helper()
	v, e := c.Value(a)
	return must(t, v, e)
}
func call(t *testing.T, c *Core, name string, args ...Argument) *Value {
	t.Helper()
	v, e := c.Call(name, args...)
	return must(t, v, e)
}
func number(t *testing.T, v *Value) float64 { t.Helper(); n, e := v.Number(); return must(t, n, e) }

func TestHost(t *testing.T) {
	c, e := NewCore()
	ok(t, e)
	defer c.Close()
	data, e := os.ReadFile("oracle.json")
	ok(t, e)
	var oracle struct {
		Core [][]any
		Rng  []float64
	}
	ok(t, json.Unmarshal(data, &oracle))
	for _, row := range oracle.Core {
		v := call(t, c, row[0].(string))
		if number(t, v) != row[1].(float64) {
			t.Fatal(row)
		}
		ok(t, v.Close())
	}
	rng := call(t, c, "Rng", Number(12345))
	for i, n := range oracle.Rng {
		v, e := rng.Get(Number(float64(i)))
		ok(t, e)
		if number(t, v) != n {
			t.Fatal(i)
		}
		ok(t, v.Close())
	}
	ok(t, rng.Close())
	counter, e := c.Create("Counter", Number(3))
	ok(t, e)
	added, e := counter.Method("Add", Number(4))
	ok(t, e)
	if number(t, added) != 7 {
		t.Fatal("method")
	}
	ok(t, added.Close())
	alias, e := counter.Method("Self")
	ok(t, e)
	identical, e := alias.Same(counter.Argument())
	ok(t, e)
	if !identical {
		t.Fatal("identity")
	}
	ok(t, counter.Close())
	retained, e := alias.Get(Text("value"))
	ok(t, e)
	if number(t, retained) != 7 {
		t.Fatal("lifetime")
	}
	ok(t, retained.Close())
	ok(t, alias.Close())
	_, e = counter.Number()
	reject(t, e)
	units := []uint16{97, 0xD800, 0, 0xD83D, 0xDE00}
	text := call(t, c, "Echo", UTF16(units))
	got, e := text.UTF16()
	ok(t, e)
	if !reflect.DeepEqual(got, units) {
		t.Fatal(got)
	}
	snapshot, e := text.JSON()
	ok(t, e)
	restored := held(t, c, JSON(snapshot))
	got, e = restored.UTF16()
	ok(t, e)
	if !reflect.DeepEqual(got, units) {
		t.Fatal(got)
	}
	ok(t, text.Close())
	ok(t, restored.Close())
	for _, n := range []float64{math.Copysign(0, -1), math.NaN(), math.Inf(1), math.Inf(-1), math.SmallestNonzeroFloat64, math.MaxFloat64} {
		v := call(t, c, "Echo", Number(n))
		if math.Float64bits(number(t, v)) != math.Float64bits(n) {
			t.Fatal(n)
		}
		ok(t, v.Close())
	}
	undefined := held(t, c, Undefined())
	same, e := undefined.Same(Undefined())
	ok(t, e)
	if !same {
		t.Fatal("undefined")
	}
	_, e = undefined.JSON()
	reject(t, e)
	ok(t, undefined.Close())
	array := held(t, c, JSON("[1]"))
	arr := call(t, c, "Append", array.Argument(), Number(2))
	same, e = arr.Same(array.Argument())
	ok(t, e)
	if !same {
		t.Fatal("array identity")
	}
	s, e := array.JSON()
	ok(t, e)
	if s != "[1,2]" {
		t.Fatal(s)
	}
	ok(t, array.Close())
	ok(t, arr.Close())
	for i := 0; i < 1000; i++ {
		v := held(t, c, JSON("{}"))
		ok(t, v.Set(Text("self"), v.Argument()))
		ok(t, v.Close())
	}
	other, e := NewCore()
	ok(t, e)
	foreign := held(t, other, Number(1))
	_, e = c.Value(foreign.Argument())
	reject(t, e)
	ok(t, other.Close())
	_, e = c.Call("missing")
	reject(t, e)
	_, e = c.Call("Fail")
	reject(t, e)
	_, e = c.Call("Add", Text("bad"), Number(1))
	reject(t, e)
	_, e = c.Value(JSON("{"))
	reject(t, e)
	_, e = c.Value(JSON(strings.Repeat(" ", 1048577)))
	reject(t, e)
	_, e = c.Value(Text(string([]byte{0xff})))
	reject(t, e)
	var workers sync.WaitGroup
	errors := make(chan error, 16)
	for i := 0; i < 16; i++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for j := 0; j < 20; j++ {
				v, err := c.Call("Add", Number(2), Number(3))
				if err != nil {
					errors <- err
					return
				}
				n, err := v.Number()
				if err != nil {
					errors <- err
					return
				}
				if n != 5 {
					t.Error(n)
				}
				if err = v.Close(); err != nil {
					errors <- err
					return
				}
			}
		}()
	}
	workers.Wait()
	close(errors)
	for err := range errors {
		t.Error(err)
	}
	_, e = c.Collect()
	ok(t, e)
	stats, e := c.Stats()
	ok(t, e)
	if !reflect.DeepEqual(stats, []int{0, 0}) {
		t.Fatal(stats)
	}
	ok(t, c.Close())
	ok(t, c.Close())
	_, e = c.Stats()
	reject(t, e)
}

func TestConcurrentClose(t *testing.T) {
	c, e := NewCore()
	ok(t, e)
	var wg sync.WaitGroup
	for i := 0; i < 16; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); _, _ = c.Call("Add", Number(1), Number(2)); _ = c.Close() }()
	}
	wg.Wait()
	ok(t, c.Close())
}
