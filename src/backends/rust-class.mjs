import {AbiType,FromAbi,ToAbi} from './rust-compat.mjs';
export function EmitRustClass({className,constructor,fields,methods,types,context,read,convert,fail}) {
    const wasm=context.target==='wasm';
    const rustClass=['Self','self','super','crate'].includes(className)?'Mu_'+className:'r#'+className;
    const text=s=>'mu_js::text(&['+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',')+'])';
    const output=[],instance=[],statics=[],instanceMethods=[],staticMethods=[];
    const constructorNames=new Set([...fields].filter(([,f])=>f.constructor).map(([name])=>name));
    for(const [name,field] of fields){
        if(!types[name])fail('MISSING_FIELD_TYPE',name);
        const target=field.static?statics:instance;
        // Inferred constructor assignments are type information, not declarations.
        // Their property must appear only when that assignment actually executes.
        if(field.static || !field.constructor || field.declaration)target.push('mu_object.set('+text(name)+', mu_js::default_value('+JSON.stringify(types[name])+'));');
        if(field.value!==null && (field.static || !constructorNames.has(name))){
            const helper='mu_'+className+'_field_'+name;
            output.push(convert('Value','function()/*#'+types[name].replace(/^const /,'')+'*/{return '+field.value+';}',{...context,rustInternal:true,rustValueName:helper,rustStaticInitialization:field.static}));
            target.push('mu_object.set('+text(name)+', '+helper+'(mu_object.clone(), mu_args.clone()));');
        }
    }
    for(const [name,method] of methods){
        const inner='mu_'+className+'_'+name+'_value';
        output.push(convert(name,method.source,{...context,rustCompatibility:true,rustValueName:inner,rustExportName:className+'_'+name,rustReceiver:!method.static}));
        const getter=Object.entries(context.preparedGetters??{}).find(([,method])=>method===name)?.[0];
        const binding=getter?'mu_object.define_getter('+JSON.stringify(getter)+','+inner+');':'mu_object.set('+text(name)+', mu_js::Value::bound(&mu_object, '+inner+'));';
        (method.static?staticMethods:instanceMethods).push(binding);
    }
    // Constructor statements initialize fields using constructor arguments, so
    // do not also evaluate those expressions in independent field helpers.
    const initName='mu_'+className+'_constructor_value';
    const ctorSource='function'+read(constructor).slice(read(constructor).indexOf('('));
    output.push(convert('Constructor',ctorSource,{...context,rustInternal:true,rustValueName:initName}));
    const instanceLines=instance.filter(line=>![...constructorNames].some(name=>line.includes('mu_'+className+'_field_'+name+'(')));
    output.push('thread_local! { static MU_'+className+'_STATICS: mu_js::Value = { let mu_object=mu_js::Value::object(); let mu_args:Vec<mu_js::Value>=vec![]; '+staticMethods.concat(statics).join('\n')+' mu_object }; }');
    output.push('pub fn mu_'+className+'_statics()->mu_js::Value { MU_'+className+'_STATICS.with(Clone::clone) }');
    if(wasm)output.push('#[cfg(target_arch="wasm32")]\n#[unsafe(no_mangle)] pub extern "C" fn mu_'+className+'_static_fields()->u32 {mu_js::retain(mu_'+className+'_statics())}');
    output.push('pub fn mu_'+className+'_new_value(mu_args:Vec<mu_js::Value>)->mu_js::Value { let mu_object=mu_js::Value::instance(&['+[className,...(context.preparedBases??[])].map(JSON.stringify).join(',')+']); '+instanceMethods.concat(instanceLines).join('\n')+' '+initName+'(mu_object.clone(),mu_args); mu_object }');
    const parameters=constructor.params.map(p=>{const id=p.type==='AssignmentPattern'?p.left:p;const prefix=read(constructor).slice(0,id.start-constructor.start);return {name:id.name,type:types[id.name]??prefix.match(/\/\*#([^*]+)\*\/\s*$/)?.[1]??(context.rustDynamicValues?'value':'double')};});
    const declaration=parameters.map((p,i)=>'mu_arg_'+i+': '+AbiType(p.type,wasm)).join(', ');
    const values=parameters.map((p,i)=>FromAbi('mu_arg_'+i,p.type,wasm)).join(', ');
    output.push((wasm?'#[cfg(target_arch="wasm32")]\n#[unsafe(export_name="mu_'+className+'_new")]\npub extern "C"':'pub')+' fn mu_'+className+'_new('+declaration+')->'+AbiType(className,wasm)+' { '+ToAbi('mu_'+className+'_new_value(vec!['+values+'])',className,wasm)+' }');
    output.push('#[derive(Clone)] pub struct '+rustClass+' { pub value:mu_js::Value }\nimpl '+rustClass+' { pub fn from_value(value:mu_js::Value)->Self {Self{value}} pub fn call(&self,name:&str,args:Vec<mu_js::Value>)->mu_js::Value {self.value.get(&mu_js::text(&name.encode_utf16().collect::<Vec<_>>())).call(args)} }');
    return '#[allow(non_snake_case, non_camel_case_types, non_upper_case_globals, unused_variables, dead_code)]\npub mod mu_class_'+className+' { use super::*;\n'+output.join('\n')+'\n}\npub use mu_class_'+className+'::*;';
}
