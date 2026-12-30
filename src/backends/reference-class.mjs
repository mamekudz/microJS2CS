import {ReferenceDialect} from './reference.mjs';

export function EmitReferenceClass({className,constructor,fields,methods,types,context,read,convert,fail}) {
    const D=ReferenceDialect(context.target==='cpp'),{V,A,call,array,text,undef}=D;
    const output=[],instance=[],statics=[],instanceMethods=[],staticMethods=[];
    const resolve=t=>context.referenceTypes?.[t]??t;
    for(const [name,field] of fields){
        if(!types[name])fail('MISSING_FIELD_TYPE',name);
        const target=field.static?statics:instance;
        target.push('muObject.Set('+text(name)+','+(field.constructor&&!field.declaration?undef:call('Default',JSON.stringify(resolve(types[name]))))+');');
        if(field.value!==null&&(field.static||!field.constructor)){
            const helper='mu_'+className+'_field_'+name;
            output.push(convert('Value','function()/*#'+types[name].replace(/^const /,'')+'*/{return '+field.value+';}',{...context,referenceInternal:true,referenceValueName:helper,referenceStaticInitialization:field.static}));
            target.push('muObject.Set('+text(name)+','+helper+'(muObject,muArgs));');
        }
    }
    for(const [name,method] of methods){
        const inner='mu_'+className+'_'+name+'_value';
        output.push(convert(name,method.source,{...context,referenceValueName:inner,referenceExportName:className+'_'+name,referenceReceiver:!method.static}));
        const fn=(D.cpp?'[]('+V+' self,const '+A+'& args) -> '+V:'(self,args) =>')+' {return '+inner+'(self,args);}';
        (method.static?staticMethods:instanceMethods).push('muObject.Set('+text(name)+','+call('Bound','muObject',fn)+');');
    }
    const initName='mu_'+className+'_constructor_value';
    output.push(convert('Constructor','function'+read(constructor).slice(read(constructor).indexOf('(')),{...context,referenceInternal:true,referenceValueName:initName}));
    const staticBody=V+' muObject='+call('Object')+'; '+A+' muArgs='+array([])+'; '+(D.cpp?'(void)muArgs;':'')+staticMethods.concat(statics).join('\n')+' return muObject;';
    if(D.cpp)output.push(D.static+V+' mu_'+className+'_statics(){ static '+V+' value='+call('Eval','[]() -> '+V+' {'+staticBody+'}')+';return value;}');
    else output.push('private static class Mu_'+className+'_Statics {public static readonly '+V+' Value=Create();private static '+V+' Create(){'+staticBody+'}}\npublic static '+V+' mu_'+className+'_statics(){return Mu_'+className+'_Statics.Value;}');
    output.push(D.static+V+' mu_'+className+'_new_value('+A+' muArgs){'+V+' muObject='+call('Object')+';'+instanceMethods.concat(instance).join('\n')+initName+'(muObject,muArgs);return muObject;}');
    const parameters=constructor.params.map(p=>{const id=p.left??p;const prefix=read(constructor).slice(0,id.start-constructor.start);return {type:resolve(types[id.name]??prefix.match(/\/\*#([^*]+)\*\/\s*$/)?.[1]??'double')};});
    output.push(D.static+V+' mu_'+className+'_new('+parameters.map((p,i)=>D.abi(p.type)+' muArg'+i).join(',')+'){return mu_'+className+'_new_value('+array(parameters.map((p,i)=>D.from('muArg'+i,p.type)))+');}');
    return output.join('\n');
}
