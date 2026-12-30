// Pointer-free, thread-local request transport. All operations are synchronous.
mod mu_native_bridge {
    use super::{mu_binding_call,mu_binding_create};
    use super::mu_js::{self,Value};
    use std::{cell::RefCell,collections::BTreeMap};
    const LIMIT:usize=1_048_576;
    struct State { input:Vec<u16>, output:Vec<u16>, values:BTreeMap<u32,Value>, next:u32, invalid:bool }
    thread_local! { static STATE:RefCell<State>=RefCell::new(State{input:vec![],output:vec![],values:BTreeMap::new(),next:1,invalid:false}); }
    fn text(s:&str)->Value{mu_js::text(&s.encode_utf16().collect::<Vec<_>>())}
    fn field(v:&Value,key:&str)->Value{v.property(&text(key))}
    fn string(v:Value)->Result<String,String>{if let Value::Text(_)=v{Ok(v.string())}else{Err("Expected string".into())}}
    fn id(v:Value)->Result<u32,String>{if let Value::Number(n)=v{if n>=1.0&&n<=u32::MAX as f64&&n.trunc()==n{return Ok(n as u32)}}Err("Invalid reference ID".into())}
    fn handle(v:Value)->Result<Value,String>{let n=id(v)?;STATE.with(|s|s.borrow().values.get(&n).cloned()).ok_or("Released or unknown reference".into())}
    fn argument(v:Value)->Result<Value,String>{let kind=string(field(&v,"kind"))?;match kind.as_str(){
        "jsonText"=>mu_js::json_parse(field(&v,"value")),
        "utf16"=>{let units=field(&v,"value");let Value::Sequence(_)=units else{return Err("Expected UTF16 units".into())};let mut out=vec![];for unit in units.spread(){let Value::Number(n)=unit else{return Err("Invalid UTF16 unit".into())};if n<0.0||n>65535.0||n.trunc()!=n{return Err("Invalid UTF16 unit".into())}out.push(n as u16)}Ok(mu_js::text(&out))},
        "ref"=>handle(field(&v,"id")),"json"=>Ok(field(&v,"value")),"undefined"=>Ok(Value::Undefined),
        "number"=>{let bits=string(field(&v,"bits"))?.parse::<u64>().map_err(|_|"Invalid number bits")?;Ok(mu_js::number(f64::from_bits(bits)))},
        _=>Err("Invalid argument encoding".into())}}
    fn store(v:Value)->Result<Value,String>{STATE.with(|s|{let mut s=s.borrow_mut();let n=s.next;s.next=n.checked_add(1).ok_or("Reference ID exhaustion")?;s.values.insert(n,v);Ok(mu_js::number(n as f64))})}
    fn execute(request:Value)->Result<Value,String>{
        let op=string(field(&request,"op"))?;
        if op=="release"{let n=id(field(&request,"id"))?;STATE.with(|s|s.borrow_mut().values.remove(&n)).ok_or("Released or unknown reference")?;mu_js::collect_cycles();return Ok(Value::Null)}
        if op=="stats"{drop(request);return Ok(mu_js::sequence("value[]",vec![mu_js::number(STATE.with(|s|s.borrow().values.len()) as f64),mu_js::number(mu_js::gc_live_nodes() as f64)]))}
        if op=="collect"{return Ok(mu_js::number(mu_js::collect_cycles() as f64))}
        if op=="value"{return store(argument(field(&request,"value"))?)}
        let args=field(&request,"args");let args=if matches!(args,Value::Undefined){vec![]}else{let Value::Sequence(_)=args else{return Err("Expected argument array".into())};args.spread().into_iter().map(argument).collect::<Result<Vec<_>,_>>()?};
        let result=match op.as_str(){
            "call"=>mu_binding_call(&string(field(&request,"name"))?,args)?,
            "create"=>mu_binding_create(&string(field(&request,"name"))?,args)?,
            "method"=>{let owner=handle(field(&request,"id"))?;let method=owner.property(&field(&request,"name"));if !method.is_callable(){return Err("Unknown or non-callable method".into())}method.call_with(owner,args)},
            "get"=>handle(field(&request,"id"))?.dynamic_get(&argument(field(&request,"key"))?),
            "set"=>{let owner=handle(field(&request,"id"))?;owner.dynamic_set(argument(field(&request,"key"))?,argument(field(&request,"value"))?);return Ok(Value::Null)},
            "json"=>return mu_js::json_stringify(handle(field(&request,"id"))?).and_then(|v|if matches!(v,Value::Undefined){Err("Value has no JSON representation".into())}else{Ok(v)}),
            "units"=>{let Value::Text(units)=handle(field(&request,"id"))? else{return Err("Expected text".into())};return Ok(mu_js::sequence("value[]",units.iter().map(|u|mu_js::number(*u as f64)).collect()))},
            "number"=>return Ok(text(&handle(field(&request,"id"))?.number().to_bits().to_string())),
            "same"=>return Ok(Value::Bool(handle(field(&request,"id"))?.same(&argument(field(&request,"value"))?))),
            _=>return Err("Unknown operation".into())
        };store(result)
    }
    // Native panics are caught before the C boundary. Mutations are not rolled back.
    #[unsafe(no_mangle)] pub extern "C" fn mu_native_abi()->u32{1}
    #[unsafe(no_mangle)] pub extern "C" fn mu_native_begin(){STATE.with(|s|{let mut s=s.borrow_mut();s.input.clear();s.output.clear();s.invalid=false;});}
    #[unsafe(no_mangle)] pub extern "C" fn mu_native_append(unit:u32)->u32{STATE.with(|s|{let mut s=s.borrow_mut();if unit>65535||s.input.len()>=LIMIT{s.invalid=true;return 0}s.input.push(unit as u16);1})}
    // Caller owns readable/writable u16 buffers for the duration of these calls.
    // No pointer is retained. The legacy scalar transport remains available.
    #[unsafe(no_mangle)] pub unsafe extern "C" fn mu_native_append_units(data:*const u16,len:u32)->u32 {
        STATE.with(|state|{let mut state=state.borrow_mut();let len=len as usize;
            if len>LIMIT.saturating_sub(state.input.len()) || (len>0 && (data.is_null() || (data as usize)%std::mem::align_of::<u16>()!=0)){state.invalid=true;return 0;}
            if len>0 {let units=unsafe{std::slice::from_raw_parts(data,len)};state.input.extend_from_slice(units);}1
        })
    }
    #[unsafe(no_mangle)] pub unsafe extern "C" fn mu_native_copy_output(data:*mut u16,capacity:u32)->u32 {
        STATE.with(|state|{let state=state.borrow();let len=state.output.len();
            if (capacity as usize)<len || (len>0 && (data.is_null() || (data as usize)%std::mem::align_of::<u16>()!=0)){return 0;}
            if len>0 {unsafe{std::ptr::copy_nonoverlapping(state.output.as_ptr(),data,len)};}len as u32
        })
    }
    #[unsafe(no_mangle)] pub extern "C" fn mu_native_run()->u32{
        let result=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||{
            let input=STATE.with(|s|{let mut s=s.borrow_mut();if s.invalid{return Err("Invalid or oversized request".to_string())}Ok(std::mem::take(&mut s.input))})?;
            execute(mu_js::json_parse(mu_js::text(&input))?)
        })).unwrap_or_else(|_|Err("Native operation failed; state may be partially mutated".into()));
        let (ok,value)=match result{Ok(v)=>(true,v),Err(e)=>(false,text(&e))};
        let encoded=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||{
            let response=mu_js::dictionary("Dictionary<string,value>",vec![(text("ok"),Value::Bool(ok)),(text("value"),value)]);
            let encoded=mu_js::json_stringify(response)?;let Value::Text(units)=encoded else{return Err("Invalid response".into())};
            if units.len()>LIMIT{return Err("Response size limit".into())}Ok::<_,String>((*units).clone())
        }));
        let units=match encoded{Ok(Ok(units))=>units,_=>"{\"ok\":false,\"value\":\"Response encoding or size limit\"}".encode_utf16().collect()};
        STATE.with(|s|{let mut s=s.borrow_mut();s.output=units;s.output.len() as u32})
    }
    #[unsafe(no_mangle)] pub extern "C" fn mu_native_unit(index:u32)->u32{STATE.with(|s|s.borrow().output.get(index as usize).copied().map(u32::from).unwrap_or(0))}
}
