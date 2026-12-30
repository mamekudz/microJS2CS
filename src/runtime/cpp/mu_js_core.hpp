#pragma once
#include "mu_js_runtime.hpp"
#include <algorithm>
#include <functional>
#include <bit>
#include <unordered_set>

namespace mu_core {
    enum class Kind { Undefined, Null, Number, Bool, Text, Sequence, Dictionary, Object, Function };
    struct Node;
    struct Value {
        Kind tag=Kind::Undefined;double number=0;bool flag=false;std::u16string text;
        std::shared_ptr<Node> data,receiver;
        double Number() const;
        const std::u16string& String() const;
        bool IsUndefined() const {return tag==Kind::Undefined;}
        bool Nullish() const {return tag==Kind::Undefined||tag==Kind::Null;}
        bool Truth() const;
        bool Same(const Value&) const;
        Value Call(const std::vector<Value>&) const;
        Value Get(const Value&) const;
        Value Property(const Value&) const;
        Value Set(const Value&,Value) const;
        Value Length() const;
        bool Contains(const Value&) const;
        Value Remove(const Value&) const;
        std::vector<Value> Keys() const;
        void RequireSequence() const;
        void RequireObject() const;
        Value PatternIndex(std::size_t) const;
        std::vector<Value> Spread() const;
        Value PushAll(const std::vector<Value>&) const;
        Value Pop(bool) const;
        Value RemoveAt(const Value&) const;
        Value IndexOf(const Value&) const;
        Value Includes(const Value&,const Value&) const;
        Value Map(const std::string&,const std::function<Value(Value,Value,Value)>&) const;
        Value Select(bool,const std::function<Value(Value,Value,Value)>&) const;
    };
    using Values=std::vector<Value>;
    struct Node {
        std::string element,keyType,valueType;
        Values items;std::vector<std::pair<Value,Value>> fields;
        std::function<Value(Value,const Values&)> method;
        std::weak_ptr<Node> owner;
    };
    inline std::runtime_error Error(const std::string& text){return std::runtime_error(text);}
    inline void Require(bool valid,const char* text){if(!valid)throw Error(text);}
    inline const Value Undefined{};
    inline const Value Null=[](){Value v;v.tag=Kind::Null;return v;}();
    inline Value Number(double n){Value v;v.tag=Kind::Number;v.number=n;return v;}
    inline Value Bool(bool b){Value v;v.tag=Kind::Bool;v.flag=b;return v;}
    inline Value Text(std::u16string s){Value v;v.tag=Kind::Text;v.text=std::move(s);return v;}
    inline Value Object(){Value v;v.tag=Kind::Object;v.data=std::make_shared<Node>();return v;}
    inline Value Bound(const Value& owner,std::function<Value(Value,const Values&)> method){Value v;v.tag=Kind::Function;v.data=std::make_shared<Node>();v.data->owner=owner.data;v.data->method=std::move(method);return v;}
    template<class F> Value Eval(F block){return block();}
    inline void Discard(const Value&){}
    inline double NaN(){return std::numeric_limits<double>::quiet_NaN();}
    inline double Infinity(){return std::numeric_limits<double>::infinity();}
    inline Value Finite(const Value& v){return Bool(std::isfinite(v.Number()));}
    template<class F> Value Argument(const Values& args,std::size_t i,F fallback){return i<args.size()&&!args[i].IsUndefined()?args[i]:fallback();}
    inline Values Append(Values a,const Values& b){a.insert(a.end(),b.begin(),b.end());return a;}
    inline std::size_t Index(const Value& v){double n=v.Number();Require(std::isfinite(n)&&n>=0&&n<=2147483647.0&&n==std::trunc(n),"Invalid index");return static_cast<std::size_t>(n);}
    inline std::string Element(const std::string& t){if(t.ends_with("[]"))return t.substr(0,t.size()-2);if(t.ends_with("[,]"))return t.substr(0,t.size()-3)+"[]";auto p=t.find('<');Require(p!=std::string::npos&&t.ends_with(">"),"Collection type");return t.substr(p+1,t.size()-p-2);}
    inline std::vector<std::string> Types(const std::string& t){std::vector<std::string> out;int depth=0;std::size_t start=0;for(std::size_t i=0;i<t.size();i++){if(t[i]=='<')depth++;if(t[i]=='>')depth--;if(t[i]==','&&depth==0){out.push_back(t.substr(start,i-start));start=i+1;}}out.push_back(t.substr(start));for(auto& part:out){auto p=part.find_first_not_of(' ');auto q=part.find_last_not_of(' ');part=p==std::string::npos?"":part.substr(p,q-p+1);}return out;}
    inline Value Default(const std::string& t){if(t=="bool")return Bool(false);if(t=="double"||t=="float"||t=="int"||t=="uint"||t=="long"||t=="ulong")return Number(0);return t=="void"?Undefined:Null;}
    inline Value Convert(Value v,std::string t){
        if(t.starts_with("const "))t=t.substr(6);
        if(t=="void")return Undefined;if(t=="value")return v;
        if(t=="double")return Number(v.Number());if(t=="float")return Number(static_cast<float>(v.Number()));
        if(t=="bool"){Require(v.tag==Kind::Bool,"Expected bool");return v;}
        if(t=="string"){Require(v.tag==Kind::Text||v.tag==Kind::Null,"Expected text");return v;}
        if(t=="int"||t=="uint"||t=="long"||t=="ulong"){
            double n=v.Number(),min=t=="int"?-2147483648.0:t=="long"?-9223372036854775808.0:0,max=t=="int"?2147483648.0:t=="uint"?4294967296.0:t=="long"?9223372036854775808.0:18446744073709551616.0;
            Require(std::isfinite(n)&&n==std::trunc(n)&&n>=min&&n<max,"Annotated integer out of range");return Number(n);
        }
        if(v.tag==Kind::Null)return v;
        if(t.ends_with("[]")||t.ends_with("[,]")||t.starts_with("List<")||t.starts_with("Queue<")||t.starts_with("Stack<")){
            v.RequireSequence();Require(v.data->element==Element(t),"Collection element type");
            if(t.ends_with("[,]")){std::size_t width=0;bool first=true;for(const auto& row:v.data->items){auto n=Index(row.Length());Require(first||width==n,"Rectangular shape");width=n;first=false;}}
        }else if(t.starts_with("Dictionary<")){Require(v.tag==Kind::Dictionary,"Expected dictionary");auto p=Types(Element(t));Require(p.size()==2&&p[0]==v.data->keyType&&p[1]==v.data->valueType,"Dictionary type");}
        else if(t.starts_with("METH_"))Require(v.tag==Kind::Function,"Expected delegate");
        else Require(v.tag==Kind::Object,"Expected class object");return v;
    }
    inline Value Sequence(const std::string& t,const Values& values){Value v;v.tag=Kind::Sequence;v.data=std::make_shared<Node>();v.data->element=Element(t);for(const auto& x:values)v.data->items.push_back(Convert(x,v.data->element));return v;}
    inline Value Allocate(const std::string& t,const Value& count){auto v=Sequence(t,{});v.data->items.resize(Index(count),Default(v.data->element));return v;}
    inline Value Dictionary(const std::string& t,const Values& pairs){auto p=Types(Element(t));Require(p.size()==2&&pairs.size()%2==0,"Dictionary type");Value v;v.tag=Kind::Dictionary;v.data=std::make_shared<Node>();v.data->keyType=p[0];v.data->valueType=p[1];for(std::size_t i=0;i<pairs.size();i+=2)v.Set(pairs[i],pairs[i+1]);return v;}
    inline double Value::Number() const {Require(tag==Kind::Number,"Expected number");return number;}
    inline const std::u16string& Value::String() const {Require(tag==Kind::Text,"Expected text");return text;}
    inline bool Value::Truth() const {switch(tag){case Kind::Undefined:case Kind::Null:return false;case Kind::Bool:return flag;case Kind::Number:return number!=0&&!std::isnan(number);case Kind::Text:return !text.empty();default:return true;}}
    inline bool Value::Same(const Value& b) const {if(tag!=b.tag)return false;switch(tag){case Kind::Undefined:case Kind::Null:return true;case Kind::Number:return number==b.number;case Kind::Bool:return flag==b.flag;case Kind::Text:return text==b.text;default:return data==b.data;}}
    inline Value Value::Call(const Values& args) const {Require(tag==Kind::Function,"Not callable");Value self;self.tag=Kind::Object;self.data=receiver?receiver:data->owner.lock();Require(bool(self.data),"Expired receiver");return data->method(self,args);}
    inline void Value::RequireSequence() const {Require(tag==Kind::Sequence,"Expected sequence");}
    inline void Value::RequireObject() const {Require(tag==Kind::Dictionary||tag==Kind::Object,"Expected data object");}
    inline Value Value::Get(const Value& key) const {
        if(tag==Kind::Sequence)return data->items.at(Index(key));
        if(tag==Kind::Text)return Text(std::u16string(1,text.at(Index(key))));
        RequireObject();Value k=tag==Kind::Dictionary?Convert(key,data->keyType):key;if(tag==Kind::Object)(void)k.String();
        for(const auto& e:data->fields)if(e.first.Same(k)){Value v=e.second;if(v.tag==Kind::Function){v.receiver=v.data->owner.lock();}return v;}
        return tag==Kind::Dictionary?Default(data->valueType):Undefined;
    }
    inline Value Value::Property(const Value& key) const {if(tag==Kind::Dictionary){auto k=Convert(key,data->keyType);return Contains(k)?Get(k):Undefined;}return Get(key);}
    inline void RequireAcyclic(const std::shared_ptr<Node>& owner,const Value& value){
        Values pending{value};std::unordered_set<const Node*> seen;
        while(!pending.empty()){
            auto v=pending.back();pending.pop_back();
            Require(v.receiver!=owner,"Cyclic reference graph is unsupported");
            if(v.receiver){Value receiver;receiver.data=v.receiver;pending.push_back(receiver);}
            if(!v.data)continue;
            Require(v.data!=owner,"Cyclic reference graph is unsupported");
            if(!seen.insert(v.data.get()).second)continue;
            for(const auto& item:v.data->items)pending.push_back(item);
            for(const auto& e:v.data->fields){pending.push_back(e.first);pending.push_back(e.second);}
        }
    }
    inline Value Value::Set(const Value& key,Value value) const {
        RequireAcyclic(data,value);
        if(tag==Kind::Sequence){value=Convert(value,data->element);data->items.at(Index(key))=value;return value;}
        RequireObject();Value k=tag==Kind::Dictionary?Convert(key,data->keyType):key;if(tag==Kind::Object)(void)k.String();
        if(tag==Kind::Dictionary)value=Convert(value,data->valueType);
        for(auto& e:data->fields)if(e.first.Same(k)){e.second=value;return value;}data->fields.emplace_back(k,value);return value;
    }
    inline Value Value::Length() const {if(tag==Kind::Sequence)return mu_core::Number(static_cast<double>(data->items.size()));if(tag==Kind::Dictionary)return mu_core::Number(static_cast<double>(data->fields.size()));if(tag==Kind::Text)return mu_core::Number(static_cast<double>(text.size()));throw Error("Null length");}
    inline bool Value::Contains(const Value& key) const {RequireObject();Value k=tag==Kind::Dictionary?Convert(key,data->keyType):key;for(const auto& e:data->fields)if(e.first.Same(k))return true;return false;}
    inline Value Value::Remove(const Value& key) const {Require(tag==Kind::Dictionary,"Expected dictionary");auto k=Convert(key,data->keyType);auto size=data->fields.size();std::erase_if(data->fields,[&](const auto& e){return e.first.Same(k);});return Bool(size!=data->fields.size());}
    inline std::uint64_t PropertyIndex(const std::u16string& s){if(s.empty()||(s.size()>1&&s[0]==u'0')||s.size()>10)return UINT64_MAX;std::uint64_t n=0;for(auto c:s){if(c<u'0'||c>u'9')return UINT64_MAX;n=n*10+static_cast<unsigned>(c-u'0');}return n<4294967295ULL?n:UINT64_MAX;}
    inline Values Value::Keys() const {RequireObject();Values keys;for(const auto& e:data->fields)keys.push_back(e.first);if(tag==Kind::Dictionary&&data->keyType=="string")std::stable_sort(keys.begin(),keys.end(),[](const Value& a,const Value& b){return PropertyIndex(a.String())<PropertyIndex(b.String());});return keys;}
    inline Value Value::PatternIndex(std::size_t i) const {RequireSequence();return i<data->items.size()?data->items[i]:Undefined;}
    inline Values Value::Spread() const {RequireSequence();return data->items;}
    inline Value Value::PushAll(const Values& values) const {RequireSequence();for(const auto& v:values){RequireAcyclic(data,v);data->items.push_back(Convert(v,data->element));}return Length();}
    inline Value Value::Pop(bool front) const {RequireSequence();Require(!data->items.empty(),"Empty collection");auto i=front?std::size_t(0):data->items.size()-1;auto value=data->items[i];data->items.erase(data->items.begin()+static_cast<std::ptrdiff_t>(i));return value;}
    inline Value Value::RemoveAt(const Value& key) const {RequireSequence();auto i=Index(key);Require(i<data->items.size(),"Invalid index");data->items.erase(data->items.begin()+static_cast<std::ptrdiff_t>(i));return Undefined;}
    inline Value Value::IndexOf(const Value& value) const {RequireSequence();for(std::size_t i=0;i<data->items.size();i++)if(data->items[i].Same(value))return mu_core::Number(static_cast<double>(i));return mu_core::Number(-1);}
    inline Value Value::Includes(const Value& value,const Value& from) const {RequireSequence();double start=from.Number();start=std::isnan(start)?0:std::trunc(start);if(start<0)start=std::max(static_cast<double>(data->items.size())+start,0.0);if(start>=static_cast<double>(data->items.size()))return Bool(false);for(auto i=static_cast<std::size_t>(start);i<data->items.size();i++){auto v=data->items[i];if(v.Same(value)||(v.tag==Kind::Number&&value.tag==Kind::Number&&std::isnan(v.number)&&std::isnan(value.number)))return Bool(true);}return Bool(false);}
    inline Value Value::Map(const std::string& t,const std::function<Value(Value,Value,Value)>& callback) const {RequireSequence();auto count=data->items.size();auto out=Sequence(t,{});for(std::size_t i=0;i<count;i++){Require(i<data->items.size(),"Sparse map result is unsupported");auto item=data->items[i];auto value=callback(item,mu_core::Number(static_cast<double>(i)),*this);out.PushAll({value});}return out;}
    inline Value Value::Select(bool some,const std::function<Value(Value,Value,Value)>& callback) const {RequireSequence();auto count=data->items.size();Values out;for(std::size_t i=0;i<count;i++)if(i<data->items.size()){auto item=data->items[i];if(callback(item,mu_core::Number(static_cast<double>(i)),*this).Truth()){if(some)return Bool(true);out.push_back(item);}}return some?Bool(false):Sequence(data->element+"[]",out);}
    inline Value Cast(Value v,const std::string& t){if(t=="int"||t=="uint"||t=="long"||t=="ulong")return Convert(Number(std::trunc(v.Number())),t);return Convert(v,t);}
    inline Value AssignFields(Value target,const Values& fields,const Values& sources){Require(target.tag==Kind::Object,"Expected class target");for(const auto& source:sources){if(source.Nullish())continue;source.RequireObject();for(const auto& key:source.Keys()){auto value=source.Get(key);if(source.tag==Kind::Object&&value.tag==Kind::Function)continue;std::size_t i=0;while(i<fields.size()&&!fields[i].Same(key))i+=2;Require(i<fields.size(),"Unknown class data field");auto text=fields[i+1].String();std::string type;for(auto c:text){Require(c<128,"Invalid type name");type.push_back(static_cast<char>(c));}Require(!type.starts_with("const "),"Read-only class field");target.Set(key,Convert(value,type));}}return target;}
    inline Value Assign(Value target,const Values& sources){Require(target.tag==Kind::Dictionary,"Expected dictionary target");for(const auto& source:sources){if(source.Nullish())continue;Require(source.tag==Kind::Dictionary,"Expected dictionary source");for(const auto& key:source.Keys())target.Set(key,source.Get(key));}return target;}
    inline double Pow(double x,double y){if(std::isnan(y))return NaN();if(y==0)return 1;if(std::isnan(x))return NaN();bool odd=std::isfinite(y)&&y==std::trunc(y)&&std::fmod(std::abs(y),2)==1,negative=std::signbit(x);if(std::isinf(x))return y>0?(negative&&odd?-Infinity():Infinity()):(negative&&odd?-0.0:0.0);if(x==0)return y>0?(negative&&odd?-0.0:0.0):(negative&&odd?-Infinity():Infinity());if(std::isinf(y)){double a=std::abs(x);return a==1?NaN():(a>1)==(y>0)?Infinity():0;}if(x<0&&y!=std::trunc(y))return NaN();return std::pow(x,y);}
    inline Value Binary(const std::string& op,const Value& a,const Value& b){
        if(op=="=="||op=="==="||op=="!="||op=="!==")return Bool(op=="!="||op=="!=="?!a.Same(b):a.Same(b));
        if(op=="+"&&a.tag==Kind::Text&&b.tag==Kind::Text)return Text(a.text+b.text);
        double x=a.Number(),y=b.Number();
        if(op=="<")return Bool(x<y);if(op=="<=")return Bool(x<=y);if(op==">")return Bool(x>y);if(op==">=")return Bool(x>=y);
        if(op=="+")return Number(x+y);if(op=="-")return Number(x-y);if(op=="*")return Number(x*y);if(op=="/")return Number(x/y);if(op=="%")return Number(std::fmod(x,y));if(op=="**")return Number(Pow(x,y));
        auto l=mu_js::to_int32(x),r=mu_js::to_int32(y);auto shift=static_cast<unsigned>(r)&31U;
        if(op=="&")return Number(l&r);if(op=="|")return Number(l|r);if(op=="^")return Number(l^r);
        if(op=="<<")return Number(static_cast<std::int32_t>(static_cast<std::uint32_t>(l)<<shift));if(op==">>")return Number(l>>shift);if(op==">>>")return Number(static_cast<std::uint32_t>(l)>>shift);throw Error("Unsupported operator");
    }
    inline Value Unary(const std::string& op,const Value& a){if(op=="!")return Bool(!a.Truth());if(op=="~")return Number(~mu_js::to_int32(a.Number()));if(op=="+")return Number(a.Number());if(op=="-")return Number(-a.Number());throw Error("Unsupported unary");}
    inline Value Math(const std::string& name,const Values& args){
        if(name=="min"||name=="max"){bool max=name=="max";double result=max?-Infinity():Infinity();for(const auto& v:args){double n=v.Number();if(std::isnan(n))return Number(n);if((max?n>result:n<result)||(n==0&&result==0&&(max?!std::signbit(n):std::signbit(n))))result=n;}return Number(result);}
        double x=args.at(0).Number();
        if(name=="sqrt")return Number(std::sqrt(x));if(name=="abs")return Number(std::abs(x));if(name=="floor")return Number(std::floor(x));if(name=="ceil")return Number(std::ceil(x));if(name=="trunc")return Number(std::trunc(x));if(name=="sin")return Number(std::sin(x));if(name=="cos")return Number(std::cos(x));if(name=="tan")return Number(std::tan(x));if(name=="pow")return Number(Pow(x,args.at(1).Number()));if(name=="round")return Number(mu_js::round(x));if(name=="sign")return Number(mu_js::sign(x));if(name=="clz32")return Number(std::countl_zero(static_cast<std::uint32_t>(mu_js::to_int32(x))));throw Error("Unsupported math");
    }
}
