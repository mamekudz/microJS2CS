// Shared, checked reference values for generated Rust collection/class methods.
// Include this module once in the containing Rust crate.
#[allow(dead_code)]
pub mod mu_js {
    use std::cell::RefCell;
    use std::rc::{Rc,Weak};
    use std::collections::BTreeMap;

    #[derive(Clone)]
    pub enum Value {
        Hole, Uninitialized, Undefined, Null, Number(f64), BigInt(i128), Bool(bool), Text(Rc<Vec<u16>>),
        Sequence(Rc<RefCell<Sequence>>), Dictionary(Rc<RefCell<Dictionary>>),
        Object(Rc<RefCell<ObjectData>>),
        Property(Rc<RefCell<PropertyDescriptor>>),
        Ordered(Rc<RefCell<OrderedCollection>>),
        Iterator(Rc<RefCell<CollectionIterator>>),
        WeakMap(Rc<RefCell<WeakMapData>>),
        RegExp(Rc<RegexData>),
        ManagedFunction(Rc<RefCell<ClosureData>>),
        Function(Rc<dyn Fn(Vec<Value>) -> Value>),
        DynamicFunction(Rc<dyn Fn(Value,Vec<Value>) -> Value>),
        BoundMethod(Rc<RefCell<ObjectData>>,fn(Value,Vec<Value>)->Value),
        OwnMethod(Weak<RefCell<ObjectData>>,fn(Value,Vec<Value>)->Value),
    }

    // Cooperative tracing of registered Rc nodes. Opaque native callbacks remain
    // conservative roots. Collection never runs during allocation or a JS call.
    #[derive(Clone)]
    pub struct ClosureData {
        pub cells: Vec<Rc<RefCell<Value>>>, pub receiver: Value, pub values: Vec<Value>,
        pub dynamic: bool, pub callback: fn(&ClosureData,Value,Vec<Value>)->Value,
    }
    enum WeakNode {WeakMap(Weak<RefCell<WeakMapData>>),Sequence(Weak<RefCell<Sequence>>),Dictionary(Weak<RefCell<Dictionary>>),Object(Weak<RefCell<ObjectData>>),Property(Weak<RefCell<PropertyDescriptor>>),Ordered(Weak<RefCell<OrderedCollection>>),Iterator(Weak<RefCell<CollectionIterator>>),Cell(Weak<RefCell<Value>>),Closure(Weak<RefCell<ClosureData>>)}
    enum StrongNode {WeakMap(Rc<RefCell<WeakMapData>>),Sequence(Rc<RefCell<Sequence>>),Dictionary(Rc<RefCell<Dictionary>>),Object(Rc<RefCell<ObjectData>>),Property(Rc<RefCell<PropertyDescriptor>>),Ordered(Rc<RefCell<OrderedCollection>>),Iterator(Rc<RefCell<CollectionIterator>>),Cell(Rc<RefCell<Value>>),Closure(Rc<RefCell<ClosureData>>)}
    thread_local! { static GRAPH: RefCell<Vec<WeakNode>> = const { RefCell::new(Vec::new()) }; static COLLECTING: std::cell::Cell<bool> = const {std::cell::Cell::new(false)}; }
    impl WeakNode {
        fn upgrade(&self)->Option<StrongNode>{match self{Self::WeakMap(v)=>v.upgrade().map(StrongNode::WeakMap),Self::Sequence(v)=>v.upgrade().map(StrongNode::Sequence),Self::Dictionary(v)=>v.upgrade().map(StrongNode::Dictionary),Self::Object(v)=>v.upgrade().map(StrongNode::Object),Self::Property(v)=>v.upgrade().map(StrongNode::Property),Self::Ordered(v)=>v.upgrade().map(StrongNode::Ordered),Self::Iterator(v)=>v.upgrade().map(StrongNode::Iterator),Self::Cell(v)=>v.upgrade().map(StrongNode::Cell),Self::Closure(v)=>v.upgrade().map(StrongNode::Closure)}}
        fn alive(&self)->bool{match self{Self::WeakMap(v)=>v.strong_count()>0,Self::Sequence(v)=>v.strong_count()>0,Self::Dictionary(v)=>v.strong_count()>0,Self::Object(v)=>v.strong_count()>0,Self::Property(v)=>v.strong_count()>0,Self::Ordered(v)=>v.strong_count()>0,Self::Iterator(v)=>v.strong_count()>0,Self::Cell(v)=>v.strong_count()>0,Self::Closure(v)=>v.strong_count()>0}}
    }
    impl StrongNode {
        fn address(&self)->usize{match self{Self::WeakMap(v)=>Rc::as_ptr(v) as usize,Self::Sequence(v)=>Rc::as_ptr(v) as usize,Self::Dictionary(v)=>Rc::as_ptr(v) as usize,Self::Object(v)=>Rc::as_ptr(v) as usize,Self::Property(v)=>Rc::as_ptr(v) as usize,Self::Ordered(v)=>Rc::as_ptr(v) as usize,Self::Iterator(v)=>Rc::as_ptr(v) as usize,Self::Cell(v)=>Rc::as_ptr(v) as usize,Self::Closure(v)=>Rc::as_ptr(v) as usize}}
        fn count(&self)->usize{match self{Self::WeakMap(v)=>Rc::strong_count(v),Self::Sequence(v)=>Rc::strong_count(v),Self::Dictionary(v)=>Rc::strong_count(v),Self::Object(v)=>Rc::strong_count(v),Self::Property(v)=>Rc::strong_count(v),Self::Ordered(v)=>Rc::strong_count(v),Self::Iterator(v)=>Rc::strong_count(v),Self::Cell(v)=>Rc::strong_count(v),Self::Closure(v)=>Rc::strong_count(v)}}
        fn edges(&self,out:&mut Vec<usize>)->Option<()>{match self{Self::WeakMap(node)=>{for (_,v) in &node.try_borrow().ok()?.entries{edge(v,out);}},Self::Sequence(node)=>{let v=node.try_borrow().ok()?;v.values.iter().for_each(|v|edge(v,out));},Self::Dictionary(node)=>{let v=node.try_borrow().ok()?;for (k,x) in &v.entries{edge(k,out);edge(x,out);}},Self::Object(node)=>{let v=node.try_borrow().ok()?;for (_,x) in &v.entries{edge(x,out);}},Self::Property(node)=>{let v=node.try_borrow().ok()?;edge(&v.value,out);if let Some(x)=&v.getter{edge(x,out);}},Self::Ordered(node)=>{let v=node.try_borrow().ok()?;for (k,x) in v.entries.iter().flatten(){edge(k,out);edge(x,out);}},Self::Iterator(node)=>{let v=node.try_borrow().ok()?;edge(&v.source,out);},Self::Cell(node)=>{let v=node.try_borrow().ok()?;edge(&v,out);},Self::Closure(node)=>{let v=node.try_borrow().ok()?;for x in &v.cells{out.push(Rc::as_ptr(x) as usize);}edge(&v.receiver,out);for x in &v.values{edge(x,out);}}}Some(())}
        fn writable(&self)->bool{match self{Self::WeakMap(v)=>v.try_borrow_mut().is_ok(),Self::Sequence(v)=>v.try_borrow_mut().is_ok(),Self::Dictionary(v)=>v.try_borrow_mut().is_ok(),Self::Object(v)=>v.try_borrow_mut().is_ok(),Self::Property(v)=>v.try_borrow_mut().is_ok(),Self::Ordered(v)=>v.try_borrow_mut().is_ok(),Self::Iterator(v)=>v.try_borrow_mut().is_ok(),Self::Cell(v)=>v.try_borrow_mut().is_ok(),Self::Closure(v)=>v.try_borrow_mut().is_ok()}}
        fn clear(&self){match self{Self::WeakMap(node)=>node.borrow_mut().entries.clear(),Self::Sequence(node)=>{let mut v=node.borrow_mut();v.values.clear();},Self::Dictionary(node)=>{let mut v=node.borrow_mut();v.entries.clear();},Self::Object(node)=>{let mut v=node.borrow_mut();v.entries.clear();},Self::Property(node)=>{let mut v=node.borrow_mut();v.value=Value::Undefined;v.getter=None;},Self::Ordered(node)=>{let mut v=node.borrow_mut();v.entries.clear();},Self::Iterator(node)=>{let mut v=node.borrow_mut();v.source=Value::Undefined;},Self::Cell(node)=>{let mut v=node.borrow_mut();*v=Value::Undefined;},Self::Closure(node)=>{let mut v=node.borrow_mut();v.cells.clear();v.values.clear();v.receiver=Value::Undefined;}}}
    }
    fn edge(value:&Value,out:&mut Vec<usize>){match value{Value::WeakMap(v)=>out.push(Rc::as_ptr(v) as usize),
Value::Sequence(v)=>out.push(Rc::as_ptr(v) as usize),Value::Dictionary(v)=>out.push(Rc::as_ptr(v) as usize),Value::Object(v)=>out.push(Rc::as_ptr(v) as usize),Value::Property(v)=>out.push(Rc::as_ptr(v) as usize),Value::Ordered(v)=>out.push(Rc::as_ptr(v) as usize),Value::Iterator(v)=>out.push(Rc::as_ptr(v) as usize),Value::ManagedFunction(v)=>out.push(Rc::as_ptr(v) as usize),
        Value::BoundMethod(v,_)=>out.push(Rc::as_ptr(v) as usize),_=>{}
    }}
    pub struct WeakMapData{entries:Vec<(WeakNode,Value)>}
    pub fn weak_map()->Value{let node=Rc::new(RefCell::new(WeakMapData{entries:vec![]}));GRAPH.with(|g|g.borrow_mut().push(WeakNode::WeakMap(Rc::downgrade(&node))));Value::WeakMap(node)}
    impl WeakNode{fn key_address(&self)->usize{match self{Self::Sequence(v)=>v.as_ptr() as usize,Self::Dictionary(v)=>v.as_ptr() as usize,Self::Object(v)=>v.as_ptr() as usize,Self::Property(v)=>v.as_ptr() as usize,Self::Ordered(v)=>v.as_ptr() as usize,Self::Iterator(v)=>v.as_ptr() as usize,Self::Cell(v)=>v.as_ptr() as usize,Self::Closure(v)=>v.as_ptr() as usize,Self::WeakMap(v)=>v.as_ptr() as usize}}}
    fn weak_key(v:&Value)->Option<WeakNode>{match v{Value::Object(v)=>Some(WeakNode::Object(Rc::downgrade(v))),Value::Dictionary(v)=>Some(WeakNode::Dictionary(Rc::downgrade(v))),Value::Sequence(v)=>Some(WeakNode::Sequence(Rc::downgrade(v))),Value::Ordered(v)=>Some(WeakNode::Ordered(Rc::downgrade(v))),Value::Iterator(v)=>Some(WeakNode::Iterator(Rc::downgrade(v))),Value::ManagedFunction(v)=>Some(WeakNode::Closure(Rc::downgrade(v))),Value::WeakMap(v)=>Some(WeakNode::WeakMap(Rc::downgrade(v))),_=>None}}
    impl Value{pub fn weak_operation(&self,op:&str,key:Value,value:Value)->Value{let Value::WeakMap(map)=self else{panic!("Expected WeakMap")};let mut map=map.borrow_mut();map.entries.retain(|(k,_)|k.alive());let Some(key)=weak_key(&key)else{assert!(op!="set","WeakMap key requires a registered reference value");return if op=="get"{Value::Undefined}else{Value::Bool(false)}};let found=map.entries.iter().position(|(k,_)|k.key_address()==key.key_address());match op{"set"=>{if let Some(i)=found{map.entries[i].1=value;}else{map.entries.push((key,value));}self.clone()},"get"=>found.map(|i|map.entries[i].1.clone()).unwrap_or(Value::Undefined),"has"=>Value::Bool(found.is_some()),"delete"=>{if let Some(i)=found{map.entries.remove(i);}Value::Bool(found.is_some())},_=>panic!("Unsupported WeakMap operation")}}}
    fn track_sequence(value:Sequence)->Rc<RefCell<Sequence>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Sequence(Rc::downgrade(&node)));});node}
    fn track_dictionary(value:Dictionary)->Rc<RefCell<Dictionary>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Dictionary(Rc::downgrade(&node)));});node}
    fn track_object(value:ObjectData)->Rc<RefCell<ObjectData>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Object(Rc::downgrade(&node)));});node}
    fn track_property(value:PropertyDescriptor)->Rc<RefCell<PropertyDescriptor>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Property(Rc::downgrade(&node)));});node}
    fn track_ordered(value:OrderedCollection)->Rc<RefCell<OrderedCollection>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Ordered(Rc::downgrade(&node)));});node}
    fn track_iterator(value:CollectionIterator)->Rc<RefCell<CollectionIterator>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Iterator(Rc::downgrade(&node)));});node}
    fn track_cell(value:Value)->Rc<RefCell<Value>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Cell(Rc::downgrade(&node)));});node}
    fn track_closure(value:ClosureData)->Rc<RefCell<ClosureData>>{let node=Rc::new(RefCell::new(value));GRAPH.with(|g|{let mut g=g.borrow_mut();if g.len()>=1024 && g.len()%1024==0{g.retain(WeakNode::alive);}g.push(WeakNode::Closure(Rc::downgrade(&node)));});node}
    pub fn cell(value:Value)->Rc<RefCell<Value>>{track_cell(value)}
    pub fn managed_function(cells:Vec<Rc<RefCell<Value>>>,receiver:Value,dynamic:bool,values:Vec<Value>,callback:fn(&ClosureData,Value,Vec<Value>)->Value)->Value{
        Value::ManagedFunction(track_closure(ClosureData{cells,receiver,dynamic,values,callback}))
    }
    pub fn gc_live_nodes()->usize{GRAPH.with(|g|{let mut g=g.borrow_mut();g.retain(WeakNode::alive);g.len()})}
    struct CollectionGuard;
    impl Drop for CollectionGuard{fn drop(&mut self){COLLECTING.with(|v|v.set(false));}}
    pub fn collect_cycles()->usize{
        if COLLECTING.with(|v|v.replace(true)){return 0;}let _guard=CollectionGuard;
        let nodes:Vec<_>=GRAPH.with(|g|g.borrow().iter().filter_map(WeakNode::upgrade).collect());
        // A shared or exclusive host borrow defers the entire pass.
        if nodes.iter().any(|n|!n.writable()){return 0;}
        let indices:BTreeMap<_,_>=nodes.iter().enumerate().map(|(i,n)|(n.address(),i)).collect();
        let mut incoming=vec![0usize;nodes.len()];let mut graph=vec![Vec::new();nodes.len()];
        for (i,n) in nodes.iter().enumerate(){let mut edges=Vec::new();if n.edges(&mut edges).is_none(){return 0;}
            for address in edges{if let Some(&j)=indices.get(&address){incoming[j]+=1;graph[i].push(j);}}
        }
        let mut live=vec![false;nodes.len()];let mut work=Vec::new();
        for (i,n) in nodes.iter().enumerate(){if n.count()>incoming[i]+1{live[i]=true;work.push(i);}}
        loop{
            while let Some(i)=work.pop(){if matches!(nodes[i],StrongNode::WeakMap(_)){continue;}for &j in &graph[i]{if !live[j]{live[j]=true;work.push(j);}}}
            for (i,node) in nodes.iter().enumerate(){if !live[i]{continue;}if let StrongNode::WeakMap(map)=node{for (key,value) in &map.borrow().entries{let key_live=indices.get(&key.key_address()).map(|&j|live[j]).unwrap_or_else(||key.alive());if key_live{let mut edges=vec![];edge(value,&mut edges);for address in edges{if let Some(&j)=indices.get(&address){if !live[j]{live[j]=true;work.push(j);}}}}}}}
            if work.is_empty(){break;}
        }
        for (i,node) in nodes.iter().enumerate(){if live[i]{if let StrongNode::WeakMap(map)=node{map.borrow_mut().entries.retain(|(key,_)|indices.get(&key.key_address()).map(|&j|live[j]).unwrap_or_else(||key.alive()));}}}
        let mut cleared=0;for (i,n) in nodes.iter().enumerate(){if !live[i]{n.clear();cleared+=1;}}
        drop(nodes);gc_live_nodes();cleared
    }
    pub struct ObjectData { entries:Vec<(String,Value)>, classes:Vec<String> }
    impl ObjectData {
        fn new()->Self{Self{entries:vec![],classes:vec![]}}
        fn get(&self,key:&str)->Option<&Value>{self.entries.iter().find(|(k,_)|k==key).map(|(_,v)|v)}
        fn insert(&mut self,key:String,value:Value){if let Some((_,v))=self.entries.iter_mut().find(|(k,_)|k==&key){*v=value;}else{self.entries.push((key,value));}}
        fn contains_key(&self,key:&str)->bool{self.get(key).is_some()}
        fn remove(&mut self,key:&str)->bool{let len=self.entries.len();self.entries.retain(|(k,_)|k!=key);len!=self.entries.len()}
    }
    pub struct PropertyDescriptor { pub value:Value, pub writable:bool, pub enumerable:bool, pub configurable:bool, pub getter:Option<Value> }
    fn enumerable(v:&Value)->bool {match v{Value::Property(p)=>p.borrow().enumerable,Value::OwnMethod(_,_)=>false,_=>true}}
    fn property_value(v:Value)->Value {match v{Value::Property(p)=>{let p=p.borrow();let getter=p.getter.clone();let value=p.value.clone();drop(p);getter.map(|g|g.call(vec![])).unwrap_or(value)},v=>v}}
    fn store_property(existing:&Value,value:&Value)->bool {if let Value::Property(p)=existing{let mut p=p.borrow_mut();assert!(p.writable&&p.getter.is_none(),"Read-only property");p.value=value.clone();true}else{false}}
    fn configurable(v:&Value)->bool{match v{Value::Property(p)=>p.borrow().configurable,_=>true}}
    fn same_value(a:&Value,b:&Value)->bool{match (a,b){(Value::Number(x),Value::Number(y))=>x.to_bits()==y.to_bits()||(x.is_nan()&&y.is_nan()),_=>a.same(b)}}
    pub fn object_entries(source:Value,values:bool)->Value{let keys=source.keys();let entries=keys.into_iter().map(|key|{let value=source.get(&key);if values{value}else{sequence("value[]",vec![key,value])}}).collect();sequence(if values{"value[]"}else{"value[][]"},entries)}
    pub fn copy_properties(target:Value,source:Value)->Value{
        if source.is_nullish(){return target;}
        match &source{
            Value::Text(units)=>{for (i,&unit) in units.iter().enumerate(){target.set(text(&i.to_string().encode_utf16().collect::<Vec<_>>()),text(&[unit]));}},
            Value::Number(_)|Value::Bool(_)=>{},
            _=>{for key in source.keys(){target.set(key.clone(),source.get(&key));}}
        }target
    }
    pub fn define_properties(target:Value,descriptors:Value)->Value{target.require_data_object();descriptors.require_data_object();let entries:Vec<_>=descriptors.keys().into_iter().map(|k|{let v=descriptors.get(&k);v.require_data_object();assert!(!v.contains(&text(&[103,101,116]))&&!v.contains(&text(&[115,101,116])),"Accessor descriptor requires prepared getter");(k,v)}).collect();for (key,descriptor) in entries{define_property(target.clone(),key,descriptor);}target}
    pub fn define_property(target:Value,key:Value,descriptor:Value)->Value {
        target.require_data_object();descriptor.require_data_object();let key=text(&key.string().encode_utf16().collect::<Vec<_>>());
        let has=|name:&str|descriptor.contains(&text(&name.encode_utf16().collect::<Vec<_>>()));
        let get=|name:&str|descriptor.get(&text(&name.encode_utf16().collect::<Vec<_>>()));
        assert!(!has("get")&&!has("set"),"Accessor descriptor requires prepared class getter");
        let existing=target.raw_property(&key);
        let (old,w,e,c)=match &existing{Some(Value::Property(p))=>{let p=p.borrow();assert!(p.getter.is_none(),"Cannot redefine accessor");(p.value.clone(),p.writable,p.enumerable,p.configurable)},Some(v)=>(v.clone(),true,true,true),None=>(Value::Undefined,false,false,false)};
        let value=if has("value"){get("value")}else{old.clone()};let writable=if has("writable"){get("writable").boolean()}else{w};let enumerable=if has("enumerable"){get("enumerable").boolean()}else{e};let configurable=if has("configurable"){get("configurable").boolean()}else{c};
        if existing.is_some()&&!c{assert!(!configurable&&enumerable==e,"Non-configurable property");if !w{assert!(!writable&&same_value(&old,&value),"Non-writable property");}}
        target.put_raw(key,Value::Property(track_property(PropertyDescriptor{value,writable,enumerable,configurable,getter:None})));target
    }
    pub struct OrderedCollection { pub set:bool, pub entries:Vec<Option<(Value,Value)>> }
    pub struct CollectionIterator { pub source:Value, pub index:usize, pub mode:u8, pub done:bool }
    pub fn same_value_zero(a:&Value,b:&Value)->bool {a.same(b)||matches!((a,b),(Value::Number(x),Value::Number(y)) if x.is_nan()&&y.is_nan())}
    pub fn ordered(set:bool,source:Option<Value>)->Value {
        let result=Value::Ordered(track_ordered(OrderedCollection{set,entries:vec![]}));
        if let Some(source)=source {if !source.is_nullish(){let iterator=source.iterator(0);while let Some(item)=iterator.next_value(){if set{result.collection_set(item.clone(),item);}else{item.require_sequence();result.collection_set(item.pattern_index(0),item.pattern_index(1));}}}}
        result
    }
    pub struct Sequence { pub element: String, pub values: Vec<Value>, pub typed: bool, pub bits:u8 }
    pub struct Dictionary { pub key_type: String, pub value_type: String, pub entries: Vec<(Value,Value)> }
    pub fn uint16_array(input:Value)->Value{
        let values=match input{
            Value::Sequence(s)=>s.borrow().values.iter().map(|v|number((to_int32(v.number()) as u16) as f64)).collect(),
            Value::Number(n)=>{assert!(n.is_finite()&&n>=0.0&&n<=2147483647.0,"Invalid typed array length");vec![number(0.0);n.trunc() as usize]},
            Value::Undefined=>vec![],_=>panic!("Unsupported Uint16Array input"),
        };
        Value::Sequence(track_sequence(Sequence{element:"double".to_owned(),values,typed:true,bits:16}))
    }
    pub fn typed_array(bits:u8,input:Value)->Value{let value=uint16_array(Value::Undefined);let values=match input{Value::Sequence(s)=>s.borrow().values.clone(),Value::Number(n)=>{assert!(n.is_finite()&&n>=0.0&&n<=16777216.0,"Invalid typed array length");vec![number(0.0);n.trunc() as usize]},Value::Undefined=>vec![],_=>panic!("Unsupported typed array input")};if let Value::Sequence(s)=&value{let mut s=s.borrow_mut();s.bits=bits;s.values=values.into_iter().map(|v|typed_number(v,bits)).collect();}value}
    fn typed_number(v:Value,bits:u8)->Value{let n=to_int32(js_number(&v)) as u32;number(match bits{8=>n as u8 as f64,16=>n as u16 as f64,32=>n as f64,_=>panic!("Unsupported typed array width")})}
    fn typed_index(key:&Value)->Option<usize>{let n=key.number();if n.is_finite()&&n>=0.0&&n.trunc()==n&&n<=2147483647.0{Some(n as usize)}else{None}}
    pub fn read_cell(cell:&Rc<RefCell<Value>>)->Value{let value=cell.borrow().clone();assert!(!matches!(value,Value::Uninitialized),"Uninitialized lexical binding");value}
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
                if ["Uint8Array","Uint16Array","Uint32Array"].contains(&kind){let bits=if kind=="Uint8Array"{8}else if kind=="Uint16Array"{16}else{32};assert!(matches!(&value,Value::Sequence(s) if s.borrow().typed&&s.borrow().bits==bits),"Expected matching typed array");}
                else if kind.ends_with("[]") || kind.ends_with("[,]") || ["List<","Queue<","Stack<"].iter().any(|p|kind.starts_with(p)) {
                    if let Value::Sequence(s)=&value {
                        let s=s.borrow();assert_eq!(s.element,element_type(kind),"Collection element type");
                        if kind.ends_with("[,]"){let mut width=None;for row in &s.values{let n=index(&row.length());if let Some(w)=width{assert_eq!(w,n,"Rectangular array shape");}else{width=Some(n);}}}
                    } else {panic!("Expected collection");}
                } else if kind.starts_with("Dictionary<") {
                    if matches!(value,Value::Ordered(_)){return value;}
                    if let Value::Dictionary(d)=&value {let parts=arguments(&element_type(kind));let d=d.borrow();assert_eq!(parts,vec![d.key_type.clone(),d.value_type.clone()],"Dictionary type");}else{panic!("Expected dictionary");}
                } else if kind.starts_with("METH_") {assert!(matches!(value,Value::ManagedFunction(_)|Value::Function(_)|Value::DynamicFunction(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_)),"Expected delegate");}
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
        let values=values.into_iter().map(|v|if matches!(v,Value::Hole){v}else{convert(v,&element)}).collect();
        Value::Sequence(track_sequence(Sequence{element,values,typed:false,bits:0}))
    }
    pub fn allocate(kind:&str,count:Value)->Value {
        let element=element_type(kind);sequence(kind,vec![default_value(&element);index(&count)])
    }
    pub fn dictionary(kind:&str,entries:Vec<(Value,Value)>)->Value {
        let parts=arguments(&element_type(kind));assert_eq!(parts.len(),2,"Dictionary types");
        let value=Value::Dictionary(track_dictionary(Dictionary{key_type:parts[0].clone(),value_type:parts[1].clone(),entries:vec![]}));
        for (key,item) in entries {value.set(key,item);}
        value
    }
    impl Value {
        fn raw_property(&self,key:&Value)->Option<Value>{match self{Value::Object(o)=>o.borrow().get(&key.string()).cloned(),Value::Dictionary(d)=>d.borrow().entries.iter().find(|(k,_)|k.same(key)).map(|(_,v)|v.clone()),_=>panic!("Expected data object")}}
        fn put_raw(&self,key:Value,value:Value){match self{Value::Object(o)=>o.borrow_mut().insert(key.string(),value),Value::Dictionary(d)=>{let mut d=d.borrow_mut();if let Some((_,v))=d.entries.iter_mut().find(|(k,_)|k.same(&key)){*v=value;}else{d.entries.push((key,value));}},_=>panic!("Expected data object")}}
        pub fn define_getter(&self,name:&str,method:fn(Value,Vec<Value>)->Value){if let Value::Object(o)=self{self.put_raw(text(&name.encode_utf16().collect::<Vec<_>>()),Value::Property(track_property(PropertyDescriptor{value:Value::Undefined,writable:false,enumerable:false,configurable:true,getter:Some(Value::OwnMethod(Rc::downgrade(o),method))})));}else{panic!("Expected instance")}}

        fn collection_method(&self,key:&Value)->Value{
            let name=key.string();if let Value::Ordered(c)=self {let set=c.borrow().set;if (set&&["get","set"].contains(&name.as_str()))||(!set&&name=="add"){return Value::Undefined;}}if name=="size"{return self.collection_size();}let owner=self.clone();
            if !["get","set","add","has","delete","clear","keys","values","entries"].contains(&name.as_str()){return Value::Undefined;}
            managed_function(vec![],Value::Undefined,false,vec![owner,text(&name.encode_utf16().collect::<Vec<_>>())],|env,_,args|{let owner=&env.values[0];let name=env.values[1].string();let a=args.first().cloned().unwrap_or(Value::Undefined);match name.as_str(){"get"=>owner.collection_get(&a),"set"=>owner.collection_set(a,args.get(1).cloned().unwrap_or(Value::Undefined)),"add"=>owner.collection_set(a.clone(),a),"has"=>owner.collection_has(&a),"delete"=>owner.collection_delete(&a),"clear"=>owner.collection_clear(),"keys"=>owner.iterator(1),"values"=>owner.iterator(2),_=>owner.iterator(3)}})
        }
        pub fn collection_set(&self,key:Value,value:Value)->Value {
            let key=if matches!(key,Value::Number(n) if n==0.0){number(0.0)}else{key};
            if let Value::Ordered(c)=self {let mut c=c.borrow_mut();let set=c.set;for entry in c.entries.iter_mut().flatten(){if same_value_zero(&entry.0,&key){entry.1=if set{key}else{value};return self.clone();}}let value=if set{key.clone()}else{value};c.entries.push(Some((key,value)));self.clone()}else{panic!("Expected Map or Set")}
        }
        pub fn collection_get(&self,key:&Value)->Value {if let Value::Ordered(c)=self {c.borrow().entries.iter().flatten().find(|(k,_)|same_value_zero(k,key)).map(|(_,v)|v.clone()).unwrap_or(Value::Undefined)}else{panic!("Expected Map")}}
        pub fn collection_has(&self,key:&Value)->Value {if let Value::Ordered(c)=self {Value::Bool(c.borrow().entries.iter().flatten().any(|(k,_)|same_value_zero(k,key)))}else{panic!("Expected Map or Set")}}
        pub fn collection_delete(&self,key:&Value)->Value {if let Value::Ordered(c)=self {for entry in &mut c.borrow_mut().entries{if entry.as_ref().is_some_and(|(k,_)|same_value_zero(k,key)){*entry=None;return Value::Bool(true);}}Value::Bool(false)}else{panic!("Expected Map or Set")}}
        pub fn collection_clear(&self)->Value {if let Value::Ordered(c)=self {for entry in &mut c.borrow_mut().entries{*entry=None;}Value::Undefined}else{panic!("Expected Map or Set")}}
        pub fn collection_size(&self)->Value {if let Value::Ordered(c)=self {number(c.borrow().entries.iter().flatten().count() as f64)}else{panic!("Expected Map or Set")}}
        pub fn iterator(&self,mode:u8)->Value {if matches!(self,Value::Iterator(_)){return self.clone();}assert!(matches!(self,Value::Sequence(_)|Value::Ordered(_)),"Expected iterable");Value::Iterator(track_iterator(CollectionIterator{source:self.clone(),index:0,mode,done:false}))}
        pub fn next_value(&self)->Option<Value> {
            if let Value::Iterator(i)=self {let mut i=i.borrow_mut();if i.done{return None;}let source=i.source.clone();
                match source {Value::Sequence(s)=>{let item=s.borrow().values.get(i.index).cloned();let position=i.index;i.index+=1;if item.is_none(){i.done=true;}item.map(|v|{let v=if matches!(v,Value::Hole){Value::Undefined}else{v};match i.mode{1=>number(position as f64),3=>sequence("value[]",vec![number(position as f64),v]),_=>v}})},Value::Ordered(c)=>{let c=c.borrow();while i.index<c.entries.len(){let slot=i.index;i.index+=1;if let Some((k,v))=&c.entries[slot]{return Some(match i.mode{1=>k.clone(),2=>v.clone(),3=>sequence("value[]",vec![k.clone(),v.clone()]),_=>if c.set{v.clone()}else{sequence("value[]",vec![k.clone(),v.clone()])}});}}i.done=true;None},_=>panic!("Expected iterable")}
            }else{panic!("Expected iterator")}
        }
        pub fn at(&self,index:Value)->Value{self.require_sequence();let n=integer_position(&index);let len=self.length().number();let n=if n<0.0{len+n}else{n};if n<0.0||n>=len{return Value::Undefined;}self.pattern_index(n as usize)}
        pub fn every(&self,mut callback:impl FnMut(Value,Value,Value)->Value)->Value {Value::Bool(!self.select(true,|v,i,a|Value::Bool(!callback(v,i,a).boolean())).boolean())}
        pub fn reduce(&self,initial:Option<Value>,mut callback:impl FnMut(Value,Value,Value,Value)->Value)->Value {
            self.require_sequence();let count=index(&self.length());let mut start=0;
            let mut accumulator=match initial{Some(v)=>v,None=>{let Value::Sequence(s)=self else{unreachable!()};let s=s.borrow();start=s.values.iter().position(|v|!matches!(v,Value::Hole)).expect("Reduce of empty sequence")+1;s.values[start-1].clone()}};
            for i in start..count {let item=match self{Value::Sequence(s)=>s.borrow().values.get(i).cloned(),_=>unreachable!()};if let Some(item)=item.filter(|v|!matches!(v,Value::Hole)){accumulator=callback(accumulator,item,number(i as f64),self.clone());}}accumulator
        }
        pub fn sort(&self,mut compare:impl FnMut(Value,Value)->Value)->Value {
            self.require_sequence();let mut items=self.spread();
            // Stable insertion sort makes equal/NaN comparisons preserve input order.
            for i in 1..items.len(){let item=items[i].clone();let mut j=i;while j>0&&compare(item.clone(),items[j-1].clone()).number()<0.0{items[j]=items[j-1].clone();j-=1;}items[j]=item;}
            if let Value::Sequence(s)=self{let mut s=s.borrow_mut();let len=items.len();if s.values.len()<len{s.values.resize(len,Value::Undefined);}for (i,item) in items.into_iter().enumerate(){s.values[i]=item;}}self.clone()
        }

        pub fn require_sequence(&self) {assert!(matches!(self,Value::Sequence(_)),"Expected sequence");}
        pub fn require_data_object(&self) {assert!(matches!(self,Value::Dictionary(_)|Value::Object(_)),"Expected data object");}
        pub fn pattern_index(&self,index:usize)->Value {match self{Value::Sequence(s)=>s.borrow().values.get(index).filter(|v|!matches!(v,Value::Hole)).cloned().unwrap_or(Value::Undefined),_=>panic!("Expected sequence")}}
        pub fn spread(&self)->Vec<Value> {match self{Value::Sequence(s)=>s.borrow().values.iter().map(|v|if matches!(v,Value::Hole){Value::Undefined}else{v.clone()}).collect(),_=>panic!("Expected sequence")}}
        pub fn push_all(&self,items:Vec<Value>)->Value {self.require_sequence();for item in items {self.push(item);}self.length()}
        pub fn unshift_all(&self,items:Vec<Value>)->Value {
            let Value::Sequence(s)=self else{panic!("Expected array")};
            let mut s=s.borrow_mut();assert!(!s.typed,"Cannot unshift a typed array");
            let items:Vec<_>=items.into_iter().map(|v|convert(v,&s.element)).collect();
            s.values.splice(0..0,items);number(s.values.len() as f64)
        }
        pub fn includes(&self,item:&Value,from:Value)->Value {
            if matches!(self,Value::Text(_)){return self.string_method("includes",vec![item.clone(),from]);}
            let Value::Sequence(s)=self else{panic!("Expected sequence")};
            let s=s.borrow();
            if s.values.is_empty(){return Value::Bool(false);}
            let start=relative_index(&from,s.values.len(),0);
            // includes reads holes as undefined, whereas indexOf skips holes.
            Value::Bool(s.values[start..].iter().any(|v|match v {
                Value::Hole=>matches!(item,Value::Undefined),
                _=>same_value_zero(v,item)
            }))
        }
        pub fn map(&self,kind:&str,mut callback:impl FnMut(Value,Value,Value)->Value)->Value {
            self.require_sequence();let len=index(&self.length());let mut output=Vec::with_capacity(len);let element=element_type(kind);
            for i in 0..len {
                let item=match self{Value::Sequence(s)=>{let s=s.borrow();s.values.get(i).cloned().unwrap_or_else(||{assert_eq!(s.element,"value","Sparse map result unsupported");Value::Hole})},_=>unreachable!()};
                if matches!(item,Value::Hole){output.push(Value::Hole);}else{output.push(convert(callback(item,number(i as f64),self.clone()),&element));}
            }
            let result=sequence(kind,output);if let Value::Sequence(s)=self{let s=s.borrow();if s.typed{return typed_array(s.bits,result);}}result
        }
        pub fn is_nullish(&self)->bool {matches!(self,Value::Hole|Value::Null|Value::Undefined)}
        // Optional property access observes absence, not a dictionary's typed default.
        pub fn dynamic_set(&self,key:Value,value:Value)->Value{
            if let Value::Sequence(s)=self{if !s.borrow().typed{if matches!(&key,Value::Text(k) if k.as_slice()==[108,101,110,103,116,104]){let n=js_number(&value);assert!(n.is_finite()&&n>=0.0&&n.trunc()==n&&n<=16777216.0,"Invalid array length");s.borrow_mut().values.resize(n as usize,Value::Hole);return value;}let n=js_number(&key);assert!(n.is_finite()&&n>=0.0&&n.trunc()==n&&n<16777216.0,"Invalid array index");let mut s=s.borrow_mut();let v=convert(value.clone(),&s.element);if n as usize>=s.values.len(){s.values.resize(n as usize+1,Value::Hole);}s.values[n as usize]=v;return value;}}
            if matches!(self,Value::Dictionary(d) if d.borrow().key_type=="string"){self.set(js_string(&key),value)}else{self.set(key,value)}
        }
        pub fn each(&self,mut callback:impl FnMut(Value,Value,Value)->Value)->Value{let len=index(&self.length());for i in 0..len{let item=match self{Value::Sequence(s)=>s.borrow().values.get(i).cloned(),_=>panic!("Expected array")};if let Some(v)=item{if !matches!(v,Value::Hole){callback(v,number(i as f64),self.clone());}}}Value::Undefined}
        pub fn dynamic_get(&self,key:&Value)->Value{match self{Value::Sequence(s)=>{if let Value::Number(n)=key{if !n.is_finite()||*n<0.0||n.trunc()!=*n{return Value::Undefined;}return s.borrow().values.get(*n as usize).filter(|v|!matches!(v,Value::Hole)).cloned().unwrap_or(Value::Undefined);}self.get(key)},Value::Text(s)=>{if let Value::Number(n)=key{if !n.is_finite()||*n<0.0||n.trunc()!=*n{return Value::Undefined;}return s.get(*n as usize).map(|u|text(&[*u])).unwrap_or(Value::Undefined);}self.get(key)},Value::Dictionary(d) if d.borrow().key_type=="string"=>self.property(&js_string(key)),_=>self.property(key)}}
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
                if let Some(item)=item {if matches!(item,Value::Hole){continue;}if predicate(item.clone(),number(i as f64),self.clone()).boolean(){
                    if some{return Value::Bool(true);}selected.push(item);
                }}
            }
            if some{Value::Bool(false)}else{let result=sequence(&format!("{element}[]"),selected);if let Value::Sequence(s)=self{let s=s.borrow();if s.typed{return typed_array(s.bits,result);}}result}
        }
        pub fn number(&self)->f64 {match self {Value::Number(n)=>*n,_=>panic!("Expected number")}}
        pub fn boolean(&self)->bool {match self {Value::Bool(b)=>*b,Value::Hole|Value::Null|Value::Undefined=>false,Value::BigInt(n)=>*n!=0,Value::Number(n)=>*n!=0.0&&!n.is_nan(),Value::Text(s)=>!s.is_empty(),_=>true}}
        pub fn string(&self)->String {match self {Value::Text(s)=>String::from_utf16_lossy(s),_=>panic!("Expected text")}}
        pub fn instance(classes:&[&str])->Value{Value::Object(track_object(ObjectData{entries:vec![],classes:classes.iter().map(|s|s.to_string()).collect()}))}
        pub fn instance_of(&self,name:&str)->Value{Value::Bool(matches!(self,Value::Object(o) if o.borrow().classes.iter().any(|c|c==name)))}
        pub fn object()->Value {Value::Object(track_object(ObjectData::new()))}
        pub fn dynamic_function(f:impl Fn(Value,Vec<Value>)->Value+'static)->Value{Value::DynamicFunction(Rc::new(f))}
        pub fn call_with(&self,receiver:Value,args:Vec<Value>)->Value{match self{Value::ManagedFunction(f)=>{let env=f.borrow().clone();let receiver=if env.dynamic{receiver}else{env.receiver.clone()};(env.callback)(&env,receiver,args)},Value::DynamicFunction(f)=>f(receiver,args),_=>self.call(args)}}
        pub fn function(f:impl Fn(Vec<Value>)->Value+'static)->Value {Value::Function(Rc::new(f))}
        pub fn bound(owner:&Value,method:fn(Value,Vec<Value>)->Value)->Value {if let Value::Object(o)=owner{Value::BoundMethod(o.clone(),method)}else{panic!("Expected receiver")}}
        pub fn call(&self,args:Vec<Value>)->Value {match self {Value::ManagedFunction(_)=>self.call_with(Value::Undefined,args),Value::Function(f)=>f(args),Value::DynamicFunction(f)=>f(Value::Undefined,args),Value::BoundMethod(o,f)=>f(Value::Object(o.clone()),args),Value::OwnMethod(o,f)=>f(Value::Object(o.upgrade().expect("Released receiver")),args),_=>panic!("Not callable")}}
        pub fn same(&self,other:&Value)->bool {match (self,other) {
            (Value::Undefined,Value::Undefined)|(Value::Null,Value::Null)=>true,
            (Value::BigInt(a),Value::BigInt(b))=>a==b,(Value::Number(a),Value::Number(b))=>a==b,(Value::Bool(a),Value::Bool(b))=>a==b,(Value::Text(a),Value::Text(b))=>a==b,
            (Value::Sequence(a),Value::Sequence(b))=>Rc::ptr_eq(a,b),(Value::Dictionary(a),Value::Dictionary(b))=>Rc::ptr_eq(a,b),
            (Value::Ordered(a),Value::Ordered(b))=>Rc::ptr_eq(a,b),(Value::Iterator(a),Value::Iterator(b))=>Rc::ptr_eq(a,b),
            (Value::WeakMap(a),Value::WeakMap(b))=>Rc::ptr_eq(a,b),(Value::RegExp(a),Value::RegExp(b))=>Rc::ptr_eq(a,b),(Value::ManagedFunction(a),Value::ManagedFunction(b))=>Rc::ptr_eq(a,b),(Value::DynamicFunction(a),Value::DynamicFunction(b))=>Rc::ptr_eq(a,b),(Value::Object(a),Value::Object(b))=>Rc::ptr_eq(a,b),(Value::Function(a),Value::Function(b))=>Rc::ptr_eq(a,b),
            (Value::BoundMethod(a,f),Value::BoundMethod(b,g))=>Rc::ptr_eq(a,b)&&std::ptr::fn_addr_eq(*f,*g),_=>false}}
        pub fn get(&self,key:&Value)->Value {match self {
            Value::WeakMap(_)=>{let name=key.string();if !["get","set","has","delete"].contains(&name.as_str()){return Value::Undefined;}managed_function(vec![],Value::Undefined,false,vec![self.clone(),key.clone()],|env,_,args|env.values[0].weak_operation(&env.values[1].string(),arg(&args,0),arg(&args,1)))},
            Value::RegExp(r)=>if key.string()=="lastIndex"{number(r.last_index.get() as f64)}else{Value::Undefined},
            Value::Ordered(_)=>self.collection_method(key),
            Value::Iterator(_)=>{if key.string()!="next"{return Value::Undefined;}let owner=self.clone();managed_function(vec![],Value::Undefined,false,vec![owner],|env,_,_|{let next=env.values[0].next_value();dictionary("Dictionary<string,value>",vec![(text(&[100,111,110,101]),Value::Bool(next.is_none())),(text(&[118,97,108,117,101]),next.unwrap_or(Value::Undefined))])})},
            Value::ManagedFunction(_)|Value::Function(_)|Value::DynamicFunction(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_)=>{let name=key.string();let f=self.clone();if name=="call"{managed_function(vec![],Value::Undefined,false,vec![f],|env,_,mut args|{let f=&env.values[0];let receiver=if args.is_empty(){Value::Undefined}else{args.remove(0)};f.call_with(receiver,args)})}else{Value::Undefined}},
            Value::Sequence(s)=>{if let Value::Text(name)=key{let name=String::from_utf16_lossy(name);if name=="length"{return self.length();}if ["keys","entries","values","includes","indexOf","slice","join","at","splice","fill","unshift","reverse","find","findIndex","some","every","filter","map","forEach"].contains(&name.as_str()){return managed_function(vec![],Value::Undefined,false,vec![self.clone(),key.clone()],|env,_,args|{let owner=&env.values[0];match env.values[1].string().as_str(){"keys"=>owner.iterator(1),"entries"=>owner.iterator(3),"values"=>owner.iterator(2),"includes"=>owner.includes(&arg(&args,0),arg(&args,1)),"indexOf"=>owner.index_of_from(&arg(&args,0),arg(&args,1)),"slice"=>owner.slice_values(arg(&args,0),arg(&args,1)),"join"=>owner.join(arg(&args,0)),"at"=>owner.at(arg(&args,0)),"splice"=>owner.splice_values(args),"unshift"=>owner.unshift_all(args),"reverse"=>owner.reverse(),
                    "find"|"findIndex"|"some"|"every"|"filter"|"map"|"forEach"=>{
                        let callback=arg(&args,0);let this_arg=arg(&args,1);
                        assert!(matches!(callback,Value::ManagedFunction(_)|Value::Function(_)|Value::DynamicFunction(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_)),"Not callable");
                        let invoke=|v,i,a|callback.call_with(this_arg.clone(),vec![v,i,a]);
                        match env.values[1].string().as_str(){
                            "find"=>owner.find_value(false,invoke),"findIndex"=>owner.find_value(true,invoke),
                            "some"=>owner.select(true,invoke),"filter"=>owner.select(false,invoke),
                            "every"=>owner.every(invoke),"map"=>owner.map("value[]",invoke),
                            "forEach"=>owner.each(invoke),_=>unreachable!()
                        }
                    },"fill"=>owner.fill_values(arg(&args,0),arg(&args,1),arg(&args,2)),_=>unreachable!()}});}return name.parse::<usize>().ok().and_then(|i|s.borrow().values.get(i).cloned()).unwrap_or(Value::Undefined);}let s=s.borrow();if s.typed{typed_index(key).and_then(|i|s.values.get(i)).cloned().unwrap_or(Value::Undefined)}else{s.values.get(index(key)).expect("Array bounds").clone()}},
            Value::Text(s)=>{if let Value::Text(name)=key{let name=String::from_utf16_lossy(name);if name=="length"{return number(s.len() as f64);}if ["trim","trimStart","trimEnd","toUpperCase","toLowerCase","startsWith","endsWith","includes","indexOf","slice","substring","split","padStart","padEnd","charCodeAt","charAt","repeat"].contains(&name.as_str()){return managed_function(vec![],Value::Undefined,false,vec![self.clone(),key.clone()],|env,_,args|env.values[0].string_method(&env.values[1].string(),args));}}text(&[*s.get(index(key)).expect("String bounds")])},
            Value::Dictionary(d)=>{let d=d.borrow();let key=convert(key.clone(),&d.key_type);property_value(d.entries.iter().find(|(k,_)|k.same(&key)).map(|(_,v)|v.clone()).unwrap_or_else(||default_value(&d.value_type)))},
            Value::Object(o)=>{let stored=o.borrow().get(&key.string()).cloned().unwrap_or(Value::Undefined);let value=property_value(stored);if let Value::OwnMethod(owner,f)=value{Value::BoundMethod(owner.upgrade().expect("Released receiver"),f)}else{value}},_=>panic!("Null or invalid indexed access")}}
        pub fn set(&self,key:Value,value:Value)->Value {match self {
            Value::RegExp(r)=>{assert_eq!(key.string(),"lastIndex");r.last_index.set(js_number(&value).max(0.0) as usize);value},
            Value::Sequence(s)=>{let mut s=s.borrow_mut();if s.typed{let converted=typed_number(value.clone(),s.bits);if let Some(slot)=typed_index(&key).and_then(|i|s.values.get_mut(i)){*slot=converted;}value}else{let value=convert(value,&s.element);*s.values.get_mut(index(&key)).expect("Array bounds")=value.clone();value}},
            Value::Dictionary(d)=>{let mut d=d.borrow_mut();let key=convert(key,&d.key_type);let value=convert(value,&d.value_type);if let Some((_,v))=d.entries.iter_mut().find(|(k,_)|k.same(&key)){if !store_property(v,&value){*v=value.clone();}}else{d.entries.push((key,value.clone()));}value},
            Value::Object(o)=>{
                // A method stored on its own receiver must not keep that receiver
                // alive forever. Reading it produces an owning bound callback.
                let stored=if let Value::BoundMethod(owner,f)=&value {if Rc::ptr_eq(owner,o){Value::OwnMethod(Rc::downgrade(o),*f)}else{value.clone()}}else{value.clone()};
                let existing=o.borrow().get(&key.string()).cloned();if !existing.as_ref().is_some_and(|v|store_property(v,&stored)){o.borrow_mut().insert(key.string(),stored);}value
            },_=>panic!("Null or invalid indexed store")}}
        // Reverse the same storage, including holes; aliases and the return value
        // retain identity. Iterators observe the reordered entries on their next read.
        pub fn reverse(&self)->Value {
            match self {Value::Sequence(s)=>s.borrow_mut().values.reverse(),_=>panic!("Expected array")};
            self.clone()
        }
        pub fn length(&self)->Value {number(match self {Value::Sequence(s)=>s.borrow().values.len(),Value::Dictionary(d)=>d.borrow().entries.len(),Value::Text(s)=>s.len(),_=>panic!("Null length")} as f64)}
        pub fn keys(&self)->Vec<Value>{match self{Value::Sequence(s)=>(0..s.borrow().values.len()).filter(|i|!matches!(s.borrow().values[*i],Value::Hole)).map(|i|text(&i.to_string().encode_utf16().collect::<Vec<_>>())).collect(),Value::Dictionary(d)=>{
            let d=d.borrow();let mut keys:Vec<Value>=d.entries.iter().filter(|(_,v)|enumerable(v)).map(|(k,_)|k.clone()).collect();
            if d.key_type=="string" {keys.sort_by_key(|key|{
                let s=key.string();match s.parse::<u32>(){Ok(n) if n<u32::MAX && n.to_string()==s=>(0,n),_=>(1,0)}
            });}keys
        },Value::Object(o)=>{let mut keys:Vec<Value>=o.borrow().entries.iter().filter(|(_,v)|enumerable(v)).map(|(s,_)|text(&s.encode_utf16().collect::<Vec<_>>())).collect();keys.sort_by_key(|key|{let s=key.string();match s.parse::<u32>(){Ok(n) if n<u32::MAX&&n.to_string()==s=>(0,n),_=>(1,0)}});keys},_=>panic!("Expected dictionary")}}
        pub fn contains(&self,key:&Value)->bool {match self {Value::Sequence(s)=>{let n=js_number(key);n.is_finite()&&n>=0.0&&n.trunc()==n&&s.borrow().values.get(n as usize).is_some_and(|v|!matches!(v,Value::Hole))},Value::Dictionary(d)=>d.borrow().entries.iter().any(|(k,_)|k.same(key)),Value::Object(o)=>o.borrow().contains_key(&key.string()),_=>false}}
        pub fn remove(&self,key:&Value)->Value {match self {Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.typed,"Cannot delete typed array index");let n=js_number(key);if n.is_finite()&&n>=0.0&&n.trunc()==n{if let Some(v)=s.values.get_mut(n as usize){*v=Value::Hole;}}Value::Bool(true)},Value::Dictionary(d)=>{let mut d=d.borrow_mut();let len=d.entries.len();if let Some((_,v))=d.entries.iter().find(|(k,_)|k.same(key)){assert!(configurable(v),"Non-configurable property");}d.entries.retain(|(k,_)|!k.same(key));Value::Bool(len!=d.entries.len())},Value::Object(o)=>{if let Some(v)=o.borrow().get(&key.string()){assert!(configurable(v),"Non-configurable property");}Value::Bool(o.borrow_mut().remove(&key.string()))},_=>panic!("Expected dictionary")}}
        pub fn clear(&self){match self{Self::WeakMap(node)=>node.borrow_mut().entries.clear(),Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.typed,"Fixed typed array length");s.values.clear()},Value::Dictionary(d)=>d.borrow_mut().entries.clear(),_=>panic!("Null clear")}}
        pub fn push(&self,value:Value)->Value {match self{Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.typed,"Fixed typed array length");let value=convert(value,&s.element);s.values.push(value);number(s.values.len() as f64)},_=>panic!("Null push")}}
        pub fn pop(&self,front:bool)->Value {match self{Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.typed,"Fixed typed array length");if s.values.is_empty(){assert!(s.element=="value","Empty collection");return Value::Undefined;}let v=if front{s.values.remove(0)}else{s.values.pop().unwrap()};if matches!(v,Value::Hole){Value::Undefined}else{v}},_=>panic!("Null pop")}}
        pub fn index_of(&self,value:&Value)->Value{self.index_of_from(value,Value::Undefined)}
        pub fn index_of_from(&self,value:&Value,from:Value)->Value{
            if matches!(self,Value::Text(_)){return self.string_method("indexOf",vec![value.clone(),from]);}
            let Value::Sequence(s)=self else{panic!("Expected list")};
            let s=s.borrow();
            if s.values.is_empty(){return number(-1.0);}
            let start=relative_index(&from,s.values.len(),0);
            let found=s.values[start..].iter().position(|v|!matches!(v,Value::Hole)&&v.same(value));
            number(found.map(|i|(start+i) as f64).unwrap_or(-1.0))
        }
        pub fn remove_at(&self,key:&Value){match self{Value::Sequence(s)=>{let mut s=s.borrow_mut();assert!(!s.typed,"Fixed typed array length");s.values.remove(index(key));},_=>panic!("Expected list")}}
    }
    // Own data properties of typed dictionaries only; no getters or proxies.
    pub fn assign_dynamic(target:Value,sources:Vec<Value>)->Value{target.require_data_object();for source in sources{copy_properties(target.clone(),source);}target}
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


    pub fn dynamic_unary(op:&str,a:Value)->Value{if let Value::BigInt(n)=a{match op{"!"=>Value::Bool(n==0),"-"=>Value::BigInt(n.checked_neg().expect("BigInt i128 overflow")),"~"=>Value::BigInt(!n),_=>panic!("Unsupported BigInt unary operator")}}else if op=="!"{unary(op,a)}else{unary(op,number(js_number(&a)))}}
    pub fn dynamic_array(args:Vec<Value>)->Value{if args.len()==1{if let Value::Number(n)=args[0]{assert!(n.is_finite()&&n>=0.0&&n.trunc()==n&&n<=16777216.0,"Array length outside contract");return sequence("value[]",vec![Value::Hole;n as usize]);}}sequence("value[]",args)}
    pub fn dynamic_binary(op:&str,a:Value,b:Value)->Value{
        if let (Value::BigInt(x),Value::BigInt(y))=(&a,&b){let v=match op{"+"=>x.checked_add(*y),"-"=>x.checked_sub(*y),"*"=>x.checked_mul(*y),"/"=>x.checked_div(*y),"%"=>x.checked_rem(*y),"=="|"==="=>return Value::Bool(x==y),"!="|"!=="=>return Value::Bool(x!=y),"<"=>return Value::Bool(x<y),"<="=>return Value::Bool(x<=y),">"=>return Value::Bool(x>y),">="=>return Value::Bool(x>=y),_=>panic!("Unsupported bounded BigInt operator")};return Value::BigInt(v.expect("BigInt i128 range or zero divisor"));}
        if (matches!(a,Value::BigInt(_))||matches!(b,Value::BigInt(_)))&&!["===","!=="].contains(&op){panic!("Mixed BigInt arithmetic is outside the bounded contract");}
        if ["===","!=="].contains(&op){return binary(op,a,b);}
        if ["==","!="].contains(&op){let equal=if a.is_nullish()&&b.is_nullish(){true}else if matches!((&a,&b),(Value::Bool(_),_)|(_,Value::Bool(_))|(Value::Text(_),Value::Number(_))|(Value::Number(_),Value::Text(_))){js_number(&a)==js_number(&b)}else{a.same(&b)};return Value::Bool(if op=="!="{!equal}else{equal});}
        if op=="+"&&(matches!(a,Value::Text(_))||matches!(b,Value::Text(_))){return binary(op,js_string(&a),js_string(&b));}
        if let (Value::Text(x),Value::Text(y))=(&a,&b){match op{"<"=>return Value::Bool(x<y),"<="=>return Value::Bool(x<=y),">"=>return Value::Bool(x>y),">="=>return Value::Bool(x>=y),_=>{}}}
        binary(op,number(js_number(&a)),number(js_number(&b)))
    }

    fn js_whitespace(c:u16)->bool{matches!(c,9..=13|32|160|5760|8192..=8202|8232|8233|8239|8287|12288|65279)}
    fn parse_number_text(s:&str)->f64{let s=s.trim_matches(|c:char|(c as u32)<=65535&&js_whitespace(c as u16));if s.is_empty(){return 0.0;}if s=="Infinity"||s=="+Infinity"{return f64::INFINITY;}if s=="-Infinity"{return f64::NEG_INFINITY;}
        for (prefix,radix) in [("0x",16),("0X",16),("0b",2),("0B",2),("0o",8),("0O",8)]{if let Some(digits)=s.strip_prefix(prefix){if digits.is_empty(){return f64::NAN;}let mut n=0.0;for c in digits.chars(){let Some(d)=c.to_digit(radix)else{return f64::NAN};n=n*radix as f64+d as f64;}return n;}}
        let bytes=s.as_bytes();let mut i=usize::from(matches!(bytes.first(),Some(b'+')|Some(b'-')));let start=i;while bytes.get(i).is_some_and(u8::is_ascii_digit){i+=1;}let mut digits=i-start;if bytes.get(i)==Some(&b'.'){i+=1;let start=i;while bytes.get(i).is_some_and(u8::is_ascii_digit){i+=1;}digits+=i-start;}if digits==0{return f64::NAN;}if matches!(bytes.get(i),Some(b'e')|Some(b'E')){i+=1;if matches!(bytes.get(i),Some(b'+')|Some(b'-')){i+=1;}let start=i;while bytes.get(i).is_some_and(u8::is_ascii_digit){i+=1;}if i==start{return f64::NAN;}}if i!=bytes.len(){return f64::NAN;}s.parse().unwrap_or(f64::NAN)
    }
    pub fn parse_int(value:Value,radix:Value)->Value{let v=js_string(&value);let Value::Text(units)=v else{unreachable!()};let owned=String::from_utf16_lossy(&units);let mut s=owned.trim_start_matches(|c:char|(c as u32)<=65535&&js_whitespace(c as u16));let negative=s.starts_with('-');if s.starts_with('-')||s.starts_with('+'){s=&s[1..];}let mut radix=to_int32(js_number(&radix));if radix!=0&&!(2..=36).contains(&radix){return number(f64::NAN);}if radix==0||radix==16{if s.starts_with("0x")||s.starts_with("0X"){s=&s[2..];radix=16;}else if radix==0{radix=10;}}let mut result=0.0;let mut count=0;for c in s.chars(){let Some(d)=c.to_digit(radix as u32)else{break};result=result*radix as f64+d as f64;count+=1;}number(if count==0{f64::NAN}else if negative{-result}else{result})}
    pub fn decode_base64(value:Value)->Value{let value=js_string(&value);let Value::Text(units)=value else{unreachable!()};let mut bytes:Vec<_>=units.iter().copied().filter(|c|![9,10,12,13,32].contains(c)).collect();if bytes.len()%4==0{if bytes.last()==Some(&61){bytes.pop();}if bytes.last()==Some(&61){bytes.pop();}}assert!(bytes.len()%4!=1,"Invalid base64 length");let mut bits=0u32;let mut count=0;let mut out=vec![];for c in bytes{let n=match c{65..=90=>c-65,97..=122=>c-71,48..=57=>c+4,43=>62,47=>63,_=>panic!("Invalid base64 character")};bits=(bits<<6)|n as u32;count+=6;if count>=8{count-=8;out.push(((bits>>count)&255) as u16);}}text(&out)}
    pub fn bounded_bigint(value:Value)->Value{match value{Value::BigInt(_)=>value,Value::Number(n)=>{assert!(n.is_finite()&&n.trunc()==n&&n>=-(2.0_f64.powi(127))&&n<2.0_f64.powi(127),"BigInt input outside i128 contract");Value::BigInt(n as i128)},Value::Bool(b)=>Value::BigInt(i128::from(b)),Value::Text(s)=>Value::BigInt(String::from_utf16_lossy(&s).trim().parse::<i128>().expect("BigInt decimal i128 input required")),_=>panic!("Invalid BigInt input")}}
    pub fn bigint_as_int_n(bits:Value,value:Value)->Value{let bits=js_number(&bits);assert!(bits.is_finite()&&bits>=0.0&&bits.trunc()<=128.0,"BigInt width outside i128 contract");let bits=bits.trunc() as u32;let Value::BigInt(n)=value else{panic!("Expected BigInt")};Value::BigInt(if bits==0{0}else if bits==128{n}else{n.wrapping_shl(128-bits)>>(128-bits)})}
    pub fn js_number(value:&Value)->f64{match value{Value::Number(n)=>*n,Value::BigInt(n)=>*n as f64,Value::Bool(b)=>if *b{1.0}else{0.0},Value::Null=>0.0,Value::Hole|Value::Undefined=>f64::NAN,Value::Text(s)=>parse_number_text(&String::from_utf16_lossy(s)),_=>panic!("Object numeric coercion requires an explicit host contract")}}
    pub fn number_string(n:f64)->String{
        if n==0.0{return "0".into();}if n.is_nan(){return "NaN".into();}if n.is_infinite(){return if n<0.0{"-Infinity"}else{"Infinity"}.into();}
        let s=n.to_string();if n.abs()>=1e21||n.abs()<1e-6{
            let negative=n<0.0;let raw=s.trim_start_matches('-');let dot=raw.find('.').unwrap_or(raw.len());let digits:String=raw.chars().filter(|c|*c!='.').collect();let start=digits.find(|c|c!='0').unwrap();let exponent=dot as i32-start as i32-1;let significant=digits[start..].trim_end_matches('0');
            format!("{}{}{}e{}{exponent}",if negative{"-"}else{""},&significant[..1],if significant.len()>1{format!(".{}",&significant[1..])}else{String::new()},if exponent>=0{"+"}else{""})
        }else{s}
    }
    pub fn js_string(value:&Value)->Value{match value{Value::Text(_)=>value.clone(),Value::BigInt(n)=>text(&n.to_string().encode_utf16().collect::<Vec<_>>()),Value::Number(n)=>text(&number_string(*n).encode_utf16().collect::<Vec<_>>()),Value::Bool(b)=>text(&if *b{"true"}else{"false"}.encode_utf16().collect::<Vec<_>>()),Value::Null=>text(&[110,117,108,108]),Value::Undefined=>text(&[117,110,100,101,102,105,110,101,100]),Value::Sequence(_)=>value.join(Value::Undefined),_=>panic!("Object string coercion requires an explicit host contract")}}
    pub fn number_test(name:&str,value:&Value)->Value{let n=if let Value::Number(n)=value{*n}else{return Value::Bool(false)};Value::Bool(match name{"isFinite"=>n.is_finite(),"isNaN"=>n.is_nan(),"isInteger"=>n.is_finite()&&n.trunc()==n,"isSafeInteger"=>n.is_finite()&&n.trunc()==n&&n.abs()<=9007199254740991.0,_=>false})}
    pub fn js_typeof(value:&Value)->Value{text(&match value{Value::Undefined=>"undefined",Value::BigInt(_)=>"bigint",Value::Number(_)=>"number",Value::Bool(_)=>"boolean",Value::Text(_)=>"string",Value::ManagedFunction(_)|Value::Function(_)|Value::DynamicFunction(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_)=>"function",_=>"object"}.encode_utf16().collect::<Vec<_>>())}
    fn integer_position(value:&Value)->f64{
        assert!(!matches!(value,Value::BigInt(_)),"Cannot convert BigInt to a numeric position");
        let n=js_number(value);
        if n.is_nan(){0.0}else{n.trunc()}
    }
    fn relative_index(value:&Value,len:usize,default:usize)->usize{
        if matches!(value,Value::Undefined){return default;}
        let n=integer_position(value);
        if n<0.0{(len as f64+n).max(0.0) as usize}else{n.min(len as f64) as usize}
    }
    fn arg(args:&[Value],i:usize)->Value{args.get(i).cloned().unwrap_or(Value::Undefined)}
    impl Value{
        pub fn string_method(&self,name:&str,args:Vec<Value>)->Value{
            let source=if let Value::Text(s)=self{s.clone()}else{panic!("Expected string")};let len=source.len();
            match name{
                "trim"|"trimStart"|"trimEnd"=>{let mut a=0;let mut b=len;if name!="trimEnd"{while a<b&&js_whitespace(source[a]){a+=1;}}if name!="trimStart"{while b>a&&js_whitespace(source[b-1]){b-=1;}}text(&source[a..b])},
                "toUpperCase"|"toLowerCase"=>{let mut out=vec![];let mut run=String::new();for unit in char::decode_utf16(source.iter().copied()){match unit{Ok(c)=>run.push(c),Err(e)=>{out.extend(if name=="toUpperCase"{run.to_uppercase()}else{run.to_lowercase()}.encode_utf16());run.clear();out.push(e.unpaired_surrogate());}}}out.extend(if name=="toUpperCase"{run.to_uppercase()}else{run.to_lowercase()}.encode_utf16());text(&out)},
                "slice"|"substring"=>{let mut start=relative_index(&arg(&args,0),len,0);let mut end=relative_index(&arg(&args,1),len,len);if name=="substring"{start=js_number(&arg(&args,0)).max(0.0).min(len as f64) as usize;end=if args.len()<2||matches!(args[1],Value::Undefined){len}else{js_number(&args[1]).max(0.0).min(len as f64) as usize};if start>end{std::mem::swap(&mut start,&mut end);}}text(&source[start..end.max(start)])},
                "charCodeAt"|"charAt"=>{let n=js_number(&arg(&args,0));let n=if n.is_nan(){0.0}else{n.trunc()};let unit=if n>=0.0&&n<(len as f64){Some(source[n as usize])}else{None};if name=="charCodeAt"{number(unit.map(|n|n as f64).unwrap_or(f64::NAN))}else{text(&unit.into_iter().collect::<Vec<_>>())}},
                "padStart"|"padEnd"|"repeat"=>{let n=js_number(&arg(&args,0));assert!(n.is_finite()||n.is_nan(),"Invalid string size");let size=n.max(0.0).trunc() as usize;assert!(size<=16777216,"String size limit");if name=="repeat"{assert!(n>=0.0||n.is_nan(),"Invalid repeat count");assert!(len.checked_mul(size).is_some_and(|n|n<=16777216),"String size limit");return text(&source.repeat(size));}if size<=len{return self.clone();}let pad=if args.len()<2||matches!(args[1],Value::Undefined){text(&[32])}else{js_string(&args[1])};let Value::Text(pad)=pad else{unreachable!()};if pad.is_empty(){return self.clone();}let extra:Vec<_>=(0..size-len).map(|i|pad[i%pad.len()]).collect();let result=if name=="padStart"{[extra.as_slice(),source.as_slice()].concat()}else{[source.as_slice(),extra.as_slice()].concat()};text(&result)},
                "split"=>{let limit=if args.len()<2||matches!(args[1],Value::Undefined){u32::MAX as usize}else{to_int32(js_number(&args[1])) as u32 as usize};if limit==0{return sequence("string[]",vec![]);}if args.is_empty()||matches!(args[0],Value::Undefined){return sequence("string[]",vec![self.clone()]);}let separator=js_string(&args[0]);let Value::Text(separator)=separator else{unreachable!()};let mut out=vec![];if separator.is_empty(){out.extend(source.iter().take(limit).map(|u|text(&[*u])));}else{let mut start=0;let mut pos=0;while pos+separator.len()<=len&&out.len()<limit{if source[pos..].starts_with(&separator){out.push(text(&source[start..pos]));pos+=separator.len();start=pos;}else{pos+=1;}}if out.len()<limit{out.push(text(&source[start..]));}}sequence("string[]",out)},
                "startsWith"|"endsWith"|"includes"|"indexOf"=>{let needle=js_string(&arg(&args,0));let Value::Text(needle)=needle else{unreachable!()};let pos=if matches!(arg(&args,1),Value::Undefined){if name=="endsWith"{len}else{0}}else{js_number(&args[1]).max(0.0).min(len as f64) as usize};let found=if name=="startsWith"{source[pos..].starts_with(&needle)}else if name=="endsWith"{source[..pos].ends_with(&needle)}else{(pos..=len).any(|i|source[i..].starts_with(&needle))};if name=="indexOf"{number((pos..=len).find(|&i|source[i..].starts_with(&needle)).map(|i|i as f64).unwrap_or(-1.0))}else{Value::Bool(found)}},
                _=>panic!("Unsupported string method")
            }
        }
        pub fn slice_values(&self,start:Value,end:Value)->Value{if matches!(self,Value::Text(_)){return self.string_method("slice",vec![start,end]);}self.require_sequence();let items=if let Value::Sequence(s)=self{s.borrow().values.clone()}else{unreachable!()};let begin=relative_index(&start,items.len(),0);let end=relative_index(&end,items.len(),items.len()).max(begin);let kind=if let Value::Sequence(s)=self{format!("{}[]",s.borrow().element)}else{unreachable!()};let result=sequence(&kind,items[begin..end].to_vec());if let Value::Sequence(s)=self{let s=s.borrow();if s.typed{return typed_array(s.bits,result);}}result}
        pub fn splice_values(&self,args:Vec<Value>)->Value{let Value::Sequence(s)=self else{panic!("Expected array")};let mut s=s.borrow_mut();assert!(!s.typed,"Cannot splice a typed array");let start=relative_index(&arg(&args,0),s.values.len(),0);let count=if args.is_empty(){0}else if args.len()==1{s.values.len()-start}else{js_number(&args[1]).max(0.0).min((s.values.len()-start) as f64) as usize};let insert:Vec<_>=args.into_iter().skip(2).map(|v|convert(v,&s.element)).collect();let removed:Vec<_>=s.values.splice(start..start+count,insert).collect();sequence(&format!("{}[]",s.element),removed)}
        pub fn fill_values(&self,value:Value,start:Value,end:Value)->Value{let Value::Sequence(s)=self else{panic!("Expected array")};let mut s=s.borrow_mut();let start=relative_index(&start,s.values.len(),0);let end=relative_index(&end,s.values.len(),s.values.len()).max(start);let value=if s.typed{typed_number(value,s.bits)}else{convert(value,&s.element)};s.values[start..end].fill(value);self.clone()}
        pub fn join(&self,separator:Value)->Value{fn join_inner(v:&Value,sep:&[u16],active:&mut Vec<usize>)->Vec<u16>{let Value::Sequence(s)=v else{panic!("Expected array")};let id=Rc::as_ptr(s) as usize;if active.contains(&id){return vec![];}active.push(id);let values=s.borrow().values.clone();let mut out=vec![];for (i,v) in values.iter().enumerate(){if i>0{out.extend_from_slice(sep);}if v.is_nullish(){continue;}if matches!(v,Value::Sequence(_)){out.extend(join_inner(v,&[44],active));}else if let Value::Text(s)=js_string(v){out.extend_from_slice(&s);}}active.pop();out}let sep=if matches!(separator,Value::Undefined){text(&[44])}else{js_string(&separator)};let Value::Text(sep)=sep else{unreachable!()};text(&join_inner(self,&sep,&mut vec![]))}
        pub fn find_value(&self,index_result:bool,mut callback:impl FnMut(Value,Value,Value)->Value)->Value{let len=index(&self.length());for i in 0..len{let item=self.pattern_index(i);if callback(item.clone(),number(i as f64),self.clone()).boolean(){return if index_result{number(i as f64)}else{item};}}if index_result{number(-1.0)}else{Value::Undefined}}
        pub fn flatten(&self,depth:usize)->Value{fn visit(v:Value,depth:usize,out:&mut Vec<Value>){assert!(out.len()<16777216,"Array size limit");if depth>0&&matches!(&v,Value::Sequence(s) if !s.borrow().typed){let Value::Sequence(s)=v else{unreachable!()};let items=s.borrow().values.clone();for item in items{if !matches!(item,Value::Hole){visit(item,depth-1,out);}}}else{out.push(v);}}assert!(depth<=256,"Flatten depth limit");let mut out=vec![];let Value::Sequence(s)=self else{panic!("Expected array")};let items=s.borrow().values.clone();for v in items{if !matches!(v,Value::Hole){visit(v,depth,&mut out);}}sequence("value[]",out)}
        pub fn iterable_values(&self)->Vec<Value>{match self{Value::Sequence(_)=>self.spread(),Value::Text(s)=>{let mut out=vec![];let mut i=0;while i<s.len(){let width=if (0xd800..=0xdbff).contains(&s[i])&&i+1<s.len()&&(0xdc00..=0xdfff).contains(&s[i+1]){2}else{1};out.push(text(&s[i..i+width]));i+=width;}out},Value::Ordered(_)|Value::Iterator(_)=>{let iter=self.iterator(0);let mut out=vec![];while let Some(v)=iter.next_value(){out.push(v);}out},_=>{let len=js_number(&self.property(&text(&[108,101,110,103,116,104]))).max(0.0);assert!(len<=16777216.0,"Array size limit");(0..len as usize).map(|i|self.property(&text(&i.to_string().encode_utf16().collect::<Vec<_>>()))).collect()}}}
    }
    pub fn array_from(source:Value,kind:&str,mut callback:impl FnMut(Value,Value,Value)->Value)->Value{let values=source.iterable_values();let output=values.into_iter().enumerate().map(|(i,v)|callback(v,number(i as f64),Value::Undefined)).collect();sequence(kind,output)}


    pub fn json_parse(source:Value)->Result<Value,String>{
        struct Parser{data:Vec<u16>,pos:usize}
        impl Parser{
            fn ws(&mut self){while self.data.get(self.pos).is_some_and(|c|[9,10,13,32].contains(c)){self.pos+=1;}}
            fn take(&mut self,c:u16)->bool{if self.data.get(self.pos)==Some(&c){self.pos+=1;true}else{false}}
            fn string(&mut self)->Result<Value,String>{if !self.take(34){return Err("Expected JSON string".into());}let mut out=vec![];while let Some(&c)=self.data.get(self.pos){self.pos+=1;if c==34{return Ok(text(&out));}if c<32{return Err("JSON control character".into());}if c==92{let e=*self.data.get(self.pos).ok_or("Incomplete JSON escape")?;self.pos+=1;out.push(match e{34|92|47=>e,98=>8,102=>12,110=>10,114=>13,116=>9,117=>{let mut n=0u16;for _ in 0..4{let c=*self.data.get(self.pos).ok_or("Incomplete JSON Unicode escape")?;self.pos+=1;let d=match c{48..=57=>c-48,65..=70=>c-55,97..=102=>c-87,_=>return Err("Invalid JSON Unicode escape".into())};n=n*16+d;}n},_=>return Err("Invalid JSON escape".into())});}else{out.push(c);}}Err("Unterminated JSON string".into())}
            fn value(&mut self,depth:usize)->Result<Value,String>{if depth>256{return Err("JSON depth limit".into());}self.ws();let c=*self.data.get(self.pos).ok_or("Missing JSON value")?;match c{
                34=>self.string(),
                91=>{self.pos+=1;self.ws();let mut values=vec![];if self.take(93){return Ok(sequence("value[]",values));}loop{values.push(self.value(depth+1)?);self.ws();if self.take(93){break;}if !self.take(44){return Err("Expected JSON array separator".into());}}Ok(sequence("value[]",values))},
                123=>{self.pos+=1;self.ws();let object=dictionary("Dictionary<string,value>",vec![]);if self.take(125){return Ok(object);}loop{self.ws();let key=self.string()?;self.ws();if !self.take(58){return Err("Expected JSON colon".into());}let value=self.value(depth+1)?;object.set(key,value);self.ws();if self.take(125){break;}if !self.take(44){return Err("Expected JSON object separator".into());}}Ok(object)},
                116|102|110=>{let (word,value)=match c{116=>("true",Value::Bool(true)),102=>("false",Value::Bool(false)),_=>("null",Value::Null)};for c in word.encode_utf16(){if !self.take(c){return Err("Invalid JSON literal".into());}}Ok(value)},
                45|48..=57=>{let start=self.pos;self.take(45);if !self.take(48){if !self.data.get(self.pos).is_some_and(|c|(49..=57).contains(c)){return Err("Invalid JSON number".into());}while self.data.get(self.pos).is_some_and(|c|(48..=57).contains(c)){self.pos+=1;}}
                    if self.take(46){let first=self.pos;while self.data.get(self.pos).is_some_and(|c|(48..=57).contains(c)){self.pos+=1;}if first==self.pos{return Err("Invalid JSON fraction".into());}}
                    if self.take(101)||self.take(69){if !self.take(43){self.take(45);}let first=self.pos;while self.data.get(self.pos).is_some_and(|c|(48..=57).contains(c)){self.pos+=1;}if first==self.pos{return Err("Invalid JSON exponent".into());}}
                    let n=String::from_utf16_lossy(&self.data[start..self.pos]).parse::<f64>().map_err(|_|"Invalid JSON number")?;Ok(number(n))},
                _=>Err("Invalid JSON value".into())
            }}
        }
        let source=js_string(&source);let Value::Text(units)=source else{unreachable!()};if units.len()>16777216{return Err("JSON input size limit".into());}let mut parser=Parser{data:(*units).clone(),pos:0};let value=parser.value(0)?;parser.ws();if parser.pos!=parser.data.len(){return Err("Trailing JSON content".into());}Ok(value)
    }
    pub fn json_stringify(value:Value)->Result<Value,String>{
        fn quote(units:&[u16])->Vec<u16>{let mut out=vec![34];for (i,&c) in units.iter().enumerate(){match c{34|92=>{out.push(92);out.push(c);},8=>out.extend([92,98]),9=>out.extend([92,116]),10=>out.extend([92,110]),12=>out.extend([92,102]),13=>out.extend([92,114]),_=>{let lone=(0xd800..=0xdbff).contains(&c)&&!units.get(i+1).is_some_and(|c|(0xdc00..=0xdfff).contains(c))||(0xdc00..=0xdfff).contains(&c)&&(i==0||!(0xd800..=0xdbff).contains(&units[i-1]));if c<32||lone{out.extend(format!("\\u{c:04x}").encode_utf16());}else{out.push(c);}}}}out.push(34);out}
        fn emit(mut value:Value,key:Value,active:&mut Vec<usize>,depth:usize)->Result<Option<Vec<u16>>,String>{if depth>256{return Err("JSON depth limit".into());}
            if matches!(value,Value::Object(_)|Value::Dictionary(_)){let to_json=value.property(&text(&[116,111,74,83,79,78]));if to_json.is_callable(){value=to_json.call_with(value.clone(),vec![key]);}}
            let scalar=match &value{Value::BigInt(_)=>return Err("BigInt cannot be serialized as JSON".into()),Value::Hole|Value::Undefined|Value::Uninitialized=>return Ok(None),Value::Number(n)=>Some(if n.is_finite(){number_string(*n)}else{"null".into()}.encode_utf16().collect()),Value::Bool(b)=>Some(if *b{"true"}else{"false"}.encode_utf16().collect()),Value::Null=>Some("null".encode_utf16().collect()),Value::Text(s)=>Some(quote(s)),v if v.is_callable()=>return Ok(None),_=>None};if scalar.is_some(){return Ok(scalar);}
            let id=match &value{Value::Sequence(s)=>Rc::as_ptr(s) as usize,Value::Object(o)=>Rc::as_ptr(o) as usize,Value::Dictionary(d)=>Rc::as_ptr(d) as usize,_=>return Ok(Some(vec![123,125]))};if active.contains(&id){return Err("Cyclic JSON value".into());}active.push(id);
            let array=matches!(&value,Value::Sequence(s) if !s.borrow().typed);let mut out=vec![if array{91}else{123}];
            if array{let len=index(&value.length());for i in 0..len{if i>0{out.push(44);}out.extend(emit(value.pattern_index(i),text(&i.to_string().encode_utf16().collect::<Vec<_>>()),active,depth+1)?.unwrap_or(vec![110,117,108,108]));}}
            else{let keys=if matches!(value,Value::Sequence(_)){(0..index(&value.length())).map(|i|text(&i.to_string().encode_utf16().collect::<Vec<_>>())).collect()}else{value.keys()};let mut first=true;for key in keys{let child=if matches!(value,Value::Sequence(_)){value.pattern_index(key.string().parse::<usize>().unwrap())}else{value.get(&key)};if let Some(encoded)=emit(child,key.clone(),active,depth+1)?{if !first{out.push(44);}first=false;let key=js_string(&key);let Value::Text(key)=key else{unreachable!()};out.extend(quote(&key));out.push(58);out.extend(encoded);}}}
            active.pop();out.push(if array{93}else{125});if out.len()>16777216{return Err("JSON output size limit".into());}Ok(Some(out))
        }
        Ok(emit(value,text(&[]),&mut vec![],0)?.map(|s|text(&s)).unwrap_or(Value::Undefined))
    }
    impl Value { pub fn is_callable(&self)->bool{matches!(self,Value::ManagedFunction(_)|Value::Function(_)|Value::DynamicFunction(_)|Value::BoundMethod(_,_)|Value::OwnMethod(_,_))} }


    #[derive(Clone)] pub enum RegexNode{Sequence(Vec<RegexNode>),Alternative(Vec<RegexNode>),Class(Vec<(u16,u16)>,bool),Any,Start,End,Group(usize,Box<RegexNode>),Repeat(Box<RegexNode>,usize,Option<usize>,bool)}
    pub struct RegexData{tree:RegexNode,groups:usize,global:bool,last_index:std::cell::Cell<usize>}
    pub fn regexp(tree:RegexNode,groups:usize,global:bool)->Value{Value::RegExp(Rc::new(RegexData{tree,groups,global,last_index:std::cell::Cell::new(0)}))}
    #[derive(Clone)] struct RegexState{pos:usize,captures:Vec<Option<(usize,usize)>>}
    fn regex_walk(node:&RegexNode,input:&[u16],state:RegexState,budget:&mut usize)->Vec<RegexState>{assert!(*budget>0,"RegExp work limit");*budget-=1;match node{
        RegexNode::Class(ranges,negated)=>if input.get(state.pos).is_some_and(|c|ranges.iter().any(|(a,b)|a<=c&&c<=b)!=*negated){vec![RegexState{pos:state.pos+1,..state}]}else{vec![]},
        RegexNode::Any=>if input.get(state.pos).is_some_and(|c|![10,13,8232,8233].contains(c)){vec![RegexState{pos:state.pos+1,..state}]}else{vec![]},
        RegexNode::Start=>if state.pos==0{vec![state]}else{vec![]},
        RegexNode::End=>if state.pos==input.len(){vec![state]}else{vec![]},
        RegexNode::Sequence(nodes)=>{let mut states=vec![state];for n in nodes{states=states.into_iter().flat_map(|s|regex_walk(n,input,s,budget)).collect();if states.is_empty(){break;}}states},
        RegexNode::Alternative(nodes)=>nodes.iter().flat_map(|n|regex_walk(n,input,state.clone(),budget)).collect(),
        RegexNode::Group(id,node)=>{let start=state.pos;regex_walk(node,input,state,budget).into_iter().map(|mut s|{s.captures[*id]=Some((start,s.pos));s}).collect()},
        RegexNode::Repeat(node,min,max,lazy)=>{let mut levels=vec![vec![state]];let limit=max.unwrap_or(input.len()+1);for _ in 0..limit{let mut next=vec![];for s in levels.last().unwrap(){for n in regex_walk(node,input,s.clone(),budget){if n.pos!=s.pos{next.push(n);}}}if next.is_empty(){break;}levels.push(next);}let mut result=vec![];if *lazy{for level in levels.into_iter().skip(*min){result.extend(level);}}else{for level in levels.into_iter().skip(*min).rev(){result.extend(level);}}result}
    }}
    fn regex_search(regex:&RegexData,input:&[u16],from:usize)->Option<RegexState>{let mut budget=1000000;for start in from..=input.len(){let state=RegexState{pos:start,captures:vec![None;regex.groups+1]};if let Some(mut found)=regex_walk(&regex.tree,input,state,&mut budget).into_iter().next(){found.captures[0]=Some((start,found.pos));return Some(found);}}None}
    fn regex_match_value(input:&[u16],found:&RegexState)->Value{sequence("value[]",found.captures.iter().map(|span|span.map(|(a,b)|text(&input[a..b])).unwrap_or(Value::Undefined)).collect())}
    impl Value{
        pub fn regex_test(&self,input:Value)->Value{let Value::RegExp(regex)=self else{panic!("Expected RegExp")};let value=js_string(&input);let Value::Text(input)=value else{unreachable!()};let from=if regex.global{regex.last_index.get()}else{0};let found=regex_search(regex,&input,from);if regex.global{regex.last_index.set(found.as_ref().map(|s|s.pos).unwrap_or(0));}Value::Bool(found.is_some())}
        pub fn regex_matches(&self,regex:Value,all:bool)->Value{let Value::Text(input)=self else{panic!("Expected string")};let Value::RegExp(regex)=regex else{panic!("Expected RegExp")};if all{assert!(regex.global,"matchAll requires global RegExp");}let mut pos=if all{regex.last_index.get()}else{0};let mut matches=vec![];if !all&&!regex.global{return regex_search(&regex,input,0).map(|s|regex_match_value(input,&s)).unwrap_or(Value::Null);}while let Some(found)=regex_search(&regex,input,pos){let (start,end)=found.captures[0].unwrap();matches.push(if all{regex_match_value(input,&found)}else{text(&input[start..end])});pos=if end==start{end+1}else{end};if pos>input.len(){break;}}if !all{regex.last_index.set(0);}if !all&&matches.is_empty(){Value::Null}else{sequence(if all{"value[][]"}else{"string[]"},matches)}}
    }

    pub fn math(name:&str,values:Vec<Value>)->Value {
        if name=="hypot"{
            let numbers:Vec<f64>=values.iter().map(Value::number).map(f64::abs).collect();
            if numbers.iter().any(|v|v.is_infinite()){return number(f64::INFINITY);}
            if numbers.iter().any(|v|v.is_nan()){return number(f64::NAN);}
            let scale=numbers.iter().copied().fold(0.0,f64::max);if scale==0.0{return number(0.0);}
            let mut sum=0.0;let mut error=0.0;for n in numbers{let n=n/scale;let term=n*n-error;let next=sum+term;error=(next-sum)-term;sum=next;}
            return number(scale*sum.sqrt());
        }
        if name=="min"||name=="max" {let max=name=="max";let mut r=if max{f64::NEG_INFINITY}else{f64::INFINITY};for v in values{let n=v.number();if n.is_nan(){return number(n);}if (if max{n>r}else{n<r})||(n==0.0&&r==0.0&&(if max{!n.is_sign_negative()}else{n.is_sign_negative()})){r=n;}}return number(r);}
        let x=values[0].number();number(match name {
            "fround"=>x as f32 as f64,"imul"=>to_int32(x).wrapping_mul(to_int32(values[1].number())) as f64,"atan2"=>x.atan2(values[1].number()),"sqrt"=>x.sqrt(),"abs"=>x.abs(),"floor"=>x.floor(),"ceil"=>x.ceil(),"trunc"=>x.trunc(),"sin"=>x.sin(),"cos"=>x.cos(),"tan"=>x.tan(),"pow"=>pow(x,values[1].number()),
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
    thread_local!{static JSON_ERROR:RefCell<String>=const{RefCell::new(String::new())};}
    pub fn json_result_handle(result:Result<Value,String>)->u32{match result{Ok(value)=>{JSON_ERROR.with(|s|s.borrow_mut().clear());retain(value)},Err(error)=>{JSON_ERROR.with(|s|*s.borrow_mut()=error);0}}}
    #[cfg(target_arch="wasm32")]
    mod exports {
        use super::*;
        #[unsafe(no_mangle)] pub extern "C" fn mu_json_parse(id:u32)->u32{json_result_handle(json_parse(handle(id)))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_json_stringify(id:u32)->u32{json_result_handle(json_stringify(handle(id)))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_json_error()->u32{retain(JSON_ERROR.with(|s|text(&s.borrow().encode_utf16().collect::<Vec<_>>())))}
        #[unsafe(no_mangle)] pub extern "C" fn mu_collect_cycles()->u32{collect_cycles() as u32}
        #[unsafe(no_mangle)] pub extern "C" fn mu_gc_live_nodes()->u32{gc_live_nodes() as u32}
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
