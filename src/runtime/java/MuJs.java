import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.function.Supplier;

/** Checked, single-threaded reference values for generated Java 17+ code. */
public final class MuJs {
    private MuJs() { }
    public enum Kind { UNDEFINED, NULL, NUMBER, BOOL, TEXT, SEQUENCE, DICTIONARY, OBJECT, FUNCTION }
    public static final Value UNDEFINED=new Value(Kind.UNDEFINED,null);
    public static final Value NULL=new Value(Kind.NULL,null);
    @FunctionalInterface public interface Method { Value call(Value self,Value[] args); }
    @FunctionalInterface public interface Function { Value call(Value[] args); }
    @FunctionalInterface public interface Predicate { Value call(Value item,Value index,Value array); }
    public static final class Cell {
        public Value value;
        public Cell(Value value) { this.value=value; }
    }
    private static final class Sequence {
        final String element; final ArrayList<Value> values=new ArrayList<>();
        Sequence(String element) { this.element=element; }
    }
    private static final class Entry {
        final Value key; Value value;
        Entry(Value key,Value value) { this.key=key;this.value=value; }
    }
    private static final class Dictionary {
        final String keyType,valueType;final ArrayList<Entry> entries=new ArrayList<>();
        Dictionary(String keyType,String valueType) { this.keyType=keyType;this.valueType=valueType; }
    }
    private static final class ObjectData { final LinkedHashMap<String,Value> fields=new LinkedHashMap<>(); }
    public static final class Value {
        public final Kind kind; private final Object data;
        private Value(Kind kind,Object data) { this.kind=kind;this.data=data; }
        public double number() { require(kind==Kind.NUMBER,"Expected number");return (Double)data; }
        public String string() { require(kind==Kind.TEXT,"Expected text");return (String)data; }
        public boolean nullish() { return kind==Kind.NULL||kind==Kind.UNDEFINED; }
        public boolean truth() { return switch(kind) {
            case NULL,UNDEFINED -> false;
            case BOOL -> (Boolean)data;
            case NUMBER -> number()!=0&&!Double.isNaN(number());
            case TEXT -> !string().isEmpty();
            default -> true;
        }; }
        public boolean same(Value other) {
            if(kind!=other.kind)return false;
            return switch(kind) {
                case NULL,UNDEFINED -> true;
                case NUMBER -> number()==other.number();
                case BOOL,TEXT -> data.equals(other.data);
                default -> data==other.data;
            };
        }
        public Value call(Value... args) { require(kind==Kind.FUNCTION,"Not callable");return ((Function)data).call(args); }
        public Value get(Value key) {
            return switch(kind) {
                case SEQUENCE -> ((Sequence)data).values.get(index(key));
                case TEXT -> text(String.valueOf(string().charAt(index(key))));
                case DICTIONARY -> {
                    Dictionary d=(Dictionary)data;Value k=convert(key,d.keyType);Value found=defaultValue(d.valueType);
                    for(Entry entry:d.entries)if(entry.key.same(k)){found=entry.value;break;}yield found;
                }
                case OBJECT -> ((ObjectData)data).fields.getOrDefault(key.string(),UNDEFINED);
                default -> throw error("Null or invalid indexed access");
            };
        }
        public Value property(Value key) {
            if(kind==Kind.DICTIONARY){Value k=convert(key,((Dictionary)data).keyType);return contains(k)?get(k):UNDEFINED;}
            return get(key);
        }
        public Value set(Value key,Value value) {
            switch(kind) {
                case SEQUENCE: {Sequence s=(Sequence)data;Value v=convert(value,s.element);s.values.set(index(key),v);return v;}
                case DICTIONARY: {
                    Dictionary d=(Dictionary)data;Value k=convert(key,d.keyType),v=convert(value,d.valueType);
                    for(Entry entry:d.entries)if(entry.key.same(k)){entry.value=v;return v;}
                    d.entries.add(new Entry(k,v));return v;
                }
                case OBJECT: ((ObjectData)data).fields.put(key.string(),value);return value;
                default: throw error("Null or invalid indexed store");
            }
        }
        public Value length() { return MuJs.number(switch(kind){
            case SEQUENCE -> ((Sequence)data).values.size();
            case DICTIONARY -> ((Dictionary)data).entries.size();
            case TEXT -> string().length();
            default -> throw error("Null length");
        }); }
        public List<Value> keys() {
            ArrayList<Value> keys=new ArrayList<>();
            if(kind==Kind.DICTIONARY){Dictionary d=(Dictionary)data;for(Entry e:d.entries)keys.add(e.key);if(d.keyType.equals("string"))keys.sort((a,b)->Long.compare(propertyIndex(a.string()),propertyIndex(b.string())));}
            else if(kind==Kind.OBJECT){for(String key:((ObjectData)data).fields.keySet())keys.add(text(key));}
            else throw error("Expected dictionary");return keys;
        }
        public boolean contains(Value key) {
            if(kind==Kind.DICTIONARY){for(Entry e:((Dictionary)data).entries)if(e.key.same(key))return true;}
            if(kind==Kind.OBJECT)return ((ObjectData)data).fields.containsKey(key.string());return false;
        }
        public Value remove(Value key) {
            require(kind==Kind.DICTIONARY,"Expected dictionary");return bool(((Dictionary)data).entries.removeIf(e->e.key.same(key)));
        }
        public Value clear() {
            if(kind==Kind.SEQUENCE)((Sequence)data).values.clear();
            else if(kind==Kind.DICTIONARY)((Dictionary)data).entries.clear();else throw error("Null clear");return UNDEFINED;
        }
        public void requireSequence() { require(kind==Kind.SEQUENCE,"Expected sequence"); }
        public void requireDataObject() { require(kind==Kind.DICTIONARY||kind==Kind.OBJECT,"Expected data object"); }
        public Value patternIndex(int index) { requireSequence();List<Value> items=((Sequence)data).values;return index<items.size()?items.get(index):UNDEFINED; }
        public List<Value> spread() { requireSequence();return new ArrayList<>(((Sequence)data).values); }
        public Value pushAll(List<Value> values) { requireSequence();for(Value value:values)push(value);return length(); }
        public Value includes(Value value,Value from) {
            requireSequence();List<Value> items=((Sequence)data).values;double start=from.number();
            if(Double.isNaN(start))start=0;else start=start<0?Math.ceil(start):Math.floor(start);
            if(start<0)start=Math.max(items.size()+start,0);
            if(start>=items.size())return bool(false);
            for(int i=(int)start;i<items.size();i++){
                Value item=items.get(i);
                if(item.same(value)||(item.kind==Kind.NUMBER&&value.kind==Kind.NUMBER&&Double.isNaN(item.number())&&Double.isNaN(value.number())))return bool(true);
            }
            return bool(false);
        }
        public Value map(String type,Predicate predicate) {
            requireSequence();Sequence s=(Sequence)data;int count=s.values.size();Value out=sequence(type);
            for(int i=0;i<count;i++){
                require(i<s.values.size(),"Sparse map result is unsupported");
                out.push(predicate.call(s.values.get(i),MuJs.number(i),this));
            }
            return out;
        }
        public Value push(Value value) {require(kind==Kind.SEQUENCE,"Expected sequence");Sequence s=(Sequence)data;s.values.add(convert(value,s.element));return MuJs.number(s.values.size());}
        public Value pop(boolean front) {require(kind==Kind.SEQUENCE,"Expected sequence");Sequence s=(Sequence)data;require(!s.values.isEmpty(),"Empty collection");return s.values.remove(front?0:s.values.size()-1);}
        public Value indexOf(Value value) {require(kind==Kind.SEQUENCE,"Expected sequence");List<Value> items=((Sequence)data).values;for(int i=0;i<items.size();i++)if(items.get(i).same(value))return MuJs.number(i);return MuJs.number(-1);}
        public Value removeAt(Value key) {require(kind==Kind.SEQUENCE,"Expected sequence");((Sequence)data).values.remove(index(key));return UNDEFINED;}
        public Value select(boolean some,Predicate predicate) {
            require(kind==Kind.SEQUENCE,"Expected sequence");Sequence s=(Sequence)data;int count=s.values.size();ArrayList<Value> out=new ArrayList<>();
            for(int i=0;i<count;i++)if(i<s.values.size()){
                Value item=s.values.get(i);if(predicate.call(item,MuJs.number(i),this).truth()){if(some)return bool(true);out.add(item);}
            }
            return some?bool(false):sequence(s.element+"[]",out.toArray(Value[]::new));
        }
    }
    public static Value number(double value) { return new Value(Kind.NUMBER,value); }
    public static Value bool(boolean value) { return new Value(Kind.BOOL,value); }
    public static Value text(String value) { return new Value(Kind.TEXT,value); }
    public static Value text(char[] units) { return text(new String(units)); }
    public static Value object() { return new Value(Kind.OBJECT,new ObjectData()); }
    public static Value function(Function method) { return new Value(Kind.FUNCTION,method); }
    public static Value bound(Value owner,Method method) { return function(args->method.call(owner,args)); }
    public static Value eval(Supplier<Value> block) { return block.get(); }
    public static void discard(Value value) { }
    // Not a Java compile-time constant: generated unreachable JS is still typechecked.
    public static boolean always() { return true; }
    public static IllegalArgumentException error(String message) { return new IllegalArgumentException(message); }
    public static IllegalArgumentException thrown(Value... values) { return error("Translated JavaScript throw"); }
    private static void require(boolean valid,String message) { if(!valid)throw error(message); }
    public static Value argument(Value[] args,int index,Supplier<Value> fallback) {return index<args.length&&args[index].kind!=Kind.UNDEFINED?args[index]:fallback.get();}
    public static int index(Value value) {double n=value.number();require(Double.isFinite(n)&&n>=0&&n<=2147483647&&n==Math.floor(n),"Invalid collection index");return (int)n;}
    private static long propertyIndex(String text) {try{long n=Long.parseLong(text);return n>=0&&n<4294967295L&&Long.toString(n).equals(text)?n:Long.MAX_VALUE;}catch(NumberFormatException e){return Long.MAX_VALUE;}}
    public static int toInt32(double n) {
        if(!Double.isFinite(n)||n==0)return 0;double low=(n<0?Math.ceil(n):Math.floor(n))%4294967296.0;
        if(low<0)low+=4294967296.0;if(low>=2147483648.0)low-=4294967296.0;return (int)low;
    }
    private static List<String> arguments(String text) {
        ArrayList<String> parts=new ArrayList<>();int depth=0,start=0;
        for(int i=0;i<text.length();i++){char c=text.charAt(i);if(c=='<')depth++;if(c=='>')depth--;if(c==','&&depth==0){parts.add(text.substring(start,i).trim());start=i+1;}}
        parts.add(text.substring(start).trim());return parts;
    }
    private static String elementType(String type) {
        if(type.endsWith("[]"))return type.substring(0,type.length()-2);
        if(type.endsWith("[,]"))return type.substring(0,type.length()-3)+"[]";
        int start=type.indexOf('<');require(start>=0&&type.endsWith(">"),"Collection type");return type.substring(start+1,type.length()-1);
    }
    public static Value defaultValue(String type) {return switch(type){case "bool"->bool(false);case "double","float","int","uint","long","ulong"->number(0);case "void"->UNDEFINED;default->NULL;};}
    public static Value convert(Value value,String type) {
        if(type.startsWith("const "))type=type.substring(6);
        switch(type){
            case "void":return UNDEFINED;
            case "double":return number(value.number());
            case "float":return number((float)value.number());
            case "bool":require(value.kind==Kind.BOOL,"Expected bool");return value;
            case "string":require(value.kind==Kind.TEXT||value.kind==Kind.NULL,"Expected string");return value;
            case "int":case "uint":case "long":case "ulong": {
                double n=value.number();double min=type.equals("int")?-2147483648.0:type.equals("long")?-9223372036854775808.0:0;
                double max=switch(type){case "int"->2147483648.0;case "uint"->4294967296.0;case "long"->9223372036854775808.0;default->18446744073709551616.0;};
                require(Double.isFinite(n)&&n==Math.floor(n)&&n>=min&&n<max,"Annotated integer out of range");return number(n);
            }
            default:
                if(value.kind==Kind.NULL)return value;
                if(type.endsWith("[]")||type.endsWith("[,]")||type.startsWith("List<")||type.startsWith("Queue<")||type.startsWith("Stack<")){
                    require(value.kind==Kind.SEQUENCE,"Expected collection");Sequence s=(Sequence)value.data;require(s.element.equals(elementType(type)),"Collection element type");
                    if(type.endsWith("[,]")){int width=-1;for(Value row:s.values){int n=index(row.length());require(width<0||width==n,"Rectangular array shape");width=n;}}
                }else if(type.startsWith("Dictionary<")){
                    require(value.kind==Kind.DICTIONARY,"Expected dictionary");Dictionary d=(Dictionary)value.data;List<String> parts=arguments(elementType(type));require(parts.size()==2&&parts.get(0).equals(d.keyType)&&parts.get(1).equals(d.valueType),"Dictionary type");
                }else if(type.startsWith("METH_"))require(value.kind==Kind.FUNCTION,"Expected delegate");return value;
        }
    }
    public static Value cast(Value value,String type) {if(List.of("int","uint","long","ulong").contains(type)){double n=value.number();return convert(number(n<0?Math.ceil(n):Math.floor(n)),type);}return convert(value,type);}
    public static java.math.BigInteger unsignedLong(Value value) {return new java.math.BigDecimal(convert(value,"ulong").number()).toBigIntegerExact();}
    public static Value sequence(String type,Value... values) {Sequence s=new Sequence(elementType(type));for(Value v:values)s.values.add(convert(v,s.element));return new Value(Kind.SEQUENCE,s);}
    public static Value allocate(String type,Value count) {Value value=sequence(type);Sequence s=(Sequence)value.data;for(int i=0,n=index(count);i<n;i++)s.values.add(defaultValue(s.element));return value;}
    public static Value dictionary(String type,Value... pairs) {
        List<String> parts=arguments(elementType(type));require(parts.size()==2&&pairs.length%2==0,"Dictionary types");Value value=new Value(Kind.DICTIONARY,new Dictionary(parts.get(0),parts.get(1)));
        for(int i=0;i<pairs.length;i+=2)value.set(pairs[i],pairs[i+1]);return value;
    }
    public static Value assign(Value target,Value... sources) {
        require(target.kind==Kind.DICTIONARY,"Expected dictionary target");for(Value source:sources){if(source.nullish())continue;require(source.kind==Kind.DICTIONARY,"Expected dictionary source");for(Value key:source.keys())target.set(key,source.get(key));}return target;
    }
    public static Value assignFields(Value target,String[][] fields,Value... sources) {
        require(target.kind==Kind.OBJECT,"Expected class target");for(Value source:sources){if(source.nullish())continue;require(source.kind==Kind.DICTIONARY,"Expected dictionary source");
            for(Value key:source.keys()){String type=null;for(String[] field:fields)if(field[0].equals(key.string())){type=field[1];break;}require(type!=null,"Undeclared class field");require(!type.startsWith("const "),"Readonly class field");target.set(key,convert(source.get(key),type));}}
        return target;
    }
    public static double pow(double x,double y) {
        if(Double.isNaN(y))return Double.NaN;if(y==0)return 1;if(Double.isNaN(x))return Double.NaN;
        boolean odd=Double.isFinite(y)&&y==Math.floor(y)&&Math.abs(y)%2==1,negative=Double.doubleToRawLongBits(x)<0;
        if(Double.isInfinite(x))return y>0?(negative&&odd?Double.NEGATIVE_INFINITY:Double.POSITIVE_INFINITY):(negative&&odd?-0.0:0.0);
        if(x==0)return y>0?(negative&&odd?-0.0:0.0):(negative&&odd?Double.NEGATIVE_INFINITY:Double.POSITIVE_INFINITY);
        if(Double.isInfinite(y)){double a=Math.abs(x);return a==1?Double.NaN:(a>1)==(y>0)?Double.POSITIVE_INFINITY:0;}
        if(x<0&&y!=Math.floor(y))return Double.NaN;return Math.pow(x,y);
    }
    public static Value binary(String op,Value a,Value b) {
        if(List.of("==","===","!=","!==").contains(op))return bool(op.equals("!=")||op.equals("!==")?!a.same(b):a.same(b));
        if(op.equals("+")&&a.kind==Kind.TEXT&&b.kind==Kind.TEXT)return text(a.string()+b.string());
        double x=a.number(),y=b.number();return switch(op){
            case "<"->bool(x<y);case "<="->bool(x<=y);case ">"->bool(x>y);case ">="->bool(x>=y);
            case "+"->number(x+y);case "-"->number(x-y);case "*"->number(x*y);case "/"->number(x/y);case "%"->number(x%y);case "**"->number(pow(x,y));
            case "&"->number(toInt32(x)&toInt32(y));case "|"->number(toInt32(x)|toInt32(y));case "^"->number(toInt32(x)^toInt32(y));
            case "<<"->number(toInt32(x)<<(toInt32(y)&31));case ">>"->number(toInt32(x)>>(toInt32(y)&31));case ">>>"->number(Integer.toUnsignedLong(toInt32(x) >>> (toInt32(y)&31)));
            default->throw error("Unsupported operator");
        };
    }
    public static Value unary(String op,Value a) {return switch(op){case "!"->bool(!a.truth());case "~"->number(~toInt32(a.number()));case "+"->number(a.number());case "-"->number(-a.number());default->throw error("Unsupported unary");};}
    public static Value math(String name,Value... args) {
        if(name.equals("min")||name.equals("max")){
            boolean max=name.equals("max");double result=max?Double.NEGATIVE_INFINITY:Double.POSITIVE_INFINITY;
            for(Value v:args){double n=v.number();if(Double.isNaN(n))return number(n);if((max?n>result:n<result)||(n==0&&result==0&&(max?Double.doubleToRawLongBits(n)>=0:Double.doubleToRawLongBits(n)<0)))result=n;}return number(result);
        }
        double x=args[0].number();return number(switch(name){
            case "sqrt"->Math.sqrt(x);case "abs"->Math.abs(x);case "floor"->Math.floor(x);case "ceil"->Math.ceil(x);case "trunc"->x<0?Math.ceil(x):Math.floor(x);
            case "sin"->Math.sin(x);case "cos"->Math.cos(x);case "tan"->Math.tan(x);case "pow"->pow(x,args[1].number());
            case "sign"->Double.isNaN(x)||x==0?x:x<0?-1:1;
            case "round"->!Double.isFinite(x)||x==0||Math.abs(x)>=4503599627370496.0?x:x>=-0.5&&x<0?-0.0:x-Math.floor(x)<0.5?Math.floor(x):Math.floor(x)+1;
            case "clz32"->Integer.numberOfLeadingZeros(toInt32(x));default->throw error("Unsupported math");
        });
    }
}
