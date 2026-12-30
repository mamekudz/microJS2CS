// Checked reference values for the opt-in C#/C++ shared-core contract.
public static class MuJsCore {
    public enum Kind { Undefined, Null, Number, Bool, Text, Sequence, Dictionary, Object, Function }
    public static readonly Value Undefined=new Value(Kind.Undefined,null);
    public static readonly Value Null=new Value(Kind.Null,null);
    public delegate Value Method(Value self,Value[] args);
    public delegate Value Predicate(Value item,Value index,Value array);
    sealed class SequenceData {
        public string Element;
        public System.Collections.Generic.List<Value> Items=new System.Collections.Generic.List<Value>();
        public SequenceData(string element){Element=element;}
    }
    sealed class Entry {public Value Key,Item;public Entry(Value key,Value item){Key=key;Item=item;}}
    sealed class DictionaryData {
        public string KeyType,ValueType;
        public System.Collections.Generic.List<Entry> Items=new System.Collections.Generic.List<Entry>();
        public DictionaryData(string key,string value){KeyType=key;ValueType=value;}
    }
    public sealed class Value {
        public readonly Kind Tag;
        internal readonly object Data;
        internal Value(Kind tag,object data){Tag=tag;Data=data;}
        public double Number(){Require(Tag==Kind.Number,"Expected number");return (double)Data;}
        public string String(){Require(Tag==Kind.Text,"Expected text");return (string)Data;}
        public bool IsUndefined(){return Tag==Kind.Undefined;}
        public bool Nullish(){return Tag==Kind.Null||Tag==Kind.Undefined;}
        public bool Truth(){switch(Tag){case Kind.Null:case Kind.Undefined:return false;case Kind.Bool:return (bool)Data;case Kind.Number:return Number()!=0&&!double.IsNaN(Number());case Kind.Text:return String().Length!=0;default:return true;}}
        public bool Same(Value other){if(Tag!=other.Tag)return false;switch(Tag){case Kind.Undefined:case Kind.Null:return true;case Kind.Number:return Number()==other.Number();case Kind.Bool:case Kind.Text:return Data.Equals(other.Data);default:return object.ReferenceEquals(Data,other.Data);}}
        public Value Call(Value[] args){Require(Tag==Kind.Function,"Not callable");return ((System.Func<Value[],Value>)Data)(args);}
        public void RequireSequence(){Require(Tag==Kind.Sequence,"Expected sequence");}
        public void RequireObject(){Require(Tag==Kind.Dictionary||Tag==Kind.Object,"Expected data object");}
        public Value Get(Value key){
            switch(Tag){
                case Kind.Sequence:return ((SequenceData)Data).Items[Index(key)];
                case Kind.Text:return Text(String()[Index(key)].ToString());
                case Kind.Dictionary:{var d=(DictionaryData)Data;Value k=Convert(key,d.KeyType);foreach(var e in d.Items)if(e.Key.Same(k))return e.Item;return Default(d.ValueType);}
                case Kind.Object:{Value v;return ((System.Collections.Generic.Dictionary<string,Value>)Data).TryGetValue(key.String(),out v)?v:Undefined;}
                default:throw Error("Null or invalid indexed access");
            }
        }
        public Value Property(Value key){if(Tag==Kind.Dictionary){Value k=Convert(key,((DictionaryData)Data).KeyType);return Contains(k)?Get(k):Undefined;}return Get(key);}
        public Value Set(Value key,Value value){
            switch(Tag){
                case Kind.Sequence:{var s=(SequenceData)Data;Value v=Convert(value,s.Element);s.Items[Index(key)]=v;return v;}
                case Kind.Dictionary:{var d=(DictionaryData)Data;Value k=Convert(key,d.KeyType),v=Convert(value,d.ValueType);foreach(var e in d.Items)if(e.Key.Same(k)){e.Item=v;return v;}d.Items.Add(new Entry(k,v));return v;}
                case Kind.Object:((System.Collections.Generic.Dictionary<string,Value>)Data)[key.String()]=value;return value;
                default:throw Error("Null or invalid indexed store");
            }
        }
        public Value Length(){switch(Tag){case Kind.Sequence:return MuJsCore.Number(((SequenceData)Data).Items.Count);case Kind.Dictionary:return MuJsCore.Number(((DictionaryData)Data).Items.Count);case Kind.Text:return MuJsCore.Number(String().Length);default:throw Error("Null length");}}
        public bool Contains(Value key){if(Tag==Kind.Dictionary){var d=(DictionaryData)Data;key=Convert(key,d.KeyType);foreach(var e in d.Items)if(e.Key.Same(key))return true;return false;}if(Tag==Kind.Object)return ((System.Collections.Generic.Dictionary<string,Value>)Data).ContainsKey(key.String());throw Error("Expected object");}
        public Value Remove(Value key){Require(Tag==Kind.Dictionary,"Expected dictionary");var d=(DictionaryData)Data;Value k=Convert(key,d.KeyType);return Bool(d.Items.RemoveAll(e=>e.Key.Same(k))>0);}
        public Value[] Keys(){RequireObject();var keys=new System.Collections.Generic.List<Value>();if(Tag==Kind.Dictionary){var d=(DictionaryData)Data;foreach(var e in d.Items)keys.Add(e.Key);if(d.KeyType=="string")keys=OrderedKeys(keys);}else foreach(var k in ((System.Collections.Generic.Dictionary<string,Value>)Data).Keys)keys.Add(Text(k));return keys.ToArray();}
        public Value PatternIndex(int i){RequireSequence();var items=((SequenceData)Data).Items;return i<items.Count?items[i]:Undefined;}
        public Value[] Spread(){RequireSequence();return ((SequenceData)Data).Items.ToArray();}
        public Value PushAll(Value[] values){RequireSequence();var s=(SequenceData)Data;foreach(var v in values)s.Items.Add(Convert(v,s.Element));return Length();}
        public Value Pop(bool front){RequireSequence();var s=(SequenceData)Data;Require(s.Items.Count>0,"Empty collection");int i=front?0:s.Items.Count-1;Value v=s.Items[i];s.Items.RemoveAt(i);return v;}
        public Value RemoveAt(Value index){RequireSequence();((SequenceData)Data).Items.RemoveAt(Index(index));return Undefined;}
        public Value IndexOf(Value value){RequireSequence();var a=((SequenceData)Data).Items;for(int i=0;i<a.Count;i++)if(a[i].Same(value))return MuJsCore.Number(i);return MuJsCore.Number(-1);}
        public Value Includes(Value value,Value from){RequireSequence();var a=((SequenceData)Data).Items;double start=from.Number();start=double.IsNaN(start)?0:System.Math.Truncate(start);if(start<0)start=System.Math.Max(a.Count+start,0);if(start>=a.Count)return Bool(false);for(int i=(int)start;i<a.Count;i++){Value v=a[i];if(v.Same(value)||(v.Tag==Kind.Number&&value.Tag==Kind.Number&&double.IsNaN(v.Number())&&double.IsNaN(value.Number())))return Bool(true);}return Bool(false);}
        public Value Map(string type,Predicate callback){RequireSequence();var a=((SequenceData)Data).Items;int count=a.Count;Value output=Sequence(type,new Value[0]);for(int i=0;i<count;i++){Require(i<a.Count,"Sparse map result is unsupported");Value value=callback(a[i],MuJsCore.Number(i),this);output.PushAll(new Value[]{value});}return output;}
        public Value Select(bool some,Predicate callback){RequireSequence();var s=(SequenceData)Data;int count=s.Items.Count;var output=new System.Collections.Generic.List<Value>();for(int i=0;i<count;i++)if(i<s.Items.Count){Value v=s.Items[i];if(callback(v,MuJsCore.Number(i),this).Truth()){if(some)return Bool(true);output.Add(v);}}return some?Bool(false):Sequence(s.Element+"[]",output.ToArray());}
    }
    public static Value Number(double n){return new Value(Kind.Number,n);}
    public static Value Bool(bool b){return new Value(Kind.Bool,b);}
    public static Value Text(string s){return new Value(Kind.Text,s);}
    public static Value Object(){return new Value(Kind.Object,new System.Collections.Generic.Dictionary<string,Value>());}
    public static Value Bound(Value owner,Method method){return new Value(Kind.Function,new System.Func<Value[],Value>(args=>method(owner,args)));}
    public static Value Eval(System.Func<Value> block){return block();}
    public static void Discard(Value value){}
    public static System.InvalidOperationException Error(string text){return new System.InvalidOperationException(text);}
    static void Require(bool valid,string text){if(!valid)throw Error(text);}
    public static double NaN(){return double.NaN;}
    public static double Infinity(){return double.PositiveInfinity;}
    public static Value Finite(Value v){return Bool(!double.IsNaN(v.Number())&&!double.IsInfinity(v.Number()));}
    public static Value Argument(Value[] args,int i,System.Func<Value> fallback){return i<args.Length&&!args[i].IsUndefined()?args[i]:fallback();}
    public static Value[] Append(Value[] a,Value[] b){var result=new Value[a.Length+b.Length];System.Array.Copy(a,result,a.Length);System.Array.Copy(b,0,result,a.Length,b.Length);return result;}
    public static int Index(Value value){double n=value.Number();Require(!double.IsNaN(n)&&!double.IsInfinity(n)&&n>=0&&n<=int.MaxValue&&n==System.Math.Truncate(n),"Invalid index");return (int)n;}
    static string Element(string t){if(t.EndsWith("[]",System.StringComparison.Ordinal))return t.Substring(0,t.Length-2);if(t.EndsWith("[,]",System.StringComparison.Ordinal))return t.Substring(0,t.Length-3)+"[]";int p=t.IndexOf('<');Require(p>=0&&t.EndsWith(">",System.StringComparison.Ordinal),"Invalid collection type");return t.Substring(p+1,t.Length-p-2);}
    static string[] Types(string t){var parts=new System.Collections.Generic.List<string>();int depth=0,start=0;for(int i=0;i<t.Length;i++){if(t[i]=='<')depth++;if(t[i]=='>')depth--;if(t[i]==','&&depth==0){parts.Add(t.Substring(start,i-start).Trim());start=i+1;}}parts.Add(t.Substring(start).Trim());return parts.ToArray();}
    public static Value Default(string type){switch(type){case "bool":return Bool(false);case "double":case "float":case "int":case "uint":case "long":case "ulong":return Number(0);case "void":return Undefined;default:return Null;}}
    public static Value Convert(Value v,string type){
        if(type.StartsWith("const ",System.StringComparison.Ordinal))type=type.Substring(6);
        switch(type){
            case "void":return Undefined;case "value":return v;
            case "double":return Number(v.Number());case "float":return Number((float)v.Number());
            case "bool":Require(v.Tag==Kind.Bool,"Expected bool");return v;
            case "string":Require(v.Tag==Kind.Text||v.Tag==Kind.Null,"Expected string");return v;
            case "int":case "uint":case "long":case "ulong":{double n=v.Number(),min=type=="int"?-2147483648.0:type=="long"?-9223372036854775808.0:0,max=type=="int"?2147483648.0:type=="uint"?4294967296.0:type=="long"?9223372036854775808.0:18446744073709551616.0;Require(!double.IsNaN(n)&&!double.IsInfinity(n)&&n==System.Math.Truncate(n)&&n>=min&&n<max,"Annotated integer out of range");return Number(n);}
        }
        if(v.Tag==Kind.Null)return v;
        if(type.EndsWith("[]",System.StringComparison.Ordinal)||type.EndsWith("[,]",System.StringComparison.Ordinal)||type.StartsWith("List<",System.StringComparison.Ordinal)||type.StartsWith("Queue<",System.StringComparison.Ordinal)||type.StartsWith("Stack<",System.StringComparison.Ordinal)){v.RequireSequence();Require(((SequenceData)v.Data).Element==Element(type),"Collection element type");if(type.EndsWith("[,]",System.StringComparison.Ordinal)){int width=-1;foreach(var row in ((SequenceData)v.Data).Items){int n=Index(row.Length());Require(width<0||width==n,"Rectangular shape");width=n;}}}
        else if(type.StartsWith("Dictionary<",System.StringComparison.Ordinal)){Require(v.Tag==Kind.Dictionary,"Expected dictionary");var d=(DictionaryData)v.Data;var parts=Types(Element(type));Require(parts.Length==2&&parts[0]==d.KeyType&&parts[1]==d.ValueType,"Dictionary type");}
        else if(type.StartsWith("METH_",System.StringComparison.Ordinal))Require(v.Tag==Kind.Function,"Expected delegate");
        else Require(v.Tag==Kind.Object,"Expected class object");return v;
    }
    public static Value Sequence(string type,Value[] values){var s=new SequenceData(Element(type));foreach(var v in values)s.Items.Add(Convert(v,s.Element));return new Value(Kind.Sequence,s);}
    public static Value Allocate(string type,Value count){Value result=Sequence(type,new Value[0]);var s=(SequenceData)result.Data;for(int i=0,n=Index(count);i<n;i++)s.Items.Add(Default(s.Element));return result;}
    public static Value Dictionary(string type,Value[] pairs){var parts=Types(Element(type));Require(parts.Length==2&&pairs.Length%2==0,"Dictionary type");var result=new Value(Kind.Dictionary,new DictionaryData(parts[0],parts[1]));for(int i=0;i<pairs.Length;i+=2)result.Set(pairs[i],pairs[i+1]);return result;}
    static long PropertyIndex(string s){uint n;return uint.TryParse(s,System.Globalization.NumberStyles.None,System.Globalization.CultureInfo.InvariantCulture,out n)&&n<uint.MaxValue&&n.ToString(System.Globalization.CultureInfo.InvariantCulture)==s?n:long.MaxValue;}
    static System.Collections.Generic.List<Value> OrderedKeys(System.Collections.Generic.List<Value> keys){for(int i=1;i<keys.Count;i++){Value item=keys[i];int j=i;while(j>0&&PropertyIndex(keys[j-1].String())>PropertyIndex(item.String())){keys[j]=keys[j-1];j--;}keys[j]=item;}return keys;}
    public static Value Cast(Value v,string t){if(t=="int"||t=="uint"||t=="long"||t=="ulong")return Convert(Number(System.Math.Truncate(v.Number())),t);return Convert(v,t);}
    public static Value AssignFields(Value target,Value[] fields,Value[] sources){Require(target.Tag==Kind.Object,"Expected class target");foreach(var source in sources){if(source.Nullish())continue;source.RequireObject();foreach(var key in source.Keys()){if(source.Tag==Kind.Object&&source.Get(key).Tag==Kind.Function)continue;int i=0;while(i<fields.Length&&!fields[i].Same(key))i+=2;Require(i<fields.Length,"Unknown class data field");Require(!fields[i+1].String().StartsWith("const ",System.StringComparison.Ordinal),"Read-only class field");target.Set(key,Convert(source.Get(key),fields[i+1].String()));}}return target;}
    public static Value Assign(Value target,Value[] sources){Require(target.Tag==Kind.Dictionary,"Expected dictionary target");foreach(var source in sources){if(source.Nullish())continue;Require(source.Tag==Kind.Dictionary,"Expected dictionary source");foreach(var key in source.Keys())target.Set(key,source.Get(key));}return target;}
    static double Pow(double x,double y){if(double.IsNaN(y))return double.NaN;if(y==0)return 1;if(double.IsNaN(x))return double.NaN;bool odd=!double.IsInfinity(y)&&y==System.Math.Truncate(y)&&System.Math.Abs(y)%2==1,negative=System.BitConverter.DoubleToInt64Bits(x)<0;if(double.IsInfinity(x))return y>0?(negative&&odd?double.NegativeInfinity:double.PositiveInfinity):(negative&&odd?-0.0:0.0);if(x==0)return y>0?(negative&&odd?-0.0:0.0):(negative&&odd?double.NegativeInfinity:double.PositiveInfinity);if(double.IsInfinity(y)){double a=System.Math.Abs(x);return a==1?double.NaN:(a>1)==(y>0)?double.PositiveInfinity:0;}if(x<0&&y!=System.Math.Truncate(y))return double.NaN;return System.Math.Pow(x,y);}
    public static Value Binary(string op,Value a,Value b){
        if(op=="=="||op=="==="||op=="!="||op=="!==")return Bool(op=="!="||op=="!=="?!a.Same(b):a.Same(b));
        if(op=="+"&&a.Tag==Kind.Text&&b.Tag==Kind.Text)return Text(a.String()+b.String());
        double x=a.Number(),y=b.Number();int l,r;
        switch(op){case "<":return Bool(x<y);case "<=":return Bool(x<=y);case ">":return Bool(x>y);case ">=":return Bool(x>=y);case "+":return Number(x+y);case "-":return Number(x-y);case "*":return Number(x*y);case "/":return Number(x/y);case "%":return Number(x%y);case "**":return Number(Pow(x,y));}
        l=MuJs.Runtime.ToInt32(x);r=MuJs.Runtime.ToInt32(y);
        switch(op){case "&":return Number(l&r);case "|":return Number(l|r);case "^":return Number(l^r);case "<<":return Number(unchecked(l<<(r&31)));case ">>":return Number(l>>(r&31));case ">>>":return Number(unchecked((uint)l)>>(r&31));default:throw Error("Unsupported operator");}
    }
    public static Value Unary(string op,Value a){switch(op){case "!":return Bool(!a.Truth());case "~":return Number(~MuJs.Runtime.ToInt32(a.Number()));case "+":return Number(a.Number());case "-":return Number(-a.Number());default:throw Error("Unsupported unary");}}
    public static Value Math(string name,Value[] args){
        if(name=="min"||name=="max"){double[] a=new double[args.Length];for(int i=0;i<a.Length;i++)a[i]=args[i].Number();return Number(name=="min"?MuJs.Runtime.Min(a):MuJs.Runtime.Max(a));}
        double x=args[0].Number();switch(name){case "sqrt":return Number(System.Math.Sqrt(x));case "abs":return Number(System.Math.Abs(x));case "floor":return Number(System.Math.Floor(x));case "ceil":return Number(System.Math.Ceiling(x));case "trunc":return Number(System.Math.Truncate(x));case "sin":return Number(System.Math.Sin(x));case "cos":return Number(System.Math.Cos(x));case "tan":return Number(System.Math.Tan(x));case "pow":return Number(Pow(x,args[1].Number()));case "round":return Number(MuJs.Runtime.Round(x));case "sign":return Number(MuJs.Runtime.Sign(x));case "clz32":{uint n=unchecked((uint)MuJs.Runtime.ToInt32(x));int count=0;for(uint mask=0x80000000;mask!=0&&(n&mask)==0;mask>>=1)count++;return Number(count);}default:throw Error("Unsupported math");}
    }
}
