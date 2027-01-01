import kotlin.math.*

class MuString(units: IntArray) { private val data=units.copyOf(); fun Units():IntArray=data.copyOf(); fun Same(other: MuString): Boolean = data.contentEquals(other.data); fun Length(): Double = data.size.toDouble(); fun Index():Long?{if(data.isEmpty()||data.size>10||data.size>1&&data[0]==48)return null;var n=0L;for(c in data){if(c !in 48..57)return null;n=n*10+c-48};return if(n<4294967295L)n else null}; companion object { fun FromText(text: String): MuString = MuString(text.map { it.code }.toIntArray()) } }
private fun muString(units: IntArray): MuString = MuString(units)
class MuKeyObject
class MuKey(val kind: Int, val value: Any? = null) { fun Nullish(): Boolean = kind==3 || kind==4 }
private fun muKeyNumber(v: Double): MuKey = MuKey(0,v)
private fun muKeyBoolean(v: Boolean): MuKey = MuKey(1,v)
private fun muKeyString(v: MuString): MuKey = MuKey(2,v)
private fun muKeyNull(): MuKey = MuKey(3)
private fun muKeyUndefined(): MuKey = MuKey(4)
private fun muKeyReference(v: Any): MuKey = MuKey(5,v)
fun MuKeyFromNumber(v: Double): MuKey = muKeyNumber(v)
fun MuKeyFromBoolean(v: Boolean): MuKey = muKeyBoolean(v)
fun MuKeyFromString(v: MuString): MuKey = muKeyString(v)
fun MuKeyNull(): MuKey = muKeyNull()
fun MuKeyUndefined(): MuKey = muKeyUndefined()
fun MuKeyFromObject(v: Any): MuKey {require(v is MuKeyObject||v is MuObject||v is MuArrayObject);return muKeyReference(v)}
private fun muKeyEqual(a: MuKey,b: MuKey): Boolean {
    if(a.kind!=b.kind)return false
    return when(a.kind){0->{val x=a.value as Double;val y=b.value as Double;x==y || x.isNaN()&&y.isNaN()};2->(a.value as MuString).Same(b.value as MuString);5->a.value===b.value;else->a.value==b.value}
}
private fun muKeyStrict(a: MuKey,b: MuKey): Boolean = if(a.kind==0&&b.kind==0)(a.value as Double)==(b.value as Double) else muKeyEqual(a,b)
class MuKeyMap {
    internal val entries=mutableListOf<Triple<MuKey,Double,Long>>()
    private var serial=0L
    private fun index(k: MuKey): Int = entries.indexOfFirst { muKeyEqual(it.first,k) }
    fun Set(k: MuKey,v: Double): MuKeyMap {val key=if(k.kind==0&&(k.value as Double)==0.0)muKeyNumber(0.0)else k;val i=index(key);if(i<0){check(serial<Long.MAX_VALUE);entries.add(Triple(key,v,serial++))}else entries[i]=Triple(entries[i].first,v,entries[i].third);return this}
    fun Has(k: MuKey): Boolean = index(k)>=0
    fun Get(k: MuKey): Double {val i=index(k);check(i>=0);return entries[i].second}
    fun Delete(k: MuKey): Boolean {val i=index(k);if(i<0)return false;entries.removeAt(i);return true}
    fun Clear(){entries.clear()}
    fun Size(): Double = entries.size.toDouble()
    fun KeyIterator(): MuKeyIterator = MuKeyIterator(this)
    fun ValueIterator(): MuNumberIterator = MuNumberIterator(this,true)
}
class MuKeyValueMap {
    internal val entries=mutableListOf<Triple<MuKey,MuKey,Long>>()
    private var serial=0L
    private fun index(k: MuKey): Int = entries.indexOfFirst { muKeyEqual(it.first,k) }
    fun Set(k: MuKey,v: MuKey): MuKeyValueMap {val key=if(k.kind==0&&(k.value as Double)==0.0)muKeyNumber(0.0)else k;val i=index(key);if(i<0){check(serial<Long.MAX_VALUE);entries.add(Triple(key,v,serial++))}else entries[i]=Triple(entries[i].first,v,entries[i].third);return this}
    fun Has(k: MuKey): Boolean = index(k)>=0
    fun Get(k: MuKey): MuKey {val i=index(k);check(i>=0);return entries[i].second}
    fun Delete(k: MuKey): Boolean {val i=index(k);if(i<0)return false;entries.removeAt(i);return true}
    fun Clear(){entries.clear()}
    fun Size(): Double = entries.size.toDouble()
    fun KeyIterator(): MuKeyIterator = MuKeyIterator(null,this)
    fun ValueIterator(): MuKeyIterator = MuKeyIterator(null,this,true)
    fun Lookup(k:MuKey):MuKey = entries.getOrNull(index(k))?.second ?: muKeyUndefined()
}
class MuKeyStep(val Value: MuKey=muKeyUndefined(),val Done: Boolean=true)
class MuKeyIterator(private var owner: MuKeyMap?,private var boxed:MuKeyValueMap?=null,private val values:Boolean=false) {
    private var cursor=0L
    private var done=false
    private var keepAlive: Any?=null
    fun KeepAlive(value: Any): MuKeyIterator {keepAlive=value;return this}
    fun Next(): MuKeyStep {
        if(!done) {
            for(e in boxed?.entries ?: emptyList()) if(e.third>=cursor) {
                cursor=e.third+1
                return MuKeyStep(if(values)e.second else e.first,false)
            }
            for(e in owner?.entries ?: emptyList()) if(e.third>=cursor) {
                cursor=e.third+1
                return MuKeyStep(e.first,false)
            }
        }
        done=true;owner=null;boxed=null;keepAlive=null
        return MuKeyStep()
    }
    fun Remaining(): MutableList<MuKey> {val r=mutableListOf<MuKey>();while(true){val s=Next();if(s.Done)return r;r.add(s.Value)}}
}
class MuKeySet(values: MutableList<MuKey> = mutableListOf()) {
    private val data=MuKeyMap()
    init {values.forEach{Add(it)}}
    fun Add(v: MuKey): MuKeySet {data.Set(v,0.0);return this}
    fun Has(v: MuKey): Boolean = data.Has(v)
    fun Delete(v: MuKey): Boolean = data.Delete(v)
    fun Clear(){data.Clear()}
    fun Size(): Double = data.Size()
    fun KeyIterator(): MuKeyIterator = data.KeyIterator().KeepAlive(this)
    fun ValueIterator(): MuKeyIterator = KeyIterator()
}

class MuNumberMap {
    internal val entries = mutableListOf<Triple<Double,Double,Long>>()
    private var serial = 0L
    private fun index(key: Double): Int = entries.indexOfFirst { it.first == key || it.first.isNaN() && key.isNaN() }
    fun Set(key: Double, value: Double): MuNumberMap { val k=if(key==0.0) 0.0 else key; val i=index(k); if(i<0) { check(serial<Long.MAX_VALUE); entries.add(Triple(k,value,serial++)) } else entries[i]=Triple(k,value,entries[i].third); return this }
    fun Has(key: Double): Boolean = index(key)>=0
    fun Get(key: Double): Double { val i=index(key); check(i>=0); return entries[i].second }
    fun Delete(key: Double): Boolean { val i=index(key); if(i<0) return false; entries.removeAt(i); return true }
    fun Clear() { entries.clear() }
    fun Size(): Double = entries.size.toDouble()
    fun Keys(): MutableList<Double> = entries.map { it.first }.toMutableList()
    fun Values(): MutableList<Double> = entries.map { it.second }.toMutableList()
    fun KeyIterator(): MuNumberIterator = MuNumberIterator(this,false)
    fun ValueIterator(): MuNumberIterator = MuNumberIterator(this,true)
}
class MuNumberStep(val Value: Double = 0.0, val Done: Boolean = true)
class MuNumberIterator(private var owner: Any?, private val values: Boolean) {
    private var keepAlive: Any?=null
    fun KeepAlive(value: Any): MuNumberIterator { keepAlive=value; return this }
    private var cursor=0L
    private var done=false
    fun Next(): MuNumberStep {
        if(!done) when(val source=owner) {
            is MuNumberMap -> for(e in source.entries) if(e.third>=cursor) {cursor=e.third+1;return MuNumberStep(if(values)e.second else e.first,false)}
            is MuKeyMap -> for(e in source.entries) if(e.third>=cursor) {cursor=e.third+1;return MuNumberStep(e.second,false)}
        }
        done=true; owner=null; keepAlive=null; return MuNumberStep()
    }
    fun Remaining(): MutableList<Double> { val result=mutableListOf<Double>(); while(true) { val step=Next(); if(step.Done)return result; result.add(step.Value) } }
}
class MuNumberSet(values: MutableList<Double> = mutableListOf()) {
    private val data=MuNumberMap()
    init { values.forEach { Add(it) } }
    fun Add(value: Double): MuNumberSet { data.Set(value,value); return this }
    fun Has(value: Double): Boolean = data.Has(value)
    fun Delete(value: Double): Boolean = data.Delete(value)
    fun Clear() { data.Clear() }
    fun Size(): Double = data.Size()
    fun Keys(): MutableList<Double> = data.Keys()
    fun Values(): MutableList<Double> = data.Keys()
    fun KeyIterator(): MuNumberIterator = data.KeyIterator().KeepAlive(this)
    fun ValueIterator(): MuNumberIterator = KeyIterator()
}
class MuBooleanStep(val Value: Boolean = false, val Done: Boolean = true)
class MuBooleanIterator(private val source: MuNumberIterator) {
    fun KeepAlive(value: Any): MuBooleanIterator { source.KeepAlive(value); return this }
    fun Next(): MuBooleanStep { val step=source.Next(); return MuBooleanStep(step.Value==1.0,step.Done) }
    fun Remaining(): MutableList<Boolean> = source.Remaining().map { it==1.0 }.toMutableList()
}
class MuBooleanMap {
    private val data=MuNumberMap()
    fun Set(key: Boolean,value: Double): MuBooleanMap { data.Set(if(key)1.0 else 0.0,value); return this }
    fun Has(key: Boolean): Boolean = data.Has(if(key)1.0 else 0.0)
    fun Get(key: Boolean): Double = data.Get(if(key)1.0 else 0.0)
    fun Delete(key: Boolean): Boolean = data.Delete(if(key)1.0 else 0.0)
    fun Clear() { data.Clear() }
    fun Size(): Double = data.Size()
    fun Keys(): MutableList<Boolean> = data.Keys().map { it==1.0 }.toMutableList()
    fun Values(): MutableList<Double> = data.Values()
    fun KeyIterator(): MuBooleanIterator = MuBooleanIterator(data.KeyIterator().KeepAlive(this))
    fun ValueIterator(): MuNumberIterator = data.ValueIterator().KeepAlive(this)
}
class MuBooleanSet(values: MutableList<Boolean> = mutableListOf()) {
    private val data=MuBooleanMap()
    init { values.forEach { Add(it) } }
    fun Add(value: Boolean): MuBooleanSet { data.Set(value,0.0); return this }
    fun Has(value: Boolean): Boolean = data.Has(value)
    fun Delete(value: Boolean): Boolean = data.Delete(value)
    fun Clear() { data.Clear() }
    fun Size(): Double = data.Size()
    fun Keys(): MutableList<Boolean> = data.Keys()
    fun Values(): MutableList<Boolean> = data.Keys()
    fun KeyIterator(): MuBooleanIterator = data.KeyIterator().KeepAlive(this)
    fun ValueIterator(): MuBooleanIterator = KeyIterator()
}

class MuObject { val fields=mutableListOf<MuProperty>();var prototype:MuObject?=null;var extensible=true }
private val muObjectPrototype=muKeyReference(MuObject())
class MuProperty(val key:MuKey){var value=muKeyUndefined();var getter=muKeyUndefined();var setter=muKeyUndefined();var accessor=false;var writable=true;var enumerable=true;var configurable=true}
class MuArrayObject(values: MutableList<MuKey>) { val values=values.toMutableList() }
class MuMethod(val Call: (MuKey)->MuKey,val Invoke:(MuKey,MutableList<MuKey>)->MuKey={receiver,_->Call(receiver)}){var Home:MuKey?=null}
private fun muMethodWithArguments(invoke:(MuKey,MutableList<MuKey>)->MuKey):MuMethod=MuMethod({invoke(it,mutableListOf())},invoke)
private fun muArgument(args:MutableList<MuKey>,index:Int):MuKey=args.getOrNull(index)?:muKeyUndefined()
private fun muBeforeNativeInvoke(method:MuKey,receiver:MuKey,args:MutableList<MuKey>):MuKey {check(method.kind==5&&method.value is MuMethod);return method.value.Invoke(receiver,args)}
private fun muKeyToNumber(k:MuKey):Double {check(k.kind==0);return k.value as Double}
private fun muKeyToBoolean(k:MuKey):Boolean {check(k.kind==1);return k.value as Boolean}
private fun muKeyToString(k:MuKey):MuString {check(k.kind==2);return k.value as MuString}
private fun muTruthy(k:MuKey):Boolean = when(k.kind){0->(k.value as Double)!=0.0 && !k.value.isNaN();1->k.value as Boolean;2->(k.value as MuString).Length()!=0.0;3,4->false;else->true}
private fun muName(s:String):MuKey=muKeyString(MuString.FromText(s))
private fun muPropertyKey(k:MuKey):MuKey {if(k.kind==2||k.kind==7)return k;if(k.kind==0){val n=k.value as Double;if(n.isFinite()&&n>=0.0&&n<1e9&&n==n.toLong().toDouble())return muName(n.toLong().toString())};error("Unsupported property key")}
private fun muDataObject(obj:MuKey):MuObject {check(obj.kind==5&&obj.value is MuObject){"Expected data object"};return obj.value}
private fun muObjectOwn(data:MuObject,key:MuKey):MuProperty?=data.fields.firstOrNull{muKeyEqual(it.key,key)}
private fun muObjectFind(data:MuObject,key:MuKey):MuProperty?{var cursor:MuObject?=data;while(cursor!=null){val found=muObjectOwn(cursor,key);if(found!=null)return found;cursor=cursor.prototype};return null}
private fun muGetPrototypeOf(obj:MuKey):MuKey=muDataObject(obj).prototype?.let{muKeyReference(it)}?:muKeyNull()
private fun muLegacySetPrototypeOf(obj:MuKey,proto:MuKey):MuKey {val data=muDataObject(obj);val parent=if(proto.kind==3)null else muDataObject(proto);check(data!==muObjectPrototype.value||parent==null){"Immutable Object.prototype"};var cursor=parent;while(cursor!=null){check(cursor!==data){"Cyclic prototype"};cursor=cursor.prototype};data.prototype=parent;return obj}
private fun muObjectCreate(proto:MuKey):MuKey=muSetPrototypeOf(muKeyReference(MuObject()),proto)
private fun muObjectHasOwn(obj:MuKey,key:MuKey):Boolean=muObjectOwn(muDataObject(obj),muPropertyKey(key))!=null
private fun muObjectDefine(obj:MuKey,raw:MuKey,value:MuKey,mode:Int){if(mode==3){if(value.kind==3||value.kind==5)muSetPrototypeOf(obj,value);return};val data=muDataObject(obj);val key=muPropertyKey(raw);val old=muObjectOwn(data,key);val prop=if(mode==0||old==null||!old.accessor){val fresh=MuProperty(key);if(old==null)data.fields.add(fresh) else data.fields[data.fields.indexOf(old)]=fresh;fresh}else old;if(mode==0){prop.value=value;return};check(value.kind==5&&value.value is MuMethod);prop.accessor=true;if(mode==1)prop.getter=value else prop.setter=value}
private fun muObjectBuild(defs:MutableList<MuKey>):MuKey {val obj=muObjectCreate(muObjectPrototype);for(i in defs.indices step 3){var mode=muKeyToNumber(defs[i]).toInt();val value=defs[i+2];if(mode>=4){val method=value.value as MuMethod;if(method.Home==null)method.Home=obj;mode-=4};muObjectDefine(obj,defs[i+1],value,mode)};return obj}
private fun muLegacyObjectGet(obj:MuKey,raw:MuKey):MuKey {
    check(obj.kind==5){"Expected object"};val key=muPropertyKey(raw);val data=obj.value
    if(data is MuArrayObject){if(muKeyEqual(key,muName("length")))return muKeyNumber(data.values.size.toDouble());for((i,v) in data.values.withIndex())if(muKeyEqual(key,muName(i.toString())))return v;return muKeyUndefined()}
    val prop=muObjectFind(muDataObject(obj),key)?:return muKeyUndefined();if(!prop.accessor)return prop.value
    return if(prop.getter.Nullish())muKeyUndefined() else muInvokeMethod(prop.getter,obj,mutableListOf())
}
private fun muLegacyObjectSet(obj:MuKey,raw:MuKey,value:MuKey):MuKey {check(obj.kind==5);val data=obj.value;val key=muPropertyKey(raw);if(data is MuArrayObject){for(i in data.values.indices)if(muKeyEqual(key,muName(i.toString()))){data.values[i]=value;return value};error("Only existing dense array elements can be assigned")};val prop=muObjectFind(muDataObject(obj),key);if(prop!=null&&prop.accessor){check(!prop.setter.Nullish()){"Property has no setter"};muInvokeMethod(prop.setter,obj,mutableListOf(value));return value};muObjectDefine(obj,key,value,0);return value}
private fun muPairAt(obj:MuKey,key:MuKey):MuKey {check(obj.kind==5&&obj.value is MuArrayObject);return muObjectGet(obj,key)}
private fun muObjectNew(pairs:MutableList<MuKey>):MuKey {val obj=muObjectCreate(muObjectPrototype);for(i in pairs.indices step 2)muObjectDefine(obj,pairs[i],pairs[i+1],0);return obj}
private fun muObjectResolve(obj:MuKey,key:MuKey):MuKey {if(obj.kind==5&&obj.value !is MuObject){if(key.kind==7)return muKeyReference(MuMethod({muKeyReference(muObjectIterator(it))}));if((obj.value is MuGeneralIterator||obj.value is MuNumberIterator||obj.value is MuBooleanIterator||obj.value is MuKeyIterator)&&muKeyEqual(key,muName("next")))return muKeyReference(MuMethod({val step=muObjectIterator(it).Next();muObjectNew(mutableListOf(muName("value"),step.Value,muName("done"),muKeyBoolean(step.Done)))}))};return muObjectGet(obj,key)}
private fun muObjectCall(obj:MuKey,key:MuKey):MuKey=muInvokeMethod(muObjectResolve(obj,key),obj,mutableListOf())
private fun muObjectUpdate(obj:MuKey,key:MuKey,op:Int,rhs:()->MuKey):MuKey {val old=muKeyToNumber(muObjectGet(obj,key));val right=muKeyToNumber(rhs());val result=muKeyNumber(when(op){1,5->old+right;2,6->old-right;3->old*right;else->old/right});muObjectSet(obj,key,result);return if(op>=5)muKeyNumber(old)else result}
class MuGeneralIterator(next:()->MuKeyStep,close:(()->Unit)?=null) {
    private var nextValue:(()->MuKeyStep)?=next
    private var closeValue:(()->Unit)?=close
    private var active=true
    private var keepAlive:Any?=null
    fun KeepAlive(owner:Any):MuGeneralIterator {keepAlive=owner;return this}
    fun Next():MuKeyStep {if(!active)return MuKeyStep();val step=try{nextValue!!()}catch(e:Throwable){active=false;nextValue=null;closeValue=null;keepAlive=null;throw e};if(step.Done){active=false;nextValue=null;closeValue=null;keepAlive=null};return step}
    fun Close(){if(active&&closeValue!=null){val close=closeValue;active=false;nextValue=null;closeValue=null;keepAlive=null;close?.invoke()}}
    fun Remaining():MutableList<MuKey>{val r=mutableListOf<MuKey>();while(true){val s=Next();if(s.Done)return r;r.add(s.Value)}}
}
private fun muIteratorClose(iterator:Any){if(iterator is MuGeneralIterator)iterator.Close()}
private fun muBeforeBridgeObjectIterator(obj:MuKey):MuGeneralIterator {
    if(obj.kind==5&&obj.value is MuArrayObject)return muArrayIteratorKeyArray(obj.value.values).KeepAlive(obj)
    when(val data=obj.value){is MuGeneralIterator->return data;is MuNumberMap->return muEntries(data);is MuBooleanMap->return muEntries(data);is MuKeyMap->return muEntries(data);is MuKeyValueMap->return muEntries(data);is MuNumberSet->return muBoxIterator(data.KeyIterator());is MuBooleanSet->return muBoxIterator(data.KeyIterator());is MuKeySet->return muBoxIterator(data.KeyIterator());is MuNumberIterator->return muBoxIterator(data);is MuBooleanIterator->return muBoxIterator(data);is MuKeyIterator->return muBoxIterator(data)}
    val iterator=muObjectCall(obj,MuKey(7));if(iterator.value is MuGeneralIterator||iterator.value is MuNumberIterator||iterator.value is MuBooleanIterator||iterator.value is MuKeyIterator)return muObjectIterator(iterator);check(iterator.kind==5&&iterator.value is MuObject)
    val method=muObjectGet(iterator,muName("next"));check(method.kind==5&&method.value is MuMethod)
    return MuGeneralIterator({val step=method.value.Call(iterator);check(step.kind==5&&step.value is MuObject);val done=muTruthy(muObjectGet(step,muName("done")));MuKeyStep(if(done)muKeyUndefined()else muObjectGet(step,muName("value")),done)},{val ret=muObjectGet(iterator,muName("return"));if(!ret.Nullish()){check(ret.kind==5&&ret.value is MuMethod);val result=ret.value.Call(iterator);check(result.kind==5){"Iterator.return must return an object"}}})
}
private fun muEntryIterator(next:()->MuKeyStep,value:(MuKey)->MuKey):MuGeneralIterator=MuGeneralIterator({val s=next();if(s.Done)MuKeyStep()else MuKeyStep(muKeyReference(MuArrayObject(mutableListOf(s.Value,value(s.Value)))),false)})
private fun muEntries(owner:MuNumberMap):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({val s=it.Next();MuKeyStep(muKeyNumber(s.Value),s.Done)},{muKeyNumber(owner.Get(muKeyToNumber(it)))})}
private fun muEntries(owner:MuBooleanMap):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({val s=it.Next();MuKeyStep(muKeyBoolean(s.Value),s.Done)},{muKeyNumber(owner.Get(muKeyToBoolean(it)))})}
private fun muEntries(owner:MuKeyValueMap):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({it.Next()},{owner.Get(it)})}
private fun muEntries(owner:MuKeyMap):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({it.Next()},{muKeyNumber(owner.Get(it))})}
private fun muEntries(owner:MuNumberSet):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({val s=it.Next();MuKeyStep(muKeyNumber(s.Value),s.Done)},{it})}
private fun muEntries(owner:MuBooleanSet):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({val s=it.Next();MuKeyStep(muKeyBoolean(s.Value),s.Done)},{it})}
private fun muEntries(owner:MuKeySet):MuGeneralIterator {val it=owner.KeyIterator();return muEntryIterator({it.Next()},{it})}

private fun muDiv(a: Double, b: Double): Double = a / b
private fun muSqrt(x: Double): Double = sqrt(x)
private fun muFloor(x: Double): Double = floor(x)
private fun muCeil(x: Double): Double = ceil(x)
private fun muTrunc(x: Double): Double = if (x < 0.0) ceil(x) else floor(x)
private fun muAbs(x: Double): Double = abs(x)
private fun muSign(x: Double): Double = if (x.isNaN() || x == 0.0) x else if (x < 0.0) -1.0 else 1.0
private fun muRound(x: Double): Double {
    if (!x.isFinite() || x == 0.0) return x
    if (x >= -0.5 && x < 0.0) return -0.0
    val base = floor(x)
    return base + if (x - base >= 0.5) 1.0 else 0.0
}
private fun muMin(vararg values: Double): Double {
    var result = Double.POSITIVE_INFINITY
    for (x in values) {
        if (x.isNaN()) return Double.NaN
        if (x < result || (x == 0.0 && result == 0.0 && x.toRawBits() < 0L)) result = x
    }
    return result
}
private fun muMax(vararg values: Double): Double {
    var result = Double.NEGATIVE_INFINITY
    for (x in values) {
        if (x.isNaN()) return Double.NaN
        if (x > result || (x == 0.0 && result == 0.0 && x.toRawBits() >= 0L)) result = x
    }
    return result
}

fun MuObjectFromEntries(pairs:MutableList<MuKey>):MuKey = muObjectNew(pairs)
fun MuArrayFromValues(values:MutableList<MuKey>):MuKey = muKeyReference(MuArrayObject(values))

private fun<T> muArrayIterator(values:MutableList<T>,box:(T)->MuKey):MuGeneralIterator {var index=0;return MuGeneralIterator({if(index>=values.size)MuKeyStep()else MuKeyStep(box(values[index++]),false)})}
private fun muArrayIteratorNumberArray(v:MutableList<Double>):MuGeneralIterator = muArrayIterator(v,::muKeyNumber)
private fun muArrayIteratorBooleanArray(v:MutableList<Boolean>):MuGeneralIterator = muArrayIterator(v,::muKeyBoolean)
private fun muArrayIteratorKeyArray(v:MutableList<MuKey>):MuGeneralIterator = muArrayIterator(v,{it})

private fun muBoxIterator(it:MuNumberIterator):MuGeneralIterator=MuGeneralIterator({val s=it.Next();MuKeyStep(muKeyNumber(s.Value),s.Done)}).KeepAlive(it)
private fun muBoxIterator(it:MuBooleanIterator):MuGeneralIterator=MuGeneralIterator({val s=it.Next();MuKeyStep(muKeyBoolean(s.Value),s.Done)}).KeepAlive(it)
private fun muBoxIterator(it:MuKeyIterator):MuGeneralIterator=MuGeneralIterator({it.Next()}).KeepAlive(it)

private fun muInstallObjectPrototype():Boolean {
    muObjectDefine(muObjectPrototype,muName("__proto__"),muKeyReference(MuMethod(::muGetPrototypeOf)),1)
    muObjectDefine(muObjectPrototype,muName("__proto__"),muKeyReference(muMethodWithArguments({receiver,args->val value=muArgument(args,0);if(value.kind==3||value.kind==5)muSetPrototypeOf(receiver,value);muKeyUndefined()})),2)
    muObjectDefine(muObjectPrototype,muName("hasOwnProperty"),muKeyReference(muMethodWithArguments({receiver,args->muKeyBoolean(muObjectHasOwn(receiver,muArgument(args,0)))})),0)
    return true
}
private val muObjectPrototypeInstalled=muInstallObjectPrototype()

private fun muMethodWithHome(body:(MuKey,MutableList<MuKey>,MuKey)->MuKey):MuMethod {lateinit var method:MuMethod;method=MuMethod({body(it,mutableListOf(),method.Home?:muKeyUndefined())},{receiver,args->body(receiver,args,method.Home?:muKeyUndefined())});return method}
class MuParameterScope(count:Int,val label:String="parameter"){val values=MutableList(count){muKeyUndefined()};val ready=MutableList(count){false}}
private fun muParameterGet(scope:MuParameterScope,index:Int):MuKey{check(scope.ready[index]){"Uninitialized "+scope.label};return scope.values[index]}
private fun muParameterSet(scope:MuParameterScope,index:Int,value:MuKey){scope.values[index]=value;scope.ready[index]=true}
private fun muRestArguments(args:MutableList<MuKey>,index:Int):MuKey=muKeyReference(MuArrayObject(args.drop(index).toMutableList()))
private fun muNumericUpdate(old:MuKey,right:MuKey,op:Int):MuKey {val x=muKeyToNumber(old);val y=muKeyToNumber(right);return muKeyNumber(when(op){1,5->x+y;2,6->x-y;3->x*y;else->x/y})}
private fun muParameterUpdate(scope:MuParameterScope,index:Int,op:Int,rhs:()->MuKey):MuKey{val old=muParameterGet(scope,index);val value=if(op==0)rhs()else muNumericUpdate(old,rhs(),op);muParameterSet(scope,index,value);return if(op>=5)old else value}
private fun muSameValue(a:MuKey,b:MuKey):Boolean {if(a.kind==0&&b.kind==0&&(a.value as Double)==0.0&&(b.value as Double)==0.0)return a.value.toBits()==b.value.toBits();return muKeyEqual(a,b)}
private fun muReflectGet(obj:MuKey,key:MuKey,receiver:MuKey):MuKey {check(obj.kind==5){"Expected object"};val prop=muObjectFind(muDataObject(obj),muPropertyKey(key))?:return muKeyUndefined();return if(!prop.accessor)prop.value else if(prop.getter.Nullish())muKeyUndefined()else muInvokeMethod(prop.getter,receiver,mutableListOf())}
private fun muBeforeBridgeObjectGet(obj:MuKey,key:MuKey):MuKey=if(obj.kind==5&&obj.value is MuArrayObject)muLegacyObjectGet(obj,key)else muReflectGet(obj,key,obj)
private fun muDescriptor(desc:MuKey):MutableMap<String,MuKey>{val data=muDataObject(desc);val result=mutableMapOf<String,MuKey>();for(name in listOf("enumerable","configurable","value","writable","get","set")){val key=muName(name);if(muObjectFind(data,key)==null)continue;val value=muObjectGet(desc,key);if(name=="get"||name=="set")check(value.kind==4||muIsCallable(value)){"Invalid accessor"};result[name]=if(name in listOf("enumerable","configurable","writable"))muKeyBoolean(muTruthy(value))else value};check(!(result.keys.any{it=="get"||it=="set"}&&result.keys.any{it=="value"||it=="writable"})){"Mixed descriptor"};return result}
private fun muApplyDescriptor(obj:MuKey,raw:MuKey,desc:Map<String,MuKey>):Boolean {
 val data=muDataObject(obj);val key=muPropertyKey(raw);val old=muObjectOwn(data,key);val acc=desc.containsKey("get")||desc.containsKey("set");val hasData=desc.containsKey("value")||desc.containsKey("writable")
 if(old==null&&!data.extensible)return false
 if(old!=null&&!old.configurable){if(desc["configurable"]?.value==true)return false;if(desc.containsKey("enumerable")&&desc["enumerable"]!!.value!=old.enumerable)return false;if((acc||hasData)&&acc!=old.accessor)return false;if(!old.accessor&&!old.writable){if(desc["writable"]?.value==true)return false;if(desc.containsKey("value")&&!muSameValue(desc["value"]!!,old.value))return false};if(old.accessor){if(desc.containsKey("get")&&!muSameValue(desc["get"]!!,old.getter))return false;if(desc.containsKey("set")&&!muSameValue(desc["set"]!!,old.setter))return false}}
 val prop=MuProperty(key);prop.writable=false;prop.enumerable=false;prop.configurable=false
 if(old!=null){prop.value=old.value;prop.getter=old.getter;prop.setter=old.setter;prop.accessor=old.accessor;prop.writable=old.writable;prop.enumerable=old.enumerable;prop.configurable=old.configurable}
 if((acc||hasData)&&acc!=prop.accessor){prop.accessor=acc;prop.value=muKeyUndefined();prop.getter=muKeyUndefined();prop.setter=muKeyUndefined();prop.writable=false};if(acc)prop.accessor=true
 for((name,value)in desc)when(name){"value"->prop.value=value;"get"->prop.getter=value;"set"->prop.setter=value;"writable"->prop.writable=value.value as Boolean;"enumerable"->prop.enumerable=value.value as Boolean;"configurable"->prop.configurable=value.value as Boolean}
 if(old==null)data.fields.add(prop)else data.fields[data.fields.indexOf(old)]=prop;return true
}
private fun muReflectSet(obj:MuKey,raw:MuKey,value:MuKey,receiver:MuKey):Boolean {val data=muDataObject(obj);val key=muPropertyKey(raw);val prop=muObjectFind(data,key);if(prop!=null&&prop.accessor){if(prop.setter.Nullish())return false;muInvokeMethod(prop.setter,receiver,mutableListOf(value));return true};if(prop!=null&&!prop.writable)return false;if(receiver.kind!=5||receiver.value !is MuObject)return false;val own=muObjectOwn(receiver.value,key);if(own!=null&&(own.accessor||!own.writable))return false;val desc=mutableMapOf("value" to value);if(own==null){desc["writable"]=muKeyBoolean(true);desc["enumerable"]=muKeyBoolean(true);desc["configurable"]=muKeyBoolean(true)};return muApplyDescriptor(receiver,key,desc)}
private fun muBeforeBridgeObjectSet(obj:MuKey,key:MuKey,value:MuKey):MuKey {if(obj.kind==5&&obj.value is MuArrayObject)return muLegacyObjectSet(obj,key,value);check(muReflectSet(obj,key,value,obj)){"Cannot assign property"};return value}
private fun muTrySetPrototypeOf(obj:MuKey,proto:MuKey):Boolean {val data=muDataObject(obj);val parent=if(proto.kind==3)null else muDataObject(proto);if(data.prototype===parent)return true;if(!data.extensible||data===muObjectPrototype.value)return false;var cursor=parent;while(cursor!=null){if(cursor===data)return false;cursor=cursor.prototype};data.prototype=parent;return true}
private fun muSetPrototypeOf(obj:MuKey,proto:MuKey):MuKey {check(muTrySetPrototypeOf(obj,proto)){"Cannot set prototype"};return obj}
private fun muOwnKeys(obj:MuKey,mode:Int=0):MutableList<MuKey>{val fields=muDataObject(obj).fields.filter{(mode!=1||it.enumerable)&&((mode!=1&&mode!=2)||it.key.kind==2)&&(mode!=3||it.key.kind==7)};val numeric=fields.filter{it.key.kind==2&&(it.key.value as MuString).Index()!=null}.sortedBy{(it.key.value as MuString).Index()};return (numeric+fields.filter{it.key.kind==2&&(it.key.value as MuString).Index()==null}+fields.filter{it.key.kind==7}).map{it.key}.toMutableList()}
private fun muOwnDescriptor(obj:MuKey,key:MuKey):MuKey {val p=muObjectOwn(muDataObject(obj),muPropertyKey(key))?:return muKeyUndefined();val pairs=if(p.accessor)mutableListOf(muName("get"),p.getter,muName("set"),p.setter)else mutableListOf(muName("value"),p.value,muName("writable"),muKeyBoolean(p.writable));pairs.addAll(listOf(muName("enumerable"),muKeyBoolean(p.enumerable),muName("configurable"),muKeyBoolean(p.configurable)));return muObjectNew(pairs)}
private fun muDefineProperties(obj:MuKey,descriptors:MuKey):MuKey {muDataObject(obj);val data=muDataObject(descriptors);val prepared=mutableListOf<Pair<MuKey,Map<String,MuKey>>>();for(key in muOwnKeys(descriptors)){val p=muObjectOwn(data,key);if(p!=null&&p.enumerable)prepared.add(Pair(key,muDescriptor(muObjectGet(descriptors,key))))};for((key,desc)in prepared)check(muApplyDescriptor(obj,key,desc)){"Cannot define property"};return obj}
private fun muBeforeBridgeApiArray(value:MuKey):MutableList<MuKey>{check(value.kind==5&&value.value is MuArrayObject);return value.value.values}
private fun muObjectApi(op:Int,args:MutableList<MuKey>):MuKey {
 val a=muArgument(args,0);val b=muArgument(args,1);val c=muArgument(args,2)
 when(op){0->{val obj=muObjectCreate(a);return if(b.kind==4)obj else muDefineProperties(obj,b)};1,24->return muGetPrototypeOf(a);2->return muSetPrototypeOf(a,b);3->return muKeyBoolean(muObjectHasOwn(a,b));4,21->{muDataObject(a);val key=muPropertyKey(b);val desc=muDescriptor(c);val ok=muApplyDescriptor(a,key,desc);if(op==4)check(ok){"Cannot define property"};return if(op==4)a else muKeyBoolean(ok)};5->return muDefineProperties(a,b);6,22->return muOwnDescriptor(a,b);7->{val pairs=mutableListOf<MuKey>();for(key in muOwnKeys(a)){pairs.add(key);pairs.add(muOwnDescriptor(a,key))};return muObjectNew(pairs)};8,9,10,23->return muKeyReference(MuArrayObject(muOwnKeys(a,when(op){8->1;9->2;10->3;else->0})));11,26->{muDataObject(a).extensible=false;return if(op==11)a else muKeyBoolean(true)};12,27->return muKeyBoolean(muDataObject(a).extensible);13,14->{val data=muDataObject(a);for(p in data.fields){p.configurable=false;if(op==14&&!p.accessor)p.writable=false};data.extensible=false;return a};15,16->{val data=muDataObject(a);return muKeyBoolean(!data.extensible&&data.fields.all{!it.configurable&&(op==15||it.accessor||!it.writable)})};17->return muReflectGet(a,b,if(args.size>2)c else a);18->return muKeyBoolean(muReflectSet(a,b,c,if(args.size>3)args[3]else a));19->return muKeyBoolean(muObjectFind(muDataObject(a),muPropertyKey(b))!=null);20->{val data=muDataObject(a);val p=muObjectOwn(data,muPropertyKey(b));if(p==null)return muKeyBoolean(true);if(!p.configurable)return muKeyBoolean(false);data.fields.remove(p);return muKeyBoolean(true)};25->return muKeyBoolean(muTrySetPrototypeOf(a,b));28->return muInvokeMethod(a,b,muApiArray(c).toMutableList())};error("Unsupported object API")
}
private fun muSuperGet(home:MuKey,receiver:MuKey,key:MuKey):MuKey=muReflectGet(muGetPrototypeOf(home),key,receiver)
private fun muSuperSet(base:MuKey,key:MuKey,value:MuKey,receiver:MuKey):MuKey {check(muReflectSet(base,key,value,receiver)){"Cannot assign super property"};return value}
private fun muSuperUpdate(home:MuKey,receiver:MuKey,key:MuKey,op:Int,rhs:()->MuKey):MuKey {val base=muGetPrototypeOf(home);val old=muReflectGet(base,key,receiver);val value=muNumericUpdate(old,rhs(),op);muSuperSet(base,key,value,receiver);return if(op>=5)old else value}
private val muDescriptorIntrinsicsInstalled=run{for(p in (muObjectPrototype.value as MuObject).fields)p.enumerable=false;true}


private class MuBinding(val kind:Int,val index:Int,val expression:(()->MuKey)?,val children:List<MuBinding>)
private fun muBinding(kind:Int,index:Int,expression:(()->MuKey)?,children:List<MuBinding>)=MuBinding(kind,index,expression,children)
private fun muBeforeBridgeBindingObject(value:MuKey){check(!value.Nullish()){ "Cannot destructure nullish value" };check(value.kind!=5||value.value is MuObject||value.value is MuArrayObject){"Unsupported binding object"}}
private fun muBindingGet(value:MuKey,raw:MuKey):MuKey{muBindingObject(value);val key=muPropertyKey(raw);if(value.kind==5)return muObjectGet(value,key);if(value.kind==2){val text=muKeyToString(value);if(muKeyEqual(key,muName("length")))return muKeyNumber(text.Length());for(i in 0 until text.Length().toInt())if(muKeyEqual(key,muName(i.toString())))return muKeyString(MuString(intArrayOf(text.Units()[i])))};return muKeyUndefined()}
private fun muBeforeBridgeBindingKeys(value:MuKey):MutableList<MuKey>{muBindingObject(value);if(value.kind==5&&value.value is MuObject)return muOwnKeys(value);val count=if(value.kind==2)muKeyToString(value).Length().toInt() else if(value.kind==5)(value.value as MuArrayObject).values.size else 0;return (0 until count).map{muName(it.toString())}.toMutableList()}
private fun muBindingRest(value:MuKey,excluded:List<MuKey>):MuKey{val result=muObjectNew(mutableListOf());for(key in muBindingKeys(value)){if(excluded.any{muKeyEqual(it,key)})continue;if(value.kind==5&&value.value is MuObject){val prop=muObjectOwn(value.value as MuObject,key);if(prop==null||!prop.enumerable)continue};muObjectDefine(result,key,muBindingGet(value,key),0)};return result}
private class MuBindingCursor(val iterator:MuGeneralIterator,val read:((Boolean)->Unit)?=null){fun Next(value:Boolean=true):MuKeyStep{read?.invoke(value);return iterator.Next()};fun Close(){iterator.Close()}}
private fun muBindingIterator(value:MuKey):MuBindingCursor{
    if(value.kind==2){val units=muKeyToString(value).Units();val values=mutableListOf<MuKey>();var i=0;while(i<units.size){val count=if(units[i] in 0xD800..0xDBFF&&i+1<units.size&&units[i+1] in 0xDC00..0xDFFF)2 else 1;values.add(muKeyString(MuString(units.copyOfRange(i,i+count))));i+=count};return MuBindingCursor(muObjectIterator(muKeyReference(MuArrayObject(values))))}
    if(value.kind!=5||value.value !is MuObject)return MuBindingCursor(muObjectIterator(value))
    val owner=muObjectCall(value,MuKey(7));if(owner.kind==5&&(owner.value is MuGeneralIterator||owner.value is MuNumberIterator||owner.value is MuBooleanIterator||owner.value is MuKeyIterator))return MuBindingCursor(muObjectIterator(owner));muDataObject(owner);val method=muObjectGet(owner,muName("next"));check(method.kind==5&&method.value is MuMethod){"Iterator.next must be callable"};var read=true
    val iterator=MuGeneralIterator({val step=muInvokeMethod(method,owner,mutableListOf());muDataObject(step);val done=muTruthy(muObjectGet(step,muName("done")));MuKeyStep(if(!done&&read)muObjectGet(step,muName("value")) else muKeyUndefined(),done)},{val ret=muObjectGet(owner,muName("return"));if(!ret.Nullish()){val result=muInvokeMethod(ret,owner,mutableListOf());check(result.kind==5){"Iterator.return must return object"}}})
    return MuBindingCursor(iterator,{read=it})
}
private fun muBindParameter(scope:MuParameterScope,value:MuKey,plan:MuBinding){when(plan.kind){
    0->muParameterSet(scope,plan.index,value)
    1->muBindParameter(scope,if(value.kind==4)plan.expression!!() else value,plan.children[0])
    2->{muBindingObject(value);val excluded=mutableListOf<MuKey>();for(child in plan.children){if(child.kind==4)muBindParameter(scope,muBindingRest(value,excluded),child.children[0]) else {val key=muPropertyKey(child.expression!!());excluded.add(key);muBindParameter(scope,muBindingGet(value,key),child.children[0])}}}
    5->{val iterator=muBindingIterator(value);try{for(child in plan.children){if(child.kind==7){val values=mutableListOf<MuKey>();while(true){val step=iterator.Next();if(step.Done)break;values.add(step.Value)};muBindParameter(scope,muKeyReference(MuArrayObject(values)),child.children[0])}else{val step=iterator.Next(child.kind!=6);if(child.kind!=6)muBindParameter(scope,if(step.Done)muKeyUndefined() else step.Value,child)}}}catch(error:Throwable){try{iterator.Close()}catch(_:Throwable){};throw error};iterator.Close()}
    else->error("Invalid binding plan")
}}

private fun muArgumentChunk(value:MuKey,spread:Boolean):MutableList<MuKey>{if(!spread)return mutableListOf(value);val iterator=muBindingIterator(value);val values=mutableListOf<MuKey>();while(true){val step=iterator.Next();if(step.Done)return values;values.add(step.Value)}}
private fun muJoinArguments(chunks:List<MutableList<MuKey>>):MutableList<MuKey> = chunks.flatMap{it}.toMutableList()

private interface MuNativeArrayBridge {fun Length():Double;fun GetKey(i:Int):MuKey;fun SetKey(i:Int,v:MuKey):MuKey;fun Key():MuKey}

private class MuNativeNumberArray(val values:MutableList<Double>?=null,val boxed:MuArrayObject?=null,val source:MuNativeArrayBridge?=null):MuNativeArrayBridge{override fun Length()=source?.Length()?:(values?.size?:boxed!!.values.size).toDouble();override fun GetKey(i:Int):MuKey=source?.GetKey(i)?:if(values!=null)muKeyNumber(values[i]) else boxed!!.values[i];override fun SetKey(i:Int,v:MuKey):MuKey{val checked=muKeyToNumber(v);if(source!=null)source.SetKey(i,v) else if(values!=null)values[i]=checked else boxed!!.values[i]=v;return v};override fun Key():MuKey=source?.Key()?:muKeyReference(boxed?:this);fun Snapshot():MutableList<Double> =(0 until Length().toInt()).map{muKeyToNumber(GetKey(it))}.toMutableList();fun Raw():MutableList<Double>{check(source==null){"Array view cannot be exported as a raw native array"};check(boxed==null){"Boxed array view cannot be exported as a raw native array"};return values!!};fun Copy()=muNativeNumberArray(Snapshot());fun Concat(right:MuNativeNumberArray)=muNativeNumberArray((Snapshot()+right.Snapshot()).toMutableList())}
private fun muNativeNumberArray(values:MutableList<Double>)=MuNativeNumberArray(values)
private fun muKeyNumberArray(value:MuNativeNumberArray)=value.Key()
private fun muKeyToNumberArray(value:MuKey):MuNativeNumberArray{check(value.kind==5);return when(val v=value.value){is MuNativeNumberArray->v;is MuNativeArrayBridge->MuNativeNumberArray(source=v);is MuArrayObject->MuNativeNumberArray(boxed=v);else->error("Expected NumberArray")}}
fun MuKeyFromNumberArray(values:MutableList<Double>):MuKey=muKeyNumberArray(muNativeNumberArray(values))

private class MuNativeBooleanArray(val values:MutableList<Boolean>?=null,val boxed:MuArrayObject?=null,val source:MuNativeArrayBridge?=null):MuNativeArrayBridge{override fun Length()=source?.Length()?:(values?.size?:boxed!!.values.size).toDouble();override fun GetKey(i:Int):MuKey=source?.GetKey(i)?:if(values!=null)muKeyBoolean(values[i]) else boxed!!.values[i];override fun SetKey(i:Int,v:MuKey):MuKey{val checked=muKeyToBoolean(v);if(source!=null)source.SetKey(i,v) else if(values!=null)values[i]=checked else boxed!!.values[i]=v;return v};override fun Key():MuKey=source?.Key()?:muKeyReference(boxed?:this);fun Snapshot():MutableList<Boolean> =(0 until Length().toInt()).map{muKeyToBoolean(GetKey(it))}.toMutableList();fun Raw():MutableList<Boolean>{check(source==null){"Array view cannot be exported as a raw native array"};check(boxed==null){"Boxed array view cannot be exported as a raw native array"};return values!!};fun Copy()=muNativeBooleanArray(Snapshot());fun Concat(right:MuNativeBooleanArray)=muNativeBooleanArray((Snapshot()+right.Snapshot()).toMutableList())}
private fun muNativeBooleanArray(values:MutableList<Boolean>)=MuNativeBooleanArray(values)
private fun muKeyBooleanArray(value:MuNativeBooleanArray)=value.Key()
private fun muKeyToBooleanArray(value:MuKey):MuNativeBooleanArray{check(value.kind==5);return when(val v=value.value){is MuNativeBooleanArray->v;is MuNativeArrayBridge->MuNativeBooleanArray(source=v);is MuArrayObject->MuNativeBooleanArray(boxed=v);else->error("Expected BooleanArray")}}
fun MuKeyFromBooleanArray(values:MutableList<Boolean>):MuKey=muKeyBooleanArray(muNativeBooleanArray(values))

private class MuNativeKeyArray(val values:MutableList<MuKey>?=null,val boxed:MuArrayObject?=null,val source:MuNativeArrayBridge?=null):MuNativeArrayBridge{override fun Length()=source?.Length()?:(values?.size?:boxed!!.values.size).toDouble();override fun GetKey(i:Int):MuKey=source?.GetKey(i)?:if(values!=null)values[i] else boxed!!.values[i];override fun SetKey(i:Int,v:MuKey):MuKey{val checked=v;if(source!=null)source.SetKey(i,v) else if(values!=null)values[i]=checked else boxed!!.values[i]=v;return v};override fun Key():MuKey=source?.Key()?:muKeyReference(boxed?:this);fun Snapshot():MutableList<MuKey> =(0 until Length().toInt()).map{GetKey(it)}.toMutableList();fun Raw():MutableList<MuKey>{check(source==null){"Array view cannot be exported as a raw native array"};return boxed?.values?:values!!};fun Copy()=muNativeKeyArray(Snapshot());fun Concat(right:MuNativeKeyArray)=muNativeKeyArray((Snapshot()+right.Snapshot()).toMutableList())}
private fun muNativeKeyArray(values:MutableList<MuKey>)=MuNativeKeyArray(values)
private fun muKeyKeyArray(value:MuNativeKeyArray)=value.Key()
private fun muKeyToKeyArray(value:MuKey):MuNativeKeyArray{check(value.kind==5);return when(val v=value.value){is MuNativeKeyArray->v;is MuNativeArrayBridge->MuNativeKeyArray(source=v);is MuArrayObject->MuNativeKeyArray(boxed=v);else->error("Expected KeyArray")}}
fun MuKeyFromKeyArray(values:MutableList<MuKey>):MuKey=muKeyKeyArray(muNativeKeyArray(values))

private class MuNativeNumberFunction0(val Invoke:()->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeNumberFunction0(invoke:()->Double)=MuNativeNumberFunction0(invoke)
private fun muKeyNumberFunction0(value:MuNativeNumberFunction0)=value.Key()
private fun muKeyToNumberFunction0(value:MuKey):MuNativeNumberFunction0{check(value.kind==5);val f=value.value;if(f is MuNativeNumberFunction0)return f;if(muIsCallable(value))return MuNativeNumberFunction0({muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf()))},value);error("Expected NumberFunction0") }
fun MuKeyFromNumberFunction0(invoke:()->Double):MuKey=muKeyNumberFunction0(muNativeNumberFunction0(invoke))

private class MuNativeStringToString(val Invoke:(MuString)->MuString,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeStringToString(invoke:(MuString)->MuString)=MuNativeStringToString(invoke)
private fun muKeyStringToString(value:MuNativeStringToString)=value.Key()
private fun muKeyToStringToString(value:MuKey):MuNativeStringToString{check(value.kind==5);val f=value.value;if(f is MuNativeStringToString)return f;if(muIsCallable(value))return MuNativeStringToString({a0 -> muKeyToString(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyString(a0))))},value);error("Expected StringToString") }
fun MuKeyFromStringToString(invoke:(MuString)->MuString):MuKey=muKeyStringToString(muNativeStringToString(invoke))

private class MuNativeStringToNumber(val Invoke:(MuString)->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeStringToNumber(invoke:(MuString)->Double)=MuNativeStringToNumber(invoke)
private fun muKeyStringToNumber(value:MuNativeStringToNumber)=value.Key()
private fun muKeyToStringToNumber(value:MuKey):MuNativeStringToNumber{check(value.kind==5);val f=value.value;if(f is MuNativeStringToNumber)return f;if(muIsCallable(value))return MuNativeStringToNumber({a0 -> muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyString(a0))))},value);error("Expected StringToNumber") }
fun MuKeyFromStringToNumber(invoke:(MuString)->Double):MuKey=muKeyStringToNumber(muNativeStringToNumber(invoke))

private class MuNativeStringToBoolean(val Invoke:(MuString)->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeStringToBoolean(invoke:(MuString)->Boolean)=MuNativeStringToBoolean(invoke)
private fun muKeyStringToBoolean(value:MuNativeStringToBoolean)=value.Key()
private fun muKeyToStringToBoolean(value:MuKey):MuNativeStringToBoolean{check(value.kind==5);val f=value.value;if(f is MuNativeStringToBoolean)return f;if(muIsCallable(value))return MuNativeStringToBoolean({a0 -> muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyString(a0))))},value);error("Expected StringToBoolean") }
fun MuKeyFromStringToBoolean(invoke:(MuString)->Boolean):MuKey=muKeyStringToBoolean(muNativeStringToBoolean(invoke))

private class MuNativeNumberToString(val Invoke:(Double)->MuString,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeNumberToString(invoke:(Double)->MuString)=MuNativeNumberToString(invoke)
private fun muKeyNumberToString(value:MuNativeNumberToString)=value.Key()
private fun muKeyToNumberToString(value:MuKey):MuNativeNumberToString{check(value.kind==5);val f=value.value;if(f is MuNativeNumberToString)return f;if(muIsCallable(value))return MuNativeNumberToString({a0 -> muKeyToString(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0))))},value);error("Expected NumberToString") }
fun MuKeyFromNumberToString(invoke:(Double)->MuString):MuKey=muKeyNumberToString(muNativeNumberToString(invoke))

private class MuNativeBooleanToString(val Invoke:(Boolean)->MuString,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanToString(invoke:(Boolean)->MuString)=MuNativeBooleanToString(invoke)
private fun muKeyBooleanToString(value:MuNativeBooleanToString)=value.Key()
private fun muKeyToBooleanToString(value:MuKey):MuNativeBooleanToString{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanToString)return f;if(muIsCallable(value))return MuNativeBooleanToString({a0 -> muKeyToString(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyBoolean(a0))))},value);error("Expected BooleanToString") }
fun MuKeyFromBooleanToString(invoke:(Boolean)->MuString):MuKey=muKeyBooleanToString(muNativeBooleanToString(invoke))

private class MuNativeBooleanToNumber(val Invoke:(Boolean)->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanToNumber(invoke:(Boolean)->Double)=MuNativeBooleanToNumber(invoke)
private fun muKeyBooleanToNumber(value:MuNativeBooleanToNumber)=value.Key()
private fun muKeyToBooleanToNumber(value:MuKey):MuNativeBooleanToNumber{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanToNumber)return f;if(muIsCallable(value))return MuNativeBooleanToNumber({a0 -> muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyBoolean(a0))))},value);error("Expected BooleanToNumber") }
fun MuKeyFromBooleanToNumber(invoke:(Boolean)->Double):MuKey=muKeyBooleanToNumber(muNativeBooleanToNumber(invoke))

private class MuNativeBooleanToBoolean(val Invoke:(Boolean)->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanToBoolean(invoke:(Boolean)->Boolean)=MuNativeBooleanToBoolean(invoke)
private fun muKeyBooleanToBoolean(value:MuNativeBooleanToBoolean)=value.Key()
private fun muKeyToBooleanToBoolean(value:MuKey):MuNativeBooleanToBoolean{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanToBoolean)return f;if(muIsCallable(value))return MuNativeBooleanToBoolean({a0 -> muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyBoolean(a0))))},value);error("Expected BooleanToBoolean") }
fun MuKeyFromBooleanToBoolean(invoke:(Boolean)->Boolean):MuKey=muKeyBooleanToBoolean(muNativeBooleanToBoolean(invoke))

private class MuNativeNumberFunction(val Invoke:(Double)->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeNumberFunction(invoke:(Double)->Double)=MuNativeNumberFunction(invoke)
private fun muKeyNumberFunction(value:MuNativeNumberFunction)=value.Key()
private fun muKeyToNumberFunction(value:MuKey):MuNativeNumberFunction{check(value.kind==5);val f=value.value;if(f is MuNativeNumberFunction)return f;if(muIsCallable(value))return MuNativeNumberFunction({a0 -> muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0))))},value);error("Expected NumberFunction") }
fun MuKeyFromNumberFunction(invoke:(Double)->Double):MuKey=muKeyNumberFunction(muNativeNumberFunction(invoke))

private class MuNativeNumberFunction2(val Invoke:(Double,Double)->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeNumberFunction2(invoke:(Double,Double)->Double)=MuNativeNumberFunction2(invoke)
private fun muKeyNumberFunction2(value:MuNativeNumberFunction2)=value.Key()
private fun muKeyToNumberFunction2(value:MuKey):MuNativeNumberFunction2{check(value.kind==5);val f=value.value;if(f is MuNativeNumberFunction2)return f;if(muIsCallable(value))return MuNativeNumberFunction2({a0,a1 -> muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0),muKeyNumber(a1))))},value);error("Expected NumberFunction2") }
fun MuKeyFromNumberFunction2(invoke:(Double,Double)->Double):MuKey=muKeyNumberFunction2(muNativeNumberFunction2(invoke))

private class MuNativeNumberFunction3(val Invoke:(Double,Double,Double)->Double,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeNumberFunction3(invoke:(Double,Double,Double)->Double)=MuNativeNumberFunction3(invoke)
private fun muKeyNumberFunction3(value:MuNativeNumberFunction3)=value.Key()
private fun muKeyToNumberFunction3(value:MuKey):MuNativeNumberFunction3{check(value.kind==5);val f=value.value;if(f is MuNativeNumberFunction3)return f;if(muIsCallable(value))return MuNativeNumberFunction3({a0,a1,a2 -> muKeyToNumber(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2))))},value);error("Expected NumberFunction3") }
fun MuKeyFromNumberFunction3(invoke:(Double,Double,Double)->Double):MuKey=muKeyNumberFunction3(muNativeNumberFunction3(invoke))

private class MuNativeBooleanFunction1(val Invoke:(Double)->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanFunction1(invoke:(Double)->Boolean)=MuNativeBooleanFunction1(invoke)
private fun muKeyBooleanFunction1(value:MuNativeBooleanFunction1)=value.Key()
private fun muKeyToBooleanFunction1(value:MuKey):MuNativeBooleanFunction1{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanFunction1)return f;if(muIsCallable(value))return MuNativeBooleanFunction1({a0 -> muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0))))},value);error("Expected BooleanFunction1") }
fun MuKeyFromBooleanFunction1(invoke:(Double)->Boolean):MuKey=muKeyBooleanFunction1(muNativeBooleanFunction1(invoke))

private class MuNativeBooleanFunction2(val Invoke:(Double,Double)->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanFunction2(invoke:(Double,Double)->Boolean)=MuNativeBooleanFunction2(invoke)
private fun muKeyBooleanFunction2(value:MuNativeBooleanFunction2)=value.Key()
private fun muKeyToBooleanFunction2(value:MuKey):MuNativeBooleanFunction2{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanFunction2)return f;if(muIsCallable(value))return MuNativeBooleanFunction2({a0,a1 -> muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0),muKeyNumber(a1))))},value);error("Expected BooleanFunction2") }
fun MuKeyFromBooleanFunction2(invoke:(Double,Double)->Boolean):MuKey=muKeyBooleanFunction2(muNativeBooleanFunction2(invoke))

private class MuNativeBooleanFunction3(val Invoke:(Double,Double,Double)->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanFunction3(invoke:(Double,Double,Double)->Boolean)=MuNativeBooleanFunction3(invoke)
private fun muKeyBooleanFunction3(value:MuNativeBooleanFunction3)=value.Key()
private fun muKeyToBooleanFunction3(value:MuKey):MuNativeBooleanFunction3{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanFunction3)return f;if(muIsCallable(value))return MuNativeBooleanFunction3({a0,a1,a2 -> muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf(muKeyNumber(a0),muKeyNumber(a1),muKeyNumber(a2))))},value);error("Expected BooleanFunction3") }
fun MuKeyFromBooleanFunction3(invoke:(Double,Double,Double)->Boolean):MuKey=muKeyBooleanFunction3(muNativeBooleanFunction3(invoke))

private class MuNativeBooleanFunction0(val Invoke:()->Boolean,val owner:MuKey?=null){fun Key():MuKey=owner?:muKeyReference(this);fun Raw()=Invoke}
private fun muNativeBooleanFunction0(invoke:()->Boolean)=MuNativeBooleanFunction0(invoke)
private fun muKeyBooleanFunction0(value:MuNativeBooleanFunction0)=value.Key()
private fun muKeyToBooleanFunction0(value:MuKey):MuNativeBooleanFunction0{check(value.kind==5);val f=value.value;if(f is MuNativeBooleanFunction0)return f;if(muIsCallable(value))return MuNativeBooleanFunction0({muKeyToBoolean(muInvokeMethod(value,muKeyUndefined(),mutableListOf()))},value);error("Expected BooleanFunction0") }
fun MuKeyFromBooleanFunction0(invoke:()->Boolean):MuKey=muKeyBooleanFunction0(muNativeBooleanFunction0(invoke))

private fun muKeyToNumberMap(value:MuKey):MuNumberMap{check(value.kind==5);return value.value as? MuNumberMap?:error("Expected NumberMap") }

private fun muKeyToNumberSet(value:MuKey):MuNumberSet{check(value.kind==5);return value.value as? MuNumberSet?:error("Expected NumberSet") }

private fun muKeyToBooleanMap(value:MuKey):MuBooleanMap{check(value.kind==5);return value.value as? MuBooleanMap?:error("Expected BooleanMap") }

private fun muKeyToBooleanSet(value:MuKey):MuBooleanSet{check(value.kind==5);return value.value as? MuBooleanSet?:error("Expected BooleanSet") }

private fun muKeyToKeyValueMap(value:MuKey):MuKeyValueMap {check(value.kind==5);return value.value as MuKeyValueMap}
private fun muKeyToKeyMap(value:MuKey):MuKeyMap{check(value.kind==5);return value.value as? MuKeyMap?:error("Expected KeyMap") }

private fun muKeyToKeySet(value:MuKey):MuKeySet{check(value.kind==5);return value.value as? MuKeySet?:error("Expected KeySet") }

private fun muKeyToNumberIterator(value:MuKey):MuNumberIterator{check(value.kind==5);return value.value as? MuNumberIterator?:error("Expected NumberIterator") }

private fun muKeyToBooleanIterator(value:MuKey):MuBooleanIterator{check(value.kind==5);return value.value as? MuBooleanIterator?:error("Expected BooleanIterator") }

private fun muKeyToKeyIterator(value:MuKey):MuKeyIterator{check(value.kind==5);return value.value as? MuKeyIterator?:error("Expected KeyIterator") }

private fun muKeyToGeneralIterator(value:MuKey):MuGeneralIterator{check(value.kind==5);return value.value as? MuGeneralIterator?:error("Expected GeneralIterator") }

private fun muKeyToNumberStep(value:MuKey):MuNumberStep{check(value.kind==5);return value.value as? MuNumberStep?:error("Expected NumberStep") }

private fun muKeyToBooleanStep(value:MuKey):MuBooleanStep{check(value.kind==5);return value.value as? MuBooleanStep?:error("Expected BooleanStep") }

private fun muKeyToKeyStep(value:MuKey):MuKeyStep{check(value.kind==5);return value.value as? MuKeyStep?:error("Expected KeyStep") }

private fun muKeyToKeyObject(value:MuKey):MuKeyObject{check(value.kind==5);return value.value as? MuKeyObject?:error("Expected KeyObject") }

private fun muBridgeArrayIndex(value:MuNativeArrayBridge,raw:MuKey):Int{val key=muPropertyKey(raw);for(i in 0 until value.Length().toInt())if(muKeyEqual(key,muName(i.toString())))return i;return -1}
private fun muObjectGet(obj:MuKey,key:MuKey):MuKey{val v=obj.value;if(obj.kind==5&&v is MuNativeArrayBridge){if(muKeyEqual(muPropertyKey(key),muName("length")))return muKeyNumber(v.Length());val i=muBridgeArrayIndex(v,key);return if(i<0)muKeyUndefined() else v.GetKey(i)};return muBeforeBridgeObjectGet(obj,key)}
private fun muObjectSet(obj:MuKey,key:MuKey,value:MuKey):MuKey{val v=obj.value;if(obj.kind==5&&v is MuNativeArrayBridge){val i=muBridgeArrayIndex(v,key);check(i>=0){"Only existing dense array elements can be assigned"};return v.SetKey(i,value)};return muBeforeBridgeObjectSet(obj,key,value)}
private fun muBridgeArrayIterator(value:MuNativeArrayBridge):MuGeneralIterator{var owner:MuNativeArrayBridge?=value;var i=0;return MuGeneralIterator({val current=owner!!;if(i>=current.Length().toInt())MuKeyStep() else MuKeyStep(current.GetKey(i++),false)},{owner=null})}
private fun muObjectIterator(obj:MuKey):MuGeneralIterator{val v=obj.value;return if(obj.kind==5&&v is MuNativeArrayBridge)muBridgeArrayIterator(v) else muBeforeBridgeObjectIterator(obj)}
private fun muBindingObject(value:MuKey){if(value.kind==5&&value.value is MuNativeArrayBridge)return;muBeforeBridgeBindingObject(value)}
private fun muBindingKeys(value:MuKey):MutableList<MuKey>{val v=value.value;return if(value.kind==5&&v is MuNativeArrayBridge)(0 until v.Length().toInt()).map{muName(it.toString())}.toMutableList() else muBeforeBridgeBindingKeys(value)}
private fun muApiArray(value:MuKey):MutableList<MuKey>{val v=value.value;return if(value.kind==5&&v is MuNativeArrayBridge)(0 until v.Length().toInt()).map{v.GetKey(it)}.toMutableList() else muBeforeBridgeApiArray(value)}

private fun muIsCallable(value:MuKey):Boolean=value.kind==5&&(value.value is MuMethod||value.value is MuNativeNumberFunction0||value.value is MuNativeNumberFunction||value.value is MuNativeNumberFunction2||value.value is MuNativeNumberFunction3||value.value is MuNativeStringToString||value.value is MuNativeStringToNumber||value.value is MuNativeStringToBoolean||value.value is MuNativeNumberToString||value.value is MuNativeBooleanToString||value.value is MuNativeBooleanToNumber||value.value is MuNativeBooleanToBoolean||value.value is MuNativeBooleanFunction0||value.value is MuNativeBooleanFunction1||value.value is MuNativeBooleanFunction2||value.value is MuNativeBooleanFunction3)
private fun muInvokeMethod(method:MuKey,receiver:MuKey,args:MutableList<MuKey>):MuKey{if(method.kind!=5)error("Expected method");return when(val f=method.value){
is MuNativeNumberFunction0->muKeyNumber(f.Invoke())
is MuNativeStringToString->muKeyString(f.Invoke(muKeyToString(muArgument(args,0))))
is MuNativeStringToNumber->muKeyNumber(f.Invoke(muKeyToString(muArgument(args,0))))
is MuNativeStringToBoolean->muKeyBoolean(f.Invoke(muKeyToString(muArgument(args,0))))
is MuNativeNumberToString->muKeyString(f.Invoke(muKeyToNumber(muArgument(args,0))))
is MuNativeBooleanToString->muKeyString(f.Invoke(muKeyToBoolean(muArgument(args,0))))
is MuNativeBooleanToNumber->muKeyNumber(f.Invoke(muKeyToBoolean(muArgument(args,0))))
is MuNativeBooleanToBoolean->muKeyBoolean(f.Invoke(muKeyToBoolean(muArgument(args,0))))
is MuNativeNumberFunction->muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0))))
is MuNativeNumberFunction2->muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
is MuNativeNumberFunction3->muKeyNumber(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
is MuNativeBooleanFunction1->muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0))))
is MuNativeBooleanFunction2->muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1))))
is MuNativeBooleanFunction3->muKeyBoolean(f.Invoke(muKeyToNumber(muArgument(args,0)),muKeyToNumber(muArgument(args,1)),muKeyToNumber(muArgument(args,2))))
is MuNativeBooleanFunction0->muKeyBoolean(f.Invoke())
else->muBeforeNativeInvoke(method,receiver,args)}}
