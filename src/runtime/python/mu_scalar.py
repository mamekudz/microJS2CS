"""Standalone IEEE-754 helpers for generated Python scalar source."""
import math
from collections.abc import Callable

class MuString:
    def __init__(self, units): self._units = tuple(units)
    @property
    def units(self): return self._units
    def Length(self): return float(len(self.units))
    @staticmethod
    def FromText(text):
        raw=text.encode('utf-16-le','surrogatepass')
        return MuString(raw[i] | raw[i+1]<<8 for i in range(0,len(raw),2))

class MuKeyObject:
    pass

class MuKey:
    def __init__(self, kind, value=None): self._kind,self._value=kind,value
    @property
    def kind(self): return self._kind
    @property
    def value(self): return self._value
    def Nullish(self): return self.kind in (3,4)

def muKeyNumber(value): return MuKey(0,value)
def muKeyBoolean(value): return MuKey(1,value)
def muKeyString(value): return MuKey(2,value)
def muKeyNull(): return MuKey(3)
def muKeyUndefined(): return MuKey(4)
def muKeyReference(value): return MuKey(5,value)
def MuKeyFromNumber(value): return muKeyNumber(float(value))
def MuKeyFromBoolean(value):
    if type(value) is not bool: raise TypeError('Expected boolean key')
    return muKeyBoolean(value)
def MuKeyFromString(value): return muKeyString(value)
def MuKeyNull(): return muKeyNull()
def MuKeyUndefined(): return muKeyUndefined()
def MuKeyFromObject(value):
    if not isinstance(value,(MuKeyObject,MuObject,MuArrayObject)): raise TypeError('Expected key object')
    return muKeyReference(value)
def muKeyEqual(a,b):
    if a.kind!=b.kind: return False
    if a.kind==0: return a.value==b.value or math.isnan(a.value) and math.isnan(b.value)
    if a.kind==2: return a.value.units==b.value.units
    if a.kind==5: return a.value is b.value
    return a.value==b.value
def muKeyStrict(a,b):
    if a.kind==0 and b.kind==0: return a.value==b.value
    return muKeyEqual(a,b)

class _MuOrderedKeys:
    def __init__(self): self.entries,self._serial=[],0
    def _index(self,key): return next((i for i,(k,_,_) in enumerate(self.entries) if muKeyEqual(k,key)),-1)
    def Set(self,key,value):
        if key.kind==0 and key.value==0.0:key=muKeyNumber(0.0)
        i=self._index(key)
        if i<0:
            self.entries.append((key,value,self._serial))
            self._serial+=1
        else: self.entries[i]=(self.entries[i][0],value,self.entries[i][2])
        return self
    def Has(self,key): return self._index(key)>=0
    def Get(self,key):
        i=self._index(key)
        if i<0: raise KeyError(key)
        return self.entries[i][1]
    def Delete(self,key):
        i=self._index(key)
        if i<0:return False
        del self.entries[i]
        return True
    def Clear(self): self.entries.clear()
    def Size(self): return float(len(self.entries))
    def KeyIterator(self): return MuKeyIterator(self)
class MuKeyMap(_MuOrderedKeys):
    def ValueIterator(self): return MuNumberIterator(self,True)

class MuKeyValueMap(_MuOrderedKeys):
    def ValueIterator(self): return MuKeyIterator(self,True)
    def Lookup(self,key):
        i=self._index(key)
        return self.entries[i][1] if i>=0 else muKeyUndefined()

class MuKeyStep:
    def __init__(self,value=None,done=True): self.Value,self.Done=value if value is not None else muKeyUndefined(),done

class MuKeyIterator:
    def __init__(self,owner,values=False): self.values=values; self.owner,self.cursor,self.done,self._keepalive=owner,0,False,None
    def KeepAlive(self,owner): self._keepalive=owner;return self
    def Next(self):
        if not self.done:
            for key,value,serial in self.owner.entries:
                if serial>=self.cursor:
                    self.cursor=serial+1
                    return MuKeyStep(value if self.values else key,False)
        self.done=True;self.owner=None;self._keepalive=None
        return MuKeyStep()
    def Remaining(self):
        result=[]
        while True:
            step=self.Next()
            if step.Done:return result
            result.append(step.Value)

class MuKeySet:
    def __init__(self,values=()):
        self._data=MuKeyMap()
        for value in values:self.Add(value)
    def Add(self,key):self._data.Set(key,0.0);return self
    def Has(self,key):return self._data.Has(key)
    def Delete(self,key):return self._data.Delete(key)
    def Clear(self):self._data.Clear()
    def Size(self):return self._data.Size()
    def KeyIterator(self):return self._data.KeyIterator().KeepAlive(self)
    def ValueIterator(self):return self.KeyIterator()

class MuNumberMap:
    def __init__(self):
        self.entries = []
        self._serial = 0
    def _index(self, key):
        return next((i for i, (k, _, _) in enumerate(self.entries) if k == key or math.isnan(k) and math.isnan(key)), -1)
    def Set(self, key, value):
        key = 0.0 if key == 0.0 else key
        index = self._index(key)
        if index < 0:
            self.entries.append((key, value, self._serial))
            self._serial += 1
        else: self.entries[index] = (key, value, self.entries[index][2])
        return self
    def Has(self, key): return self._index(key) >= 0
    def Get(self, key):
        index = self._index(key)
        if index < 0: raise KeyError(key)
        return self.entries[index][1]
    def Delete(self, key):
        index = self._index(key)
        if index < 0: return False
        del self.entries[index]
        return True
    def Clear(self): self.entries.clear()
    def Size(self): return float(len(self.entries))
    def Keys(self): return [key for key, _, _ in self.entries]
    def Values(self): return [value for _, value, _ in self.entries]
    def KeyIterator(self): return MuNumberIterator(self, False)
    def ValueIterator(self): return MuNumberIterator(self, True)

class MuNumberStep:
    def __init__(self, value=0.0, done=True): self.Value, self.Done = value, done

class MuNumberIterator:
    def __init__(self, owner, values):
        self.owner, self.values, self.cursor, self.done = owner, values, 0, False
        self._keepalive = None
    def KeepAlive(self, owner):
        self._keepalive = owner
        return self
    def Next(self):
        if not self.done:
            for key, value, serial in self.owner.entries:
                if serial >= self.cursor:
                    self.cursor = serial + 1
                    return MuNumberStep(value if self.values else key, False)
        self.done = True
        self.owner = None
        self._keepalive = None
        return MuNumberStep()
    def Remaining(self):
        result = []
        while True:
            step = self.Next()
            if step.Done: return result
            result.append(step.Value)

class MuNumberSet:
    def __init__(self, values=()):
        self.data = MuNumberMap()
        for value in values: self.Add(value)
    def Add(self, value):
        self.data.Set(value, value)
        return self
    def Has(self, value): return self.data.Has(value)
    def Delete(self, value): return self.data.Delete(value)
    def Clear(self): self.data.Clear()
    def Size(self): return self.data.Size()
    def Keys(self): return self.data.Keys()
    def Values(self): return self.data.Keys()
    def KeyIterator(self): return self.data.KeyIterator().KeepAlive(self)
    def ValueIterator(self): return self.KeyIterator()

class MuBooleanStep:
    def __init__(self, value=False, done=True): self.Value, self.Done = value, done

class MuBooleanIterator:
    def __init__(self, source): self.source = source
    def KeepAlive(self, owner):
        self.source.KeepAlive(owner)
        return self
    def Next(self):
        step = self.source.Next()
        return MuBooleanStep(step.Value == 1.0, step.Done)
    def Remaining(self): return [v == 1.0 for v in self.source.Remaining()]

class MuBooleanMap:
    def __init__(self): self._data = MuNumberMap()
    def Set(self, key, value):
        self._data.Set(1.0 if key else 0.0, value)
        return self
    def Has(self, key): return self._data.Has(1.0 if key else 0.0)
    def Get(self, key): return self._data.Get(1.0 if key else 0.0)
    def Delete(self, key): return self._data.Delete(1.0 if key else 0.0)
    def Clear(self): self._data.Clear()
    def Size(self): return self._data.Size()
    def Keys(self): return [v == 1.0 for v in self._data.Keys()]
    def Values(self): return self._data.Values()
    def KeyIterator(self): return MuBooleanIterator(self._data.KeyIterator().KeepAlive(self))
    def ValueIterator(self): return self._data.ValueIterator().KeepAlive(self)

class MuBooleanSet:
    def __init__(self, values=()):
        self._data = MuBooleanMap()
        for value in values: self.Add(value)
    def Add(self, value):
        self._data.Set(value, 0.0)
        return self
    def Has(self, value): return self._data.Has(value)
    def Delete(self, value): return self._data.Delete(value)
    def Clear(self): self._data.Clear()
    def Size(self): return self._data.Size()
    def Keys(self): return self._data.Keys()
    def Values(self): return self._data.Keys()
    def KeyIterator(self): return self._data.KeyIterator().KeepAlive(self)
    def ValueIterator(self): return self.KeyIterator()

class MuObject:
    def __init__(self): self.fields=[];self.prototype=None;self.extensible=True

muObjectPrototype=muKeyReference(MuObject())

class MuProperty:
    def __init__(self,key): self.key,self.value,self.getter,self.setter,self.accessor=key,muKeyUndefined(),muKeyUndefined(),muKeyUndefined(),False;self.writable=True;self.enumerable=True;self.configurable=True

class MuArrayObject:
    def __init__(self, values): self.values=list(values)

class MuMethod:
    def __init__(self, call, invoke=None): self.Home=None;self.Call=call;self.Invoke=invoke if invoke is not None else lambda receiver,args:call(receiver)

def muMethodWithArguments(invoke): return MuMethod(lambda receiver:invoke(receiver,[]),invoke)
def muArgument(args,index): return args[index] if index<len(args) else muKeyUndefined()
def muInvokeMethod(method,receiver,args):
    if method.kind!=5 or not isinstance(method.value,MuMethod):raise TypeError('Expected method')
    return method.value.Invoke(receiver,args)

def muDataObject(obj):
    if obj.kind!=5 or not isinstance(obj.value,MuObject):raise TypeError('Expected data object')
    return obj.value

def muObjectOwn(data,key): return next((p for p in data.fields if muKeyEqual(p.key,key)),None)
def muObjectFind(data,key):
    while data is not None:
        found=muObjectOwn(data,key)
        if found is not None:return found
        data=data.prototype
    return None

def muGetPrototypeOf(obj):
    proto=muDataObject(obj).prototype
    return muKeyNull() if proto is None else muKeyReference(proto)
def muSetPrototypeOf(obj,proto):
    data=muDataObject(obj);parent=None if proto.kind==3 else muDataObject(proto)
    if data is muObjectPrototype.value and parent is not None:raise TypeError('Immutable Object.prototype')
    cursor=parent
    while cursor is not None:
        if cursor is data:raise TypeError('Cyclic prototype')
        cursor=cursor.prototype
    data.prototype=parent
    return obj
def muObjectCreate(proto): return muSetPrototypeOf(muKeyReference(MuObject()),proto)
def muObjectHasOwn(obj,key):return muObjectOwn(muDataObject(obj),muPropertyKey(key)) is not None
def muObjectDefine(obj,key,value,mode):
    if mode==3:
        if value.kind==3 or value.kind==5:muSetPrototypeOf(obj,value)
        return
    data=muDataObject(obj);key=muPropertyKey(key);old=muObjectOwn(data,key)
    if mode==0 or old is None or not old.accessor:
        prop=MuProperty(key)
        if old is None:data.fields.append(prop)
        else:data.fields[data.fields.index(old)]=prop
    else:prop=old
    if mode==0:prop.value=value;return
    if value.kind!=5 or not isinstance(value.value,MuMethod):raise TypeError('Expected accessor method')
    prop.accessor=True
    if mode==1:prop.getter=value
    else:prop.setter=value
def muObjectBuild(definitions):
    obj=muObjectCreate(muObjectPrototype)
    for i in range(0,len(definitions),3):
        mode=int(muKeyToNumber(definitions[i]));value=definitions[i+2]
        if mode>=4:
            if value.value.Home is None:value.value.Home=obj
            mode-=4
        muObjectDefine(obj,definitions[i+1],value,mode)
    return obj

def muKeyToNumber(key):
    if key.kind!=0: raise TypeError('Expected numeric value')
    return key.value

def muKeyToBoolean(key):
    if key.kind!=1: raise TypeError('Expected boolean value')
    return key.value

def muKeyToString(key):
    if key.kind!=2: raise TypeError('Expected string value')
    return key.value

def muTruthy(key):
    if key.Nullish(): return False
    if key.kind==0: return key.value!=0 and not math.isnan(key.value)
    if key.kind==1: return key.value
    if key.kind==2: return key.value.Length()!=0
    return True

def muPropertyKey(key):
    if key.kind in (2,7): return key
    if key.kind==0 and math.isfinite(key.value) and 0<=key.value<1e9 and key.value==int(key.value): return muKeyString(MuString.FromText(str(int(key.value))))
    raise TypeError('Unsupported property key')

def muObjectGet(obj, key):
    if obj.kind!=5: raise TypeError('Expected object')
    key=muPropertyKey(key)
    if isinstance(obj.value,MuArrayObject):
        if muKeyEqual(key,muKeyString(MuString.FromText('length'))): return muKeyNumber(float(len(obj.value.values)))
        for i,value in enumerate(obj.value.values):
            if muKeyEqual(key,muKeyString(MuString.FromText(str(i)))): return value
        return muKeyUndefined()
    data=muDataObject(obj);prop=muObjectFind(data,key)
    if prop is None:return muKeyUndefined()
    if not prop.accessor:return prop.value
    return muKeyUndefined() if prop.getter.Nullish() else muInvokeMethod(prop.getter,obj,[])

def muObjectSet(obj,key,value):
    if obj.kind==5 and isinstance(obj.value,MuArrayObject):
        key=muPropertyKey(key)
        for i in range(len(obj.value.values)):
            if muKeyEqual(key,muKeyString(MuString.FromText(str(i)))):obj.value.values[i]=value;return value
        raise TypeError('Only existing dense array elements can be assigned')
    if obj.kind!=5 or not isinstance(obj.value,MuObject): raise TypeError('Expected data object')
    key=muPropertyKey(key)
    prop=muObjectFind(obj.value,key)
    if prop is not None and prop.accessor:
        if prop.setter.Nullish():raise TypeError('Property has no setter')
        muInvokeMethod(prop.setter,obj,[value]);return value
    muObjectDefine(obj,key,value,0);return value

def muPairAt(obj,key):
    if obj.kind!=5 or not isinstance(obj.value,MuArrayObject):raise TypeError('Pair destructuring requires an array value')
    return muObjectGet(obj,key)

def muObjectNew(pairs):
    obj=muObjectCreate(muObjectPrototype)
    for i in range(0,len(pairs),2): muObjectDefine(obj,pairs[i],pairs[i+1],0)
    return obj

def muObjectResolve(obj,key):
    if obj.kind==5 and not isinstance(obj.value,MuObject):
        if key.kind==7:return muKeyReference(MuMethod(lambda receiver:muKeyReference(muObjectIterator(receiver))))
        if isinstance(obj.value,(MuGeneralIterator,MuNumberIterator,MuBooleanIterator,MuKeyIterator)) and muKeyEqual(key,muKeyString(MuString.FromText('next'))):
            def invoke(receiver):
                step=muObjectIterator(receiver).Next()
                return muObjectNew([muKeyString(MuString.FromText('value')),step.Value,muKeyString(MuString.FromText('done')),muKeyBoolean(step.Done)])
            return muKeyReference(MuMethod(invoke))
    return muObjectGet(obj,key)
def muObjectCall(obj,key): return muInvokeMethod(muObjectResolve(obj,key),obj,[])
def muObjectUpdate(obj,key,op,rhs):
    old=muKeyToNumber(muObjectGet(obj,key));right=muKeyToNumber(rhs())
    value=muKeyNumber(old+right if op in (1,5) else old-right if op in (2,6) else old*right if op==3 else _mu_div(old,right))
    muObjectSet(obj,key,value)
    return muKeyNumber(old) if op>=5 else value

class MuGeneralIterator:
    def __init__(self,next_value,close=None): self.next_value,self.close,self.active,self._owner=next_value,close,True,None
    def KeepAlive(self,owner): self._owner=owner;return self
    def Next(self):
        if not self.active:return MuKeyStep()
        try: step=self.next_value()
        except BaseException:
            self.active=False;self.next_value=None;self.close=None;self._owner=None
            raise
        if step.Done: self.active=False;self.next_value=None;self.close=None;self._owner=None
        return step
    def Close(self):
        if self.active and self.close is not None:
            close=self.close;self.active=False;self.next_value=None;self.close=None;self._owner=None
            if close is not None: close()
    def Remaining(self):
        values=[]
        while True:
            step=self.Next()
            if step.Done:return values
            values.append(step.Value)

def muIteratorClose(iterator):
    if isinstance(iterator,MuGeneralIterator): iterator.Close()

def muObjectIterator(obj):
    if obj.kind==5 and isinstance(obj.value,MuArrayObject):return muArrayIteratorKeyArray(obj.value.values).KeepAlive(obj)
    if obj.kind==5 and isinstance(obj.value,MuGeneralIterator):return obj.value
    if obj.kind==5 and isinstance(obj.value,(MuNumberMap,MuBooleanMap,MuKeyMap,MuKeyValueMap)):return muEntries(obj.value)
    if obj.kind==5 and isinstance(obj.value,(MuNumberSet,MuBooleanSet,MuKeySet)):return muBoxIterator(obj.value.KeyIterator())
    if obj.kind==5 and isinstance(obj.value,(MuNumberIterator,MuBooleanIterator,MuKeyIterator)):return muBoxIterator(obj.value)
    iterator=muObjectCall(obj,MuKey(7))
    if iterator.kind==5 and isinstance(iterator.value,(MuGeneralIterator,MuNumberIterator,MuBooleanIterator,MuKeyIterator)):return muObjectIterator(iterator)
    if iterator.kind!=5 or not isinstance(iterator.value,MuObject):raise TypeError('Iterator must be an object')
    method=muObjectGet(iterator,muKeyString(MuString.FromText('next')))
    if method.kind!=5 or not isinstance(method.value,MuMethod):raise TypeError('Iterator.next must be callable')
    def next_value():
        step=method.value.Call(iterator)
        if step.kind!=5 or not isinstance(step.value,MuObject):raise TypeError('Iterator result must be an object')
        done=muTruthy(muObjectGet(step,muKeyString(MuString.FromText('done'))))
        return MuKeyStep(muKeyUndefined() if done else muObjectGet(step,muKeyString(MuString.FromText('value'))),done)
    def close():
        ret=muObjectGet(iterator,muKeyString(MuString.FromText('return')))
        if ret.Nullish():return
        if ret.kind!=5 or not isinstance(ret.value,MuMethod):raise TypeError('Iterator.return must be callable')
        result=ret.value.Call(iterator)
        if result.kind!=5:raise TypeError('Iterator.return must return an object')
    return MuGeneralIterator(next_value,close)

def muBoxIterator(iterator):
    def next_value():
        step=iterator.Next()
        value=step.Value
        return MuKeyStep(value if isinstance(value,MuKey) else muKeyBoolean(value) if isinstance(value,bool) else muKeyNumber(value),step.Done)
    return MuGeneralIterator(next_value).KeepAlive(iterator)

def muEntries(owner):
    iterator=owner.KeyIterator()
    def next_value():
        step=iterator.Next()
        if step.Done:return MuKeyStep()
        key=step.Value
        boxed=key if isinstance(key,MuKey) else muKeyBoolean(key) if isinstance(key,bool) else muKeyNumber(key)
        value=owner.Get(key) if isinstance(owner,MuKeyValueMap) else muKeyNumber(owner.Get(key)) if isinstance(owner,(MuNumberMap,MuBooleanMap,MuKeyMap)) else boxed
        return MuKeyStep(muKeyReference(MuArrayObject([boxed,value])),False)
    return MuGeneralIterator(next_value)

def muArrayIterator(values,box):
    index=0
    def next_value():
        nonlocal index
        if index>=len(values):return MuKeyStep()
        value=values[index];index+=1
        return MuKeyStep(box(value),False)
    return MuGeneralIterator(next_value)

def muArrayIteratorNumberArray(values):return muArrayIterator(values,muKeyNumber)
def muArrayIteratorBooleanArray(values):return muArrayIterator(values,muKeyBoolean)
def muArrayIteratorKeyArray(values):return muArrayIterator(values,lambda value:value)

def _mu_update(cell, delta, prefix):
    old = cell[0]
    cell[0] = old + delta
    return cell[0] if prefix else old

def _mu_assign(cell, operator, rhs):
    old = cell[0] if operator != '=' else None
    right = rhs()
    if operator == '=':
        result = right
    elif operator == '+=':
        result = old + right
    elif operator == '-=':
        result = old - right
    elif operator == '*=':
        result = old * right
    elif operator == '/=':
        result = _mu_div(old, right)
    else:
        raise ValueError('unsupported numeric assignment')
    cell[0] = result
    return result

def _mu_div(a, b):
    if b == 0.0:
        if a == 0.0 or math.isnan(a):
            return math.nan
        return math.copysign(math.inf, math.copysign(1.0, a) * math.copysign(1.0, b))
    return a / b

def _mu_sqrt(x):
    return math.nan if x < 0.0 else math.sqrt(x)

def _mu_floor(x):
    return x if not math.isfinite(x) or x == 0.0 else float(math.floor(x))

def _mu_ceil(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    result = float(math.ceil(x))
    return math.copysign(result, x) if result == 0.0 else result

def _mu_trunc(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    result = float(math.trunc(x))
    return math.copysign(result, x) if result == 0.0 else result

def _mu_abs(x):
    return abs(x)

def _mu_sign(x):
    return x if math.isnan(x) or x == 0.0 else math.copysign(1.0, x)

def _mu_round(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    if -0.5 <= x < 0.0:
        return -0.0
    base = _mu_floor(x)
    return base + (1.0 if x - base >= 0.5 else 0.0)

def _mu_min(*values):
    result = math.inf
    for x in values:
        if math.isnan(x):
            return math.nan
        if x < result or (x == result == 0.0 and math.copysign(1.0, x) < 0.0):
            result = x
    return result

def _mu_max(*values):
    result = -math.inf
    for x in values:
        if math.isnan(x):
            return math.nan
        if x > result or (x == result == 0.0 and math.copysign(1.0, x) > 0.0):
            result = x
    return result

def MuObjectFromEntries(pairs): return muObjectNew(pairs)
def MuArrayFromValues(values): return muKeyReference(MuArrayObject(values))

def muInstallObjectPrototype():
    name=muKeyString(MuString.FromText('__proto__'))
    muObjectDefine(muObjectPrototype,name,muKeyReference(MuMethod(muGetPrototypeOf)),1)
    def setter(receiver,args):
        value=muArgument(args,0)
        if value.kind in (3,5):muSetPrototypeOf(receiver,value)
        return muKeyUndefined()
    muObjectDefine(muObjectPrototype,name,muKeyReference(muMethodWithArguments(setter)),2)
    muObjectDefine(muObjectPrototype,muKeyString(MuString.FromText('hasOwnProperty')),muKeyReference(muMethodWithArguments(lambda receiver,args:muKeyBoolean(muObjectHasOwn(receiver,muArgument(args,0))))),0)
muInstallObjectPrototype()

# Checked ordinary-data-object descriptors and reflection.
muLegacyObjectGet=muObjectGet
muLegacyObjectSet=muObjectSet
muLegacySetPrototypeOf=muSetPrototypeOf
def muName(text):return muKeyString(MuString.FromText(text))
def muMethodWithHome(body):
    method=MuMethod(lambda receiver:muKeyUndefined())
    method.Invoke=lambda receiver,args:body(receiver,args,method.Home if method.Home is not None else muKeyUndefined())
    method.Call=lambda receiver:method.Invoke(receiver,[])
    return method
class MuParameterScope:
    def __init__(self,count,label='parameter'):self.label=label;self.values=[muKeyUndefined() for _ in range(count)];self.ready=[False]*count
def muParameterGet(scope,index):
    if not scope.ready[index]:raise ReferenceError('Uninitialized '+scope.label)
    return scope.values[index]
def muParameterSet(scope,index,value):scope.values[index]=value;scope.ready[index]=True
def muRestArguments(args,index):return muKeyReference(MuArrayObject(args[index:]))
def muParameterUpdate(scope,index,op,rhs):
    old=muParameterGet(scope,index)
    value=rhs() if op==0 else muNumericUpdate(old,rhs(),op)
    muParameterSet(scope,index,value)
    return old if op>=5 else value
def muNumericUpdate(old,right,op):
    x,y=muKeyToNumber(old),muKeyToNumber(right)
    return muKeyNumber(x+y if op in (1,5) else x-y if op in (2,6) else x*y if op==3 else _mu_div(x,y))
def muSameValue(a,b):
    if a.kind==0 and b.kind==0 and a.value==0 and b.value==0:return math.copysign(1,a.value)==math.copysign(1,b.value)
    return muKeyEqual(a,b)
def muReflectGet(obj,key,receiver):
    if obj.kind!=5:raise TypeError('Expected object')
    prop=muObjectFind(muDataObject(obj),muPropertyKey(key))
    if prop is None:return muKeyUndefined()
    return prop.value if not prop.accessor else muKeyUndefined() if prop.getter.Nullish() else muInvokeMethod(prop.getter,receiver,[])
def muObjectGet(obj,key):
    if obj.kind==5 and isinstance(obj.value,MuArrayObject):return muLegacyObjectGet(obj,key)
    return muReflectGet(obj,key,obj)
def muDescriptor(desc):
    muDataObject(desc);result={}
    for name in ('enumerable','configurable','value','writable','get','set'):
        key=muName(name)
        if muObjectFind(desc.value,key) is None:continue
        value=muObjectGet(desc,key)
        if name in ('get','set') and value.kind!=4 and not muIsCallable(value):raise TypeError('Invalid accessor')
        result[name]=muKeyBoolean(muTruthy(value)) if name in ('enumerable','configurable','writable') else value
    if ('get' in result or 'set' in result) and ('value' in result or 'writable' in result):raise TypeError('Mixed descriptor')
    return result
def muApplyDescriptor(obj,key,desc):
    data=muDataObject(obj);key=muPropertyKey(key);old=muObjectOwn(data,key)
    acc='get' in desc or 'set' in desc;has_data='value' in desc or 'writable' in desc
    if old is None and not data.extensible:return False
    if old is not None and not old.configurable:
        if desc.get('configurable',muKeyBoolean(False)).value:return False
        if 'enumerable' in desc and desc['enumerable'].value!=old.enumerable:return False
        if (acc or has_data) and acc!=old.accessor:return False
        if not old.accessor and not old.writable:
            if desc.get('writable',muKeyBoolean(False)).value:return False
            if 'value' in desc and not muSameValue(desc['value'],old.value):return False
        if old.accessor and any(name in desc and not muSameValue(desc[name],getattr(old,'getter' if name=='get' else 'setter')) for name in ('get','set')):return False
    prop=MuProperty(key)
    prop.writable=prop.enumerable=prop.configurable=False
    if old is not None:
        for name in ('value','getter','setter','accessor','writable','enumerable','configurable'):setattr(prop,name,getattr(old,name))
    if (acc or has_data) and acc!=prop.accessor:
        prop.accessor=acc;prop.value=prop.getter=prop.setter=muKeyUndefined();prop.writable=False
    if acc:prop.accessor=True
    for name in ('value','get','set','writable','enumerable','configurable'):
        if name in desc:setattr(prop,{'get':'getter','set':'setter'}.get(name,name),desc[name].value if name in ('writable','enumerable','configurable') else desc[name])
    if old is None:data.fields.append(prop)
    else:data.fields[data.fields.index(old)]=prop
    return True
def muReflectSet(obj,key,value,receiver):
    data=muDataObject(obj);key=muPropertyKey(key);prop=muObjectFind(data,key)
    if prop is not None and prop.accessor:
        if prop.setter.Nullish():return False
        muInvokeMethod(prop.setter,receiver,[value]);return True
    if prop is not None and not prop.writable:return False
    if receiver.kind!=5 or not isinstance(receiver.value,MuObject):return False
    own=muObjectOwn(receiver.value,key)
    if own is not None and (own.accessor or not own.writable):return False
    desc={'value':value} if own is not None else {'value':value,'writable':muKeyBoolean(True),'enumerable':muKeyBoolean(True),'configurable':muKeyBoolean(True)}
    return muApplyDescriptor(receiver,key,desc)
def muObjectSet(obj,key,value):
    if obj.kind==5 and isinstance(obj.value,MuArrayObject):return muLegacyObjectSet(obj,key,value)
    if not muReflectSet(obj,key,value,obj):raise TypeError('Cannot assign property')
    return value
def muTrySetPrototypeOf(obj,proto):
    data=muDataObject(obj);parent=None if proto.kind==3 else muDataObject(proto)
    if data.prototype is parent:return True
    if not data.extensible or data is muObjectPrototype.value:return False
    cursor=parent
    while cursor is not None:
        if cursor is data:return False
        cursor=cursor.prototype
    data.prototype=parent;return True
def muSetPrototypeOf(obj,proto):
    if not muTrySetPrototypeOf(obj,proto):raise TypeError('Cannot set prototype')
    return obj
def muOwnKeys(obj,mode=0):
    fields=muDataObject(obj).fields
    def index(key):
        if key.kind!=2:return None
        text=''.join(chr(c) for c in key.value.units)
        if not text or not text.isascii() or not text.isdecimal() or len(text)>10 or (len(text)>1 and text[0]=='0'):return None
        number=int(text)
        return number if number<4294967295 else None
    selected=[p for p in fields if (mode!=1 or p.enumerable) and (mode!=1 and mode!=2 or p.key.kind==2) and (mode!=3 or p.key.kind==7)]
    numbered=sorted((p for p in selected if index(p.key) is not None),key=lambda p:index(p.key))
    return [p.key for p in numbered]+[p.key for p in selected if p.key.kind==2 and index(p.key) is None]+[p.key for p in selected if p.key.kind==7]
def muOwnDescriptor(obj,key):
    prop=muObjectOwn(muDataObject(obj),muPropertyKey(key))
    if prop is None:return muKeyUndefined()
    pairs=[muName('get'),prop.getter,muName('set'),prop.setter] if prop.accessor else [muName('value'),prop.value,muName('writable'),muKeyBoolean(prop.writable)]
    return muObjectNew(pairs+[muName('enumerable'),muKeyBoolean(prop.enumerable),muName('configurable'),muKeyBoolean(prop.configurable)])
def muDefineProperties(obj,descriptors):
    muDataObject(obj);prepared=[]
    for key in muOwnKeys(descriptors):
        prop=muObjectOwn(descriptors.value,key)
        if prop is not None and prop.enumerable:prepared.append((key,muDescriptor(muObjectGet(descriptors,key))))
    for key,desc in prepared:
        if not muApplyDescriptor(obj,key,desc):raise TypeError('Cannot define property')
    return obj
def muApiArray(value):
    if value.kind!=5 or not isinstance(value.value,MuArrayObject):raise TypeError('Expected array')
    return value.value.values
def muObjectApi(op,args):
    a=muArgument(args,0);b=muArgument(args,1);c=muArgument(args,2)
    if op==0:
        obj=muObjectCreate(a)
        return muDefineProperties(obj,b) if b.kind!=4 else obj
    if op in (1,24):return muGetPrototypeOf(a)
    if op==2:return muSetPrototypeOf(a,b)
    if op==3:return muKeyBoolean(muObjectHasOwn(a,b))
    if op in (4,21):
        muDataObject(a);key=muPropertyKey(b);desc=muDescriptor(c);ok=muApplyDescriptor(a,key,desc)
        if op==4 and not ok:raise TypeError('Cannot define property')
        return a if op==4 else muKeyBoolean(ok)
    if op==5:return muDefineProperties(a,b)
    if op in (6,22):return muOwnDescriptor(a,b)
    if op==7:return muObjectNew([part for key in muOwnKeys(a) for part in (key,muOwnDescriptor(a,key))])
    if op in (8,9,10,23):return muKeyReference(MuArrayObject(muOwnKeys(a,{8:1,9:2,10:3,23:0}[op])))
    if op in (11,26):muDataObject(a).extensible=False;return a if op==11 else muKeyBoolean(True)
    if op in (12,27):return muKeyBoolean(muDataObject(a).extensible)
    if op in (13,14):
        data=muDataObject(a)
        for prop in data.fields:
            prop.configurable=False
            if op==14 and not prop.accessor:prop.writable=False
        data.extensible=False;return a
    if op in (15,16):
        data=muDataObject(a);return muKeyBoolean(not data.extensible and all(not p.configurable and (op==15 or p.accessor or not p.writable) for p in data.fields))
    if op==17:return muReflectGet(a,b,args[2] if len(args)>2 else a)
    if op==18:return muKeyBoolean(muReflectSet(a,b,c,args[3] if len(args)>3 else a))
    if op==19:return muKeyBoolean(muObjectFind(muDataObject(a),muPropertyKey(b)) is not None)
    if op==20:
        data=muDataObject(a);prop=muObjectOwn(data,muPropertyKey(b))
        if prop is None:return muKeyBoolean(True)
        if not prop.configurable:return muKeyBoolean(False)
        data.fields.remove(prop);return muKeyBoolean(True)
    if op==25:return muKeyBoolean(muTrySetPrototypeOf(a,b))
    if op==28:return muInvokeMethod(a,b,list(muApiArray(c)))
    raise TypeError('Unsupported object API')
def muSuperGet(home,receiver,key):return muReflectGet(muGetPrototypeOf(home),key,receiver)
def muSuperSet(base,key,value,receiver):
    if not muReflectSet(base,key,value,receiver):raise TypeError('Cannot assign super property')
    return value
def muSuperUpdate(home,receiver,key,op,rhs):
    base=muGetPrototypeOf(home);old=muReflectGet(base,key,receiver);value=muNumericUpdate(old,rhs(),op);muSuperSet(base,key,value,receiver)
    return old if op>=5 else value
for _mu_prop in muObjectPrototype.value.fields:_mu_prop.enumerable=False


class MuBinding:
    def __init__(self,kind,index,expression,children):self.kind,self.index,self.expression,self.children=kind,index,expression,children

def muBinding(kind,index,expression,children):return MuBinding(kind,index,expression,children)
def muBindingObject(value):
    if value.Nullish():raise TypeError('Cannot destructure nullish value')
    if value.kind==5 and not isinstance(value.value,(MuObject,MuArrayObject)):raise TypeError('Unsupported binding object')

def muBindingGet(value,key):
    muBindingObject(value);key=muPropertyKey(key)
    if value.kind==5:return muObjectGet(value,key)
    if value.kind==2:
        if muKeyEqual(key,muName('length')):return muKeyNumber(float(len(value.value.units)))
        for i,unit in enumerate(value.value.units):
            if muKeyEqual(key,muName(str(i))):return muKeyString(MuString([unit]))
    return muKeyUndefined()

def muBindingKeys(value):
    muBindingObject(value)
    if value.kind==5 and isinstance(value.value,MuObject):return muOwnKeys(value)
    if value.kind==2:return [muName(str(i)) for i in range(len(value.value.units))]
    if value.kind==5:return [muName(str(i)) for i in range(len(value.value.values))]
    return []

def muBindingRest(value,excluded):
    result=muObjectNew([])
    for key in muBindingKeys(value):
        if any(muKeyEqual(key,e) for e in excluded):continue
        if value.kind==5 and isinstance(value.value,MuObject):
            prop=muObjectOwn(value.value,key)
            if prop is None or not prop.enumerable:continue
        muObjectDefine(result,key,muBindingGet(value,key),0)
    return result

class MuBindingCursor:
    def __init__(self,iterator,read=None):self.iterator,self.read=iterator,read
    def Next(self,read=True):
        if self.read is not None:self.read[0]=read
        return self.iterator.Next()
    def Close(self):self.iterator.Close()

def muBindingIterator(value):
    if value.kind==2:
        units=value.value.units;values=[];i=0
        while i<len(units):
            count=2 if 0xD800<=units[i]<=0xDBFF and i+1<len(units) and 0xDC00<=units[i+1]<=0xDFFF else 1
            values.append(muKeyString(MuString(units[i:i+count])));i+=count
        return MuBindingCursor(muObjectIterator(muKeyReference(MuArrayObject(values))))
    if value.kind!=5 or not isinstance(value.value,MuObject):return MuBindingCursor(muObjectIterator(value))
    owner=muObjectCall(value,MuKey(7))
    if owner.kind==5 and isinstance(owner.value,(MuGeneralIterator,MuNumberIterator,MuBooleanIterator,MuKeyIterator)):return MuBindingCursor(muObjectIterator(owner))
    muDataObject(owner)
    method=muObjectGet(owner,muName('next'))
    if method.kind!=5 or not isinstance(method.value,MuMethod):raise TypeError('Iterator.next must be callable')
    read=[True]
    def next_value():
        step=muInvokeMethod(method,owner,[]);muDataObject(step)
        done=muTruthy(muObjectGet(step,muName('done')))
        return MuKeyStep(muObjectGet(step,muName('value')) if not done and read[0] else muKeyUndefined(),done)
    def close():
        method=muObjectGet(owner,muName('return'))
        if method.Nullish():return
        result=muInvokeMethod(method,owner,[])
        if result.kind!=5:raise TypeError('Iterator.return must return object')
    return MuBindingCursor(MuGeneralIterator(next_value,close),read)

def muBindParameter(scope,value,plan):
    kind=plan.kind
    if kind==0:muParameterSet(scope,plan.index,value);return
    if kind==1:muBindParameter(scope,plan.expression() if value.kind==4 else value,plan.children[0]);return
    if kind==2:
        muBindingObject(value);excluded=[]
        for child in plan.children:
            if child.kind==4:muBindParameter(scope,muBindingRest(value,excluded),child.children[0])
            else:
                key=muPropertyKey(child.expression());excluded.append(key)
                muBindParameter(scope,muBindingGet(value,key),child.children[0])
        return
    if kind==5:
        iterator=muBindingIterator(value)
        try:
            for child in plan.children:
                if child.kind==7:
                    values=[]
                    while True:
                        step=iterator.Next()
                        if step.Done:break
                        values.append(step.Value)
                    muBindParameter(scope,muKeyReference(MuArrayObject(values)),child.children[0])
                else:
                    step=iterator.Next(child.kind!=6)
                    if child.kind!=6:muBindParameter(scope,muKeyUndefined() if step.Done else step.Value,child)
        except BaseException:
            try:iterator.Close()
            except BaseException:pass
            raise
        iterator.Close();return
    raise TypeError('Invalid binding plan')

def muArgumentChunk(value,spread):
    if not spread:return [value]
    iterator=muBindingIterator(value);values=[]
    while True:
        step=iterator.Next()
        if step.Done:return values
        values.append(step.Value)
def muJoinArguments(chunks):return [v for chunk in chunks for v in chunk]

# Internal reference carriers; raw native entry adapters remain separate.
class MuNativeArrayBridge: pass

class MuNativeNumberArray(MuNativeArrayBridge):
    def __init__(self,values=None,boxed=None,source=None):self.values,self.boxed,self.source=values,boxed,source
    def Length(self):return self.source.Length() if self.source is not None else float(len(self.values if self.boxed is None else self.boxed.values))
    def GetKey(self,i):return self.source.GetKey(i) if self.source is not None else muKeyNumber(self.values[i]) if self.boxed is None else self.boxed.values[i]
    def SetKey(self,i,v):
        checked=muKeyToNumber(v)
        if self.source is not None:self.source.SetKey(i,v)
        elif self.boxed is None:self.values[i]=checked
        else:self.boxed.values[i]=v
        return v
    def Key(self):return self.source.Key() if self.source is not None else muKeyReference(self if self.boxed is None else self.boxed)
    def Snapshot(self):return [muKeyToNumber(self.GetKey(i)) for i in range(int(self.Length()))]
    def Raw(self):
        if self.source is not None:raise TypeError("Array view cannot be exported as a raw native array")
        if self.boxed is not None:raise TypeError("Boxed array view cannot be exported as a raw native array")
        return self.values
    def Copy(self):return muNativeNumberArray(self.Snapshot())
    def Concat(self,right):return muNativeNumberArray(self.Snapshot()+right.Snapshot())
def muNativeNumberArray(values):return MuNativeNumberArray(values)
def muKeyNumberArray(value):return value.Key()
def muKeyToNumberArray(value):
    if value.kind!=5:raise TypeError("Expected NumberArray")
    if isinstance(value.value,MuNativeNumberArray):return value.value
    if isinstance(value.value,MuNativeArrayBridge):return MuNativeNumberArray(source=value.value)
    if isinstance(value.value,MuArrayObject):return MuNativeNumberArray(boxed=value.value)
    raise TypeError("Expected NumberArray")
def MuKeyFromNumberArray(values):return muKeyNumberArray(muNativeNumberArray(values))

class MuNativeBooleanArray(MuNativeArrayBridge):
    def __init__(self,values=None,boxed=None,source=None):self.values,self.boxed,self.source=values,boxed,source
    def Length(self):return self.source.Length() if self.source is not None else float(len(self.values if self.boxed is None else self.boxed.values))
    def GetKey(self,i):return self.source.GetKey(i) if self.source is not None else muKeyBoolean(self.values[i]) if self.boxed is None else self.boxed.values[i]
    def SetKey(self,i,v):
        checked=muKeyToBoolean(v)
        if self.source is not None:self.source.SetKey(i,v)
        elif self.boxed is None:self.values[i]=checked
        else:self.boxed.values[i]=v
        return v
    def Key(self):return self.source.Key() if self.source is not None else muKeyReference(self if self.boxed is None else self.boxed)
    def Snapshot(self):return [muKeyToBoolean(self.GetKey(i)) for i in range(int(self.Length()))]
    def Raw(self):
        if self.source is not None:raise TypeError("Array view cannot be exported as a raw native array")
        if self.boxed is not None:raise TypeError("Boxed array view cannot be exported as a raw native array")
        return self.values
    def Copy(self):return muNativeBooleanArray(self.Snapshot())
    def Concat(self,right):return muNativeBooleanArray(self.Snapshot()+right.Snapshot())
def muNativeBooleanArray(values):return MuNativeBooleanArray(values)
def muKeyBooleanArray(value):return value.Key()
def muKeyToBooleanArray(value):
    if value.kind!=5:raise TypeError("Expected BooleanArray")
    if isinstance(value.value,MuNativeBooleanArray):return value.value
    if isinstance(value.value,MuNativeArrayBridge):return MuNativeBooleanArray(source=value.value)
    if isinstance(value.value,MuArrayObject):return MuNativeBooleanArray(boxed=value.value)
    raise TypeError("Expected BooleanArray")
def MuKeyFromBooleanArray(values):return muKeyBooleanArray(muNativeBooleanArray(values))

class MuNativeKeyArray(MuNativeArrayBridge):
    def __init__(self,values=None,boxed=None,source=None):self.values,self.boxed,self.source=values,boxed,source
    def Length(self):return self.source.Length() if self.source is not None else float(len(self.values if self.boxed is None else self.boxed.values))
    def GetKey(self,i):return self.source.GetKey(i) if self.source is not None else self.values[i] if self.boxed is None else self.boxed.values[i]
    def SetKey(self,i,v):
        checked=v
        if self.source is not None:self.source.SetKey(i,v)
        elif self.boxed is None:self.values[i]=checked
        else:self.boxed.values[i]=v
        return v
    def Key(self):return self.source.Key() if self.source is not None else muKeyReference(self if self.boxed is None else self.boxed)
    def Snapshot(self):return [self.GetKey(i) for i in range(int(self.Length()))]
    def Raw(self):
        if self.source is not None:raise TypeError("Array view cannot be exported as a raw native array")
        if self.boxed is not None:return self.boxed.values
        return self.values
    def Copy(self):return muNativeKeyArray(self.Snapshot())
    def Concat(self,right):return muNativeKeyArray(self.Snapshot()+right.Snapshot())
def muNativeKeyArray(values):return MuNativeKeyArray(values)
def muKeyKeyArray(value):return value.Key()
def muKeyToKeyArray(value):
    if value.kind!=5:raise TypeError("Expected KeyArray")
    if isinstance(value.value,MuNativeKeyArray):return value.value
    if isinstance(value.value,MuNativeArrayBridge):return MuNativeKeyArray(source=value.value)
    if isinstance(value.value,MuArrayObject):return MuNativeKeyArray(boxed=value.value)
    raise TypeError("Expected KeyArray")
def MuKeyFromKeyArray(values):return muKeyKeyArray(muNativeKeyArray(values))

class MuNativeNumberFunction0:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeNumberFunction0(invoke):return MuNativeNumberFunction0(invoke)
def muKeyNumberFunction0(value):return value.Key()
def muKeyToNumberFunction0(value):
    if value.kind!=5:raise TypeError("Expected NumberFunction0")
    if isinstance(value.value,MuNativeNumberFunction0):return value.value
    if muIsCallable(value):return MuNativeNumberFunction0(lambda : muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[])),value)
    raise TypeError("Expected NumberFunction0")
def MuKeyFromNumberFunction0(invoke):return muKeyNumberFunction0(muNativeNumberFunction0(invoke))

class MuNativeStringToString:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeStringToString(invoke):return MuNativeStringToString(invoke)
def muKeyStringToString(value):return value.Key()
def muKeyToStringToString(value):
    if value.kind!=5:raise TypeError("Expected StringToString")
    if isinstance(value.value,MuNativeStringToString):return value.value
    if muIsCallable(value):return MuNativeStringToString(lambda a0: muKeyToString(muInvokeMethod(value,muKeyUndefined(),[muKeyString(a0)])),value)
    raise TypeError("Expected StringToString")
def MuKeyFromStringToString(invoke):return muKeyStringToString(muNativeStringToString(invoke))

class MuNativeStringToNumber:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeStringToNumber(invoke):return MuNativeStringToNumber(invoke)
def muKeyStringToNumber(value):return value.Key()
def muKeyToStringToNumber(value):
    if value.kind!=5:raise TypeError("Expected StringToNumber")
    if isinstance(value.value,MuNativeStringToNumber):return value.value
    if muIsCallable(value):return MuNativeStringToNumber(lambda a0: muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[muKeyString(a0)])),value)
    raise TypeError("Expected StringToNumber")
def MuKeyFromStringToNumber(invoke):return muKeyStringToNumber(muNativeStringToNumber(invoke))

class MuNativeStringToBoolean:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeStringToBoolean(invoke):return MuNativeStringToBoolean(invoke)
def muKeyStringToBoolean(value):return value.Key()
def muKeyToStringToBoolean(value):
    if value.kind!=5:raise TypeError("Expected StringToBoolean")
    if isinstance(value.value,MuNativeStringToBoolean):return value.value
    if muIsCallable(value):return MuNativeStringToBoolean(lambda a0: muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[muKeyString(a0)])),value)
    raise TypeError("Expected StringToBoolean")
def MuKeyFromStringToBoolean(invoke):return muKeyStringToBoolean(muNativeStringToBoolean(invoke))

class MuNativeNumberToString:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeNumberToString(invoke):return MuNativeNumberToString(invoke)
def muKeyNumberToString(value):return value.Key()
def muKeyToNumberToString(value):
    if value.kind!=5:raise TypeError("Expected NumberToString")
    if isinstance(value.value,MuNativeNumberToString):return value.value
    if muIsCallable(value):return MuNativeNumberToString(lambda a0: muKeyToString(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0)])),value)
    raise TypeError("Expected NumberToString")
def MuKeyFromNumberToString(invoke):return muKeyNumberToString(muNativeNumberToString(invoke))

class MuNativeBooleanToString:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanToString(invoke):return MuNativeBooleanToString(invoke)
def muKeyBooleanToString(value):return value.Key()
def muKeyToBooleanToString(value):
    if value.kind!=5:raise TypeError("Expected BooleanToString")
    if isinstance(value.value,MuNativeBooleanToString):return value.value
    if muIsCallable(value):return MuNativeBooleanToString(lambda a0: muKeyToString(muInvokeMethod(value,muKeyUndefined(),[muKeyBoolean(a0)])),value)
    raise TypeError("Expected BooleanToString")
def MuKeyFromBooleanToString(invoke):return muKeyBooleanToString(muNativeBooleanToString(invoke))

class MuNativeBooleanToNumber:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanToNumber(invoke):return MuNativeBooleanToNumber(invoke)
def muKeyBooleanToNumber(value):return value.Key()
def muKeyToBooleanToNumber(value):
    if value.kind!=5:raise TypeError("Expected BooleanToNumber")
    if isinstance(value.value,MuNativeBooleanToNumber):return value.value
    if muIsCallable(value):return MuNativeBooleanToNumber(lambda a0: muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[muKeyBoolean(a0)])),value)
    raise TypeError("Expected BooleanToNumber")
def MuKeyFromBooleanToNumber(invoke):return muKeyBooleanToNumber(muNativeBooleanToNumber(invoke))

class MuNativeBooleanToBoolean:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanToBoolean(invoke):return MuNativeBooleanToBoolean(invoke)
def muKeyBooleanToBoolean(value):return value.Key()
def muKeyToBooleanToBoolean(value):
    if value.kind!=5:raise TypeError("Expected BooleanToBoolean")
    if isinstance(value.value,MuNativeBooleanToBoolean):return value.value
    if muIsCallable(value):return MuNativeBooleanToBoolean(lambda a0: muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[muKeyBoolean(a0)])),value)
    raise TypeError("Expected BooleanToBoolean")
def MuKeyFromBooleanToBoolean(invoke):return muKeyBooleanToBoolean(muNativeBooleanToBoolean(invoke))

class MuNativeNumberFunction:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeNumberFunction(invoke):return MuNativeNumberFunction(invoke)
def muKeyNumberFunction(value):return value.Key()
def muKeyToNumberFunction(value):
    if value.kind!=5:raise TypeError("Expected NumberFunction")
    if isinstance(value.value,MuNativeNumberFunction):return value.value
    if muIsCallable(value):return MuNativeNumberFunction(lambda a0: muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0)])),value)
    raise TypeError("Expected NumberFunction")
def MuKeyFromNumberFunction(invoke):return muKeyNumberFunction(muNativeNumberFunction(invoke))

class MuNativeNumberFunction2:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeNumberFunction2(invoke):return MuNativeNumberFunction2(invoke)
def muKeyNumberFunction2(value):return value.Key()
def muKeyToNumberFunction2(value):
    if value.kind!=5:raise TypeError("Expected NumberFunction2")
    if isinstance(value.value,MuNativeNumberFunction2):return value.value
    if muIsCallable(value):return MuNativeNumberFunction2(lambda a0,a1: muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0),muKeyNumber(a1)])),value)
    raise TypeError("Expected NumberFunction2")
def MuKeyFromNumberFunction2(invoke):return muKeyNumberFunction2(muNativeNumberFunction2(invoke))

class MuNativeNumberFunction3:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeNumberFunction3(invoke):return MuNativeNumberFunction3(invoke)
def muKeyNumberFunction3(value):return value.Key()
def muKeyToNumberFunction3(value):
    if value.kind!=5:raise TypeError("Expected NumberFunction3")
    if isinstance(value.value,MuNativeNumberFunction3):return value.value
    if muIsCallable(value):return MuNativeNumberFunction3(lambda a0,a1,a2: muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2)])),value)
    raise TypeError("Expected NumberFunction3")
def MuKeyFromNumberFunction3(invoke):return muKeyNumberFunction3(muNativeNumberFunction3(invoke))

class MuNativeBooleanFunction1:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanFunction1(invoke):return MuNativeBooleanFunction1(invoke)
def muKeyBooleanFunction1(value):return value.Key()
def muKeyToBooleanFunction1(value):
    if value.kind!=5:raise TypeError("Expected BooleanFunction1")
    if isinstance(value.value,MuNativeBooleanFunction1):return value.value
    if muIsCallable(value):return MuNativeBooleanFunction1(lambda a0: muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0)])),value)
    raise TypeError("Expected BooleanFunction1")
def MuKeyFromBooleanFunction1(invoke):return muKeyBooleanFunction1(muNativeBooleanFunction1(invoke))

class MuNativeBooleanFunction2:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanFunction2(invoke):return MuNativeBooleanFunction2(invoke)
def muKeyBooleanFunction2(value):return value.Key()
def muKeyToBooleanFunction2(value):
    if value.kind!=5:raise TypeError("Expected BooleanFunction2")
    if isinstance(value.value,MuNativeBooleanFunction2):return value.value
    if muIsCallable(value):return MuNativeBooleanFunction2(lambda a0,a1: muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0),muKeyNumber(a1)])),value)
    raise TypeError("Expected BooleanFunction2")
def MuKeyFromBooleanFunction2(invoke):return muKeyBooleanFunction2(muNativeBooleanFunction2(invoke))

class MuNativeBooleanFunction3:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanFunction3(invoke):return MuNativeBooleanFunction3(invoke)
def muKeyBooleanFunction3(value):return value.Key()
def muKeyToBooleanFunction3(value):
    if value.kind!=5:raise TypeError("Expected BooleanFunction3")
    if isinstance(value.value,MuNativeBooleanFunction3):return value.value
    if muIsCallable(value):return MuNativeBooleanFunction3(lambda a0,a1,a2: muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2)])),value)
    raise TypeError("Expected BooleanFunction3")
def MuKeyFromBooleanFunction3(invoke):return muKeyBooleanFunction3(muNativeBooleanFunction3(invoke))

class MuNativeBooleanFunction0:
    def __init__(self,invoke,owner=None):self.Invoke,self.owner=invoke,owner
    def Key(self):return muKeyReference(self) if self.owner is None else self.owner
    def Raw(self):return self.Invoke
def muNativeBooleanFunction0(invoke):return MuNativeBooleanFunction0(invoke)
def muKeyBooleanFunction0(value):return value.Key()
def muKeyToBooleanFunction0(value):
    if value.kind!=5:raise TypeError("Expected BooleanFunction0")
    if isinstance(value.value,MuNativeBooleanFunction0):return value.value
    if muIsCallable(value):return MuNativeBooleanFunction0(lambda : muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[])),value)
    raise TypeError("Expected BooleanFunction0")
def MuKeyFromBooleanFunction0(invoke):return muKeyBooleanFunction0(muNativeBooleanFunction0(invoke))

def muKeyToNumberMap(value):
    if value.kind!=5 or not isinstance(value.value,MuNumberMap):raise TypeError("Expected NumberMap")
    return value.value

def muKeyToNumberSet(value):
    if value.kind!=5 or not isinstance(value.value,MuNumberSet):raise TypeError("Expected NumberSet")
    return value.value

def muKeyToBooleanMap(value):
    if value.kind!=5 or not isinstance(value.value,MuBooleanMap):raise TypeError("Expected BooleanMap")
    return value.value

def muKeyToBooleanSet(value):
    if value.kind!=5 or not isinstance(value.value,MuBooleanSet):raise TypeError("Expected BooleanSet")
    return value.value

def muKeyToKeyValueMap(value):
    if value.kind!=5 or not isinstance(value.value,MuKeyValueMap):raise TypeError("Expected KeyValueMap")
    return value.value

def muKeyToKeyMap(value):
    if value.kind!=5 or not isinstance(value.value,MuKeyMap):raise TypeError("Expected KeyMap")
    return value.value

def muKeyToKeySet(value):
    if value.kind!=5 or not isinstance(value.value,MuKeySet):raise TypeError("Expected KeySet")
    return value.value

def muKeyToNumberIterator(value):
    if value.kind!=5 or not isinstance(value.value,MuNumberIterator):raise TypeError("Expected NumberIterator")
    return value.value

def muKeyToBooleanIterator(value):
    if value.kind!=5 or not isinstance(value.value,MuBooleanIterator):raise TypeError("Expected BooleanIterator")
    return value.value

def muKeyToKeyIterator(value):
    if value.kind!=5 or not isinstance(value.value,MuKeyIterator):raise TypeError("Expected KeyIterator")
    return value.value

def muKeyToGeneralIterator(value):
    if value.kind!=5 or not isinstance(value.value,MuGeneralIterator):raise TypeError("Expected GeneralIterator")
    return value.value

def muKeyToNumberStep(value):
    if value.kind!=5 or not isinstance(value.value,MuNumberStep):raise TypeError("Expected NumberStep")
    return value.value

def muKeyToBooleanStep(value):
    if value.kind!=5 or not isinstance(value.value,MuBooleanStep):raise TypeError("Expected BooleanStep")
    return value.value

def muKeyToKeyStep(value):
    if value.kind!=5 or not isinstance(value.value,MuKeyStep):raise TypeError("Expected KeyStep")
    return value.value

def muKeyToKeyObject(value):
    if value.kind!=5 or not isinstance(value.value,MuKeyObject):raise TypeError("Expected KeyObject")
    return value.value

muBeforeBridgeObjectGet=muObjectGet
muBeforeBridgeObjectSet=muObjectSet
muBeforeBridgeObjectIterator=muObjectIterator
muBeforeBridgeBindingObject=muBindingObject
muBeforeBridgeBindingKeys=muBindingKeys
muBeforeBridgeApiArray=muApiArray
def muBridgeArrayIndex(value,key):
    key=muPropertyKey(key)
    for i in range(int(value.Length())):
        if muKeyEqual(key,muName(str(i))):return i
    return -1
def muObjectGet(obj,key):
    if obj.kind==5 and isinstance(obj.value,MuNativeArrayBridge):
        if muKeyEqual(muPropertyKey(key),muName('length')):return muKeyNumber(obj.value.Length())
        index=muBridgeArrayIndex(obj.value,key)
        return muKeyUndefined() if index<0 else obj.value.GetKey(index)
    return muBeforeBridgeObjectGet(obj,key)
def muObjectSet(obj,key,value):
    if obj.kind==5 and isinstance(obj.value,MuNativeArrayBridge):
        index=muBridgeArrayIndex(obj.value,key)
        if index<0:raise TypeError('Only existing dense array elements can be assigned')
        return obj.value.SetKey(index,value)
    return muBeforeBridgeObjectSet(obj,key,value)
def muBridgeArrayIterator(value):
    owner=[value];index=[0]
    def next_value():
        if index[0]>=owner[0].Length():return MuKeyStep()
        result=owner[0].GetKey(index[0]);index[0]+=1
        return MuKeyStep(result,False)
    return MuGeneralIterator(next_value,lambda:owner.__setitem__(0,None))
def muObjectIterator(obj):
    if obj.kind==5 and isinstance(obj.value,MuNativeArrayBridge):return muBridgeArrayIterator(obj.value)
    return muBeforeBridgeObjectIterator(obj)
def muBindingObject(value):
    if value.kind==5 and isinstance(value.value,MuNativeArrayBridge):return
    return muBeforeBridgeBindingObject(value)
def muBindingKeys(value):
    if value.kind==5 and isinstance(value.value,MuNativeArrayBridge):return [muName(str(i)) for i in range(int(value.value.Length()))]
    return muBeforeBridgeBindingKeys(value)
def muApiArray(value):
    if value.kind==5 and isinstance(value.value,MuNativeArrayBridge):return [value.value.GetKey(i) for i in range(int(value.value.Length()))]
    return muBeforeBridgeApiArray(value)

muBeforeNativeInvoke=muInvokeMethod
def muIsCallable(value):return value.kind==5 and isinstance(value.value,(MuMethod,MuNativeNumberFunction0,MuNativeNumberFunction,MuNativeNumberFunction2,MuNativeNumberFunction3,MuNativeStringToString,MuNativeStringToNumber,MuNativeStringToBoolean,MuNativeNumberToString,MuNativeBooleanToString,MuNativeBooleanToNumber,MuNativeBooleanToBoolean,MuNativeBooleanFunction0,MuNativeBooleanFunction1,MuNativeBooleanFunction2,MuNativeBooleanFunction3))
def muInvokeMethod(method,receiver,args):
    if method.kind==5 and isinstance(method.value,MuNativeNumberFunction0):return muKeyNumber(method.value.Invoke())
    if method.kind==5 and isinstance(method.value,MuNativeStringToString):return muKeyString(method.value.Invoke(muKeyToString(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeStringToNumber):return muKeyNumber(method.value.Invoke(muKeyToString(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeStringToBoolean):return muKeyBoolean(method.value.Invoke(muKeyToString(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeNumberToString):return muKeyString(method.value.Invoke(muKeyToNumber(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanToString):return muKeyString(method.value.Invoke(muKeyToBoolean(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanToNumber):return muKeyNumber(method.value.Invoke(muKeyToBoolean(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanToBoolean):return muKeyBoolean(method.value.Invoke(muKeyToBoolean(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeNumberFunction):return muKeyNumber(method.value.Invoke(muKeyToNumber(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeNumberFunction2):return muKeyNumber(method.value.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
    if method.kind==5 and isinstance(method.value,MuNativeNumberFunction3):return muKeyNumber(method.value.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanFunction1):return muKeyBoolean(method.value.Invoke(muKeyToNumber(muArgument(args,0))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanFunction2):return muKeyBoolean(method.value.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanFunction3):return muKeyBoolean(method.value.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
    if method.kind==5 and isinstance(method.value,MuNativeBooleanFunction0):return muKeyBoolean(method.value.Invoke())
    return muBeforeNativeInvoke(method,receiver,args)
