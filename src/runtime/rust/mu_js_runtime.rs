// Shared, checked reference values for generated Rust collection/class methods.
// Include this module once in the containing Rust crate.
#[allow(dead_code)]
pub mod mu_js {
    use std::cell::RefCell;
    use std::rc::{Rc,Weak};
    use std::collections::BTreeMap;

    #[derive(Clone)]
    pub enum Value {
        Undefined, Null, Number(f64), Bool(bool), Text(Rc<Vec<u16>>),
        Sequence(Rc<RefCell<Sequence>>), Dictionary(Rc<RefCell<Dictionary>>),
        Object(Rc<RefCell<BTreeMap<String, Value>>>),
        Function(Rc<dyn Fn(Vec<Value>) -> Value>),
        BoundMethod(Rc<RefCell<BTreeMap<String,Value>>>,fn(Value,Vec<Value>)->Value),
        OwnMethod(Weak<RefCell<BTreeMap<String,Value>>>,fn(Value,Vec<Value>)->Value),
    }
    pub struct Sequence { pub element: String, pub values: Vec<Value> }
    pub struct Dictionary { pub key_type: String, pub value_type: String, pub entries: Vec<(Value,Value)> }
    pub fn number(value:f64)->Value { Value::Number(value) }
    pub fn text(value:&[u16])->Value { Value::Text(Rc::new(value.to_vec())) }
    pub fn to_int32(value:f64)->i32 {
        if !value.is_finite() || value==0.0 {return 0;}
        let mut low=value.trunc()%4294967296.0;
        if low<0.0 {low+=4294967296.0;}
        if low>=2147483648.0 {low-=4294967296.0;}
        low as i32
    }
    pub fn index(value:&Value)->usize {
        let n=value.number();
        assert!(n.is_finite() && n>=0.0 && n<=2147483647.0 && n.trunc()==n,"Invalid collection index");
        n as usize
    }
    pub fn arguments(types:&str)->Vec<String> {
        let mut result=Vec::new();let mut depth=0;let mut start=0;
        for (i,c) in types.char_indices(){match c {'<'=>depth+=1,'>'=>depth-=1,',' if depth==0=>{result.push(types[start..i].trim().to_owned());start=i+1;},_=>{}}}
        result.push(types[start..].trim().to_owned());result
    }
    pub fn element_type(kind:&str)->String {
        if let Some(t)=kind.strip_suffix("[]"){return t.to_owned();}
        if let Some(t)=kind.strip_suffix("[,]"){return format!("{t}[]");}
        kind.split_once('<').expect("Collection type").1.strip_suffix('>').unwrap().to_owned()
    }
    pub fn default_value(kind:&str)->Value {
        match kind {"bool"=>Value::Bool(false),"double"|"float"|"int"|"uint"|"long"|"ulong"=>number(0.0),"void"=>Value::Undefined,_=>Value::Null}
    }
    pub fn convert(value:Value,kind:&str)->Value {
        let kind=kind.strip_prefix("const ").unwrap_or(kind);
        match kind {
            "void"=>Value::Undefined,
            "double"=>number(value.number()),
            "float"=>number(value.number() as f32 as f64),
            "bool"=>{assert!(matches!(value,Value::Bool(_)),"Expected bool");value},
            "int"|"uint"|"long"|"ulong"=>{
                let n=value.number();
                let (min,max)=match kind {"int"=>(-2147483648.0,2147483648.0),"uint"=>(0.0,4294967296.0),"long"=>(-9223372036854775808.0,9223372036854775808.0),_=>(0.0,18446744073709551616.0)};
                assert!(n.is_finite()&&n.trunc()==n&&n>=min&&n<max,"Annotated integer out of range");number(n)
            },
            "string"=>{assert!(matches!(value,Value::Text(_)|Value::Null),"Expected string");value},
            _=>{
                if matches!(value,Value::Null){return value;}
                if kind.ends_with("[]") || kind.ends_with("[,]") || ["List<","Queue<","Stack<"].iter().any(|p|kind.starts_with(p)) {
                    if let Value::Sequence(s)=&value {
                        let s=s.borrow();assert_eq!(s.element,element_type(kind),"Collection element type");
                        if kind.ends_with("[,]"){let mut width=None;for row in &s.values{let n=index(&row.length());if let Some(w)=width{assert_eq!(w,n,"Rectangular array shape");}else{width=Some(n);}}}
                    } else {panic!("Expected collection");}
                } else if kind.starts_with("Dictionary<") {
                    if let Value::Dictionary(d)=&value {let parts=arguments(&element_type(kind));let d=d.borrow();assert_eq!(parts,vec![d.key_type.clone(),d.value_type.clone()],"Dictionary type");}else{panic!("Expected dictionary");}
                } else if kind.starts_with("METH_") {assert!(matches!(value,Value::Function(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_)),"Expected delegate");}
                value
            },
        }
    }
    pub fn cast(value:Value,kind:&str)->Value {
        if ["int","uint","long","ulong"].contains(&kind){return convert(number(value.number().trunc()),kind);}
        convert(value,kind)
    }
    pub fn sequence(kind:&str,values:Vec<Value>)->Value {
        let element=element_type(kind);
        let values=values.into_iter().map(|v|convert(v,&element)).collect();
        Value::Sequence(Rc::new(RefCell::new(Sequence{element,values})))
    }
    pub fn allocate(kind:&str,count:Value)->Value {
        let element=element_type(kind);sequence(kind,vec![default_value(&element);index(&count)])
    }
    pub fn dictionary(kind:&str,entries:Vec<(Value,Value)>)->Value {
        let parts=arguments(&element_type(kind));assert_eq!(parts.len(),2,"Dictionary types");
        let value=Value::Dictionary(Rc::new(RefCell::new(Dictionary{key_type:parts[0].clone(),value_type:parts[1].clone(),entries:vec![]})));
        for (key,item) in entries {value.set(key,item);}
        value
    }
    impl Value {
        pub fn require_sequence(&self) {assert!(matches!(self,Value::Sequence(_)),"Expected sequence");}
        pub fn require_data_object(&self) {assert!(matches!(self,Value::Dictionary(_)|Value::Object(_)),"Expected data object");}
        pub fn pattern_index(&self,index:usize)->Value {match self{Value::Sequence(s)=>s.borrow().values.get(index).cloned().unwrap_or(Value::Undefined),_=>panic!("Expected sequence")}}
        pub fn spread(&self)->Vec<Value> {match self{Value::Sequence(s)=>s.borrow().values.clone(),_=>panic!("Expected sequence")}}
        pub fn push_all(&self,items:Vec<Value>)->Value {self.require_sequence();for item in items {self.push(item);}self.length()}
        pub fn includes(&self,item:&Value,from:Value)->Value {
            let values=self.spread();let len=values.len();let n=from.number();
            let start=if n.is_nan(){0}else if n>=0.0{n.trunc().min(len as f64) as usize}else{(len as f64+n.trunc()).max(0.0) as usize};
            Value::Bool(values.iter().skip(start).any(|v|v.same(item)||matches!((v,item),(Value::Number(a),Value::Number(b)) if a.is_nan()&&b.is_nan())))
        }
        pub fn map(&self,kind:&str,mut callback:impl FnMut(Value,Value,Value)->Value)->Value {
            self.require_sequence();let len=index(&self.length());let mut output=Vec::with_capacity(len);let element=element_type(kind);
            for i in 0..len {
                let item=match self{Value::Sequence(s)=>s.borrow().values.get(i).cloned().expect("Sparse map result unsupported"),_=>unreachable!()};
                output.push(convert(callback(item,number(i as f64),self.clone()),&element));
            }
            sequence(kind,output)
        }
        pub fn is_nullish(&self)->bool {matches!(self,Value::Null|Value::Undefined)}
        // Optional property access observes absence, not a dictionary's typed default.
        pub fn property(&self,key:&Value)->Value {
            if let Value::Dictionary(d)=self {
                let key=convert(key.clone(),&d.borrow().key_type);
                if self.contains(&key){self.get(&key)}else{Value::Undefined}
            }else{self.get(key)}
        }
        pub fn select(&self,some:bool,mut predicate:impl FnMut(Value,Value,Value)->Value)->Value {
            let (element,len)=match self {Value::Sequence(s)=>{let s=s.borrow();(s.element.clone(),s.values.len())},_=>panic!("Expected sequence")};
            let mut selected=Vec::new();
            for i in 0..len {
                // Snapshot length, but fetch each current element immediately before
                // the callback. Never hold a RefCell borrow while calling user code.
                let item=match self {Value::Sequence(s)=>s.borrow().values.get(i).cloned(),_=>unreachable!()};
                if let Some(item)=item {if predicate(item.clone(),number(i as f64),self.clone()).boolean(){
                    if some{return Value::Bool(true);}selected.push(item);
                }}
            }
            if some{Value::Bool(false)}else{sequence(&format!("{element}[]"),selected)}
        }
        pub fn number(&self)->f64 {match self {Value::Number(n)=>*n,_=>panic!("Expected number")}}
        pub fn boolean(&self)->bool {match self {Value::Bool(b)=>*b,Value::Null|Value::Undefined=>false,Value::Number(n)=>*n!=0.0&&!n.is_nan(),Value::Text(s)=>!s.is_empty(),_=>true}}
        pub fn string(&self)->String {match self {Value::Text(s)=>String::from_utf16_lossy(s),_=>panic!("Expected text")}}
        pub fn object()->Value {Value::Object(Rc::new(RefCell::new(BTreeMap::new())))}
        pub fn function(f:impl Fn(Vec<Value>)->Value+'static)->Value {Value::Function(Rc::new(f))}
        pub fn bound(owner:&Value,method:fn(Value,Vec<Value>)->Value)->Value {if let Value::Object(o)=owner{Value::BoundMethod(o.clone(),method)}else{panic!("Expected receiver")}}
        pub fn call(&self,args:Vec<Value>)->Value {match self {Value::Function(f)=>f(args),Value::BoundMethod(o,f)=>f(Value::Object(o.clone()),args),Value::OwnMethod(o,f)=>f(Value::Object(o.upgrade().expect("Released receiver")),args),_=>panic!("Not callable")}}
        pub fn same(&self,other:&Value)->bool {match (self,other) {
            (Value::Undefined,Value::Undefined)|(Value::Null,Value::Null)=>true,
            (Value::Number(a),Value::Number(b))=>a==b,(Value::Bool(a),Value::Bool(b))=>a==b,(Value::Text(a),Value::Text(b))=>a==b,
            (Value::Sequence(a),Value::Sequence(b))=>Rc::ptr_eq(a,b),(Value::Dictionary(a),Value::Dictionary(b))=>Rc::ptr_eq(a,b),
            (Value::Object(a),Value::Object(b))=>Rc::ptr_eq(a,b),(Value::Function(a),Value::Function(b))=>Rc::ptr_eq(a,b),
            (Value::BoundMethod(a,f),Value::BoundMethod(b,g))=>Rc::ptr_eq(a,b)&&std::ptr::fn_addr_eq(*f,*g),_=>false}}
        pub fn get(&self,key:&Value)->Value {match self {
            Value::Sequence(s)=>s.borrow().values.get(index(key)).expect("Array bounds").clone(),
            Value::Text(s)=>text(&[*s.get(index(key)).expect("String bounds")]),
            Value::Dictionary(d)=>{let d=d.borrow();let key=convert(key.clone(),&d.key_type);d.entries.iter().find(|(k,_)|k.same(&key)).map(|(_,v)|v.clone()).unwrap_or_else(||default_value(&d.value_type))},
            Value::Object(o)=>{let value=o.borrow().get(&key.string()).cloned().unwrap_or(Value::Undefined);if let Value::OwnMethod(owner,f)=value{Value::BoundMethod(owner.upgrade().expect("Released receiver"),f)}else{value}},_=>panic!("Null or invalid indexed access")}}
        pub fn set(&self,key:Value,value:Value)->Value {match self {
            Value::Sequence(s)=>{let mut s=s.borrow_mut();let value=convert(value,&s.element);*s.values.get_mut(index(&key)).expect("Array bounds")=value.clone();value},
            Value::Dictionary(d)=>{let mut d=d.borrow_mut();let key=convert(key,&d.key_type);let value=convert(value,&d.value_type);if let Some((_,v))=d.entries.iter_mut().find(|(k,_)|k.same(&key)){*v=value.clone();}else{d.entries.push((key,value.clone()));}value},
            Value::Object(o)=>{
                // A method stored on its own receiver must not keep that receiver
                // alive forever. Reading it produces an owning bound callback.
                let stored=if let Value::BoundMethod(owner,f)=&value {if Rc::ptr_eq(owner,o){Value::OwnMethod(Rc::downgrade(o),*f)}else{value.clone()}}else{value.clone()};
                o.borrow_mut().insert(key.string(),stored);value
            },_=>panic!("Null or invalid indexed store")}}
        pub fn length(&self)->Value {number(match self {Value::Sequence(s)=>s.borrow().values.len(),Value::Dictionary(d)=>d.borrow().entries.len(),Value::Text(s)=>s.len(),_=>panic!("Null length")} as f64)}
        pub fn keys(&self)->Vec<Value>{match self{Value::Dictionary(d)=>{
            let d=d.borrow();let mut keys:Vec<Value>=d.entries.iter().map(|(k,_)|k.clone()).collect();
            if d.key_type=="string" {keys.sort_by_key(|key|{
                let s=key.string();match s.parse::<u32>(){Ok(n) if n<u32::MAX && n.to_string()==s=>(0,n),_=>(1,0)}
            });}keys
        },Value::Object(o)=>o.borrow().keys().map(|s|text(&s.encode_utf16().collect::<Vec<_>>())).collect(),_=>panic!("Expected dictionary")}}
        pub fn contains(&self,key:&Value)->bool {match self {Value::Dictionary(d)=>d.borrow().entries.iter().any(|(k,_)|k.same(key)),Value::Object(o)=>o.borrow().contains_key(&key.string()),_=>false}}
        pub fn remove(&self,key:&Value)->Value {match self {Value::Dictionary(d)=>{let mut d=d.borrow_mut();let len=d.entries.len();d.entries.retain(|(k,_)|!k.same(key));Value::Bool(len!=d.entries.len())},_=>panic!("Expected dictionary")}}
        pub fn clear(&self){match self{Value::Sequence(s)=>s.borrow_mut().values.clear(),Value::Dictionary(d)=>d.borrow_mut().entries.clear(),_=>panic!("Null clear")}}
        pub fn push(&self,value:Value)->Value {match self{Value::Sequence(s)=>{let mut s=s.borrow_mut();let value=convert(value,&s.element);s.values.push(value);number(s.values.len() as f64)},_=>panic!("Null push")}}
        pub fn pop(&self,front:bool)->Value {match self{Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.values.is_empty(),"Empty collection");if front{s.values.remove(0)}else{s.values.pop().unwrap()}},_=>panic!("Null pop")}}
        pub fn index_of(&self,value:&Value)->Value{match self{Value::Sequence(s)=>number(s.borrow().values.iter().position(|v|v.same(value)).map(|i|i as f64).unwrap_or(-1.0)),_=>panic!("Expected list")}}
        pub fn remove_at(&self,key:&Value){match self{Value::Sequence(s)=>{s.borrow_mut().values.remove(index(key));},_=>panic!("Expected list")}}
    }
    // Own data properties of typed dictionaries only; no getters or proxies.
    pub fn assign(target:Value,sources:Vec<Value>)->Value {
        assert!(matches!(target,Value::Dictionary(_)),"Expected dictionary target");
        for source in sources {
            if source.is_nullish(){continue;}
            assert!(matches!(source,Value::Dictionary(_)),"Expected dictionary source");
            for key in source.keys(){target.set(key.clone(),source.get(&key));}
        }
        target
    }
    pub fn assign_fields(target:Value,sources:Vec<Value>,fields:&[(&str,&str)])->Value {
        assert!(matches!(target,Value::Object(_)),"Expected class target");
        for source in sources {
            if source.is_nullish(){continue;}
            assert!(matches!(source,Value::Dictionary(_)),"Expected dictionary source");
            for key in source.keys(){
                let name=key.string();let kind=fields.iter().find(|(k,_)|*k==name).expect("Undeclared class field").1;
                assert!(!kind.starts_with("const "),"Readonly class field");
                target.set(key.clone(),convert(source.get(&key),kind));
            }
        }
        target
    }
    // ECMA-262 Number::exponentiate exceptional cases; finite transcendental
    // results still use the host math implementation (no cross-platform bit promise).
    pub fn pow(x:f64,y:f64)->f64 {
        if y.is_nan(){return f64::NAN;}
        if y==0.0{return 1.0;}
        if x.is_nan(){return f64::NAN;}
        let odd=y.is_finite() && y.trunc()==y && y.abs()%2.0==1.0;
        if x.is_infinite(){return if y>0.0 {if x.is_sign_negative()&&odd{f64::NEG_INFINITY}else{f64::INFINITY}}else if x.is_sign_negative()&&odd{-0.0}else{0.0};}
        if x==0.0{return if y>0.0 {if x.is_sign_negative()&&odd{-0.0}else{0.0}}else if x.is_sign_negative()&&odd{f64::NEG_INFINITY}else{f64::INFINITY};}
        if y.is_infinite(){let a=x.abs();return if a==1.0{f64::NAN}else if (a>1.0)==(y>0.0){f64::INFINITY}else{0.0};}
        if x<0.0&&y.trunc()!=y{return f64::NAN;}
        x.powf(y)
    }
    pub fn binary(op:&str,a:Value,b:Value)->Value {
        if ["==","===","!=","!=="].contains(&op){return Value::Bool(if op=="!="||op=="!=="{!a.same(&b)}else{a.same(&b)});}
        if op=="+" {if let (Value::Text(x),Value::Text(y))=(&a,&b){let mut s=(**x).clone();s.extend(y.iter());return text(&s);}}
        let x=a.number();let y=b.number();
        match op {"<"=>Value::Bool(x<y),"<="=>Value::Bool(x<=y),">"=>Value::Bool(x>y),">="=>Value::Bool(x>=y),
            "+"=>number(x+y),"-"=>number(x-y),"*"=>number(x*y),"**"=>number(pow(x,y)),"/"=>number(x/y),"%"=>number(x%y),
            "&"=>number((to_int32(x)&to_int32(y)) as f64),"|"=>number((to_int32(x)|to_int32(y)) as f64),"^"=>number((to_int32(x)^to_int32(y)) as f64),
            "<<"=>number(to_int32(x).wrapping_shl(to_int32(y) as u32&31) as f64),">>"=>number((to_int32(x)>>(to_int32(y) as u32&31)) as f64),">>>"=>number(((to_int32(x) as u32)>>(to_int32(y) as u32&31)) as f64),_=>panic!("Unsupported operator")}
    }
    pub fn unary(op:&str,a:Value)->Value {match op {"!"=>Value::Bool(!a.boolean()),"~"=>number((!to_int32(a.number())) as f64),"+"=>number(a.number()),"-"=>number(-a.number()),_=>panic!("Unsupported unary")}}
    pub fn math(name:&str,values:Vec<Value>)->Value {
        if name=="min"||name=="max" {let max=name=="max";let mut r=if max{f64::NEG_INFINITY}else{f64::INFINITY};for v in values{let n=v.number();if n.is_nan(){return number(n);}if (if max{n>r}else{n<r})||(n==0.0&&r==0.0&&(if max{!n.is_sign_negative()}else{n.is_sign_negative()})){r=n;}}return number(r);}
        let x=values[0].number();number(match name {
            "sqrt"=>x.sqrt(),"abs"=>x.abs(),"floor"=>x.floor(),"ceil"=>x.ceil(),"trunc"=>x.trunc(),"sin"=>x.sin(),"cos"=>x.cos(),"tan"=>x.tan(),"pow"=>pow(x,values[1].number()),
            "sign"=>if x.is_nan()||x==0.0{x}else if x<0.0{-1.0}else{1.0},
            "round"=>if !x.is_finite()||x==0.0||x.abs()>=4503599627370496.0{x}else if x>=-0.5&&x<0.0{-0.0}else{let f=x.floor();if x-f<0.5{f}else{f+1.0}},
            "clz32"=>(to_int32(x) as u32).leading_zeros() as f64,_=>panic!("Unsupported math")})
    }
    // Opaque, non-reused handles. Freeing a host handle never invalidates aliases
    // retained in another handle, a nested collection or an object field.
    struct Handles { next:u32, values:BTreeMap<u32,Value> }
    thread_local! { static HANDLES:RefCell<Handles>=const {RefCell::new(Handles{next:0,values:BTreeMap::new()})}; }
    pub fn retain(value:Value)->u32 {HANDLES.with(|h|{let mut h=h.borrow_mut();h.next=h.next.checked_add(1).expect("Handle space exhausted");let id=h.next;h.values.insert(id,value);id})}
    pub fn handle(id:u32)->Value {HANDLES.with(|h|h.borrow().values.get(&id).cloned().expect("Invalid or released handle"))}
    pub fn release(id:u32){HANDLES.with(|h|{assert!(h.borrow_mut().values.remove(&id).is_some(),"Invalid or released handle");});}
    #[cfg(target_arch="wasm32")]
    mod exports {
        use super::*;
        #[unsafe(no_mangle)] pub extern "C" fn mu_handle_release(id:u32){release(id)}
        #[unsafe(no_mangle)] pub extern "C" fn mu_handle_clone(id:u32)->u32{retain(handle(id))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_number_new(n:f64)->u32{retain(number(n))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_number_get(id:u32)->f64{handle(id).number()}
        #[unsafe(no_mangle)] pub extern "C" fn mu_bool_new(n:i32)->u32{retain(Value::Bool(n!=0))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_bool_get(id:u32)->i32{i32::from(handle(id).boolean())}
        #[unsafe(no_mangle)] pub extern "C" fn mu_null_new()->u32{retain(Value::Null)}
        #[unsafe(no_mangle)] pub extern "C" fn mu_text_new()->u32{retain(text(&[]))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_text_append(id:u32,unit:u32){assert!(unit<=65535);HANDLES.with(|h|{let mut h=h.borrow_mut();let slot=h.values.get_mut(&id).expect("Invalid text handle");if let Value::Text(s)=slot{Rc::make_mut(s).push(unit as u16);}else{panic!("Expected text")}})}
        #[unsafe(no_mangle)] pub extern "C" fn mu_text_unit(id:u32,at:u32)->u32{if let Value::Text(s)=handle(id){*s.get(at as usize).expect("Text bounds") as u32}else{panic!("Expected text")}}
        #[unsafe(no_mangle)] pub extern "C" fn mu_sequence_new(kind:u32)->u32{retain(sequence(&handle(kind).string(),vec![]))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_dictionary_new(kind:u32)->u32{retain(dictionary(&handle(kind).string(),vec![]))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_get(id:u32,key:u32)->u32{retain(handle(id).get(&handle(key)))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_set(id:u32,key:u32,value:u32){handle(id).set(handle(key),handle(value));}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_push(id:u32,value:u32){handle(id).push(handle(value));}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_length(id:u32)->u32{index(&handle(id).length()) as u32}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_same(a:u32,b:u32)->i32{i32::from(handle(a).same(&handle(b)))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_clear(id:u32){handle(id).clear()}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_contains(id:u32,key:u32)->i32{i32::from(handle(id).contains(&handle(key)))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_remove(id:u32,key:u32)->i32{i32::from(handle(id).remove(&handle(key)).boolean())}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_pop(id:u32,front:i32)->u32{retain(handle(id).pop(front!=0))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_object_new()->u32{retain(Value::object())}
        #[unsafe(no_mangle)] pub extern "C" fn mu_value_call(id:u32,args:u32)->u32{
            let args=handle(args);let values=if let Value::Sequence(s)=args{s.borrow().values.clone()}else{panic!("Expected argument list")};
            retain(handle(id).call(values))
        }
    }
}
