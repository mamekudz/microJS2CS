package generated

import "math"

type MuString struct {units string}
func (s MuString) Length() float64 {return float64(len(s.units)/2)}
func muString(units []uint16) MuString {b:=make([]byte,0,len(units)*2);for _,u:=range units{b=append(b,byte(u>>8),byte(u))};return MuString{string(b)}}
func MuStringFromUnits(units []uint16) MuString {return muString(units)}
func MuStringFromText(text string) MuString {u:=[]uint16{};for _,r:=range text{if r<=0xffff{u=append(u,uint16(r))}else{r-=0x10000;u=append(u,uint16(0xd800+(r>>10)),uint16(0xdc00+(r&1023)))}};return muString(u)}
type MuKeyObject struct {marker byte}
func NewMuKeyObject() *MuKeyObject {return &MuKeyObject{1}}
type MuKey struct {kind uint8;number float64;boolean bool;text MuString;reference any}
func (k MuKey) Nullish() bool {return k.kind==3||k.kind==4}
func muKeyNumber(v float64) MuKey {return MuKey{kind:0,number:v}}
func muKeyBoolean(v bool) MuKey {return MuKey{kind:1,boolean:v}}
func muKeyString(v MuString) MuKey {return MuKey{kind:2,text:v}}
func muKeyNull() MuKey {return MuKey{kind:3}}
func muKeyUndefined() MuKey {return MuKey{kind:4}}
func muKeyReference(v any) MuKey {return MuKey{kind:5,reference:v}}
func MuKeyFromNumber(v float64) MuKey {return muKeyNumber(v)}
func MuKeyFromBoolean(v bool) MuKey {return muKeyBoolean(v)}
func MuKeyFromString(v MuString) MuKey {return muKeyString(v)}
func MuKeyNull() MuKey {return muKeyNull()}
func MuKeyUndefined() MuKey {return muKeyUndefined()}
func MuKeyFromObject(v any) MuKey {switch x:=v.(type){case *MuKeyObject:if x!=nil{return muKeyReference(x)};case *MuObject:if x!=nil{return muKeyReference(x)};case *MuArrayObject:if x!=nil{return muKeyReference(x)}};panic("Expected data object") }
func muKeyEqual(a,b MuKey) bool {if a.kind!=b.kind{return false};switch a.kind{case 0:return a.number==b.number||math.IsNaN(a.number)&&math.IsNaN(b.number);case 1:return a.boolean==b.boolean;case 2:return a.text==b.text;case 5:return a.reference==b.reference;default:return true}}
func muKeyStrict(a,b MuKey) bool {if a.kind==0&&b.kind==0{return a.number==b.number};return muKeyEqual(a,b)}
type muKeyEntry struct {key MuKey;value float64;serial uint64}
type MuKeyMap struct {entries []muKeyEntry;serial uint64}
func NewMuKeyMap() *MuKeyMap {return &MuKeyMap{}}
func (m *MuKeyMap) index(k MuKey) int {for i,e:=range m.entries{if muKeyEqual(e.key,k){return i}};return -1}
func (m *MuKeyMap) Set(k MuKey,v float64) *MuKeyMap {if k.kind==0&&k.number==0{k.number=0};i:=m.index(k);if i<0{if m.serial==^uint64(0){panic("iterator sequence exhausted")};m.entries=append(m.entries,muKeyEntry{k,v,m.serial});m.serial++}else{m.entries[i].value=v};return m}
func (m *MuKeyMap) Has(k MuKey) bool {return m.index(k)>=0}
func (m *MuKeyMap) Get(k MuKey) float64 {i:=m.index(k);if i<0{panic("missing map key")};return m.entries[i].value}
func (m *MuKeyMap) Delete(k MuKey) bool {i:=m.index(k);if i<0{return false};copy(m.entries[i:],m.entries[i+1:]);m.entries[len(m.entries)-1]=muKeyEntry{};m.entries=m.entries[:len(m.entries)-1];return true}
func (m *MuKeyMap) Clear(){m.entries=nil}
func (m *MuKeyMap) Size() float64 {return float64(len(m.entries))}
func (m *MuKeyMap) KeyIterator() *MuKeyIterator {return &MuKeyIterator{owner:m}}
func (m *MuKeyMap) ValueIterator() *MuNumberIterator {return &MuNumberIterator{keyOwner:m,values:true}}
type muKeyValueEntry struct {key MuKey;value MuKey;serial uint64}
type MuKeyValueMap struct {entries []muKeyValueEntry;serial uint64}
func NewMuKeyValueMap() *MuKeyValueMap {return &MuKeyValueMap{}}
func (m *MuKeyValueMap) index(k MuKey) int {for i,e:=range m.entries{if muKeyEqual(e.key,k){return i}};return -1}
func (m *MuKeyValueMap) Set(k MuKey,v MuKey) *MuKeyValueMap {if k.kind==0&&k.number==0{k.number=0};i:=m.index(k);if i<0{if m.serial==^uint64(0){panic("iterator sequence exhausted")};m.entries=append(m.entries,muKeyValueEntry{k,v,m.serial});m.serial++}else{m.entries[i].value=v};return m}
func (m *MuKeyValueMap) Has(k MuKey) bool {return m.index(k)>=0}
func (m *MuKeyValueMap) Get(k MuKey) MuKey {i:=m.index(k);if i<0{panic("missing map key")};return m.entries[i].value}
func (m *MuKeyValueMap) Delete(k MuKey) bool {i:=m.index(k);if i<0{return false};copy(m.entries[i:],m.entries[i+1:]);m.entries[len(m.entries)-1]=muKeyValueEntry{};m.entries=m.entries[:len(m.entries)-1];return true}
func (m *MuKeyValueMap) Clear(){m.entries=nil}
func (m *MuKeyValueMap) Size() float64 {return float64(len(m.entries))}
func (m *MuKeyValueMap) KeyIterator() *MuKeyIterator {return &MuKeyIterator{boxed:m}}
func (m *MuKeyValueMap) ValueIterator() *MuKeyIterator {return &MuKeyIterator{boxed:m,values:true}}
func (m *MuKeyValueMap) Lookup(k MuKey) MuKey {i:=m.index(k);if i<0{return muKeyUndefined()};return m.entries[i].value}
type MuKeyStep struct {Value MuKey;Done bool}
type MuKeyIterator struct {boxed *MuKeyValueMap;values bool;owner *MuKeyMap;cursor uint64;done bool;keepAlive any}
func (it *MuKeyIterator) KeepAlive(owner any) *MuKeyIterator {it.keepAlive=owner;return it}
func (it *MuKeyIterator) Next() *MuKeyStep {
    if !it.done && it.boxed != nil {
        for _,e:=range it.boxed.entries {
            if e.serial>=it.cursor {
                it.cursor=e.serial+1
                if it.values {return &MuKeyStep{Value:e.value}}
                return &MuKeyStep{Value:e.key}
            }
        }
    } else if !it.done {
        for _,e:=range it.owner.entries {
            if e.serial>=it.cursor {it.cursor=e.serial+1;return &MuKeyStep{Value:e.key}}
        }
    }
    it.done=true;it.owner=nil;it.boxed=nil;it.keepAlive=nil
    return &MuKeyStep{Value:muKeyUndefined(),Done:true}
}
func (it *MuKeyIterator) Remaining() []MuKey {r:=[]MuKey{};for{s:=it.Next();if s.Done{return r};r=append(r,s.Value)}}
type MuKeySet struct {data *MuKeyMap}
func NewMuKeySet(values []MuKey) *MuKeySet {s:=&MuKeySet{NewMuKeyMap()};for _,v:=range values{s.Add(v)};return s}
func (s *MuKeySet) Add(v MuKey) *MuKeySet{s.data.Set(v,0);return s}
func (s *MuKeySet) Has(v MuKey) bool{return s.data.Has(v)}
func (s *MuKeySet) Delete(v MuKey) bool{return s.data.Delete(v)}
func (s *MuKeySet) Clear(){s.data.Clear()}
func (s *MuKeySet) Size() float64{return s.data.Size()}
func (s *MuKeySet) KeyIterator() *MuKeyIterator{return s.data.KeyIterator().KeepAlive(s)}
func (s *MuKeySet) ValueIterator() *MuKeyIterator{return s.KeyIterator()}

type muNumberEntry struct { key, value float64; serial uint64 }
type MuNumberMap struct { entries []muNumberEntry; serial uint64 }
func NewMuNumberMap() *MuNumberMap { return &MuNumberMap{} }
func (m *MuNumberMap) index(key float64) int { for i,e:=range m.entries { if e.key==key || math.IsNaN(e.key)&&math.IsNaN(key) { return i } }; return -1 }
func (m *MuNumberMap) Set(key,value float64) *MuNumberMap { if key==0 { key=0 }; i:=m.index(key); if i<0 {if m.serial==^uint64(0){panic("iterator sequence exhausted")};m.entries=append(m.entries,muNumberEntry{key,value,m.serial});m.serial++} else {m.entries[i].value=value}; return m }
func (m *MuNumberMap) Has(key float64) bool { return m.index(key)>=0 }
func (m *MuNumberMap) Get(key float64) float64 { i:=m.index(key); if i<0 {panic("missing numeric map key")};return m.entries[i].value }
func (m *MuNumberMap) Delete(key float64) bool { i:=m.index(key);if i<0{return false};m.entries=append(m.entries[:i],m.entries[i+1:]...);return true }
func (m *MuNumberMap) Clear() { m.entries=nil }
func (m *MuNumberMap) Size() float64 { return float64(len(m.entries)) }
func (m *MuNumberMap) Keys() []float64 { r:=make([]float64,len(m.entries));for i,e:=range m.entries{r[i]=e.key};return r }
func (m *MuNumberMap) Values() []float64 { r:=make([]float64,len(m.entries));for i,e:=range m.entries{r[i]=e.value};return r }
func (m *MuNumberMap) KeyIterator() *MuNumberIterator { return &MuNumberIterator{owner:m} }
func (m *MuNumberMap) ValueIterator() *MuNumberIterator { return &MuNumberIterator{owner:m,values:true} }
type MuNumberStep struct { Value float64; Done bool }
type MuNumberIterator struct { owner *MuNumberMap; values bool; cursor uint64; done bool; keepAlive any; keyOwner *MuKeyMap }
func (it *MuNumberIterator) KeepAlive(owner any) *MuNumberIterator {it.keepAlive=owner;return it}
func (it *MuNumberIterator) Next() *MuNumberStep { if !it.done {if it.owner!=nil{for _,e:=range it.owner.entries{if e.serial>=it.cursor {it.cursor=e.serial+1;v:=e.key;if it.values{v=e.value};return &MuNumberStep{Value:v}}}};if it.keyOwner!=nil{for _,e:=range it.keyOwner.entries{if e.serial>=it.cursor{it.cursor=e.serial+1;return &MuNumberStep{Value:e.value}}}}};it.done=true;it.owner=nil;it.keyOwner=nil;it.keepAlive=nil;return &MuNumberStep{Done:true} }
func (it *MuNumberIterator) Remaining() []float64 { r:=[]float64{};for {s:=it.Next();if s.Done{return r};r=append(r,s.Value)} }
type MuNumberSet struct { data *MuNumberMap }
func NewMuNumberSet(values []float64) *MuNumberSet { s:=&MuNumberSet{NewMuNumberMap()};for _,v:=range values{s.Add(v)};return s }
func (s *MuNumberSet) Add(v float64) *MuNumberSet {s.data.Set(v,v);return s}
func (s *MuNumberSet) Has(v float64) bool {return s.data.Has(v)}
func (s *MuNumberSet) Delete(v float64) bool {return s.data.Delete(v)}
func (s *MuNumberSet) Clear() {s.data.Clear()}
func (s *MuNumberSet) Size() float64 {return s.data.Size()}
func (s *MuNumberSet) Keys() []float64 {return s.data.Keys()}
func (s *MuNumberSet) Values() []float64 {return s.data.Keys()}
func (s *MuNumberSet) KeyIterator() *MuNumberIterator {return s.data.KeyIterator().KeepAlive(s)}
func (s *MuNumberSet) ValueIterator() *MuNumberIterator {return s.KeyIterator()}
type MuBooleanStep struct {Value bool;Done bool}
type MuBooleanIterator struct {source *MuNumberIterator}
func (it *MuBooleanIterator) KeepAlive(owner any) *MuBooleanIterator {it.source.KeepAlive(owner);return it}
func (it *MuBooleanIterator) Next() *MuBooleanStep {s:=it.source.Next();return &MuBooleanStep{s.Value==1,s.Done}}
func (it *MuBooleanIterator) Remaining() []bool {v:=it.source.Remaining();r:=make([]bool,len(v));for i,x:=range v{r[i]=x==1};return r}
type MuBooleanMap struct {data *MuNumberMap}
func muBooleanKey(v bool) float64 {if v{return 1};return 0}
func NewMuBooleanMap() *MuBooleanMap {return &MuBooleanMap{NewMuNumberMap()}}
func (m *MuBooleanMap) Set(k bool,v float64) *MuBooleanMap {m.data.Set(muBooleanKey(k),v);return m}
func (m *MuBooleanMap) Has(k bool) bool {return m.data.Has(muBooleanKey(k))}
func (m *MuBooleanMap) Get(k bool) float64 {return m.data.Get(muBooleanKey(k))}
func (m *MuBooleanMap) Delete(k bool) bool {return m.data.Delete(muBooleanKey(k))}
func (m *MuBooleanMap) Clear() {m.data.Clear()}
func (m *MuBooleanMap) Size() float64 {return m.data.Size()}
func (m *MuBooleanMap) Keys() []bool {v:=m.data.Keys();r:=make([]bool,len(v));for i,x:=range v{r[i]=x==1};return r}
func (m *MuBooleanMap) Values() []float64 {return m.data.Values()}
func (m *MuBooleanMap) KeyIterator() *MuBooleanIterator {return &MuBooleanIterator{m.data.KeyIterator().KeepAlive(m)}}
func (m *MuBooleanMap) ValueIterator() *MuNumberIterator {return m.data.ValueIterator().KeepAlive(m)}
type MuBooleanSet struct {data *MuBooleanMap}
func NewMuBooleanSet(values []bool) *MuBooleanSet {s:=&MuBooleanSet{NewMuBooleanMap()};for _,v:=range values{s.Add(v)};return s}
func (s *MuBooleanSet) Add(v bool) *MuBooleanSet {s.data.Set(v,0);return s}
func (s *MuBooleanSet) Has(v bool) bool {return s.data.Has(v)}
func (s *MuBooleanSet) Delete(v bool) bool {return s.data.Delete(v)}
func (s *MuBooleanSet) Clear() {s.data.Clear()}
func (s *MuBooleanSet) Size() float64 {return s.data.Size()}
func (s *MuBooleanSet) Keys() []bool {return s.data.Keys()}
func (s *MuBooleanSet) Values() []bool {return s.data.Keys()}
func (s *MuBooleanSet) KeyIterator() *MuBooleanIterator {return s.data.KeyIterator().KeepAlive(s)}
func (s *MuBooleanSet) ValueIterator() *MuBooleanIterator {return s.KeyIterator()}

type MuObject struct {fields []*muObjectField;prototype *MuObject;extensible bool;initialized bool}
type muObjectField struct {key,value,getter,setter MuKey;accessor bool;writable,enumerable,configurable bool}
var muObjectPrototype=muKeyReference(&MuObject{})
type MuArrayObject struct {values []MuKey}
type MuMethod struct {Call func(MuKey) MuKey;Invoke func(MuKey,[]MuKey)MuKey;Home *MuKey}
func muMethodWithArguments(invoke func(MuKey,[]MuKey)MuKey)*MuMethod{return &MuMethod{Call:func(receiver MuKey)MuKey{return invoke(receiver,nil)},Invoke:invoke}}
func muArgument(args []MuKey,index int)MuKey{if index<len(args){return args[index]};return muKeyUndefined()}
func muBeforeNativeInvoke(method,receiver MuKey,args []MuKey)MuKey {call,ok:=method.reference.(*MuMethod);if method.kind!=5||!ok{panic("Expected method")};if call.Invoke!=nil{return call.Invoke(receiver,args)};return call.Call(receiver)}
func muKeyToNumber(k MuKey) float64 {if k.kind!=0{panic("Expected numeric value")};return k.number}
func muKeyToBoolean(k MuKey) bool {if k.kind!=1{panic("Expected boolean value")};return k.boolean}
func muKeyToString(k MuKey) MuString {if k.kind!=2{panic("Expected string value")};return k.text}
func muTruthy(k MuKey) bool {switch k.kind{case 0:return k.number!=0&&!math.IsNaN(k.number);case 1:return k.boolean;case 2:return k.text.Length()!=0;case 3,4:return false};return true}
func muName(s string) MuKey{return muKeyString(MuStringFromText(s))}
func muPropertyKey(k MuKey) MuKey {if k.kind==2||k.kind==7{return k};if k.kind==0&&k.number>=0&&k.number<1e9&&k.number==math.Trunc(k.number){n:=int64(k.number);text:="";if n==0{text="0"};for n>0{text=string(rune('0'+n%10))+text;n/=10};return muName(text)};panic("Unsupported property key")}
func muDataObject(obj MuKey)*MuObject{data,ok:=obj.reference.(*MuObject);if obj.kind!=5||!ok{panic("Expected data object")};return data}
func muObjectOwn(data *MuObject,key MuKey)*muObjectField{for _,p:=range data.fields{if muKeyEqual(p.key,key){return p}};return nil}
func muObjectFind(data *MuObject,key MuKey)*muObjectField{for data!=nil{if p:=muObjectOwn(data,key);p!=nil{return p};data=data.prototype};return nil}
func muGetPrototypeOf(obj MuKey)MuKey{p:=muDataObject(obj).prototype;if p==nil{return muKeyNull()};return muKeyReference(p)}
func muLegacySetPrototypeOf(obj,proto MuKey)MuKey{data:=muDataObject(obj);var parent *MuObject;if proto.kind!=3{parent=muDataObject(proto)};if data==muObjectPrototype.reference.(*MuObject)&&parent!=nil{panic("Immutable Object.prototype")};for c:=parent;c!=nil;c=c.prototype{if c==data{panic("Cyclic prototype")}};data.prototype=parent;return obj}
func muObjectCreate(proto MuKey)MuKey{return muSetPrototypeOf(muKeyReference(&MuObject{}),proto)}
func muObjectHasOwn(obj,key MuKey)bool{return muObjectOwn(muDataObject(obj),muPropertyKey(key))!=nil}
func muObjectDefine(obj,key,value MuKey,mode int){if mode==3{if value.kind==3||value.kind==5{muSetPrototypeOf(obj,value)};return};data:=muDataObject(obj);key=muPropertyKey(key);prop:=muObjectOwn(data,key);if mode==0||prop==nil||!prop.accessor{fresh:=&muObjectField{key:key,value:muKeyUndefined(),getter:muKeyUndefined(),setter:muKeyUndefined(),writable:true,enumerable:true,configurable:true};found:=false;for i,p:=range data.fields{if p==prop{data.fields[i]=fresh;found=true;break}};if !found{data.fields=append(data.fields,fresh)};prop=fresh};if mode==0{prop.value=value;return};if _,ok:=value.reference.(*MuMethod);value.kind!=5||!ok{panic("Expected accessor")};prop.accessor=true;if mode==1{prop.getter=value}else{prop.setter=value}}
func muObjectBuild(defs []MuKey)MuKey{obj:=muObjectCreate(muObjectPrototype);for i:=0;i<len(defs);i+=3{mode:=int(muKeyToNumber(defs[i]));value:=defs[i+2];if mode>=4{method:=value.reference.(*MuMethod);if method.Home==nil{h:=obj;method.Home=&h};mode-=4};muObjectDefine(obj,defs[i+1],value,mode)};return obj}
func muLegacyObjectGet(obj,key MuKey)MuKey{if obj.kind!=5{panic("Expected object")};key=muPropertyKey(key);if data,ok:=obj.reference.(*MuArrayObject);ok{if muKeyEqual(key,muName("length")){return muKeyNumber(float64(len(data.values)))};for i,v:=range data.values{if muKeyEqual(key,muPropertyKey(muKeyNumber(float64(i)))){return v}};return muKeyUndefined()};prop:=muObjectFind(muDataObject(obj),key);if prop==nil{return muKeyUndefined()};if !prop.accessor{return prop.value};if prop.getter.Nullish(){return muKeyUndefined()};return muInvokeMethod(prop.getter,obj,nil)}
func muLegacyObjectSet(obj,key,value MuKey)MuKey{if obj.kind!=5{panic("Expected object")};key=muPropertyKey(key);if data,ok:=obj.reference.(*MuArrayObject);ok{for i:=range data.values{if muKeyEqual(key,muPropertyKey(muKeyNumber(float64(i)))){data.values[i]=value;return value}};panic("Only existing dense array elements can be assigned")};prop:=muObjectFind(muDataObject(obj),key);if prop!=nil&&prop.accessor{if prop.setter.Nullish(){panic("Property has no setter")};muInvokeMethod(prop.setter,obj,[]MuKey{value});return value};muObjectDefine(obj,key,value,0);return value}
func muObjectNew(pairs []MuKey)MuKey{obj:=muObjectCreate(muObjectPrototype);for i:=0;i<len(pairs);i+=2{muObjectDefine(obj,pairs[i],pairs[i+1],0)};return obj}
func muObjectResolve(obj,key MuKey)MuKey{if _,data:=obj.reference.(*MuObject);obj.kind==5&&!data{if key.kind==7{return muKeyReference(&MuMethod{Call:func(receiver MuKey)MuKey{return muKeyReference(muObjectIterator(receiver))}})};if muNativeIterator(obj.reference)&&muKeyEqual(key,muName("next")){return muKeyReference(&MuMethod{Call:func(receiver MuKey)MuKey{step:=muObjectIterator(receiver).Next();return muObjectNew([]MuKey{muName("value"),step.Value,muName("done"),muKeyBoolean(step.Done)})}})}};return muObjectGet(obj,key)}
func muObjectCall(obj,key MuKey)MuKey{return muInvokeMethod(muObjectResolve(obj,key),obj,nil)}
func muObjectUpdate(obj,key MuKey,op int,rhs func()MuKey)MuKey{old:=muKeyToNumber(muObjectGet(obj,key));right:=muKeyToNumber(rhs());result:=old;switch op{case 1,5:result+=right;case 2,6:result-=right;case 3:result*=right;case 4:result=muDiv(old,right)};value:=muKeyNumber(result);muObjectSet(obj,key,value);if op>=5{return muKeyNumber(old)};return value}
type MuGeneralIterator struct {next func()*MuKeyStep;close func();active bool;keepAlive any}
func(it *MuGeneralIterator)KeepAlive(owner any)*MuGeneralIterator{it.keepAlive=owner;return it}
func newMuGeneralIterator(next func()*MuKeyStep,close func())*MuGeneralIterator{return &MuGeneralIterator{next:next,close:close,active:true}}
func(it *MuGeneralIterator)Next()*MuKeyStep{defer func(){if p:=recover();p!=nil{it.active=false;it.next=nil;it.close=nil;it.keepAlive=nil;panic(p)}}();if !it.active{return &MuKeyStep{Value:muKeyUndefined(),Done:true}};s:=it.next();if s.Done{it.active=false;it.next=nil;it.close=nil;it.keepAlive=nil};return s}
func(it *MuGeneralIterator)Close(){if it.active&&it.close!=nil{close:=it.close;it.active=false;it.next=nil;it.close=nil;it.keepAlive=nil;if close!=nil{close()}}}
func(it *MuGeneralIterator)Remaining()[]MuKey{r:=[]MuKey{};for{s:=it.Next();if s.Done{return r};r=append(r,s.Value)}}
func muIteratorClose(it any){if g,ok:=it.(*MuGeneralIterator);ok{g.Close()}}
func muIteratorGuard(it any)func(){return func(){if p:=recover();p!=nil{func(){defer func(){_ = recover()}();muIteratorClose(it)}();panic(p)};muIteratorClose(it)}}
func muBeforeBridgeObjectIterator(obj MuKey)*MuGeneralIterator {if data,ok:=obj.reference.(*MuArrayObject);obj.kind==5&&ok{return muArrayIteratorKeyArray(data.values).KeepAlive(obj)};switch data:=obj.reference.(type){case *MuGeneralIterator:return data;case *MuNumberMap:return muEntriesNumberMap(data);case *MuBooleanMap:return muEntriesBooleanMap(data);case *MuKeyMap:return muEntriesKeyMap(data);case *MuKeyValueMap:return muEntriesKeyValueMap(data);case *MuNumberSet:return muBoxNumberIterator(data.KeyIterator());case *MuBooleanSet:return muBoxBooleanIterator(data.KeyIterator());case *MuKeySet:return muBoxKeyIterator(data.KeyIterator());case *MuNumberIterator:return muBoxNumberIterator(data);case *MuBooleanIterator:return muBoxBooleanIterator(data);case *MuKeyIterator:return muBoxKeyIterator(data)};iterator:=muObjectCall(obj,MuKey{kind:7});switch iterator.reference.(type){case *MuGeneralIterator,*MuNumberIterator,*MuBooleanIterator,*MuKeyIterator:return muObjectIterator(iterator)};if _,ok:=iterator.reference.(*MuObject);iterator.kind!=5||!ok{panic("Iterator must be object")};method:=muObjectGet(iterator,muName("next"));next,ok:=method.reference.(*MuMethod);if method.kind!=5||!ok{panic("Iterator.next must be callable")};return newMuGeneralIterator(func()*MuKeyStep{step:=next.Call(iterator);if _,ok:=step.reference.(*MuObject);step.kind!=5||!ok{panic("Iterator result must be object")};done:=muTruthy(muObjectGet(step,muName("done")));value:=muKeyUndefined();if !done{value=muObjectGet(step,muName("value"))};return &MuKeyStep{value,done}},func(){ret:=muObjectGet(iterator,muName("return"));if ret.Nullish(){return};call,ok:=ret.reference.(*MuMethod);if ret.kind!=5||!ok{panic("Iterator.return must be callable")};result:=call.Call(iterator);if result.kind!=5{panic("Iterator.return must return object")}})}
func muEntryIterator(next func()*MuKeyStep,value func(MuKey)MuKey)*MuGeneralIterator{return newMuGeneralIterator(func()*MuKeyStep{s:=next();if s.Done{return s};return &MuKeyStep{muKeyReference(&MuArrayObject{[]MuKey{s.Value,value(s.Value)}}),false}},nil)}
func muEntriesNumberMap(owner *MuNumberMap)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyNumber(s.Value),s.Done}},func(k MuKey)MuKey{return muKeyNumber(owner.Get(muKeyToNumber(k)))})}
func muEntriesBooleanMap(owner *MuBooleanMap)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyBoolean(s.Value),s.Done}},func(k MuKey)MuKey{return muKeyNumber(owner.Get(muKeyToBoolean(k)))})}
func muEntriesKeyValueMap(owner *MuKeyValueMap)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(it.Next,owner.Get)}
func muEntriesKeyMap(owner *MuKeyMap)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(it.Next,func(k MuKey)MuKey{return muKeyNumber(owner.Get(k))})}
func muEntriesNumberSet(owner *MuNumberSet)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyNumber(s.Value),s.Done}},func(k MuKey)MuKey{return k})}
func muEntriesBooleanSet(owner *MuBooleanSet)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyBoolean(s.Value),s.Done}},func(k MuKey)MuKey{return k})}
func muEntriesKeySet(owner *MuKeySet)*MuGeneralIterator{it:=owner.KeyIterator();return muEntryIterator(it.Next,func(k MuKey)MuKey{return k})}

func muInfinity() float64 { return math.Inf(1) }
// Force Number64 runtime arithmetic rather than Go's arbitrary-precision constants.
func muNumber(x float64) float64 { return x }
func muDiv(a, b float64) float64 { return a / b }
func muSqrt(x float64) float64 { return math.Sqrt(x) }
func muFloor(x float64) float64 { return math.Floor(x) }
func muCeil(x float64) float64 { return math.Ceil(x) }
func muTrunc(x float64) float64 { return math.Trunc(x) }
func muAbs(x float64) float64 { return math.Abs(x) }
func muSign(x float64) float64 {
    if x == 0 || math.IsNaN(x) { return x }
    return math.Copysign(1, x)
}
func muRound(x float64) float64 {
    if x == 0 || math.IsNaN(x) || math.IsInf(x, 0) { return x }
    if x >= -0.5 && x < 0 { return math.Copysign(0, -1) }
    base := math.Floor(x)
    if x - base >= 0.5 { return base + 1 }
    return base
}
func muMin(values ...float64) float64 {
    result := math.Inf(1)
    for _, x := range values { if math.IsNaN(x) { return x }; result = math.Min(result, x) }
    return result
}
func muMax(values ...float64) float64 {
    result := math.Inf(-1)
    for _, x := range values { if math.IsNaN(x) { return x }; result = math.Max(result, x) }
    return result
}

func muPairAt(obj,key MuKey) MuKey {if _,ok:=obj.reference.(*MuArrayObject);obj.kind!=5||!ok{panic("Pair destructuring requires an array value")};return muObjectGet(obj,key)}

func MuObjectFromEntries(pairs []MuKey) MuKey {return muObjectNew(pairs)}
func MuArrayFromValues(values []MuKey) MuKey {return muKeyReference(&MuArrayObject{values:append([]MuKey{},values...)})}

func muArrayIteratorNumberArray(v []float64)*MuGeneralIterator {index:=0;return newMuGeneralIterator(func()*MuKeyStep{if index>=len(v){return &MuKeyStep{Value:muKeyUndefined(),Done:true}};value:=v[index];index++;return &MuKeyStep{Value:muKeyNumber(value)}},nil)}
func muArrayIteratorBooleanArray(v []bool)*MuGeneralIterator {index:=0;return newMuGeneralIterator(func()*MuKeyStep{if index>=len(v){return &MuKeyStep{Value:muKeyUndefined(),Done:true}};value:=v[index];index++;return &MuKeyStep{Value:muKeyBoolean(value)}},nil)}
func muArrayIteratorKeyArray(v []MuKey)*MuGeneralIterator {index:=0;return newMuGeneralIterator(func()*MuKeyStep{if index>=len(v){return &MuKeyStep{Value:muKeyUndefined(),Done:true}};value:=v[index];index++;return &MuKeyStep{Value:value}},nil)}

func muBoxNumberIterator(it *MuNumberIterator)*MuGeneralIterator{return newMuGeneralIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyNumber(s.Value),s.Done}},nil).KeepAlive(it)}
func muBoxBooleanIterator(it *MuBooleanIterator)*MuGeneralIterator{return newMuGeneralIterator(func()*MuKeyStep{s:=it.Next();return &MuKeyStep{muKeyBoolean(s.Value),s.Done}},nil).KeepAlive(it)}
func muBoxKeyIterator(it *MuKeyIterator)*MuGeneralIterator{return newMuGeneralIterator(it.Next,nil).KeepAlive(it)}

func muNativeIterator(v any)bool{switch v.(type){case *MuGeneralIterator,*MuNumberIterator,*MuBooleanIterator,*MuKeyIterator:return true};return false}

func init(){
    muObjectDefine(muObjectPrototype,muName("__proto__"),muKeyReference(&MuMethod{Call:muGetPrototypeOf}),1)
    muObjectDefine(muObjectPrototype,muName("__proto__"),muKeyReference(muMethodWithArguments(func(receiver MuKey,args []MuKey)MuKey{value:=muArgument(args,0);if value.kind==3||value.kind==5{muSetPrototypeOf(receiver,value)};return muKeyUndefined()})),2)
    muObjectDefine(muObjectPrototype,muName("hasOwnProperty"),muKeyReference(muMethodWithArguments(func(receiver MuKey,args []MuKey)MuKey{return muKeyBoolean(muObjectHasOwn(receiver,muArgument(args,0)))})),0)
}

func muMethodWithHome(body func(MuKey,[]MuKey,MuKey)MuKey)*MuMethod{var m *MuMethod;home:=func()MuKey{if m.Home==nil{return muKeyUndefined()};return *m.Home};m=&MuMethod{Call:func(r MuKey)MuKey{return body(r,nil,home())},Invoke:func(r MuKey,a []MuKey)MuKey{return body(r,a,home())}};return m}
type MuParameterScope struct{values []MuKey;ready []bool;label string}
func newMuParameterScope(count int)*MuParameterScope{return &MuParameterScope{make([]MuKey,count),make([]bool,count),"parameter"}}
func newMuModuleScope(count int)*MuParameterScope{s:=newMuParameterScope(count);s.label="module binding";return s}
func muParameterGet(s *MuParameterScope,i int)MuKey{if !s.ready[i]{panic("Uninitialized "+s.label)};return s.values[i]}
func muParameterSet(s *MuParameterScope,i int,v MuKey){s.values[i]=v;s.ready[i]=true}
func muRestArguments(a []MuKey,i int)MuKey{if i>len(a){i=len(a)};return muKeyReference(&MuArrayObject{values:append([]MuKey{},a[i:]...)})}
func muNumericUpdate(old,right MuKey,op int)MuKey{x,y:=muKeyToNumber(old),muKeyToNumber(right);switch op{case 1,5:return muKeyNumber(x+y);case 2,6:return muKeyNumber(x-y);case 3:return muKeyNumber(x*y)};return muKeyNumber(muDiv(x,y))}
func muParameterUpdate(s *MuParameterScope,i,op int,rhs func()MuKey)MuKey{old:=muParameterGet(s,i);value:=rhs();if op!=0{value=muNumericUpdate(old,value,op)};muParameterSet(s,i,value);if op>=5{return old};return value}
func muSameValue(a,b MuKey)bool{if a.kind==0&&b.kind==0&&a.number==0&&b.number==0{return math.Signbit(a.number)==math.Signbit(b.number)};return muKeyEqual(a,b)}
func muReflectGet(obj,key,receiver MuKey)MuKey{if obj.kind!=5{panic("Expected object")};p:=muObjectFind(muDataObject(obj),muPropertyKey(key));if p==nil{return muKeyUndefined()};if !p.accessor{return p.value};if p.getter.Nullish(){return muKeyUndefined()};return muInvokeMethod(p.getter,receiver,nil)}
func muBeforeBridgeObjectGet(obj,key MuKey)MuKey{if _,ok:=obj.reference.(*MuArrayObject);obj.kind==5&&ok{return muLegacyObjectGet(obj,key)};return muReflectGet(obj,key,obj)}
func muExtensible(data *MuObject)bool{return !data.initialized||data.extensible}
func muDescriptor(desc MuKey)map[string]MuKey{data:=muDataObject(desc);result:=map[string]MuKey{};for _,name:=range []string{"enumerable","configurable","value","writable","get","set"}{key:=muName(name);if muObjectFind(data,key)==nil{continue};value:=muObjectGet(desc,key);if name=="get"||name=="set"{if value.kind!=4&&!muIsCallable(value){panic("Invalid accessor")}};if name=="enumerable"||name=="configurable"||name=="writable"{value=muKeyBoolean(muTruthy(value))};result[name]=value};_,get:=result["get"];_,set:=result["set"];_,value:=result["value"];_,write:=result["writable"];if (get||set)&&(value||write){panic("Mixed descriptor")};return result}
func muApplyDescriptor(obj,key MuKey,d map[string]MuKey)bool{
 data:=muDataObject(obj);key=muPropertyKey(key);old:=muObjectOwn(data,key);_,get:=d["get"];_,set:=d["set"];_,value:=d["value"];_,write:=d["writable"];acc,hasData:=get||set,value||write
 if old==nil&&!muExtensible(data){return false};if old!=nil&&!old.configurable{if d["configurable"].boolean{return false};if v,ok:=d["enumerable"];ok&&v.boolean!=old.enumerable{return false};if (acc||hasData)&&acc!=old.accessor{return false};if !old.accessor&&!old.writable{if d["writable"].boolean{return false};if v,ok:=d["value"];ok&&!muSameValue(v,old.value){return false}};if old.accessor{if v,ok:=d["get"];ok&&!muSameValue(v,old.getter){return false};if v,ok:=d["set"];ok&&!muSameValue(v,old.setter){return false}}}
 prop:=&muObjectField{key:key,value:muKeyUndefined(),getter:muKeyUndefined(),setter:muKeyUndefined()};if old!=nil{*prop=*old};if (acc||hasData)&&acc!=prop.accessor{prop.accessor=acc;prop.value=muKeyUndefined();prop.getter=muKeyUndefined();prop.setter=muKeyUndefined();prop.writable=false};if acc{prop.accessor=true};for name,v:=range d{switch name{case "value":prop.value=v;case "get":prop.getter=v;case "set":prop.setter=v;case "writable":prop.writable=v.boolean;case "enumerable":prop.enumerable=v.boolean;case "configurable":prop.configurable=v.boolean}};if old==nil{data.fields=append(data.fields,prop)}else{for i,p:=range data.fields{if p==old{data.fields[i]=prop;break}}};return true
}
func muReflectSet(obj,key,value,receiver MuKey)bool{data:=muDataObject(obj);key=muPropertyKey(key);p:=muObjectFind(data,key);if p!=nil&&p.accessor{if p.setter.Nullish(){return false};muInvokeMethod(p.setter,receiver,[]MuKey{value});return true};if p!=nil&&!p.writable{return false};rec,ok:=receiver.reference.(*MuObject);if receiver.kind!=5||!ok{return false};own:=muObjectOwn(rec,key);if own!=nil&&(own.accessor||!own.writable){return false};d:=map[string]MuKey{"value":value};if own==nil{d["writable"]=muKeyBoolean(true);d["enumerable"]=muKeyBoolean(true);d["configurable"]=muKeyBoolean(true)};return muApplyDescriptor(receiver,key,d)}
func muBeforeBridgeObjectSet(obj,key,value MuKey)MuKey{if _,ok:=obj.reference.(*MuArrayObject);obj.kind==5&&ok{return muLegacyObjectSet(obj,key,value)};if !muReflectSet(obj,key,value,obj){panic("Cannot assign property")};return value}
func muTrySetPrototypeOf(obj,proto MuKey)bool{data:=muDataObject(obj);var parent *MuObject;if proto.kind!=3{parent=muDataObject(proto)};if data.prototype==parent{return true};if !muExtensible(data)||data==muObjectPrototype.reference.(*MuObject){return false};for c:=parent;c!=nil;c=c.prototype{if c==data{return false}};data.prototype=parent;return true}
func muSetPrototypeOf(obj,proto MuKey)MuKey{if !muTrySetPrototypeOf(obj,proto){panic("Cannot set prototype")};return obj}
func muStringIndex(key MuKey)(uint64,bool){if key.kind!=2{return 0,false};s:=key.text.units;if len(s)==0||len(s)>20||len(s)>2&&s[0]==0&&s[1]=='0'{return 0,false};n:=uint64(0);for i:=0;i<len(s);i+=2{if s[i]!=0||s[i+1]<'0'||s[i+1]>'9'{return 0,false};n=n*10+uint64(s[i+1]-'0')};return n,n<4294967295}
func muOwnKeys(obj MuKey,mode int)[]MuKey{numbers,strings,symbols:=[]MuKey{},[]MuKey{},[]MuKey{};for _,p:=range muDataObject(obj).fields{if mode==1&&!p.enumerable||(mode==1||mode==2)&&p.key.kind!=2||mode==3&&p.key.kind!=7{continue};if n,ok:=muStringIndex(p.key);ok{index:=len(numbers);for index>0{prior,_:=muStringIndex(numbers[index-1]);if prior<=n{break};index--};numbers=append(numbers,MuKey{});copy(numbers[index+1:],numbers[index:]);numbers[index]=p.key}else if p.key.kind==2{strings=append(strings,p.key)}else{symbols=append(symbols,p.key)}};return append(append(numbers,strings...),symbols...)}
func muOwnDescriptor(obj,key MuKey)MuKey{p:=muObjectOwn(muDataObject(obj),muPropertyKey(key));if p==nil{return muKeyUndefined()};pairs:=[]MuKey{};if p.accessor{pairs=[]MuKey{muName("get"),p.getter,muName("set"),p.setter}}else{pairs=[]MuKey{muName("value"),p.value,muName("writable"),muKeyBoolean(p.writable)}};pairs=append(pairs,muName("enumerable"),muKeyBoolean(p.enumerable),muName("configurable"),muKeyBoolean(p.configurable));return muObjectNew(pairs)}
func muDefineProperties(obj,descriptors MuKey)MuKey{muDataObject(obj);data:=muDataObject(descriptors);type definition struct{key MuKey;desc map[string]MuKey};prepared:=[]definition{};for _,key:=range muOwnKeys(descriptors,0){p:=muObjectOwn(data,key);if p!=nil&&p.enumerable{prepared=append(prepared,definition{key,muDescriptor(muObjectGet(descriptors,key))})}};for _,p:=range prepared{if !muApplyDescriptor(obj,p.key,p.desc){panic("Cannot define property")}};return obj}
func muBeforeBridgeApiArray(value MuKey)[]MuKey{data,ok:=value.reference.(*MuArrayObject);if value.kind!=5||!ok{panic("Expected array")};return data.values}
func muObjectApi(op int,args []MuKey)MuKey{a,b,c:=muArgument(args,0),muArgument(args,1),muArgument(args,2);switch op{
 case 0:obj:=muObjectCreate(a);if b.kind!=4{return muDefineProperties(obj,b)};return obj
 case 1,24:return muGetPrototypeOf(a)
 case 2:return muSetPrototypeOf(a,b)
 case 3:return muKeyBoolean(muObjectHasOwn(a,b))
 case 4,21:muDataObject(a);key:=muPropertyKey(b);desc:=muDescriptor(c);ok:=muApplyDescriptor(a,key,desc);if op==4{if !ok{panic("Cannot define property")};return a};return muKeyBoolean(ok)
 case 5:return muDefineProperties(a,b)
 case 6,22:return muOwnDescriptor(a,b)
 case 7:pairs:=[]MuKey{};for _,key:=range muOwnKeys(a,0){pairs=append(pairs,key,muOwnDescriptor(a,key))};return muObjectNew(pairs)
 case 8,9,10,23:mode:=0;if op==8{mode=1}else if op==9{mode=2}else if op==10{mode=3};return muKeyReference(&MuArrayObject{values:muOwnKeys(a,mode)})
 case 11,26:d:=muDataObject(a);d.initialized=true;d.extensible=false;if op==11{return a};return muKeyBoolean(true)
 case 12,27:return muKeyBoolean(muExtensible(muDataObject(a)))
 case 13,14:d:=muDataObject(a);for _,p:=range d.fields{p.configurable=false;if op==14&&!p.accessor{p.writable=false}};d.initialized=true;d.extensible=false;return a
 case 15,16:d:=muDataObject(a);if muExtensible(d){return muKeyBoolean(false)};for _,p:=range d.fields{if p.configurable||op==16&&!p.accessor&&p.writable{return muKeyBoolean(false)}};return muKeyBoolean(true)
 case 17:receiver:=a;if len(args)>2{receiver=c};return muReflectGet(a,b,receiver)
 case 18:receiver:=a;if len(args)>3{receiver=args[3]};return muKeyBoolean(muReflectSet(a,b,c,receiver))
 case 19:return muKeyBoolean(muObjectFind(muDataObject(a),muPropertyKey(b))!=nil)
 case 20:d:=muDataObject(a);p:=muObjectOwn(d,muPropertyKey(b));if p==nil{return muKeyBoolean(true)};if !p.configurable{return muKeyBoolean(false)};for i,v:=range d.fields{if v==p{copy(d.fields[i:],d.fields[i+1:]);d.fields[len(d.fields)-1]=nil;d.fields=d.fields[:len(d.fields)-1];break}};return muKeyBoolean(true)
 case 25:return muKeyBoolean(muTrySetPrototypeOf(a,b))
 case 28:return muInvokeMethod(a,b,append([]MuKey{},muApiArray(c)...))
 };panic("Unsupported object API")}
func muSuperGet(home,receiver,key MuKey)MuKey{return muReflectGet(muGetPrototypeOf(home),key,receiver)}
func muSuperSet(base,key,value,receiver MuKey)MuKey{if !muReflectSet(base,key,value,receiver){panic("Cannot assign super property")};return value}
func muSuperUpdate(home,receiver,key MuKey,op int,rhs func()MuKey)MuKey{base:=muGetPrototypeOf(home);old:=muReflectGet(base,key,receiver);value:=muNumericUpdate(old,rhs(),op);muSuperSet(base,key,value,receiver);if op>=5{return old};return value}
func init(){for _,p:=range muObjectPrototype.reference.(*MuObject).fields{p.enumerable=false}}


type MuBinding struct{kind,index int;expression func()MuKey;children []*MuBinding}
func muBinding(kind,index int,expression func()MuKey,children []*MuBinding)*MuBinding{return &MuBinding{kind,index,expression,children}}
func muBeforeBridgeBindingObject(value MuKey){if value.Nullish(){panic("Cannot destructure nullish value")};if value.kind==5{switch value.reference.(type){case *MuObject,*MuArrayObject:default:panic("Unsupported binding object")}}}
func muBindingUnits(text MuString)[]uint16{units:=[]uint16{};for i:=0;i<len(text.units);i+=2{units=append(units,uint16(text.units[i])<<8|uint16(text.units[i+1]))};return units}
func muBindingGet(value,key MuKey)MuKey{muBindingObject(value);key=muPropertyKey(key);if value.kind==5{return muObjectGet(value,key)};if value.kind==2{text:=muKeyToString(value);if muKeyEqual(key,muName("length")){return muKeyNumber(text.Length())};for i,unit:=range muBindingUnits(text){if muKeyEqual(key,muName(muIndexText(i))){return muKeyString(muString([]uint16{unit}))}}};return muKeyUndefined()}
func muIndexText(i int)string{if i==0{return "0"};s:="";for i>0{s=string(rune('0'+i%10))+s;i/=10};return s}
func muBeforeBridgeBindingKeys(value MuKey)[]MuKey{muBindingObject(value);if value.kind==5{if _,ok:=value.reference.(*MuObject);ok{return muOwnKeys(value,0)}};count:=0;if value.kind==2{count=len(muBindingUnits(muKeyToString(value)))}else if value.kind==5{count=len(value.reference.(*MuArrayObject).values)};keys:=[]MuKey{};for i:=0;i<count;i++{keys=append(keys,muName(muIndexText(i)))};return keys}
func muBindingRest(value MuKey,excluded []MuKey)MuKey{result:=muObjectNew(nil);for _,key:=range muBindingKeys(value){skip:=false;for _,e:=range excluded{if muKeyEqual(e,key){skip=true;break}};if skip{continue};if data,ok:=value.reference.(*MuObject);value.kind==5&&ok{prop:=muObjectOwn(data,key);if prop==nil||!prop.enumerable{continue}};muObjectDefine(result,key,muBindingGet(value,key),0)};return result}
type MuBindingCursor struct{iterator *MuGeneralIterator;read func(bool)}
func(c *MuBindingCursor)Next(read bool)*MuKeyStep{if c.read!=nil{c.read(read)};return c.iterator.Next()}
func(c *MuBindingCursor)Close(){c.iterator.Close()}
func muBindingIterator(value MuKey)*MuBindingCursor{
    if value.kind==2{units:=muBindingUnits(muKeyToString(value));values:=[]MuKey{};for i:=0;i<len(units);{count:=1;if units[i]>=0xD800&&units[i]<=0xDBFF&&i+1<len(units)&&units[i+1]>=0xDC00&&units[i+1]<=0xDFFF{count=2};values=append(values,muKeyString(muString(append([]uint16{},units[i:i+count]...))));i+=count};return &MuBindingCursor{muObjectIterator(muKeyReference(&MuArrayObject{values})),nil}}
    if _,ok:=value.reference.(*MuObject);value.kind!=5||!ok{return &MuBindingCursor{muObjectIterator(value),nil}}
    owner:=muObjectCall(value,MuKey{kind:7});if owner.kind==5&&muNativeIterator(owner.reference){return &MuBindingCursor{muObjectIterator(owner),nil}};muDataObject(owner);method:=muObjectGet(owner,muName("next"));if _,ok:=method.reference.(*MuMethod);method.kind!=5||!ok{panic("Iterator.next must be callable")};read:=true
    iterator:=newMuGeneralIterator(func()*MuKeyStep{step:=muInvokeMethod(method,owner,nil);muDataObject(step);done:=muTruthy(muObjectGet(step,muName("done")));value:=muKeyUndefined();if !done&&read{value=muObjectGet(step,muName("value"))};return &MuKeyStep{value,done}},func(){ret:=muObjectGet(owner,muName("return"));if ret.Nullish(){return};result:=muInvokeMethod(ret,owner,nil);if result.kind!=5{panic("Iterator.return must return object")}})
    return &MuBindingCursor{iterator,func(value bool){read=value}}
}
func muBindParameter(scope *MuParameterScope,value MuKey,plan *MuBinding){switch plan.kind{
case 0:muParameterSet(scope,plan.index,value)
case 1:if value.kind==4{value=plan.expression()};muBindParameter(scope,value,plan.children[0])
case 2:muBindingObject(value);excluded:=[]MuKey{};for _,child:=range plan.children{if child.kind==4{muBindParameter(scope,muBindingRest(value,excluded),child.children[0])}else{key:=muPropertyKey(child.expression());excluded=append(excluded,key);muBindParameter(scope,muBindingGet(value,key),child.children[0])}}
case 5:iterator:=muBindingIterator(value);func(){defer func(){if problem:=recover();problem!=nil{func(){defer func(){_ = recover()}();iterator.Close()}();panic(problem)}}();for _,child:=range plan.children{if child.kind==7{values:=[]MuKey{};for{step:=iterator.Next(true);if step.Done{break};values=append(values,step.Value)};muBindParameter(scope,muKeyReference(&MuArrayObject{values}),child.children[0])}else{step:=iterator.Next(child.kind!=6);if child.kind!=6{item:=muKeyUndefined();if !step.Done{item=step.Value};muBindParameter(scope,item,child)}}}}();iterator.Close()
default:panic("Invalid binding plan")}}

func muArgumentChunk(value MuKey,spread bool)[]MuKey{if !spread{return []MuKey{value}};iterator:=muBindingIterator(value);values:=[]MuKey{};for{step:=iterator.Next(true);if step.Done{return values};values=append(values,step.Value)}}
func muJoinArguments(chunks [][]MuKey)[]MuKey{values:=[]MuKey{};for _,chunk:=range chunks{values=append(values,chunk...)};return values}

type muNativeArrayBridge interface{Length()float64;GetKey(int)MuKey;SetKey(int,MuKey)MuKey;Key()MuKey}

type MuNativeNumberArray struct{values []float64;boxed *MuArrayObject;source muNativeArrayBridge}
func muNativeNumberArray(values []float64)*MuNativeNumberArray{return &MuNativeNumberArray{values:values}}
func(a *MuNativeNumberArray)Length()float64{if a.source!=nil{return a.source.Length()};if a.boxed!=nil{return float64(len(a.boxed.values))};return float64(len(a.values))}
func(a *MuNativeNumberArray)GetKey(i int)MuKey{if a.source!=nil{return a.source.GetKey(i)};if a.boxed!=nil{return a.boxed.values[i]};return muKeyNumber(a.values[i])}
func(a *MuNativeNumberArray)SetKey(i int,v MuKey)MuKey{checked:=muKeyToNumber(v);if a.source!=nil{a.source.SetKey(i,v)}else if a.boxed!=nil{a.boxed.values[i]=v}else{a.values[i]=checked};return v}
func(a *MuNativeNumberArray)Key()MuKey{if a.source!=nil{return a.source.Key()};if a.boxed!=nil{return muKeyReference(a.boxed)};return muKeyReference(a)}
func(a *MuNativeNumberArray)Snapshot()[]float64{values:=make([]float64,int(a.Length()));for i:=range values{values[i]=muKeyToNumber(a.GetKey(i))};return values}
func(a *MuNativeNumberArray)Raw()[]float64{if a.source!=nil{panic("Array view cannot be exported as a raw native array")};if a.boxed!=nil{panic("Boxed array view cannot be exported as a raw native array")};return a.values}
func(a *MuNativeNumberArray)Copy()*MuNativeNumberArray{return muNativeNumberArray(a.Snapshot())}
func(a *MuNativeNumberArray)Concat(right *MuNativeNumberArray)*MuNativeNumberArray{left:=a.Snapshot();return muNativeNumberArray(append(left,right.Snapshot()...))}
func muKeyNumberArray(value *MuNativeNumberArray)MuKey{return value.Key()}
func muKeyToNumberArray(value MuKey)*MuNativeNumberArray{if value.kind!=5{panic("Expected NumberArray")};switch v:=value.reference.(type){case *MuNativeNumberArray:return v;case muNativeArrayBridge:return &MuNativeNumberArray{source:v};case *MuArrayObject:return &MuNativeNumberArray{boxed:v}};panic("Expected NumberArray") }
func MuKeyFromNumberArray(values []float64)MuKey{return muKeyNumberArray(muNativeNumberArray(values))}

type MuNativeBooleanArray struct{values []bool;boxed *MuArrayObject;source muNativeArrayBridge}
func muNativeBooleanArray(values []bool)*MuNativeBooleanArray{return &MuNativeBooleanArray{values:values}}
func(a *MuNativeBooleanArray)Length()float64{if a.source!=nil{return a.source.Length()};if a.boxed!=nil{return float64(len(a.boxed.values))};return float64(len(a.values))}
func(a *MuNativeBooleanArray)GetKey(i int)MuKey{if a.source!=nil{return a.source.GetKey(i)};if a.boxed!=nil{return a.boxed.values[i]};return muKeyBoolean(a.values[i])}
func(a *MuNativeBooleanArray)SetKey(i int,v MuKey)MuKey{checked:=muKeyToBoolean(v);if a.source!=nil{a.source.SetKey(i,v)}else if a.boxed!=nil{a.boxed.values[i]=v}else{a.values[i]=checked};return v}
func(a *MuNativeBooleanArray)Key()MuKey{if a.source!=nil{return a.source.Key()};if a.boxed!=nil{return muKeyReference(a.boxed)};return muKeyReference(a)}
func(a *MuNativeBooleanArray)Snapshot()[]bool{values:=make([]bool,int(a.Length()));for i:=range values{values[i]=muKeyToBoolean(a.GetKey(i))};return values}
func(a *MuNativeBooleanArray)Raw()[]bool{if a.source!=nil{panic("Array view cannot be exported as a raw native array")};if a.boxed!=nil{panic("Boxed array view cannot be exported as a raw native array")};return a.values}
func(a *MuNativeBooleanArray)Copy()*MuNativeBooleanArray{return muNativeBooleanArray(a.Snapshot())}
func(a *MuNativeBooleanArray)Concat(right *MuNativeBooleanArray)*MuNativeBooleanArray{left:=a.Snapshot();return muNativeBooleanArray(append(left,right.Snapshot()...))}
func muKeyBooleanArray(value *MuNativeBooleanArray)MuKey{return value.Key()}
func muKeyToBooleanArray(value MuKey)*MuNativeBooleanArray{if value.kind!=5{panic("Expected BooleanArray")};switch v:=value.reference.(type){case *MuNativeBooleanArray:return v;case muNativeArrayBridge:return &MuNativeBooleanArray{source:v};case *MuArrayObject:return &MuNativeBooleanArray{boxed:v}};panic("Expected BooleanArray") }
func MuKeyFromBooleanArray(values []bool)MuKey{return muKeyBooleanArray(muNativeBooleanArray(values))}

type MuNativeKeyArray struct{values []MuKey;boxed *MuArrayObject;source muNativeArrayBridge}
func muNativeKeyArray(values []MuKey)*MuNativeKeyArray{return &MuNativeKeyArray{values:values}}
func(a *MuNativeKeyArray)Length()float64{if a.source!=nil{return a.source.Length()};if a.boxed!=nil{return float64(len(a.boxed.values))};return float64(len(a.values))}
func(a *MuNativeKeyArray)GetKey(i int)MuKey{if a.source!=nil{return a.source.GetKey(i)};if a.boxed!=nil{return a.boxed.values[i]};return a.values[i]}
func(a *MuNativeKeyArray)SetKey(i int,v MuKey)MuKey{checked:=v;if a.source!=nil{a.source.SetKey(i,v)}else if a.boxed!=nil{a.boxed.values[i]=v}else{a.values[i]=checked};return v}
func(a *MuNativeKeyArray)Key()MuKey{if a.source!=nil{return a.source.Key()};if a.boxed!=nil{return muKeyReference(a.boxed)};return muKeyReference(a)}
func(a *MuNativeKeyArray)Snapshot()[]MuKey{values:=make([]MuKey,int(a.Length()));for i:=range values{values[i]=a.GetKey(i)};return values}
func(a *MuNativeKeyArray)Raw()[]MuKey{if a.source!=nil{panic("Array view cannot be exported as a raw native array")};if a.boxed!=nil{return a.boxed.values};return a.values}
func(a *MuNativeKeyArray)Copy()*MuNativeKeyArray{return muNativeKeyArray(a.Snapshot())}
func(a *MuNativeKeyArray)Concat(right *MuNativeKeyArray)*MuNativeKeyArray{left:=a.Snapshot();return muNativeKeyArray(append(left,right.Snapshot()...))}
func muKeyKeyArray(value *MuNativeKeyArray)MuKey{return value.Key()}
func muKeyToKeyArray(value MuKey)*MuNativeKeyArray{if value.kind!=5{panic("Expected KeyArray")};switch v:=value.reference.(type){case *MuNativeKeyArray:return v;case muNativeArrayBridge:return &MuNativeKeyArray{source:v};case *MuArrayObject:return &MuNativeKeyArray{boxed:v}};panic("Expected KeyArray") }
func MuKeyFromKeyArray(values []MuKey)MuKey{return muKeyKeyArray(muNativeKeyArray(values))}

type MuNativeNumberFunction0 struct{Invoke func()float64;owner *MuKey}
func muNativeNumberFunction0(invoke func()float64)*MuNativeNumberFunction0{return &MuNativeNumberFunction0{Invoke:invoke}}
func(f *MuNativeNumberFunction0)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeNumberFunction0)Raw()func()float64{return f.Invoke}
func muKeyNumberFunction0(value *MuNativeNumberFunction0)MuKey{return value.Key()}
func muKeyToNumberFunction0(value MuKey)*MuNativeNumberFunction0{if value.kind!=5{panic("Expected NumberFunction0")};if f,ok:=value.reference.(*MuNativeNumberFunction0);ok{return f};if muIsCallable(value){return &MuNativeNumberFunction0{owner:&value,Invoke:func()float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{}))}}};panic("Expected NumberFunction0") }
func MuKeyFromNumberFunction0(invoke func()float64)MuKey{return muKeyNumberFunction0(muNativeNumberFunction0(invoke))}

type MuNativeStringToString struct{Invoke func(MuString)MuString;owner *MuKey}
func muNativeStringToString(invoke func(MuString)MuString)*MuNativeStringToString{return &MuNativeStringToString{Invoke:invoke}}
func(f *MuNativeStringToString)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeStringToString)Raw()func(MuString)MuString{return f.Invoke}
func muKeyStringToString(value *MuNativeStringToString)MuKey{return value.Key()}
func muKeyToStringToString(value MuKey)*MuNativeStringToString{if value.kind!=5{panic("Expected StringToString")};if f,ok:=value.reference.(*MuNativeStringToString);ok{return f};if muIsCallable(value){return &MuNativeStringToString{owner:&value,Invoke:func(a0 MuString)MuString{return muKeyToString(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyString(a0)}))}}};panic("Expected StringToString") }
func MuKeyFromStringToString(invoke func(MuString)MuString)MuKey{return muKeyStringToString(muNativeStringToString(invoke))}

type MuNativeStringToNumber struct{Invoke func(MuString)float64;owner *MuKey}
func muNativeStringToNumber(invoke func(MuString)float64)*MuNativeStringToNumber{return &MuNativeStringToNumber{Invoke:invoke}}
func(f *MuNativeStringToNumber)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeStringToNumber)Raw()func(MuString)float64{return f.Invoke}
func muKeyStringToNumber(value *MuNativeStringToNumber)MuKey{return value.Key()}
func muKeyToStringToNumber(value MuKey)*MuNativeStringToNumber{if value.kind!=5{panic("Expected StringToNumber")};if f,ok:=value.reference.(*MuNativeStringToNumber);ok{return f};if muIsCallable(value){return &MuNativeStringToNumber{owner:&value,Invoke:func(a0 MuString)float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyString(a0)}))}}};panic("Expected StringToNumber") }
func MuKeyFromStringToNumber(invoke func(MuString)float64)MuKey{return muKeyStringToNumber(muNativeStringToNumber(invoke))}

type MuNativeStringToBoolean struct{Invoke func(MuString)bool;owner *MuKey}
func muNativeStringToBoolean(invoke func(MuString)bool)*MuNativeStringToBoolean{return &MuNativeStringToBoolean{Invoke:invoke}}
func(f *MuNativeStringToBoolean)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeStringToBoolean)Raw()func(MuString)bool{return f.Invoke}
func muKeyStringToBoolean(value *MuNativeStringToBoolean)MuKey{return value.Key()}
func muKeyToStringToBoolean(value MuKey)*MuNativeStringToBoolean{if value.kind!=5{panic("Expected StringToBoolean")};if f,ok:=value.reference.(*MuNativeStringToBoolean);ok{return f};if muIsCallable(value){return &MuNativeStringToBoolean{owner:&value,Invoke:func(a0 MuString)bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyString(a0)}))}}};panic("Expected StringToBoolean") }
func MuKeyFromStringToBoolean(invoke func(MuString)bool)MuKey{return muKeyStringToBoolean(muNativeStringToBoolean(invoke))}

type MuNativeNumberToString struct{Invoke func(float64)MuString;owner *MuKey}
func muNativeNumberToString(invoke func(float64)MuString)*MuNativeNumberToString{return &MuNativeNumberToString{Invoke:invoke}}
func(f *MuNativeNumberToString)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeNumberToString)Raw()func(float64)MuString{return f.Invoke}
func muKeyNumberToString(value *MuNativeNumberToString)MuKey{return value.Key()}
func muKeyToNumberToString(value MuKey)*MuNativeNumberToString{if value.kind!=5{panic("Expected NumberToString")};if f,ok:=value.reference.(*MuNativeNumberToString);ok{return f};if muIsCallable(value){return &MuNativeNumberToString{owner:&value,Invoke:func(a0 float64)MuString{return muKeyToString(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0)}))}}};panic("Expected NumberToString") }
func MuKeyFromNumberToString(invoke func(float64)MuString)MuKey{return muKeyNumberToString(muNativeNumberToString(invoke))}

type MuNativeBooleanToString struct{Invoke func(bool)MuString;owner *MuKey}
func muNativeBooleanToString(invoke func(bool)MuString)*MuNativeBooleanToString{return &MuNativeBooleanToString{Invoke:invoke}}
func(f *MuNativeBooleanToString)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanToString)Raw()func(bool)MuString{return f.Invoke}
func muKeyBooleanToString(value *MuNativeBooleanToString)MuKey{return value.Key()}
func muKeyToBooleanToString(value MuKey)*MuNativeBooleanToString{if value.kind!=5{panic("Expected BooleanToString")};if f,ok:=value.reference.(*MuNativeBooleanToString);ok{return f};if muIsCallable(value){return &MuNativeBooleanToString{owner:&value,Invoke:func(a0 bool)MuString{return muKeyToString(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyBoolean(a0)}))}}};panic("Expected BooleanToString") }
func MuKeyFromBooleanToString(invoke func(bool)MuString)MuKey{return muKeyBooleanToString(muNativeBooleanToString(invoke))}

type MuNativeBooleanToNumber struct{Invoke func(bool)float64;owner *MuKey}
func muNativeBooleanToNumber(invoke func(bool)float64)*MuNativeBooleanToNumber{return &MuNativeBooleanToNumber{Invoke:invoke}}
func(f *MuNativeBooleanToNumber)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanToNumber)Raw()func(bool)float64{return f.Invoke}
func muKeyBooleanToNumber(value *MuNativeBooleanToNumber)MuKey{return value.Key()}
func muKeyToBooleanToNumber(value MuKey)*MuNativeBooleanToNumber{if value.kind!=5{panic("Expected BooleanToNumber")};if f,ok:=value.reference.(*MuNativeBooleanToNumber);ok{return f};if muIsCallable(value){return &MuNativeBooleanToNumber{owner:&value,Invoke:func(a0 bool)float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyBoolean(a0)}))}}};panic("Expected BooleanToNumber") }
func MuKeyFromBooleanToNumber(invoke func(bool)float64)MuKey{return muKeyBooleanToNumber(muNativeBooleanToNumber(invoke))}

type MuNativeBooleanToBoolean struct{Invoke func(bool)bool;owner *MuKey}
func muNativeBooleanToBoolean(invoke func(bool)bool)*MuNativeBooleanToBoolean{return &MuNativeBooleanToBoolean{Invoke:invoke}}
func(f *MuNativeBooleanToBoolean)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanToBoolean)Raw()func(bool)bool{return f.Invoke}
func muKeyBooleanToBoolean(value *MuNativeBooleanToBoolean)MuKey{return value.Key()}
func muKeyToBooleanToBoolean(value MuKey)*MuNativeBooleanToBoolean{if value.kind!=5{panic("Expected BooleanToBoolean")};if f,ok:=value.reference.(*MuNativeBooleanToBoolean);ok{return f};if muIsCallable(value){return &MuNativeBooleanToBoolean{owner:&value,Invoke:func(a0 bool)bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyBoolean(a0)}))}}};panic("Expected BooleanToBoolean") }
func MuKeyFromBooleanToBoolean(invoke func(bool)bool)MuKey{return muKeyBooleanToBoolean(muNativeBooleanToBoolean(invoke))}

type MuNativeNumberFunction struct{Invoke func(float64)float64;owner *MuKey}
func muNativeNumberFunction(invoke func(float64)float64)*MuNativeNumberFunction{return &MuNativeNumberFunction{Invoke:invoke}}
func(f *MuNativeNumberFunction)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeNumberFunction)Raw()func(float64)float64{return f.Invoke}
func muKeyNumberFunction(value *MuNativeNumberFunction)MuKey{return value.Key()}
func muKeyToNumberFunction(value MuKey)*MuNativeNumberFunction{if value.kind!=5{panic("Expected NumberFunction")};if f,ok:=value.reference.(*MuNativeNumberFunction);ok{return f};if muIsCallable(value){return &MuNativeNumberFunction{owner:&value,Invoke:func(a0 float64)float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0)}))}}};panic("Expected NumberFunction") }
func MuKeyFromNumberFunction(invoke func(float64)float64)MuKey{return muKeyNumberFunction(muNativeNumberFunction(invoke))}

type MuNativeNumberFunction2 struct{Invoke func(float64,float64)float64;owner *MuKey}
func muNativeNumberFunction2(invoke func(float64,float64)float64)*MuNativeNumberFunction2{return &MuNativeNumberFunction2{Invoke:invoke}}
func(f *MuNativeNumberFunction2)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeNumberFunction2)Raw()func(float64,float64)float64{return f.Invoke}
func muKeyNumberFunction2(value *MuNativeNumberFunction2)MuKey{return value.Key()}
func muKeyToNumberFunction2(value MuKey)*MuNativeNumberFunction2{if value.kind!=5{panic("Expected NumberFunction2")};if f,ok:=value.reference.(*MuNativeNumberFunction2);ok{return f};if muIsCallable(value){return &MuNativeNumberFunction2{owner:&value,Invoke:func(a0 float64,a1 float64)float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0),muKeyNumber(a1)}))}}};panic("Expected NumberFunction2") }
func MuKeyFromNumberFunction2(invoke func(float64,float64)float64)MuKey{return muKeyNumberFunction2(muNativeNumberFunction2(invoke))}

type MuNativeNumberFunction3 struct{Invoke func(float64,float64,float64)float64;owner *MuKey}
func muNativeNumberFunction3(invoke func(float64,float64,float64)float64)*MuNativeNumberFunction3{return &MuNativeNumberFunction3{Invoke:invoke}}
func(f *MuNativeNumberFunction3)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeNumberFunction3)Raw()func(float64,float64,float64)float64{return f.Invoke}
func muKeyNumberFunction3(value *MuNativeNumberFunction3)MuKey{return value.Key()}
func muKeyToNumberFunction3(value MuKey)*MuNativeNumberFunction3{if value.kind!=5{panic("Expected NumberFunction3")};if f,ok:=value.reference.(*MuNativeNumberFunction3);ok{return f};if muIsCallable(value){return &MuNativeNumberFunction3{owner:&value,Invoke:func(a0 float64,a1 float64,a2 float64)float64{return muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2)}))}}};panic("Expected NumberFunction3") }
func MuKeyFromNumberFunction3(invoke func(float64,float64,float64)float64)MuKey{return muKeyNumberFunction3(muNativeNumberFunction3(invoke))}

type MuNativeBooleanFunction1 struct{Invoke func(float64)bool;owner *MuKey}
func muNativeBooleanFunction1(invoke func(float64)bool)*MuNativeBooleanFunction1{return &MuNativeBooleanFunction1{Invoke:invoke}}
func(f *MuNativeBooleanFunction1)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanFunction1)Raw()func(float64)bool{return f.Invoke}
func muKeyBooleanFunction1(value *MuNativeBooleanFunction1)MuKey{return value.Key()}
func muKeyToBooleanFunction1(value MuKey)*MuNativeBooleanFunction1{if value.kind!=5{panic("Expected BooleanFunction1")};if f,ok:=value.reference.(*MuNativeBooleanFunction1);ok{return f};if muIsCallable(value){return &MuNativeBooleanFunction1{owner:&value,Invoke:func(a0 float64)bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0)}))}}};panic("Expected BooleanFunction1") }
func MuKeyFromBooleanFunction1(invoke func(float64)bool)MuKey{return muKeyBooleanFunction1(muNativeBooleanFunction1(invoke))}

type MuNativeBooleanFunction2 struct{Invoke func(float64,float64)bool;owner *MuKey}
func muNativeBooleanFunction2(invoke func(float64,float64)bool)*MuNativeBooleanFunction2{return &MuNativeBooleanFunction2{Invoke:invoke}}
func(f *MuNativeBooleanFunction2)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanFunction2)Raw()func(float64,float64)bool{return f.Invoke}
func muKeyBooleanFunction2(value *MuNativeBooleanFunction2)MuKey{return value.Key()}
func muKeyToBooleanFunction2(value MuKey)*MuNativeBooleanFunction2{if value.kind!=5{panic("Expected BooleanFunction2")};if f,ok:=value.reference.(*MuNativeBooleanFunction2);ok{return f};if muIsCallable(value){return &MuNativeBooleanFunction2{owner:&value,Invoke:func(a0 float64,a1 float64)bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0),muKeyNumber(a1)}))}}};panic("Expected BooleanFunction2") }
func MuKeyFromBooleanFunction2(invoke func(float64,float64)bool)MuKey{return muKeyBooleanFunction2(muNativeBooleanFunction2(invoke))}

type MuNativeBooleanFunction3 struct{Invoke func(float64,float64,float64)bool;owner *MuKey}
func muNativeBooleanFunction3(invoke func(float64,float64,float64)bool)*MuNativeBooleanFunction3{return &MuNativeBooleanFunction3{Invoke:invoke}}
func(f *MuNativeBooleanFunction3)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanFunction3)Raw()func(float64,float64,float64)bool{return f.Invoke}
func muKeyBooleanFunction3(value *MuNativeBooleanFunction3)MuKey{return value.Key()}
func muKeyToBooleanFunction3(value MuKey)*MuNativeBooleanFunction3{if value.kind!=5{panic("Expected BooleanFunction3")};if f,ok:=value.reference.(*MuNativeBooleanFunction3);ok{return f};if muIsCallable(value){return &MuNativeBooleanFunction3{owner:&value,Invoke:func(a0 float64,a1 float64,a2 float64)bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2)}))}}};panic("Expected BooleanFunction3") }
func MuKeyFromBooleanFunction3(invoke func(float64,float64,float64)bool)MuKey{return muKeyBooleanFunction3(muNativeBooleanFunction3(invoke))}

type MuNativeBooleanFunction0 struct{Invoke func()bool;owner *MuKey}
func muNativeBooleanFunction0(invoke func()bool)*MuNativeBooleanFunction0{return &MuNativeBooleanFunction0{Invoke:invoke}}
func(f *MuNativeBooleanFunction0)Key()MuKey{if f.owner!=nil{return *f.owner};return muKeyReference(f)}
func(f *MuNativeBooleanFunction0)Raw()func()bool{return f.Invoke}
func muKeyBooleanFunction0(value *MuNativeBooleanFunction0)MuKey{return value.Key()}
func muKeyToBooleanFunction0(value MuKey)*MuNativeBooleanFunction0{if value.kind!=5{panic("Expected BooleanFunction0")};if f,ok:=value.reference.(*MuNativeBooleanFunction0);ok{return f};if muIsCallable(value){return &MuNativeBooleanFunction0{owner:&value,Invoke:func()bool{return muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),[]MuKey{}))}}};panic("Expected BooleanFunction0") }
func MuKeyFromBooleanFunction0(invoke func()bool)MuKey{return muKeyBooleanFunction0(muNativeBooleanFunction0(invoke))}

func muKeyToNumberMap(value MuKey)*MuNumberMap{if value.kind==5{if ref,ok:=value.reference.(*MuNumberMap);ok{return ref}};panic("Expected NumberMap") }

func muKeyToNumberSet(value MuKey)*MuNumberSet{if value.kind==5{if ref,ok:=value.reference.(*MuNumberSet);ok{return ref}};panic("Expected NumberSet") }

func muKeyToBooleanMap(value MuKey)*MuBooleanMap{if value.kind==5{if ref,ok:=value.reference.(*MuBooleanMap);ok{return ref}};panic("Expected BooleanMap") }

func muKeyToBooleanSet(value MuKey)*MuBooleanSet{if value.kind==5{if ref,ok:=value.reference.(*MuBooleanSet);ok{return ref}};panic("Expected BooleanSet") }

func muKeyToKeyValueMap(value MuKey)*MuKeyValueMap{if value.kind==5{if ref,ok:=value.reference.(*MuKeyValueMap);ok{return ref}};panic("Expected KeyValueMap")}
func muKeyToKeyMap(value MuKey)*MuKeyMap{if value.kind==5{if ref,ok:=value.reference.(*MuKeyMap);ok{return ref}};panic("Expected KeyMap") }

func muKeyToKeySet(value MuKey)*MuKeySet{if value.kind==5{if ref,ok:=value.reference.(*MuKeySet);ok{return ref}};panic("Expected KeySet") }

func muKeyToNumberIterator(value MuKey)*MuNumberIterator{if value.kind==5{if ref,ok:=value.reference.(*MuNumberIterator);ok{return ref}};panic("Expected NumberIterator") }

func muKeyToBooleanIterator(value MuKey)*MuBooleanIterator{if value.kind==5{if ref,ok:=value.reference.(*MuBooleanIterator);ok{return ref}};panic("Expected BooleanIterator") }

func muKeyToKeyIterator(value MuKey)*MuKeyIterator{if value.kind==5{if ref,ok:=value.reference.(*MuKeyIterator);ok{return ref}};panic("Expected KeyIterator") }

func muKeyToGeneralIterator(value MuKey)*MuGeneralIterator{if value.kind==5{if ref,ok:=value.reference.(*MuGeneralIterator);ok{return ref}};panic("Expected GeneralIterator") }

func muKeyToNumberStep(value MuKey)*MuNumberStep{if value.kind==5{if ref,ok:=value.reference.(*MuNumberStep);ok{return ref}};panic("Expected NumberStep") }

func muKeyToBooleanStep(value MuKey)*MuBooleanStep{if value.kind==5{if ref,ok:=value.reference.(*MuBooleanStep);ok{return ref}};panic("Expected BooleanStep") }

func muKeyToKeyStep(value MuKey)*MuKeyStep{if value.kind==5{if ref,ok:=value.reference.(*MuKeyStep);ok{return ref}};panic("Expected KeyStep") }

func muKeyToKeyObject(value MuKey)*MuKeyObject{if value.kind==5{if ref,ok:=value.reference.(*MuKeyObject);ok{return ref}};panic("Expected KeyObject") }

func muBridgeArrayIndex(value muNativeArrayBridge,key MuKey)int{key=muPropertyKey(key);for i:=0;i<int(value.Length());i++{if muKeyEqual(key,muName(muIndexText(i))){return i}};return -1}
func muObjectGet(obj,key MuKey)MuKey{if v,ok:=obj.reference.(muNativeArrayBridge);obj.kind==5&&ok{if muKeyEqual(muPropertyKey(key),muName("length")){return muKeyNumber(v.Length())};i:=muBridgeArrayIndex(v,key);if i<0{return muKeyUndefined()};return v.GetKey(i)};return muBeforeBridgeObjectGet(obj,key)}
func muObjectSet(obj,key,value MuKey)MuKey{if v,ok:=obj.reference.(muNativeArrayBridge);obj.kind==5&&ok{i:=muBridgeArrayIndex(v,key);if i<0{panic("Only existing dense array elements can be assigned")};return v.SetKey(i,value)};return muBeforeBridgeObjectSet(obj,key,value)}
func muBridgeArrayIterator(value muNativeArrayBridge)*MuGeneralIterator{owner:=value;i:=0;return newMuGeneralIterator(func()*MuKeyStep{if i>=int(owner.Length()){return &MuKeyStep{Done:true}};v:=owner.GetKey(i);i++;return &MuKeyStep{v,false}},func(){owner=nil})}
func muObjectIterator(obj MuKey)*MuGeneralIterator{if v,ok:=obj.reference.(muNativeArrayBridge);obj.kind==5&&ok{return muBridgeArrayIterator(v)};return muBeforeBridgeObjectIterator(obj)}
func muBindingObject(value MuKey){if _,ok:=value.reference.(muNativeArrayBridge);value.kind==5&&ok{return};muBeforeBridgeBindingObject(value)}
func muBindingKeys(value MuKey)[]MuKey{if v,ok:=value.reference.(muNativeArrayBridge);value.kind==5&&ok{keys:=[]MuKey{};for i:=0;i<int(v.Length());i++{keys=append(keys,muName(muIndexText(i)))};return keys};return muBeforeBridgeBindingKeys(value)}
func muApiArray(value MuKey)[]MuKey{if v,ok:=value.reference.(muNativeArrayBridge);value.kind==5&&ok{values:=[]MuKey{};for i:=0;i<int(v.Length());i++{values=append(values,v.GetKey(i))};return values};return muBeforeBridgeApiArray(value)}

func muIsCallable(value MuKey)bool{if value.kind!=5{return false};switch value.reference.(type){case *MuMethod,*MuNativeNumberFunction0,*MuNativeNumberFunction,*MuNativeNumberFunction2,*MuNativeNumberFunction3,*MuNativeStringToString,*MuNativeStringToNumber,*MuNativeStringToBoolean,*MuNativeNumberToString,*MuNativeBooleanToString,*MuNativeBooleanToNumber,*MuNativeBooleanToBoolean,*MuNativeBooleanFunction0,*MuNativeBooleanFunction1,*MuNativeBooleanFunction2,*MuNativeBooleanFunction3:return true};return false}
func muInvokeMethod(method,receiver MuKey,args []MuKey)MuKey{if method.kind!=5{panic("Expected method")};switch f:=method.reference.(type){
case *MuNativeNumberFunction0:return muKeyNumber(f.Invoke())
case *MuNativeStringToString:return muKeyString(f.Invoke(muKeyToString(muArgument(args,0))))
case *MuNativeStringToNumber:return muKeyNumber(f.Invoke(muKeyToString(muArgument(args,0))))
case *MuNativeStringToBoolean:return muKeyBoolean(f.Invoke(muKeyToString(muArgument(args,0))))
case *MuNativeNumberToString:return muKeyString(f.Invoke(muKeyToNumber(muArgument(args,0))))
case *MuNativeBooleanToString:return muKeyString(f.Invoke(muKeyToBoolean(muArgument(args,0))))
case *MuNativeBooleanToNumber:return muKeyNumber(f.Invoke(muKeyToBoolean(muArgument(args,0))))
case *MuNativeBooleanToBoolean:return muKeyBoolean(f.Invoke(muKeyToBoolean(muArgument(args,0))))
case *MuNativeNumberFunction:return muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0))))
case *MuNativeNumberFunction2:return muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
case *MuNativeNumberFunction3:return muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
case *MuNativeBooleanFunction1:return muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0))))
case *MuNativeBooleanFunction2:return muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
case *MuNativeBooleanFunction3:return muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
case *MuNativeBooleanFunction0:return muKeyBoolean(f.Invoke())
};return muBeforeNativeInvoke(method,receiver,args)}
